import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const BUCKET_NAME = 'saidrun-documentation';
const REGISTRY_PATH = '_registry/bibs.json';
const BIB_REGEX = /^[A-Z0-9][A-Z0-9-]{1,23}$/;
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_FILES_PER_UPLOAD = 20;

export interface DocumentationPhotoItem {
  id: string;
  path: string;
  bib: string;
  fileName: string;
  url: string;
  uploadedAt: string;
}

function getServerSupabaseAdmin() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
  if (!supabaseUrl || !serviceRoleKey) {
    return null;
  }
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

async function ensureDocumentationBucket(supabaseAdmin: SupabaseClient) {
  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/json'];
  const { data: buckets, error: listError } = await supabaseAdmin.storage.listBuckets();
  if (listError) {
    throw new Error('Gagal memeriksa bucket penyimpanan Supabase.');
  }
  const existing = (buckets || []).find((b) => b.name === BUCKET_NAME);
  if (!existing) {
    const { error: createError } = await supabaseAdmin.storage.createBucket(BUCKET_NAME, {
      public: false,
      fileSizeLimit: MAX_FILE_BYTES,
      allowedMimeTypes,
    });
    if (createError && !createError.message.toLowerCase().includes('already exists')) {
      throw new Error('Gagal membuat bucket penyimpanan dokumentasi.');
    }
    return;
  }

  const currentMimes = Array.isArray(existing.allowed_mime_types)
    ? existing.allowed_mime_types
    : [];
  if (currentMimes.length > 0 && !currentMimes.includes('application/json')) {
    await supabaseAdmin.storage.updateBucket(BUCKET_NAME, {
      public: false,
      fileSizeLimit: MAX_FILE_BYTES,
      allowedMimeTypes,
    });
  }
}

async function readBibRegistry(supabaseAdmin: SupabaseClient): Promise<Record<string, string>> {
  try {
    const { data, error } = await supabaseAdmin.storage
      .from(BUCKET_NAME)
      .download(REGISTRY_PATH);
    if (error || !data) return {};
    const text = await data.text();
    const parsed = JSON.parse(text) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof k === 'string' && typeof v === 'string' && BIB_REGEX.test(v.trim().toUpperCase())) {
        clean[k.trim().toLowerCase()] = v.trim().toUpperCase();
      }
    }
    return clean;
  } catch {
    return {};
  }
}

async function writeBibRegistry(
  supabaseAdmin: SupabaseClient,
  registry: Record<string, string>
): Promise<void> {
  const jsonBytes = Buffer.from(JSON.stringify(registry, null, 2), 'utf8');
  const { error } = await supabaseAdmin.storage.from(BUCKET_NAME).upload(REGISTRY_PATH, jsonBytes, {
    contentType: 'application/json',
    upsert: true,
  });
  if (error) {
    throw new Error('Gagal menyimpan pemetaan BIB peserta.');
  }
}

async function bindEmailToBib(
  supabaseAdmin: SupabaseClient,
  email: string,
  bib: string
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanBib = bib.trim().toUpperCase();
  if (!EMAIL_REGEX.test(cleanEmail) || !BIB_REGEX.test(cleanBib)) return;

  const registry = await readBibRegistry(supabaseAdmin);
  if (registry[cleanEmail] !== cleanBib) {
    registry[cleanEmail] = cleanBib;
    await writeBibRegistry(supabaseAdmin, registry).catch(() => undefined);
  }

  try {
    let page = 1;
    while (page <= 5) {
      const { data: userList, error } = await supabaseAdmin.auth.admin.listUsers({
        page,
        perPage: 200,
      });
      if (error || !userList?.users?.length) break;
      const targetUser = userList.users.find(
        (u) => (u.email || '').trim().toLowerCase() === cleanEmail
      );
      if (targetUser) {
        const currentMeta = (targetUser.app_metadata || {}) as Record<string, unknown>;
        if (currentMeta.bib !== cleanBib) {
          await supabaseAdmin.auth.admin.updateUserById(targetUser.id, {
            app_metadata: { ...currentMeta, bib: cleanBib },
          });
        }
        break;
      }
      if (userList.users.length < 200) break;
      page += 1;
    }
  } catch {
    // Non-blocking
  }
}

async function authenticateCaller(req: NextRequest) {
  const supabaseAdmin = getServerSupabaseAdmin();
  if (!supabaseAdmin) {
    return {
      ok: false as const,
      status: 500,
      error: 'Konfigurasi server Supabase belum lengkap.',
    };
  }

  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return {
      ok: false as const,
      status: 401,
      error: 'Sesi login tidak ditemukan. Silakan masuk terlebih dahulu.',
    };
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return {
      ok: false as const,
      status: 401,
      error: 'Token sesi tidak valid.',
    };
  }

  const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);
  if (userError || !userData.user) {
    return {
      ok: false as const,
      status: 401,
      error: 'Sesi login telah berakhir. Silakan login ulang.',
    };
  }

  const user = userData.user;
  const appMeta = (user.app_metadata || {}) as Record<string, unknown>;
  let role: 'admin' | 'peserta' = appMeta.role === 'admin' ? 'admin' : 'peserta';

  if (role !== 'admin') {
    try {
      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();
      if (profile?.role === 'admin') {
        role = 'admin';
      }
    } catch {
      // Non-blocking if profiles table does not exist
    }
  }

  const appBib =
    typeof appMeta.bib === 'string' && BIB_REGEX.test(appMeta.bib.trim().toUpperCase())
      ? appMeta.bib.trim().toUpperCase()
      : null;

  return {
    ok: true as const,
    supabaseAdmin,
    userId: user.id,
    email: (user.email || '').trim().toLowerCase(),
    role,
    appBib,
  };
}

function detectImageType(buffer: Buffer): { ext: 'jpg' | 'png' | 'webp'; mime: string } | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }

  return null;
}

async function listPhotosForBib(
  supabaseAdmin: SupabaseClient,
  bib: string
): Promise<DocumentationPhotoItem[]> {
  const folder = `bibs/${bib}`;
  const { data: items, error } = await supabaseAdmin.storage
    .from(BUCKET_NAME)
    .list(folder, { limit: 200, sortBy: { column: 'created_at', order: 'desc' } });

  if (error || !items || items.length === 0) {
    return [];
  }

  const fileEntries = items.filter((item) => item.name && !item.name.startsWith('.'));
  if (fileEntries.length === 0) {
    return [];
  }

  const paths = fileEntries.map((item) => `${folder}/${item.name}`);
  const { data: signedList, error: signErr } = await supabaseAdmin.storage
    .from(BUCKET_NAME)
    .createSignedUrls(paths, 3600);

  if (signErr || !signedList) {
    return [];
  }

  const results: DocumentationPhotoItem[] = [];
  for (let i = 0; i < fileEntries.length; i += 1) {
    const entry = fileEntries[i];
    const signed = signedList[i];
    if (!signed?.signedUrl) continue;
    results.push({
      id: entry.id || paths[i],
      path: paths[i],
      bib,
      fileName: entry.name,
      url: signed.signedUrl,
      uploadedAt: entry.created_at || new Date().toISOString(),
    });
  }

  return results;
}

export async function GET(req: NextRequest) {
  try {
    const caller = await authenticateCaller(req);
    if (!caller.ok) {
      return NextResponse.json({ error: caller.error }, { status: caller.status });
    }

    await ensureDocumentationBucket(caller.supabaseAdmin);

    if (caller.role === 'admin') {
      const requestedBib = req.nextUrl.searchParams.get('bib')?.trim().toUpperCase() || '';
      if (requestedBib) {
        if (!BIB_REGEX.test(requestedBib)) {
          return NextResponse.json({ error: 'Format nomor BIB tidak valid.' }, { status: 400 });
        }
        const photos = await listPhotosForBib(caller.supabaseAdmin, requestedBib);
        return NextResponse.json({ bib: requestedBib, photos });
      }

      const { data: folders, error: folderErr } = await caller.supabaseAdmin.storage
        .from(BUCKET_NAME)
        .list('bibs', { limit: 200, sortBy: { column: 'name', order: 'asc' } });

      if (folderErr || !folders) {
        return NextResponse.json({ photos: [] });
      }

      const validFolders = folders
        .map((f) => f.name.trim().toUpperCase())
        .filter((name) => BIB_REGEX.test(name));

      const grouped = await Promise.all(
        validFolders.map((bibFolder) => listPhotosForBib(caller.supabaseAdmin, bibFolder))
      );
      const photos = grouped
        .flat()
        .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());

      return NextResponse.json({ photos });
    }

    // Participant role: STRICTLY bound to their own BIB only (ignores ?bib= query param)
    let ownBib: string | null = null;
    if (caller.email) {
      const registry = await readBibRegistry(caller.supabaseAdmin);
      ownBib = registry[caller.email] || null;
    }
    if (!ownBib) {
      ownBib = caller.appBib;
    }

    if (!ownBib) {
      return NextResponse.json({ bib: null, photos: [] });
    }

    const photos = await listPhotosForBib(caller.supabaseAdmin, ownBib);
    return NextResponse.json({ bib: ownBib, photos });
  } catch {
    return NextResponse.json(
      { error: 'Gagal memuat foto dokumentasi peserta.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const caller = await authenticateCaller(req);
    if (!caller.ok) {
      return NextResponse.json({ error: caller.error }, { status: caller.status });
    }
    if (caller.role !== 'admin') {
      return NextResponse.json(
        { error: 'Hanya Admin yang dapat mengupload foto dokumentasi peserta.' },
        { status: 403 }
      );
    }

    let formData: FormData;
    try {
      formData = await req.formData();
    } catch {
      return NextResponse.json({ error: 'Format upload tidak valid.' }, { status: 400 });
    }

    const rawBib = formData.get('bib');
    const cleanBib = typeof rawBib === 'string' ? rawBib.trim().toUpperCase() : '';
    if (!cleanBib || !BIB_REGEX.test(cleanBib)) {
      return NextResponse.json(
        { error: 'Nomor BIB tidak valid. Gunakan huruf, angka, dan tanda hubung (misal: 5K-0142).' },
        { status: 400 }
      );
    }

    const rawParticipantEmail = formData.get('participantEmail');
    const cleanEmail =
      typeof rawParticipantEmail === 'string' ? rawParticipantEmail.trim().toLowerCase() : '';
    const rawRunnerName = formData.get('runnerName');
    const cleanRunnerName =
      typeof rawRunnerName === 'string' ? rawRunnerName.trim().slice(0, 120) : '';

    const rawFiles = formData.getAll('files').filter((f): f is File => f instanceof File && f.size > 0);
    if (rawFiles.length === 0) {
      return NextResponse.json(
        { error: 'Pilih minimal satu file foto dokumentasi untuk diupload.' },
        { status: 400 }
      );
    }
    if (rawFiles.length > MAX_FILES_PER_UPLOAD) {
      return NextResponse.json(
        { error: `Maksimal ${MAX_FILES_PER_UPLOAD} foto dalam sekali upload.` },
        { status: 400 }
      );
    }

    await ensureDocumentationBucket(caller.supabaseAdmin);

    const validatedFiles: { buffer: Buffer; ext: 'jpg' | 'png' | 'webp'; mime: string }[] = [];
    for (const file of rawFiles) {
      if (file.size > MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: `Ukuran file "${file.name}" melebihi batas maksimal 10 MB.` },
          { status: 400 }
        );
      }
      const arrayBuf = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      const detected = detectImageType(buffer);
      if (!detected) {
        return NextResponse.json(
          {
            error: `File "${file.name}" bukan format gambar yang didukung. Gunakan JPG, PNG, atau WebP.`,
          },
          { status: 400 }
        );
      }
      validatedFiles.push({ buffer, ext: detected.ext, mime: detected.mime });
    }

    const uploadedPaths: string[] = [];
    const batchTs = Date.now();
    for (let i = 0; i < validatedFiles.length; i += 1) {
      const item = validatedFiles[i];
      const storagePath = `bibs/${cleanBib}/${batchTs}-${i}-${crypto.randomUUID().slice(0, 8)}.${item.ext}`;
      const { error: uploadErr } = await caller.supabaseAdmin.storage
        .from(BUCKET_NAME)
        .upload(storagePath, item.buffer, {
          contentType: item.mime,
          upsert: false,
        });

      if (uploadErr) {
        return NextResponse.json(
          { error: `Gagal menyimpan foto ke penyimpanan: ${uploadErr.message}` },
          { status: 500 }
        );
      }
      uploadedPaths.push(storagePath);
    }

    // Record metadata in public.bib_photos table in Supabase DB as well (best-effort)
    try {
      const capturedTime = new Date().toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
      const dbRows = uploadedPaths.map((storagePath, idx) => ({
        stage: 'finish',
        title: `Dokumentasi BIB ${cleanBib} #${idx + 1}`,
        captured_time: `${capturedTime} WIB`,
        image_url: storagePath,
        object_position: 'object-center',
        alt: `Foto dokumentasi lari BIB ${cleanBib} SAID RUN 2026`,
        bibs: [cleanBib],
        runner_name: cleanRunnerName || 'Peserta SAID RUN 2026',
        created_by: caller.userId,
      }));
      await caller.supabaseAdmin.from('bib_photos').insert(dbRows);
    } catch {
      // Non-blocking if bib_photos table is not created in another project
    }

    // Bind participant email -> BIB on server (both registry JSON & auth app_metadata)
    if (cleanEmail && EMAIL_REGEX.test(cleanEmail)) {
      await bindEmailToBib(caller.supabaseAdmin, cleanEmail, cleanBib);
    }

    const photos = await listPhotosForBib(caller.supabaseAdmin, cleanBib);
    return NextResponse.json({
      ok: true,
      bib: cleanBib,
      uploadedCount: uploadedPaths.length,
      photos,
    });
  } catch {
    return NextResponse.json(
      { error: 'Terjadi gangguan saat mengupload foto dokumentasi.' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const caller = await authenticateCaller(req);
    if (!caller.ok) {
      return NextResponse.json({ error: caller.error }, { status: caller.status });
    }
    if (caller.role !== 'admin') {
      return NextResponse.json(
        { error: 'Hanya Admin yang dapat menghapus foto dokumentasi.' },
        { status: 403 }
      );
    }

    let body: { path?: unknown };
    try {
      body = (await req.json()) as { path?: unknown };
    } catch {
      return NextResponse.json({ error: 'Format permintaan tidak valid.' }, { status: 400 });
    }

    const targetPath = typeof body.path === 'string' ? body.path.trim() : '';
    if (
      !targetPath ||
      !targetPath.startsWith('bibs/') ||
      targetPath.includes('..') ||
      targetPath.includes('\\')
    ) {
      return NextResponse.json({ error: 'Path foto tidak valid.' }, { status: 400 });
    }

    const { error } = await caller.supabaseAdmin.storage
      .from(BUCKET_NAME)
      .remove([targetPath]);

    if (error) {
      return NextResponse.json(
        { error: `Gagal menghapus foto: ${error.message}` },
        { status: 500 }
      );
    }

    try {
      await caller.supabaseAdmin.from('bib_photos').delete().eq('image_url', targetPath);
    } catch {
      // Non-blocking
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: 'Terjadi gangguan saat menghapus foto dokumentasi.' },
      { status: 500 }
    );
  }
}

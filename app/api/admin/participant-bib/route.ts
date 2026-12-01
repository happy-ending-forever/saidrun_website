import { NextRequest, NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const BUCKET_NAME = 'saidrun-documentation';
const REGISTRY_PATH = '_registry/bibs.json';
const BIB_REGEX = /^[A-Z0-9][A-Z0-9-]{1,23}$/;
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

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
      fileSizeLimit: 10 * 1024 * 1024,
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
      fileSizeLimit: 10 * 1024 * 1024,
      allowedMimeTypes,
    });
  }
}

async function readBibRegistry(supabaseAdmin: SupabaseClient): Promise<Record<string, string>> {
  try {
    const { data, error } = await supabaseAdmin.storage
      .from(BUCKET_NAME)
      .download(REGISTRY_PATH);
    if (error || !data) {
      return {};
    }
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
  const { error } = await supabaseAdmin.storage
    .from(BUCKET_NAME)
    .upload(REGISTRY_PATH, jsonBytes, {
      contentType: 'application/json',
      upsert: true,
    });
  if (error) {
    throw new Error('Gagal menyimpan pemetaan BIB peserta.');
  }
}

async function verifyAdminCaller(req: NextRequest) {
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
      error: 'Sesi login Admin tidak ditemukan.',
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
  let isAdmin =
    (user.app_metadata as Record<string, unknown> | undefined)?.role === 'admin';

  if (!isAdmin) {
    try {
      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();
      if (profile?.role === 'admin') {
        isAdmin = true;
      }
    } catch {
      // Ignore if profiles table is not provisioned
    }
  }

  if (!isAdmin) {
    return {
      ok: false as const,
      status: 403,
      error: 'Hanya akun Admin yang diizinkan mengelola data BIB peserta.',
    };
  }

  return { ok: true as const, supabaseAdmin };
}

export async function POST(req: NextRequest) {
  try {
    const auth = await verifyAdminCaller(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    let body: { entries?: unknown };
    try {
      body = (await req.json()) as { entries?: unknown };
    } catch {
      return NextResponse.json({ error: 'Format permintaan tidak valid.' }, { status: 400 });
    }

    if (!Array.isArray(body.entries) || body.entries.length === 0) {
      return NextResponse.json({ ok: true, updatedCount: 0 });
    }

    await ensureDocumentationBucket(auth.supabaseAdmin);
    const registry = await readBibRegistry(auth.supabaseAdmin);

    const allEntries = new Map<string, string>();
    let registryChanged = false;
    for (const item of body.entries.slice(0, 500)) {
      if (!item || typeof item !== 'object') continue;
      const rawEmail = (item as { email?: unknown }).email;
      const rawBib = (item as { bib?: unknown }).bib;
      const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
      const bib = typeof rawBib === 'string' ? rawBib.trim().toUpperCase() : '';
      if (email && EMAIL_REGEX.test(email) && bib && BIB_REGEX.test(bib)) {
        allEntries.set(email, bib);
        if (registry[email] !== bib) {
          registry[email] = bib;
          registryChanged = true;
        }
      }
    }

    if (registryChanged) {
      await writeBibRegistry(auth.supabaseAdmin, registry);
    }

    // Always verify/sync app_metadata.bib on matching Supabase Auth users
    let authUpdatedCount = 0;
    if (allEntries.size > 0) {
      try {
        let page = 1;
        while (page <= 5) {
          const { data: userList, error: listErr } = await auth.supabaseAdmin.auth.admin.listUsers({
            page,
            perPage: 200,
          });
          if (listErr || !userList?.users?.length) break;
          for (const u of userList.users) {
            const uEmail = (u.email || '').trim().toLowerCase();
            const targetBib = allEntries.get(uEmail);
            if (targetBib) {
              const currentMeta = (u.app_metadata || {}) as Record<string, unknown>;
              if (currentMeta.bib !== targetBib) {
                await auth.supabaseAdmin.auth.admin.updateUserById(u.id, {
                  app_metadata: { ...currentMeta, bib: targetBib },
                });
                authUpdatedCount += 1;
              }
            }
          }
          if (userList.users.length < 200) break;
          page += 1;
        }
      } catch {
        // Non-blocking; registry JSON already holds the binding
      }
    }

    return NextResponse.json({
      ok: true,
      updatedCount: Math.max(registryChanged ? allEntries.size : 0, authUpdatedCount),
    });
  } catch {
    return NextResponse.json(
      { error: 'Gagal menyinkronkan data BIB peserta ke server.' },
      { status: 500 }
    );
  }
}

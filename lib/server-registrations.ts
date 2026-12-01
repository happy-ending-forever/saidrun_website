import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  RACE_PRICING,
  INSURANCE_PRICE,
  PROMO_CODES,
  type RaceCategory,
  type ParticipantTier,
  type JerseySize,
  type BloodType,
} from './saidrun-constants';

export type ServerPaymentStatus =
  | 'Terverifikasi'
  | 'Perlu Pemeriksaan'
  | 'Menunggu Pembayaran'
  | 'Ditolak';

export interface ServerParticipantRecord {
  id: string;
  userId: string;
  bib: string | null;
  token: string | null;
  trxId: string;
  fullName: string;
  bibName: string;
  email: string;
  identityNumber: string;
  phone: string;
  community: string;
  category: RaceCategory;
  tier: ParticipantTier;
  jerseySize: JerseySize;
  emergencyName: string;
  emergencyRelation: string;
  emergencyPhone: string;
  bloodType: BloodType;
  medicalHistory: string;
  hasInsurance: boolean;
  promoCode: string;
  totalAmount: number;
  paidAmount: number;
  status: ServerPaymentStatus;
  paymentNote?: string;
  racePackClaimed: boolean;
  racePackClaimedAt?: string;
  chipTime?: string;
  rank?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServerChangeRequest {
  id: string;
  userId: string;
  participantId: string;
  participantName: string;
  bib: string;
  field: 'jerseySize' | 'category';
  fieldLabel: string;
  oldValue: string;
  newValue: string;
  status: 'Menunggu' | 'Disetujui' | 'Ditolak';
  createdAt: string;
}

export const DOCUMENTATION_BUCKET = 'saidrun-documentation';
const BIB_REGISTRY_PATH = '_registry/bibs.json';
const REGISTRATIONS_PREFIX = '_registrations';
const CHANGE_REQUESTS_PREFIX = '_change_requests';

export const BIB_REGEX = /^[A-Z0-9][A-Z0-9-]{1,23}$/;
export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{3,80}$/;

export function getServerSupabaseAdmin(): SupabaseClient | null {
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

export async function ensureDocumentationBucket(supabaseAdmin: SupabaseClient): Promise<void> {
  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/json'];
  const { data: buckets, error: listError } = await supabaseAdmin.storage.listBuckets();
  if (listError) {
    throw new Error('Gagal memeriksa bucket penyimpanan Supabase.');
  }
  const existing = (buckets || []).find((b) => b.name === DOCUMENTATION_BUCKET);
  if (!existing) {
    const { error: createError } = await supabaseAdmin.storage.createBucket(DOCUMENTATION_BUCKET, {
      public: false,
      fileSizeLimit: 10 * 1024 * 1024,
      allowedMimeTypes,
    });
    if (createError && !createError.message.toLowerCase().includes('already exists')) {
      throw new Error('Gagal membuat bucket penyimpanan Supabase.');
    }
    return;
  }

  const currentMimes = Array.isArray(existing.allowed_mime_types)
    ? existing.allowed_mime_types
    : [];
  if (currentMimes.length > 0 && !currentMimes.includes('application/json')) {
    await supabaseAdmin.storage.updateBucket(DOCUMENTATION_BUCKET, {
      public: false,
      fileSizeLimit: 10 * 1024 * 1024,
      allowedMimeTypes,
    });
  }
}

export async function authenticateSupabaseCaller(req: NextRequest) {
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
  const userMeta = (user.user_metadata || {}) as Record<string, unknown>;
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
      // Non-blocking if profiles table is not provisioned
    }
  }

  const fullName =
    typeof userMeta.full_name === 'string' && userMeta.full_name.trim()
      ? userMeta.full_name.trim()
      : (user.email || '').split('@')[0] || 'Peserta SAID RUN';

  return {
    ok: true as const,
    supabaseAdmin,
    userId: user.id,
    email: (user.email || '').trim().toLowerCase(),
    fullName,
    role,
  };
}

async function readBibRegistry(supabaseAdmin: SupabaseClient): Promise<Record<string, string>> {
  try {
    const { data, error } = await supabaseAdmin.storage
      .from(DOCUMENTATION_BUCKET)
      .download(BIB_REGISTRY_PATH);
    if (error || !data) return {};
    const text = await data.text();
    const parsed = JSON.parse(text) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (
        typeof k === 'string' &&
        typeof v === 'string' &&
        BIB_REGEX.test(v.trim().toUpperCase())
      ) {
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
  await supabaseAdmin.storage
    .from(DOCUMENTATION_BUCKET)
    .upload(BIB_REGISTRY_PATH, jsonBytes, {
      contentType: 'application/json',
      upsert: true,
    });
}

export async function bindEmailToBibServer(
  supabaseAdmin: SupabaseClient,
  email: string,
  bib: string,
  knownUserId?: string
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanBib = bib.trim().toUpperCase();
  if (!EMAIL_REGEX.test(cleanEmail) || !BIB_REGEX.test(cleanBib)) return;

  try {
    await ensureDocumentationBucket(supabaseAdmin);
    const registry = await readBibRegistry(supabaseAdmin);
    if (registry[cleanEmail] !== cleanBib) {
      registry[cleanEmail] = cleanBib;
      await writeBibRegistry(supabaseAdmin, registry);
    }
  } catch {
    // Non-blocking
  }

  try {
    if (knownUserId && SAFE_ID_REGEX.test(knownUserId)) {
      const { data } = await supabaseAdmin.auth.admin.getUserById(knownUserId);
      if (data?.user) {
        const currentMeta = (data.user.app_metadata || {}) as Record<string, unknown>;
        if (currentMeta.bib !== cleanBib) {
          await supabaseAdmin.auth.admin.updateUserById(data.user.id, {
            app_metadata: { ...currentMeta, bib: cleanBib },
          });
        }
        return;
      }
    }

    let page = 1;
    while (page <= 5) {
      const { data: userList, error } = await supabaseAdmin.auth.admin.listUsers({
        page,
        perPage: 200,
      });
      if (error || !userList?.users?.length) break;
      const target = userList.users.find(
        (u) => (u.email || '').trim().toLowerCase() === cleanEmail
      );
      if (target) {
        const currentMeta = (target.app_metadata || {}) as Record<string, unknown>;
        if (currentMeta.bib !== cleanBib) {
          await supabaseAdmin.auth.admin.updateUserById(target.id, {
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

function getRegistrationPath(userId: string): string {
  if (!SAFE_ID_REGEX.test(userId)) {
    throw new Error('ID pengguna tidak valid.');
  }
  return `${REGISTRATIONS_PREFIX}/${userId}.json`;
}

function getChangeRequestPath(requestId: string): string {
  if (!SAFE_ID_REGEX.test(requestId)) {
    throw new Error('ID pengajuan perubahan tidak valid.');
  }
  return `${CHANGE_REQUESTS_PREFIX}/${requestId}.json`;
}

export async function readRegistrationByUserId(
  supabaseAdmin: SupabaseClient,
  userId: string
): Promise<ServerParticipantRecord | null> {
  try {
    const path = getRegistrationPath(userId);
    const { data, error } = await supabaseAdmin.storage
      .from(DOCUMENTATION_BUCKET)
      .download(path);
    if (error || !data) return null;
    const text = await data.text();
    const parsed = JSON.parse(text) as ServerParticipantRecord;
    if (!parsed || typeof parsed !== 'object' || !parsed.id || !parsed.email) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function writeRegistrationRecord(
  supabaseAdmin: SupabaseClient,
  record: ServerParticipantRecord
): Promise<void> {
  await ensureDocumentationBucket(supabaseAdmin);
  const path = getRegistrationPath(record.userId);
  const jsonBytes = Buffer.from(JSON.stringify(record, null, 2), 'utf8');
  const { error } = await supabaseAdmin.storage
    .from(DOCUMENTATION_BUCKET)
    .upload(path, jsonBytes, {
      contentType: 'application/json',
      upsert: true,
    });
  if (error) {
    throw new Error(`Gagal menyimpan data pendaftaran ke server: ${error.message}`);
  }
}

export async function listAllRegistrations(
  supabaseAdmin: SupabaseClient
): Promise<ServerParticipantRecord[]> {
  await ensureDocumentationBucket(supabaseAdmin);
  const { data: files, error } = await supabaseAdmin.storage
    .from(DOCUMENTATION_BUCKET)
    .list(REGISTRATIONS_PREFIX, { limit: 500 });

  if (error || !files || files.length === 0) {
    return [];
  }

  const jsonFiles = files.filter((f) => f.name && f.name.endsWith('.json'));
  const results: ServerParticipantRecord[] = [];
  const chunkSize = 20;

  for (let i = 0; i < jsonFiles.length; i += chunkSize) {
    const chunk = jsonFiles.slice(i, i + chunkSize);
    const downloaded = await Promise.all(
      chunk.map(async (file) => {
        try {
          const { data } = await supabaseAdmin.storage
            .from(DOCUMENTATION_BUCKET)
            .download(`${REGISTRATIONS_PREFIX}/${file.name}`);
          if (!data) return null;
          const text = await data.text();
          const parsed = JSON.parse(text) as ServerParticipantRecord;
          if (!parsed || typeof parsed !== 'object' || !parsed.id || !parsed.email) {
            return null;
          }
          return parsed;
        } catch {
          return null;
        }
      })
    );
    for (const item of downloaded) {
      if (item) results.push(item);
    }
  }

  return results.sort(
    (a, b) =>
      new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );
}

export async function readChangeRequestById(
  supabaseAdmin: SupabaseClient,
  requestId: string
): Promise<ServerChangeRequest | null> {
  try {
    const path = getChangeRequestPath(requestId);
    const { data, error } = await supabaseAdmin.storage
      .from(DOCUMENTATION_BUCKET)
      .download(path);
    if (error || !data) return null;
    const text = await data.text();
    const parsed = JSON.parse(text) as ServerChangeRequest;
    if (!parsed || typeof parsed !== 'object' || !parsed.id) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function writeChangeRequestRecord(
  supabaseAdmin: SupabaseClient,
  record: ServerChangeRequest
): Promise<void> {
  await ensureDocumentationBucket(supabaseAdmin);
  const path = getChangeRequestPath(record.id);
  const jsonBytes = Buffer.from(JSON.stringify(record, null, 2), 'utf8');
  const { error } = await supabaseAdmin.storage
    .from(DOCUMENTATION_BUCKET)
    .upload(path, jsonBytes, {
      contentType: 'application/json',
      upsert: true,
    });
  if (error) {
    throw new Error(`Gagal menyimpan pengajuan perubahan data: ${error.message}`);
  }
}

export async function listAllChangeRequests(
  supabaseAdmin: SupabaseClient
): Promise<ServerChangeRequest[]> {
  await ensureDocumentationBucket(supabaseAdmin);
  const { data: files, error } = await supabaseAdmin.storage
    .from(DOCUMENTATION_BUCKET)
    .list(CHANGE_REQUESTS_PREFIX, { limit: 500 });

  if (error || !files || files.length === 0) {
    return [];
  }

  const jsonFiles = files.filter((f) => f.name && f.name.endsWith('.json'));
  const results: ServerChangeRequest[] = [];
  const chunkSize = 20;

  for (let i = 0; i < jsonFiles.length; i += chunkSize) {
    const chunk = jsonFiles.slice(i, i + chunkSize);
    const downloaded = await Promise.all(
      chunk.map(async (file) => {
        try {
          const { data } = await supabaseAdmin.storage
            .from(DOCUMENTATION_BUCKET)
            .download(`${CHANGE_REQUESTS_PREFIX}/${file.name}`);
          if (!data) return null;
          const text = await data.text();
          const parsed = JSON.parse(text) as ServerChangeRequest;
          if (!parsed || typeof parsed !== 'object' || !parsed.id) {
            return null;
          }
          return parsed;
        } catch {
          return null;
        }
      })
    );
    for (const item of downloaded) {
      if (item) results.push(item);
    }
  }

  return results.sort((a, b) => (a.id < b.id ? 1 : -1));
}

export function computeServerTotalAmount(params: {
  category: RaceCategory;
  tier: ParticipantTier;
  hasInsurance: boolean;
  promoCode: string;
}): { totalAmount: number; appliedPromo: string } {
  const basePrice = RACE_PRICING[params.category][params.tier];
  const insuranceCost = params.hasInsurance ? INSURANCE_PRICE : 0;
  const upperPromo = params.promoCode.trim().toUpperCase();
  const discount = PROMO_CODES[upperPromo]?.discount ?? 0;
  return {
    totalAmount: Math.max(0, basePrice + insuranceCost - discount),
    appliedPromo: discount > 0 ? upperPromo : '',
  };
}

export function generateUniqueBib(
  category: RaceCategory,
  existingRecords: ServerParticipantRecord[]
): { bib: string; token: string } {
  const prefix = category === '5k' ? '5K' : '10K';
  const usedBibs = new Set<string>(
    existingRecords
      .map((r) => (r.bib || '').trim().toUpperCase())
      .filter(Boolean)
  );
  // Reserve demo sample BIBs
  usedBibs.add('5K-0142');
  usedBibs.add('10K-0089');
  usedBibs.add('5K-0215');

  let seq = 355 + existingRecords.length;
  while (seq < 9999) {
    const numStr = String(seq).padStart(4, '0');
    const candidateBib = `${prefix}-${numStr}`;
    if (!usedBibs.has(candidateBib)) {
      return {
        bib: candidateBib,
        token: `SR26-QR-${prefix}${numStr}`,
      };
    }
    seq += 1;
  }

  const fallbackSuffix = crypto.randomInt(1000, 9999);
  return {
    bib: `${prefix}-${fallbackSuffix}`,
    token: `SR26-QR-${prefix}${fallbackSuffix}`,
  };
}

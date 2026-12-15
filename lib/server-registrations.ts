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

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = (error.code || '').toUpperCase();
  const msg = (error.message || '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  );
}

function mapDbRowToParticipant(row: Record<string, unknown>): ServerParticipantRecord {
  return {
    id: String(row.id || ''),
    userId: String(row.user_id || ''),
    bib: typeof row.bib === 'string' ? row.bib : null,
    token: typeof row.token === 'string' ? row.token : null,
    trxId: String(row.trx_id || ''),
    fullName: String(row.full_name || ''),
    bibName: String(row.bib_name || ''),
    email: String(row.email || ''),
    identityNumber: String(row.identity_number || '-'),
    phone: String(row.phone || ''),
    community: String(row.community || ''),
    category: (row.category === '10k' ? '10k' : '5k') as RaceCategory,
    tier: (row.tier === 'alumni' || row.tier === 'umum' ? row.tier : 'civitas') as ParticipantTier,
    jerseySize: (
      row.jersey_size === 'S' ||
      row.jersey_size === 'L' ||
      row.jersey_size === 'XL'
        ? row.jersey_size
        : 'M'
    ) as JerseySize,
    emergencyName: String(row.emergency_name || ''),
    emergencyRelation: String(row.emergency_relation || ''),
    emergencyPhone: String(row.emergency_phone || ''),
    bloodType: (
      row.blood_type === 'A' ||
      row.blood_type === 'B' ||
      row.blood_type === 'AB'
        ? row.blood_type
        : 'O'
    ) as BloodType,
    medicalHistory: String(row.medical_history || 'Tidak ada.'),
    hasInsurance: Boolean(row.has_insurance),
    promoCode: String(row.promo_code || ''),
    totalAmount: Number(row.total_amount || 0),
    paidAmount: Number(row.paid_amount || 0),
    status: (
      row.status === 'Terverifikasi' ||
      row.status === 'Perlu Pemeriksaan' ||
      row.status === 'Ditolak'
        ? row.status
        : 'Menunggu Pembayaran'
    ) as ServerPaymentStatus,
    paymentNote: typeof row.payment_note === 'string' ? row.payment_note : undefined,
    racePackClaimed: Boolean(row.race_pack_claimed),
    racePackClaimedAt:
      typeof row.race_pack_claimed_at === 'string' ? row.race_pack_claimed_at : undefined,
    chipTime: typeof row.chip_time === 'string' ? row.chip_time : undefined,
    rank: typeof row.rank === 'string' ? row.rank : undefined,
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function mapParticipantToDbRow(record: ServerParticipantRecord): Record<string, unknown> {
  return {
    id: record.id,
    user_id: record.userId,
    bib: record.bib,
    token: record.token,
    trx_id: record.trxId,
    full_name: record.fullName,
    bib_name: record.bibName,
    email: record.email,
    identity_number: record.identityNumber,
    phone: record.phone,
    community: record.community,
    category: record.category,
    tier: record.tier,
    jersey_size: record.jerseySize,
    emergency_name: record.emergencyName,
    emergency_relation: record.emergencyRelation,
    emergency_phone: record.emergencyPhone,
    blood_type: record.bloodType,
    medical_history: record.medicalHistory,
    has_insurance: record.hasInsurance,
    promo_code: record.promoCode,
    total_amount: record.totalAmount,
    paid_amount: record.paidAmount,
    status: record.status,
    payment_note: record.paymentNote ?? null,
    race_pack_claimed: record.racePackClaimed,
    race_pack_claimed_at: record.racePackClaimedAt ?? null,
    chip_time: record.chipTime ?? null,
    rank: record.rank ?? null,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
  };
}

function mapDbRowToChangeRequest(row: Record<string, unknown>): ServerChangeRequest {
  return {
    id: String(row.id || ''),
    userId: String(row.user_id || ''),
    participantId: String(row.participant_id || ''),
    participantName: String(row.participant_name || ''),
    bib: String(row.bib || ''),
    field: row.field === 'category' ? 'category' : 'jerseySize',
    fieldLabel: String(row.field_label || ''),
    oldValue: String(row.old_value || ''),
    newValue: String(row.new_value || ''),
    status:
      row.status === 'Disetujui' || row.status === 'Ditolak' ? row.status : 'Menunggu',
    createdAt: String(row.created_at || ''),
  };
}

function mapChangeRequestToDbRow(record: ServerChangeRequest): Record<string, unknown> {
  return {
    id: record.id,
    user_id: record.userId,
    participant_id: record.participantId,
    participant_name: record.participantName,
    bib: record.bib,
    field: record.field,
    field_label: record.fieldLabel,
    old_value: record.oldValue,
    new_value: record.newValue,
    status: record.status,
    created_at: record.createdAt,
  };
}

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
      error: 'Konfigurasi server Supabase belum lengkap (SUPABASE_SERVICE_ROLE_KEY).',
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

async function readRegistrationFromStorage(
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

async function listAllRegistrationsFromStorage(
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

export async function readRegistrationByUserId(
  supabaseAdmin: SupabaseClient,
  userId: string
): Promise<ServerParticipantRecord | null> {
  if (!SAFE_ID_REGEX.test(userId)) return null;

  try {
    const { data, error } = await supabaseAdmin
      .from('registrations')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (!error && data) {
      return mapDbRowToParticipant(data as Record<string, unknown>);
    }
    if (error && !isMissingTableError(error)) {
      // Fall through to storage check if unexpected DB error
    }
  } catch {
    // Non-blocking fallback
  }

  return readRegistrationFromStorage(supabaseAdmin, userId);
}

export async function writeRegistrationRecord(
  supabaseAdmin: SupabaseClient,
  record: ServerParticipantRecord
): Promise<void> {
  let savedToPostgres = false;
  let postgresTableExists = false;

  try {
    const { error: dbErr } = await supabaseAdmin
      .from('registrations')
      .upsert(mapParticipantToDbRow(record), { onConflict: 'user_id' });

    if (!dbErr) {
      savedToPostgres = true;
      postgresTableExists = true;
    } else if (!isMissingTableError(dbErr)) {
      throw new Error(`Gagal menyimpan data ke database Supabase: ${dbErr.message}`);
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Gagal menyimpan data ke database')) {
      throw err;
    }
  }

  // Always mirror/fallback to private Supabase Storage bucket
  try {
    await ensureDocumentationBucket(supabaseAdmin);
    const path = getRegistrationPath(record.userId);
    const jsonBytes = Buffer.from(JSON.stringify(record, null, 2), 'utf8');
    const { error: storageErr } = await supabaseAdmin.storage
      .from(DOCUMENTATION_BUCKET)
      .upload(path, jsonBytes, {
        contentType: 'application/json',
        upsert: true,
      });

    if (storageErr && !savedToPostgres) {
      throw new Error(`Gagal menyimpan data pendaftaran ke server: ${storageErr.message}`);
    }
  } catch (err) {
    if (!savedToPostgres && !postgresTableExists) {
      throw err;
    }
  }
}

export async function listAllRegistrations(
  supabaseAdmin: SupabaseClient
): Promise<ServerParticipantRecord[]> {
  let dbRows: ServerParticipantRecord[] = [];
  let postgresAvailable = false;

  try {
    const { data, error } = await supabaseAdmin
      .from('registrations')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      postgresAvailable = true;
      dbRows = data.map((row) => mapDbRowToParticipant(row as Record<string, unknown>));
    }
  } catch {
    // Fall back to storage
  }

  const storageRows = await listAllRegistrationsFromStorage(supabaseAdmin);

  if (!postgresAvailable) {
    return storageRows;
  }

  // Merge any storage-only records that haven't been backfilled into Postgres yet
  const byUserId = new Map<string, ServerParticipantRecord>();
  for (const r of dbRows) {
    byUserId.set(r.userId, r);
  }
  const missingInDb: ServerParticipantRecord[] = [];
  for (const r of storageRows) {
    if (!byUserId.has(r.userId)) {
      byUserId.set(r.userId, r);
      missingInDb.push(r);
    }
  }
  if (missingInDb.length > 0) {
    try {
      await supabaseAdmin
        .from('registrations')
        .upsert(missingInDb.map(mapParticipantToDbRow), { onConflict: 'user_id' });
    } catch {
      // Non-blocking backfill
    }
  }

  return Array.from(byUserId.values()).sort(
    (a, b) =>
      new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );
}

export async function readChangeRequestById(
  supabaseAdmin: SupabaseClient,
  requestId: string
): Promise<ServerChangeRequest | null> {
  if (!SAFE_ID_REGEX.test(requestId)) return null;

  try {
    const { data, error } = await supabaseAdmin
      .from('change_requests')
      .select('*')
      .eq('id', requestId)
      .maybeSingle();

    if (!error && data) {
      return mapDbRowToChangeRequest(data as Record<string, unknown>);
    }
  } catch {
    // Fall back to storage
  }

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
  let savedToPostgres = false;

  try {
    const { error: dbErr } = await supabaseAdmin
      .from('change_requests')
      .upsert(mapChangeRequestToDbRow(record), { onConflict: 'id' });
    if (!dbErr) {
      savedToPostgres = true;
    } else if (!isMissingTableError(dbErr)) {
      throw new Error(`Gagal menyimpan pengajuan perubahan ke database: ${dbErr.message}`);
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Gagal menyimpan pengajuan')) {
      throw err;
    }
  }

  try {
    await ensureDocumentationBucket(supabaseAdmin);
    const path = getChangeRequestPath(record.id);
    const jsonBytes = Buffer.from(JSON.stringify(record, null, 2), 'utf8');
    const { error } = await supabaseAdmin.storage
      .from(DOCUMENTATION_BUCKET)
      .upload(path, jsonBytes, {
        contentType: 'application/json',
        upsert: true,
      });
    if (error && !savedToPostgres) {
      throw new Error(`Gagal menyimpan pengajuan perubahan data: ${error.message}`);
    }
  } catch (err) {
    if (!savedToPostgres) {
      throw err;
    }
  }
}

export async function listAllChangeRequests(
  supabaseAdmin: SupabaseClient
): Promise<ServerChangeRequest[]> {
  let dbRows: ServerChangeRequest[] = [];
  let postgresAvailable = false;

  try {
    const { data, error } = await supabaseAdmin
      .from('change_requests')
      .select('*')
      .order('id', { ascending: false });

    if (!error && Array.isArray(data)) {
      postgresAvailable = true;
      dbRows = data.map((row) => mapDbRowToChangeRequest(row as Record<string, unknown>));
    }
  } catch {
    // Fall back to storage
  }

  await ensureDocumentationBucket(supabaseAdmin);
  const { data: files, error } = await supabaseAdmin.storage
    .from(DOCUMENTATION_BUCKET)
    .list(CHANGE_REQUESTS_PREFIX, { limit: 500 });

  const storageRows: ServerChangeRequest[] = [];
  if (!error && files && files.length > 0) {
    const jsonFiles = files.filter((f) => f.name && f.name.endsWith('.json'));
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
        if (item) storageRows.push(item);
      }
    }
  }

  if (!postgresAvailable) {
    return storageRows.sort((a, b) => (a.id < b.id ? 1 : -1));
  }

  const byId = new Map<string, ServerChangeRequest>();
  for (const r of dbRows) byId.set(r.id, r);
  for (const r of storageRows) {
    if (!byId.has(r.id)) byId.set(r.id, r);
  }
  return Array.from(byId.values()).sort((a, b) => (a.id < b.id ? 1 : -1));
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

  let seq = 101 + existingRecords.length;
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

export function generateBibForCategoryChange(
  nextCategory: RaceCategory,
  oldBib: string | null,
  existingRecords: ServerParticipantRecord[]
): { bib: string; token: string } {
  const prefix = nextCategory === '5k' ? '5K' : '10K';
  const usedBibs = new Set<string>(
    existingRecords
      .map((r) => (r.bib || '').trim().toUpperCase())
      .filter(Boolean)
  );

  const match = (oldBib || '').trim().toUpperCase().match(/^(?:5K|10K)-(\d{4})$/);
  if (match) {
    const candidateBib = `${prefix}-${match[1]}`;
    if (!usedBibs.has(candidateBib)) {
      return {
        bib: candidateBib,
        token: `SR26-QR-${prefix}${match[1]}`,
      };
    }
  }

  return generateUniqueBib(nextCategory, existingRecords);
}

export async function migrateBibAcrossDatabaseAndStorage(
  supabaseAdmin: SupabaseClient,
  params: {
    userId: string;
    participantId: string;
    email: string;
    oldBib: string;
    newBib: string;
  }
): Promise<void> {
  const cleanOldBib = params.oldBib.trim().toUpperCase();
  const cleanNewBib = params.newBib.trim().toUpperCase();
  if (
    !BIB_REGEX.test(cleanOldBib) ||
    !BIB_REGEX.test(cleanNewBib) ||
    cleanOldBib === cleanNewBib
  ) {
    return;
  }

  // 1. Update email -> BIB registry JSON & Supabase Auth app_metadata.bib
  await bindEmailToBibServer(supabaseAdmin, params.email, cleanNewBib, params.userId);

  // 2. Update all change_requests rows & storage mirrors for this participant/old BIB
  try {
    const allRequests = await listAllChangeRequests(supabaseAdmin);
    const matchingRequests = allRequests.filter(
      (cr) =>
        cr.userId === params.userId ||
        cr.participantId === params.participantId ||
        cr.bib.trim().toUpperCase() === cleanOldBib
    );
    await Promise.all(
      matchingRequests.map((cr) =>
        writeChangeRequestRecord(supabaseAdmin, {
          ...cr,
          bib: cleanNewBib,
        })
      )
    );
  } catch {
    // Non-blocking fallback if a storage mirror is transiently unavailable
  }

  // Also run a direct parameterized update on public.change_requests in case any row wasn't returned
  try {
    await supabaseAdmin
      .from('change_requests')
      .update({ bib: cleanNewBib })
      .eq('user_id', params.userId);
  } catch {
    // Non-blocking if Postgres table isn't provisioned
  }

  // 3. Move documentation photo files in Storage from bibs/{oldBib}/* to bibs/{newBib}/*
  try {
    await ensureDocumentationBucket(supabaseAdmin);
    const oldFolder = `bibs/${cleanOldBib}`;
    const newFolder = `bibs/${cleanNewBib}`;
    const { data: items, error: listErr } = await supabaseAdmin.storage
      .from(DOCUMENTATION_BUCKET)
      .list(oldFolder, { limit: 200 });

    if (!listErr && items && items.length > 0) {
      const fileEntries = items.filter((item) => item.name && !item.name.startsWith('.'));
      for (const entry of fileEntries) {
        if (entry.name.includes('/') || entry.name.includes('..')) continue;
        const oldPath = `${oldFolder}/${entry.name}`;
        const newPath = `${newFolder}/${entry.name}`;
        const { error: moveErr } = await supabaseAdmin.storage
          .from(DOCUMENTATION_BUCKET)
          .move(oldPath, newPath);
        if (moveErr) {
          const { error: copyErr } = await supabaseAdmin.storage
            .from(DOCUMENTATION_BUCKET)
            .copy(oldPath, newPath);
          if (!copyErr) {
            await supabaseAdmin.storage.from(DOCUMENTATION_BUCKET).remove([oldPath]);
          }
        }
      }
    }
  } catch {
    // Non-blocking if no photos exist for old BIB
  }

  // 4. Update public.bib_photos rows referencing the old BIB
  try {
    const { data: photoRows, error: photoQueryErr } = await supabaseAdmin
      .from('bib_photos')
      .select('id, bibs, image_url, title, alt')
      .contains('bibs', [cleanOldBib]);

    if (!photoQueryErr && Array.isArray(photoRows) && photoRows.length > 0) {
      await Promise.all(
        photoRows.map(async (row) => {
          const currentBibs = Array.isArray(row.bibs) ? row.bibs : [];
          const nextBibs = Array.from(
            new Set(
              currentBibs.map((b) => {
                const upper = String(b || '').trim().toUpperCase();
                return upper === cleanOldBib ? cleanNewBib : upper;
              })
            )
          ).filter(Boolean);

          const rawUrl = typeof row.image_url === 'string' ? row.image_url : '';
          const oldPrefix = `bibs/${cleanOldBib}/`;
          const nextImageUrl = rawUrl.startsWith(oldPrefix)
            ? `bibs/${cleanNewBib}/${rawUrl.slice(oldPrefix.length)}`
            : rawUrl;

          const nextTitle =
            typeof row.title === 'string'
              ? row.title.split(cleanOldBib).join(cleanNewBib)
              : row.title;
          const nextAlt =
            typeof row.alt === 'string'
              ? row.alt.split(cleanOldBib).join(cleanNewBib)
              : row.alt;

          await supabaseAdmin
            .from('bib_photos')
            .update({
              bibs: nextBibs,
              image_url: nextImageUrl,
              title: nextTitle,
              alt: nextAlt,
            })
            .eq('id', row.id);
        })
      );
    }
  } catch {
    // Non-blocking if bib_photos table isn't provisioned
  }
}

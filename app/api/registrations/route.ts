import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  authenticateSupabaseCaller,
  bindEmailToBibServer,
  computeServerTotalAmount,
  generateUniqueBib,
  getServerSupabaseAdmin,
  listAllChangeRequests,
  listAllRegistrations,
  readRegistrationByUserId,
  writeRegistrationRecord,
  type ServerParticipantRecord,
} from '@/lib/server-registrations';
import type {
  BloodType,
  JerseySize,
  ParticipantTier,
  RaceCategory,
} from '@/lib/saidrun-constants';

const VALID_CATEGORIES = new Set<RaceCategory>(['5k', '10k']);
const VALID_TIERS = new Set<ParticipantTier>(['civitas', 'alumni', 'umum']);
const VALID_JERSEYS = new Set<JerseySize>(['S', 'M', 'L', 'XL']);
const VALID_BLOOD_TYPES = new Set<BloodType>(['A', 'B', 'AB', 'O']);

function cleanStr(val: unknown, maxLen: number): string {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

export async function GET(req: NextRequest) {
  try {
    if (req.nextUrl.searchParams.get('summary') === '1') {
      const supabaseAdmin = getServerSupabaseAdmin();
      if (!supabaseAdmin) {
        return NextResponse.json({
          totalRegistered: 0,
          verifiedCount: 0,
          pendingPaymentCount: 0,
          claimedRacePackCount: 0,
          quota5kRemaining: 1000,
          quota10kRemaining: 500,
        });
      }
      const all = await listAllRegistrations(supabaseAdmin);
      const active = all.filter((p) => p.status !== 'Ditolak');
      const count5k = active.filter((p) => p.category === '5k').length;
      const count10k = active.filter((p) => p.category === '10k').length;
      return NextResponse.json({
        totalRegistered: active.length,
        verifiedCount: all.filter((p) => p.status === 'Terverifikasi').length,
        pendingPaymentCount: all.filter(
          (p) => p.status === 'Menunggu Pembayaran' || p.status === 'Perlu Pemeriksaan'
        ).length,
        claimedRacePackCount: all.filter((p) => p.racePackClaimed).length,
        quota5kRemaining: Math.max(0, 1000 - count5k),
        quota10kRemaining: Math.max(0, 500 - count10k),
      });
    }

    const caller = await authenticateSupabaseCaller(req);
    if (!caller.ok) {
      return NextResponse.json({ error: caller.error }, { status: caller.status });
    }

    if (caller.role === 'admin') {
      const [participants, changeRequests] = await Promise.all([
        listAllRegistrations(caller.supabaseAdmin),
        listAllChangeRequests(caller.supabaseAdmin),
      ]);
      return NextResponse.json({ participants, changeRequests });
    }

    const [ownRecord, allChangeRequests] = await Promise.all([
      readRegistrationByUserId(caller.supabaseAdmin, caller.userId),
      listAllChangeRequests(caller.supabaseAdmin),
    ]);

    const ownChangeRequests = allChangeRequests.filter(
      (cr) => cr.userId === caller.userId
    );

    return NextResponse.json({
      participants: ownRecord ? [ownRecord] : [],
      changeRequests: ownChangeRequests,
    });
  } catch {
    return NextResponse.json(
      { error: 'Gagal memuat data pendaftaran dari server.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const caller = await authenticateSupabaseCaller(req);
    if (!caller.ok) {
      return NextResponse.json({ error: caller.error }, { status: caller.status });
    }

    if (caller.role === 'admin') {
      return NextResponse.json(
        { error: 'Akun Admin tidak dapat digunakan untuk mendaftar sebagai peserta.' },
        { status: 403 }
      );
    }

    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: 'Format data pendaftaran tidak valid.' }, { status: 400 });
    }

    const syncFromLocal = body.syncFromLocal === true;
    const existing = await readRegistrationByUserId(caller.supabaseAdmin, caller.userId);
    if (existing && existing.status !== 'Ditolak') {
      if (syncFromLocal) {
        return NextResponse.json({ ok: true, participant: existing });
      }
      return NextResponse.json(
        {
          error:
            existing.status === 'Terverifikasi'
              ? 'Akun Anda sudah terdaftar dan terverifikasi untuk SAID RUN 2026.'
              : 'Akun Anda sudah memiliki pendaftaran aktif yang sedang menunggu verifikasi pembayaran.',
          participant: existing,
        },
        { status: 409 }
      );
    }

    const category = cleanStr(body.category, 10) as RaceCategory;
    const tier = cleanStr(body.tier, 20) as ParticipantTier;
    const jerseySize = cleanStr(body.jerseySize, 5) as JerseySize;
    const bloodType = cleanStr(body.bloodType, 5) as BloodType;

    if (!VALID_CATEGORIES.has(category)) {
      return NextResponse.json({ error: 'Kategori lomba tidak valid.' }, { status: 400 });
    }
    if (!VALID_TIERS.has(tier)) {
      return NextResponse.json({ error: 'Kategori peserta tidak valid.' }, { status: 400 });
    }
    if (!VALID_JERSEYS.has(jerseySize)) {
      return NextResponse.json({ error: 'Ukuran jersey tidak valid.' }, { status: 400 });
    }
    if (!VALID_BLOOD_TYPES.has(bloodType)) {
      return NextResponse.json({ error: 'Golongan darah tidak valid.' }, { status: 400 });
    }

    const fullName = cleanStr(body.fullName, 120) || caller.fullName;
    const bibName = (cleanStr(body.bibName, 30) || fullName.toUpperCase()).slice(0, 30);
    const identityNumber =
      tier === 'umum' ? '-' : cleanStr(body.identityNumber, 40);
    const phone = cleanStr(body.phone, 30);
    const community = cleanStr(body.community, 80);
    const emergencyName = cleanStr(body.emergencyName, 120);
    const emergencyRelation = cleanStr(body.emergencyRelation, 60);
    const emergencyPhone = cleanStr(body.emergencyPhone, 30);
    const medicalHistory = cleanStr(body.medicalHistory, 400) || 'Tidak ada.';
    const promoCode = cleanStr(body.promoCode, 40);
    const hasInsurance = body.hasInsurance === true;

    if (!fullName || !bibName || !phone || !community) {
      return NextResponse.json(
        { error: 'Lengkapi seluruh data wajib pada profil peserta.' },
        { status: 400 }
      );
    }
    if (tier !== 'umum' && !identityNumber) {
      return NextResponse.json(
        { error: 'Nomor NIM wajib diisi untuk kategori Civitas UIN RMS dan Alumni.' },
        { status: 400 }
      );
    }
    if (!emergencyName || !emergencyRelation || !emergencyPhone) {
      return NextResponse.json(
        { error: 'Lengkapi seluruh data kontak darurat peserta.' },
        { status: 400 }
      );
    }

    const { totalAmount, appliedPromo } = computeServerTotalAmount({
      category,
      tier,
      hasInsurance,
      promoCode,
    });

    const requestedTrxId = cleanStr(body.trxId, 40);
    const trxId =
      syncFromLocal && /^TRX-SR26-[A-Z0-9]{4,16}$/.test(requestedTrxId)
        ? requestedTrxId
        : `TRX-SR26-${crypto.randomInt(10000, 99999)}`;

    const nowIso = new Date().toISOString();
    const record: ServerParticipantRecord = {
      id: `reg-${caller.userId}`,
      userId: caller.userId,
      bib: null,
      token: null,
      trxId,
      fullName,
      bibName,
      email: caller.email,
      identityNumber,
      phone,
      community,
      category,
      tier,
      jerseySize,
      emergencyName,
      emergencyRelation,
      emergencyPhone,
      bloodType,
      medicalHistory,
      hasInsurance,
      promoCode: appliedPromo,
      totalAmount,
      paidAmount: 0,
      status: 'Menunggu Pembayaran',
      paymentNote: 'Menunggu verifikasi pembayaran QRIS oleh Admin',
      racePackClaimed: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await writeRegistrationRecord(caller.supabaseAdmin, record);

    return NextResponse.json({
      ok: true,
      participant: record,
    });
  } catch {
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat menyimpan pendaftaran ke server.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const caller = await authenticateSupabaseCaller(req);
    if (!caller.ok) {
      return NextResponse.json({ error: caller.error }, { status: caller.status });
    }
    if (caller.role !== 'admin') {
      return NextResponse.json(
        { error: 'Hanya Admin yang dapat memproses verifikasi pembayaran atau Race Pack.' },
        { status: 403 }
      );
    }

    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: 'Format permintaan tidak valid.' }, { status: 400 });
    }

    const action = cleanStr(body.action, 40);
    const allRecords = await listAllRegistrations(caller.supabaseAdmin);

    if (action === 'review_payment') {
      const participantId = cleanStr(body.participantId, 100);
      const approve = body.approve === true;
      const target = allRecords.find(
        (r) => r.id === participantId || r.userId === participantId
      );
      if (!target) {
        return NextResponse.json(
          { error: 'Data pendaftaran peserta tidak ditemukan di server.' },
          { status: 404 }
        );
      }

      const nowIso = new Date().toISOString();
      if (!approve) {
        const updated: ServerParticipantRecord = {
          ...target,
          status: 'Ditolak',
          paymentNote: 'Ditolak panitia & kuota dilepas',
          updatedAt: nowIso,
        };
        await writeRegistrationRecord(caller.supabaseAdmin, updated);
        return NextResponse.json({ ok: true, participant: updated });
      }

      const generated =
        target.bib && target.token
          ? { bib: target.bib, token: target.token }
          : generateUniqueBib(target.category, allRecords);

      const updated: ServerParticipantRecord = {
        ...target,
        bib: generated.bib,
        token: generated.token,
        paidAmount: target.totalAmount,
        status: 'Terverifikasi',
        paymentNote: undefined,
        updatedAt: nowIso,
      };

      await writeRegistrationRecord(caller.supabaseAdmin, updated);
      await bindEmailToBibServer(
        caller.supabaseAdmin,
        updated.email,
        generated.bib,
        updated.userId
      );

      return NextResponse.json({ ok: true, participant: updated });
    }

    if (action === 'claim_racepack') {
      const tokenOrBib = cleanStr(body.tokenOrBib, 60).toUpperCase();
      if (!tokenOrBib) {
        return NextResponse.json(
          { error: 'Masukkan Token QR atau Nomor BIB peserta.' },
          { status: 400 }
        );
      }

      const target = allRecords.find(
        (r) =>
          (r.token && r.token.toUpperCase() === tokenOrBib) ||
          (r.bib && r.bib.toUpperCase() === tokenOrBib)
      );

      if (!target) {
        return NextResponse.json(
          { error: 'Token QR atau Nomor BIB tidak ditemukan.' },
          { status: 404 }
        );
      }
      if (target.status !== 'Terverifikasi') {
        return NextResponse.json(
          { error: 'Peserta belum terverifikasi pembayarannya.' },
          { status: 400 }
        );
      }
      if (target.racePackClaimed) {
        return NextResponse.json(
          { error: 'Race Pack sudah diambil sebelumnya (cegah klaim ganda).' },
          { status: 409 }
        );
      }

      const now = new Date();
      const claimedAtText = `${now.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })} WIB`;

      const updated: ServerParticipantRecord = {
        ...target,
        racePackClaimed: true,
        racePackClaimedAt: claimedAtText,
        chipTime: target.chipTime || (target.category === '5k' ? '00:29:45' : '00:54:12'),
        rank: target.rank || (target.category === '5k' ? '#42 / 843' : '#39 / 413'),
        updatedAt: now.toISOString(),
      };

      await writeRegistrationRecord(caller.supabaseAdmin, updated);
      return NextResponse.json({ ok: true, participant: updated });
    }

    return NextResponse.json({ error: 'Aksi tidak dikenali.' }, { status: 400 });
  } catch {
    return NextResponse.json(
      { error: 'Terjadi gangguan saat memperbarui data peserta di server.' },
      { status: 500 }
    );
  }
}

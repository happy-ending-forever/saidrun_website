import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  authenticateSupabaseCaller,
  computeServerTotalAmount,
  generateBibForCategoryChange,
  listAllRegistrations,
  migrateBibAcrossDatabaseAndStorage,
  readChangeRequestById,
  readRegistrationByUserId,
  writeChangeRequestRecord,
  writeRegistrationRecord,
  type ServerChangeRequest,
} from '@/lib/server-registrations';
import type { JerseySize, RaceCategory } from '@/lib/saidrun-constants';

const VALID_JERSEYS = new Set<JerseySize>(['S', 'M', 'L', 'XL']);
const VALID_CATEGORY_LABELS = new Set(['5K Fun Run', '10K Competitive']);

export async function POST(req: NextRequest) {
  try {
    const caller = await authenticateSupabaseCaller(req);
    if (!caller.ok) {
      return NextResponse.json({ error: caller.error }, { status: caller.status });
    }
    if (caller.role !== 'peserta') {
      return NextResponse.json(
        { error: 'Hanya akun peserta yang dapat mengajukan perubahan data.' },
        { status: 403 }
      );
    }

    let body: { field?: unknown; newValue?: unknown };
    try {
      body = (await req.json()) as { field?: unknown; newValue?: unknown };
    } catch {
      return NextResponse.json({ error: 'Format permintaan tidak valid.' }, { status: 400 });
    }

    const field = body.field === 'jerseySize' || body.field === 'category' ? body.field : null;
    const newValue = typeof body.newValue === 'string' ? body.newValue.trim() : '';

    if (!field) {
      return NextResponse.json({ error: 'Jenis perubahan tidak valid.' }, { status: 400 });
    }
    if (field === 'jerseySize' && !VALID_JERSEYS.has(newValue as JerseySize)) {
      return NextResponse.json({ error: 'Ukuran jersey baru tidak valid.' }, { status: 400 });
    }
    if (field === 'category' && !VALID_CATEGORY_LABELS.has(newValue)) {
      return NextResponse.json({ error: 'Kategori lomba baru tidak valid.' }, { status: 400 });
    }

    const registration = await readRegistrationByUserId(caller.supabaseAdmin, caller.userId);
    if (!registration) {
      return NextResponse.json(
        { error: 'Data pendaftaran lomba Anda belum ditemukan di server.' },
        { status: 404 }
      );
    }

    const oldValue =
      field === 'jerseySize'
        ? registration.jerseySize
        : registration.category === '5k'
        ? '5K Fun Run'
        : '10K Competitive';

    if (newValue === oldValue) {
      return NextResponse.json(
        { error: 'Nilai baru yang diajukan sama dengan data Anda saat ini.' },
        { status: 400 }
      );
    }

    const createdAt = new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const changeReq: ServerChangeRequest = {
      id: `cr-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
      userId: caller.userId,
      participantId: registration.id,
      participantName: registration.fullName,
      bib: registration.bib || registration.trxId,
      field,
      fieldLabel:
        field === 'jerseySize' ? 'Perubahan Ukuran Jersey' : 'Perubahan Kategori Lomba',
      oldValue,
      newValue,
      status: 'Menunggu',
      createdAt,
    };

    await writeChangeRequestRecord(caller.supabaseAdmin, changeReq);

    return NextResponse.json({ ok: true, changeRequest: changeReq });
  } catch {
    return NextResponse.json(
      { error: 'Gagal mengirim pengajuan perubahan data.' },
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
        { error: 'Hanya Admin yang dapat memproses pengajuan perubahan data.' },
        { status: 403 }
      );
    }

    let body: { requestId?: unknown; approve?: unknown };
    try {
      body = (await req.json()) as { requestId?: unknown; approve?: unknown };
    } catch {
      return NextResponse.json({ error: 'Format permintaan tidak valid.' }, { status: 400 });
    }

    const requestId = typeof body.requestId === 'string' ? body.requestId.trim() : '';
    const approve = body.approve === true;
    if (!/^[a-zA-Z0-9_-]{3,80}$/.test(requestId)) {
      return NextResponse.json({ error: 'ID pengajuan tidak valid.' }, { status: 400 });
    }

    const existingReq = await readChangeRequestById(caller.supabaseAdmin, requestId);
    if (!existingReq) {
      return NextResponse.json(
        { error: 'Pengajuan perubahan data tidak ditemukan.' },
        { status: 404 }
      );
    }

    let updatedReq: ServerChangeRequest = {
      ...existingReq,
      status: approve ? 'Disetujui' : 'Ditolak',
    };
    await writeChangeRequestRecord(caller.supabaseAdmin, updatedReq);

    let updatedParticipant = null;
    if (approve && existingReq.userId) {
      const reg = await readRegistrationByUserId(caller.supabaseAdmin, existingReq.userId);
      if (reg) {
        if (existingReq.field === 'jerseySize' && VALID_JERSEYS.has(existingReq.newValue as JerseySize)) {
          updatedParticipant = {
            ...reg,
            jerseySize: existingReq.newValue as JerseySize,
            updatedAt: new Date().toISOString(),
          };
          await writeRegistrationRecord(caller.supabaseAdmin, updatedParticipant);
        } else if (existingReq.field === 'category') {
          const nextCat: RaceCategory = existingReq.newValue.includes('10K') ? '10k' : '5k';
          const nextTotals = computeServerTotalAmount({
            category: nextCat,
            tier: reg.tier,
            hasInsurance: reg.hasInsurance,
            promoCode: reg.promoCode,
          });

          const oldBib = reg.bib ? reg.bib.trim().toUpperCase() : null;
          const expectedPrefix = nextCat === '5k' ? '5K-' : '10K-';
          let nextBib = reg.bib;
          let nextToken = reg.token;

          if (oldBib && !oldBib.startsWith(expectedPrefix)) {
            const allRecords = await listAllRegistrations(caller.supabaseAdmin);
            const reassigned = generateBibForCategoryChange(nextCat, oldBib, allRecords);
            nextBib = reassigned.bib;
            nextToken = reassigned.token;
          }

          updatedParticipant = {
            ...reg,
            category: nextCat,
            bib: nextBib,
            token: nextToken,
            totalAmount: nextTotals.totalAmount,
            paidAmount: reg.status === 'Terverifikasi' ? nextTotals.totalAmount : reg.paidAmount,
            updatedAt: new Date().toISOString(),
          };
          await writeRegistrationRecord(caller.supabaseAdmin, updatedParticipant);

          if (oldBib && nextBib && oldBib !== nextBib) {
            await migrateBibAcrossDatabaseAndStorage(caller.supabaseAdmin, {
              userId: reg.userId,
              participantId: reg.id,
              email: reg.email,
              oldBib,
              newBib: nextBib,
            });
            updatedReq = {
              ...updatedReq,
              bib: nextBib,
            };
            await writeChangeRequestRecord(caller.supabaseAdmin, updatedReq);
          }
        }
      }
    }

    return NextResponse.json({
      ok: true,
      changeRequest: updatedReq,
      participant: updatedParticipant,
    });
  } catch {
    return NextResponse.json(
      { error: 'Gagal memproses pengajuan perubahan data.' },
      { status: 500 }
    );
  }
}

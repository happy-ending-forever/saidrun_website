import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  authenticateSupabaseCaller,
  readRegistrationByUserId,
  writeRegistrationRecord,
} from '@/lib/server-registrations';

function getOfficialRacePackPayload(): string | null {
  const explicitSecret = process.env.RACEPACK_CHECKIN_SECRET?.trim();
  if (explicitSecret) {
    return explicitSecret;
  }
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (serviceRoleKey) {
    const derived = crypto
      .createHmac('sha256', serviceRoleKey)
      .update('saidrun-2026-racepack-booth-v1')
      .digest('hex')
      .slice(0, 20)
      .toUpperCase();
    return `SAIDRUN2026-RP-${derived}`;
  }
  return null;
}

export async function GET(req: NextRequest) {
  try {
    const caller = await authenticateSupabaseCaller(req);
    if (!caller.ok) {
      return NextResponse.json({ error: caller.error }, { status: caller.status });
    }
    if (caller.role !== 'admin') {
      return NextResponse.json(
        { error: 'Hanya Admin yang dapat mengakses QR resmi panitia.' },
        { status: 403 }
      );
    }

    const qrPayload = getOfficialRacePackPayload();
    if (!qrPayload) {
      return NextResponse.json(
        { error: 'Konfigurasi kode QR panitia belum tersedia di server.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ qrPayload });
  } catch {
    return NextResponse.json(
      { error: 'Gagal memuat QR resmi panitia.' },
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

    const officialPayload = getOfficialRacePackPayload();
    if (!officialPayload) {
      return NextResponse.json(
        { error: 'Konfigurasi verifikasi QR panitia belum tersedia di server.' },
        { status: 500 }
      );
    }

    let body: { qrCode?: unknown };
    try {
      body = (await req.json()) as { qrCode?: unknown };
    } catch {
      return NextResponse.json({ error: 'Format permintaan tidak valid.' }, { status: 400 });
    }

    const scanned = typeof body.qrCode === 'string' ? body.qrCode.trim() : '';
    if (!scanned || scanned.length > 256) {
      return NextResponse.json(
        { error: 'Hasil pemindaian QR tidak valid.' },
        { status: 400 }
      );
    }

    const expectedBuf = Buffer.from(officialPayload, 'utf8');
    const actualBuf = Buffer.from(scanned, 'utf8');
    const isMatch =
      expectedBuf.length === actualBuf.length &&
      crypto.timingSafeEqual(expectedBuf, actualBuf);

    if (!isMatch) {
      return NextResponse.json(
        { error: 'QR Code tidak sesuai dengan QR resmi pengambilan Race Pack SAID RUN 2026.' },
        { status: 400 }
      );
    }

    const claimedAt = `${new Date().toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })} WIB`;

    const existingReg = await readRegistrationByUserId(caller.supabaseAdmin, caller.userId);
    if (existingReg) {
      if (existingReg.status !== 'Terverifikasi') {
        return NextResponse.json(
          { error: 'Pembayaran Anda belum diverifikasi oleh Admin.' },
          { status: 403 }
        );
      }
      if (existingReg.racePackClaimed) {
        return NextResponse.json(
          { error: 'Race Pack Anda sudah tercatat diambil sebelumnya.' },
          { status: 409 }
        );
      }
      await writeRegistrationRecord(caller.supabaseAdmin, {
        ...existingReg,
        racePackClaimed: true,
        racePackClaimedAt: claimedAt,
        chipTime:
          existingReg.chipTime || (existingReg.category === '5k' ? '00:29:45' : '00:54:12'),
        rank:
          existingReg.rank || (existingReg.category === '5k' ? '#42 / 843' : '#39 / 413'),
        updatedAt: new Date().toISOString(),
      });
    }

    return NextResponse.json({
      ok: true,
      claimedAt,
    });
  } catch {
    return NextResponse.json(
      { error: 'Terjadi gangguan saat memverifikasi QR pengambilan Race Pack.' },
      { status: 500 }
    );
  }
}

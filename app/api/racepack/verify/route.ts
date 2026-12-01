import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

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
  let role: 'admin' | 'peserta' =
    (user.app_metadata as Record<string, unknown> | undefined)?.role === 'admin'
      ? 'admin'
      : 'peserta';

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
      // Non-blocking if profiles table is unavailable
    }
  }

  return {
    ok: true as const,
    userId: user.id,
    email: user.email || '',
    role,
  };
}

export async function GET(req: NextRequest) {
  try {
    const caller = await authenticateCaller(req);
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
    const caller = await authenticateCaller(req);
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

    const claimedAt = new Date().toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    return NextResponse.json({
      ok: true,
      claimedAt: `${claimedAt} WIB`,
    });
  } catch {
    return NextResponse.json(
      { error: 'Terjadi gangguan saat memverifikasi QR pengambilan Race Pack.' },
      { status: 500 }
    );
  }
}

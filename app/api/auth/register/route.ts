import { NextRequest, NextResponse } from 'next/server';
import { getServerSupabaseAdmin } from '@/lib/server-registrations';
import { verifyEmailOnServer } from '@/lib/email-validator';

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 10;
const registrationAttempts = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  if (registrationAttempts.size > 500) {
    for (const [key, entry] of registrationAttempts.entries()) {
      if (entry.resetAt <= now) {
        registrationAttempts.delete(key);
      }
    }
  }

  const current = registrationAttempts.get(clientKey);
  if (!current || current.resetAt <= now) {
    registrationAttempts.set(clientKey, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    return true;
  }

  if (current.count >= RATE_LIMIT_MAX_ATTEMPTS) {
    return false;
  }

  current.count += 1;
  return true;
}

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req);
    if (!checkRateLimit(clientIp)) {
      return NextResponse.json(
        {
          error:
            'Terlalu banyak percobaan pendaftaran dari perangkat ini. Tunggu beberapa menit lalu coba lagi.',
        },
        { status: 429 }
      );
    }

    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: 'Format permintaan pendaftaran tidak valid.' },
        { status: 400 }
      );
    }

    const fullName =
      typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 120) : '';
    const rawEmail =
      typeof body.email === 'string' ? body.email.trim().slice(0, 254) : '';
    const phone =
      typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const agreed = body.agreed === true;

    if (!agreed) {
      return NextResponse.json(
        { error: 'Anda wajib menyetujui kebijakan privasi UU PDP.' },
        { status: 400 }
      );
    }

    if (fullName.length < 2) {
      return NextResponse.json(
        { error: 'Nama lengkap minimal terdiri dari 2 karakter.' },
        { status: 400 }
      );
    }

    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length < 9 || phoneDigits.length > 16) {
      return NextResponse.json(
        { error: 'Masukkan nomor HP/WhatsApp yang valid (9–16 digit).' },
        { status: 400 }
      );
    }

    if (password.length < 8 || password.length > 128) {
      return NextResponse.json(
        { error: 'Kata sandi harus terdiri dari 8 hingga 128 karakter.' },
        { status: 400 }
      );
    }

    const emailCheck = await verifyEmailOnServer(rawEmail);
    if (!emailCheck.valid) {
      return NextResponse.json(
        { error: emailCheck.error || 'Alamat email tidak valid.' },
        { status: 400 }
      );
    }

    const supabaseAdmin = getServerSupabaseAdmin();
    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Konfigurasi server Supabase belum lengkap (SUPABASE_SERVICE_ROLE_KEY).' },
        { status: 500 }
      );
    }

    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: emailCheck.normalizedEmail,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        phone,
      },
      app_metadata: {
        role: 'peserta',
      },
    });

    if (createError || !created.user) {
      const lower = (createError?.message || '').toLowerCase();
      if (lower.includes('already') || lower.includes('registered') || lower.includes('exists')) {
        return NextResponse.json(
          { error: 'Email ini sudah terdaftar. Silakan masuk menggunakan tab Masuk.' },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: createError?.message || 'Gagal mendaftarkan akun di server.' },
        { status: 400 }
      );
    }

    try {
      await supabaseAdmin.from('profiles').upsert(
        {
          id: created.user.id,
          full_name: fullName,
          email: emailCheck.normalizedEmail,
          phone,
          role: 'peserta',
        },
        { onConflict: 'id' }
      );
    } catch {
      // Non-blocking if auth trigger already handled profile creation
    }

    return NextResponse.json({
      ok: true,
      email: emailCheck.normalizedEmail,
    });
  } catch {
    return NextResponse.json(
      { error: 'Terjadi kesalahan server saat memproses pendaftaran akun.' },
      { status: 500 }
    );
  }
}

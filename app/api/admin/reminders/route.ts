import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';

interface RecipientTarget {
  email: string;
  name: string;
}

interface ReminderRequestBody {
  subject?: unknown;
  message?: unknown;
  sendMode?: unknown;
  scheduledAt?: unknown;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatBrevoError(rawMessage: string, status: number): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes('unrecognised ip') || lower.includes('authorised_ips')) {
    const ipMatch = rawMessage.match(/address\s+([0-9a-fA-F:.]+)/);
    const detectedIp = ipMatch ? ipMatch[1] : 'server saat ini';
    return `Brevo memblokir akses karena pembatasan IP aktif (IP terdeteksi: ${detectedIp}). Buka Brevo → Security → Authorised IPs (https://app.brevo.com/security/authorised_ips), lalu nonaktifkan pembatasan IP atau tambahkan IP tersebut.`;
  }
  if (lower.includes('sender') && (lower.includes('valid') || lower.includes('verify') || lower.includes('active'))) {
    return 'Alamat email pengirim belum terverifikasi di Brevo. Pastikan email pengirim berstatus Verified di menu Senders Brevo.';
  }
  if (lower.includes('scheduledat') || lower.includes('schedule')) {
    return `Waktu penjadwalan ditolak Brevo: ${rawMessage}`;
  }
  if (status === 401 || lower.includes('key')) {
    return 'API Key Brevo tidak valid atau tidak memiliki izin kirim SMTP.';
  }
  return rawMessage || 'Gagal mengirim email melalui Brevo.';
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
      error: 'Sesi login telah berakhir. Silakan masuk ulang.',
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
      error: 'Hanya akun Admin yang diizinkan mengelola pengingat email.',
    };
  }

  return {
    ok: true as const,
    supabaseAdmin,
    adminEmail: user.email || '',
  };
}

async function fetchRegisteredParticipantEmails(
  supabaseAdmin: NonNullable<ReturnType<typeof getServerSupabaseAdmin>>
): Promise<RecipientTarget[]> {
  const map = new Map<string, RecipientTarget>();
  const adminIds = new Set<string>();
  const adminEmails = new Set<string>();

  try {
    const { data: profiles } = await supabaseAdmin
      .from('profiles')
      .select('id, email, full_name, role');

    if (Array.isArray(profiles)) {
      for (const row of profiles) {
        const rowId = typeof row.id === 'string' ? row.id : '';
        const rawEmail = typeof row.email === 'string' ? row.email.trim().toLowerCase() : '';
        const rawName = typeof row.full_name === 'string' ? row.full_name.trim() : '';
        const role = typeof row.role === 'string' ? row.role : 'peserta';

        if (role === 'admin') {
          if (rowId) adminIds.add(rowId);
          if (rawEmail) adminEmails.add(rawEmail);
          continue;
        }

        if (rawEmail && EMAIL_REGEX.test(rawEmail)) {
          map.set(rawEmail, {
            email: rawEmail,
            name: rawName || rawEmail.split('@')[0],
          });
        }
      }
    }
  } catch {
    // Non-blocking if profiles table is not created yet
  }

  let page = 1;
  const perPage = 200;
  while (page <= 10) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
    if (error || !data?.users?.length) break;

    for (const u of data.users) {
      const email = (u.email || '').trim().toLowerCase();
      const metaRole = (u.app_metadata as Record<string, unknown> | undefined)?.role;
      const isAdminUser =
        metaRole === 'admin' || adminIds.has(u.id) || (email && adminEmails.has(email));

      if (isAdminUser || !email || !EMAIL_REGEX.test(email)) {
        continue;
      }

      const metaName =
        typeof (u.user_metadata as Record<string, unknown> | undefined)?.full_name === 'string'
          ? String((u.user_metadata as Record<string, unknown>).full_name).trim()
          : '';

      if (!map.has(email)) {
        map.set(email, {
          email,
          name: metaName || email.split('@')[0],
        });
      }
    }

    if (data.users.length < perPage) break;
    page += 1;
  }

  return Array.from(map.values());
}

function getBrevoConfig() {
  const apiKey = process.env.BREVO_API_KEY?.trim() || '';
  const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim() || '';
  const senderName =
    process.env.BREVO_SENDER_NAME?.trim() ||
    process.env.BREVO_SENDER_NAM?.trim() ||
    'PANITIA SAID RUN';

  return {
    apiKey,
    senderEmail,
    senderName,
    isConfigured: Boolean(apiKey && senderEmail && EMAIL_REGEX.test(senderEmail)),
  };
}

function buildReminderHtml(params: {
  recipientName: string;
  subject: string;
  message: string;
  senderName: string;
}): string {
  const safeName = escapeHtml(params.recipientName);
  const safeSubject = escapeHtml(params.subject);
  const safeSender = escapeHtml(params.senderName);
  const safeMessageHtml = escapeHtml(params.message).replace(/\r?\n/g, '<br />');

  return `<!DOCTYPE html>
<html lang="id">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:24px;background-color:#F4F8F7;font-family:Arial,Helvetica,sans-serif;color:#111C1B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#FFFFFF;border-radius:12px;overflow:hidden;border:1px solid #D5E2DF;">
    <tr>
      <td style="background:#006A64;padding:20px 24px;color:#FFFFFF;">
        <p style="margin:0;font-size:12px;letter-spacing:1px;text-transform:uppercase;opacity:0.9;">SAID RUN 2026 • UIN Raden Mas Said Surakarta</p>
        <h1 style="margin:6px 0 0;font-size:20px;line-height:1.3;">${safeSubject}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;font-size:15px;line-height:1.6;color:#22302E;">
        <p style="margin:0 0 14px;">Halo <strong>${safeName}</strong>,</p>
        <div style="margin:0 0 20px;">${safeMessageHtml}</div>
        <hr style="border:none;border-top:1px solid #E5ECEA;margin:20px 0;" />
        <p style="margin:0;font-size:13px;color:#5A6B68;">
          Salam olahraga,<br />
          <strong>${safeSender}</strong>
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await verifyAdminCaller(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const recipients = await fetchRegisteredParticipantEmails(auth.supabaseAdmin);
    const brevo = getBrevoConfig();

    return NextResponse.json({
      totalCount: recipients.length,
      recipients,
      brevoConfigured: brevo.isConfigured,
      senderEmail: brevo.senderEmail,
      senderName: brevo.senderName,
    });
  } catch {
    return NextResponse.json(
      { error: 'Gagal memuat daftar email terdaftar dari server.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await verifyAdminCaller(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const brevo = getBrevoConfig();
    if (!brevo.isConfigured) {
      return NextResponse.json(
        { error: 'Konfigurasi Brevo API pada server belum lengkap.' },
        { status: 400 }
      );
    }

    let body: ReminderRequestBody;
    try {
      body = (await req.json()) as ReminderRequestBody;
    } catch {
      return NextResponse.json({ error: 'Format permintaan tidak valid.' }, { status: 400 });
    }

    const rawSubject =
      typeof body.subject === 'string' ? body.subject.replace(/[\r\n]+/g, ' ').trim() : '';
    const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
    const sendMode =
      body.sendMode === 'schedule' ? 'schedule' : body.sendMode === 'now' ? 'now' : null;
    const rawScheduledAt = typeof body.scheduledAt === 'string' ? body.scheduledAt.trim() : '';

    if (rawSubject.length < 3 || rawSubject.length > 160) {
      return NextResponse.json(
        { error: 'Subjek email wajib diisi (3–160 karakter).' },
        { status: 400 }
      );
    }

    if (rawMessage.length < 5 || rawMessage.length > 5000) {
      return NextResponse.json(
        { error: 'Isi pesan pengingat wajib diisi (5–5000 karakter).' },
        { status: 400 }
      );
    }

    if (!sendMode) {
      return NextResponse.json(
        { error: 'Pilih mode pengiriman: Kirim Sekarang atau Jadwalkan.' },
        { status: 400 }
      );
    }

    let scheduledIso: string | undefined;
    if (sendMode === 'schedule') {
      if (!rawScheduledAt) {
        return NextResponse.json(
          { error: 'Tanggal dan waktu penjadwalan wajib diisi.' },
          { status: 400 }
        );
      }
      const parsedDate = new Date(rawScheduledAt);
      if (Number.isNaN(parsedDate.getTime())) {
        return NextResponse.json(
          { error: 'Format tanggal dan waktu penjadwalan tidak valid.' },
          { status: 400 }
        );
      }
      if (parsedDate.getTime() <= Date.now() + 30_000) {
        return NextResponse.json(
          { error: 'Waktu penjadwalan harus di masa depan.' },
          { status: 400 }
        );
      }
      scheduledIso = parsedDate.toISOString();
    }

    const recipients = await fetchRegisteredParticipantEmails(auth.supabaseAdmin);
    if (recipients.length === 0) {
      return NextResponse.json(
        { error: 'Belum ada email peserta yang terdaftar di Supabase.' },
        { status: 400 }
      );
    }

    let sentCount = 0;
    let failedCount = 0;
    let firstErrorMessage = '';
    let firstErrorStatus = 422;
    const messageIds: string[] = [];

    const chunkSize = 5;
    for (let i = 0; i < recipients.length; i += chunkSize) {
      const chunk = recipients.slice(i, i + chunkSize);
      const results = await Promise.all(
        chunk.map(async (recipient) => {
          const payload: Record<string, unknown> = {
            sender: {
              name: brevo.senderName,
              email: brevo.senderEmail,
            },
            replyTo: {
              name: brevo.senderName,
              email: brevo.senderEmail,
            },
            to: [
              {
                email: recipient.email,
                name: recipient.name,
              },
            ],
            subject: rawSubject,
            htmlContent: buildReminderHtml({
              recipientName: recipient.name,
              subject: rawSubject,
              message: rawMessage,
              senderName: brevo.senderName,
            }),
            textContent: `Halo ${recipient.name},\n\n${rawMessage}\n\nSalam olahraga,\n${brevo.senderName}`,
          };

          if (scheduledIso) {
            payload.scheduledAt = scheduledIso;
          }

          try {
            const res = await fetch(BREVO_ENDPOINT, {
              method: 'POST',
              headers: {
                accept: 'application/json',
                'content-type': 'application/json',
                'api-key': brevo.apiKey,
              },
              body: JSON.stringify(payload),
              signal: AbortSignal.timeout(15000),
            });

            const data = (await res.json().catch(() => ({}))) as {
              messageId?: string;
              message?: string;
            };

            return { ok: res.ok, status: res.status, data };
          } catch {
            return {
              ok: false,
              status: 422,
              data: { message: 'Koneksi server ke API Brevo gagal atau timeout.' },
            };
          }
        })
      );

      for (const r of results) {
        if (r.ok) {
          sentCount += 1;
          if (r.data.messageId) {
            messageIds.push(r.data.messageId);
          }
        } else {
          failedCount += 1;
          if (!firstErrorMessage && r.data?.message) {
            firstErrorMessage = r.data.message;
            firstErrorStatus = r.status;
          }
        }
      }
    }

    if (sentCount === 0) {
      return NextResponse.json(
        { error: formatBrevoError(firstErrorMessage, firstErrorStatus) },
        { status: 422 }
      );
    }

    return NextResponse.json({
      ok: true,
      sendMode,
      scheduledAt: scheduledIso || null,
      sentCount,
      failedCount,
      totalRecipients: recipients.length,
      messageIds,
    });
  } catch {
    return NextResponse.json(
      { error: 'Terjadi gangguan pada server saat memproses pengiriman email.' },
      { status: 500 }
    );
  }
}

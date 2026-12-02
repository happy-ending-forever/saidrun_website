import dns from 'dns/promises';
import { validateEmailRules, type EmailValidationResult } from './email-rules';

const WELL_KNOWN_MAIL_DOMAINS = new Set<string>([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.id',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'icloud.com',
  'me.com',
]);

async function checkDomainHasMx(domain: string): Promise<boolean> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    const mxRecords = await Promise.race([
      dns.resolveMx(domain),
      new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error('DNS_TIMEOUT')), 4000);
      }),
    ]);

    if (!Array.isArray(mxRecords) || mxRecords.length === 0) {
      return false;
    }

    // Reject RFC 7505 Null MX (exchange '' or '.')
    return mxRecords.some(
      (rec) => typeof rec.exchange === 'string' && rec.exchange.trim() !== '' && rec.exchange.trim() !== '.'
    );
  } catch (err) {
    const code = (err as { code?: string; message?: string })?.code || '';
    const msg = (err as { message?: string })?.message || '';
    if (code === 'ENOTFOUND' || code === 'ENODATA' || code === 'ENOTIMP') {
      return false;
    }
    // On transient resolver timeout for well-known domains only, allow fallback
    if (msg === 'DNS_TIMEOUT' && WELL_KNOWN_MAIL_DOMAINS.has(domain)) {
      return true;
    }
    return false;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

export async function verifyEmailOnServer(rawEmail: string): Promise<EmailValidationResult> {
  const basic = validateEmailRules(rawEmail);
  if (!basic.valid) {
    return basic;
  }

  const hasMx = await checkDomainHasMx(basic.domain);
  if (!hasMx) {
    return {
      valid: false,
      normalizedEmail: basic.normalizedEmail,
      domain: basic.domain,
      error: `Domain email "@${basic.domain}" tidak ditemukan atau tidak memiliki server penerima email yang aktif.`,
    };
  }

  return basic;
}

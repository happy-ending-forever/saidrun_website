export interface EmailValidationResult {
  valid: boolean;
  normalizedEmail: string;
  domain: string;
  error?: string;
}

const EMAIL_SYNTAX_REGEX =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

const COMMON_DOMAIN_TYPOS: Record<string, string> = {
  'gamil.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gimail.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmail.om': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.cim': 'gmail.com',
  'gmail.id': 'gmail.com',
  'gmail.co.id': 'gmail.com',
  'googlemail.co': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'yhoo.com': 'yahoo.com',
  'yaoo.com': 'yahoo.com',
  'yahoo.co': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'hotmal.com': 'hotmail.com',
  'hotmial.com': 'hotmail.com',
  'hotmail.co': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outllok.com': 'outlook.com',
  'outlook.co': 'outlook.com',
  'iclod.com': 'icloud.com',
  'icloud.co': 'icloud.com',
};

const DISPOSABLE_EMAIL_DOMAINS = new Set<string>([
  '10minutemail.com',
  '10minutemail.net',
  '10minutemail.org',
  '10minmail.com',
  '20minutemail.com',
  '33mail.com',
  'anonaddy.com',
  'binkmail.com',
  'bobmail.info',
  'burnermail.io',
  'chammy.info',
  'deadaddress.com',
  'discard.email',
  'discardmail.com',
  'disposable-email.ml',
  'disposable.com',
  'disposableaddress.com',
  'disposableemailaddresses.com',
  'dispostable.com',
  'dodgeit.com',
  'dropmail.me',
  'e4ward.com',
  'email60.com',
  'emailigo.de',
  'emailinfive.com',
  'emailnator.com',
  'emailondeck.com',
  'emailtemporanea.com',
  'emailtemporario.com.br',
  'emailwarden.com',
  'example.com',
  'example.net',
  'example.org',
  'fakeinbox.com',
  'fakemail.fr',
  'fakemailgenerator.com',
  'fastacura.com',
  'filzmail.com',
  'fakedomain.com',
  'getairmail.com',
  'getnada.com',
  'gmailnator.com',
  'guerrillamail.biz',
  'guerrillamail.com',
  'guerrillamail.de',
  'guerrillamail.info',
  'guerrillamail.net',
  'guerrillamail.org',
  'guerrillamailblock.com',
  'harakirimail.com',
  'hatespam.org',
  'hidemail.de',
  'incognitomail.com',
  'incognitomail.org',
  'inboxbear.com',
  'inboxkitten.com',
  'invalid.com',
  'jetable.org',
  'kasmail.com',
  'klzlk.com',
  'koszmail.pl',
  'kurzepost.de',
  'localhost',
  'mail-temporaire.fr',
  'mail.tm',
  'mailcatch.com',
  'maildrop.cc',
  'mailexpire.com',
  'mailforspam.com',
  'mailinator.com',
  'mailinator.net',
  'mailinator2.com',
  'mailismagic.com',
  'mailme.ir',
  'mailmetrash.com',
  'mailmoat.com',
  'mailnesia.com',
  'mailnull.com',
  'mailscrap.com',
  'mailshell.com',
  'mailsiphon.com',
  'mailtemp.info',
  'mailtothis.com',
  'mintemail.com',
  'mohmal.com',
  'moakt.com',
  'mt2015.com',
  'mytemp.email',
  'mytrashmail.com',
  'nada.email',
  'nobulk.com',
  'noclickemail.com',
  'nogmailspam.info',
  'nomail.xl.cx',
  'nomail2me.com',
  'nospam.ze.tc',
  'nowmymail.com',
  'onewaymail.com',
  'pookmail.com',
  'proxymail.eu',
  'rcpt.at',
  'recode.me',
  'recursor.net',
  'sharklasers.com',
  'shitmail.me',
  'shortmail.net',
  'simplelogin.com',
  'smailpro.com',
  'smellfear.com',
  'snakemail.com',
  'sneakemail.com',
  'sofort-mail.de',
  'spam.la',
  'spamavert.com',
  'spambox.us',
  'spamcannon.com',
  'spamcon.org',
  'spamcorptastic.com',
  'spamcowboy.com',
  'spamday.com',
  'spamex.com',
  'spamfree24.org',
  'spamgourmet.com',
  'spamherelots.com',
  'spamhole.com',
  'spamify.com',
  'spaml.com',
  'spammotel.com',
  'spamobox.com',
  'spamslicer.com',
  'spamspot.com',
  'spamthis.co.uk',
  'superrito.com',
  'temp-mail.io',
  'temp-mail.org',
  'temp-mail.ru',
  'tempail.com',
  'tempe-mail.com',
  'tempemail.biz',
  'tempemail.com',
  'tempemail.net',
  'tempinbox.com',
  'tempmail.com',
  'tempmail.de',
  'tempmail.eu',
  'tempmail.net',
  'tempmail.org',
  'tempmail2.com',
  'tempmailaddress.com',
  'tempr.email',
  'thankyou2010.com',
  'thisisnotmyrealemail.com',
  'throwawayemailaddress.com',
  'throwawaymail.com',
  'tmail.ws',
  'trash-mail.at',
  'trash-mail.com',
  'trash2009.com',
  'trashmail.at',
  'trashmail.com',
  'trashmail.de',
  'trashmail.me',
  'trashmail.net',
  'trashmail.org',
  'trashymail.com',
  'trialmail.de',
  'tyldd.com',
  'uggsrock.com',
  'veryrealemail.com',
  'wegwerfmail.de',
  'wegwerfmail.net',
  'wegwerfmail.org',
  'wh4f.org',
  'whatpaas.com',
  'whyspam.me',
  'willselfdestruct.com',
  'xagloo.com',
  'xemaps.com',
  'xents.com',
  'xmaily.com',
  'xoxy.net',
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
  'yuurok.com',
  'zippymail.info',
  'zoemail.org',
]);

const DUMMY_LOCAL_PARTS = new Set<string>([
  'test',
  'testing',
  'tester',
  'asal',
  'asalasal',
  'coba',
  'cobain',
  'contoh',
  'dummy',
  'fake',
  'qwerty',
  'qwertyuiop',
  'asdf',
  'asdfgh',
  'asdfghjkl',
  'zxcv',
  'zxcvbn',
  'zxcvbnm',
  'abc',
  'abcd',
  'abcde',
  'abcdef',
  'abcdefg',
  'abcdefgh',
  'peserta',
  'user',
  'username',
  'admin',
  'administrator',
  'random',
  'anonim',
  'anonymous',
  'noemail',
  'noreply',
  'nobody',
  'someone',
  'namaku',
  'emailku',
  'percobaan',
  'uji',
  'ujicoba',
  'fiktif',
  'sembarang',
  'ngasal',
  'tidakada',
  'gakada',
  'rahasia',
  'password',
  'siapa',
  'apaaja',
  'gmail',
  'email',
]);

function isDisposableDomain(domain: string): boolean {
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) return true;
  const parts = domain.split('.');
  for (let i = 1; i < parts.length - 1; i++) {
    const parent = parts.slice(i).join('.');
    if (DISPOSABLE_EMAIL_DOMAINS.has(parent)) return true;
  }
  return false;
}

function isDummyUsername(canonicalLocal: string): boolean {
  if (DUMMY_LOCAL_PARTS.has(canonicalLocal)) return true;
  // Strip trailing digits (e.g., asal123, test2026, dummy99, qwerty12)
  const alphaPrefix = canonicalLocal.replace(/\d+$/, '');
  if (alphaPrefix && DUMMY_LOCAL_PARTS.has(alphaPrefix)) {
    return true;
  }
  return false;
}

export function validateEmailRules(rawEmail: string): EmailValidationResult {
  const normalizedEmail = rawEmail.trim().toLowerCase();
  if (!normalizedEmail) {
    return {
      valid: false,
      normalizedEmail: '',
      domain: '',
      error: 'Masukkan alamat email aktif Anda.',
    };
  }

  if (/\s/.test(normalizedEmail) || normalizedEmail.length > 254) {
    return {
      valid: false,
      normalizedEmail,
      domain: '',
      error: 'Format alamat email tidak valid.',
    };
  }

  const atIndex = normalizedEmail.indexOf('@');
  const lastAtIndex = normalizedEmail.lastIndexOf('@');
  if (atIndex <= 0 || atIndex !== lastAtIndex || !EMAIL_SYNTAX_REGEX.test(normalizedEmail)) {
    return {
      valid: false,
      normalizedEmail,
      domain: '',
      error: 'Format alamat email tidak valid. Periksa kembali penulisan email Anda.',
    };
  }

  const localPart = normalizedEmail.slice(0, atIndex);
  const domain = normalizedEmail.slice(atIndex + 1);

  if (
    localPart.length > 64 ||
    localPart.startsWith('.') ||
    localPart.endsWith('.') ||
    localPart.includes('..') ||
    domain.includes('..')
  ) {
    return {
      valid: false,
      normalizedEmail,
      domain,
      error: 'Format alamat email tidak valid. Periksa kembali penulisan tanda titik pada email.',
    };
  }

  const suggestedDomain = COMMON_DOMAIN_TYPOS[domain];
  if (suggestedDomain) {
    return {
      valid: false,
      normalizedEmail,
      domain,
      error: `Domain email "@${domain}" tampak salah ketik. Maksud Anda "${localPart}@${suggestedDomain}"?`,
    };
  }

  if (isDisposableDomain(domain)) {
    return {
      valid: false,
      normalizedEmail,
      domain,
      error:
        'Email sementara atau sekali pakai tidak diperbolehkan. Gunakan alamat email pribadi yang aktif.',
    };
  }

  const tld = domain.split('.').pop() || '';
  if (tld.length < 2 || /^\d+$/.test(tld)) {
    return {
      valid: false,
      normalizedEmail,
      domain,
      error: 'Akhiran domain email tidak valid.',
    };
  }

  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    if (localPart.includes('+')) {
      return {
        valid: false,
        normalizedEmail,
        domain,
        error: 'Gunakan alamat Gmail utama Anda tanpa tanda "+" untuk mendaftar.',
      };
    }

    if (!/^[a-z0-9.]+$/.test(localPart)) {
      return {
        valid: false,
        normalizedEmail,
        domain,
        error:
          'Alamat Gmail resmi hanya boleh berisi huruf, angka, dan titik (tanpa garis bawah atau simbol lain).',
      };
    }

    const canonical = localPart.replace(/\./g, '');
    if (canonical.length < 6 || canonical.length > 30) {
      return {
        valid: false,
        normalizedEmail,
        domain,
        error:
          'Username Gmail harus terdiri dari 6–30 karakter (tanpa titik). Pastikan Anda memasukkan alamat Gmail asli.',
      };
    }

    if (!/[a-z]/.test(canonical)) {
      return {
        valid: false,
        normalizedEmail,
        domain,
        error: 'Alamat Gmail harus mengandung minimal satu huruf dan tidak boleh hanya angka.',
      };
    }

    if (new Set(canonical).size <= 2) {
      return {
        valid: false,
        normalizedEmail,
        domain,
        error: 'Alamat Gmail tampak tidak valid/asal. Gunakan alamat email asli Anda.',
      };
    }

    if (isDummyUsername(canonical)) {
      return {
        valid: false,
        normalizedEmail,
        domain,
        error:
          'Mohon gunakan alamat email asli Anda, bukan alamat percobaan atau acak.',
      };
    }
  } else {
    const cleanLocal = localPart.replace(/[._-]/g, '');
    if (cleanLocal.length < 2) {
      return {
        valid: false,
        normalizedEmail,
        domain,
        error: 'Nama pengguna pada alamat email terlalu pendek.',
      };
    }
    if (isDummyUsername(cleanLocal)) {
      return {
        valid: false,
        normalizedEmail,
        domain,
        error: 'Mohon gunakan alamat email asli Anda, bukan alamat percobaan atau acak.',
      };
    }
  }

  return {
    valid: true,
    normalizedEmail,
    domain,
  };
}

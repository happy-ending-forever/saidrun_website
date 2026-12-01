'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  QrCode,
  Lock,
  CheckCircle2,
  Loader2,
  LogIn,
  ShieldAlert,
  Copy,
} from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import {
  STITCH_IMAGES,
  QRIS_MERCHANT_PAYLOAD,
  SAIDRUN_DISCOVERY_SOURCES,
  RaceCategory,
  ParticipantTier,
  JerseySize,
  BloodType,
  RACE_PRICING,
  INSURANCE_PRICE,
  PROMO_CODES,
  TIER_LABELS,
  CATEGORY_LABELS,
  formatRupiah,
} from '@/lib/saidrun-constants';
import { useSaidRun, ParticipantRecord } from '@/lib/saidrun-store';

function RegistrationWizardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    userAccount,
    userRole,
    isAuthenticated,
    authLoading,
    registeredParticipant,
    stats,
    submitRegistration,
    showToast,
  } = useSaidRun();

  const initialKategori = searchParams.get('kategori') === '10k' ? '10k' : '5k';
  const isDefaultDemoUser =
    userAccount.email.trim().toLowerCase() === 'luthfiya.zuhura@uinsaid.ac.id';

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [category, setCategory] = useState<RaceCategory>(initialKategori);
  const [tier, setTier] = useState<ParticipantTier>('civitas');
  const [fullNameInput, setFullNameInput] = useState<string | null>(null);
  const [bibNameInput, setBibNameInput] = useState<string | null>(null);
  const [identityNumber, setIdentityNumber] = useState(
    isDefaultDemoUser ? '247411008' : ''
  );
  const [jerseySize, setJerseySize] = useState<JerseySize>('M');
  const [phoneInput, setPhoneInput] = useState<string | null>(null);
  const [community, setCommunity] = useState(
    isDefaultDemoUser ? 'Instagram' : ''
  );

  const fullName = fullNameInput ?? userAccount.fullName ?? '';
  const bibName =
    bibNameInput ??
    (userAccount.fullName ? userAccount.fullName.toUpperCase().slice(0, 14) : '');
  const phone = phoneInput ?? userAccount.phone ?? '';

  // Step 2
  const [emergencyName, setEmergencyName] = useState(
    isDefaultDemoUser ? 'Ahmad Fuadi' : ''
  );
  const [emergencyRelation, setEmergencyRelation] = useState(
    isDefaultDemoUser ? 'Orang Tua' : ''
  );
  const [emergencyPhone, setEmergencyPhone] = useState(
    isDefaultDemoUser ? '081345678901' : ''
  );
  const [bloodType, setBloodType] = useState<BloodType>('O');
  const [medicalHistory, setMedicalHistory] = useState(
    'Tidak ada riwayat penyakit atau alergi obat.'
  );

  // Step 3
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [hasInsurance, setHasInsurance] = useState(false);
  const [waiverAgreed, setWaiverAgreed] = useState(true);
  const [submittingRegistration, setSubmittingRegistration] = useState(false);

  // Step 4 (QRIS Invoice)
  const [createdRegistration, setCreatedRegistration] = useState<ParticipantRecord | null>(null);
  const [qrisSeconds, setQrisSeconds] = useState(23 * 3600 + 54 * 60 + 12);

  useEffect(() => {
    if (step !== 4) return;
    const timer = setInterval(() => {
      setQrisSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [step]);

  const basePrice = RACE_PRICING[category][tier];
  const insuranceCost = hasInsurance ? INSURANCE_PRICE : 0;
  const promoInfo = PROMO_CODES[appliedPromo] || null;
  const promoDiscount = promoInfo ? promoInfo.discount : 0;
  const totalAmount = Math.max(0, basePrice + insuranceCost - promoDiscount);

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setAppliedPromo('');
      showToast('Kode promo dihapus.', 'warning');
      return;
    }
    if (PROMO_CODES[code]) {
      setAppliedPromo(code);
      showToast(
        `Kode ${code} diterapkan (-${formatRupiah(PROMO_CODES[code].discount)}).`,
        'success'
      );
    } else {
      showToast('Kode promo tidak ditemukan atau sudah tidak berlaku.', 'error');
    }
  };

  const handleNextToStep2 = () => {
    const needsNim = tier !== 'umum';
    if (
      !fullName.trim() ||
      !bibName.trim() ||
      (needsNim && !identityNumber.trim()) ||
      !phone.trim() ||
      !community.trim()
    ) {
      showToast('Lengkapi semua kolom wajib pada Tahap 1.', 'warning');
      return;
    }
    setStep(2);
  };

  const handleNextToStep3 = () => {
    if (!emergencyName.trim() || !emergencyRelation.trim() || !emergencyPhone.trim()) {
      showToast('Lengkapi kontak darurat pada Tahap 2.', 'warning');
      return;
    }
    setStep(3);
  };

  const handleCreateQrisInvoice = async () => {
    if (submittingRegistration) return;
    if (!waiverAgreed) {
      showToast('Anda wajib menyetujui pernyataan Waiver sebelum membuat tagihan.', 'warning');
      return;
    }
    setSubmittingRegistration(true);
    try {
      const result = await submitRegistration({
        category,
        tier,
        fullName,
        bibName,
        identityNumber: tier === 'umum' ? '-' : identityNumber,
        jerseySize,
        phone,
        community,
        emergencyName,
        emergencyRelation,
        emergencyPhone,
        bloodType,
        medicalHistory,
        promoCode: appliedPromo,
        hasInsurance,
      });

      if (!result.ok || !result.participant) {
        if (result.participant) {
          setCreatedRegistration(result.participant);
          setStep(4);
        }
        return;
      }

      setCreatedRegistration(result.participant);
      setStep(4);
      showToast(
        `Tagihan QRIS ${result.participant.trxId} diterbitkan. Menunggu verifikasi Admin.`,
        'success'
      );
    } finally {
      setSubmittingRegistration(false);
    }
  };

  const qrisH = String(Math.floor(qrisSeconds / 3600)).padStart(2, '0');
  const qrisM = String(Math.floor((qrisSeconds % 3600) / 60)).padStart(2, '0');
  const qrisS = String(qrisSeconds % 60).padStart(2, '0');

  const stepsMeta = [
    { num: 1 as const, label: 'Kategori & Profil' },
    { num: 2 as const, label: 'Kontak Darurat' },
    { num: 3 as const, label: 'Promo & Waiver' },
    { num: 4 as const, label: 'Pembayaran QRIS' },
  ];

  if (authLoading) {
    return (
      <main className="flex-1 flex items-center justify-center p-gutter-md">
        <div className="flex flex-col items-center gap-gutter-sm text-center">
          <Loader2 className="w-8 h-8 animate-spin text-light-primary" aria-hidden="true" />
          <p className="font-body text-body-md text-light-on-surface-variant">
            Memeriksa status akun peserta...
          </p>
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className="flex-1 flex items-center justify-center p-gutter-md">
        <div className="w-full max-w-md bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-lg flex flex-col gap-gutter-md text-center">
          <div className="w-12 h-12 rounded-full bg-light-surface-container-low text-light-primary flex items-center justify-center mx-auto">
            <LogIn className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Login / Daftar Akun Diperlukan
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Untuk mengakses formulir pendaftaran lomba SAID RUN 2026, Anda harus memiliki akun dan
            masuk terlebih dahulu.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <Link
              href="/masuk-daftar?mode=register"
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
            >
              <span>Daftar Akun</span>
            </Link>
            <Link
              href="/masuk-daftar"
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-surface-container-low text-light-primary border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container"
            >
              <span>Masuk Akun</span>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (userRole === 'admin') {
    return (
      <main className="flex-1 flex items-center justify-center p-gutter-md">
        <div className="w-full max-w-md bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-lg flex flex-col gap-gutter-md text-center">
          <div className="w-12 h-12 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Akun Admin Tidak Dapat Mendaftar Lomba
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Anda masuk sebagai Admin ({userAccount.email}). Formulir pendaftaran lomba hanya
            diperuntukkan bagi akun Peserta.
          </p>
          <Link
            href="/dashboard-admin"
            className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
          >
            Kembali ke Dashboard Admin
          </Link>
        </div>
      </main>
    );
  }

  if (registeredParticipant && registeredParticipant.status !== 'Ditolak' && step !== 4) {
    return (
      <main className="flex-1 flex items-center justify-center p-gutter-md">
        <div className="w-full max-w-md bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-lg flex flex-col gap-gutter-md text-center">
          <div className="w-12 h-12 rounded-full bg-success-container text-on-success-container flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Pendaftaran Sudah Tercatat
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Akun <strong className="text-light-on-surface">{userAccount.email}</strong> sudah
            terdaftar dengan ID Transaksi{' '}
            <span className="font-mono text-light-on-surface">{registeredParticipant.trxId}</span>{' '}
            (Status: <strong>{registeredParticipant.status}</strong>).
          </p>
          <div className="flex flex-col gap-2 pt-1">
            {registeredParticipant.status !== 'Terverifikasi' && (
              <button
                type="button"
                onClick={() => {
                  setCreatedRegistration(registeredParticipant);
                  setStep(4);
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-surface-container-low text-light-primary border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container"
              >
                <QrCode className="w-4 h-4" aria-hidden="true" />
                <span>Lihat Kode QRIS Pembayaran</span>
              </button>
            )}
            <Link
              href="/dashboard-peserta"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
            >
              <span>Buka Dashboard Peserta</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 max-w-6xl w-full mx-auto px-gutter-md lg:px-gutter-lg py-gutter-lg lg:py-gutter-xl flex flex-col gap-gutter-lg lg:gap-gutter-xl">
      {/* 4-Step Progress Stepper */}
      <nav
        aria-label="Tahapan pendaftaran"
        className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-2 sm:p-gutter-md"
      >
        <ol className="grid grid-cols-2 md:grid-cols-4 gap-1.5 sm:gap-gutter-sm lg:gap-gutter-md">
          {stepsMeta.map((item) => {
            const isActive = step === item.num;
            const isDone = step > item.num;
            return (
              <li key={item.num} className="min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    if (item.num <= step || (item.num < 4 && !createdRegistration)) {
                      setStep(item.num);
                    }
                  }}
                  className={`w-full h-full text-left flex items-center gap-2 sm:gap-gutter-sm p-2 sm:p-gutter-sm rounded-lg border transition-colors duration-100 ${
                    isActive
                      ? 'bg-light-surface-container-low border-light-primary'
                      : 'border-transparent hover:bg-light-surface-container-low'
                  }`}
                >
                  <span
                    className={`w-6 h-6 sm:w-8 sm:h-8 rounded-full flex items-center justify-center font-mono text-label-sm sm:text-mono-md shrink-0 tabular-nums ${
                      isActive || isDone
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container text-light-on-surface-variant'
                    }`}
                  >
                    {item.num}
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span
                      className={`font-label text-[11px] sm:text-label-sm leading-tight ${
                        isActive ? 'text-light-primary' : 'text-light-on-surface-variant'
                      }`}
                    >
                      Tahap {item.num}
                    </span>
                    <span className="font-title text-label-sm sm:text-title-md leading-tight text-light-on-surface">
                      {item.label}
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-start">
        {/* Form Area */}
        <div className="lg:col-span-8 flex flex-col gap-gutter-lg min-w-0">
          {/* STEP 1: Kategori & Profil */}
          {step === 1 && (
            <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-lg">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm sm:gap-gutter-md border-b border-light-outline-variant/40 pb-gutter-md">
                <div className="min-w-0">
                  <h1 className="font-headline text-headline-md text-light-on-surface">
                    1. Kategori Lomba &amp; Profil Peserta
                  </h1>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Data profil akun terisi otomatis dan dapat dipakai ulang di event berikutnya.
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm shrink-0">
                  Akun Aktif
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Kategori Lomba
                  </span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as RaceCategory)}
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  >
                    <option value="5k">5K Fun Run (Sisa {stats.quota5kRemaining} kuota)</option>
                    <option value="10k">
                      10K Competitive (Sisa {stats.quota10kRemaining} kuota)
                    </option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Kategori Peserta
                  </span>
                  <select
                    value={tier}
                    onChange={(e) => setTier(e.target.value as ParticipantTier)}
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  >
                    <option value="civitas">Civitas UIN RMS (Wajib NIM)</option>
                    <option value="alumni">Alumni (Wajib NIM)</option>
                    <option value="umum">Umum</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Nama Lengkap
                  </span>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullNameInput(e.target.value)}
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Nama pada BIB
                  </span>
                  <input
                    type="text"
                    value={bibName}
                    onChange={(e) => setBibNameInput(e.target.value)}
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  />
                </label>

                {tier !== 'umum' && (
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-light-on-surface">
                      {tier === 'civitas' ? 'NIM Civitas UIN RMS' : 'NIM Alumni'}
                    </span>
                    <input
                      type="text"
                      value={identityNumber}
                      onChange={(e) => setIdentityNumber(e.target.value)}
                      placeholder="Masukkan NIM"
                      className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                    />
                  </label>
                )}

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Ukuran Jersey
                  </span>
                  <select
                    value={jerseySize}
                    onChange={(e) => setJerseySize(e.target.value as JerseySize)}
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  >
                    <option value="S">S (Lebar 48 cm)</option>
                    <option value="M">M (Lebar 50 cm)</option>
                    <option value="L">L (Lebar 52 cm)</option>
                    <option value="XL">XL (Lebar 54 cm)</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Nomor HP (WhatsApp)
                  </span>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    inputMode="numeric"
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Darimana kamu tahu Said Run
                  </span>
                  <select
                    value={community}
                    onChange={(e) => setCommunity(e.target.value)}
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  >
                    <option value="" disabled>
                      Pilih sumber informasi...
                    </option>
                    {SAIDRUN_DISCOVERY_SOURCES.map((source) => (
                      <option key={source} value={source}>
                        {source}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="pt-gutter-md border-t border-light-outline-variant/40 flex justify-end">
                <button
                  type="button"
                  onClick={handleNextToStep2}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-100 text-center sm:whitespace-nowrap"
                >
                  <span>Lanjut ke Kontak Darurat</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 2: Kontak Darurat & Kesehatan */}
          {step === 2 && (
            <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-lg">
              <div className="border-b border-light-outline-variant/40 pb-gutter-md">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  2. Kontak Darurat &amp; Data Kesehatan
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Sesuai UU PDP No. 27/2022, data kesehatan hanya diakses petugas medis berwenang
                  saat darurat.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Nama Kontak Darurat
                  </span>
                  <input
                    type="text"
                    value={emergencyName}
                    onChange={(e) => setEmergencyName(e.target.value)}
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">Hubungan</span>
                  <input
                    type="text"
                    value={emergencyRelation}
                    onChange={(e) => setEmergencyRelation(e.target.value)}
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Nomor Kontak Darurat
                  </span>
                  <input
                    type="tel"
                    value={emergencyPhone}
                    onChange={(e) => setEmergencyPhone(e.target.value)}
                    inputMode="numeric"
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Golongan Darah
                  </span>
                  <select
                    value={bloodType}
                    onChange={(e) => setBloodType(e.target.value as BloodType)}
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  >
                    <option value="A">A</option>
                    <option value="B">B</option>
                    <option value="AB">AB</option>
                    <option value="O">O</option>
                  </select>
                </label>

                <label className="md:col-span-2 flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Riwayat Penyakit / Alergi / Obat Tertentu
                  </span>
                  <textarea
                    rows={3}
                    value={medicalHistory}
                    onChange={(e) => setMedicalHistory(e.target.value)}
                    placeholder="Tuliskan jika ada, atau isi 'Tidak ada'"
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  />
                </label>
              </div>

              <div className="pt-gutter-md border-t border-light-outline-variant/40 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="w-full sm:w-auto px-5 py-2.5 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container-low text-center sm:whitespace-nowrap"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  onClick={handleNextToStep3}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container text-center sm:whitespace-nowrap"
                >
                  <span>Lanjut ke Promo &amp; Waiver</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 3: Promo, Asuransi & Waiver */}
          {step === 3 && (
            <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-lg">
              <div className="border-b border-light-outline-variant/40 pb-gutter-md">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  3. Kode Promo, Asuransi &amp; Persetujuan Waiver
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Waiver wajib disetujui sebelum tagihan pembayaran diterbitkan dan kuota ditahan.
                </p>
              </div>

              <div className="flex flex-col gap-gutter-md">
                <div className="flex flex-col sm:flex-row gap-gutter-sm sm:items-end">
                  <label className="flex-1 flex flex-col gap-1.5 min-w-0">
                    <span className="font-label text-label-lg text-light-on-surface">
                      Kode Promo (Opsional)
                    </span>
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder="Masukkan kode promo"
                      className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-mono text-mono-md text-light-on-surface uppercase"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="w-full sm:w-auto px-5 py-2.5 rounded bg-light-surface-container-low text-light-primary border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container text-center sm:whitespace-nowrap"
                  >
                    Terapkan Kode
                  </button>
                </div>

                <button
                  type="button"
                  aria-pressed={hasInsurance}
                  onClick={() => setHasInsurance((prev) => !prev)}
                  className={`w-full text-left p-gutter-sm sm:p-gutter-md rounded-lg border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm ${
                    hasInsurance
                      ? 'bg-light-primary text-light-on-primary border-light-primary shadow-sm'
                      : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:border-light-primary'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={`font-title text-title-md ${
                          hasInsurance ? 'text-light-on-primary' : 'text-light-on-surface'
                        }`}
                      >
                        Asuransi Perlindungan Lomba
                      </p>
                      <span
                        className={`font-mono text-mono-md tabular-nums whitespace-nowrap ${
                          hasInsurance ? 'text-light-on-primary' : 'text-light-primary'
                        }`}
                      >
                        +{formatRupiah(INSURANCE_PRICE)}
                      </span>
                    </div>
                    <p
                      className={`font-body text-body-md ${
                        hasInsurance
                          ? 'text-light-on-primary/90'
                          : 'text-light-on-surface-variant'
                      }`}
                    >
                      Perlindungan kecelakaan diri selama pelaksanaan SAID RUN 2026 (e-polis dikirim
                      via email).
                    </p>
                  </div>
                  <span
                    className={`self-start sm:self-center shrink-0 px-3 py-1.5 rounded font-label text-label-sm whitespace-nowrap ${
                      hasInsurance
                        ? 'bg-light-surface-container-lowest text-light-primary'
                        : 'bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant'
                    }`}
                  >
                    {hasInsurance ? 'Asuransi Dipilih' : 'Pilih Layanan'}
                  </span>
                </button>

                <div className="p-gutter-sm sm:p-gutter-md rounded border border-light-outline-variant/80 bg-light-surface-container-lowest flex flex-col gap-gutter-sm">
                  <h3 className="font-title text-title-md text-light-on-surface">
                    Pernyataan Persetujuan (Waiver) — Wajib
                  </h3>
                  <label className="flex items-start gap-gutter-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={waiverAgreed}
                      onChange={(e) => setWaiverAgreed(e.target.checked)}
                      className="mt-1 rounded border-light-outline text-light-primary focus:ring-light-primary shrink-0"
                    />
                    <span className="font-body text-body-md text-light-on-surface-variant">
                      Saya menyetujui syarat &amp; ketentuan lomba, pernyataan risiko kesehatan
                      (disclaimer), serta izin penggunaan dokumentasi foto/video oleh panitia SAID
                      RUN.
                    </span>
                  </label>
                </div>
              </div>

              <div className="pt-gutter-md border-t border-light-outline-variant/40 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="w-full sm:w-auto px-5 py-2.5 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container-low text-center sm:whitespace-nowrap"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  disabled={submittingRegistration}
                  onClick={() => void handleCreateQrisInvoice()}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60 text-center sm:whitespace-nowrap"
                >
                  {submittingRegistration ? (
                    <>
                      <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
                      <span>Menyimpan Pendaftaran...</span>
                    </>
                  ) : (
                    <>
                      <span>Buat Tagihan QRIS</span>
                      <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </section>
          )}

          {/* STEP 4: Pembayaran QRIS */}
          {step === 4 && (
            <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-lg">
              <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-light-outline-variant/40 pb-gutter-md">
                <div>
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    4. Pembayaran QRIS &amp; Menunggu Verifikasi Admin
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Status saat ini: Menunggu Pembayaran &amp; Verifikasi Admin. Kuota Anda ditahan
                    hingga batas waktu berakhir.
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-warning-container text-on-warning-container font-mono text-mono-md tabular-nums whitespace-nowrap">
                  {qrisH}:{qrisM}:{qrisS}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-center">
                <div className="bg-light-surface-container-low rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col items-center gap-gutter-sm border border-light-outline-variant/60">
                  <div className="w-full max-w-[240px] rounded-lg overflow-hidden bg-white border border-light-outline-variant/50 shadow-xs">
                    <SafeImage
                      src={STITCH_IMAGES.qrisPayment}
                      alt="QRIS Pembayaran HMPS Sains Data UIN (NMID: ID1026484112085)"
                      width={260}
                      height={380}
                      priority
                      className="w-full h-auto object-contain"
                    />
                  </div>
                  <span className="font-mono text-mono-md text-light-on-surface tabular-nums break-all text-center pt-1">
                    ID: {createdRegistration?.trxId || 'TRX-SR26-08914'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(QRIS_MERCHANT_PAYLOAD);
                      showToast('Kode string QRIS berhasil disalin.', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-primary hover:bg-light-surface-container"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Salin Kode QRIS</span>
                  </button>
                </div>

                <div className="flex flex-col gap-gutter-md min-w-0">
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Pindai kode QRIS menggunakan aplikasi e-wallet atau mobile banking Anda sebesar{' '}
                    <strong className="text-light-on-surface font-mono tabular-nums">
                      {formatRupiah(createdRegistration?.totalAmount ?? totalAmount)}
                    </strong>
                    .
                  </p>

                  <Link
                    href="/dashboard-peserta"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-3 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container text-center"
                  >
                    <span>Cek Status di Dashboard Peserta</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Sticky Order Summary */}
        <aside className="lg:col-span-4 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 overflow-hidden flex flex-col min-w-0">
          <div className="bg-light-primary text-light-on-primary px-gutter-md sm:px-gutter-lg py-gutter-md">
            <h2 className="font-title text-title-lg text-light-on-primary">Ringkasan Biaya</h2>
          </div>

          <div className="p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-sm font-body text-body-md">
              <div className="flex items-center justify-between gap-2">
                <span className="text-light-on-surface-variant min-w-0">
                  {CATEGORY_LABELS[category]} ({TIER_LABELS[tier]})
                </span>
                <span className="font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap shrink-0">
                  {formatRupiah(basePrice)}
                </span>
              </div>
              {hasInsurance && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-light-on-surface-variant min-w-0">Asuransi Lomba</span>
                  <span className="font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap shrink-0">
                    {formatRupiah(insuranceCost)}
                  </span>
                </div>
              )}
              {promoInfo && (
                <div className="flex items-center justify-between gap-2 text-light-primary">
                  <span className="min-w-0">{promoInfo.label}</span>
                  <span className="font-mono text-mono-md tabular-nums whitespace-nowrap shrink-0">
                    -{formatRupiah(promoDiscount)}
                  </span>
                </div>
              )}
            </div>

            <div className="pt-gutter-md border-t border-light-outline-variant/60 flex items-center justify-between gap-2">
              <span className="font-title text-title-md text-light-on-surface">Total Tagihan</span>
              <span className="font-mono text-mono-lg text-light-primary tabular-nums whitespace-nowrap">
                {formatRupiah(totalAmount)}
              </span>
            </div>

            <div className="p-gutter-sm rounded bg-light-surface-container-low flex items-start gap-gutter-sm">
              <Lock className="w-4 h-4 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
              <span className="font-body text-body-md text-light-on-surface-variant">
                Kuota dikunci aman selama transaksi berlangsung agar tidak terlampaui.
              </span>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

export default function PendaftaranPage() {
  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      {/* Marathon Portal Task Header */}
      <header className="bg-light-inverse-surface text-light-inverse-on-surface">
        <div className="max-w-6xl mx-auto px-gutter-md lg:px-gutter-lg h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-gutter-md">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 sm:gap-gutter-sm font-label text-label-lg text-light-inverse-on-surface hover:text-light-inverse-primary transition-colors duration-100 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Kembali ke Beranda SAID RUN</span>
            <span className="sm:hidden">Beranda</span>
          </Link>
          <div className="flex items-center gap-1.5 sm:gap-gutter-sm min-w-0">
            <div className="relative w-8 h-8 sm:w-9 sm:h-9 rounded bg-light-surface-container-lowest p-0.5 overflow-hidden shrink-0">
              <SafeImage
                src={STITCH_IMAGES.logo}
                alt="Logo SAID RUN 2026"
                fill
                sizes="36px"
                className="object-contain"
              />
            </div>
            <span className="font-headline text-label-lg sm:text-title-md text-light-inverse-on-surface truncate">
              <span className="sm:hidden">Registrasi 2026</span>
              <span className="hidden sm:inline">Registrasi Resmi 2026</span>
            </span>
          </div>
        </div>
      </header>

      <Suspense fallback={<div className="flex-1 p-8 text-center">Memuat formulir...</div>}>
        <RegistrationWizardContent />
      </Suspense>
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  QrCode,
  Package,
  FileEdit,
  Award,
  MailCheck,
  Download,
  ExternalLink,
  CheckCircle2,
  Clock,
  LogOut,
  LogIn,
  Loader2,
  ShieldAlert,
  Footprints,
  Flag,
  Camera,
  Copy,
  RefreshCw,
} from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import { QrCodeGraphic } from '@/components/QrCodeGraphic';
import { QrCameraScanner } from '@/components/QrCameraScanner';
import { PortalLoadingScreen } from '@/components/PortalLoadingScreen';
import {
  STITCH_IMAGES,
  QRIS_MERCHANT_PAYLOAD,
  CATEGORY_LABELS,
  TIER_LABELS,
  getCategoryUpgradeFee,
  formatRupiah,
} from '@/lib/saidrun-constants';
import { useSaidRun } from '@/lib/saidrun-store';
import { escapeXml } from '@/lib/supabase';

type ParticipantTab = 'tiket' | 'racepack' | 'perubahan' | 'hasil';

export default function DashboardPesertaPage() {
  const router = useRouter();
  const {
    activeParticipant,
    changeRequests,
    isAuthenticated,
    authLoading,
    dataLoading,
    userAccount,
    userRole,
    hasRegisteredRace,
    logoutAccount,
    refreshServerData,
    submitChangeRequest,
    verifyAndClaimOwnRacePack,
    showToast,
  } = useSaidRun();
  const [activeTab, setActiveTab] = useState<ParticipantTab>('tiket');
  const [scannerOpen, setScannerOpen] = useState(false);

  // Change request form state
  const [changeField, setChangeField] = useState<'jerseySize' | 'category'>('jerseySize');
  const [newValue, setNewValue] = useState<string>('L');
  const [submittingChange, setSubmittingChange] = useState(false);
  const [showCategoryQris, setShowCategoryQris] = useState(false);
  const [checkingChangeStatus, setCheckingChangeStatus] = useState(false);
  const [lastStatusCheckedAt, setLastStatusCheckedAt] = useState<string | null>(null);

  const participantChanges = changeRequests.filter(
    (r) => r.participantId === activeParticipant.id
  );
  const pendingChangesCount = participantChanges.filter((r) => r.status === 'Menunggu').length;
  const latestCategoryRequest = participantChanges.find((r) => r.field === 'category') || null;
  const hasPendingCategoryChange = participantChanges.some(
    (r) => r.field === 'category' && r.status === 'Menunggu'
  );
  const showCategoryPaymentPanel = showCategoryQris || hasPendingCategoryChange;

  const selectedCategoryFee =
    changeField === 'category'
      ? getCategoryUpgradeFee(
          activeParticipant.category,
          newValue.includes('10K') ? '10k' : '5k',
          activeParticipant.tier
        )
      : 0;

  const latestCategoryFee = latestCategoryRequest
    ? getCategoryUpgradeFee(
        latestCategoryRequest.oldValue.includes('10K') ? '10k' : '5k',
        latestCategoryRequest.newValue.includes('10K') ? '10k' : '5k',
        activeParticipant.tier
      )
    : selectedCategoryFee;

  const handleFieldSelect = (field: 'jerseySize' | 'category') => {
    setChangeField(field);
    if (field === 'jerseySize') {
      setNewValue(activeParticipant.jerseySize === 'L' ? 'M' : 'L');
    } else {
      setNewValue(activeParticipant.category === '5k' ? '10K Competitive' : '5K Fun Run');
    }
  };

  const handleSubmitChange = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentVal =
      changeField === 'jerseySize'
        ? activeParticipant.jerseySize
        : CATEGORY_LABELS[activeParticipant.category];
    if (newValue === currentVal) {
      showToast('Pilih nilai baru yang berbeda dari data Anda saat ini.', 'warning');
      return;
    }

    setSubmittingChange(true);
    const res = await submitChangeRequest(changeField, newValue);
    setSubmittingChange(false);

    if (res.ok && changeField === 'category') {
      setShowCategoryQris(true);
    }
  };

  const handleCheckChangeStatus = async () => {
    setCheckingChangeStatus(true);
    try {
      await refreshServerData();
      router.refresh();
      setLastStatusCheckedAt(
        new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
      showToast('Data & status perubahan berhasil diperbarui dari server.', 'success');
    } finally {
      setCheckingChangeStatus(false);
    }
  };

  const handleDownloadCertificate = () => {
    const bib = escapeXml(activeParticipant.bib || activeParticipant.trxId);
    const catLabel = escapeXml(CATEGORY_LABELS[activeParticipant.category]);
    const chipTime = escapeXml(activeParticipant.chipTime || '00:28:14');
    const rank = escapeXml(activeParticipant.rank || '#18 / 842');
    const runnerFullName = escapeXml(activeParticipant.fullName);
    const svgCert = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="848" viewBox="0 0 1200 848">
      <rect width="1200" height="848" fill="#F9F9FF"/>
      <rect x="32" y="32" width="1136" height="784" rx="20" fill="#FFFFFF" stroke="#00543A" stroke-width="6"/>
      <rect x="32" y="32" width="1136" height="140" rx="20" fill="#00543A"/>
      <text x="600" y="98" text-anchor="middle" fill="#98EDC5" font-family="sans-serif" font-size="22" font-weight="bold">UNIVERSITAS ISLAM NEGERI RADEN MAS SAID SURAKARTA</text>
      <text x="600" y="142" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="38" font-weight="bold">E-CERTIFICATE FINISHER • SAID RUN 2026</text>
      <text x="600" y="275" text-anchor="middle" fill="#3F4943" font-family="sans-serif" font-size="24">Diberikan kepada peserta:</text>
      <text x="600" y="348" text-anchor="middle" fill="#111C2D" font-family="sans-serif" font-size="54" font-weight="bold">${runnerFullName}</text>
      <text x="600" y="405" text-anchor="middle" fill="#00543A" font-family="sans-serif" font-size="28" font-weight="bold">BIB ${bib} • ${catLabel}</text>
      <rect x="220" y="465" width="340" height="140" rx="14" fill="#F0F3FF"/>
      <text x="390" y="515" text-anchor="middle" fill="#3F4943" font-family="sans-serif" font-size="20">CATATAN WAKTU RESMI</text>
      <text x="390" y="572" text-anchor="middle" fill="#00543A" font-family="monospace" font-size="42" font-weight="bold">${chipTime}</text>
      <rect x="640" y="465" width="340" height="140" rx="14" fill="#F0F3FF"/>
      <text x="810" y="515" text-anchor="middle" fill="#3F4943" font-family="sans-serif" font-size="20">PERINGKAT KATEGORI</text>
      <text x="810" y="572" text-anchor="middle" fill="#A73A00" font-family="monospace" font-size="42" font-weight="bold">${rank}</text>
      <text x="600" y="715" text-anchor="middle" fill="#3F4943" font-family="sans-serif" font-size="22">20 September 2026 • Kampus Kartasura, Surakarta</text>
      <text x="600" y="758" text-anchor="middle" fill="#00543A" font-family="sans-serif" font-size="20" font-weight="bold">Pusat Pengembangan Bisnis UIN Raden Mas Said Surakarta</text>
    </svg>`;
    const blob = new Blob([svgCert], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `E-Certificate-SAIDRUN2026-${bib}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`E-Certificate untuk ${activeParticipant.fullName} berhasil diunduh.`, 'success');
  };

  const navItems: { id: ParticipantTab; label: string; mobileLabel: string; icon: React.ReactNode }[] = [
    {
      id: 'tiket',
      label: 'Status & E-Ticket',
      mobileLabel: 'E-Ticket',
      icon: <QrCode className="w-5 h-5 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'racepack',
      label: 'Informasi Race Pack',
      mobileLabel: 'Race Pack',
      icon: <Package className="w-5 h-5 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'perubahan',
      label: 'Perubahan Data',
      mobileLabel: 'Ubah Data',
      icon: <FileEdit className="w-5 h-5 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'hasil',
      label: 'Hasil & E-Certificate',
      mobileLabel: 'Hasil',
      icon: <Award className="w-5 h-5 shrink-0" aria-hidden="true" />,
    },
  ];

  const isVerified = activeParticipant.status === 'Terverifikasi';

  if (authLoading || dataLoading) {
    return (
      <PortalLoadingScreen
        title="Memuat Dashboard Peserta"
        description="Sedang memverifikasi akun dan mengambil status pendaftaran, nomor BIB, serta E-Ticket SAID RUN 2026 Anda..."
      />
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-surface text-light-on-surface p-gutter-md">
        <div className="w-full max-w-md bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-lg flex flex-col gap-gutter-md text-center">
          <div className="w-12 h-12 rounded-full bg-light-surface-container-low text-light-primary flex items-center justify-center mx-auto">
            <LogIn className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Masuk ke Portal Peserta
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Silakan masuk atau buat akun peserta terlebih dahulu untuk mengakses E-Ticket QR,
            informasi Race Pack, dan hasil lomba Anda.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <Link
              href="/masuk-daftar"
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
            >
              <span>Masuk Akun</span>
            </Link>
            <Link
              href="/masuk-daftar?mode=register"
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-surface-container-low text-light-primary border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container"
            >
              <span>Daftar Akun</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (userRole === 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-surface text-light-on-surface p-gutter-md">
        <div className="w-full max-w-md bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-lg flex flex-col gap-gutter-md text-center">
          <div className="w-12 h-12 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Portal Khusus Peserta
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Akun <strong className="text-light-on-surface">{userAccount.email}</strong> adalah akun{' '}
            <strong>Admin</strong>. Gunakan Dashboard Admin untuk mengelola data peserta dan
            verifikasi lomba.
          </p>
          <Link
            href="/dashboard-admin"
            className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
          >
            Buka Dashboard Admin
          </Link>
        </div>
      </div>
    );
  }

  if (!hasRegisteredRace) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-surface text-light-on-surface p-gutter-md">
        <div className="w-full max-w-md bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-lg flex flex-col gap-gutter-md text-center">
          <div className="w-12 h-12 rounded-full bg-light-surface-container-low text-light-primary flex items-center justify-center mx-auto">
            <Footprints className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Belum Terdaftar Lomba
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Halo <strong className="text-light-on-surface">{userAccount.fullName}</strong>, akun
            Anda sudah aktif namun belum memiliki pendaftaran lomba SAID RUN 2026.
          </p>
          <div className="flex flex-col gap-2 pt-2">
            <Link
              href="/pendaftaran"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
            >
              <Footprints className="w-4 h-4" aria-hidden="true" />
              <span>Daftar Lomba Sekarang</span>
            </Link>
            <div className="flex items-center justify-between gap-2 pt-1">
              <Link
                href="/"
                className="font-label text-label-sm text-light-primary hover:underline"
              >
                Kembali ke Beranda
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await logoutAccount();
                  router.push('/masuk-daftar');
                }}
                className="inline-flex items-center gap-1 font-label text-label-sm text-light-secondary hover:underline"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Keluar Akun</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface text-light-on-surface">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 bg-light-inverse-surface text-light-inverse-on-surface min-h-screen flex-col justify-between p-gutter-md shrink-0">
        <div className="flex flex-col gap-gutter-lg">
          <Link href="/" className="flex items-center gap-gutter-sm px-2 pt-2">
            <div className="relative w-9 h-9 rounded bg-light-surface-container-lowest p-0.5 overflow-hidden shrink-0">
              <SafeImage
                src={STITCH_IMAGES.logo}
                alt="Logo SAID RUN 2026"
                fill
                sizes="36px"
                className="object-contain"
              />
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-light-inverse-on-surface leading-none">
                SAID RUN 2026
              </span>
              <span className="font-label text-label-sm text-light-inverse-primary">
                Portal Peserta
              </span>
            </div>
          </Link>

          <nav className="flex flex-col gap-gutter-xs" aria-label="Menu peserta">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-gutter-sm px-3 py-2.5 rounded font-label text-label-lg text-left transition-colors duration-100 ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-inverse-on-surface hover:bg-light-surface-container-lowest/10'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-gutter-sm rounded-lg bg-light-surface-container-lowest/10 flex flex-col gap-gutter-xs">
          <span className="font-title text-title-md text-light-inverse-on-surface truncate">
            {isAuthenticated ? userAccount.fullName : activeParticipant.fullName}
          </span>
          <span className="font-mono text-label-sm text-light-inverse-primary tabular-nums truncate">
            {isAuthenticated
              ? userAccount.email
              : activeParticipant.bib
              ? `BIB ${activeParticipant.bib}`
              : activeParticipant.trxId}
          </span>
          <div className="flex items-center justify-between gap-2 pt-1">
            <Link
              href="/"
              className="font-label text-label-sm text-light-inverse-on-surface/80 hover:underline"
            >
              Beranda
            </Link>
            {isAuthenticated ? (
              <button
                type="button"
                onClick={async () => {
                  await logoutAccount();
                  router.push('/masuk-daftar');
                }}
                className="inline-flex items-center gap-1 font-label text-label-sm text-light-inverse-primary hover:underline"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            ) : (
              <Link
                href="/masuk-daftar"
                className="inline-flex items-center gap-1 font-label text-label-sm text-light-inverse-primary hover:underline"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Masuk</span>
              </Link>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile App Bar */}
      <header className="lg:hidden bg-light-inverse-surface text-light-inverse-on-surface px-gutter-md py-gutter-sm sm:py-gutter-md flex flex-col gap-gutter-sm sm:gap-gutter-md">
        <div className="flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2 sm:gap-gutter-sm min-w-0">
            <div className="relative w-8 h-8 sm:w-9 sm:h-9 rounded bg-light-surface-container-lowest p-0.5 overflow-hidden shrink-0">
              <SafeImage
                src={STITCH_IMAGES.logo}
                alt="Logo SAID RUN 2026"
                fill
                sizes="36px"
                className="object-contain"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-[15px] sm:text-title-md text-light-inverse-on-surface leading-tight truncate">
                SAID RUN 2026
              </span>
              <span className="font-label text-[11px] sm:text-label-sm text-light-inverse-primary truncate">
                Portal Peserta
              </span>
            </div>
          </Link>
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-label text-[11px] sm:text-label-sm shrink-0 max-w-[125px] sm:max-w-none truncate ${
                isVerified
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-warning-container text-on-warning-container'
              }`}
            >
              {isVerified ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">{activeParticipant.status}</span>
            </span>
            {isAuthenticated ? (
              <button
                type="button"
                onClick={async () => {
                  await logoutAccount();
                  router.push('/masuk-daftar');
                }}
                aria-label="Keluar dari akun"
                className="p-1.5 rounded border border-light-inverse-on-surface/20 text-light-inverse-on-surface hover:bg-light-surface-container-lowest/10"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <Link
                href="/masuk-daftar"
                aria-label="Masuk akun"
                className="p-1.5 rounded border border-light-inverse-on-surface/20 text-light-inverse-primary hover:bg-light-surface-container-lowest/10"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>

        <nav
          className="grid grid-cols-4 gap-1 sm:gap-gutter-xs pt-gutter-sm border-t border-light-inverse-on-surface/10"
          aria-label="Menu peserta seluler"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-1 sm:px-2 py-2 rounded font-label text-[11px] sm:text-label-sm leading-tight text-center ${
                  active
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-inverse-on-surface'
                }`}
              >
                {item.mobileLabel}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="hidden lg:flex h-16 bg-light-surface-container-lowest border-b border-light-outline-variant/60 px-gutter-xl items-center justify-between">
          <h1 className="font-headline text-title-lg text-light-on-surface">
            Dashboard Peserta — SAID RUN 2026
          </h1>
          <div className="flex items-center gap-gutter-sm">
            <span
              role="status"
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-label text-label-sm ${
                isVerified
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-warning-container text-on-warning-container'
              }`}
            >
              {isVerified ? (
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {isVerified ? 'Pendaftaran Terverifikasi' : activeParticipant.status}
              </span>
            </span>
          </div>
        </header>

        <main className="flex-1 p-gutter-md lg:p-gutter-xl max-w-5xl w-full flex flex-col gap-gutter-lg lg:gap-gutter-xl">
          {/* TAB 1: Status & E-Ticket */}
          {activeTab === 'tiket' && (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
              <article className="lg:col-span-7 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 overflow-hidden flex flex-col justify-between min-w-0">
                <div className="bg-light-primary text-light-on-primary p-gutter-md lg:p-gutter-lg flex flex-wrap sm:flex-nowrap items-start justify-between gap-gutter-sm sm:gap-gutter-md">
                  <div className="min-w-0">
                    <span className="font-label text-label-sm text-light-on-primary-container">
                      E-TICKET RESMI SAID RUN 2026
                    </span>
                    <h2 className="font-headline text-headline-md text-light-on-primary break-words">
                      {activeParticipant.fullName}
                    </h2>
                    <p className="font-body text-body-md text-light-on-primary-container">
                      {TIER_LABELS[activeParticipant.tier]} •{' '}
                      {CATEGORY_LABELS[activeParticipant.category]} • Jersey Ukuran{' '}
                      {activeParticipant.jerseySize}
                    </p>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <span className="font-label text-label-sm text-light-on-primary-container">
                      Nomor BIB
                    </span>
                    <p className="font-mono text-mono-lg text-light-on-primary tabular-nums">
                      {activeParticipant.bib || 'Menunggu'}
                    </p>
                  </div>
                </div>

                <div className="p-gutter-md lg:p-gutter-lg flex flex-col sm:flex-row items-center gap-gutter-md sm:gap-gutter-lg text-center sm:text-left">
                  <div className="shrink-0">
                    <QrCodeGraphic
                      value={activeParticipant.token || activeParticipant.trxId}
                      size={144}
                    />
                  </div>
                  <div className="flex flex-col gap-gutter-xs min-w-0">
                    <span className="font-mono text-mono-md text-light-on-surface tabular-nums break-all">
                      TOKEN: {activeParticipant.token || activeParticipant.trxId}
                    </span>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      {isVerified
                        ? 'Tunjukkan QR code ini kepada petugas saat pengambilan Race Pack pada 19 September 2026. Satu e-ticket hanya berlaku untuk satu kali pengambilan.'
                        : 'Pembayaran Anda sedang menunggu verifikasi resmi oleh Admin/Panitia. Setelah disetujui, nomor BIB dan QR E-Ticket akan diterbitkan di sini.'}
                    </p>
                  </div>
                </div>

                <footer className="px-gutter-md lg:px-gutter-lg py-gutter-md bg-light-surface-container-low/50 border-t border-light-outline-variant/40 flex flex-wrap items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Status Race Pack:{' '}
                    <strong className="text-light-on-surface">
                      {activeParticipant.racePackClaimed
                        ? `Sudah Diambil (${activeParticipant.racePackClaimedAt || '19 Sep 2026'})`
                        : 'Belum Diambil'}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('racepack')}
                    className="w-full sm:w-auto px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-sm lg:text-label-lg hover:bg-light-primary-container text-center sm:whitespace-nowrap"
                  >
                    Lihat Jadwal Race Pack
                  </button>
                </footer>
              </article>

              <div className="lg:col-span-5 flex flex-col gap-gutter-md min-w-0">
                <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-sm">
                  <h3 className="font-title text-title-md text-light-on-surface">
                    Detail Transaksi
                  </h3>
                  <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5 font-body text-body-md">
                    <span className="text-light-on-surface-variant">ID Transaksi</span>
                    <span className="font-mono text-mono-md text-light-on-surface tabular-nums break-all">
                      {activeParticipant.trxId}
                    </span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5 font-body text-body-md">
                    <span className="text-light-on-surface-variant">Metode</span>
                    <span className="text-light-on-surface">QRIS Otomatis</span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5 font-body text-body-md">
                    <span className="text-light-on-surface-variant">Nominal</span>
                    <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                      {formatRupiah(activeParticipant.totalAmount)}
                    </span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5 font-body text-body-md">
                    <span className="text-light-on-surface-variant">Asuransi Lomba</span>
                    <span className="text-light-primary">
                      {activeParticipant.hasInsurance ? 'Aktif (E-Polis Terkirim)' : 'Tidak Dipilih'}
                    </span>
                  </div>
                </article>

                <article className="bg-light-surface-container-low rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-xs">
                  <div className="flex items-center gap-gutter-sm text-light-primary">
                    <MailCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <h3 className="font-title text-title-md text-light-on-surface">
                      Pengingat Email Aktif
                    </h3>
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Pengingat pengambilan race pack dijadwalkan terkirim ke email Anda pada H-14,
                    H-7, dan H-1.
                  </p>
                </article>
              </div>
            </section>
          )}

          {/* TAB 2: Informasi Race Pack */}
          {activeTab === 'racepack' && (
            <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Informasi Pengambilan Race Pack
                </h2>
                <span
                  className={`px-3 py-1 rounded-full font-label text-label-sm ${
                    activeParticipant.racePackClaimed
                      ? 'bg-success-container text-on-success-container'
                      : 'bg-light-surface-container-low text-light-on-surface-variant'
                  }`}
                >
                  {activeParticipant.racePackClaimed ? 'Sudah Diambil' : 'Belum Diambil'}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
                <div className="p-gutter-md rounded-lg bg-light-surface-container-low">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Jadwal
                  </span>
                  <p className="font-title text-title-md text-light-on-surface">19 September 2026</p>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    09.00 – 17.00 WIB
                  </p>
                </div>
                <div className="p-gutter-md rounded-lg bg-light-surface-container-low">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Lokasi
                  </span>
                  <p className="font-title text-title-md text-light-on-surface">Graha UIN RMS</p>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Kampus Kartasura, Sukoharjo
                  </p>
                </div>
                <div className="p-gutter-md rounded-lg bg-light-surface-container-low">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Syarat Pengambilan
                  </span>
                  <p className="font-title text-title-md text-light-on-surface">
                    E-Ticket QR &amp; KTP/KTM
                  </p>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Wajib sesuai identitas terdaftar
                  </p>
                </div>
              </div>

              <div className="pt-gutter-md border-t border-light-outline-variant/40 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
                <div className="min-w-0 flex flex-col gap-1">
                  <h3 className="font-title text-title-md text-light-on-surface">
                    Verifikasi Pengambilan Race Pack via Kamera
                  </h3>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {activeParticipant.racePackClaimed
                      ? `Pengambilan Race Pack telah terverifikasi pada ${
                          activeParticipant.racePackClaimedAt || '19 Sep 2026'
                        }.`
                      : isVerified
                      ? 'Pembayaran sudah terverifikasi. Klik Scan QR dan arahkan kamera ke QR Code resmi Panitia di meja pengambilan.'
                      : 'Tombol Scan QR belum aktif karena pembayaran Anda belum diverifikasi oleh Admin.'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!isVerified || activeParticipant.racePackClaimed}
                  onClick={() => setScannerOpen(true)}
                  className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded font-label text-label-lg sm:whitespace-nowrap transition-colors ${
                    !isVerified || activeParticipant.racePackClaimed
                      ? 'bg-light-surface-container text-light-on-surface-variant border border-light-outline-variant/60 opacity-60 cursor-not-allowed'
                      : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container'
                  }`}
                >
                  <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {activeParticipant.racePackClaimed ? 'Sudah Terverifikasi' : 'Scan QR'}
                  </span>
                </button>
              </div>
            </section>
          )}

          {/* TAB 3: Pengajuan Perubahan Data */}
          {activeTab === 'perubahan' && (
            <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-lg">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm sm:gap-gutter-md border-b border-light-outline-variant/40 pb-gutter-md">
                <div className="min-w-0">
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    Pengajuan Perubahan Data
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Data lama tetap berlaku hingga pengajuan disetujui oleh Admin/Panitia.
                  </p>
                </div>
                {pendingChangesCount > 0 && (
                  <span className="px-3 py-1 rounded-lg sm:rounded-full bg-warning-container text-on-warning-container font-label text-label-sm tabular-nums text-pretty">
                    {pendingChangesCount} Pengajuan Menunggu Persetujuan
                  </span>
                )}
              </div>

              <form onSubmit={handleSubmitChange} className="flex flex-col gap-gutter-md">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-light-on-surface">
                      Bagian yang Diubah
                    </span>
                    <select
                      value={changeField}
                      onChange={(e) =>
                        handleFieldSelect(e.target.value as 'jerseySize' | 'category')
                      }
                      className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface"
                    >
                      <option value="jerseySize">
                        Ukuran Jersey (Saat ini: {activeParticipant.jerseySize})
                      </option>
                      <option value="category">
                        Kategori Lomba (Saat ini: {CATEGORY_LABELS[activeParticipant.category]})
                      </option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-light-on-surface">
                      Nilai Baru yang Diajukan
                    </span>
                    <select
                      value={newValue}
                      onChange={(e) => setNewValue(e.target.value)}
                      className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface"
                    >
                      {changeField === 'jerseySize' ? (
                        <>
                          <option value="S">Ukuran S (Tersedia)</option>
                          <option value="M">Ukuran M (Tersedia)</option>
                          <option value="L">Ukuran L (Tersedia)</option>
                          <option value="XL">Ukuran XL (Tersedia)</option>
                        </>
                      ) : (
                        <>
                          <option value="5K Fun Run">5K Fun Run</option>
                          <option value="10K Competitive">10K Competitive</option>
                        </>
                      )}
                    </select>
                  </label>
                </div>

                {changeField === 'category' && (
                  <div className="rounded-lg border border-light-outline-variant/60 bg-light-surface-container-low p-gutter-md flex flex-col gap-1">
                    <span className="font-label text-label-md text-light-on-surface">
                      {selectedCategoryFee > 0
                        ? `Biaya Tambahan Perubahan Kategori: ${formatRupiah(selectedCategoryFee)}`
                        : 'Tidak Ada Biaya Tambahan (Rp 0)'}
                    </span>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      {selectedCategoryFee > 0
                        ? `Upgrade dari ${CATEGORY_LABELS[activeParticipant.category]} ke ${newValue} dikenakan selisih biaya ${formatRupiah(selectedCategoryFee)}. QRIS pembayaran akan langsung tampil setelah Anda mengirim pengajuan, dan nomor BIB Anda akan otomatis diperbarui sesuai kategori baru setelah disetujui Admin.`
                        : `Perubahan dari ${CATEGORY_LABELS[activeParticipant.category]} ke ${newValue} tidak dikenakan biaya tambahan dan tetap memerlukan persetujuan Admin (nomor BIB akan disesuaikan otomatis saat disetujui).`}
                    </p>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submittingChange}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60 text-center sm:whitespace-nowrap"
                  >
                    {submittingChange && (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {submittingChange ? 'Mengirim Pengajuan...' : 'Kirim Pengajuan Perubahan'}
                    </span>
                  </button>
                </div>
              </form>

              {showCategoryPaymentPanel && (
                <div className="rounded-xl border border-light-outline-variant/60 bg-light-surface-container-low/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-lg">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant/40 pb-gutter-md">
                    <div>
                      <h3 className="font-headline text-title-lg text-light-on-surface">
                        Pembayaran QRIS Perubahan Kategori Lomba
                      </h3>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        {latestCategoryRequest
                          ? `${latestCategoryRequest.oldValue} → ${latestCategoryRequest.newValue}`
                          : `Pengajuan ke ${newValue}`}
                      </p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full font-label text-label-sm shrink-0 ${
                        latestCategoryRequest?.status === 'Disetujui'
                          ? 'bg-success-container text-on-success-container'
                          : latestCategoryRequest?.status === 'Ditolak'
                          ? 'bg-light-error-container text-light-on-error-container'
                          : 'bg-warning-container text-on-warning-container'
                      }`}
                    >
                      Status: {latestCategoryRequest?.status || 'Menunggu'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-center">
                    <div className="bg-light-surface-container-lowest rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col items-center gap-gutter-sm border border-light-outline-variant/60">
                      <div className="w-full max-w-[240px] rounded-lg overflow-hidden bg-white border border-light-outline-variant/50 shadow-xs">
                        <SafeImage
                          src={STITCH_IMAGES.qrisPayment}
                          alt="QRIS Pembayaran HMPS Sains Data UIN (NMID: ID1026484112085)"
                          width={260}
                          height={380}
                          className="w-full h-auto object-contain"
                        />
                      </div>
                      <span className="font-mono text-mono-md text-light-on-surface tabular-nums break-all text-center pt-1">
                        ID: {activeParticipant.trxId || latestCategoryRequest?.id || 'TRX-SR26'}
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
                      {latestCategoryFee > 0 ? (
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          Pindai kode QRIS menggunakan aplikasi e-wallet atau mobile banking Anda
                          sebesar{' '}
                          <strong className="text-light-on-surface font-mono tabular-nums">
                            {formatRupiah(latestCategoryFee)}
                          </strong>{' '}
                          (selisih biaya upgrade kategori lomba). Setelah pembayaran diverifikasi
                          Admin, kategori lomba Anda akan diperbarui.
                        </p>
                      ) : (
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          Perubahan kategori ini memiliki selisih biaya{' '}
                          <strong className="text-light-on-surface font-mono tabular-nums">
                            {formatRupiah(0)}
                          </strong>
                          . Pengajuan Anda sudah tercatat dan menunggu persetujuan Admin.
                        </p>
                      )}

                      <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant/60 p-gutter-md flex flex-col gap-1">
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          Kategori &amp; BIB Aktif Saat Ini
                        </span>
                        <span className="font-title text-title-md text-light-on-surface">
                          {CATEGORY_LABELS[activeParticipant.category]} • BIB{' '}
                          <span className="font-mono tabular-nums">
                            {activeParticipant.bib || 'Menunggu Verifikasi'}
                          </span>
                        </span>
                        {lastStatusCheckedAt && (
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            Terakhir dicek pukul {lastStatusCheckedAt}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-gutter-sm border-t border-light-outline-variant/40 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCheckChangeStatus()}
                      disabled={checkingChangeStatus}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60 text-center"
                    >
                      <RefreshCw
                        className={`w-4 h-4 shrink-0 ${checkingChangeStatus ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>
                        {checkingChangeStatus
                          ? 'Memeriksa Status Terbaru...'
                          : 'Cek Status Perubahan Data'}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {participantChanges.length > 0 && (
                <div className="pt-gutter-md border-t border-light-outline-variant/40 flex flex-col gap-gutter-sm">
                  <h3 className="font-title text-title-md text-light-on-surface">
                    Riwayat Pengajuan Anda
                  </h3>
                  {participantChanges.map((req) => (
                    <div
                      key={req.id}
                      className="p-gutter-md rounded-lg bg-light-surface-container-low flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-title text-title-md text-light-on-surface">
                          {req.fieldLabel}: {req.oldValue} → {req.newValue}
                        </p>
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          Diajukan: {req.createdAt}
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full font-label text-label-sm shrink-0 ${
                          req.status === 'Disetujui'
                            ? 'bg-success-container text-on-success-container'
                            : req.status === 'Ditolak'
                            ? 'bg-light-error-container text-light-on-error-container'
                            : 'bg-warning-container text-on-warning-container'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 4: Hasil Lomba, Foto & E-Certificate */}
          {activeTab === 'hasil' && (
            <section className="flex flex-col gap-gutter-lg">
              {!(isVerified && activeParticipant.racePackClaimed) ? (
                <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-lg lg:p-gutter-xl flex flex-col items-center justify-center text-center gap-gutter-sm min-h-[220px]">
                  <div className="w-12 h-12 rounded-full bg-light-surface-container-low text-light-secondary flex items-center justify-center">
                    <Flag className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    Peserta Belum Melewati Garis Finish
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                    Catatan waktu resmi, peringkat kategori, foto BIB, dan E-Certificate akan
                    tersedia setelah peserta menyelesaikan lomba.
                  </p>
                </article>
              ) : (
                <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-lg">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md border-b border-light-outline-variant/40 pb-gutter-md">
                    <div className="min-w-0">
                      <span className="font-label text-label-sm text-light-primary">
                        SELAMAT MENYELESAIKAN LOMBA{' '}
                        {activeParticipant.category === '10k' ? '10K' : '5K'}!
                      </span>
                      <h2 className="font-headline text-headline-md text-light-on-surface">
                        Hasil Resmi &amp; E-Certificate
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={handleDownloadCertificate}
                      className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container text-center sm:whitespace-nowrap"
                    >
                      <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Unduh E-Certificate</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                    <div className="p-gutter-md rounded-lg bg-light-surface-container-low min-w-0">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Catatan Waktu (Chip Time)
                      </span>
                      <p className="font-mono text-mono-lg text-light-primary tabular-nums">
                        {activeParticipant.chipTime || '—'}
                      </p>
                    </div>
                    <div className="p-gutter-md rounded-lg bg-light-surface-container-low min-w-0">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Peringkat Kategori {activeParticipant.category.toUpperCase()}
                      </span>
                      <p className="font-mono text-mono-lg text-light-on-surface tabular-nums">
                        {activeParticipant.rank || '—'}
                      </p>
                    </div>
                    <div className="p-gutter-md rounded-lg bg-light-surface-container-low min-w-0">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Foto Peserta (Photo Tagging)
                      </span>
                      <Link
                        href="/galeri-foto"
                        className="inline-flex flex-wrap items-center gap-1 font-label text-label-lg text-light-primary hover:underline pt-1"
                      >
                        <span>Lihat Foto BIB {activeParticipant.bib}</span>
                        <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              )}
            </section>
          )}
        </main>
      </div>

      <QrCameraScanner
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onVerifyCode={verifyAndClaimOwnRacePack}
      />
    </div>
  );
}

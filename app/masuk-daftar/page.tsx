'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  AlertCircle,
  LogOut,
} from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import { PortalLoadingScreen } from '@/components/PortalLoadingScreen';
import { STITCH_IMAGES } from '@/lib/saidrun-constants';
import { useSaidRun } from '@/lib/saidrun-store';
import { validateEmailRules } from '@/lib/email-rules';

function MasukDaftarContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isResetSuccess = searchParams.get('reset') === 'success';
  const prefillEmail = searchParams.get('email') || '';
  const initialMode =
    !isResetSuccess && searchParams.get('mode') === 'register' ? 'register' : 'login';

  const {
    loginAccount,
    registerAccount,
    resetPassword,
    logoutAccount,
    isAuthenticated,
    dataLoading,
    userAccount,
    userRole,
    hasRegisteredRace,
    showToast,
  } = useSaidRun();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);

  // Login form state
  const [loginEmail, setLoginEmail] = useState(prefillEmail);
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');

  // Register form state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPw, setShowRegPw] = useState(false);
  const [regAgreed, setRegAgreed] = useState(true);

  // Submission & feedback states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmationNotice, setConfirmationNotice] = useState<string | null>(
    isResetSuccess
      ? 'Kata sandi baru Anda berhasil disimpan! Silakan masuk kembali menggunakan kata sandi baru tersebut.'
      : null
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash || '';
    const queryError = searchParams.get('error');
    if (hash.includes('error=') || queryError) {
      const timer = setTimeout(() => {
        setFormError(
          'Tautan atur ulang kata sandi sudah kedaluwarsa atau tidak valid. Silakan kirim ulang tautan baru.'
        );
        setForgotOpen(true);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [searchParams]);

  const handleSwitchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setFormError(null);
    setConfirmationNotice(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setConfirmationNotice(null);

    if (!loginEmail.trim() || !loginPassword) {
      const msg = 'Masukkan alamat email dan kata sandi Anda.';
      setFormError(msg);
      showToast(msg, 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await loginAccount(loginEmail, loginPassword);
      if (!res.ok) {
        setFormError(res.error || 'Gagal masuk ke akun.');
        return;
      }
      setIsRedirecting(true);
      if (res.role === 'admin') {
        router.replace('/dashboard-admin');
      } else {
        router.replace('/dashboard-peserta');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setConfirmationNotice(null);

    if (!regName.trim() || !regEmail.trim() || !regPhone.trim() || regPassword.length < 8) {
      const msg = 'Lengkapi semua data dan gunakan kata sandi minimal 8 karakter.';
      setFormError(msg);
      showToast(msg, 'warning');
      return;
    }
    if (!regAgreed) {
      const msg = 'Anda wajib menyetujui kebijakan privasi UU PDP.';
      setFormError(msg);
      showToast(msg, 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await registerAccount({
        fullName: regName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim(),
        password: regPassword,
        agreed: regAgreed,
      });

      if (!res.ok) {
        setFormError(res.error || 'Pendaftaran akun gagal.');
        return;
      }

      if (res.needsEmailConfirmation) {
        setConfirmationNotice(
          `Tautan verifikasi telah dikirim ke ${regEmail.trim()}. Silakan konfirmasi email Anda, lalu masuk melalui tab Masuk.`
        );
        setLoginEmail(regEmail.trim());
        setMode('login');
        return;
      }

      router.replace('/pendaftaran');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const targetEmail = (resetEmail || loginEmail).trim();
    if (!targetEmail) {
      setFormError('Masukkan email untuk mengirim tautan atur ulang sandi.');
      return;
    }
    setIsResetting(true);
    try {
      const res = await resetPassword(targetEmail);
      if (!res.ok) {
        setFormError(res.error || 'Gagal mengirim tautan atur ulang sandi.');
        return;
      }
      setConfirmationNotice(`Tautan atur ulang kata sandi telah dikirim ke ${targetEmail}.`);
      setForgotOpen(false);
    } finally {
      setIsResetting(false);
    }
  };

  if (isRedirecting) {
    return (
      <PortalLoadingScreen
        inline
        title="Masuk Berhasil, Menyiapkan Portal"
        description="Sedang memuat akun dan status pendaftaran lomba SAID RUN 2026 Anda. Mohon tunggu sebentar..."
      />
    );
  }

  return (
    <main className="flex-1 flex items-center justify-center p-gutter-md sm:p-gutter-lg lg:p-gutter-xl">
      <div className="w-full max-w-md bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg">
        {/* Active Session Banner */}
        {isAuthenticated && (
          <div className="p-gutter-sm sm:p-gutter-md rounded-lg bg-success-container/70 border border-light-primary/30 flex flex-col gap-2">
            <div className="flex items-start gap-2 text-on-success-container">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0 text-body-md">
                <p className="font-label text-label-sm">
                  Sesi Aktif ({userRole === 'admin' ? 'Admin / Panitia' : 'Peserta'})
                </p>
                <p className="font-body text-body-md truncate">
                  {userAccount.fullName} ({userAccount.email})
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {userRole === 'admin' ? (
                <Link
                  href="/dashboard-admin"
                  className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container whitespace-nowrap"
                >
                  Buka Dashboard Admin
                </Link>
              ) : dataLoading ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant font-label text-label-sm whitespace-nowrap">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Memuat status...</span>
                </span>
              ) : hasRegisteredRace ? (
                <Link
                  href="/dashboard-peserta"
                  className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container whitespace-nowrap"
                >
                  Dashboard Peserta
                </Link>
              ) : (
                <Link
                  href="/pendaftaran"
                  className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container whitespace-nowrap"
                >
                  Daftar Lomba
                </Link>
              )}
              <button
                type="button"
                onClick={() => logoutAccount()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container-low whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        )}

        {/* Tab Switcher: Masuk | Daftar Akun */}
        <div
          className="grid grid-cols-2 gap-gutter-xs p-1 rounded-lg bg-light-surface-container-low border border-light-outline-variant/50"
          role="tablist"
          aria-label="Pilih mode autentikasi"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => handleSwitchMode('login')}
            className={`py-2.5 px-4 rounded font-label text-label-lg transition-colors duration-100 whitespace-nowrap ${
              mode === 'login'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => handleSwitchMode('register')}
            className={`py-2.5 px-4 rounded font-label text-label-lg transition-colors duration-100 whitespace-nowrap ${
              mode === 'register'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Daftar Akun
          </button>
        </div>

        {formError && (
          <div
            role="alert"
            className="p-gutter-sm rounded-lg bg-light-error-container text-light-on-error-container border border-light-error/30 flex items-start gap-2 font-body text-body-md"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        {confirmationNotice && (
          <div
            role="status"
            className="p-gutter-sm rounded-lg bg-success-container text-on-success-container border border-light-primary/30 flex items-start gap-2 font-body text-body-md"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{confirmationNotice}</span>
          </div>
        )}

        {mode === 'login' ? (
          <section className="flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-xs">
              <h1 className="font-headline text-headline-md text-light-on-surface">
                Selamat Datang Kembali
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Masuk menggunakan akun Anda untuk melanjutkan.
              </p>
            </div>

            <form className="flex flex-col gap-gutter-md" onSubmit={handleLogin}>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface">
                  Alamat Email
                </span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </label>

              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Kata Sandi
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotOpen((prev) => !prev);
                      if (!resetEmail && loginEmail) setResetEmail(loginEmail);
                    }}
                    className="font-label text-label-sm text-light-primary hover:underline"
                  >
                    Lupa kata sandi?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showLoginPw ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 pr-10 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPw((prev) => !prev)}
                    aria-label={showLoginPw ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-2.5 top-2.5 text-light-on-surface-variant hover:text-light-on-surface"
                  >
                    {showLoginPw ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              {forgotOpen && (
                <div className="p-gutter-sm sm:p-gutter-md rounded-lg bg-light-surface-container-low border border-light-outline-variant/60 flex flex-col gap-2">
                  <span className="font-label text-label-sm text-light-on-surface">
                    Kirim tautan atur ulang kata sandi ke email:
                  </span>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className="flex-1 min-w-0 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-body text-body-md text-light-on-surface"
                    />
                    <button
                      type="button"
                      disabled={isResetting}
                      onClick={handleResetPassword}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm whitespace-nowrap disabled:opacity-60"
                    >
                      {isResetting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Kirim</span>
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full mt-gutter-xs inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-3 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-100 text-center sm:whitespace-nowrap disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    <span>Memproses Masuk...</span>
                  </>
                ) : (
                  <>
                    <span>Masuk Sekarang</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          </section>
        ) : (
          <section className="flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-xs">
              <h1 className="font-headline text-headline-md text-light-on-surface">
                Buat Akun Peserta
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Satu akun berlaku untuk pendaftaran lomba dan arsip hasil lari tahunan.
              </p>
            </div>

            <form className="flex flex-col gap-gutter-md" onSubmit={handleRegister}>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface">
                  Nama Lengkap (Sesuai KTP/KTM)
                </span>
                <input
                  type="text"
                  required
                  autoComplete="name"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Contoh: Luthfiya Zuhura"
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface">
                  Alamat Email Aktif
                </span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="nama.asli@gmail.com"
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
                {regEmail.trim() && !validateEmailRules(regEmail).valid ? (
                  <span className="font-label text-label-sm text-light-error">
                    {validateEmailRules(regEmail).error}
                  </span>
                ) : (
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Gunakan email aktif yang valid, informasi jadwal akan disampaikan melalui Email terdaftar.
                  </span>
                )}
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface">
                  Nomor HP (WhatsApp)
                </span>
                <input
                  type="tel"
                  required
                  autoComplete="tel"
                  inputMode="numeric"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </label>

              <div className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface">Kata Sandi</span>
                <div className="relative">
                  <input
                    type={showRegPw ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 pr-10 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPw((prev) => !prev)}
                    aria-label={showRegPw ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-2.5 top-2.5 text-light-on-surface-variant hover:text-light-on-surface"
                  >
                    {showRegPw ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <label className="flex items-start gap-gutter-sm cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={regAgreed}
                  onChange={(e) => setRegAgreed(e.target.checked)}
                  className="mt-1 rounded border-light-outline text-light-primary focus:ring-light-primary"
                />
                <span className="font-body text-body-md text-light-on-surface-variant">
                  Saya menyetujui kebijakan privasi dan pengelolaan data peserta sesuai UU PDP.
                </span>
              </label>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full mt-gutter-xs inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-3 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-100 text-center sm:whitespace-nowrap disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    <span>Mendaftarkan Akun...</span>
                  </>
                ) : (
                  <>
                    <span>Daftar &amp; Lanjut Daftar Lomba</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          </section>
        )}
      </div>
    </main>
  );
}

export default function MasukDaftarPage() {
  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      {/* Compact Task Header */}
      <header className="bg-light-inverse-surface text-light-inverse-on-surface">
        <div className="max-w-5xl mx-auto px-gutter-md lg:px-gutter-lg h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-gutter-md">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 sm:gap-gutter-sm font-label text-label-lg text-light-inverse-on-surface hover:text-light-inverse-primary transition-colors duration-100 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Kembali ke Beranda</span>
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
              SAID RUN 2026
            </span>
          </div>
        </div>
      </header>

      <Suspense fallback={<div className="flex-1 p-8 text-center">Memuat halaman...</div>}>
        <MasukDaftarContent />
      </Suspense>
    </div>
  );
}

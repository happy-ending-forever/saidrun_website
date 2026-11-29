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
  AlertCircle,
  KeyRound,
  Mail,
} from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import { STITCH_IMAGES } from '@/lib/saidrun-constants';
import { useSaidRun } from '@/lib/saidrun-store';

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    isAuthenticated,
    authLoading,
    isPasswordRecovery,
    userAccount,
    updateAccountPassword,
    clearPasswordRecovery,
    showToast,
  } = useSaidRun();

  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmNewPw, setShowConfirmNewPw] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [linkInvalidError, setLinkInvalidError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash || '';
    const queryError = searchParams.get('error');
    if (hash.includes('error=') || queryError) {
      const timer = setTimeout(() => {
        setLinkInvalidError(
          'Tautan atur ulang kata sandi sudah kedaluwarsa atau tidak valid. Silakan minta tautan reset sandi baru di halaman Masuk.'
        );
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [searchParams]);

  const handleSaveNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (newPassword.length < 8) {
      const msg = 'Kata sandi baru minimal 8 karakter.';
      setFormError(msg);
      showToast(msg, 'warning');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      const msg = 'Konfirmasi kata sandi tidak cocok.';
      setFormError(msg);
      showToast(msg, 'warning');
      return;
    }

    const accountEmail = userAccount.email || '';
    setIsUpdatingPassword(true);
    try {
      const res = await updateAccountPassword(newPassword);
      if (!res.ok) {
        setFormError(res.error || 'Gagal menyimpan kata sandi baru.');
        return;
      }
      const nextUrl = accountEmail
        ? `/masuk-daftar?reset=success&email=${encodeURIComponent(accountEmail)}`
        : '/masuk-daftar?reset=success';
      router.replace(nextUrl);
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  if (authLoading) {
    return (
      <main className="flex-1 flex items-center justify-center p-gutter-md sm:p-gutter-lg lg:p-gutter-xl">
        <div className="w-full max-w-md bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-lg flex flex-col items-center gap-gutter-sm text-center">
          <Loader2 className="w-8 h-8 animate-spin text-light-primary" aria-hidden="true" />
          <p className="font-body text-body-md text-light-on-surface-variant">
            Memverifikasi tautan atur ulang kata sandi...
          </p>
        </div>
      </main>
    );
  }

  if (linkInvalidError || (!isAuthenticated && !isPasswordRecovery)) {
    return (
      <main className="flex-1 flex items-center justify-center p-gutter-md sm:p-gutter-lg lg:p-gutter-xl">
        <div className="w-full max-w-md bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-lg flex flex-col gap-gutter-md text-center">
          <div className="w-12 h-12 rounded-full bg-light-error-container text-light-on-error-container flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Tautan Reset Tidak Valid
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {linkInvalidError ||
              'Sesi pemulihan kata sandi tidak ditemukan atau tautan sudah kedaluwarsa. Silakan kirim ulang permintaan lupa kata sandi.'}
          </p>
          <Link
            href="/masuk-daftar"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
          >
            <span>Kembali ke Halaman Masuk</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 flex items-center justify-center p-gutter-md sm:p-gutter-lg lg:p-gutter-xl">
      <div className="w-full max-w-md bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <div className="w-11 h-11 rounded-full bg-light-surface-container-low text-light-primary flex items-center justify-center mb-1">
            <KeyRound className="w-5 h-5" aria-hidden="true" />
          </div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Ganti Kata Sandi Baru
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Buat kata sandi baru untuk akun Anda. Setelah tersimpan, Anda akan diarahkan ke halaman
            login untuk masuk kembali.
          </p>
        </div>

        <div className="px-3.5 py-2.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/60 flex items-center gap-2 min-w-0">
          <Mail className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <span className="block font-label text-label-sm text-light-on-surface-variant">
              Email Akun
            </span>
            <span className="block font-mono text-mono-md text-light-on-surface truncate">
              {userAccount.email || 'Akun Terverifikasi'}
            </span>
          </div>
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

        <form className="flex flex-col gap-gutter-md" onSubmit={handleSaveNewPassword}>
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface">
              Kata Sandi Baru
            </span>
            <div className="relative">
              <input
                type={showNewPw ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 pr-10 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
              <button
                type="button"
                onClick={() => setShowNewPw((prev) => !prev)}
                aria-label={showNewPw ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                className="absolute right-2.5 top-2.5 text-light-on-surface-variant hover:text-light-on-surface"
              >
                {showNewPw ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface">
              Konfirmasi Kata Sandi Baru
            </span>
            <div className="relative">
              <input
                type={showConfirmNewPw ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="Ulangi kata sandi baru"
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 pr-10 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
              <button
                type="button"
                onClick={() => setShowConfirmNewPw((prev) => !prev)}
                aria-label={showConfirmNewPw ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                className="absolute right-2.5 top-2.5 text-light-on-surface-variant hover:text-light-on-surface"
              >
                {showConfirmNewPw ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isUpdatingPassword}
            className="w-full mt-gutter-xs inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-3 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-100 disabled:opacity-60"
          >
            {isUpdatingPassword ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                <span>Menyimpan Kata Sandi...</span>
              </>
            ) : (
              <>
                <span>Simpan Kata Sandi &amp; Lanjut Login</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              clearPasswordRecovery();
              router.replace('/masuk-daftar');
            }}
            className="w-full px-4 py-2 rounded bg-light-surface-container-low text-light-on-surface border border-light-outline-variant font-label text-label-md hover:bg-light-surface-container"
          >
            Batal &amp; Kembali ke Halaman Masuk
          </button>
        </form>
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <header className="bg-light-inverse-surface text-light-inverse-on-surface">
        <div className="max-w-5xl mx-auto px-gutter-md lg:px-gutter-lg h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-gutter-md">
          <Link
            href="/masuk-daftar"
            className="inline-flex items-center gap-1.5 sm:gap-gutter-sm font-label text-label-lg text-light-inverse-on-surface hover:text-light-inverse-primary transition-colors duration-100 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Kembali ke Masuk</span>
            <span className="sm:hidden">Masuk</span>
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
        <ResetPasswordContent />
      </Suspense>
    </div>
  );
}

'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Download,
  X,
  Loader2,
  LogIn,
  ShieldAlert,
  ArrowLeft,
  Camera,
  Flag,
  RefreshCw,
} from 'lucide-react';
import { TopNavbar, SiteFooter } from '@/components/SiteShell';
import { SafeImage } from '@/components/SafeImage';
import type { DocumentationPhoto } from '@/lib/saidrun-constants';
import { useSaidRun } from '@/lib/saidrun-store';
import { getSupabaseClient, isSafeImageUrl } from '@/lib/supabase';

export default function GaleriFotoPage() {
  const {
    activeParticipant,
    isAuthenticated,
    authLoading,
    userRole,
    userAccount,
    hasRegisteredRace,
    showToast,
  } = useSaidRun();

  const [photos, setPhotos] = useState<DocumentationPhoto[]>([]);
  const [serverBib, setServerBib] = useState<string | null | undefined>(undefined);
  const [loadingPhotos, setLoadingPhotos] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<DocumentationPhoto | null>(null);

  const isVerified = activeParticipant?.status === 'Terverifikasi';
  const canAccessGallery =
    isAuthenticated &&
    userRole === 'peserta' &&
    hasRegisteredRace &&
    isVerified &&
    Boolean(activeParticipant?.racePackClaimed) &&
    Boolean(activeParticipant?.bib);

  const fetchOwnPhotos = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setLoadError('Konfigurasi Supabase belum tersedia.');
      setLoadingPhotos(false);
      return;
    }

    setLoadingPhotos(true);
    setLoadError(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        setLoadError('Sesi login Anda tidak ditemukan. Silakan masuk kembali.');
        return;
      }

      const res = await fetch('/api/documentation', {
        headers: { Authorization: `Bearer ${token}` },
      });

      const rawText = await res.text();
      let data: {
        bib?: string | null;
        photos?: DocumentationPhoto[];
        error?: string;
      } = {};
      try {
        data = rawText ? (JSON.parse(rawText) as typeof data) : {};
      } catch {
        data = { error: `Respons server tidak valid (HTTP ${res.status}).` };
      }

      if (!res.ok) {
        setLoadError(data.error || 'Gagal memuat foto dokumentasi Anda.');
        setPhotos([]);
        return;
      }

      setServerBib(data.bib ?? null);
      setPhotos(Array.isArray(data.photos) ? data.photos : []);
    } catch {
      setLoadError('Gagal menghubungi server untuk memuat galeri foto Anda.');
      setPhotos([]);
    } finally {
      setLoadingPhotos(false);
    }
  }, []);

  useEffect(() => {
    if (!canAccessGallery) {
      const timer = setTimeout(() => setLoadingPhotos(false), 0);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => {
      void fetchOwnPhotos();
    }, 0);
    return () => clearTimeout(timer);
  }, [canAccessGallery, fetchOwnPhotos]);

  const handleDownloadPhoto = async (item: DocumentationPhoto) => {
    if (!isSafeImageUrl(item.url)) {
      showToast('Tautan foto tidak valid.', 'error');
      return;
    }

    try {
      const res = await fetch(item.url);
      if (!res.ok) {
        throw new Error('Gagal mengunduh berkas foto.');
      }
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const ext = blob.type.includes('png')
        ? 'png'
        : blob.type.includes('webp')
        ? 'webp'
        : 'jpg';
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `SAIDRUN2026-${item.bib}-${item.fileName || item.id}.${ext}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(objectUrl);
      showToast(`Foto BIB ${item.bib} berhasil diunduh.`, 'success');
    } catch {
      showToast('Gagal mengunduh foto dokumentasi. Coba muat ulang halaman.', 'error');
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
        <TopNavbar variant="subpage" />
        <main className="flex-1 flex items-center justify-center p-gutter-md">
          <div className="flex flex-col items-center gap-gutter-sm text-center">
            <Loader2 className="w-8 h-8 animate-spin text-light-primary" aria-hidden="true" />
            <p className="font-body text-body-md text-light-on-surface-variant">
              Memeriksa akses galeri dokumentasi peserta...
            </p>
          </div>
        </main>
        <SiteFooter variant="galeri" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
        <TopNavbar variant="subpage" />
        <main className="flex-1 flex items-center justify-center p-gutter-md">
          <div className="w-full max-w-md bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-lg flex flex-col gap-gutter-md text-center">
            <div className="w-12 h-12 rounded-full bg-light-surface-container-low text-light-primary flex items-center justify-center mx-auto">
              <LogIn className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Galeri Foto Khusus Peserta
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Silakan masuk menggunakan akun peserta Anda dan akses dokumentasi melalui menu{' '}
              <strong>Hasil &amp; E-Certificate</strong> di Dashboard Peserta.
            </p>
            <Link
              href="/masuk-daftar"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Masuk Akun Peserta</span>
            </Link>
          </div>
        </main>
        <SiteFooter variant="galeri" />
      </div>
    );
  }

  if (userRole === 'admin') {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
        <TopNavbar variant="subpage" />
        <main className="flex-1 flex items-center justify-center p-gutter-md">
          <div className="w-full max-w-md bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-lg flex flex-col gap-gutter-md text-center">
            <div className="w-12 h-12 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Halaman Khusus Akun Peserta
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Akun <strong className="text-light-on-surface">{userAccount.email}</strong> adalah
              akun Admin. Gunakan menu <strong>Upload Dokumentasi</strong> di Dashboard Admin untuk
              mengelola foto peserta.
            </p>
            <Link
              href="/dashboard-admin"
              className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
            >
              Buka Dashboard Admin
            </Link>
          </div>
        </main>
        <SiteFooter variant="galeri" />
      </div>
    );
  }

  if (!canAccessGallery) {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
        <TopNavbar variant="subpage" />
        <main className="flex-1 flex items-center justify-center p-gutter-md">
          <div className="w-full max-w-md bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-lg flex flex-col gap-gutter-md text-center">
            <div className="w-12 h-12 rounded-full bg-light-surface-container-low text-light-secondary flex items-center justify-center mx-auto">
              <Flag className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Dokumentasi Belum Tersedia
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Galeri foto BIB pribadi hanya dapat diakses dari menu{' '}
              <strong>Hasil &amp; E-Certificate</strong> di Dashboard Peserta setelah pembayaran dan
              pengambilan Race Pack Anda terverifikasi.
            </p>
            <Link
              href="/dashboard-peserta"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Kembali ke Dashboard Peserta</span>
            </Link>
          </div>
        </main>
        <SiteFooter variant="galeri" />
      </div>
    );
  }

  const ownBib = activeParticipant.bib || '';

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <TopNavbar variant="subpage" />

      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md lg:px-gutter-lg py-section flex flex-col gap-gutter-xl">
        {/* Header Ringkas Khusus Peserta */}
        <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg lg:p-gutter-xl flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs min-w-0">
            <div className="flex flex-wrap items-center gap-2 font-label text-label-sm text-light-on-surface-variant">
              <span className="font-mono text-light-primary tabular-nums">BIB {ownBib}</span>
              <span aria-hidden="true">·</span>
              <span>{activeParticipant.fullName}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{photos.length} Foto</span>
            </div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface text-balance">
              Galeri Foto Dokumentasi Anda
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Seluruh foto dokumentasi resmi milik BIB{' '}
              <strong className="font-mono text-light-on-surface">{ownBib}</strong> ditampilkan di
              halaman ini dan hanya dapat diakses oleh akun Anda.
            </p>
          </div>

          <Link
            href="/dashboard-peserta"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-surface-container-low text-light-primary border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Kembali ke Dashboard</span>
          </Link>
        </section>

        {loadError && (
          <section
            role="alert"
            className="rounded-xl border border-light-error/30 bg-light-error-container text-light-on-error-container p-gutter-md font-body text-body-md"
          >
            {loadError}
          </section>
        )}

        {loadingPhotos ? (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-lg">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 overflow-hidden animate-pulse"
              >
                <div className="w-full h-56 bg-light-surface-container" />
                <div className="p-gutter-md flex items-center justify-between">
                  <div className="h-4 w-32 bg-light-surface-container rounded" />
                  <div className="h-8 w-20 bg-light-surface-container rounded" />
                </div>
              </div>
            ))}
          </section>
        ) : photos.length === 0 ? (
          <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
            <div className="w-12 h-12 rounded-full bg-light-surface-container-low text-light-primary flex items-center justify-center">
              <Camera className="w-6 h-6" aria-hidden="true" />
            </div>
            <h2 className="font-title text-title-lg text-light-on-surface">
              {serverBib === null
                ? `BIB ${ownBib} Belum Tersinkron dengan Server`
                : `Belum Ada Foto Dokumentasi untuk BIB ${ownBib}`}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
              {serverBib === null
                ? 'Panitia perlu membuka Dashboard Admin (menu Upload Dokumentasi) atau mengisi email akun Anda saat unggah foto agar nomor BIB terhubung ke akun Anda di server.'
                : 'Foto dokumentasi peserta sedang dalam proses unggah oleh panitia. Silakan periksa kembali secara berkala.'}
            </p>
            <button
              type="button"
              onClick={() => void fetchOwnPhotos()}
              className="mt-1 inline-flex items-center gap-2 px-4 py-2 rounded bg-light-surface-container-low text-light-primary border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Muat Ulang Galeri</span>
            </button>
          </section>
        ) : (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-lg">
            {photos.map((item, idx) => (
              <article
                key={item.id}
                className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => setPreviewPhoto(item)}
                  className="relative w-full h-56 overflow-hidden group text-left bg-light-surface-container-low"
                  aria-label={`Perbesar foto dokumentasi ${idx + 1}`}
                >
                  <SafeImage
                    src={item.url}
                    alt={`Dokumentasi lari BIB ${item.bib} #${idx + 1}`}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover object-center group-hover:scale-[1.03] transition-transform duration-200"
                  />
                  <span className="absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded bg-light-inverse-surface/85 text-light-inverse-on-surface font-mono text-label-sm tabular-nums">
                    BIB {item.bib}
                  </span>
                </button>
                <div className="p-gutter-sm sm:p-gutter-md flex items-center justify-between gap-gutter-sm">
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-md text-light-on-surface truncate tabular-nums">
                      Dokumentasi #{idx + 1}
                    </span>
                    <span className="font-mono text-label-sm text-light-on-surface-variant tabular-nums">
                      {new Date(item.uploadedAt).toLocaleDateString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDownloadPhoto(item)}
                    className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded bg-light-surface-container-low text-light-primary border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container transition-colors duration-100 whitespace-nowrap shrink-0"
                  >
                    <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Unduh</span>
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}

        {/* Lightbox Modal */}
        {previewPhoto && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Foto BIB ${previewPhoto.bib}`}
            className="fixed inset-0 z-50 bg-light-inverse-surface/80 flex items-center justify-center p-3 sm:p-4"
            onClick={() => setPreviewPhoto(null)}
          >
            <div
              className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant max-w-2xl w-full overflow-hidden flex flex-col max-h-[92vh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-gutter-md sm:px-gutter-lg py-gutter-sm sm:py-gutter-md border-b border-light-outline-variant/50 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-title text-title-md sm:text-title-lg text-light-on-surface truncate">
                    Dokumentasi BIB {previewPhoto.bib}
                  </h2>
                  <p className="font-mono text-label-sm text-light-on-surface-variant tabular-nums truncate">
                    {activeParticipant.fullName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewPhoto(null)}
                  aria-label="Tutup pratinjau foto"
                  className="w-9 h-9 rounded border border-light-outline-variant flex items-center justify-center text-light-on-surface hover:bg-light-surface-container-low shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="relative w-full h-64 sm:h-96 bg-light-surface-container-low">
                <SafeImage
                  src={previewPhoto.url}
                  alt={`Foto dokumentasi BIB ${previewPhoto.bib}`}
                  fill
                  sizes="(max-width: 640px) 100vw, 700px"
                  className="object-contain"
                />
              </div>
              <div className="px-gutter-md sm:px-gutter-lg py-gutter-sm sm:py-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-light-surface-container-low/50">
                <span className="font-body text-body-md text-light-on-surface-variant">
                  Resolusi asli dokumentasi resmi panitia
                </span>
                <button
                  type="button"
                  onClick={() => void handleDownloadPhoto(previewPhoto)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Unduh Foto</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      <SiteFooter variant="galeri" />
    </div>
  );
}

'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Search,
  Download,
  X,
  Database,
  Plus,
  Copy,
  Check,
  Loader2,
  ImagePlus,
} from 'lucide-react';
import { TopNavbar, SiteFooter } from '@/components/SiteShell';
import { SafeImage } from '@/components/SafeImage';
import {
  PHOTO_GALLERY_ITEMS,
  PhotoGalleryItem,
  STITCH_IMAGES,
} from '@/lib/saidrun-constants';
import { useSaidRun } from '@/lib/saidrun-store';
import { getSupabaseClient, isSafeImageUrl, escapeXml } from '@/lib/supabase';

type StageFilter = 'all' | 'start' | 'rute' | 'finish';
type DbStatus = 'loading' | 'connected' | 'table_missing' | 'error';

interface BibPhotoRow {
  id: string;
  stage: 'start' | 'rute' | 'finish';
  title: string;
  captured_time: string;
  image_url: string;
  object_position: 'object-top' | 'object-left' | 'object-right' | 'object-center';
  alt: string;
  bibs: string[];
  runner_name?: string | null;
}

interface GalleryPhoto extends PhotoGalleryItem {
  runnerName?: string;
}

const SAMPLE_BIBS = ['5K-0142', '10K-0089', '5K-0215', '5K-0301'];

const SQL_SETUP_SNIPPET = `-- Jalankan di Supabase SQL Editor (lihat juga /supabase/schema.sql)
create table if not exists public.bib_photos (
  id uuid primary key default gen_random_uuid(),
  stage text not null check (stage in ('start', 'rute', 'finish')),
  title text not null,
  captured_time text not null,
  image_url text not null,
  object_position text not null default 'object-center',
  alt text not null,
  bibs text[] not null default '{}',
  runner_name text default 'Peserta SAID RUN 2026',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_bib_photos_bibs_gin on public.bib_photos using gin (bibs);
alter table public.bib_photos enable row level security;
create policy "bib_photos_public_read" on public.bib_photos for select using (true);
create policy "bib_photos_authenticated_insert" on public.bib_photos for insert to authenticated with check (auth.uid() = created_by or created_by is null);`;

function mapRowToGalleryPhoto(row: BibPhotoRow): GalleryPhoto {
  const safeUrl = isSafeImageUrl(row.image_url)
    ? row.image_url
    : STITCH_IMAGES.heroRunners;
  const pos =
    row.object_position === 'object-top' ||
    row.object_position === 'object-left' ||
    row.object_position === 'object-right' ||
    row.object_position === 'object-center'
      ? row.object_position
      : 'object-center';

  return {
    id: row.id,
    stage: row.stage,
    title: row.title,
    time: row.captured_time,
    imageUrl: safeUrl,
    objectPosition: pos,
    alt: row.alt,
    bibs: Array.isArray(row.bibs) ? row.bibs : [],
    runnerName: row.runner_name || undefined,
  };
}

function GalleryContent() {
  const searchParams = useSearchParams();
  const { participants, isAuthenticated, authUserId, showToast } = useSaidRun();
  const initialBib = searchParams.get('bib')?.toUpperCase() || '5K-0142';
  const [bibInput, setBibInput] = useState(initialBib);
  const [activeBib, setActiveBib] = useState(initialBib);
  const [stageFilter, setStageFilter] = useState<StageFilter>('all');
  const [previewPhoto, setPreviewPhoto] = useState<GalleryPhoto | null>(null);

  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [dbStatus, setDbStatus] = useState<DbStatus>('loading');
  const [dbErrorMessage, setDbErrorMessage] = useState<string | null>(null);
  const [showSqlHelp, setShowSqlHelp] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  // Add photo modal/drawer state (for authenticated users/panitia)
  const [addFormOpen, setAddFormOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newStage, setNewStage] = useState<'start' | 'rute' | 'finish'>('rute');
  const [newTime, setNewTime] = useState('06.35 WIB • Resolusi HD');
  const [newImageUrl, setNewImageUrl] = useState<string>(STITCH_IMAGES.heroRunners);
  const [newBibsInput, setNewBibsInput] = useState(initialBib);
  const [newRunnerName, setNewRunnerName] = useState('');
  const [savingPhoto, setSavingPhoto] = useState(false);

  const fetchBibPhotos = useCallback(async (bibQuery: string) => {
    const supabase = getSupabaseClient();
    const cleanedBib = bibQuery.trim().toUpperCase();

    if (!supabase) {
      setPhotos(
        PHOTO_GALLERY_ITEMS.filter((item) =>
          item.bibs.some((b) => b.toUpperCase() === cleanedBib)
        )
      );
      setDbStatus('error');
      setDbErrorMessage('Konfigurasi Supabase belum tersedia.');
      return;
    }

    const { data, error } = await supabase
      .from('bib_photos')
      .select(
        'id, stage, title, captured_time, image_url, object_position, alt, bibs, runner_name'
      )
      .contains('bibs', [cleanedBib])
      .order('created_at', { ascending: true });

    if (error) {
      const msg = (error.message || '').toLowerCase();
      const missingTable =
        error.code === 'PGRST205' ||
        error.code === '42P01' ||
        msg.includes('could not find the table') ||
        msg.includes('does not exist');

      if (missingTable) {
        setDbStatus('table_missing');
        setDbErrorMessage(
          'Tabel bib_photos belum dibuat di project Supabase Anda. Jalankan skrip SQL di /supabase/schema.sql untuk mengaktifkan penyimpanan foto BIB.'
        );
        setPhotos(
          PHOTO_GALLERY_ITEMS.filter((item) =>
            item.bibs.some((b) => b.toUpperCase() === cleanedBib)
          )
        );
        return;
      }

      setDbStatus('error');
      setDbErrorMessage(error.message || 'Gagal memuat foto dari Supabase.');
      setPhotos([]);
      return;
    }

    const mapped = ((data as BibPhotoRow[]) || []).map(mapRowToGalleryPhoto);
    setPhotos(mapped);
    setDbStatus('connected');
    setDbErrorMessage(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(async () => {
      if (cancelled) return;
      await fetchBibPhotos(activeBib);
    });
    return () => {
      cancelled = true;
    };
  }, [activeBib, fetchBibPhotos]);

  const matchedRunner = participants.find(
    (p) => p.bib && p.bib.toUpperCase() === activeBib.toUpperCase()
  );
  const runnerName =
    matchedRunner?.fullName ||
    photos.find((p) => p.runnerName)?.runnerName ||
    'Peserta SAID RUN 2026';

  const triggerBibSearch = (targetBib: string) => {
    const cleaned = targetBib.trim().toUpperCase();
    if (!cleaned) {
      showToast('Masukkan nomor BIB terlebih dahulu.', 'warning');
      return;
    }
    setBibInput(cleaned);
    setNewBibsInput(cleaned);
    setDbStatus('loading');
    setActiveBib(cleaned);
    showToast(`Mencari foto untuk BIB ${cleaned}...`, 'success');
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    triggerBibSearch(bibInput);
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SQL_SETUP_SNIPPET);
      setCopiedSql(true);
      showToast('Skrip SQL disalin. Tempel di Supabase SQL Editor.', 'success');
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      showToast('Gagal menyalin otomatis. Salin dari berkas supabase/schema.sql.', 'warning');
    }
  };

  const handleAddPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase || !isAuthenticated) {
      showToast('Masuk akun terlebih dahulu untuk menambahkan foto BIB.', 'warning');
      return;
    }
    const cleanTitle = newTitle.trim();
    const cleanUrl = newImageUrl.trim();
    const parsedBibs = newBibsInput
      .split(',')
      .map((b) => b.trim().toUpperCase())
      .filter(Boolean);

    if (!cleanTitle || !cleanUrl || parsedBibs.length === 0) {
      showToast('Lengkapi judul foto, URL gambar, dan minimal satu nomor BIB.', 'warning');
      return;
    }

    if (!isSafeImageUrl(cleanUrl)) {
      showToast('URL gambar harus berupa path lokal (/) atau tautan HTTPS yang valid.', 'error');
      return;
    }

    setSavingPhoto(true);
    try {
      const { error } = await supabase.from('bib_photos').insert({
        title: cleanTitle,
        stage: newStage,
        captured_time: newTime.trim() || '06.30 WIB • Resolusi HD',
        image_url: cleanUrl,
        object_position: 'object-center',
        alt: `${cleanTitle} — SAID RUN 2026`,
        bibs: parsedBibs,
        runner_name: newRunnerName.trim() || runnerName,
        created_by: authUserId,
      });

      if (error) {
        showToast(error.message || 'Gagal menyimpan foto ke Supabase.', 'error');
        return;
      }

      showToast('Foto BIB berhasil disimpan ke database Supabase!', 'success');
      setNewTitle('');
      setAddFormOpen(false);
      setDbStatus('loading');
      await fetchBibPhotos(activeBib);
    } finally {
      setSavingPhoto(false);
    }
  };

  const filteredPhotos = photos.filter((item) =>
    stageFilter === 'all' ? true : item.stage === stageFilter
  );

  const handleDownloadPhoto = async (item: GalleryPhoto) => {
    if (isSafeImageUrl(item.imageUrl)) {
      try {
        const res = await fetch(item.imageUrl);
        if (res.ok) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const ext = blob.type.includes('png') ? 'png' : 'jpg';
          const link = document.createElement('a');
          link.href = url;
          link.download = `SAIDRUN2026-${activeBib}-${item.id}.${ext}`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
          showToast(`Mengunduh foto "${item.title}" untuk BIB ${activeBib}`, 'success');
          return;
        }
      } catch {
        // Fallback to SVG tag card if cross-origin prevents blob fetch
      }
    }

    const safeBib = escapeXml(activeBib);
    const safeRunner = escapeXml(runnerName);
    const safeTitle = escapeXml(item.title);
    const safeTime = escapeXml(item.time);
    const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
      <rect width="1200" height="800" fill="#263143"/>
      <rect x="48" y="48" width="1104" height="704" rx="24" fill="#00543A"/>
      <text x="96" y="160" fill="#98EDC5" font-family="sans-serif" font-size="28" font-weight="bold">SAID RUN 2026 — OFFICIAL PHOTO TAGGING</text>
      <text x="96" y="280" fill="#FFFFFF" font-family="sans-serif" font-size="64" font-weight="bold">BIB ${safeBib}</text>
      <text x="96" y="360" fill="#ECF1FF" font-family="sans-serif" font-size="38">${safeRunner}</text>
      <text x="96" y="450" fill="#83D7B0" font-family="sans-serif" font-size="30">${safeTitle} • ${safeTime}</text>
      <text x="96" y="680" fill="#BEC9C1" font-family="sans-serif" font-size="24">UIN Raden Mas Said Surakarta • Kampus Kartasura</text>
    </svg>`;
    const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SAIDRUN2026-${activeBib}-${item.id}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Mengunduh kartu foto "${item.title}" untuk BIB ${activeBib}`, 'success');
  };

  const stageCounts = {
    all: photos.length,
    start: photos.filter((p) => p.stage === 'start').length,
    rute: photos.filter((p) => p.stage === 'rute').length,
    finish: photos.filter((p) => p.stage === 'finish').length,
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md lg:px-gutter-lg py-section flex flex-col gap-gutter-xl">
      {/* Search & Filter Banner */}
      <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-md">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-gutter-md sm:gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs max-w-2xl min-w-0">
            <span className="font-label text-label-sm text-light-primary">
              PHOTO TAGGING OTOMATIS • SUPABASE DATABASE
            </span>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
              Galeri Foto Peserta Berdasarkan Nomor BIB
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Masukkan nomor BIB Anda untuk menemukan momen lari di garis start, lintasan kampus,
              hingga garis finish.
            </p>
          </div>

          <form
            onSubmit={handleSearch}
            className="flex flex-col sm:flex-row gap-gutter-sm w-full lg:w-auto"
          >
            <div className="relative flex-1 sm:w-64">
              <Search
                className="w-5 h-5 absolute left-3 top-2.5 text-light-outline pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={bibInput}
                onChange={(e) => setBibInput(e.target.value)}
                placeholder="Contoh: 5K-0142"
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-3.5 py-2.5 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </div>
            <button
              type="submit"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-100 sm:whitespace-nowrap"
            >
              <span>Cari Foto</span>
            </button>
          </form>
        </div>

        {/* Quick BIB chips + Upload button */}
        <div className="pt-gutter-sm border-t border-light-outline-variant/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-label text-label-sm text-light-on-surface-variant mr-1">
              Contoh BIB:
            </span>
            {SAMPLE_BIBS.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => triggerBibSearch(sample)}
                className={`px-2.5 py-1 rounded font-mono text-label-sm transition-colors ${
                  activeBib === sample
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-primary hover:bg-light-surface-container'
                }`}
              >
                {sample}
              </button>
            ))}
          </div>

          {dbStatus === 'connected' && (
            <div>
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => setAddFormOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-low text-light-primary font-label text-label-sm hover:bg-light-surface-container"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Tambah Foto BIB ke Database</span>
                </button>
              ) : (
                <Link
                  href="/masuk-daftar"
                  className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-primary hover:underline"
                >
                  <ImagePlus className="w-4 h-4" aria-hidden="true" />
                  <span>Masuk akun untuk menandai foto BIB</span>
                </Link>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Supabase Setup Guide Banner (only if bib_photos table has not been created yet) */}
      {dbStatus === 'table_missing' && (
        <section className="rounded-xl border border-light-secondary/40 bg-warning-container/60 p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-2 text-on-warning-container">
              <Database className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-title text-title-md">
                  Tabel <code className="font-mono">bib_photos</code> belum tersedia di Supabase
                </p>
                <p className="font-body text-body-md">
                  Saat ini menampilkan pratinjau lokal. Jalankan SQL schema di Supabase SQL Editor
                  agar galeri membaca &amp; menyimpan foto BIB langsung dari database.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopySql}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm whitespace-nowrap"
              >
                {copiedSql ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedSql ? 'Disalin' : 'Salin SQL'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowSqlHelp((prev) => !prev)}
                className="px-3 py-1.5 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-sm whitespace-nowrap"
              >
                {showSqlHelp ? 'Tutup SQL' : 'Lihat SQL'}
              </button>
            </div>
          </div>
          {showSqlHelp && (
            <pre className="p-3 rounded-lg bg-light-inverse-surface text-light-inverse-on-surface font-mono text-label-sm overflow-x-auto">
              {SQL_SETUP_SNIPPET}
            </pre>
          )}
        </section>
      )}

      {/* Error banner if non-missing-table error */}
      {dbStatus === 'error' && dbErrorMessage && (
        <section className="rounded-xl border border-light-error/30 bg-light-error-container text-light-on-error-container p-gutter-md font-body text-body-md">
          {dbErrorMessage}
        </section>
      )}

      {/* Add Photo Form (Authenticated users when connected to bib_photos table) */}
      {addFormOpen && dbStatus === 'connected' && isAuthenticated && (
        <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-title text-title-lg text-light-on-surface">
              Tambah &amp; Tag Foto BIB ke Supabase
            </h2>
            <button
              type="button"
              onClick={() => setAddFormOpen(false)}
              aria-label="Tutup formulir tambah foto"
              className="p-1.5 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleAddPhoto} className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-light-on-surface">Judul Momen</span>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Contoh: Finish Line • KM 5"
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-body text-body-md text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-light-on-surface">Titik Rute</span>
              <select
                value={newStage}
                onChange={(e) => setNewStage(e.target.value as 'start' | 'rute' | 'finish')}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-body text-body-md text-light-on-surface"
              >
                <option value="start">Start Line</option>
                <option value="rute">Lintasan Kampus</option>
                <option value="finish">Finish Line</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-light-on-surface">
                Nomor BIB Terdeteksi (pisahkan koma)
              </span>
              <input
                type="text"
                required
                value={newBibsInput}
                onChange={(e) => setNewBibsInput(e.target.value)}
                placeholder="5K-0142, 10K-0089"
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-mono text-mono-md text-light-on-surface uppercase"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-light-on-surface">
                Waktu Pengambilan
              </span>
              <input
                type="text"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-mono text-mono-md text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-light-on-surface">
                URL Foto (HTTPS atau aset lokal)
              </span>
              <input
                type="text"
                required
                value={newImageUrl}
                onChange={(e) => setNewImageUrl(e.target.value)}
                placeholder="https://... atau /assets/..."
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-mono text-mono-md text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-light-on-surface">
                Nama Pelari (Opsional)
              </span>
              <input
                type="text"
                value={newRunnerName}
                onChange={(e) => setNewRunnerName(e.target.value)}
                placeholder="Nama pelari utama"
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-body text-body-md text-light-on-surface"
              />
            </label>
            <div className="md:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={savingPhoto}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
              >
                {savingPhoto && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Simpan Foto ke Supabase</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Active BIB Summary + Stage Filter */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-sm lg:gap-gutter-md">
          <span className="px-3 py-1 rounded-full bg-success-container text-on-success-container font-mono text-mono-md tabular-nums">
            BIB {activeBib}
          </span>
          <span className="font-body text-body-md text-light-on-surface-variant">
            Menampilkan <strong className="text-light-on-surface">{filteredPhotos.length} foto</strong>{' '}
            terdeteksi untuk {runnerName}
          </span>
          {dbStatus === 'connected' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-light-surface-container-low text-light-primary font-label text-label-sm">
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Supabase Live</span>
            </span>
          )}
        </div>

        <div
          className="flex flex-wrap items-center gap-gutter-xs"
          role="tablist"
          aria-label="Filter lokasi foto"
        >
          {(
            [
              { id: 'all', label: `Semua (${stageCounts.all})` },
              { id: 'start', label: 'Start Line' },
              { id: 'rute', label: 'Lintasan Kampus' },
              { id: 'finish', label: 'Finish Line' },
            ] as const
          ).map((tab) => {
            const active = stageFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStageFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-full font-label text-label-sm transition-colors duration-100 whitespace-nowrap ${
                  active
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Photo Grid */}
      {dbStatus === 'loading' ? (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-lg">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 overflow-hidden animate-pulse"
            >
              <div className="w-full h-56 bg-light-surface-container" />
              <div className="p-gutter-md flex items-center justify-between">
                <div className="h-4 w-36 bg-light-surface-container rounded" />
                <div className="h-8 w-20 bg-light-surface-container rounded" />
              </div>
            </div>
          ))}
        </section>
      ) : filteredPhotos.length === 0 ? (
        <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <p className="font-title text-title-lg text-light-on-surface">
            Belum ada foto untuk BIB {activeBib}
            {stageFilter !== 'all' ? ` pada kategori ${stageFilter}` : ''}
          </p>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
            Coba periksa penulisan nomor BIB Anda (contoh: 5K-0142 atau 10K-0089), atau pilih filter
            lokasi &ldquo;Semua&rdquo;.
          </p>
        </section>
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-lg">
          {filteredPhotos.map((item) => (
            <article
              key={item.id}
              className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 overflow-hidden flex flex-col"
            >
              <button
                type="button"
                onClick={() => setPreviewPhoto(item)}
                className="relative w-full h-56 overflow-hidden group text-left"
                aria-label={`Perbesar foto ${item.title}`}
              >
                <SafeImage
                  src={item.imageUrl}
                  alt={`${item.alt} (BIB ${activeBib})`}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className={`object-cover ${item.objectPosition} group-hover:scale-[1.03] transition-transform duration-200`}
                />
                <span className="absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded bg-light-inverse-surface/85 text-light-inverse-on-surface font-mono text-label-sm tabular-nums">
                  BIB {activeBib}
                </span>
              </button>
              <div className="p-gutter-sm sm:p-gutter-md flex items-center justify-between gap-gutter-sm">
                <div className="flex flex-col min-w-0">
                  <span className="font-title text-title-md text-light-on-surface truncate">
                    {item.title}
                  </span>
                  <span className="font-mono text-label-sm text-light-on-surface-variant tabular-nums">
                    {item.time}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadPhoto(item)}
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
          aria-label={previewPhoto.title}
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
                  {previewPhoto.title}
                </h2>
                <p className="font-mono text-label-sm text-light-on-surface-variant tabular-nums truncate">
                  BIB {activeBib} • {runnerName} • {previewPhoto.time}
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
            <div className="relative w-full h-60 sm:h-96 bg-light-surface-container-low">
              <SafeImage
                src={previewPhoto.imageUrl}
                alt={previewPhoto.alt}
                fill
                sizes="(max-width: 640px) 100vw, 700px"
                className={`object-cover ${previewPhoto.objectPosition}`}
              />
            </div>
            <div className="px-gutter-md sm:px-gutter-lg py-gutter-sm sm:py-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-light-surface-container-low/50">
              <span className="font-body text-body-md text-light-on-surface-variant">
                Resolusi HD bebas watermark
              </span>
              <button
                type="button"
                onClick={() => handleDownloadPhoto(previewPhoto)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Unduh Foto HD</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function GaleriFotoPage() {
  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <TopNavbar variant="subpage" />
      <Suspense fallback={<div className="flex-1 p-8 text-center">Memuat galeri foto...</div>}>
        <GalleryContent />
      </Suspense>
      <SiteFooter variant="galeri" />
    </div>
  );
}

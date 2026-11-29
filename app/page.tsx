'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Zap,
  Footprints,
  Users,
  Timer,
  QrCode,
  Camera,
  CheckCircle2,
  ArrowRight,
  MapPin,
  Award,
  Images,
  ChevronDown,
} from 'lucide-react';
import { TopNavbar, SiteFooter } from '@/components/SiteShell';
import { SafeImage } from '@/components/SafeImage';
import { FAQ_ITEMS, STITCH_IMAGES } from '@/lib/saidrun-constants';
import { useSaidRun } from '@/lib/saidrun-store';

export default function HomePage() {
  const { stats, isAuthenticated, userRole, hasRegisteredRace } = useSaidRun();
  const isAdmin = isAuthenticated && userRole === 'admin';
  const isPeserta = isAuthenticated && userRole === 'peserta';
  // Ticking countdown matching the race-day anchor (42d 14h 36m 19s baseline if date already passed)
  const [secondsLeft, setSecondsLeft] = useState(42 * 86400 + 14 * 3600 + 36 * 60 + 19);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  useEffect(() => {
    const target = new Date('2026-09-20T05:00:00+07:00').getTime();
    const interval = setInterval(() => {
      const diff = Math.floor((target - Date.now()) / 1000);
      if (diff > 0) {
        setSecondsLeft(diff);
      } else {
        setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
      }
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const days = Math.floor(secondsLeft / 86400);
  const hours = Math.floor((secondsLeft % 86400) / 3600);
  const minutes = Math.floor((secondsLeft % 3600) / 60);
  const seconds = secondsLeft % 60;

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <TopNavbar variant="home" />

      <main className="flex-1">
        {/* Full-Bleed Cinematic Marathon Hero */}
        <section
          id="beranda"
          className="relative bg-light-inverse-surface text-light-inverse-on-surface overflow-hidden"
        >
          <SafeImage
            src={STITCH_IMAGES.heroRunners}
            alt="Pelari SAID RUN 2026 di jalur kampus UIN Raden Mas Said Surakarta"
            fill
            sizes="100vw"
            className="object-cover object-top opacity-35"
            priority
          />
          <div
            className="absolute inset-0 bg-gradient-to-b from-light-inverse-surface/65 via-light-inverse-surface/55 to-light-inverse-surface/85"
            aria-hidden="true"
          />
          <div className="relative z-10 max-w-7xl mx-auto px-gutter-md lg:px-gutter-lg py-section lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
            <div className="lg:col-span-7 flex flex-col gap-gutter-md lg:gap-gutter-lg min-w-0">
              <div className="inline-flex items-center gap-1.5 sm:gap-gutter-sm self-start px-3 py-1.5 rounded-full bg-light-secondary text-light-on-secondary max-w-full">
                <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                <span className="font-label text-label-sm sm:hidden">
                  20 SEP 2026 • KARTASURA
                </span>
                <span className="hidden sm:inline font-label text-label-sm">
                  20 SEPTEMBER 2026 • KAMPUS KARTASURA, SURAKARTA
                </span>
              </div>

              <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-light-inverse-on-surface text-balance">
                SAID RUN 2026: Langkah Sehat, Energi Prestasi
              </h1>

              <p className="font-body text-body-md lg:text-body-lg text-light-inverse-on-surface/95 max-w-prose text-pretty">
                Ajang lari tahunan resmi Pusat Pengembangan Bisnis UIN Raden Mas Said Surakarta.
                Pendaftaran ringkas 4 tahap, verifikasi QRIS otomatis, e-ticket QR, hingga hasil
                timing chip terpusat dalam satu website.
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-gutter-sm sm:gap-gutter-md pt-gutter-xs">
                {isAdmin ? (
                  <Link
                    href="/dashboard-admin"
                    className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 rounded bg-light-secondary text-light-on-secondary font-label text-label-lg hover:bg-light-secondary-container transition-colors duration-100 text-center sm:whitespace-nowrap shrink-0"
                  >
                    <span>Buka Dashboard Admin</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </Link>
                ) : isPeserta && hasRegisteredRace ? (
                  <Link
                    href="/dashboard-peserta"
                    className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 rounded bg-light-secondary text-light-on-secondary font-label text-label-lg hover:bg-light-secondary-container transition-colors duration-100 text-center sm:whitespace-nowrap shrink-0"
                  >
                    <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Buka Dashboard Peserta</span>
                  </Link>
                ) : (
                  <Link
                    href={isPeserta ? '/pendaftaran' : '/masuk-daftar?mode=register'}
                    className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 rounded bg-light-secondary text-light-on-secondary font-label text-label-lg hover:bg-light-secondary-container transition-colors duration-100 text-center sm:whitespace-nowrap shrink-0"
                  >
                    <Footprints className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{isPeserta ? 'Daftar Lomba Sekarang' : 'Daftar Akun Sekarang'}</span>
                  </Link>
                )}
                <a
                  href="#kategori-lomba"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded border border-light-inverse-on-surface/40 text-light-inverse-on-surface font-label text-label-lg hover:bg-light-surface-container-lowest/10 transition-colors duration-100 text-center sm:whitespace-nowrap shrink-0"
                >
                  <span>Lihat Kategori &amp; Tarif</span>
                </a>
              </div>
            </div>

            {/* Marathon Countdown & Quick Info Card */}
            <div className="lg:col-span-5 min-w-0">
              <div className="bg-light-surface-container-lowest text-light-on-surface rounded-xl p-gutter-md sm:p-gutter-lg border border-light-outline-variant/60 flex flex-col gap-gutter-md sm:gap-gutter-lg">
                <div className="flex items-center justify-between gap-2 border-b border-light-outline-variant/40 pb-gutter-sm">
                  <span className="font-label text-label-sm text-light-primary">
                    MENUJU HARI LOMBA
                  </span>
                  <span className="font-mono text-label-sm text-light-on-surface-variant tabular-nums shrink-0">
                    05.00 WIB
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1.5 sm:gap-gutter-sm text-center">
                  <div className="p-2 sm:p-gutter-sm rounded bg-light-surface-container-low min-w-0">
                    <p className="font-mono text-title-md sm:text-mono-lg text-light-primary tabular-nums">
                      {String(days).padStart(2, '0')}
                    </p>
                    <p className="font-label text-[11px] sm:text-label-sm text-light-on-surface-variant">
                      Hari
                    </p>
                  </div>
                  <div className="p-2 sm:p-gutter-sm rounded bg-light-surface-container-low min-w-0">
                    <p className="font-mono text-title-md sm:text-mono-lg text-light-primary tabular-nums">
                      {String(hours).padStart(2, '0')}
                    </p>
                    <p className="font-label text-[11px] sm:text-label-sm text-light-on-surface-variant">
                      Jam
                    </p>
                  </div>
                  <div className="p-2 sm:p-gutter-sm rounded bg-light-surface-container-low min-w-0">
                    <p className="font-mono text-title-md sm:text-mono-lg text-light-primary tabular-nums">
                      {String(minutes).padStart(2, '0')}
                    </p>
                    <p className="font-label text-[11px] sm:text-label-sm text-light-on-surface-variant">
                      Menit
                    </p>
                  </div>
                  <div className="p-2 sm:p-gutter-sm rounded bg-light-surface-container-low min-w-0">
                    <p className="font-mono text-title-md sm:text-mono-lg text-light-secondary tabular-nums">
                      {String(seconds).padStart(2, '0')}
                    </p>
                    <p className="font-label text-[11px] sm:text-label-sm text-light-on-surface-variant">
                      Detik
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-gutter-xs pt-gutter-xs border-t border-light-outline-variant/40">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 font-body text-body-md">
                    <span className="text-light-on-surface-variant">Tutup Pendaftaran</span>
                    <span className="font-title text-title-md text-light-on-surface tabular-nums">
                      10 September 2026
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 font-body text-body-md">
                    <span className="text-light-on-surface-variant">Sisa Kuota Total</span>
                    <span className="font-mono text-mono-md text-light-primary tabular-nums">
                      {stats.quotaRemaining} dari {stats.quotaTotal.toLocaleString('id-ID')} Slot
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Highlight Metrics Strip */}
        <section
          id="tentang-event"
          className="bg-light-surface-container-lowest border-b border-light-outline-variant/50"
        >
          <div className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-lg py-gutter-lg sm:py-gutter-xl grid grid-cols-2 lg:grid-cols-4 gap-x-gutter-sm gap-y-gutter-md sm:gap-gutter-lg">
            <div className="flex items-center gap-gutter-sm lg:gap-gutter-md min-w-0">
              <span className="w-9 h-9 sm:w-10 sm:h-10 lg:w-11 lg:h-11 rounded-lg bg-light-surface-container-low text-light-primary flex items-center justify-center shrink-0">
                <Users className="w-4 h-4 sm:w-5 sm:h-5 lg:w-6 lg:h-6" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-label-lg sm:text-title-md lg:text-mono-lg text-light-on-surface tabular-nums leading-tight">
                  1.500
                </p>
                <p className="font-body text-label-sm sm:text-body-md text-light-on-surface-variant leading-tight">
                  Kuota Pelari
                </p>
              </div>
            </div>
            <div className="flex items-center gap-gutter-sm lg:gap-gutter-md min-w-0">
              <span className="w-9 h-9 sm:w-10 sm:h-10 lg:w-11 lg:h-11 rounded-lg bg-light-surface-container-low text-light-primary flex items-center justify-center shrink-0">
                <Timer className="w-4 h-4 sm:w-5 sm:h-5 lg:w-6 lg:h-6" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-label-lg sm:text-title-md lg:text-mono-lg text-light-on-surface leading-tight">
                  Timing Chip
                </p>
                <p className="font-body text-label-sm sm:text-body-md text-light-on-surface-variant leading-tight">
                  Start &amp; Finish Akurat
                </p>
              </div>
            </div>
            <div className="flex items-center gap-gutter-sm lg:gap-gutter-md min-w-0">
              <span className="w-9 h-9 sm:w-10 sm:h-10 lg:w-11 lg:h-11 rounded-lg bg-light-surface-container-low text-light-primary flex items-center justify-center shrink-0">
                <QrCode className="w-4 h-4 sm:w-5 sm:h-5 lg:w-6 lg:h-6" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-label-lg sm:text-title-md lg:text-mono-lg text-light-on-surface leading-tight">
                  QRIS + E-Ticket
                </p>
                <p className="font-body text-label-sm sm:text-body-md text-light-on-surface-variant leading-tight">
                  Verifikasi Otomatis
                </p>
              </div>
            </div>
            <div className="flex items-center gap-gutter-sm lg:gap-gutter-md min-w-0">
              <span className="w-9 h-9 sm:w-10 sm:h-10 lg:w-11 lg:h-11 rounded-lg bg-light-surface-container-low text-light-primary flex items-center justify-center shrink-0">
                <Camera className="w-4 h-4 sm:w-5 sm:h-5 lg:w-6 lg:h-6" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-label-lg sm:text-title-md lg:text-mono-lg text-light-on-surface leading-tight">
                  Photo Tagging
                </p>
                <p className="font-body text-label-sm sm:text-body-md text-light-on-surface-variant leading-tight">
                  Foto &amp; E-Certificate
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Kategori Lomba & Tarif Resmi */}
        <section id="kategori-lomba" className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-lg py-section">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-gutter-xl">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-primary">
                PILIH JARAK TEMPUHMU
              </span>
              <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                Kategori Lomba &amp; Tarif Resmi
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg sm:rounded-full bg-success-container text-on-success-container font-label text-label-sm self-start text-pretty">
              Harga promo otomatis kembali normal jika kuota Early Bird habis
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md lg:gap-gutter-xl items-stretch">
            {/* 5K Card */}
            <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg lg:p-gutter-xl flex flex-col justify-between gap-gutter-md sm:gap-gutter-lg lg:gap-gutter-xl h-full">
              <div className="flex flex-col gap-gutter-md lg:gap-gutter-lg">
                <h3 className="font-display text-headline-md lg:text-headline-lg text-light-on-surface">
                  5K Fun Run
                </h3>

                <div className="p-gutter-md lg:p-gutter-lg rounded-lg bg-light-surface-container-low flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Harga Tiket
                  </span>
                  <p className="font-mono text-headline-lg-mobile lg:text-headline-lg text-light-primary tabular-nums">
                    Rp 150.000
                  </p>
                  <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                    Civitas UIN Rp 110.000 • Alumni Rp 125.000 • Umum Rp 150.000
                  </p>
                </div>
              </div>

              {!isAdmin && (
                <footer className="flex items-center justify-end">
                  <Link
                    href={
                      isPeserta
                        ? hasRegisteredRace
                          ? '/dashboard-peserta'
                          : '/pendaftaran?kategori=5k'
                        : '/masuk-daftar?mode=register'
                    }
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-100 whitespace-nowrap"
                  >
                    <span>
                      {isPeserta && hasRegisteredRace ? 'Dashboard Peserta' : 'Daftar 5K'}
                    </span>
                  </Link>
                </footer>
              )}
            </article>

            {/* 10K Card */}
            <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg lg:p-gutter-xl flex flex-col justify-between gap-gutter-md sm:gap-gutter-lg lg:gap-gutter-xl h-full">
              <div className="flex flex-col gap-gutter-md lg:gap-gutter-lg">
                <h3 className="font-display text-headline-md lg:text-headline-lg text-light-on-surface">
                  10K Competitive
                </h3>

                <div className="p-gutter-md lg:p-gutter-lg rounded-lg bg-light-surface-container-low flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Harga Tiket
                  </span>
                  <p className="font-mono text-headline-lg-mobile lg:text-headline-lg text-light-primary tabular-nums">
                    Rp 220.000
                  </p>
                  <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                    Civitas UIN Rp 175.000 • Alumni Rp 195.000 • Umum Rp 220.000
                  </p>
                </div>
              </div>

              {!isAdmin && (
                <footer className="flex items-center justify-end">
                  <Link
                    href={
                      isPeserta
                        ? hasRegisteredRace
                          ? '/dashboard-peserta'
                          : '/pendaftaran?kategori=10k'
                        : '/masuk-daftar?mode=register'
                    }
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-100 whitespace-nowrap"
                  >
                    <span>
                      {isPeserta && hasRegisteredRace ? 'Dashboard Peserta' : 'Daftar 10K'}
                    </span>
                  </Link>
                </footer>
              )}
            </article>
          </div>
        </section>

        {/* Detail Paket */}
        <section id="detail-paket" className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-lg pb-section">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-sm mb-gutter-lg">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-primary">
                SPESIFIKASI &amp; FASILITAS
              </span>
              <h2 className="font-headline text-headline-md text-light-on-surface">Detail Paket</h2>
            </div>
            <Link
              href="/rute-lomba"
              className="inline-flex items-center gap-1.5 font-label text-label-lg text-light-primary hover:underline whitespace-nowrap"
            >
              <span>Lihat Peta &amp; Detail Rute</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md lg:gap-gutter-xl items-stretch">
            <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant/40 pb-gutter-sm">
                <h3 className="font-title text-title-lg text-light-on-surface">Paket 5K Fun Run</h3>
                <span className="font-mono text-label-sm sm:text-mono-md text-light-on-surface-variant tabular-nums">
                  Sisa {stats.quota5kRemaining} / 1.000 Kuota
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm sm:gap-gutter-md">
                <div>
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    Flag-off &amp; Cut-off
                  </p>
                  <p className="font-title text-title-md text-light-on-surface tabular-nums">
                    06.15 WIB • 90 Menit
                  </p>
                </div>
                <div>
                  <p className="font-label text-label-sm text-light-on-surface-variant">Batas Usia</p>
                  <p className="font-title text-title-md text-light-on-surface">Minimal 13 Tahun</p>
                </div>
              </div>
              <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-light-on-surface-variant pt-gutter-xs border-t border-light-outline-variant/40">
                <li className="flex items-center gap-gutter-sm">
                  <CheckCircle2 className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
                  <span>Jersey resmi SAID RUN 2026 &amp; BIB dengan timing chip</span>
                </li>
                <li className="flex items-center gap-gutter-sm">
                  <CheckCircle2 className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
                  <span>Medali finisher, water station, photo tagging &amp; E-Certificate</span>
                </li>
              </ul>
            </article>

            <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant/40 pb-gutter-sm">
                <h3 className="font-title text-title-lg text-light-on-surface">
                  Paket 10K Competitive
                </h3>
                <span className="font-mono text-label-sm sm:text-mono-md text-light-secondary tabular-nums">
                  Sisa {stats.quota10kRemaining} / 500 Kuota
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm sm:gap-gutter-md">
                <div>
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    Flag-off &amp; Cut-off
                  </p>
                  <p className="font-title text-title-md text-light-on-surface tabular-nums">
                    06.00 WIB • 150 Menit
                  </p>
                </div>
                <div>
                  <p className="font-label text-label-sm text-light-on-surface-variant">Batas Usia</p>
                  <p className="font-title text-title-md text-light-on-surface">Minimal 17 Tahun</p>
                </div>
              </div>
              <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-light-on-surface-variant pt-gutter-xs border-t border-light-outline-variant/40">
                <li className="flex items-center gap-gutter-sm">
                  <CheckCircle2 className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
                  <span>Seluruh fasilitas 5K + pencatatan waktu &amp; peringkat resmi</span>
                </li>
                <li className="flex items-center gap-gutter-sm">
                  <CheckCircle2 className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
                  <span>Opsi tambahan asuransi perlindungan diri saat lomba</span>
                </li>
              </ul>
            </article>
          </div>
        </section>

        {/* Pengambilan Race Pack Showcase */}
        <section
          id="race-pack"
          className="bg-light-surface-container-low border-y border-light-outline-variant/50"
        >
          <div className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-lg py-section grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
            <div className="lg:col-span-5">
              <div className="relative w-full h-56 lg:h-[340px] rounded-xl overflow-hidden border border-light-outline-variant/60">
                <SafeImage
                  src={STITCH_IMAGES.racePackKit}
                  alt="Race Pack SAID RUN berisi jersey resmi, BIB timing chip, dan medali finisher"
                  fill
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col gap-gutter-md">
              <span className="font-label text-label-sm text-light-primary">PERLENGKAPAN LOMBA</span>
              <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                Pengambilan Race Pack Resmi
              </h2>
              <p className="font-body text-body-md lg:text-body-lg text-light-on-surface-variant max-w-prose">
                Pengingat otomatis dikirim ke email peserta pada H-14, H-7, dan H-1. Check-in di
                lokasi dilakukan dengan memindai QR E-Ticket untuk mencegah klaim ganda.
              </p>
              <div className="flex flex-wrap gap-gutter-md lg:gap-gutter-lg pt-gutter-xs">
                <div className="flex items-center gap-gutter-sm font-label text-label-lg text-light-on-surface">
                  <QrCode className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
                  <span>Wajib E-Ticket QR &amp; KTP/KTM</span>
                </div>
                <div className="flex items-center gap-gutter-sm font-label text-label-lg text-light-on-surface">
                  <MapPin className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
                  <span>Graha UIN Raden Mas Said</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Jadwal Penting (Linimasa Acara) */}
        <section id="jadwal-penting" className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-lg pt-section">
          <div className="flex flex-col gap-gutter-xs mb-gutter-xl">
            <span className="font-label text-label-sm text-light-primary">LINIMASA ACARA</span>
            <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
              Jadwal Penting SAID RUN 2026
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md lg:gap-gutter-lg">
            <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-sm">
              <span className="font-mono text-mono-md lg:text-mono-lg text-light-secondary tabular-nums">
                10 SEP 2026
              </span>
              <h3 className="font-title text-title-md lg:text-title-lg text-light-on-surface">
                Tutup Pendaftaran
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Atau ditutup lebih cepat jika seluruh kuota 1.500 pelari terpenuhi.
              </p>
            </article>
            <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-sm">
              <span className="font-mono text-mono-md lg:text-mono-lg text-light-primary tabular-nums">
                19 SEP 2026
              </span>
              <h3 className="font-title text-title-md lg:text-title-lg text-light-on-surface">
                Race Pack Collection
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant">
                09.00–17.00 WIB di Graha UIN RMS. Wajib bawa E-Ticket QR &amp; KTP/KTM.
              </p>
            </article>
            <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-sm">
              <span className="font-mono text-mono-md lg:text-mono-lg text-light-primary tabular-nums">
                20 SEP 2026
              </span>
              <h3 className="font-title text-title-md lg:text-title-lg text-light-on-surface">
                Hari Lomba (Race Day)
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Open gate 05.00 WIB di Kampus Kartasura. Timing chip aktif di start &amp; finish.
              </p>
            </article>
          </div>
        </section>

        {/* Hasil Lomba & Layanan Pascaacara */}
        <section id="hasil-foto" className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-lg py-section">
          <div className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 p-gutter-md sm:p-gutter-lg lg:p-gutter-xl flex flex-col justify-center gap-gutter-md order-2 lg:order-1">
              <span className="inline-flex items-center gap-1.5 self-start px-3 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                Layanan Pascaacara Terpusat
              </span>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Hasil Waktu, Podium, Photo Tagging &amp; E-Certificate
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-prose">
                Setelah hasil timing chip dinyatakan final, peserta dapat memeriksa catatan waktu,
                peringkat, galeri foto berdasarkan nomor BIB, dan mengunduh E-Certificate langsung
                dari dashboard akun.
              </p>
              <div className="pt-gutter-xs flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-gutter-sm">
                {isAdmin ? (
                  <Link
                    href="/dashboard-admin"
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-100 text-center sm:whitespace-nowrap"
                  >
                    <span>Buka Dashboard Admin</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </Link>
                ) : (
                  <Link
                    href={isPeserta ? '/dashboard-peserta' : '/masuk-daftar'}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-100 text-center sm:whitespace-nowrap"
                  >
                    <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Buka Dashboard Peserta</span>
                  </Link>
                )}
                <Link
                  href="/galeri-foto"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container-low transition-colors duration-100 text-center sm:whitespace-nowrap"
                >
                  <Images className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Galeri Foto BIB</span>
                </Link>
              </div>
            </div>
            <div className="lg:col-span-5 relative min-h-[200px] lg:min-h-[300px] order-1 lg:order-2">
              <SafeImage
                src={STITCH_IMAGES.finishLineCelebration}
                alt="Pelari melintasi garis finish SAID RUN 2026"
                fill
                sizes="(max-width: 1024px) 100vw, 40vw"
                className="object-cover"
              />
            </div>
          </div>
        </section>

        {/* FAQ Accordion */}
        <section id="faq" className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-lg pb-section">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
            <div className="lg:col-span-4 flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-primary">INFORMASI PENTING</span>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Pertanyaan yang Sering Diajukan
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Temukan jawaban seputar pendaftaran, pembayaran QRIS, pengambilan race pack, hingga
                hasil lomba.
              </p>
            </div>

            <div className="lg:col-span-8 flex flex-col gap-gutter-sm">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={item.q}
                    className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full text-left px-gutter-md lg:px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md hover:bg-light-surface-container-low/40 transition-colors"
                    >
                      <span className="font-title text-title-md text-light-on-surface">{item.q}</span>
                      <ChevronDown
                        className={`w-5 h-5 text-light-on-surface-variant shrink-0 transition-transform duration-150 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <div className="px-gutter-md lg:px-gutter-lg pb-gutter-md pt-gutter-xs border-t border-light-outline-variant/40">
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          {item.a}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter variant="home" />
    </div>
  );
}

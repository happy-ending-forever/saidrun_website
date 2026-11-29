'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Droplets, HeartPulse, Timer, MapPin } from 'lucide-react';
import { TopNavbar, SiteFooter } from '@/components/SiteShell';
import { RaceCategory } from '@/lib/saidrun-constants';
import { useSaidRun } from '@/lib/saidrun-store';

const CHECKPOINTS = [
  {
    id: 'start',
    title: 'START / FINISH — Graha UIN RMS',
    detail: 'Area berkumpul utama, gate open 05.00 WIB, drop bag, panggung utama, dan pos medis.',
  },
  {
    id: 'ws1',
    title: 'Water Station 1 — KM 2,5',
    detail: 'Tersedia air mineral dingin, minuman isotonik, spons basah, dan relawan pemandu jalur.',
  },
  {
    id: 'medis',
    title: 'Pos Medis & Water Station 2 — KM 3,5 / KM 7,5',
    detail: 'Tim medis siaga dengan ambulans, oksigen portabel, dan suplai hidrasi tambahan.',
  },
  {
    id: 'timing',
    title: 'Timing Chip Mat — KM 4,0',
    detail: 'Matras sensor RFID mencatat waktu split peserta secara akurat menuju garis finish.',
  },
];

export default function RouteDetailPage() {
  const { isAuthenticated, userRole, hasRegisteredRace } = useSaidRun();
  const [selectedRoute, setSelectedRoute] = useState<RaceCategory>('5k');
  const [activeCheckpoint, setActiveCheckpoint] = useState<string>('start');

  const isAdmin = isAuthenticated && userRole === 'admin';
  const isPeserta = isAuthenticated && userRole === 'peserta';
  const is10k = selectedRoute === '10k';
  const currentCp = CHECKPOINTS.find((cp) => cp.id === activeCheckpoint) || CHECKPOINTS[0];

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <TopNavbar variant="subpage" />

      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md lg:px-gutter-lg py-section flex flex-col gap-gutter-xl">
        {/* Page Header + Category Toggle */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-primary">
              PETA &amp; POS LINTASAN RESMI
            </span>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
              Detail Rute Lomba Kampus Kartasura
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-2xl">
              Start &amp; Finish terpusat di Graha UIN Raden Mas Said Surakarta dengan pengamanan
              marshal, timing mat, dan pos hidrasi berkala.
            </p>
          </div>

          <div
            className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto gap-1 p-1 rounded-lg bg-light-surface-container-low border border-light-outline-variant/60 self-start"
            role="tablist"
            aria-label="Pilih kategori rute"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!is10k}
              onClick={() => setSelectedRoute('5k')}
              className={`px-3 sm:px-5 py-2 rounded font-label text-label-sm sm:text-label-lg transition-colors duration-100 text-center sm:whitespace-nowrap ${
                !is10k
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              5K Fun Run
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={is10k}
              onClick={() => setSelectedRoute('10k')}
              className={`px-3 sm:px-5 py-2 rounded font-label text-label-sm sm:text-label-lg transition-colors duration-100 text-center sm:whitespace-nowrap ${
                is10k
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              10K Competitive
            </button>
          </div>
        </section>

        {/* Map + Specs Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-start">
          {/* Interactive SVG Route Map */}
          <div className="lg:col-span-7 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant/40 pb-gutter-sm">
              <span className="font-title text-title-md text-light-on-surface">
                {is10k
                  ? 'Peta Lintasan 10K Competitive (Kampus & Ekstensi Kartasura)'
                  : 'Peta Lintasan 5K Fun Run (1 Putaran Kampus)'}
              </span>
              <span className="px-3 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm whitespace-nowrap">
                Steril Kendaraan
              </span>
            </div>

            <div className="w-full rounded-lg bg-light-surface-container-low border border-light-outline-variant/50 p-2 sm:p-gutter-md">
              <svg
                viewBox="0 0 640 360"
                className="w-full h-auto"
                role="img"
                aria-label="Peta rute lari SAID RUN 2026 Kampus Kartasura"
              >
                {/* Campus Grid Roads */}
                <rect
                  x="20"
                  y="20"
                  width="600"
                  height="320"
                  rx="12"
                  fill="#F0F3FF"
                  stroke="#BEC9C1"
                  strokeWidth="1"
                />
                <line x1="20" y1="180" x2="620" y2="180" stroke="#DEE8FF" strokeWidth="6" />
                <line x1="320" y1="20" x2="320" y2="340" stroke="#DEE8FF" strokeWidth="6" />

                {/* 5K Loop Path */}
                <path
                  d="M 110 270 L 110 110 Q 110 70 150 70 L 470 70 Q 510 70 510 110 L 510 240 Q 510 270 470 270 Z"
                  fill="none"
                  stroke="#00543A"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* 10K Extended Loop */}
                {is10k && (
                  <path
                    d="M 470 70 L 570 70 Q 595 70 595 95 L 595 285 Q 595 310 570 310 L 150 310 Q 110 310 110 270"
                    fill="none"
                    stroke="#A73A00"
                    strokeWidth="5"
                    strokeDasharray="10 7"
                    strokeLinecap="round"
                  />
                )}

                {/* Start / Finish Marker */}
                <g
                  onClick={() => setActiveCheckpoint('start')}
                  className="cursor-pointer"
                >
                  <circle
                    cx="110"
                    cy="270"
                    r={activeCheckpoint === 'start' ? 15 : 12}
                    fill="#A73A00"
                  />
                  <text
                    x="110"
                    y="302"
                    textAnchor="start"
                    fill="#111C2D"
                    fontSize="12"
                    fontWeight="700"
                  >
                    START / FINISH (Graha UIN RMS)
                  </text>
                </g>

                {/* Water Station 1 */}
                <g
                  onClick={() => setActiveCheckpoint('ws1')}
                  className="cursor-pointer"
                >
                  <circle
                    cx="290"
                    cy="70"
                    r={activeCheckpoint === 'ws1' ? 12 : 9}
                    fill="#00543A"
                  />
                  <text
                    x="290"
                    y="52"
                    textAnchor="middle"
                    fill="#00543A"
                    fontSize="12"
                    fontWeight="600"
                  >
                    WS 1 • KM 2,5
                  </text>
                </g>

                {/* Water Station 2 / Medical */}
                <g
                  onClick={() => setActiveCheckpoint('medis')}
                  className="cursor-pointer"
                >
                  <circle
                    cx="510"
                    cy="175"
                    r={activeCheckpoint === 'medis' ? 12 : 9}
                    fill="#00543A"
                  />
                  <text
                    x="492"
                    y="179"
                    textAnchor="end"
                    fill="#00543A"
                    fontSize="12"
                    fontWeight="600"
                  >
                    Pos Medis &amp; WS 2
                  </text>
                </g>

                {/* Split Timing Mat */}
                <g
                  onClick={() => setActiveCheckpoint('timing')}
                  className="cursor-pointer"
                >
                  <rect
                    x="402"
                    y="262"
                    width="16"
                    height="16"
                    rx="3"
                    fill={activeCheckpoint === 'timing' ? '#A73A00' : '#263143'}
                  />
                  <text
                    x="410"
                    y="302"
                    textAnchor="middle"
                    fill="#3F4943"
                    fontSize="11"
                    fontWeight="600"
                  >
                    Timing Mat • KM 4,0
                  </text>
                </g>
              </svg>
            </div>

            <div className="flex flex-wrap items-center gap-x-gutter-md gap-y-gutter-xs sm:gap-gutter-lg font-label text-label-sm text-light-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-light-secondary shrink-0" />
                Start / Finish &amp; Ekstensi 10K
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-light-primary shrink-0" />
                Jalur Utama &amp; Water Station
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-light-inverse-surface shrink-0" />
                Timing Chip Mat
              </span>
            </div>

            {/* Interactive Checkpoint Detail */}
            <div className="p-gutter-sm sm:p-gutter-md rounded-lg bg-light-surface-container-low border border-light-outline-variant/60 flex items-start gap-gutter-sm">
              <MapPin className="w-5 h-5 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-title text-title-md text-light-on-surface">
                  {currentCp.title}
                </span>
                <span className="font-body text-body-md text-light-on-surface-variant">
                  {currentCp.detail}
                </span>
              </div>
            </div>
          </div>

          {/* Route Details & Checkpoints */}
          <div className="lg:col-span-5 flex flex-col gap-gutter-lg min-w-0">
            <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                {is10k ? 'Spesifikasi Rute 10K' : 'Spesifikasi Rute 5K'}
              </h2>
              <div className="grid grid-cols-2 gap-gutter-sm sm:gap-gutter-md">
                <div className="p-gutter-sm sm:p-gutter-md rounded-lg bg-light-surface-container-low min-w-0">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Jarak Resmi
                  </span>
                  <p className="font-mono text-title-md sm:text-mono-lg text-light-primary tabular-nums">
                    {is10k ? '10,0 KM' : '5,0 KM'}
                  </p>
                </div>
                <div className="p-gutter-sm sm:p-gutter-md rounded-lg bg-light-surface-container-low min-w-0">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Flag-off
                  </span>
                  <p className="font-mono text-title-md sm:text-mono-lg text-light-on-surface tabular-nums">
                    {is10k ? '06.00 WIB' : '06.15 WIB'}
                  </p>
                </div>
                <div className="p-gutter-sm sm:p-gutter-md rounded-lg bg-light-surface-container-low min-w-0">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Cut-off Time
                  </span>
                  <p className="font-mono text-title-md sm:text-mono-lg text-light-on-surface tabular-nums">
                    {is10k ? '150 Menit' : '90 Menit'}
                  </p>
                </div>
                <div className="p-gutter-sm sm:p-gutter-md rounded-lg bg-light-surface-container-low min-w-0">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Total Elevasi
                  </span>
                  <p className="font-mono text-title-md sm:text-mono-lg text-light-on-surface tabular-nums">
                    {is10k ? '+54 m' : '+28 m'}
                  </p>
                </div>
              </div>
            </article>

            <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
              <h3 className="font-title text-title-lg text-light-on-surface">
                Pos Hidrasi &amp; Keamanan
              </h3>
              <ul className="flex flex-col gap-gutter-sm font-body text-body-md text-light-on-surface-variant">
                <li className="flex items-start gap-gutter-sm">
                  <Droplets className="w-5 h-5 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {is10k
                      ? '4 Water Station (KM 2,5, KM 5,0, KM 7,5 & KM 9,0) dengan air mineral dan isotonik.'
                      : '2 Water Station (KM 2,5 & KM 4,0) dengan air mineral dan isotonik.'}
                  </span>
                </li>
                <li className="flex items-start gap-gutter-sm">
                  <HeartPulse className="w-5 h-5 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Pos medis, tim P3K bergerak, dan ambulans siaga di area kampus.</span>
                </li>
                <li className="flex items-start gap-gutter-sm">
                  <Timer className="w-5 h-5 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Timing mat aktif di Start, Split Point, dan Finish untuk akurasi chip.
                  </span>
                </li>
              </ul>
              {!isAdmin && (
                <Link
                  href={
                    isPeserta
                      ? hasRegisteredRace
                        ? '/dashboard-peserta'
                        : `/pendaftaran?kategori=${selectedRoute}`
                      : '/masuk-daftar?mode=register'
                  }
                  className="w-full mt-gutter-xs inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-100 text-center sm:whitespace-nowrap"
                >
                  <span>
                    {isPeserta && hasRegisteredRace
                      ? 'Dashboard Peserta'
                      : isPeserta
                      ? 'Daftar Kategori Ini'
                      : 'Daftar Akun untuk Ikut Lomba'}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </Link>
              )}
            </article>
          </div>
        </section>
      </main>

      <SiteFooter variant="rute" />
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, UserCheck, LogOut } from 'lucide-react';
import { SafeImage } from './SafeImage';
import { STITCH_IMAGES } from '@/lib/saidrun-constants';
import { useSaidRun } from '@/lib/saidrun-store';

interface TopNavbarProps {
  variant?: 'home' | 'subpage';
}

export function TopNavbar({ variant = 'subpage' }: TopNavbarProps) {
  const pathname = usePathname();
  const { isAuthenticated, dataLoading, userAccount, userRole, hasRegisteredRace, logoutAccount } =
    useSaidRun();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdmin = isAuthenticated && userRole === 'admin';
  const isPeserta = isAuthenticated && userRole === 'peserta';

  const navLinks =
    variant === 'home'
      ? [
          { href: '#tentang-event', label: 'Tentang Event' },
          { href: '#kategori-lomba', label: 'Kategori Lomba' },
          { href: '#race-pack', label: 'Race Pack' },
          { href: '#hasil-foto', label: 'Hasil Lomba' },
          { href: '#faq', label: 'FAQ' },
        ]
      : isAdmin
      ? [
          { href: '/', label: 'Beranda' },
          { href: '/rute-lomba', label: 'Rute Lomba' },
          { href: '/dashboard-admin', label: 'Dashboard Admin' },
        ]
      : [
          { href: '/', label: 'Beranda' },
          { href: '/rute-lomba', label: 'Rute Lomba' },
          { href: '/dashboard-peserta', label: 'Portal Peserta' },
        ];

  return (
    <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant/60">
      <div className="max-w-7xl mx-auto px-3 sm:px-gutter-md lg:px-gutter-lg h-14 lg:h-16 flex items-center justify-between gap-2 sm:gap-gutter-md lg:gap-gutter-lg">
        <Link href="/" className="flex items-center gap-2 sm:gap-gutter-sm min-w-0">
          <div className="relative w-8 h-8 sm:w-9 sm:h-9 lg:w-10 lg:h-10 rounded overflow-hidden bg-light-surface-container-lowest shrink-0">
            <SafeImage
              src={STITCH_IMAGES.logo}
              alt="Logo SAID RUN 2026"
              fill
              sizes="40px"
              className="object-contain"
              priority
            />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-headline text-[14px] sm:text-title-md text-light-on-surface leading-none truncate">
              SAID RUN 2026
            </span>
            <span className="hidden sm:block font-label text-label-sm text-light-on-surface-variant truncate">
              UIN Raden Mas Said Surakarta
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-gutter-xl" aria-label="Navigasi utama">
          {navLinks.map((item) => {
            const isActive = variant === 'subpage' && pathname === item.href;
            return item.href.startsWith('#') ? (
              <a
                key={item.href}
                href={item.href}
                className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors duration-100 whitespace-nowrap shrink-0"
              >
                {item.label}
              </a>
            ) : (
              <Link
                key={item.href}
                href={item.href}
                className={`font-label text-label-lg transition-colors duration-100 whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'text-light-primary underline underline-offset-4'
                    : 'text-light-on-surface-variant hover:text-light-primary'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-gutter-sm shrink-0">
          {isAuthenticated ? (
            <>
              <Link
                href={isAdmin ? '/dashboard-admin' : '/dashboard-peserta'}
                title={`Masuk sebagai ${userAccount.email}`}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 sm:px-4 sm:py-2.5 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-label-sm sm:text-label-lg hover:bg-light-surface-container-low transition-colors duration-100 whitespace-nowrap shrink-0 max-w-[96px] sm:max-w-[170px]"
              >
                <UserCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {isAdmin ? 'Admin' : userAccount.fullName.split(' ')[0] || 'Akun'}
                </span>
              </Link>

              {isAdmin ? (
                <Link
                  href="/dashboard-admin"
                  className="inline-flex items-center justify-center px-2.5 py-1.5 sm:px-5 sm:py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm sm:text-label-lg hover:bg-light-primary-container transition-colors duration-100 whitespace-nowrap shrink-0"
                >
                  Dashboard Admin
                </Link>
              ) : dataLoading ? (
                <Link
                  href="/dashboard-peserta"
                  className="inline-flex items-center justify-center px-2.5 py-1.5 sm:px-5 sm:py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm sm:text-label-lg hover:bg-light-primary-container transition-colors duration-100 whitespace-nowrap shrink-0"
                >
                  Portal Peserta
                </Link>
              ) : hasRegisteredRace ? (
                <Link
                  href="/dashboard-peserta"
                  className="inline-flex items-center justify-center px-2.5 py-1.5 sm:px-5 sm:py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm sm:text-label-lg hover:bg-light-primary-container transition-colors duration-100 whitespace-nowrap shrink-0"
                >
                  Dashboard Peserta
                </Link>
              ) : (
                <Link
                  href="/pendaftaran"
                  className="inline-flex items-center justify-center px-2.5 py-1.5 sm:px-5 sm:py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm sm:text-label-lg hover:bg-light-primary-container transition-colors duration-100 whitespace-nowrap shrink-0"
                >
                  Daftar Lomba
                </Link>
              )}
            </>
          ) : (
            <>
              <Link
                href="/masuk-daftar"
                className="inline-flex items-center justify-center px-2.5 py-1.5 sm:px-5 sm:py-2.5 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-label-sm sm:text-label-lg hover:bg-light-surface-container-low transition-colors duration-100 whitespace-nowrap shrink-0"
              >
                <span className="sm:hidden">Masuk</span>
                <span className="hidden sm:inline">Masuk Akun</span>
              </Link>
              <Link
                href="/masuk-daftar?mode=register"
                className="inline-flex items-center justify-center px-2.5 py-1.5 sm:px-5 sm:py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm sm:text-label-lg hover:bg-light-primary-container transition-colors duration-100 whitespace-nowrap shrink-0"
              >
                <span className="sm:hidden">Daftar</span>
                <span className="hidden sm:inline">Daftar Sekarang</span>
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low shrink-0"
          >
            {mobileOpen ? <X className="w-4 h-4 sm:w-5 sm:h-5" /> : <Menu className="w-4 h-4 sm:w-5 sm:h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Navigasi seluler"
          className="md:hidden border-t border-light-outline-variant/60 bg-light-surface-container-lowest px-gutter-md py-gutter-sm flex flex-col gap-1"
        >
          {navLinks.map((item) =>
            item.href.startsWith('#') ? (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="py-2 px-2 rounded font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
              >
                {item.label}
              </a>
            ) : (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="py-2 px-2 rounded font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
              >
                {item.label}
              </Link>
            )
          )}

          {!isAuthenticated && (
            <Link
              href="/masuk-daftar"
              onClick={() => setMobileOpen(false)}
              className="py-2 px-2 rounded font-label text-label-lg text-light-primary hover:bg-light-surface-container-low"
            >
              Masuk Akun (Peserta / Admin)
            </Link>
          )}

          {isPeserta && !hasRegisteredRace && (
            <Link
              href="/pendaftaran"
              onClick={() => setMobileOpen(false)}
              className="py-2 px-2 rounded font-label text-label-lg text-light-primary hover:bg-light-surface-container-low"
            >
              Daftar Lomba
            </Link>
          )}

          {isAdmin && variant === 'home' && (
            <Link
              href="/dashboard-admin"
              onClick={() => setMobileOpen(false)}
              className="py-2 px-2 rounded font-label text-label-lg text-light-primary hover:bg-light-surface-container-low"
            >
              Dashboard Admin
            </Link>
          )}

          {isAuthenticated && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                logoutAccount();
              }}
              className="py-2 px-2 rounded font-label text-label-lg text-light-secondary hover:bg-light-surface-container-low flex items-center gap-2 text-left"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Keluar Akun ({userAccount.email})</span>
            </button>
          )}
        </nav>
      )}
    </header>
  );
}

export function SiteFooter({ variant = 'home' }: { variant?: 'home' | 'rute' | 'galeri' }) {
  const { isAuthenticated, userRole, hasRegisteredRace } = useSaidRun();
  const isAdmin = isAuthenticated && userRole === 'admin';
  const isPeserta = isAuthenticated && userRole === 'peserta';

  return (
    <footer className="bg-light-inverse-surface text-light-inverse-on-surface">
      <div className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-lg py-gutter-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs min-w-0 w-full md:w-auto">
          <span className="font-headline text-title-md lg:text-title-lg text-light-inverse-on-surface">
            SAID RUN 2026 — UIN Raden Mas Said Surakarta
          </span>
          <span className="font-body text-body-md text-light-inverse-on-surface/80 break-words">
            Diselenggarakan oleh Pusat Pengembangan Bisnis • panitia@saidrun.uinsaid.ac.id • 0812-3456-7890
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-sm md:pt-0 border-t md:border-t-0 border-light-inverse-on-surface/15 w-full md:w-auto">
          {variant !== 'rute' && (
            <Link href="/rute-lomba" className="font-label text-label-lg text-light-inverse-on-surface hover:underline whitespace-nowrap">
              Peta Rute
            </Link>
          )}
          {isAdmin ? (
            <Link href="/dashboard-admin" className="font-label text-label-lg text-light-inverse-primary hover:underline whitespace-nowrap">
              Dashboard Admin
            </Link>
          ) : isPeserta ? (
            hasRegisteredRace ? (
              <Link href="/dashboard-peserta" className="font-label text-label-lg text-light-inverse-primary hover:underline whitespace-nowrap">
                Dashboard Peserta
              </Link>
            ) : (
              <Link href="/pendaftaran" className="font-label text-label-lg text-light-inverse-primary hover:underline whitespace-nowrap">
                Daftar Lomba
              </Link>
            )
          ) : (
            <>
              <Link href="/dashboard-peserta" className="font-label text-label-lg text-light-inverse-primary hover:underline whitespace-nowrap">
                Portal Peserta
              </Link>
              <Link href="/dashboard-admin" className="font-label text-label-lg text-light-inverse-on-surface hover:underline whitespace-nowrap">
                Portal Admin / Panitia
              </Link>
            </>
          )}
        </div>
      </div>
    </footer>
  );
}

'use client';

import React from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';

interface PortalLoadingScreenProps {
  title?: string;
  description?: string;
  inline?: boolean;
}

export function PortalLoadingScreen({
  title = 'Menyiapkan Portal SAID RUN 2026',
  description = 'Sedang memverifikasi akun dan memuat data pendaftaran lomba Anda dari server. Mohon tunggu sebentar...',
  inline = false,
}: PortalLoadingScreenProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`${
        inline ? 'flex-1' : 'min-h-screen'
      } flex items-center justify-center bg-light-surface text-light-on-surface p-gutter-md`}
    >
      <div className="w-full max-w-md bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-lg sm:p-gutter-xl flex flex-col items-center gap-gutter-md text-center shadow-xs">
        <div className="w-14 h-14 rounded-full bg-light-surface-container-low border border-light-outline-variant/50 text-light-primary flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin" aria-hidden="true" />
        </div>

        <div className="flex flex-col gap-1.5">
          <h1 className="font-headline text-headline-md text-light-on-surface">{title}</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">{description}</p>
        </div>

        <div className="w-full rounded-lg bg-light-surface-container-low border border-light-outline-variant/40 px-gutter-md py-2.5 flex items-center justify-center gap-2 text-light-primary">
          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="font-label text-label-sm">
            Sinkronisasi data peserta sedang berlangsung...
          </span>
        </div>
      </div>
    </div>
  );
}

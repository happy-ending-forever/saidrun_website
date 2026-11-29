import type { Metadata } from 'next';
import { Alata, Instrument_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { SaidRunProvider } from '@/lib/saidrun-store';

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-instrument-sans',
});

const alata = Alata({
  subsets: ['latin'],
  weight: ['400'],
  variable: '--font-alata',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500', '600'],
  variable: '--font-jetbrains-mono',
});

export const metadata: Metadata = {
  title: 'SAID RUN 2026 — Event Lari UIN Raden Mas Said Surakarta',
  description:
    'Portal resmi event lari tahunan SAID RUN 2026 UIN Raden Mas Said Surakarta: pendaftaran 4 tahap, pembayaran QRIS, e-ticket QR, peta rute, galeri foto BIB, dan dashboard panitia.',
  openGraph: {
    title: 'SAID RUN 2026 — Event Lari UIN Raden Mas Said Surakarta',
    description:
      'Ajang lari tahunan resmi Pusat Pengembangan Bisnis UIN Raden Mas Said Surakarta. Pendaftaran 4 tahap, verifikasi QRIS otomatis, e-ticket QR, dan hasil timing chip.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SAID RUN 2026 — Event Lari UIN Raden Mas Said Surakarta',
    description:
      'Ajang lari tahunan resmi Pusat Pengembangan Bisnis UIN Raden Mas Said Surakarta.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      className={`${instrumentSans.variable} ${alata.variable} ${jetbrainsMono.variable}`}
    >
      <body className="bg-light-surface text-light-on-surface font-body antialiased min-h-screen flex flex-col" suppressHydrationWarning>
        <SaidRunProvider>{children}</SaidRunProvider>
      </body>
    </html>
  );
}

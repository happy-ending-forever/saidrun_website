export const STITCH_IMAGES = {
  logo: '/assets/aistudio/saidrun_logo_2fa46548.png',
  heroRunners: '/assets/aistudio/foto_hero_pelari_said_run_a3d34be0.jpeg',
  racePackKit: '/assets/aistudio/foto_race_pack_kit_said_run_558d5be7.jpeg',
  finishLineCelebration: '/assets/aistudio/foto_selebrasi_finish_line_0594a131.jpeg',
} as const;

export type RaceCategory = '5k' | '10k';
export type ParticipantTier = 'civitas' | 'alumni' | 'umum';
export type JerseySize = 'S' | 'M' | 'L' | 'XL';
export type BloodType = 'A' | 'B' | 'AB' | 'O';

export const RACE_PRICING: Record<RaceCategory, Record<ParticipantTier, number>> = {
  '5k': {
    civitas: 110000,
    alumni: 125000,
    umum: 150000,
  },
  '10k': {
    civitas: 175000,
    alumni: 195000,
    umum: 220000,
  },
};

export const INSURANCE_PRICE = 15000;

export const PROMO_CODES: Record<string, { discount: number; label: string }> = {
  SAIDHEMAT10: { discount: 10000, label: 'Promo SAIDHEMAT10' },
  UINSEHAT20: { discount: 20000, label: 'Promo UINSEHAT20' },
  EARLYBIRD15: { discount: 15000, label: 'Promo EARLYBIRD15' },
};

export const TIER_LABELS: Record<ParticipantTier, string> = {
  civitas: 'Civitas UIN RMS',
  alumni: 'Alumni',
  umum: 'Umum',
};

export const CATEGORY_LABELS: Record<RaceCategory, string> = {
  '5k': '5K Fun Run',
  '10k': '10K Competitive',
};

export function formatRupiah(amount: number): string {
  return 'Rp ' + amount.toLocaleString('id-ID');
}

export interface PhotoGalleryItem {
  id: string;
  stage: 'start' | 'rute' | 'finish';
  title: string;
  time: string;
  imageUrl: string;
  objectPosition: 'object-top' | 'object-left' | 'object-right' | 'object-center';
  alt: string;
  bibs: string[];
}

export const PHOTO_GALLERY_ITEMS: PhotoGalleryItem[] = [
  {
    id: 'photo-1',
    stage: 'start',
    title: 'Start Line • KM 0',
    time: '06.15 WIB • Resolusi HD',
    imageUrl: STITCH_IMAGES.heroRunners,
    objectPosition: 'object-top',
    alt: 'Foto pelari di Start Line KM 0 SAID RUN 2026',
    bibs: ['5K-0142', '10K-0089', '5K-0215'],
  },
  {
    id: 'photo-2',
    stage: 'rute',
    title: 'Gerbang Utama • KM 1,8',
    time: '06.24 WIB • Resolusi HD',
    imageUrl: STITCH_IMAGES.heroRunners,
    objectPosition: 'object-left',
    alt: 'Foto pelari melewati Gerbang Utama KM 1,8',
    bibs: ['5K-0142', '10K-0089', '5K-0301'],
  },
  {
    id: 'photo-3',
    stage: 'rute',
    title: 'Water Station 1 • KM 2,5',
    time: '06.29 WIB • Resolusi HD',
    imageUrl: STITCH_IMAGES.heroRunners,
    objectPosition: 'object-right',
    alt: 'Foto pelari di Water Station 1 KM 2,5',
    bibs: ['5K-0142', '5K-0215'],
  },
  {
    id: 'photo-4',
    stage: 'rute',
    title: 'Boulevard Kampus • KM 4,0',
    time: '06.38 WIB • Resolusi HD',
    imageUrl: STITCH_IMAGES.finishLineCelebration,
    objectPosition: 'object-left',
    alt: 'Foto pelari di Boulevard Kampus KM 4,0',
    bibs: ['5K-0142', '10K-0089'],
  },
  {
    id: 'photo-5',
    stage: 'finish',
    title: 'Finish Line • 00:28:14',
    time: '06.43 WIB • Resolusi HD',
    imageUrl: STITCH_IMAGES.finishLineCelebration,
    objectPosition: 'object-center',
    alt: 'Foto pelari melintasi garis Finish Line SAID RUN 2026',
    bibs: ['5K-0142', '10K-0089', '5K-0215', '5K-0301'],
  },
  {
    id: 'photo-6',
    stage: 'finish',
    title: 'Area Finisher & Medali',
    time: '06.47 WIB • Resolusi HD',
    imageUrl: STITCH_IMAGES.finishLineCelebration,
    objectPosition: 'object-right',
    alt: 'Foto selebrasi medali finisher SAID RUN 2026',
    bibs: ['5K-0142', '10K-0089'],
  },
];

export const FAQ_ITEMS = [
  {
    q: 'Apakah profil akun dan riwayat pendaftaran tersimpan?',
    a: 'Ya. Data identitas dan riwayat kesehatan tersimpan di akun Anda untuk mempercepat pendaftaran event tahun berikutnya serta melihat riwayat partisipasi.',
  },
  {
    q: 'Bagaimana jika ingin mengganti ukuran jersey atau kategori lomba?',
    a: 'Ajukan perubahan data melalui Dashboard Peserta sebelum batas waktu yang ditentukan. Data lama tetap berlaku hingga pengajuan disetujui oleh Admin/Panitia.',
  },
  {
    q: 'Bagaimana sistem verifikasi pembayaran pendaftaran?',
    a: 'Pembayaran QRIS terverifikasi otomatis dan langsung menerbitkan E-Ticket QR. Jika terjadi kendala nominal atau bukti transfer, panitia akan menanganinya melalui antrean verifikasi.',
  },
  {
    q: 'Apa saja syarat pengambilan Race Pack di Graha UIN RMS?',
    a: 'Peserta wajib menunjukkan E-Ticket QR dan kartu identitas asli (KTP/KTM/SIM) pada 19 September 2026 pukul 09.00–17.00 WIB. Pengambilan yang diwakilkan wajib membawa surat kuasa dan fotokopi identitas peserta.',
  },
  {
    q: 'Apakah peserta mendapatkan timing chip dan sertifikat resmi?',
    a: 'Ya. Seluruh peserta 5K Fun Run dan 10K Competitive mendapatkan BIB dengan timing chip aktif, medali finisher, serta E-Certificate dan galeri foto berbasis nomor BIB di Dashboard Peserta setelah hasil dinyatakan final.',
  },
  {
    q: 'Bagaimana ketentuan batas usia dan keamanan kesehatan peserta?',
    a: 'Peserta kategori 5K minimal berusia 13 tahun dan kategori 10K minimal 17 tahun. Setiap peserta wajib mengisi formulir riwayat kesehatan, kontak darurat, serta menyetujui surat pernyataan (waiver) saat mendaftar.',
  },
  {
    q: 'Apakah biaya pendaftaran dapat dikembalikan (refund) jika berhalangan?',
    a: 'Tiket yang sudah dibeli dan terverifikasi tidak dapat diuangkan kembali (non-refundable), namun peserta tetap dapat mengambil Race Pack sesuai jadwal yang berlaku.',
  },
];

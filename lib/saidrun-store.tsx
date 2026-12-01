'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import {
  RaceCategory,
  ParticipantTier,
  JerseySize,
  BloodType,
  RACE_PRICING,
  INSURANCE_PRICE,
  PROMO_CODES,
} from './saidrun-constants';
import { getSupabaseClient } from './supabase';

export type PaymentStatus = 'Terverifikasi' | 'Perlu Pemeriksaan' | 'Menunggu Pembayaran' | 'Ditolak';

export interface ParticipantRecord {
  id: string;
  bib: string | null;
  token: string | null;
  trxId: string;
  fullName: string;
  bibName: string;
  email: string;
  identityNumber: string;
  phone: string;
  community: string;
  category: RaceCategory;
  tier: ParticipantTier;
  jerseySize: JerseySize;
  emergencyName: string;
  emergencyRelation: string;
  emergencyPhone: string;
  bloodType: BloodType;
  medicalHistory: string;
  hasInsurance: boolean;
  promoCode: string;
  totalAmount: number;
  paidAmount: number;
  status: PaymentStatus;
  paymentNote?: string;
  racePackClaimed: boolean;
  racePackClaimedAt?: string;
  chipTime?: string;
  rank?: string;
}

export interface DataChangeRequest {
  id: string;
  participantId: string;
  participantName: string;
  bib: string;
  field: 'jerseySize' | 'category';
  fieldLabel: string;
  oldValue: string;
  newValue: string;
  status: 'Menunggu' | 'Disetujui' | 'Ditolak';
  createdAt: string;
}

export interface UserAccount {
  fullName: string;
  email: string;
  phone: string;
}

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'warning' | 'error';
}

export type UserRole = 'peserta' | 'admin';

export interface AuthActionResult {
  ok: boolean;
  role?: UserRole;
  error?: string;
  needsEmailConfirmation?: boolean;
}

interface SaidRunContextValue {
  participants: ParticipantRecord[];
  changeRequests: DataChangeRequest[];
  activeParticipant: ParticipantRecord;
  registeredParticipant: ParticipantRecord | null;
  hasRegisteredRace: boolean;
  userAccount: UserAccount;
  userRole: UserRole;
  isAuthenticated: boolean;
  authLoading: boolean;
  authUserId: string | null;
  isPasswordRecovery: boolean;
  stats: {
    totalRegistered: number;
    quotaTotal: number;
    quotaRemaining: number;
    quota5kRemaining: number;
    quota10kRemaining: number;
    verifiedCount: number;
    pendingPaymentCount: number;
    claimedRacePackCount: number;
    pendingChangesCount: number;
  };
  loginAccount: (email: string, password: string) => Promise<AuthActionResult>;
  registerAccount: (
    account: UserAccount & { password: string }
  ) => Promise<AuthActionResult>;
  resetPassword: (email: string) => Promise<AuthActionResult>;
  updateAccountPassword: (newPassword: string) => Promise<AuthActionResult>;
  clearPasswordRecovery: () => void;
  logoutAccount: () => Promise<void>;
  submitRegistration: (payload: {
    category: RaceCategory;
    tier: ParticipantTier;
    fullName: string;
    bibName: string;
    identityNumber: string;
    jerseySize: JerseySize;
    phone: string;
    community: string;
    emergencyName: string;
    emergencyRelation: string;
    emergencyPhone: string;
    bloodType: BloodType;
    medicalHistory: string;
    promoCode: string;
    hasInsurance: boolean;
  }) => ParticipantRecord;
  resolvePaymentReview: (participantId: string, approve: boolean) => void;
  claimRacePackByToken: (tokenOrBib: string) => { ok: boolean; message: string; participant?: ParticipantRecord };
  verifyAndClaimOwnRacePack: (scannedQr: string) => Promise<{ ok: boolean; message: string }>;
  submitChangeRequest: (field: 'jerseySize' | 'category', newValue: string) => void;
  resolveChangeRequest: (requestId: string, approve: boolean) => void;
  showToast: (text: string, tone?: 'success' | 'warning' | 'error') => void;
}

const INITIAL_PARTICIPANTS: ParticipantRecord[] = [
  {
    id: 'p-1',
    bib: '5K-0142',
    token: 'SR26-QR-5K0142',
    trxId: 'TRX-SR26-08914',
    fullName: 'Luthfiya Zuhura',
    bibName: 'LUTHFIYA Z.',
    email: 'luthfiya.zuhura@uinsaid.ac.id',
    identityNumber: '247411008',
    phone: '081298765432',
    community: 'Sains Data Runners',
    category: '5k',
    tier: 'civitas',
    jerseySize: 'M',
    emergencyName: 'Ahmad Fuadi',
    emergencyRelation: 'Orang Tua',
    emergencyPhone: '081345678901',
    bloodType: 'O',
    medicalHistory: 'Tidak ada riwayat penyakit atau alergi obat.',
    hasInsurance: true,
    promoCode: 'SAIDHEMAT10',
    totalAmount: 115000,
    paidAmount: 115000,
    status: 'Terverifikasi',
    racePackClaimed: false,
    chipTime: '00:28:14',
    rank: '#18 / 842',
  },
  {
    id: 'p-2',
    bib: '10K-0089',
    token: 'SR26-QR-10K0089',
    trxId: 'TRX-SR26-08721',
    fullName: 'Muhammad Rasyid Arrafi',
    bibName: 'RASYID A.',
    email: 'rasyid.arrafi@gmail.com',
    identityNumber: '3311081904980002',
    phone: '081329004411',
    community: 'Solo Morning Run',
    category: '10k',
    tier: 'umum',
    jerseySize: 'L',
    emergencyName: 'Siti Aminah',
    emergencyRelation: 'Ibu',
    emergencyPhone: '081329004412',
    bloodType: 'A',
    medicalHistory: 'Tidak ada.',
    hasInsurance: true,
    promoCode: '',
    totalAmount: 235000,
    paidAmount: 235000,
    status: 'Terverifikasi',
    racePackClaimed: true,
    racePackClaimedAt: '19 Sep 2026 • 10.15 WIB',
    chipTime: '00:49:32',
    rank: '#24 / 412',
  },
  {
    id: 'p-3',
    bib: null,
    token: null,
    trxId: 'TRX-SR26-08891',
    fullName: 'Khatrunnada Salsabila',
    bibName: 'KHATRUNNADA',
    email: 'khatrunnada.s@alumni.uinsaid.ac.id',
    identityNumber: '192111044',
    phone: '085647112233',
    community: 'Alumni Said Runners',
    category: '5k',
    tier: 'alumni',
    jerseySize: 'S',
    emergencyName: 'Hendra Wijaya',
    emergencyRelation: 'Kakak',
    emergencyPhone: '085647112234',
    bloodType: 'B',
    medicalHistory: 'Tidak ada.',
    hasInsurance: false,
    promoCode: '',
    totalAmount: 125000,
    paidAmount: 125100,
    status: 'Perlu Pemeriksaan',
    paymentNote: 'Nominal tidak cocok',
    racePackClaimed: false,
  },
  {
    id: 'p-4',
    bib: '5K-0215',
    token: 'SR26-QR-5K0215',
    trxId: 'TRX-SR26-08902',
    fullName: 'Fajar Nugroho Pratama',
    bibName: 'FAJAR NP',
    email: 'fajar.pratama@uinsaid.ac.id',
    identityNumber: '236121045',
    phone: '082133445566',
    community: 'UKM Atletik UIN RMS',
    category: '5k',
    tier: 'civitas',
    jerseySize: 'L',
    emergencyName: 'Budi Santoso',
    emergencyRelation: 'Ayah',
    emergencyPhone: '082133445567',
    bloodType: 'AB',
    medicalHistory: 'Tidak ada.',
    hasInsurance: false,
    promoCode: '',
    totalAmount: 110000,
    paidAmount: 110000,
    status: 'Terverifikasi',
    racePackClaimed: false,
    chipTime: '00:26:49',
    rank: '#11 / 842',
  },
  {
    id: 'p-5',
    bib: null,
    token: null,
    trxId: 'TRX-SR26-08899',
    fullName: 'Nabila Kusuma Dewi',
    bibName: 'NABILA KD',
    email: 'nabila.kusuma@gmail.com',
    identityNumber: '3372055402010001',
    phone: '081904455667',
    community: 'Kartasura Pacer',
    category: '10k',
    tier: 'umum',
    jerseySize: 'M',
    emergencyName: 'Dewi Lestari',
    emergencyRelation: 'Ibu',
    emergencyPhone: '081904455668',
    bloodType: 'O',
    medicalHistory: 'Asma ringan (bawa inhaler).',
    hasInsurance: true,
    promoCode: 'SAIDHEMAT10',
    totalAmount: 225000,
    paidAmount: 224000,
    status: 'Perlu Pemeriksaan',
    paymentNote: 'Kurang bayar Rp 1.000',
    racePackClaimed: false,
  },
];

const INITIAL_CHANGE_REQUESTS: DataChangeRequest[] = [
  {
    id: 'cr-1',
    participantId: 'p-1',
    participantName: 'Luthfiya Zuhura',
    bib: '5K-0142',
    field: 'jerseySize',
    fieldLabel: 'Perubahan Ukuran Jersey',
    oldValue: 'M',
    newValue: 'L',
    status: 'Menunggu',
    createdAt: '27 Agu 2026',
  },
];

const STORAGE_KEY = 'saidrun_2026_state_v1';

function translateSupabaseAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Email atau kata sandi salah. Periksa kembali atau daftar akun baru.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email Anda belum diverifikasi. Silakan buka tautan konfirmasi di kotak masuk email Anda.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'Email ini sudah terdaftar. Silakan masuk menggunakan tab Masuk.';
  }
  if (lower.includes('password should be at least')) {
    return 'Kata sandi terlalu pendek. Gunakan minimal 8 karakter.';
  }
  if (lower.includes('unable to validate email address') || lower.includes('invalid email')) {
    return 'Format alamat email tidak valid.';
  }
  if (lower.includes('email rate limit')) {
    return 'Batas pengiriman email verifikasi Supabase tercapai (SMTP bawaan maks. 2 email/jam). Nonaktifkan "Confirm email" di Supabase Dashboard atau gunakan Custom SMTP.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Terlalu banyak percobaan. Tunggu beberapa saat lalu coba lagi.';
  }
  if (lower.includes('new password should be different')) {
    return 'Kata sandi baru harus berbeda dari kata sandi sebelumnya.';
  }
  if (lower.includes('auth session missing') || lower.includes('session missing')) {
    return 'Sesi pemulihan tidak ditemukan atau tautan sudah kedaluwarsa. Silakan minta tautan reset sandi baru.';
  }
  if (lower.includes('signup is disabled')) {
    return 'Pendaftaran akun baru saat ini dinonaktifkan di konfigurasi Supabase.';
  }
  return message;
}

function extractAccountFromUser(user: User): UserAccount {
  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const email = user.email || '';
  const metaName = typeof meta.full_name === 'string' ? meta.full_name.trim() : '';
  const metaPhone = typeof meta.phone === 'string' ? meta.phone.trim() : '';
  return {
    fullName: metaName || (email ? email.split('@')[0] : 'Peserta SAID RUN'),
    email,
    phone: metaPhone,
  };
}

async function resolveUserFromSupabase(
  supabase: SupabaseClient | null,
  user: User
): Promise<{ account: UserAccount; role: UserRole }> {
  const account = extractAccountFromUser(user);
  const appMeta = (user.app_metadata || {}) as Record<string, unknown>;
  let role: UserRole = appMeta.role === 'admin' ? 'admin' : 'peserta';

  if (supabase) {
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name, phone, role')
        .eq('id', user.id)
        .maybeSingle();

      if (profile) {
        if (profile.role === 'admin') {
          role = 'admin';
        }
        if (typeof profile.full_name === 'string' && profile.full_name.trim()) {
          account.fullName = profile.full_name.trim();
        }
        if (typeof profile.phone === 'string' && profile.phone.trim()) {
          account.phone = profile.phone.trim();
        }
      }
    } catch {
      // Non-blocking if profiles table has not been provisioned yet
    }
  }

  return { account, role };
}

const SaidRunContext = createContext<SaidRunContextValue | null>(null);

export function SaidRunProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [participants, setParticipants] = useState<ParticipantRecord[]>(INITIAL_PARTICIPANTS);
  const [changeRequests, setChangeRequests] = useState<DataChangeRequest[]>(INITIAL_CHANGE_REQUESTS);
  const [activeId, setActiveId] = useState<string>('p-1');
  const [userAccount, setUserAccount] = useState<UserAccount>({
    fullName: 'Luthfiya Zuhura',
    email: 'luthfiya.zuhura@uinsaid.ac.id',
    phone: '081298765432',
  });
  const [userRole, setUserRole] = useState<UserRole>('peserta');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const syncUserToParticipant = useCallback(
    (user: User | null, resolved?: { account: UserAccount; role: UserRole }) => {
      if (!user) {
        setIsAuthenticated(false);
        setAuthUserId(null);
        setUserRole('peserta');
        return;
      }
      const account = resolved?.account || extractAccountFromUser(user);
      const role: UserRole =
        resolved?.role ||
        ((user.app_metadata as Record<string, unknown> | undefined)?.role === 'admin'
          ? 'admin'
          : 'peserta');
      setAuthUserId(user.id);
      setUserAccount(account);
      setUserRole(role);
      setIsAuthenticated(true);
      const normalizedEmail = account.email.trim().toLowerCase();
      if (normalizedEmail && role === 'peserta') {
        setParticipants((prev) => {
          const matched = prev.find((p) => p.email.toLowerCase() === normalizedEmail);
          if (matched) {
            setActiveId(matched.id);
          }
          return prev;
        });
      }
    },
    []
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed.participants) && parsed.participants.length > 0) {
            setParticipants(parsed.participants);
          }
          if (Array.isArray(parsed.changeRequests)) {
            setChangeRequests(parsed.changeRequests);
          }
          if (parsed.activeId) {
            setActiveId(parsed.activeId);
          }
          if (parsed.userAccount) {
            setUserAccount(parsed.userAccount);
          }
        }
      } catch {
        // Ignore invalid localStorage
      } finally {
        setHydrated(true);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      const timer = setTimeout(() => setAuthLoading(false), 0);
      return () => clearTimeout(timer);
    }

    let mounted = true;
    const urlLooksLikeRecovery =
      typeof window !== 'undefined' &&
      (window.location.hash.includes('type=recovery') ||
        window.location.search.includes('mode=recovery') ||
        window.location.pathname === '/reset-password');

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!mounted) return;
        const user = data.session?.user ?? null;
        if (user) {
          const resolved = await resolveUserFromSupabase(supabase, user);
          if (!mounted) return;
          syncUserToParticipant(user, resolved);
          if (urlLooksLikeRecovery) {
            setIsPasswordRecovery(true);
          }
        } else {
          syncUserToParticipant(null);
        }
        setAuthLoading(false);
      })
      .catch(() => {
        if (mounted) setAuthLoading(false);
      });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!mounted) return;
        if (event === 'PASSWORD_RECOVERY') {
          setIsPasswordRecovery(true);
        }
        const user = session?.user ?? null;
        if (user) {
          const resolved = await resolveUserFromSupabase(supabase, user);
          if (!mounted) return;
          syncUserToParticipant(user, resolved);
        } else {
          syncUserToParticipant(null);
          if (event === 'SIGNED_OUT') {
            setIsPasswordRecovery(false);
          }
        }
        setAuthLoading(false);
      }
    );

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [syncUserToParticipant]);

  useEffect(() => {
    if (isPasswordRecovery && pathname !== '/reset-password') {
      router.replace('/reset-password');
    }
  }, [isPasswordRecovery, pathname, router]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ participants, changeRequests, activeId, userAccount })
      );
    } catch {
      // Ignore quota errors
    }
  }, [participants, changeRequests, activeId, userAccount, hydrated]);

  const showToast = useCallback((text: string, tone: 'success' | 'warning' | 'error' = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const normalizedAccountEmail = userAccount.email.trim().toLowerCase();
  const registeredParticipant =
    isAuthenticated && userRole === 'peserta' && normalizedAccountEmail
      ? participants.find(
          (p) => p.email.trim().toLowerCase() === normalizedAccountEmail
        ) || null
      : null;
  const hasRegisteredRace = Boolean(registeredParticipant);

  const activeParticipant =
    registeredParticipant ||
    participants.find((p) => p.id === activeId) ||
    participants[0];

  const loginAccount = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        const msg = 'Konfigurasi Supabase belum tersedia.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error || !data.user) {
        const translated = translateSupabaseAuthError(
          error?.message || 'Gagal masuk ke akun.'
        );
        showToast(translated, 'error');
        return { ok: false, error: translated };
      }

      const resolved = await resolveUserFromSupabase(supabase, data.user);
      syncUserToParticipant(data.user, resolved);
      showToast(
        resolved.role === 'admin'
          ? `Selamat datang Admin ${resolved.account.fullName}`
          : `Berhasil masuk sebagai ${resolved.account.fullName}`,
        'success'
      );
      return { ok: true, role: resolved.role };
    },
    [showToast, syncUserToParticipant]
  );

  const registerAccount = useCallback(
    async (
      account: UserAccount & { password: string }
    ): Promise<AuthActionResult> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        const msg = 'Konfigurasi Supabase belum tersedia.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }

      const cleanName = account.fullName.trim();
      const cleanEmail = account.email.trim();
      const cleanPhone = account.phone.trim();

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: account.password,
        options: {
          data: {
            full_name: cleanName,
            phone: cleanPhone,
          },
          emailRedirectTo:
            typeof window !== 'undefined'
              ? `${window.location.origin}/masuk-daftar`
              : undefined,
        },
      });

      if (error || !data.user) {
        const translated = translateSupabaseAuthError(
          error?.message || 'Gagal mendaftarkan akun.'
        );
        showToast(translated, 'error');
        return { ok: false, error: translated };
      }

      // Best-effort profile sync when session exists immediately (always peserta on public signup)
      if (data.session) {
        try {
          await supabase.from('profiles').upsert(
            {
              id: data.user.id,
              full_name: cleanName,
              email: cleanEmail,
              phone: cleanPhone,
              role: 'peserta',
            },
            { onConflict: 'id' }
          );
        } catch {
          // Non-blocking if profiles table has not been provisioned yet
        }
        syncUserToParticipant(data.user, {
          account: { fullName: cleanName, email: cleanEmail, phone: cleanPhone },
          role: 'peserta',
        });
        showToast(`Akun ${cleanName} terdaftar. Silakan lanjut pilih kategori.`, 'success');
        return { ok: true, role: 'peserta', needsEmailConfirmation: false };
      }

      setUserAccount({
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
      });
      setUserRole('peserta');
      showToast(
        'Pendaftaran akun berhasil! Silakan cek kotak masuk email untuk verifikasi.',
        'success'
      );
      return { ok: true, role: 'peserta', needsEmailConfirmation: true };
    },
    [showToast, syncUserToParticipant]
  );

  const resetPassword = useCallback(
    async (email: string): Promise<AuthActionResult> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        const msg = 'Konfigurasi Supabase belum tersedia.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo:
          typeof window !== 'undefined'
            ? `${window.location.origin}/reset-password`
            : undefined,
      });
      if (error) {
        const translated = translateSupabaseAuthError(error.message);
        showToast(translated, 'error');
        return { ok: false, error: translated };
      }
      showToast(`Tautan atur ulang sandi dikirim ke ${email.trim()}.`, 'success');
      return { ok: true };
    },
    [showToast]
  );

  const updateAccountPassword = useCallback(
    async (newPassword: string): Promise<AuthActionResult> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        const msg = 'Konfigurasi Supabase belum tersedia.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
      if (newPassword.length < 8) {
        const msg = 'Kata sandi baru minimal 8 karakter.';
        showToast(msg, 'warning');
        return { ok: false, error: msg };
      }
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        const translated = translateSupabaseAuthError(error.message);
        showToast(translated, 'error');
        return { ok: false, error: translated };
      }
      await supabase.auth.signOut();
      setIsAuthenticated(false);
      setAuthUserId(null);
      setUserRole('peserta');
      setIsPasswordRecovery(false);
      showToast(
        'Kata sandi baru berhasil disimpan! Silakan login ulang dengan kata sandi baru.',
        'success'
      );
      return { ok: true };
    },
    [showToast]
  );

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  const logoutAccount = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setIsAuthenticated(false);
    setAuthUserId(null);
    setUserRole('peserta');
    setIsPasswordRecovery(false);
    showToast('Anda telah keluar dari akun.', 'warning');
  }, [showToast]);

  const submitRegistration = useCallback(
    (payload: {
      category: RaceCategory;
      tier: ParticipantTier;
      fullName: string;
      bibName: string;
      identityNumber: string;
      jerseySize: JerseySize;
      phone: string;
      community: string;
      emergencyName: string;
      emergencyRelation: string;
      emergencyPhone: string;
      bloodType: BloodType;
      medicalHistory: string;
      promoCode: string;
      hasInsurance: boolean;
    }) => {
      const basePrice = RACE_PRICING[payload.category][payload.tier];
      const insuranceCost = payload.hasInsurance ? INSURANCE_PRICE : 0;
      const upperPromo = payload.promoCode.trim().toUpperCase();
      const promoDiscount = PROMO_CODES[upperPromo]?.discount ?? 0;
      const totalAmount = Math.max(0, basePrice + insuranceCost - promoDiscount);
      const trxNum = 8920 + participants.length;
      const newParticipant: ParticipantRecord = {
        id: `p-${Date.now()}`,
        bib: null,
        token: null,
        trxId: `TRX-SR26-0${trxNum}`,
        fullName: payload.fullName.trim(),
        bibName: payload.bibName.trim() || payload.fullName.trim().toUpperCase(),
        email: userAccount.email,
        identityNumber: payload.identityNumber.trim(),
        phone: payload.phone.trim(),
        community: payload.community.trim(),
        category: payload.category,
        tier: payload.tier,
        jerseySize: payload.jerseySize,
        emergencyName: payload.emergencyName.trim(),
        emergencyRelation: payload.emergencyRelation.trim(),
        emergencyPhone: payload.emergencyPhone.trim(),
        bloodType: payload.bloodType,
        medicalHistory: payload.medicalHistory.trim() || 'Tidak ada.',
        hasInsurance: payload.hasInsurance,
        promoCode: promoDiscount > 0 ? upperPromo : '',
        totalAmount,
        paidAmount: 0,
        status: 'Menunggu Pembayaran',
        racePackClaimed: false,
      };
      setParticipants((prev) => [newParticipant, ...prev]);
      setActiveId(newParticipant.id);
      setUserAccount({
        fullName: newParticipant.fullName,
        email: newParticipant.email,
        phone: newParticipant.phone,
      });
      setIsAuthenticated(true);
      return newParticipant;
    },
    [participants.length, userAccount.email]
  );

  const resolvePaymentReview = useCallback(
    (participantId: string, approve: boolean) => {
      if (userRole !== 'admin') {
        showToast('Hanya Admin yang dapat memverifikasi pembayaran peserta.', 'error');
        return;
      }
      let syncedEntry: { email: string; bib: string } | null = null;
      setParticipants((prev) =>
        prev.map((p) => {
          if (p.id !== participantId) return p;
          if (!approve) {
            return { ...p, status: 'Ditolak', paymentNote: 'Ditolak panitia & kuota dilepas' };
          }
          const prefix = p.category === '5k' ? '5K' : '10K';
          const numStr = String(350 + prev.length).padStart(4, '0');
          const bib = p.bib || `${prefix}-${numStr}`;
          const token = p.token || `SR26-QR-${prefix}${numStr}`;
          syncedEntry = { email: p.email, bib };
          return {
            ...p,
            bib,
            token,
            paidAmount: p.totalAmount,
            status: 'Terverifikasi',
            paymentNote: undefined,
          };
        })
      );
      if (approve && syncedEntry) {
        const entry = syncedEntry;
        const supabase = getSupabaseClient();
        if (supabase) {
          void supabase.auth.getSession().then(({ data }) => {
            const accessToken = data.session?.access_token;
            if (!accessToken) return;
            void fetch('/api/admin/participant-bib', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${accessToken}`,
              },
              body: JSON.stringify({ entries: [entry] }),
            }).catch(() => undefined);
          });
        }
      }
      showToast(
        approve
          ? 'Pembayaran disetujui dan E-Ticket QR diterbitkan.'
          : 'Pembayaran ditolak dan kuota peserta telah dilepas.',
        approve ? 'success' : 'warning'
      );
    },
    [showToast, userRole]
  );

  const claimRacePackByToken = useCallback(
    (tokenOrBib: string) => {
      if (userRole !== 'admin') {
        showToast('Hanya Admin yang dapat memverifikasi pengambilan Race Pack.', 'error');
        return { ok: false, message: 'Akses verifikasi khusus Admin.' };
      }
      const normalized = tokenOrBib.trim().toUpperCase();
      const target = participants.find(
        (p) =>
          (p.token && p.token.toUpperCase() === normalized) ||
          (p.bib && p.bib.toUpperCase() === normalized)
      );
      if (!target) {
        showToast('Token QR atau Nomor BIB tidak ditemukan.', 'error');
        return { ok: false, message: 'Token QR atau Nomor BIB tidak ditemukan.' };
      }
      if (target.status !== 'Terverifikasi') {
        showToast('Peserta belum terverifikasi pembayarannya.', 'warning');
        return { ok: false, message: 'Peserta belum terverifikasi pembayarannya.', participant: target };
      }
      if (target.racePackClaimed) {
        showToast('Peringatan: Race Pack sudah pernah diambil (cegah klaim ganda).', 'warning');
        return { ok: false, message: 'Race Pack sudah diambil sebelumnya.', participant: target };
      }
      const updated: ParticipantRecord = {
        ...target,
        racePackClaimed: true,
        racePackClaimedAt: '19 Sep 2026 • Baru saja',
        chipTime:
          target.chipTime || (target.category === '5k' ? '00:29:45' : '00:54:12'),
        rank:
          target.rank || (target.category === '5k' ? '#42 / 843' : '#39 / 413'),
      };
      setParticipants((prev) => prev.map((p) => (p.id === target.id ? updated : p)));
      showToast(`Penyerahan Race Pack untuk ${target.fullName} (${target.bib}) berhasil dicatat!`, 'success');
      return { ok: true, message: 'Race Pack berhasil diserahkan.', participant: updated };
    },
    [participants, showToast, userRole]
  );

  const verifyAndClaimOwnRacePack = useCallback(
    async (scannedQr: string): Promise<{ ok: boolean; message: string }> => {
      if (!isAuthenticated || userRole !== 'peserta') {
        const msg = 'Silakan masuk menggunakan akun peserta terlebih dahulu.';
        showToast(msg, 'error');
        return { ok: false, message: msg };
      }
      if (!activeParticipant) {
        const msg = 'Data kepesertaan tidak ditemukan.';
        showToast(msg, 'error');
        return { ok: false, message: msg };
      }
      if (activeParticipant.status !== 'Terverifikasi') {
        const msg = 'Pembayaran Anda belum diverifikasi oleh Admin.';
        showToast(msg, 'warning');
        return { ok: false, message: msg };
      }
      if (activeParticipant.racePackClaimed) {
        const msg = 'Race Pack Anda sudah tercatat diambil sebelumnya.';
        showToast(msg, 'warning');
        return { ok: false, message: msg };
      }

      const supabase = getSupabaseClient();
      if (!supabase) {
        const msg = 'Konfigurasi Supabase belum tersedia.';
        showToast(msg, 'error');
        return { ok: false, message: msg };
      }

      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;
        if (!token) {
          const msg = 'Sesi login Anda berakhir. Silakan masuk kembali.';
          showToast(msg, 'error');
          return { ok: false, message: msg };
        }

        const res = await fetch('/api/racepack/verify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ qrCode: scannedQr.trim() }),
        });

        const rawText = await res.text();
        let data: { ok?: boolean; claimedAt?: string; error?: string } = {};
        try {
          data = rawText ? (JSON.parse(rawText) as typeof data) : {};
        } catch {
          data = { error: `Respons server tidak valid (HTTP ${res.status}).` };
        }

        if (!res.ok || !data.ok) {
          const msg =
            data.error || 'QR Code tidak sesuai dengan QR resmi pengambilan Race Pack.';
          showToast(msg, 'error');
          return { ok: false, message: msg };
        }

        const claimedAt = data.claimedAt || '19 Sep 2026 • Baru saja';
        setParticipants((prev) =>
          prev.map((p) => {
            if (p.id !== activeParticipant.id) return p;
            return {
              ...p,
              racePackClaimed: true,
              racePackClaimedAt: claimedAt,
              chipTime: p.chipTime || (p.category === '5k' ? '00:29:45' : '00:54:12'),
              rank: p.rank || (p.category === '5k' ? '#42 / 843' : '#39 / 413'),
            };
          })
        );

        const successMsg = 'Pengambilan Race Pack Anda berhasil diverifikasi!';
        showToast(successMsg, 'success');
        return { ok: true, message: successMsg };
      } catch {
        const msg = 'Gagal menghubungi server verifikasi QR. Periksa koneksi internet Anda.';
        showToast(msg, 'error');
        return { ok: false, message: msg };
      }
    },
    [activeParticipant, isAuthenticated, showToast, userRole]
  );

  const submitChangeRequest = useCallback(
    (field: 'jerseySize' | 'category', newValue: string) => {
      const current = activeParticipant;
      if (!current) return;
      const oldValue =
        field === 'jerseySize'
          ? current.jerseySize
          : current.category === '5k'
          ? '5K Fun Run'
          : '10K Competitive';
      const req: DataChangeRequest = {
        id: `cr-${Date.now()}`,
        participantId: current.id,
        participantName: current.fullName,
        bib: current.bib || current.trxId,
        field,
        fieldLabel: field === 'jerseySize' ? 'Perubahan Ukuran Jersey' : 'Perubahan Kategori Lomba',
        oldValue,
        newValue,
        status: 'Menunggu',
        createdAt: 'Baru saja',
      };
      setChangeRequests((prev) => [req, ...prev]);
      showToast('Pengajuan perubahan data dikirim ke antrean Admin.', 'success');
    },
    [activeParticipant, showToast]
  );

  const resolveChangeRequest = useCallback(
    (requestId: string, approve: boolean) => {
      if (userRole !== 'admin') {
        showToast('Hanya Admin yang dapat memproses pengajuan perubahan data.', 'error');
        return;
      }
      const targetReq = changeRequests.find((r) => r.id === requestId);
      if (!targetReq) return;
      setChangeRequests((prev) =>
        prev.map((r) =>
          r.id === requestId ? { ...r, status: approve ? 'Disetujui' : 'Ditolak' } : r
        )
      );
      if (approve) {
        setParticipants((prev) =>
          prev.map((p) => {
            if (p.id !== targetReq.participantId) return p;
            if (targetReq.field === 'jerseySize') {
              return { ...p, jerseySize: targetReq.newValue as JerseySize };
            }
            const nextCat: RaceCategory = targetReq.newValue.includes('10K') ? '10k' : '5k';
            return { ...p, category: nextCat };
          })
        );
      }
      showToast(
        approve
          ? `Perubahan data ${targetReq.participantName} disetujui.`
          : `Pengajuan perubahan ${targetReq.participantName} ditolak.`,
        approve ? 'success' : 'warning'
      );
    },
    [changeRequests, showToast, userRole]
  );

  const addedCount = Math.max(0, participants.length - INITIAL_PARTICIPANTS.length);
  const rejectedCount = participants.filter((p) => p.status === 'Ditolak').length;
  const pendingReviewList = participants.filter(
    (p) => p.status === 'Perlu Pemeriksaan' || p.status === 'Menunggu Pembayaran'
  );
  const verifiedList = participants.filter((p) => p.status === 'Terverifikasi');
  const claimedList = participants.filter((p) => p.racePackClaimed);
  const pendingChangesList = changeRequests.filter((r) => r.status === 'Menunggu');

  const extra5k = participants.filter(
    (p, idx) => idx < addedCount && p.category === '5k' && p.status !== 'Ditolak'
  ).length;
  const extra10k = participants.filter(
    (p, idx) => idx < addedCount && p.category === '10k' && p.status !== 'Ditolak'
  ).length;

  const totalRegistered = 1282 + addedCount - rejectedCount;
  const quotaTotal = 1500;
  const quota5kRemaining = Math.max(0, 164 - extra5k);
  const quota10kRemaining = Math.max(0, 54 - extra10k);
  const quotaRemaining = quota5kRemaining + quota10kRemaining;

  const stats = {
    totalRegistered,
    quotaTotal,
    quotaRemaining,
    quota5kRemaining,
    quota10kRemaining,
    verifiedCount: 1241 + (verifiedList.length - 3),
    pendingPaymentCount: 5 + pendingReviewList.length,
    claimedRacePackCount: 412 + (claimedList.length - 1),
    pendingChangesCount: 2 + pendingChangesList.length,
  };

  return (
    <SaidRunContext.Provider
      value={{
        participants,
        changeRequests,
        activeParticipant,
        registeredParticipant,
        hasRegisteredRace,
        userAccount,
        userRole,
        isAuthenticated,
        authLoading,
        authUserId,
        isPasswordRecovery,
        stats,
        loginAccount,
        registerAccount,
        resetPassword,
        updateAccountPassword,
        clearPasswordRecovery,
        logoutAccount,
        submitRegistration,
        resolvePaymentReview,
        claimRacePackByToken,
        verifyAndClaimOwnRacePack,
        submitChangeRequest,
        resolveChangeRequest,
        showToast,
      }}
    >
      {children}
      {/* Global Toast Stack */}
      <div
        aria-live="polite"
        className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 z-50 flex flex-col gap-2 sm:max-w-sm sm:w-full pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-xl border px-4 py-3 shadow-md font-label text-label-md transition-all ${
              t.tone === 'success'
                ? 'bg-success-container text-on-success-container border-light-primary/30'
                : t.tone === 'warning'
                ? 'bg-warning-container text-on-warning-container border-light-secondary/30'
                : 'bg-light-error-container text-light-on-error-container border-light-error/30'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </SaidRunContext.Provider>
  );
}

export function useSaidRun() {
  const ctx = useContext(SaidRunContext);
  if (!ctx) {
    throw new Error('useSaidRun must be used inside SaidRunProvider');
  }
  return ctx;
}

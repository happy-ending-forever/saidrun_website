'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import type {
  RaceCategory,
  ParticipantTier,
  JerseySize,
  BloodType,
} from './saidrun-constants';
import { getSupabaseClient } from './supabase';
import { validateEmailRules } from './email-rules';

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
  dataLoading: boolean;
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
    account: UserAccount & { password: string; agreed?: boolean }
  ) => Promise<AuthActionResult>;
  resetPassword: (email: string) => Promise<AuthActionResult>;
  updateAccountPassword: (newPassword: string) => Promise<AuthActionResult>;
  clearPasswordRecovery: () => void;
  logoutAccount: () => Promise<void>;
  refreshServerData: () => Promise<void>;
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
  }) => Promise<{ ok: boolean; participant?: ParticipantRecord; error?: string }>;
  resolvePaymentReview: (participantId: string, approve: boolean) => Promise<void>;
  claimRacePackByToken: (
    tokenOrBib: string
  ) => Promise<{ ok: boolean; message: string; participant?: ParticipantRecord }>;
  verifyAndClaimOwnRacePack: (scannedQr: string) => Promise<{ ok: boolean; message: string }>;
  submitChangeRequest: (
    field: 'jerseySize' | 'category',
    newValue: string
  ) => Promise<{ ok: boolean; changeRequest?: DataChangeRequest; error?: string }>;
  resolveChangeRequest: (requestId: string, approve: boolean) => Promise<void>;
  showToast: (text: string, tone?: 'success' | 'warning' | 'error') => void;
}

const LEGACY_STORAGE_KEY = 'saidrun_2026_state_v1';

interface SummaryStats {
  totalRegistered: number;
  verifiedCount: number;
  pendingPaymentCount: number;
  claimedRacePackCount: number;
  quota5kRemaining: number;
  quota10kRemaining: number;
}

const DEFAULT_SUMMARY_STATS: SummaryStats = {
  totalRegistered: 0,
  verifiedCount: 0,
  pendingPaymentCount: 0,
  claimedRacePackCount: 0,
  quota5kRemaining: 1000,
  quota10kRemaining: 500,
};

const EMPTY_PARTICIPANT: ParticipantRecord = {
  id: '',
  bib: null,
  token: null,
  trxId: '',
  fullName: '',
  bibName: '',
  email: '',
  identityNumber: '',
  phone: '',
  community: '',
  category: '5k',
  tier: 'umum',
  jerseySize: 'M',
  emergencyName: '',
  emergencyRelation: '',
  emergencyPhone: '',
  bloodType: 'O',
  medicalHistory: '',
  hasInsurance: false,
  promoCode: '',
  totalAmount: 0,
  paidAmount: 0,
  status: 'Menunggu Pembayaran',
  racePackClaimed: false,
};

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
  const [participants, setParticipants] = useState<ParticipantRecord[]>([]);
  const [changeRequests, setChangeRequests] = useState<DataChangeRequest[]>([]);
  const [serverSummary, setServerSummary] = useState<SummaryStats>(DEFAULT_SUMMARY_STATS);
  const [userAccount, setUserAccount] = useState<UserAccount>({
    fullName: '',
    email: '',
    phone: '',
  });
  const [userRole, setUserRole] = useState<UserRole>('peserta');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const syncUserToParticipant = useCallback(
    (user: User | null, resolved?: { account: UserAccount; role: UserRole }) => {
      if (!user) {
        setIsAuthenticated(false);
        setAuthUserId(null);
        setLoadedUserId(null);
        setUserRole('peserta');
        setUserAccount({ fullName: '', email: '', phone: '' });
        setParticipants([]);
        setChangeRequests([]);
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
    },
    []
  );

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

  const showToast = useCallback((text: string, tone: 'success' | 'warning' | 'error' = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const refreshSummaryStats = useCallback(async () => {
    try {
      const res = await fetch('/api/registrations?summary=1', { cache: 'no-store' });
      if (!res.ok) return;
      const summary = (await res.json()) as Partial<SummaryStats>;
      setServerSummary({
        totalRegistered:
          typeof summary.totalRegistered === 'number' ? summary.totalRegistered : 0,
        verifiedCount:
          typeof summary.verifiedCount === 'number' ? summary.verifiedCount : 0,
        pendingPaymentCount:
          typeof summary.pendingPaymentCount === 'number'
            ? summary.pendingPaymentCount
            : 0,
        claimedRacePackCount:
          typeof summary.claimedRacePackCount === 'number'
            ? summary.claimedRacePackCount
            : 0,
        quota5kRemaining:
          typeof summary.quota5kRemaining === 'number' ? summary.quota5kRemaining : 1000,
        quota10kRemaining:
          typeof summary.quota10kRemaining === 'number' ? summary.quota10kRemaining : 500,
      });
    } catch {
      // Non-blocking summary fetch
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshSummaryStats();
    }, 0);
    return () => clearTimeout(timer);
  }, [refreshSummaryStats]);

  const refreshServerData = useCallback(async () => {
    await refreshSummaryStats();

    const supabase = getSupabaseClient();
    const targetUserId = authUserId;
    if (!supabase || !isAuthenticated || !targetUserId) return;

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) {
        setLoadedUserId(targetUserId);
        return;
      }

      const res = await fetch('/api/registrations', {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: 'no-store',
      });

      const rawText = await res.text();
      let payload: {
        participants?: ParticipantRecord[];
        changeRequests?: DataChangeRequest[];
        error?: string;
      } = {};
      try {
        payload = rawText ? (JSON.parse(rawText) as typeof payload) : {};
      } catch {
        payload = {};
      }

      if (!res.ok) {
        showToast(
          payload.error || 'Gagal memuat data pendaftaran dari server.',
          'error'
        );
        return;
      }

      let serverParticipants = Array.isArray(payload.participants)
        ? payload.participants
        : [];
      const serverChangeRequests = Array.isArray(payload.changeRequests)
        ? payload.changeRequests
        : [];

      // One-time cleanup/migration for any legacy local-only registration on this browser
      const cleanEmail = userAccount.email.trim().toLowerCase();
      if (typeof window !== 'undefined') {
        try {
          const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
          if (legacyRaw) {
            if (userRole === 'peserta' && serverParticipants.length === 0 && cleanEmail) {
              const parsed = JSON.parse(legacyRaw) as {
                participants?: ParticipantRecord[];
              };
              const localMatch = Array.isArray(parsed.participants)
                ? parsed.participants.find(
                    (p) =>
                      p.id &&
                      !p.id.startsWith('p-') &&
                      p.email?.trim().toLowerCase() === cleanEmail
                  )
                : null;

              if (localMatch) {
                const syncRes = await fetch('/api/registrations', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${accessToken}`,
                  },
                  body: JSON.stringify({
                    category: localMatch.category,
                    tier: localMatch.tier,
                    fullName: localMatch.fullName,
                    bibName: localMatch.bibName,
                    identityNumber: localMatch.identityNumber,
                    jerseySize: localMatch.jerseySize,
                    phone: localMatch.phone,
                    community: localMatch.community,
                    emergencyName: localMatch.emergencyName,
                    emergencyRelation: localMatch.emergencyRelation,
                    emergencyPhone: localMatch.emergencyPhone,
                    bloodType: localMatch.bloodType,
                    medicalHistory: localMatch.medicalHistory,
                    promoCode: localMatch.promoCode,
                    hasInsurance: localMatch.hasInsurance,
                    trxId: localMatch.trxId,
                    syncFromLocal: true,
                  }),
                });
                if (syncRes.ok) {
                  const syncData = (await syncRes.json()) as {
                    participant?: ParticipantRecord;
                  };
                  if (syncData.participant) {
                    serverParticipants = [syncData.participant];
                  }
                }
              }
            }
            localStorage.removeItem(LEGACY_STORAGE_KEY);
          }
        } catch {
          // Non-blocking
        }
      }

      setParticipants(serverParticipants);
      setChangeRequests(serverChangeRequests);
    } catch {
      showToast('Gangguan jaringan saat memuat data pendaftaran dari server.', 'error');
    } finally {
      setLoadedUserId(targetUserId);
    }
  }, [
    authUserId,
    isAuthenticated,
    refreshSummaryStats,
    showToast,
    userAccount.email,
    userRole,
  ]);

  useEffect(() => {
    if (authLoading || !isAuthenticated || !authUserId) return;
    const timer = setTimeout(() => {
      void refreshServerData();
    }, 0);
    return () => clearTimeout(timer);
  }, [authLoading, isAuthenticated, authUserId, refreshServerData]);

  const normalizedAccountEmail = userAccount.email.trim().toLowerCase();
  const registeredParticipant =
    isAuthenticated && userRole === 'peserta' && normalizedAccountEmail
      ? participants.find(
          (p) => p.email.trim().toLowerCase() === normalizedAccountEmail
        ) || null
      : null;
  const hasRegisteredRace = Boolean(registeredParticipant);
  const dataLoading = Boolean(isAuthenticated && authUserId && loadedUserId !== authUserId);

  const activeParticipant = registeredParticipant || EMPTY_PARTICIPANT;

  const loginAccount = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        const msg = 'Konfigurasi Supabase belum tersedia.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }

      const emailCheck = validateEmailRules(email);
      if (!emailCheck.valid) {
        const msg = emailCheck.error || 'Format email tidak valid.';
        showToast(msg, 'warning');
        return { ok: false, error: msg };
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: emailCheck.normalizedEmail,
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
      account: UserAccount & { password: string; agreed?: boolean }
    ): Promise<AuthActionResult> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        const msg = 'Konfigurasi Supabase belum tersedia.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }

      const cleanName = account.fullName.trim();
      const cleanPhone = account.phone.trim();
      const emailCheck = validateEmailRules(account.email);
      if (!emailCheck.valid) {
        const msg = emailCheck.error || 'Alamat email tidak valid.';
        showToast(msg, 'warning');
        return { ok: false, error: msg };
      }

      try {
        const regRes = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: cleanName,
            email: emailCheck.normalizedEmail,
            phone: cleanPhone,
            password: account.password,
            agreed: account.agreed !== false,
          }),
        });

        const rawText = await regRes.text();
        let regData: { ok?: boolean; email?: string; error?: string } = {};
        try {
          regData = rawText ? (JSON.parse(rawText) as typeof regData) : {};
        } catch {
          regData = { error: `Respons server tidak valid (HTTP ${regRes.status}).` };
        }

        if (!regRes.ok || !regData.ok) {
          const msg = regData.error || 'Pendaftaran akun gagal divalidasi oleh server.';
          showToast(msg, 'error');
          return { ok: false, error: msg };
        }

        const targetEmail = regData.email || emailCheck.normalizedEmail;
        const { data: signInData, error: signInError } =
          await supabase.auth.signInWithPassword({
            email: targetEmail,
            password: account.password,
          });

        if (signInError || !signInData.user) {
          const translated = translateSupabaseAuthError(
            signInError?.message || 'Akun berhasil dibuat, silakan masuk di tab Masuk.'
          );
          showToast(translated, 'warning');
          return { ok: false, error: translated };
        }

        const resolved = await resolveUserFromSupabase(supabase, signInData.user);
        syncUserToParticipant(signInData.user, resolved);
        showToast(
          `Akun ${cleanName} aktif dan terdaftar. Silakan lanjut daftar lomba.`,
          'success'
        );
        return { ok: true, role: resolved.role, needsEmailConfirmation: false };
      } catch {
        const msg = 'Gangguan jaringan saat memvalidasi pendaftaran akun ke server.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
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
      const emailCheck = validateEmailRules(email);
      if (!emailCheck.valid) {
        const msg = emailCheck.error || 'Format email tidak valid.';
        showToast(msg, 'warning');
        return { ok: false, error: msg };
      }
      const { error } = await supabase.auth.resetPasswordForEmail(
        emailCheck.normalizedEmail,
        {
          redirectTo:
            typeof window !== 'undefined'
              ? `${window.location.origin}/reset-password`
              : undefined,
        }
      );
      if (error) {
        const translated = translateSupabaseAuthError(error.message);
        showToast(translated, 'error');
        return { ok: false, error: translated };
      }
      showToast(
        `Tautan atur ulang sandi dikirim ke ${emailCheck.normalizedEmail}.`,
        'success'
      );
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
    setUserAccount({ fullName: '', email: '', phone: '' });
    setParticipants([]);
    setChangeRequests([]);
    setIsPasswordRecovery(false);
    showToast('Anda telah keluar dari akun.', 'warning');
  }, [showToast]);

  const submitRegistration = useCallback(
    async (payload: {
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
    }): Promise<{ ok: boolean; participant?: ParticipantRecord; error?: string }> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        const msg = 'Konfigurasi Supabase belum tersedia.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }

      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const accessToken = sessionData.session?.access_token;
        if (!accessToken) {
          const msg = 'Sesi login Anda berakhir. Silakan masuk kembali.';
          showToast(msg, 'error');
          return { ok: false, error: msg };
        }

        const res = await fetch('/api/registrations', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify(payload),
        });

        const rawText = await res.text();
        let data: { ok?: boolean; participant?: ParticipantRecord; error?: string } = {};
        try {
          data = rawText ? (JSON.parse(rawText) as typeof data) : {};
        } catch {
          data = { error: `Respons server tidak valid (HTTP ${res.status}).` };
        }

        if (!res.ok || !data.participant) {
          const msg = data.error || 'Gagal menyimpan pendaftaran lomba ke server.';
          showToast(msg, 'error');
          if (data.participant) {
            const serverRec = data.participant;
            setParticipants((prev) => [
              serverRec,
              ...prev.filter(
                (p) =>
                  p.id !== serverRec.id &&
                  p.email.trim().toLowerCase() !== serverRec.email.trim().toLowerCase()
              ),
            ]);
          }
          return { ok: false, error: msg, participant: data.participant };
        }

        const newParticipant = data.participant;
        setParticipants((prev) => [
          newParticipant,
          ...prev.filter(
            (p) =>
              p.id !== newParticipant.id &&
              p.email.trim().toLowerCase() !== newParticipant.email.trim().toLowerCase()
          ),
        ]);
        setUserAccount({
          fullName: newParticipant.fullName,
          email: newParticipant.email,
          phone: newParticipant.phone,
        });
        setIsAuthenticated(true);
        void refreshSummaryStats();
        return { ok: true, participant: newParticipant };
      } catch {
        const msg = 'Terjadi gangguan jaringan saat mengirim pendaftaran ke server.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [refreshSummaryStats, showToast]
  );

  const resolvePaymentReview = useCallback(
    async (participantId: string, approve: boolean) => {
      if (userRole !== 'admin') {
        showToast('Hanya Admin yang dapat memverifikasi pembayaran peserta.', 'error');
        return;
      }

      const supabase = getSupabaseClient();
      if (!supabase) {
        showToast('Konfigurasi Supabase belum tersedia.', 'error');
        return;
      }

      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const accessToken = sessionData.session?.access_token;
        if (!accessToken) {
          showToast('Sesi login Admin berakhir. Silakan masuk ulang.', 'error');
          return;
        }

        const res = await fetch('/api/registrations', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            action: 'review_payment',
            participantId,
            approve,
          }),
        });
        const rawText = await res.text();
        let data: { ok?: boolean; participant?: ParticipantRecord; error?: string } = {};
        try {
          data = rawText ? (JSON.parse(rawText) as typeof data) : {};
        } catch {
          data = { error: `Respons server tidak valid (HTTP ${res.status}).` };
        }

        if (!res.ok || !data.participant) {
          showToast(data.error || 'Gagal memperbarui status pembayaran di server.', 'error');
          return;
        }

        const updated = data.participant;
        setParticipants((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        void refreshSummaryStats();
        showToast(
          approve
            ? `Pembayaran ${updated.fullName} disetujui (BIB ${updated.bib}) & E-Ticket QR diterbitkan.`
            : `Pembayaran ${updated.fullName} ditolak dan kuota peserta telah dilepas.`,
          approve ? 'success' : 'warning'
        );
      } catch {
        showToast('Gagal menghubungi server saat memverifikasi pembayaran.', 'error');
      }
    },
    [refreshSummaryStats, showToast, userRole]
  );

  const claimRacePackByToken = useCallback(
    async (
      tokenOrBib: string
    ): Promise<{ ok: boolean; message: string; participant?: ParticipantRecord }> => {
      if (userRole !== 'admin') {
        showToast('Hanya Admin yang dapat memverifikasi pengambilan Race Pack.', 'error');
        return { ok: false, message: 'Akses verifikasi khusus Admin.' };
      }

      const normalized = tokenOrBib.trim().toUpperCase();
      if (!normalized) {
        const msg = 'Masukkan Token QR atau Nomor BIB peserta.';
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
        const accessToken = sessionData.session?.access_token;
        if (!accessToken) {
          const msg = 'Sesi login Admin berakhir. Silakan masuk ulang.';
          showToast(msg, 'error');
          return { ok: false, message: msg };
        }

        const res = await fetch('/api/registrations', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            action: 'claim_racepack',
            tokenOrBib: normalized,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          participant?: ParticipantRecord;
          error?: string;
        };

        if (!res.ok || !data.participant) {
          const msg = data.error || 'Gagal mencatat penyerahan Race Pack.';
          showToast(msg, res.status === 404 ? 'error' : 'warning');
          return { ok: false, message: msg };
        }

        const updated = data.participant;
        setParticipants((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        void refreshSummaryStats();
        showToast(
          `Penyerahan Race Pack untuk ${updated.fullName} (${updated.bib}) berhasil dicatat!`,
          'success'
        );
        return {
          ok: true,
          message: 'Race Pack berhasil diserahkan.',
          participant: updated,
        };
      } catch {
        const msg = 'Gagal menghubungi server saat mencatat penyerahan Race Pack.';
        showToast(msg, 'error');
        return { ok: false, message: msg };
      }
    },
    [refreshSummaryStats, showToast, userRole]
  );

  const verifyAndClaimOwnRacePack = useCallback(
    async (scannedQr: string): Promise<{ ok: boolean; message: string }> => {
      if (!isAuthenticated || userRole !== 'peserta') {
        const msg = 'Silakan masuk menggunakan akun peserta terlebih dahulu.';
        showToast(msg, 'error');
        return { ok: false, message: msg };
      }
      if (!hasRegisteredRace || !activeParticipant.id) {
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
        void refreshSummaryStats();

        const successMsg = 'Pengambilan Race Pack Anda berhasil diverifikasi!';
        showToast(successMsg, 'success');
        return { ok: true, message: successMsg };
      } catch {
        const msg = 'Gagal menghubungi server verifikasi QR. Periksa koneksi internet Anda.';
        showToast(msg, 'error');
        return { ok: false, message: msg };
      }
    },
    [
      activeParticipant,
      hasRegisteredRace,
      isAuthenticated,
      refreshSummaryStats,
      showToast,
      userRole,
    ]
  );

  const submitChangeRequest = useCallback(
    async (
      field: 'jerseySize' | 'category',
      newValue: string
    ): Promise<{ ok: boolean; changeRequest?: DataChangeRequest; error?: string }> => {
      const current = activeParticipant;
      if (!hasRegisteredRace || !current.id) {
        const msg = 'Data kepesertaan tidak ditemukan.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }

      const supabase = getSupabaseClient();
      if (!supabase) {
        const msg = 'Konfigurasi Supabase belum tersedia.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }

      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const accessToken = sessionData.session?.access_token;
        if (!accessToken) {
          const msg = 'Sesi login Anda berakhir. Silakan masuk kembali.';
          showToast(msg, 'error');
          return { ok: false, error: msg };
        }

        const res = await fetch('/api/change-requests', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ field, newValue }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          changeRequest?: DataChangeRequest;
          error?: string;
        };
        if (!res.ok || !data.changeRequest) {
          const msg = data.error || 'Gagal mengirim pengajuan perubahan data.';
          showToast(msg, 'error');
          return { ok: false, error: msg };
        }
        const created = data.changeRequest;
        setChangeRequests((prev) => [created, ...prev]);
        showToast('Pengajuan perubahan data dikirim ke antrean Admin.', 'success');
        return { ok: true, changeRequest: created };
      } catch {
        const msg = 'Gagal menghubungi server saat mengirim pengajuan.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [activeParticipant, hasRegisteredRace, showToast]
  );

  const resolveChangeRequest = useCallback(
    async (requestId: string, approve: boolean) => {
      if (userRole !== 'admin') {
        showToast('Hanya Admin yang dapat memproses pengajuan perubahan data.', 'error');
        return;
      }
      const targetReq = changeRequests.find((r) => r.id === requestId);
      if (!targetReq) return;

      const supabase = getSupabaseClient();
      if (!supabase) {
        showToast('Konfigurasi Supabase belum tersedia.', 'error');
        return;
      }

      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const accessToken = sessionData.session?.access_token;
        if (!accessToken) {
          showToast('Sesi login Admin berakhir. Silakan masuk ulang.', 'error');
          return;
        }

        const res = await fetch('/api/change-requests', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ requestId, approve }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          changeRequest?: DataChangeRequest;
          participant?: ParticipantRecord | null;
          error?: string;
        };
        if (!res.ok || !data.changeRequest) {
          showToast(data.error || 'Gagal memproses pengajuan perubahan.', 'error');
          return;
        }
        const updatedReq = data.changeRequest;
        const updatedP = data.participant ?? null;
        setChangeRequests((prev) =>
          prev.map((r) => {
            if (r.id === requestId) return updatedReq;
            if (updatedP && updatedP.bib && r.participantId === updatedP.id) {
              return { ...r, bib: updatedP.bib };
            }
            return r;
          })
        );
        if (updatedP) {
          setParticipants((prev) =>
            prev.map((p) => (p.id === updatedP.id ? updatedP : p))
          );
        }
        void refreshSummaryStats();
        showToast(
          approve
            ? updatedP?.bib && targetReq.field === 'category'
              ? `Perubahan data ${targetReq.participantName} disetujui (BIB baru: ${updatedP.bib}).`
              : `Perubahan data ${targetReq.participantName} disetujui.`
            : `Pengajuan perubahan ${targetReq.participantName} ditolak.`,
          approve ? 'success' : 'warning'
        );
      } catch {
        showToast('Gagal menghubungi server saat memproses perubahan.', 'error');
      }
    },
    [changeRequests, refreshSummaryStats, showToast, userRole]
  );

  const isAdminSession = isAuthenticated && userRole === 'admin';
  const activeRecords = participants.filter((p) => p.status !== 'Ditolak');
  const count5k = activeRecords.filter((p) => p.category === '5k').length;
  const count10k = activeRecords.filter((p) => p.category === '10k').length;
  const pendingChangesList = changeRequests.filter((r) => r.status === 'Menunggu');

  const quotaTotal = 1500;
  const quota5kRemaining = isAdminSession
    ? Math.max(0, 1000 - count5k)
    : serverSummary.quota5kRemaining;
  const quota10kRemaining = isAdminSession
    ? Math.max(0, 500 - count10k)
    : serverSummary.quota10kRemaining;
  const quotaRemaining = quota5kRemaining + quota10kRemaining;

  const stats = {
    totalRegistered: isAdminSession
      ? activeRecords.length
      : serverSummary.totalRegistered,
    quotaTotal,
    quotaRemaining,
    quota5kRemaining,
    quota10kRemaining,
    verifiedCount: isAdminSession
      ? participants.filter((p) => p.status === 'Terverifikasi').length
      : serverSummary.verifiedCount,
    pendingPaymentCount: isAdminSession
      ? participants.filter(
          (p) => p.status === 'Perlu Pemeriksaan' || p.status === 'Menunggu Pembayaran'
        ).length
      : serverSummary.pendingPaymentCount,
    claimedRacePackCount: isAdminSession
      ? participants.filter((p) => p.racePackClaimed).length
      : serverSummary.claimedRacePackCount,
    pendingChangesCount: pendingChangesList.length,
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
        dataLoading,
        authUserId,
        isPasswordRecovery,
        stats,
        loginAccount,
        registerAccount,
        resetPassword,
        updateAccountPassword,
        clearPasswordRecovery,
        logoutAccount,
        refreshServerData,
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

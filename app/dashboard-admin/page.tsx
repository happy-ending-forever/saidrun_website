'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import {
  Users,
  ReceiptText,
  ScanLine,
  RefreshCw,
  Download,
  Search,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  LogIn,
  LogOut,
  Loader2,
  Mail,
  Send,
  CalendarClock,
  QrCode,
  Upload,
  Images,
  Trash2,
  X,
} from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import { PortalLoadingScreen } from '@/components/PortalLoadingScreen';
import {
  STITCH_IMAGES,
  CATEGORY_LABELS,
  TIER_LABELS,
  getCategoryUpgradeFee,
  formatRupiah,
  type DocumentationPhoto,
} from '@/lib/saidrun-constants';
import { useSaidRun } from '@/lib/saidrun-store';
import { getSupabaseClient } from '@/lib/supabase';

type AdminTab =
  | 'peserta'
  | 'pembayaran'
  | 'racepack'
  | 'perubahan'
  | 'email'
  | 'dokumentasi';

interface ReminderRecipient {
  email: string;
  name: string;
}

interface ReminderCampaignLog {
  id: string;
  subject: string;
  sendMode: 'now' | 'schedule';
  scheduledAt: string | null;
  sentCount: number;
  failedCount: number;
  createdAt: string;
}

export default function DashboardAdminPage() {
  const router = useRouter();
  const {
    participants,
    changeRequests,
    stats,
    isAuthenticated,
    authLoading,
    dataLoading,
    userRole,
    userAccount,
    logoutAccount,
    refreshServerData,
    resolvePaymentReview,
    claimRacePackByToken,
    resolveChangeRequest,
    showToast,
  } = useSaidRun();

  const [activeTab, setActiveTab] = useState<AdminTab>('peserta');
  const [searchQuery, setSearchQuery] = useState('');
  const [qrInput, setQrInput] = useState('SR26-QR-5K0142');
  const [refreshingQueue, setRefreshingQueue] = useState(false);
  const [processingActionId, setProcessingActionId] = useState<string | null>(null);

  // Email reminder state
  const [recipients, setRecipients] = useState<ReminderRecipient[]>([]);
  const [recipientsLoaded, setRecipientsLoaded] = useState(false);
  const [loadingRecipients, setLoadingRecipients] = useState(false);
  const [senderDisplay, setSenderDisplay] = useState('PANITIA SAID RUN');
  const [emailSubject, setEmailSubject] = useState(
    'Pengingat Pengambilan Race Pack — SAID RUN 2026'
  );
  const [emailMessage, setEmailMessage] = useState(
    'Halo Pelari SAID RUN 2026!\n\nJangan lupa untuk mengambil Race Pack Anda pada 19 September 2026 pukul 09.00 – 17.00 WIB di Graha UIN Raden Mas Said Surakarta.\n\nHarap membawa E-Ticket QR dan kartu identitas (KTP/KTM) asli.\n\nSampai jumpa di garis start!'
  );
  const [sendMode, setSendMode] = useState<'now' | 'schedule'>('now');
  const [scheduleDate, setScheduleDate] = useState(() => {
    const next = new Date(Date.now() + 3600_000);
    const yyyy = next.getFullYear();
    const mm = String(next.getMonth() + 1).padStart(2, '0');
    const dd = String(next.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  });
  const [scheduleTime, setScheduleTime] = useState(() => {
    const next = new Date(Date.now() + 3600_000);
    return `${String(next.getHours()).padStart(2, '0')}:${String(next.getMinutes()).padStart(2, '0')}`;
  });
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [campaignLogs, setCampaignLogs] = useState<ReminderCampaignLog[]>([]);

  // Official Booth Race Pack QR state
  const [boothQrPayload, setBoothQrPayload] = useState<string | null>(null);
  const [loadingBoothQr, setLoadingBoothQr] = useState(false);
  const [boothQrError, setBoothQrError] = useState<string | null>(null);
  const boothQrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const loadBoothQr = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setLoadingBoothQr(true);
    setBoothQrError(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        setBoothQrError('Sesi login admin berakhir. Silakan login ulang.');
        return;
      }

      const res = await fetch('/api/racepack/verify', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const rawText = await res.text();
      let data: { qrPayload?: string; error?: string } = {};
      try {
        data = rawText ? (JSON.parse(rawText) as typeof data) : {};
      } catch {
        data = { error: `Respons server tidak valid (HTTP ${res.status}).` };
      }

      if (!res.ok || !data.qrPayload) {
        setBoothQrError(data.error || 'Gagal memuat QR Code resmi panitia.');
        return;
      }
      setBoothQrPayload(data.qrPayload);
    } catch {
      setBoothQrError('Gagal menghubungi server untuk membuat QR Code panitia.');
    } finally {
      setLoadingBoothQr(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated || userRole !== 'admin' || activeTab !== 'racepack' || boothQrPayload) {
      return;
    }
    const timer = setTimeout(() => {
      void loadBoothQr();
    }, 0);
    return () => clearTimeout(timer);
  }, [isAuthenticated, userRole, activeTab, boothQrPayload, loadBoothQr]);

  useEffect(() => {
    if (activeTab !== 'racepack' || !boothQrPayload || !boothQrCanvasRef.current) {
      return;
    }
    QRCode.toCanvas(
      boothQrCanvasRef.current,
      boothQrPayload,
      {
        width: 220,
        margin: 2,
        color: {
          dark: '#111C2D',
          light: '#FFFFFF',
        },
      },
      (err) => {
        if (err) {
          setBoothQrError('Gagal merender gambar QR Code di browser.');
        }
      }
    );
  }, [boothQrPayload, activeTab]);

  const handleDownloadBoothQr = () => {
    if (!boothQrCanvasRef.current) return;
    const dataUrl = boothQrCanvasRef.current.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = 'QR-Panitia-RacePack-SAIDRUN2026.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('QR Code resmi Panitia berhasil diunduh (PNG).', 'success');
  };

  // Upload Dokumentasi state
  const [docBib, setDocBib] = useState('5K-0142');
  const [docParticipantEmail, setDocParticipantEmail] = useState('');
  const [selectedDocFiles, setSelectedDocFiles] = useState<
    { id: string; file: File; previewUrl: string }[]
  >([]);
  const [uploadingDocs, setUploadingDocs] = useState(false);
  const [docUploadError, setDocUploadError] = useState<string | null>(null);
  const [uploadedDocs, setUploadedDocs] = useState<DocumentationPhoto[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [docsLoaded, setDocsLoaded] = useState(false);
  const [deletingDocPath, setDeletingDocPath] = useState<string | null>(null);
  const docFileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync verified participant email -> BIB mapping to server on Admin load
  useEffect(() => {
    if (!isAuthenticated || userRole !== 'admin') return;
    const entries = participants
      .filter((p) => p.status === 'Terverifikasi' && p.bib && p.email)
      .map((p) => ({ email: p.email, bib: p.bib as string }));
    if (entries.length === 0) return;

    const timer = setTimeout(() => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      void supabase.auth.getSession().then(({ data }) => {
        const token = data.session?.access_token;
        if (!token) return;
        void fetch('/api/admin/participant-bib', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ entries }),
        }).catch(() => undefined);
      });
    }, 0);

    return () => clearTimeout(timer);
  }, [isAuthenticated, userRole, participants]);

  useEffect(() => {
    if (!isAuthenticated || userRole !== 'admin') return;
    if (
      activeTab === 'pembayaran' ||
      activeTab === 'peserta' ||
      activeTab === 'perubahan' ||
      activeTab === 'racepack'
    ) {
      const timer = setTimeout(() => {
        void refreshServerData();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [activeTab, isAuthenticated, userRole, refreshServerData]);

  const loadDocumentationPhotos = useCallback(
    async (silent = false) => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      setLoadingDocs(true);
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;
        if (!token) return;

        const res = await fetch('/api/documentation', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const rawText = await res.text();
        let data: { photos?: DocumentationPhoto[]; error?: string } = {};
        try {
          data = rawText ? (JSON.parse(rawText) as typeof data) : {};
        } catch {
          data = { error: `Respons server tidak valid (HTTP ${res.status}).` };
        }

        if (!res.ok) {
          if (!silent) {
            showToast(data.error || 'Gagal memuat foto dokumentasi.', 'error');
          }
          return;
        }
        setUploadedDocs(Array.isArray(data.photos) ? data.photos : []);
        setDocsLoaded(true);
      } catch {
        if (!silent) {
          showToast('Gagal menghubungi server untuk memuat foto dokumentasi.', 'error');
        }
      } finally {
        setLoadingDocs(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (!isAuthenticated || userRole !== 'admin' || activeTab !== 'dokumentasi' || docsLoaded) {
      return;
    }
    const timer = setTimeout(() => {
      void loadDocumentationPhotos(true);
    }, 0);
    return () => clearTimeout(timer);
  }, [isAuthenticated, userRole, activeTab, docsLoaded, loadDocumentationPhotos]);

  const handleSelectDocFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const added = Array.from(fileList).map((file, idx) => ({
      id: `${Date.now()}-${idx}-${file.name}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }));

    setSelectedDocFiles((prev) => [...prev, ...added].slice(0, 20));
    setDocUploadError(null);
    if (docFileInputRef.current) {
      docFileInputRef.current.value = '';
    }
  };

  const handleRemoveSelectedDocFile = (id: string) => {
    setSelectedDocFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((f) => f.id !== id);
    });
  };

  const handleUploadDocumentation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadingDocs) return;

    const cleanBib = docBib.trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9-]{1,23}$/.test(cleanBib)) {
      const msg = 'Nomor BIB tidak valid. Contoh format: 5K-0142 atau 10K-0089.';
      setDocUploadError(msg);
      showToast(msg, 'warning');
      return;
    }

    if (selectedDocFiles.length === 0) {
      const msg = 'Pilih minimal satu foto dokumentasi untuk diupload.';
      setDocUploadError(msg);
      showToast(msg, 'warning');
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      showToast('Konfigurasi Supabase belum tersedia.', 'error');
      return;
    }

    setUploadingDocs(true);
    setDocUploadError(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        const msg = 'Sesi login admin berakhir. Silakan login ulang.';
        setDocUploadError(msg);
        showToast(msg, 'error');
        return;
      }

      const matched = participants.find(
        (p) => p.bib && p.bib.trim().toUpperCase() === cleanBib
      );
      const targetEmail = docParticipantEmail.trim() || matched?.email || '';

      const formData = new FormData();
      formData.append('bib', cleanBib);
      if (targetEmail) {
        formData.append('participantEmail', targetEmail);
      }
      if (matched?.fullName) {
        formData.append('runnerName', matched.fullName);
      }
      for (const item of selectedDocFiles) {
        formData.append('files', item.file);
      }

      const res = await fetch('/api/documentation', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const rawText = await res.text();
      let data: {
        ok?: boolean;
        uploadedCount?: number;
        error?: string;
      } = {};
      try {
        data = rawText ? (JSON.parse(rawText) as typeof data) : {};
      } catch {
        data = { error: `Respons server tidak valid (HTTP ${res.status}).` };
      }

      if (!res.ok || !data.ok) {
        const msg = data.error || 'Gagal mengupload foto dokumentasi.';
        setDocUploadError(msg);
        showToast(msg, 'error');
        return;
      }

      selectedDocFiles.forEach((f) => URL.revokeObjectURL(f.previewUrl));
      setSelectedDocFiles([]);
      showToast(
        `${data.uploadedCount || 1} foto dokumentasi untuk BIB ${cleanBib} berhasil diupload!`,
        'success'
      );
      await loadDocumentationPhotos(true);
    } catch {
      const msg = 'Terjadi gangguan jaringan saat mengupload foto dokumentasi.';
      setDocUploadError(msg);
      showToast(msg, 'error');
    } finally {
      setUploadingDocs(false);
    }
  };

  const handleDeleteDocumentation = async (photoPath: string) => {
    if (deletingDocPath) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    setDeletingDocPath(photoPath);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) return;

      const res = await fetch('/api/documentation', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ path: photoPath }),
      });

      if (!res.ok) {
        showToast('Gagal menghapus foto dokumentasi.', 'error');
        return;
      }

      setUploadedDocs((prev) => prev.filter((item) => item.path !== photoPath));
      showToast('Foto dokumentasi berhasil dihapus.', 'success');
    } catch {
      showToast('Terjadi kesalahan saat menghapus foto.', 'error');
    } finally {
      setDeletingDocPath(null);
    }
  };

  const loadRecipients = useCallback(
    async (silent = false) => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      setLoadingRecipients(true);
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;
        if (!token) return;

        const res = await fetch('/api/admin/reminders', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const rawText = await res.text();
        let data: {
          recipients?: ReminderRecipient[];
          senderEmail?: string;
          senderName?: string;
          error?: string;
        } = {};
        try {
          data = rawText ? (JSON.parse(rawText) as typeof data) : {};
        } catch {
          data = { error: `Respons server tidak valid (HTTP ${res.status}).` };
        }

        if (!res.ok) {
          if (!silent) {
            showToast(data.error || 'Gagal memuat daftar email terdaftar.', 'error');
          }
          return;
        }

        setRecipients(Array.isArray(data.recipients) ? data.recipients : []);
        if (data.senderEmail && data.senderName) {
          setSenderDisplay(`${data.senderName} <${data.senderEmail}>`);
        }
        setRecipientsLoaded(true);
      } catch {
        if (!silent) {
          showToast('Gagal menghubungi server untuk memuat daftar email.', 'error');
        }
      } finally {
        setLoadingRecipients(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (!isAuthenticated || userRole !== 'admin' || activeTab !== 'email' || recipientsLoaded) {
      return;
    }
    const timer = setTimeout(() => {
      void loadRecipients(true);
    }, 0);
    return () => clearTimeout(timer);
  }, [isAuthenticated, userRole, activeTab, recipientsLoaded, loadRecipients]);

  const handleSendReminderEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sendingEmail) return;

    const cleanSubject = emailSubject.trim();
    const cleanMessage = emailMessage.trim();
    if (cleanSubject.length < 3) {
      showToast('Subjek email minimal 3 karakter.', 'warning');
      return;
    }
    if (cleanMessage.length < 5) {
      showToast('Isi pesan pengingat wajib diisi.', 'warning');
      return;
    }

    let scheduledIso: string | undefined;
    if (sendMode === 'schedule') {
      if (!scheduleDate || !scheduleTime) {
        showToast('Pilih tanggal dan waktu penjadwalan terlebih dahulu.', 'warning');
        return;
      }
      const combined = new Date(`${scheduleDate}T${scheduleTime}:00`);
      if (Number.isNaN(combined.getTime())) {
        showToast('Format tanggal atau waktu tidak valid.', 'error');
        return;
      }
      if (combined.getTime() <= Date.now() + 60_000) {
        showToast('Waktu penjadwalan harus minimal 1 menit ke depan.', 'warning');
        return;
      }
      scheduledIso = combined.toISOString();
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      showToast('Konfigurasi Supabase belum tersedia.', 'error');
      return;
    }

    setSendingEmail(true);
    setEmailError(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        const msg = 'Sesi login admin berakhir. Silakan login ulang.';
        setEmailError(msg);
        showToast(msg, 'error');
        return;
      }

      const res = await fetch('/api/admin/reminders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          subject: cleanSubject,
          message: cleanMessage,
          sendMode,
          scheduledAt: scheduledIso,
        }),
      });

      const rawText = await res.text();
      let data: {
        ok?: boolean;
        error?: string;
        sentCount?: number;
        failedCount?: number;
        sendMode?: 'now' | 'schedule';
        scheduledAt?: string | null;
      } = {};

      try {
        data = rawText ? (JSON.parse(rawText) as typeof data) : {};
      } catch {
        data = {
          error: `Server mengembalikan respons non-JSON (HTTP ${res.status}). Pastikan server sudah dimuat ulang dan konfigurasi tersedia.`,
        };
      }

      if (!res.ok || !data.ok) {
        const msg = data.error || `Gagal mengirim email pengingat (HTTP ${res.status}).`;
        setEmailError(msg);
        showToast(msg, 'error');
        return;
      }

      const sent = data.sentCount || 0;
      const failed = data.failedCount || 0;
      const logEntry: ReminderCampaignLog = {
        id: `rem-${Date.now()}`,
        subject: cleanSubject,
        sendMode,
        scheduledAt: data.scheduledAt || null,
        sentCount: sent,
        failedCount: failed,
        createdAt: new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      setCampaignLogs((prev) => [logEntry, ...prev]);

      if (sendMode === 'schedule') {
        showToast(
          `Pengingat dijadwalkan untuk ${sent} email terdaftar (${scheduleDate} ${scheduleTime}).`,
          'success'
        );
      } else {
        showToast(
          failed > 0
            ? `Terkirim ke ${sent} email (${failed} gagal).`
            : `Email pengingat berhasil dikirim ke ${sent} email terdaftar!`,
          failed > 0 ? 'warning' : 'success'
        );
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? `Gagal mengirim email: ${err.message}`
          : 'Terjadi kesalahan jaringan saat menghubungi server aplikasi.';
      setEmailError(msg);
      showToast(msg, 'error');
    } finally {
      setSendingEmail(false);
    }
  };

  const pendingPayments = participants.filter(
    (p) => p.status === 'Perlu Pemeriksaan' || p.status === 'Menunggu Pembayaran'
  );
  const pendingChanges = changeRequests.filter((r) => r.status === 'Menunggu');

  const filteredParticipants = participants.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      p.fullName.toLowerCase().includes(q) ||
      (p.bib && p.bib.toLowerCase().includes(q)) ||
      p.identityNumber.toLowerCase().includes(q) ||
      p.trxId.toLowerCase().includes(q)
    );
  });

  // Lookup participant for QR Check-in tab
  const normalizedQr = qrInput.trim().toUpperCase();
  const scannedParticipant = participants.find(
    (p) =>
      (p.token && p.token.toUpperCase() === normalizedQr) ||
      (p.bib && p.bib.toUpperCase() === normalizedQr)
  );

  const handleExportCsv = () => {
    const header = ['BIB', 'Nama Lengkap', 'Email', 'Kategori', 'Peserta', 'Jersey', 'Status', 'Race Pack'];
    const rows = participants.map((p) => [
      p.bib || '-',
      `"${p.fullName}"`,
      p.email,
      CATEGORY_LABELS[p.category],
      TIER_LABELS[p.tier],
      p.jerseySize,
      p.status,
      p.racePackClaimed ? 'Sudah Diambil' : 'Belum Diambil',
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'peserta-saidrun-2026.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Data peserta berhasil diekspor ke CSV.', 'success');
  };

  const navItems: {
    id: AdminTab;
    label: string;
    mobileLabel: string;
    badge?: number;
    badgeTone?: 'warning' | 'neutral';
    icon: React.ReactNode;
  }[] = [
    {
      id: 'peserta',
      label: 'Data Peserta',
      mobileLabel: 'Peserta',
      icon: <Users className="w-5 h-5 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'pembayaran',
      label: 'Verifikasi Pembayaran',
      mobileLabel: `Bayar (${pendingPayments.length})`,
      badge: pendingPayments.length,
      badgeTone: 'warning',
      icon: <ReceiptText className="w-5 h-5 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'racepack',
      label: 'Check-in Race Pack',
      mobileLabel: 'Scan QR',
      icon: <ScanLine className="w-5 h-5 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'perubahan',
      label: 'Perubahan Data',
      mobileLabel: `Ubah (${pendingChanges.length})`,
      badge: pendingChanges.length,
      badgeTone: 'neutral',
      icon: <RefreshCw className="w-5 h-5 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'email',
      label: 'Pengingat Email',
      mobileLabel: 'Email',
      icon: <Mail className="w-5 h-5 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'dokumentasi',
      label: 'Upload Dokumentasi',
      mobileLabel: 'Foto BIB',
      icon: <Images className="w-5 h-5 shrink-0" aria-hidden="true" />,
    },
  ];

  if (authLoading || dataLoading) {
    return (
      <PortalLoadingScreen
        title="Memuat Portal Admin"
        description="Sedang memverifikasi sesi Admin dan memuat antrean data peserta SAID RUN 2026..."
      />
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-surface text-light-on-surface p-gutter-md">
        <div className="w-full max-w-md bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-lg flex flex-col gap-gutter-md text-center">
          <div className="w-12 h-12 rounded-full bg-light-surface-container-low text-light-primary flex items-center justify-center mx-auto">
            <LogIn className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Masuk Portal Admin
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Halaman ini khusus untuk Panitia / Admin terdaftar. Silakan masuk menggunakan akun
            admin yang telah didaftarkan di sistem.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <Link
              href="/masuk-daftar"
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Masuk Akun Admin</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center justify-center px-4 py-2.5 rounded bg-light-surface-container-low text-light-on-surface border border-light-outline-variant font-label text-label-lg"
            >
              Beranda
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (userRole !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-surface text-light-on-surface p-gutter-md">
        <div className="w-full max-w-md bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-lg flex flex-col gap-gutter-md text-center">
          <div className="w-12 h-12 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Akses Khusus Admin
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Akun <strong className="text-light-on-surface">{userAccount.email}</strong> terdaftar
            sebagai <strong>Peserta</strong>, bukan Admin. Silakan kembali ke Portal Peserta atau
            masuk menggunakan akun Admin.
          </p>
          <div className="flex flex-col gap-2 pt-2">
            <Link
              href="/dashboard-peserta"
              className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
            >
              Kembali ke Portal Peserta
            </Link>
            <button
              type="button"
              onClick={async () => {
                await logoutAccount();
                router.push('/masuk-daftar');
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-surface-container-low text-light-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Keluar &amp; Ganti ke Akun Admin</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface text-light-on-surface">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 bg-light-inverse-surface text-light-inverse-on-surface min-h-screen flex-col justify-between p-gutter-md shrink-0">
        <div className="flex flex-col gap-gutter-lg">
          <Link href="/" className="flex items-center gap-gutter-sm px-2 pt-2">
            <div className="relative w-9 h-9 rounded bg-light-surface-container-lowest p-0.5 overflow-hidden shrink-0">
              <SafeImage
                src={STITCH_IMAGES.logo}
                alt="Logo SAID RUN 2026"
                fill
                sizes="36px"
                className="object-contain"
              />
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-light-inverse-on-surface leading-none">
                SAID RUN Admin
              </span>
              <span className="font-label text-label-sm text-light-inverse-primary">
                Tim Kepesertaan
              </span>
            </div>
          </Link>

          <nav className="flex flex-col gap-gutter-xs" aria-label="Menu admin">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded font-label text-label-lg text-left transition-colors duration-100 ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-inverse-on-surface hover:bg-light-surface-container-lowest/10'
                  }`}
                >
                  <span className="flex items-center gap-gutter-sm">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={`px-2 py-0.5 rounded-full font-mono text-label-sm tabular-nums ${
                        item.badgeTone === 'warning'
                          ? 'bg-warning-container text-on-warning-container'
                          : 'bg-light-surface-container text-light-on-surface'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-gutter-sm rounded-lg bg-light-surface-container-lowest/10 flex flex-col gap-gutter-xs">
          <span className="font-title text-title-md text-light-inverse-on-surface truncate">
            {userAccount.fullName}
          </span>
          <span className="font-mono text-label-sm text-light-inverse-primary truncate">
            {userAccount.email}
          </span>
          <div className="flex items-center justify-between gap-2 pt-1">
            <Link
              href="/"
              className="font-label text-label-sm text-light-inverse-on-surface/80 hover:underline"
            >
              Beranda
            </Link>
            <button
              type="button"
              onClick={async () => {
                await logoutAccount();
                router.push('/masuk-daftar');
              }}
              className="inline-flex items-center gap-1 font-label text-label-sm text-light-inverse-primary hover:underline"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile App Bar */}
      <header className="lg:hidden bg-light-inverse-surface text-light-inverse-on-surface px-gutter-md py-gutter-sm sm:py-gutter-md flex flex-col gap-gutter-sm sm:gap-gutter-md">
        <div className="flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2 sm:gap-gutter-sm min-w-0">
            <div className="relative w-8 h-8 sm:w-9 sm:h-9 rounded bg-light-surface-container-lowest p-0.5 overflow-hidden shrink-0">
              <SafeImage
                src={STITCH_IMAGES.logo}
                alt="Logo SAID RUN 2026"
                fill
                sizes="36px"
                className="object-contain"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-[15px] sm:text-title-md text-light-inverse-on-surface leading-tight truncate">
                SAID RUN Admin
              </span>
              <span className="font-label text-[11px] sm:text-label-sm text-light-inverse-primary truncate">
                Tim Kepesertaan
              </span>
            </div>
          </Link>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('email')}
              aria-label="Kirim pengingat email"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-light-surface-container-lowest/15 text-light-inverse-on-surface font-label text-label-sm shrink-0 whitespace-nowrap"
            >
              <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Email</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded bg-light-primary text-light-on-primary font-label text-label-sm shrink-0 whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Ekspor</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await logoutAccount();
                router.push('/masuk-daftar');
              }}
              aria-label="Keluar dari akun admin"
              className="p-1.5 rounded border border-light-inverse-on-surface/20 text-light-inverse-on-surface hover:bg-light-surface-container-lowest/10"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <nav
          className="grid grid-cols-3 sm:grid-cols-6 gap-1 sm:gap-gutter-xs pt-gutter-sm border-t border-light-inverse-on-surface/10"
          aria-label="Menu admin seluler"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-1 sm:px-2 py-2 rounded font-label text-[11px] sm:text-label-sm leading-tight text-center ${
                  active
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-inverse-on-surface'
                }`}
              >
                {item.mobileLabel}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="hidden lg:flex h-16 bg-light-surface-container-lowest border-b border-light-outline-variant/60 px-gutter-xl items-center justify-between gap-gutter-md">
          <h1 className="font-headline text-title-lg text-light-on-surface">
            Operasional &amp; Statistik SAID RUN 2026
          </h1>
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => setActiveTab('email')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-surface-container-low text-light-primary border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container whitespace-nowrap"
            >
              <Mail className="w-4 h-4" aria-hidden="true" />
              <span>Kirim Pengingat Email</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container whitespace-nowrap"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Ekspor CSV Peserta</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-gutter-md lg:p-gutter-xl flex flex-col gap-gutter-lg lg:gap-gutter-xl">
          {/* Top KPI Row */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-sm lg:gap-gutter-md">
            <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-sm sm:p-gutter-md flex flex-col gap-gutter-xs min-w-0">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Total Pendaftar
              </span>
              <span className="font-mono text-title-md sm:text-mono-lg text-light-on-surface tabular-nums break-words">
                {stats.totalRegistered.toLocaleString('id-ID')} / 1.500
              </span>
            </article>
            <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-sm sm:p-gutter-md flex flex-col gap-gutter-xs min-w-0">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Terverifikasi
              </span>
              <span className="font-mono text-title-md sm:text-mono-lg text-light-primary tabular-nums break-words">
                {stats.verifiedCount.toLocaleString('id-ID')}
              </span>
            </article>
            <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-sm sm:p-gutter-md flex flex-col gap-gutter-xs min-w-0">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Perlu Pemeriksaan
              </span>
              <span className="font-mono text-title-md sm:text-mono-lg text-light-secondary tabular-nums break-words">
                {pendingPayments.length} Transaksi
              </span>
            </article>
            <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-sm sm:p-gutter-md flex flex-col gap-gutter-xs min-w-0">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Race Pack Diambil
              </span>
              <span className="font-mono text-title-md sm:text-mono-lg text-light-on-surface tabular-nums break-words">
                {stats.claimedRacePackCount} / {stats.verifiedCount.toLocaleString('id-ID')}
              </span>
            </article>
          </section>

          {/* TAB 1: Data Peserta */}
          {activeTab === 'peserta' && (
            <section className="flex flex-col gap-gutter-md">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
                <h2 className="font-headline text-title-lg lg:text-headline-md text-light-on-surface">
                  Daftar Peserta Terdaftar
                </h2>
                <div className="relative w-full sm:w-72">
                  <Search
                    className="w-5 h-5 absolute left-3 top-2.5 text-light-outline pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama, BIB, atau NIM..."
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-3.5 py-2 font-body text-body-md text-light-on-surface"
                  />
                </div>
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block w-full bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant/60">
                    <tr>
                      <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                        BIB
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                        Nama Peserta
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                        Kategori
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                        Jersey
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                        Status
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                        Race Pack
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant/40">
                    {filteredParticipants.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-8 text-center font-body text-body-md text-light-on-surface-variant"
                        >
                          Tidak ada peserta yang cocok dengan kata kunci &ldquo;{searchQuery}&rdquo;.
                        </td>
                      </tr>
                    ) : (
                      filteredParticipants.map((p) => (
                        <tr key={p.id} className="hover:bg-light-surface-container-low/60">
                          <td className="px-4 py-3.5 font-mono text-mono-md text-light-on-surface tabular-nums">
                            {p.bib || '—'}
                          </td>
                          <td className="px-4 py-3.5 font-body text-body-md text-light-on-surface">
                            {p.fullName}
                          </td>
                          <td className="px-4 py-3.5 font-body text-body-md text-light-on-surface-variant">
                            {TIER_LABELS[p.tier]} • {CATEGORY_LABELS[p.category]}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-mono-md text-light-on-surface">
                            {p.jerseySize}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-label text-label-sm whitespace-nowrap ${
                                p.status === 'Terverifikasi'
                                  ? 'bg-success-container text-on-success-container'
                                  : p.status === 'Ditolak'
                                  ? 'bg-light-error-container text-light-on-error-container'
                                  : 'bg-warning-container text-on-warning-container'
                              }`}
                            >
                              {p.status}
                            </span>
                          </td>
                          <td
                            className={`px-4 py-3.5 font-body text-body-md ${
                              p.racePackClaimed
                                ? 'text-light-primary font-semibold'
                                : 'text-light-on-surface-variant'
                            }`}
                          >
                            {p.status !== 'Terverifikasi'
                              ? '—'
                              : p.racePackClaimed
                              ? 'Sudah Diambil'
                              : 'Belum Diambil'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List */}
              <div className="md:hidden flex flex-col gap-gutter-sm">
                {filteredParticipants.length === 0 ? (
                  <div className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-lg text-center font-body text-body-md text-light-on-surface-variant">
                    Tidak ada peserta yang cocok dengan kata kunci &ldquo;{searchQuery}&rdquo;.
                  </div>
                ) : (
                  filteredParticipants.map((p) => (
                    <article
                      key={p.id}
                      className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md flex flex-col gap-gutter-xs min-w-0"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-mono-md text-light-primary tabular-nums">
                          {p.bib || '—'}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                            p.status === 'Terverifikasi'
                              ? 'bg-success-container text-on-success-container'
                              : p.status === 'Ditolak'
                              ? 'bg-light-error-container text-light-on-error-container'
                              : 'bg-warning-container text-on-warning-container'
                          }`}
                        >
                          {p.status}
                        </span>
                      </div>
                      <h3 className="font-title text-title-md text-light-on-surface break-words">
                        {p.fullName}
                      </h3>
                      <p className="font-body text-body-md text-light-on-surface-variant break-words">
                        {TIER_LABELS[p.tier]} • {CATEGORY_LABELS[p.category]} • Jersey {p.jerseySize}{' '}
                        •{' '}
                        {p.status === 'Terverifikasi'
                          ? p.racePackClaimed
                            ? 'Sudah Diambil'
                            : 'Belum Diambil'
                          : p.trxId}
                      </p>
                    </article>
                  ))
                )}
              </div>
            </section>
          )}

          {/* TAB 2: Pembayaran Bermasalah */}
          {activeTab === 'pembayaran' && (
            <section className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <h2 className="font-headline text-title-lg lg:text-headline-md text-light-on-surface">
                  Antrean Pembayaran Perlu Pemeriksaan
                </h2>
                <button
                  type="button"
                  disabled={refreshingQueue}
                  onClick={async () => {
                    setRefreshingQueue(true);
                    try {
                      await refreshServerData();
                      showToast('Antrean pembayaran diperbarui dari server.', 'success');
                    } finally {
                      setRefreshingQueue(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-low text-light-primary border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${refreshingQueue ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Muat Ulang Antrean</span>
                </button>
              </div>
              {pendingPayments.length === 0 ? (
                <div className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-lg sm:p-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
                  Seluruh antrean pembayaran telah diperiksa. Tidak ada transaksi bermasalah saat
                  ini.
                </div>
              ) : (
                pendingPayments.map((p) => {
                  const isBusy = processingActionId === p.id;
                  return (
                    <article
                      key={p.id}
                      className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md lg:p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-md min-w-0"
                    >
                      <div className="flex flex-col gap-gutter-xs min-w-0">
                        <div className="flex flex-wrap items-center gap-gutter-sm">
                          <span className="font-title text-title-md text-light-on-surface">
                            {p.fullName} ({TIER_LABELS[p.tier]} • {p.category.toUpperCase()})
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
                            {p.paymentNote || 'Perlu Verifikasi Manual'}
                          </span>
                        </div>
                        <p className="font-mono text-mono-md text-light-on-surface-variant tabular-nums break-words">
                          ID: {p.trxId} • Email: {p.email} • Tagihan {formatRupiah(p.totalAmount)} •
                          Terbaca {formatRupiah(p.paidAmount)}
                        </p>
                      </div>
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setProcessingActionId(p.id);
                            try {
                              await resolvePaymentReview(p.id, false);
                            } finally {
                              setProcessingActionId(null);
                            }
                          }}
                          className="flex-1 md:flex-none px-4 py-2 rounded bg-light-error-container text-light-on-error-container font-label text-label-sm lg:text-label-lg hover:opacity-90 disabled:opacity-60 text-center sm:whitespace-nowrap"
                        >
                          Tolak &amp; Lepas Kuota
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setProcessingActionId(p.id);
                            try {
                              await resolvePaymentReview(p.id, true);
                            } finally {
                              setProcessingActionId(null);
                            }
                          }}
                          className="flex-1 md:flex-none px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-sm lg:text-label-lg hover:bg-light-primary-container disabled:opacity-60 text-center sm:whitespace-nowrap"
                        >
                          {isBusy ? 'Memproses...' : 'Setujui & Terbitkan Tiket'}
                        </button>
                      </div>
                    </article>
                  );
                })
              )}
            </section>
          )}

          {/* TAB 3: Check-in Race Pack QR */}
          {activeTab === 'racepack' && (
            <section className="flex flex-col gap-gutter-lg">
              <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col md:flex-row items-center gap-gutter-lg min-w-0">
                <div className="shrink-0 flex flex-col items-center gap-2 p-gutter-md rounded-xl bg-light-surface-container-low border border-light-outline-variant/60">
                  {loadingBoothQr ? (
                    <div className="w-[220px] h-[220px] flex flex-col items-center justify-center gap-2 text-light-on-surface-variant">
                      <Loader2 className="w-7 h-7 animate-spin text-light-primary" aria-hidden="true" />
                      <span className="font-body text-label-sm">Menyiapkan QR Panitia...</span>
                    </div>
                  ) : boothQrPayload ? (
                    <canvas
                      ref={boothQrCanvasRef}
                      aria-label="QR Code Resmi Pengambilan Race Pack SAID RUN 2026"
                      className="rounded-lg bg-light-surface-container-lowest"
                    />
                  ) : (
                    <div className="w-[220px] h-[220px] flex flex-col items-center justify-center gap-2 text-center p-4 text-light-on-surface-variant">
                      <QrCode className="w-10 h-10 text-light-outline" aria-hidden="true" />
                      <span className="font-body text-label-sm">
                        {boothQrError || 'QR belum tersedia'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex-1 flex flex-col gap-gutter-sm min-w-0 text-center md:text-left">
                  <span className="inline-flex self-center md:self-start items-center gap-1.5 px-3 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                    <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>QR Resmi Panitia (Scan oleh Peserta)</span>
                  </span>
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    QR Code Pengambilan Race Pack
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Cetak atau tampilkan QR Code ini di meja booth pengambilan Race Pack. Peserta
                    yang pembayarannya sudah diverifikasi dapat menekan tombol{' '}
                    <strong>Scan QR</strong> di Dashboard Peserta untuk melakukan verifikasi
                    pengambilan secara mandiri.
                  </p>
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-gutter-sm pt-1">
                    <button
                      type="button"
                      disabled={!boothQrPayload || loadingBoothQr}
                      onClick={handleDownloadBoothQr}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-50"
                    >
                      <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Unduh QR Panitia (PNG)</span>
                    </button>
                    <button
                      type="button"
                      disabled={loadingBoothQr}
                      onClick={() => void loadBoothQr()}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded bg-light-surface-container-low text-light-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container"
                    >
                      <RefreshCw
                        className={`w-4 h-4 ${loadingBoothQr ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>Muat Ulang QR</span>
                    </button>
                  </div>
                </div>
              </article>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
                <article className="lg:col-span-5 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col items-center gap-gutter-md text-center min-w-0">
                  <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-lg bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center">
                    <ScanLine className="w-16 h-16 sm:w-20 sm:h-20 text-light-primary" aria-hidden="true" />
                  </div>
                  <h3 className="font-title text-title-lg text-light-on-surface">
                    Verifikasi Manual Admin (Opsi Cadangan)
                  </h3>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Gunakan form ini jika kamera peserta bermasalah atau panitia perlu mencatat
                    penyerahan Race Pack secara manual lewat BIB / Token E-Ticket.
                  </p>
                <input
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="Masukkan Token QR atau BIB (mis. SR26-QR-5K0142)"
                  className="w-full text-center rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-mono text-mono-md text-light-on-surface"
                />
                <div className="flex flex-wrap justify-center gap-1.5">
                  {participants
                    .filter((p) => p.token)
                    .slice(0, 5)
                    .map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setQrInput(p.token || '')}
                        className="px-2.5 py-1 rounded bg-light-surface-container-low text-light-primary font-mono text-label-sm hover:bg-light-surface-container"
                      >
                        {p.bib}
                      </button>
                    ))}
                </div>
              </article>

              <article className="lg:col-span-7 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-md min-w-0">
                {scannedParticipant ? (
                  <>
                    <div className="flex flex-col gap-gutter-sm min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 font-label text-label-sm ${
                            scannedParticipant.racePackClaimed
                              ? 'text-light-secondary'
                              : 'text-light-primary'
                          }`}
                        >
                          {scannedParticipant.racePackClaimed ? (
                            <>
                              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>SUDAH PERNAH DIAMBIL (CEGAH KLAIM GANDA)</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>HASIL PEMINDAIAN VALID</span>
                            </>
                          )}
                        </span>
                        <span
                          className={`px-3 py-1 rounded-full font-label text-label-sm shrink-0 ${
                            scannedParticipant.racePackClaimed
                              ? 'bg-warning-container text-on-warning-container'
                              : 'bg-success-container text-on-success-container'
                          }`}
                        >
                          {scannedParticipant.racePackClaimed ? 'Sudah Diambil' : 'Belum Diambil'}
                        </span>
                      </div>
                      <h3 className="font-headline text-headline-md text-light-on-surface break-words">
                        {scannedParticipant.fullName}
                      </h3>
                      <p className="font-mono text-mono-md text-light-on-surface-variant break-words">
                        BIB: {scannedParticipant.bib || '—'} • Kategori:{' '}
                        {CATEGORY_LABELS[scannedParticipant.category]} • Ukuran Jersey:{' '}
                        {scannedParticipant.jerseySize}
                      </p>
                      {scannedParticipant.racePackClaimed && (
                        <p className="font-body text-body-md text-light-secondary">
                          Catatan: Race Pack peserta ini sudah diserahkan pada{' '}
                          {scannedParticipant.racePackClaimedAt || '19 Sep 2026'}.
                        </p>
                      )}
                    </div>
                    <div className="pt-gutter-md border-t border-light-outline-variant/40 flex items-center justify-end gap-gutter-sm">
                      <button
                        type="button"
                        disabled={scannedParticipant.racePackClaimed}
                        onClick={() => void claimRacePackByToken(qrInput)}
                        className={`w-full sm:w-auto px-5 py-2.5 rounded font-label text-label-lg text-center sm:whitespace-nowrap transition-colors ${
                          scannedParticipant.racePackClaimed
                            ? 'bg-light-surface-container text-light-on-surface-variant cursor-not-allowed'
                            : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container'
                        }`}
                      >
                        {scannedParticipant.racePackClaimed
                          ? 'Race Pack Sudah Diserahkan'
                          : 'Konfirmasi Penyerahan Race Pack'}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="py-8 text-center flex flex-col gap-2">
                    <p className="font-title text-title-md text-light-on-surface">
                      Token QR / Nomor BIB tidak ditemukan
                    </p>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      Periksa kembali kode QR pada E-Ticket peserta atau pilih tombol BIB contoh di
                      atas.
                    </p>
                  </div>
                )}
              </article>
              </div>
            </section>
          )}

          {/* TAB 4: Persetujuan Perubahan Data */}
          {activeTab === 'perubahan' && (
            <section className="flex flex-col gap-gutter-md">
              <h2 className="font-headline text-title-lg lg:text-headline-md text-light-on-surface">
                Pengajuan Perubahan Data Peserta
              </h2>
              {pendingChanges.length === 0 ? (
                <div className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-lg sm:p-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
                  Tidak ada pengajuan perubahan data yang menunggu persetujuan.
                </div>
              ) : (
                pendingChanges.map((req) => {
                  const matchedParticipant = participants.find((p) => p.id === req.participantId);
                  const upgradeFee =
                    req.field === 'category'
                      ? getCategoryUpgradeFee(
                          req.oldValue.includes('10K') ? '10k' : '5k',
                          req.newValue.includes('10K') ? '10k' : '5k',
                          matchedParticipant?.tier ?? 'umum'
                        )
                      : 0;
                  return (
                  <article
                    key={req.id}
                    className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md lg:p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-md min-w-0"
                  >
                    <div className="flex flex-col gap-gutter-xs min-w-0">
                      <span className="font-title text-title-md text-light-on-surface break-words">
                        {req.participantName} (BIB {req.bib})
                      </span>
                      <p className="font-body text-body-md text-light-on-surface-variant break-words">
                        {req.fieldLabel}: {req.oldValue} → {req.newValue}
                      </p>
                      {upgradeFee > 0 && (
                        <span className="inline-block w-fit px-2.5 py-1 rounded bg-warning-container text-on-warning-container font-label text-label-sm">
                          Tambahan biaya upgrade kategori: {formatRupiah(upgradeFee)} (Periksa
                          pembayaran QRIS sebelum menyetujui)
                        </span>
                      )}
                      {req.field === 'category' && matchedParticipant?.bib && (
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          Saat disetujui, nomor BIB{' '}
                          <span className="font-mono text-light-on-surface">
                            {matchedParticipant.bib}
                          </span>{' '}
                          dan seluruh data terkait akan otomatis berpindah ke format{' '}
                          <span className="font-mono text-light-on-surface">
                            {req.newValue.includes('10K') ? '10K-xxxx' : '5K-xxxx'}
                          </span>
                          .
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm shrink-0">
                      <button
                        type="button"
                        onClick={() => void resolveChangeRequest(req.id, false)}
                        className="flex-1 md:flex-none px-4 py-2 rounded bg-light-surface-container-low text-light-on-surface border border-light-outline-variant font-label text-label-sm lg:text-label-lg hover:bg-light-surface-container text-center sm:whitespace-nowrap"
                      >
                        Tolak
                      </button>
                      <button
                        type="button"
                        onClick={() => void resolveChangeRequest(req.id, true)}
                        className="flex-1 md:flex-none px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-sm lg:text-label-lg hover:bg-light-primary-container text-center sm:whitespace-nowrap"
                      >
                        Setujui Perubahan
                      </button>
                    </div>
                  </article>
                  );
                })
              )}
            </section>
          )}

          {/* TAB 5: Kirim Pengingat Email (Brevo) */}
          {activeTab === 'email' && (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
              <form
                onSubmit={handleSendReminderEmail}
                className="lg:col-span-7 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md min-w-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant/40 pb-gutter-md">
                  <div>
                    <h2 className="font-headline text-title-lg lg:text-headline-md text-light-on-surface">
                      Kirim Pengingat Email Peserta
                    </h2>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      Pengirim: <span className="font-mono text-mono-md">{senderDisplay}</span>
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-light-surface-container-low text-light-primary font-label text-label-sm">
                    {recipients.length} Email Terdaftar
                  </span>
                </div>

                {emailError && (
                  <div
                    role="alert"
                    className="p-gutter-sm rounded-lg bg-light-error-container text-light-on-error-container border border-light-error/30 font-body text-body-md break-words"
                  >
                    {emailError}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEmailSubject('Pengingat Pengambilan Race Pack — SAID RUN 2026');
                      setEmailMessage(
                        'Halo Pelari SAID RUN 2026!\n\nJangan lupa untuk mengambil Race Pack Anda pada 19 September 2026 pukul 09.00 – 17.00 WIB di Graha UIN Raden Mas Said Surakarta.\n\nHarap membawa E-Ticket QR dan kartu identitas (KTP/KTM) asli.\n\nSampai jumpa di garis start!'
                      );
                    }}
                    className="px-3 py-1.5 rounded bg-light-surface-container-low text-light-primary border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container"
                  >
                    Template Race Pack
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEmailSubject('Pengingat Hari-H Lomba — SAID RUN 2026');
                      setEmailMessage(
                        'Halo Pelari SAID RUN 2026!\n\nHari perlombaan segera tiba pada Minggu, 20 September 2026 di Kampus UIN Raden Mas Said Surakarta.\n\nGate dibuka pukul 05.00 WIB dan Flag-off dimulai pukul 05.30 WIB. Pastikan nomor BIB terpasang dengan jelas di bagian depan jersey.\n\nTetap jaga kondisi tubuh dan sampai jumpa di lintasan!'
                      );
                    }}
                    className="px-3 py-1.5 rounded bg-light-surface-container-low text-light-primary border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container"
                  >
                    Template Hari-H Lomba
                  </button>
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Subjek Email
                  </span>
                  <input
                    type="text"
                    required
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    placeholder="Masukkan subjek email pengingat"
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Isi Pesan Pengingat
                  </span>
                  <textarea
                    rows={6}
                    required
                    value={emailMessage}
                    onChange={(e) => setEmailMessage(e.target.value)}
                    placeholder="Tulis pengumuman atau pengingat untuk seluruh peserta..."
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface"
                  />
                </label>

                <div className="flex flex-col gap-gutter-sm pt-gutter-xs">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Waktu Pengiriman
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => setSendMode('now')}
                      className={`p-gutter-sm rounded-lg border text-left flex items-center gap-gutter-sm transition-colors ${
                        sendMode === 'now'
                          ? 'bg-light-primary/10 border-light-primary text-light-primary'
                          : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface'
                      }`}
                    >
                      <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="font-label text-label-lg">Kirim Sekarang</p>
                        <p className="font-body text-label-sm text-light-on-surface-variant">
                          Langsung dikirim saat tombol ditekan
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSendMode('schedule')}
                      className={`p-gutter-sm rounded-lg border text-left flex items-center gap-gutter-sm transition-colors ${
                        sendMode === 'schedule'
                          ? 'bg-light-primary/10 border-light-primary text-light-primary'
                          : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface'
                      }`}
                    >
                      <CalendarClock className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="font-label text-label-lg">Jadwalkan Pengiriman</p>
                        <p className="font-body text-label-sm text-light-on-surface-variant">
                          Tentukan tanggal dan waktu kirim
                        </p>
                      </div>
                    </button>
                  </div>

                  {sendMode === 'schedule' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm p-gutter-sm rounded-lg bg-light-surface-container-low border border-light-outline-variant/60">
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          Tanggal Pengiriman
                        </span>
                        <input
                          type="date"
                          required
                          value={scheduleDate}
                          onChange={(e) => setScheduleDate(e.target.value)}
                          className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-md text-light-on-surface"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          Waktu Pengiriman
                        </span>
                        <input
                          type="time"
                          required
                          value={scheduleTime}
                          onChange={(e) => setScheduleTime(e.target.value)}
                          className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-md text-light-on-surface"
                        />
                      </label>
                    </div>
                  )}
                </div>

                <div className="pt-gutter-sm border-t border-light-outline-variant/40 flex justify-end">
                  <button
                    type="submit"
                    disabled={sendingEmail || loadingRecipients}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
                  >
                    {sendingEmail ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Memproses Pengiriman...</span>
                      </>
                    ) : sendMode === 'schedule' ? (
                      <>
                        <CalendarClock className="w-4 h-4" aria-hidden="true" />
                        <span>Jadwalkan Kirim ke Semua Email</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" aria-hidden="true" />
                        <span>Kirim Sekarang ke Semua Email</span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              <div className="lg:col-span-5 flex flex-col gap-gutter-md min-w-0">
                <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-title text-title-md text-light-on-surface">
                      Daftar Email Penerima
                    </h3>
                    <button
                      type="button"
                      onClick={() => void loadRecipients(false)}
                      disabled={loadingRecipients}
                      className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary hover:underline"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${loadingRecipients ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>Muat Ulang</span>
                    </button>
                  </div>

                  {loadingRecipients ? (
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      Mengambil daftar email terdaftar...
                    </p>
                  ) : recipients.length === 0 ? (
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      Belum ada akun peserta yang terdaftar di sistem.
                    </p>
                  ) : (
                    <div className="max-h-60 overflow-y-auto flex flex-col gap-1.5 pr-1">
                      {recipients.map((r) => (
                        <div
                          key={r.email}
                          className="px-3 py-2 rounded bg-light-surface-container-low flex items-center justify-between gap-2 min-w-0"
                        >
                          <span className="font-body text-body-md text-light-on-surface truncate">
                            {r.name}
                          </span>
                          <span className="font-mono text-label-sm text-light-on-surface-variant truncate">
                            {r.email}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </article>

                {campaignLogs.length > 0 && (
                  <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-sm">
                    <h3 className="font-title text-title-md text-light-on-surface">
                      Riwayat Pengiriman Sesi Ini
                    </h3>
                    <div className="flex flex-col gap-2">
                      {campaignLogs.map((log) => (
                        <div
                          key={log.id}
                          className="p-gutter-sm rounded-lg bg-light-surface-container-low flex flex-col gap-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-title text-label-lg text-light-on-surface truncate">
                              {log.subject}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm shrink-0">
                              {log.sendMode === 'schedule' ? 'Terjadwal' : 'Terkirim'}
                            </span>
                          </div>
                          <p className="font-body text-label-sm text-light-on-surface-variant">
                            {log.sentCount} penerima • Dibuat {log.createdAt}
                            {log.scheduledAt
                              ? ` • Jadwal: ${new Date(log.scheduledAt).toLocaleString('id-ID')}`
                              : ''}
                          </p>
                        </div>
                      ))}
                    </div>
                  </article>
                )}
              </div>
            </section>
          )}

          {/* TAB 6: Upload Dokumentasi Peserta (Galeri Foto BIB) */}
          {activeTab === 'dokumentasi' && (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
              <form
                onSubmit={handleUploadDocumentation}
                className="lg:col-span-5 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md min-w-0"
              >
                <div className="border-b border-light-outline-variant/40 pb-gutter-md">
                  <h2 className="font-headline text-title-lg lg:text-headline-md text-light-on-surface">
                    Upload Dokumentasi Peserta
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Foto yang diunggah akan tampil eksklusif di Galeri Foto BIB milik peserta
                    terkait.
                  </p>
                </div>

                {docUploadError && (
                  <div
                    role="alert"
                    className="p-gutter-sm rounded-lg bg-light-error-container text-light-on-error-container border border-light-error/30 font-body text-body-md break-words"
                  >
                    {docUploadError}
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-light-on-surface">
                      Nomor BIB
                    </span>
                    <input
                      type="text"
                      required
                      list="verified-bibs-datalist"
                      value={docBib}
                      onChange={(e) => setDocBib(e.target.value.toUpperCase())}
                      placeholder="Contoh: 5K-0142"
                      className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-mono text-mono-md text-light-on-surface uppercase"
                    />
                    <datalist id="verified-bibs-datalist">
                      {participants
                        .filter((p) => p.bib)
                        .map((p) => (
                          <option key={p.id} value={p.bib || ''}>
                            {p.fullName}
                          </option>
                        ))}
                    </datalist>
                  </label>

                  {(() => {
                    const cleanTarget = docBib.trim().toUpperCase();
                    const owner = participants.find(
                      (p) => p.bib && p.bib.toUpperCase() === cleanTarget
                    );
                    if (!cleanTarget) return null;
                    if (owner) {
                      return (
                        <p className="font-body text-label-sm text-light-primary">
                          Pemilik terdaftar: {owner.fullName} ({owner.email})
                        </p>
                      );
                    }
                    return (
                      <label className="flex flex-col gap-1 pt-1">
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          Email Akun Peserta Pemilik BIB (Opsional, jika mendaftar di perangkat lain)
                        </span>
                        <input
                          type="email"
                          value={docParticipantEmail}
                          onChange={(e) => setDocParticipantEmail(e.target.value)}
                          placeholder="peserta@email.com"
                          className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface"
                        />
                      </label>
                    );
                  })()}

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {participants
                      .filter((p) => p.bib)
                      .slice(0, 6)
                      .map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setDocBib((p.bib || '').toUpperCase())}
                          className={`px-2.5 py-1 rounded font-mono text-label-sm transition-colors whitespace-nowrap ${
                            docBib.trim().toUpperCase() === (p.bib || '').toUpperCase()
                              ? 'bg-light-primary text-light-on-primary'
                              : 'bg-light-surface-container-low text-light-primary hover:bg-light-surface-container'
                          }`}
                        >
                          {p.bib}
                        </button>
                      ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Upload Foto Dokumentasi (Bisa Beberapa)
                  </span>
                  <label className="cursor-pointer rounded-lg border border-dashed border-light-outline-variant bg-light-surface-container-low/60 hover:bg-light-surface-container-low p-gutter-md flex flex-col items-center justify-center gap-2 text-center transition-colors">
                    <Upload className="w-6 h-6 text-light-primary" aria-hidden="true" />
                    <span className="font-label text-label-lg text-light-primary">
                      Pilih Satu atau Beberapa Foto
                    </span>
                    <span className="font-body text-label-sm text-light-on-surface-variant">
                      Format JPG, PNG, atau WebP (maks. 10 MB per foto, hingga 20 foto)
                    </span>
                    <input
                      ref={docFileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={handleSelectDocFiles}
                      className="sr-only"
                    />
                  </label>

                  {selectedDocFiles.length > 0 && (
                    <div className="flex flex-col gap-2 pt-1">
                      <div className="flex items-center justify-between text-label-sm font-label text-light-on-surface-variant">
                        <span className="tabular-nums">
                          {selectedDocFiles.length} foto siap diupload
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            selectedDocFiles.forEach((f) => URL.revokeObjectURL(f.previewUrl));
                            setSelectedDocFiles([]);
                          }}
                          className="text-light-secondary hover:underline"
                        >
                          Hapus semua
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {selectedDocFiles.map((item) => (
                          <div
                            key={item.id}
                            className="relative rounded-lg border border-light-outline-variant/60 overflow-hidden bg-light-surface-container-low"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.previewUrl}
                              alt={item.file.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-20 object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveSelectedDocFile(item.id)}
                              aria-label={`Hapus ${item.file.name}`}
                              className="absolute top-1 right-1 w-6 h-6 rounded-full bg-light-inverse-surface/80 text-light-inverse-on-surface flex items-center justify-center hover:bg-light-inverse-surface"
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-gutter-sm border-t border-light-outline-variant/40 flex justify-end">
                  <button
                    type="submit"
                    disabled={uploadingDocs}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60 whitespace-nowrap"
                  >
                    {uploadingDocs ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Mengupload Foto...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4" aria-hidden="true" />
                        <span>Upload Dokumentasi</span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              <article className="lg:col-span-7 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant/60 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant/40 pb-gutter-md">
                  <div>
                    <h3 className="font-headline text-title-lg text-light-on-surface">
                      Dokumentasi Peserta Terunggah
                    </h3>
                    <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                      Total {uploadedDocs.length} foto tersimpan di galeri pribadi peserta
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={loadingDocs}
                    onClick={() => void loadDocumentationPhotos(false)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface-container-low text-light-primary border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container whitespace-nowrap shrink-0"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${loadingDocs ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>Muat Ulang</span>
                  </button>
                </div>

                {loadingDocs ? (
                  <div className="py-10 flex flex-col items-center justify-center gap-2 text-light-on-surface-variant">
                    <Loader2 className="w-6 h-6 animate-spin text-light-primary" aria-hidden="true" />
                    <span className="font-body text-body-md">
                      Memuat daftar foto dokumentasi...
                    </span>
                  </div>
                ) : uploadedDocs.length === 0 ? (
                  <div className="py-10 text-center flex flex-col items-center gap-2">
                    <Images className="w-8 h-8 text-light-outline" aria-hidden="true" />
                    <p className="font-title text-title-md text-light-on-surface">
                      Belum Ada Foto Dokumentasi yang Diunggah
                    </p>
                    <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                      Isi Nomor BIB dan pilih satu atau beberapa foto pada formulir di samping untuk
                      mengunggah dokumentasi peserta.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-gutter-sm">
                    {uploadedDocs.map((doc) => (
                      <div
                        key={doc.path}
                        className="rounded-lg border border-light-outline-variant/60 overflow-hidden bg-light-surface-container-low flex flex-col"
                      >
                        <div className="relative w-full h-36 bg-light-surface-container">
                          <SafeImage
                            src={doc.url}
                            alt={`Dokumentasi BIB ${doc.bib}`}
                            fill
                            sizes="(max-width: 640px) 100vw, 240px"
                            className="object-cover"
                          />
                          <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-light-inverse-surface/85 text-light-inverse-on-surface font-mono text-label-sm tabular-nums">
                            {doc.bib}
                          </span>
                        </div>
                        <div className="p-2.5 flex items-center justify-between gap-2">
                          <span className="font-mono text-label-sm text-light-on-surface-variant truncate tabular-nums">
                            {new Date(doc.uploadedAt).toLocaleDateString('id-ID', {
                              day: '2-digit',
                              month: 'short',
                            })}
                          </span>
                          <button
                            type="button"
                            disabled={deletingDocPath === doc.path}
                            onClick={() => void handleDeleteDocumentation(doc.path)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded text-light-error hover:bg-light-error-container font-label text-label-sm whitespace-nowrap shrink-0 disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

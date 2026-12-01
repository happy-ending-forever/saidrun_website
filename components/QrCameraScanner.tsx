'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import jsQR from 'jsqr';
import { Camera, X, Loader2, AlertCircle, RefreshCw } from 'lucide-react';

interface QrCameraScannerProps {
  isOpen: boolean;
  onClose: () => void;
  onVerifyCode: (code: string) => Promise<{ ok: boolean; message: string }>;
}

export function QrCameraScanner({ isOpen, onClose, onVerifyCode }: QrCameraScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScanTickRef = useRef<number>(0);
  const isVerifyingRef = useRef<boolean>(false);

  const [cameraStatus, setCameraStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const handleClose = useCallback(() => {
    stopCamera();
    onClose();
  }, [onClose, stopCamera]);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }

    let cancelled = false;
    isVerifyingRef.current = false;

    const scanFrame = (timestamp: number) => {
      if (cancelled) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (
        !isVerifyingRef.current &&
        video &&
        canvas &&
        video.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA &&
        video.videoWidth > 0 &&
        video.videoHeight > 0 &&
        timestamp - lastScanTickRef.current >= 120
      ) {
        lastScanTickRef.current = timestamp;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'dontInvert',
          });

          if (decoded?.data) {
            isVerifyingRef.current = true;
            setVerifying(true);
            setScanError(null);
            void onVerifyCode(decoded.data).then((res) => {
              if (cancelled) return;
              setVerifying(false);
              if (res.ok) {
                stopCamera();
                onClose();
              } else {
                setScanError(res.message);
              }
            });
          }
        }
      }

      rafRef.current = requestAnimationFrame(scanFrame);
    };

    const startCamera = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraStatus('error');
        setCameraError(
          'Browser atau perangkat ini tidak mendukung akses kamera langsung. Gunakan HP/browser modern dengan koneksi HTTPS.'
        );
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' } },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setCameraStatus('ready');
        setCameraError(null);
        setScanError(null);
        rafRef.current = requestAnimationFrame(scanFrame);
      } catch (err) {
        if (cancelled) return;
        setCameraStatus('error');
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraError(
            'Izin kamera ditolak. Aktifkan izin kamera pada pengaturan browser Anda lalu coba lagi.'
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraError('Kamera tidak ditemukan pada perangkat ini.');
        } else {
          setCameraError('Gagal membuka kamera perangkat. Pastikan tidak sedang dipakai aplikasi lain.');
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen, onClose, onVerifyCode, stopCamera]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-scanner-title"
      className="fixed inset-0 z-50 bg-light-inverse-surface/80 backdrop-blur-xs flex items-center justify-center p-gutter-md"
    >
      <div className="w-full max-w-md bg-light-surface-container-lowest rounded-xl border border-light-outline-variant overflow-hidden flex flex-col">
        <header className="px-gutter-md py-gutter-sm sm:py-gutter-md bg-light-inverse-surface text-light-inverse-on-surface flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Camera className="w-5 h-5 text-light-inverse-primary shrink-0" aria-hidden="true" />
            <h2 id="qr-scanner-title" className="font-title text-title-md truncate">
              Scan QR Pengambilan Race Pack
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup kamera scanner"
            className="p-1.5 rounded hover:bg-light-surface-container-lowest/10 text-light-inverse-on-surface"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        <div className="p-gutter-md flex flex-col gap-gutter-md">
          <p className="font-body text-body-md text-light-on-surface-variant">
            Arahkan kamera ke QR Code resmi pengambilan Race Pack yang disediakan oleh Panitia di
            meja booth.
          </p>

          <div className="relative w-full aspect-square max-h-[320px] rounded-lg overflow-hidden bg-light-inverse-surface flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`w-full h-full object-cover ${
                cameraStatus === 'ready' ? 'opacity-100' : 'opacity-0'
              }`}
            />
            <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

            {cameraStatus === 'loading' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-light-inverse-on-surface p-4 text-center">
                <Loader2 className="w-7 h-7 animate-spin" aria-hidden="true" />
                <span className="font-body text-body-md">Menyalakan kamera perangkat...</span>
              </div>
            )}

            {cameraStatus === 'ready' && !verifying && !scanError && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-8 sm:inset-10 rounded-xl border-2 border-light-inverse-primary/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.28)]"
              />
            )}

            {verifying && (
              <div className="absolute inset-0 bg-light-inverse-surface/70 flex flex-col items-center justify-center gap-2 text-light-inverse-on-surface p-4 text-center">
                <Loader2 className="w-7 h-7 animate-spin text-light-inverse-primary" aria-hidden="true" />
                <span className="font-label text-label-lg">Memverifikasi QR Panitia...</span>
              </div>
            )}
          </div>

          {cameraStatus === 'error' && cameraError && (
            <div
              role="alert"
              className="p-gutter-sm rounded-lg bg-light-error-container text-light-on-error-container border border-light-error/30 flex items-start gap-2 font-body text-body-md"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{cameraError}</span>
            </div>
          )}

          {scanError && (
            <div
              role="alert"
              className="p-gutter-sm rounded-lg bg-light-error-container text-light-on-error-container border border-light-error/30 flex flex-col gap-2 font-body text-body-md"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{scanError}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setScanError(null);
                  isVerifyingRef.current = false;
                }}
                className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-sm"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Scan Ulang</span>
              </button>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleClose}
              className="w-full sm:w-auto px-4 py-2 rounded bg-light-surface-container-low text-light-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container"
            >
              Tutup Kamera
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

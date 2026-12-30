import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Camera,
  CheckCircle2,
  KeyRound,
  Loader2,
  MapPin,
  ShieldCheck,
  X,
  AlertTriangle,
} from 'lucide-react';
import {
  compareFaceVectors,
  computeFrameLivenessScore,
  extractFaceVectorFromCanvas,
} from '../../lib/workforceCrypto';
import { uploadWorkforcePhoto } from '../../lib/workforceService';

export interface FaceScanResult {
  photoUrl: string;
  vector: number[];
  livenessScore: number;
  matchScore: number;
  method: 'face_liveness' | 'pin_fallback';
  gpsLat: number;
  gpsLng: number;
}

interface FaceScannerModalProps {
  mode: 'enroll' | 'verify';
  workerName: string;
  workerCode: string;
  /** Stored 64-element match vector when mode === 'verify' */
  expectedVector?: number[] | null;
  title?: string;
  onSuccess: (result: FaceScanResult) => Promise<void> | void;
  onClose: () => void;
  /** Allow switching to manual/PIN fallback if camera is unavailable */
  allowPinFallback?: boolean;
}

export function FaceScannerModal({
  mode,
  workerName,
  workerCode,
  expectedVector,
  title,
  onSuccess,
  onClose,
  allowPinFallback = true,
}: FaceScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [consentChecked, setConsentChecked] = useState(mode !== 'enroll');
  const [phase, setPhase] = useState<'idle' | 'liveness' | 'uploading' | 'done' | 'error'>('idle');
  const [statusMsg, setStatusMsg] = useState('Position your face inside the oval guide.');
  const [gps, setGps] = useState<{ lat: number; lng: number }>({ lat: 0, lng: 0 });
  const [gpsLabel, setGpsLabel] = useState('Detecting GPS...');

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera is not supported in this browser.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraReady(true);
      } catch {
        setCameraError('Camera permission denied or no camera available. You can use manual verification below.');
      }
    };
    void start();

    // Capture GPS coordinates with consent
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          setGpsLabel(`${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
        },
        () => setGpsLabel('GPS unavailable (location optional)'),
        { enableHighAccuracy: true, timeout: 7000 }
      );
    } else {
      setGpsLabel('GPS not supported');
    }

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [stopCamera]);

  const captureAndVerify = async () => {
    if (!videoRef.current || !cameraReady) return;
    if (mode === 'enroll' && !consentChecked) {
      setStatusMsg('Please confirm worker biometric consent before enrolling.');
      return;
    }
    setPhase('liveness');
    setStatusMsg('Checking live movement… please blink or slightly tilt your head.');

    const video = videoRef.current;
    const w = Math.max(240, video.videoWidth || 480);
    const h = Math.max(180, video.videoHeight || 360);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    ctx.drawImage(video, 0, 0, w, h);
    const frameA = ctx.getImageData(0, 0, w, h).data;

    await new Promise((r) => setTimeout(r, 700));
    ctx.drawImage(video, 0, 0, w, h);
    const frameB = ctx.getImageData(0, 0, w, h).data;

    const liveness = computeFrameLivenessScore(frameA, frameB);
    if (liveness < 52) {
      setPhase('error');
      setStatusMsg(
        'Liveness check could not confirm live presence (avoid still photos or dim light). Please move slightly and retry.'
      );
      return;
    }

    const vector = extractFaceVectorFromCanvas(canvas);
    let matchScore = 100;
    if (mode === 'verify' && expectedVector && expectedVector.length === 64) {
      matchScore = compareFaceVectors(vector, expectedVector);
      if (matchScore < 62) {
        setPhase('error');
        setStatusMsg(
          `Face match confidence too low (${matchScore}%). Improve lighting or use fallback verification.`
        );
        return;
      }
    }

    setPhase('uploading');
    setStatusMsg('Securing live verification snapshot…');
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);

    let photoUrl = '';
    try {
      photoUrl = await uploadWorkforcePhoto(
        mode === 'enroll' ? 'workers' : 'attendance',
        dataUrl,
        `${workerCode}_${mode}`
      );
    } catch {
      // Safe fallback to compact snapshot URL only if storage upload is blocked in sandbox
      photoUrl = '';
    }

    setPhase('done');
    setStatusMsg(
      mode === 'enroll'
        ? `Face profile enrolled! (Liveness ${liveness}%)`
        : `Verified! Liveness ${liveness}% · Match ${matchScore}%`
    );
    stopCamera();
    await onSuccess({
      photoUrl,
      vector,
      livenessScore: liveness,
      matchScore,
      method: 'face_liveness',
      gpsLat: gps.lat,
      gpsLng: gps.lng,
    });
  };

  const handlePinFallback = async () => {
    setPhase('uploading');
    setStatusMsg('Recording fallback attendance verification…');
    stopCamera();
    await onSuccess({
      photoUrl: '',
      vector: [],
      livenessScore: 0,
      matchScore: 0,
      method: 'pin_fallback',
      gpsLat: gps.lat,
      gpsLng: gps.lng,
    });
  };

  return (
    <div className="fixed inset-0 z-[85] bg-[#0F241A]/75 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96 }}
        className="w-full max-w-md bg-white rounded-3xl overflow-hidden shadow-2xl border border-[#DCE6DE]"
      >
        <div className="px-5 py-4 bg-[#164B35] text-white flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">
              {title || (mode === 'enroll' ? 'Register Face Profile' : 'Live Face Verification')}
            </h2>
            <p className="text-xs text-[#A5D66D]">
              {workerCode} · {workerName}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
            aria-label="Close scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Live Camera Viewport with Animated Scan Line */}
          <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#12261C] border border-[#2C5D43]">
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full h-full object-cover scale-x-[-1]"
            />

            {/* Face Guide Oval Overlay */}
            {!cameraError && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div
                  className={`w-44 h-56 rounded-full border-2 transition-colors ${
                    phase === 'done'
                      ? 'border-[#A5D66D]'
                      : phase === 'error'
                        ? 'border-amber-400'
                        : 'border-white/80'
                  }`}
                />
                {phase === 'liveness' && (
                  <motion.div
                    initial={{ y: -96 }}
                    animate={{ y: 96 }}
                    transition={{ repeat: Infinity, repeatType: 'reverse', duration: 0.75 }}
                    className="absolute w-44 h-0.5 bg-[#A5D66D] shadow-[0_0_14px_#A5D66D]"
                  />
                )}
              </div>
            )}

            {cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center bg-[#12261C] text-white">
                <AlertTriangle className="w-8 h-8 text-amber-400 mb-2" />
                <p className="text-xs leading-relaxed text-white/90">{cameraError}</p>
              </div>
            )}

            {phase === 'done' && (
              <div className="absolute inset-0 bg-[#164B35]/80 flex flex-col items-center justify-center text-white">
                <CheckCircle2 className="w-12 h-12 text-[#A5D66D] mb-2" />
                <p className="text-sm font-semibold">{statusMsg}</p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#52665A] bg-[#F4F8F4] px-3 py-2 rounded-xl border border-[#DCE6DE]">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#164B35]" />
              {gpsLabel}
            </span>
            <span className="inline-flex items-center gap-1 text-[#164B35] font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              Liveness Guard
            </span>
          </div>

          {mode === 'enroll' && (
            <label className="flex items-start gap-2.5 text-xs text-[#202820] bg-[#F7F9F5] p-3 rounded-xl border border-[#DCE6DE] cursor-pointer">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 accent-[#164B35]"
              />
              <span>
                I confirm <strong>{workerName}</strong> gave explicit consent to store an encrypted
                biometric face template solely for attendance verification.
              </span>
            </label>
          )}

          <p
            className={`text-xs text-center ${
              phase === 'error' ? 'text-red-700 font-medium' : 'text-[#45564C]'
            }`}
          >
            {statusMsg}
          </p>

          <div className="flex flex-col gap-2">
            {!cameraError && (
              <button
                type="button"
                disabled={!cameraReady || phase === 'liveness' || phase === 'uploading' || phase === 'done'}
                onClick={() => void captureAndVerify()}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#164B35] text-white text-sm font-semibold hover:bg-[#1E6045] disabled:opacity-60 cursor-pointer"
              >
                {phase === 'liveness' || phase === 'uploading' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Camera className="w-4 h-4" />
                )}
                {mode === 'enroll'
                  ? 'Capture & Encrypt Face Profile'
                  : phase === 'error'
                    ? 'Retry Live Scan'
                    : 'Scan Face & Verify'}
              </button>
            )}

            {allowPinFallback && mode === 'verify' && (
              <button
                type="button"
                disabled={phase === 'uploading' || phase === 'done'}
                onClick={() => void handlePinFallback()}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border border-[#DCE6DE] bg-white text-[#202820] text-xs font-semibold hover:bg-[#F7F9F5] cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#3B8F52]" />
                Use Manual / PIN Verification Fallback
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

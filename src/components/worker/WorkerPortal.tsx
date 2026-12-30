import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Bell,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Fingerprint,
  KeyRound,
  Loader2,
  LogOut,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Radio,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCheck,
  AlertTriangle,
  X,
  ClipboardList,
  Home,
  History,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../Toast';
import { LandscapingHero3D } from '../workforce/LandscapingHero3D';
import { FaceScannerModal, FaceScanResult } from '../workforce/FaceScannerModal';
import { WorkerPortalDownload } from './WorkerPortalDownload';
import { downloadTaskSheetPdf, downloadWorkerTasksListPdf } from '../../lib/workforceTaskPdf';
import {
  AttendanceRecord,
  buildFeedbackUrl,
  buildGoogleMapsDirectionsUrl,
  formatTimeShort,
  getTodayDateStr,
  INITIAL_WORKFORCE_DEMO_WORKERS,
  TASK_STATUS_STYLE,
  WORKER_NEXT_ACTION,
  WorkerLocationStatus,
  WorkforceNotification,
  WorkforceTask,
  WorkforceWorker,
  WorkPhotoRecord,
} from '../../types/workforce';
import { verifyPasscode } from '../../lib/workforceCrypto';
import {
  addWorkPhoto,
  fetchBiometricProfile,
  markWorkforceNotificationRead,
  recordCheckIn,
  recordCheckOut,
  stopWorkerLocationSharing,
  subscribeAttendance,
  subscribeTasks,
  subscribeWorkforceNotifications,
  subscribeWorkforceWorkers,
  subscribeWorkPhotos,
  updateTaskStatus,
  uploadWorkforcePhoto,
  upsertWorkerLocation,
} from '../../lib/workforceService';

interface WorkerPortalProps {
  onBackHome: () => void;
}

const SESSION_KEY = 'rs_worker_portal_session_v1';

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good Morning';
  if (hr < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export function WorkerPortal({ onBackHome }: WorkerPortalProps) {
  const { user, authReady, isAdmin, signInWithGoogle, logout } = useAuth();
  const { notify } = useToast();

  const [workers, setWorkers] = useState<WorkforceWorker[]>([]);
  const [workersError, setWorkersError] = useState('');
  const [activeWorker, setActiveWorker] = useState<WorkforceWorker | null>(null);
  const [activeTab, setActiveTab] = useState<'home' | 'tasks' | 'history'>('home');

  // Login form state
  const [workerCodeInput, setWorkerCodeInput] = useState('W-001');
  const [phoneInput, setPhoneInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Live worker data
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [tasks, setTasks] = useState<WorkforceTask[]>([]);
  const [notifications, setNotifications] = useState<WorkforceNotification[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);

  // Face verification modal
  const [faceModal, setFaceModal] = useState<'checkin' | 'checkout' | null>(null);
  const [expectedVector, setExpectedVector] = useState<number[] | null>(null);
  const [attendanceNotice, setAttendanceNotice] = useState('');

  // Completion / photo submission modal
  const [submitTask, setSubmitTask] = useState<WorkforceTask | null>(null);
  const [submitPhotos, setSubmitPhotos] = useState<WorkPhotoRecord[]>([]);
  const [uploadingPhase, setUploadingPhase] = useState<'before' | 'after' | null>(null);
  const [workSummary, setWorkSummary] = useState('');
  const [submittingWork, setSubmittingWork] = useState(false);
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);

  const beforeFileRef = useRef<HTMLInputElement | null>(null);
  const afterFileRef = useRef<HTMLInputElement | null>(null);

  // Live GPS location sharing (consent-based, shift-only)
  const [sharingLocation, setSharingLocation] = useState(false);
  const [locationStatus, setLocationStatus] = useState<WorkerLocationStatus>('Available');
  const [lastGpsLabel, setLastGpsLabel] = useState('');
  const [gpsError, setGpsError] = useState('');
  const watchIdRef = useRef<number | null>(null);
  const lastLocPushRef = useRef<number>(0);

  // Subscribe to workforce_workers once authenticated
  useEffect(() => {
    if (!authReady || !user) {
      setWorkers([]);
      setWorkersError('');
      return;
    }
    setWorkersError('');
    const unsub = subscribeWorkforceWorkers(
      (list) => {
        setWorkers(list);
        // Restore previously selected worker if still valid
        if (!activeWorker) {
          const savedId = sessionStorage.getItem(SESSION_KEY);
          const matchedByAuth = list.find((w) => w.authUid && w.authUid === user.uid && w.active);
          if (matchedByAuth) {
            setActiveWorker(matchedByAuth);
          } else if (savedId) {
            const found = list.find((w) => w.id === savedId && w.active);
            if (found) setActiveWorker(found);
          }
        } else {
          const refreshed = list.find((w) => w.id === activeWorker.id);
          if (refreshed) setActiveWorker(refreshed);
        }
      },
      () => {
        setWorkersError(
          'Unable to load the worker roster right now. Check your connection and try signing in again.'
        );
      }
    );
    return () => unsub();
  }, [authReady, user, isAdmin, activeWorker?.id]);

  // Subscribe to worker-scoped attendance, tasks & notifications
  useEffect(() => {
    if (!activeWorker) {
      setAttendance([]);
      setTasks([]);
      setNotifications([]);
      return;
    }
    const u1 = subscribeAttendance(setAttendance, undefined, activeWorker.id);
    const u2 = subscribeTasks(setTasks, undefined, activeWorker.id);
    const u3 = subscribeWorkforceNotifications('worker', setNotifications, activeWorker.id);
    return () => {
      u1();
      u2();
      u3();
    };
  }, [activeWorker?.id]);

  // Subscribe to photos when work completion modal is open
  useEffect(() => {
    if (!submitTask) {
      setSubmitPhotos([]);
      return;
    }
    const unsub = subscribeWorkPhotos(setSubmitPhotos, submitTask.id);
    return () => unsub();
  }, [submitTask?.id]);

  // Consent-based live location watcher (throttled every 15s)
  useEffect(() => {
    if (!sharingLocation || !activeWorker) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }
    if (!navigator.geolocation) {
      setGpsError('GPS is not supported on this device/browser.');
      setSharingLocation(false);
      return;
    }
    setGpsError('');
    const currentTask = tasks.find((t) => ['On the Way', 'Arrived', 'Work Started'].includes(t.status));

    const pushCoords = (pos: GeolocationPosition, force = false) => {
      const now = Date.now();
      if (!force && now - lastLocPushRef.current < 15_000) return;
      lastLocPushRef.current = now;
      const { latitude, longitude, accuracy } = pos.coords;
      setLastGpsLabel(
        `${latitude.toFixed(4)}, ${longitude.toFixed(4)} · updated ${new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        })}`
      );
      void upsertWorkerLocation({
        worker: activeWorker,
        lat: latitude,
        lng: longitude,
        accuracyMeters: accuracy,
        sharingActive: true,
        status: locationStatus,
        currentTaskId: currentTask?.id || '',
        currentTaskCode: currentTask?.taskCode || '',
        source: 'gps_live',
      });
    };

    navigator.geolocation.getCurrentPosition(
      (pos) => pushCoords(pos, true),
      (err) => {
        setGpsError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission denied. Enable GPS in browser settings to share your location.'
            : 'Unable to acquire GPS signal right now.'
        );
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    );

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => pushCoords(pos, false),
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 10_000 }
    );

    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [sharingLocation, activeWorker?.id, locationStatus, tasks]);

  const today = getTodayDateStr();
  const todayAttendance = useMemo(
    () => attendance.find((a) => a.date === today) || null,
    [attendance, today]
  );

  const stats = useMemo(() => {
    const todaysTasks = tasks.filter((t) => t.scheduledDate === today);
    const completed = tasks.filter((t) =>
      ['Approved', 'Delivered to Customer', 'Work Completed', 'Waiting for Admin Approval'].includes(
        t.status
      )
    );
    const pending = tasks.filter(
      (t) => !['Approved', 'Delivered to Customer'].includes(t.status)
    );
    const currentMonth = today.slice(0, 7);
    const monthPresent = attendance.filter(
      (a) => a.date.startsWith(currentMonth) && (a.status === 'Present' || a.status === 'Late' || a.status === 'Half Day')
    ).length;
    return {
      todayCount: todaysTasks.length,
      completedCount: completed.length,
      pendingCount: pending.length,
      monthPresent,
    };
  }, [tasks, attendance, today]);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const handleWorkerPinLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (!user) {
      setLoginError('Please sign in with Google first to connect securely to the RS Landscaping database.');
      return;
    }
    setLoginBusy(true);
    try {
      const code = workerCodeInput.trim().toUpperCase();
      const target = workers.find((w) => w.workerCode.toUpperCase() === code && w.active);
      if (!target) {
        setLoginError(
          workers.length === 0
            ? 'No workers found yet. Please open the Admin CRM (#admin → Workforce CRM) and seed the demo workers first.'
            : `Worker ID "${code}" was not found or is inactive.`
        );
        return;
      }
      if (phoneInput.trim() && target.phone.replace(/\D/g, '') !== phoneInput.replace(/\D/g, '')) {
        setLoginError('Mobile number does not match this Worker ID.');
        return;
      }
      const ok = await verifyPasscode(pinInput.trim(), target.passcodeHash);
      if (!ok) {
        setLoginError('Incorrect PIN. Please check your 4-digit passcode and try again.');
        return;
      }
      setActiveWorker(target);
      sessionStorage.setItem(SESSION_KEY, target.id);
      setAttendanceNotice('');
      notify(`Welcome back, ${target.name}!`, 'success');
    } catch {
      setLoginError('Unable to verify credentials. Please try again.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleQuickDemoFill = (code: string, phone: string, pin: string) => {
    setWorkerCodeInput(code);
    setPhoneInput(phone);
    setPinInput(pin);
    setLoginError('');
  };

  const handleSwitchWorker = () => {
    if (activeWorker && sharingLocation) {
      void stopWorkerLocationSharing(activeWorker.id);
    }
    setSharingLocation(false);
    sessionStorage.removeItem(SESSION_KEY);
    setActiveWorker(null);
    setActiveTab('home');
    setAttendanceNotice('');
  };

  const openAttendanceScanner = async (mode: 'checkin' | 'checkout') => {
    if (!activeWorker) return;
    setExpectedVector(null);
    if (activeWorker.hasFaceProfile) {
      try {
        const bio = await fetchBiometricProfile(activeWorker.id);
        if (bio?.matchVector?.length === 64) {
          setExpectedVector(bio.matchVector);
        }
      } catch {
        // Proceed with live liveness verification if profile read is unavailable
      }
    }
    setFaceModal(mode);
  };

  const handleAttendanceVerified = async (result: FaceScanResult) => {
    if (!activeWorker || !faceModal) return;
    try {
      if (faceModal === 'checkin') {
        const rec = await recordCheckIn({
          worker: activeWorker,
          lat: result.gpsLat,
          lng: result.gpsLng,
          address:
            result.gpsLat && result.gpsLng
              ? `GPS ${result.gpsLat.toFixed(4)}, ${result.gpsLng.toFixed(4)}`
              : 'Field check-in',
          photoUrl: result.photoUrl,
          verificationMethod: result.method,
          livenessScore: result.livenessScore,
        });
        const msg = `Your attendance has been successfully recorded at ${formatTimeShort(rec.checkInTime)}.`;
        if (result.gpsLat && result.gpsLng) {
          void upsertWorkerLocation({
            worker: activeWorker,
            lat: result.gpsLat,
            lng: result.gpsLng,
            sharingActive: true,
            status: 'Available',
            source: 'checkin',
          });
          setSharingLocation(true);
          setLocationStatus('Available');
        }
        setAttendanceNotice(msg);
        notify(msg, 'success');
      } else if (todayAttendance) {
        await recordCheckOut({
          worker: activeWorker,
          existing: todayAttendance,
          lat: result.gpsLat,
          lng: result.gpsLng,
          photoUrl: result.photoUrl,
        });
        void stopWorkerLocationSharing(activeWorker.id);
        setSharingLocation(false);
        const msg = `Checked out successfully at ${formatTimeShort(new Date().toISOString())}. Great work today!`;
        setAttendanceNotice(msg);
        notify(msg, 'success');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save attendance record.', 'error');
    } finally {
      setFaceModal(null);
    }
  };

  const getCurrentGps = (): Promise<{ lat: number; lng: number }> =>
    new Promise((resolve) => {
      if (!navigator.geolocation) return resolve({ lat: 0, lng: 0 });
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => resolve({ lat: 0, lng: 0 }),
        { enableHighAccuracy: true, timeout: 4500 }
      );
    });

  const handleAdvanceTask = async (task: WorkforceTask) => {
    if (!activeWorker) return;
    const action = WORKER_NEXT_ACTION[task.status];
    if (!action) return;

    if (task.status === 'Work Started') {
      setWorkSummary(task.workSummary || '');
      setSubmitTask(task);
      return;
    }

    setUpdatingTaskId(task.id);
    try {
      const gps = await getCurrentGps();
      await updateTaskStatus({
        task,
        status: action.next,
        note: `${activeWorker.workerCode} – ${activeWorker.name}: ${action.label}`,
        actorName: activeWorker.name,
        actorRole: 'worker',
        gpsLat: gps.lat,
        gpsLng: gps.lng,
      });
      if (gps.lat && gps.lng) {
        const mappedStatus: WorkerLocationStatus =
          action.next === 'On the Way'
            ? 'On the Way'
            : action.next === 'Arrived' || action.next === 'Work Started'
              ? 'At Site'
              : 'Available';
        setLocationStatus(mappedStatus);
        void upsertWorkerLocation({
          worker: activeWorker,
          lat: gps.lat,
          lng: gps.lng,
          sharingActive: true,
          status: mappedStatus,
          currentTaskId: task.id,
          currentTaskCode: task.taskCode,
          source: 'task_update',
        });
      }
      notify(`Status updated to "${action.next}"`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update task status.', 'error');
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const handlePhotoSelect = async (phase: 'before' | 'after', files: FileList | null) => {
    if (!files || !files.length || !submitTask || !activeWorker) return;
    setUploadingPhase(phase);
    try {
      for (const file of Array.from(files)) {
        const url = await uploadWorkforcePhoto('tasks', file, `${submitTask.taskCode}_${phase}`);
        await addWorkPhoto({
          taskId: submitTask.id,
          taskCode: submitTask.taskCode,
          workerId: activeWorker.id,
          workerName: activeWorker.name,
          phase,
          photoUrl: url,
          caption: phase === 'before' ? 'Before work photo' : 'After work photo',
        });
      }
      notify(`Uploaded ${files.length} ${phase} photo(s).`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Photo upload failed.', 'error');
    } finally {
      setUploadingPhase(null);
      if (beforeFileRef.current) beforeFileRef.current.value = '';
      if (afterFileRef.current) afterFileRef.current.value = '';
    }
  };

  const handleSubmitWorkForApproval = async () => {
    if (!submitTask || !activeWorker) return;
    setSubmittingWork(true);
    try {
      const gps = await getCurrentGps();
      await updateTaskStatus({
        task: submitTask,
        status: 'Waiting for Admin Approval',
        note: workSummary.trim() || 'Completed work and uploaded before/after photos for review.',
        actorName: activeWorker.name,
        actorRole: 'worker',
        gpsLat: gps.lat,
        gpsLng: gps.lng,
        workSummary: workSummary.trim(),
        adminRejectionNote: '',
      });
      notify('Your work has been submitted successfully. Waiting for admin approval.', 'success');
      setSubmitTask(null);
      setWorkSummary('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not submit completed work.', 'error');
    } finally {
      setSubmittingWork(false);
    }
  };

  const copyFeedbackLink = async (token: string) => {
    try {
      await navigator.clipboard.writeText(buildFeedbackUrl(token));
      notify('Customer feedback link copied!', 'success');
    } catch {
      notify('Could not copy link automatically.', 'error');
    }
  };

  // ---------------------------------------------------------------------------
  // LOGIN VIEW
  // ---------------------------------------------------------------------------
  if (!activeWorker) {
    return (
      <div className="min-h-screen bg-[#F7F9F5] text-[#202820] flex flex-col">
        {/* Top Bar */}
        <header className="px-4 sm:px-8 h-16 flex items-center justify-between border-b border-[#DCE6DE] bg-white/90 sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/Premium_RS_Landscaping_Logo_e2586ade.png"
              alt="RS Landscaping"
              className="h-9 w-auto object-contain"
            />
            <div className="leading-tight">
              <p className="text-sm font-bold text-[#164B35]">RS Landscaping</p>
              <p className="text-[11px] font-medium text-[#3B8F52]">Worker Field Portal</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <WorkerPortalDownload compact label="Download App" />
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE6DE] text-xs font-medium text-[#164B35] hover:bg-[#EEF4EF] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Main Website</span>
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* Left 3D Brand Showcase (no backdrop-filter over WebGL) */}
            <div className="rounded-3xl bg-[#164B35] text-white overflow-hidden shadow-xl border border-[#246146] flex flex-col justify-between p-6 sm:p-8">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[#A5D66D] text-[11px] font-semibold">
                  <Sparkles className="w-3.5 h-3.5" />
                  Field Crew Portal
                </span>
                <h1 className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight">
                  Simple Daily Work, Attendance & Photos
                </h1>
                <p className="mt-2 text-sm text-white/80 leading-relaxed">
                  Mark face-verified check-in, navigate to customer gardens, upload before & after
                  photos, and track approved jobs in one easy mobile screen.
                </p>
              </div>
              <div className="mt-4 h-56 sm:h-64 rounded-2xl overflow-hidden bg-[#103827] border border-white/10">
                <LandscapingHero3D />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                {[
                  { label: 'Face Check-In', icon: Fingerprint },
                  { label: 'Live Maps', icon: Navigation },
                  { label: 'Photo Proof', icon: Camera },
                ].map((f) => {
                  const Icon = f.icon;
                  return (
                    <div key={f.label} className="rounded-xl bg-white/10 py-2.5 px-2">
                      <Icon className="w-4 h-4 mx-auto text-[#A5D66D]" />
                      <p className="mt-1 text-[11px] font-medium text-white/90">{f.label}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Login Panel */}
            <div className="rounded-3xl bg-white border border-[#DCE6DE] shadow-xl p-6 sm:p-8 flex flex-col justify-center">
              <h2 className="text-xl font-bold text-[#164B35]">Worker Sign In</h2>
              <p className="text-sm text-[#52665A] mt-1">
                Enter your Worker ID and 4-digit PIN to open today’s shift.
              </p>

              {/* Step 1: Secure Cloud Connection */}
              {!authReady ? (
                <div className="mt-6 flex items-center gap-2 text-sm text-[#52665A]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#164B35]" />
                  Checking secure session...
                </div>
              ) : !user ? (
                <div className="mt-5 p-4 rounded-2xl bg-[#F4F8F4] border border-[#DCE6DE] space-y-3">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="w-5 h-5 text-[#164B35] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-[#164B35]">
                        Connect your device securely
                      </p>
                      <p className="text-xs text-[#52665A] mt-0.5">
                        Sign in with Google first to sync live attendance, tasks, and photos with
                        RS Landscaping.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="w-full py-3 rounded-xl bg-[#164B35] text-white text-sm font-semibold hover:bg-[#1E6045] cursor-pointer transition-colors"
                  >
                    Sign In with Google
                  </button>
                </div>
              ) : (
                <div className="mt-4 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#EEF6F0] border border-[#CBE0D0] text-xs text-[#164B35]">
                  <span className="truncate font-medium">Connected: {user.email}</span>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="text-[11px] underline shrink-0 cursor-pointer"
                  >
                    Sign out
                  </button>
                </div>
              )}

              {workersError && (
                <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{workersError}</span>
                </div>
              )}

              <form onSubmit={handleWorkerPinLogin} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#202820] mb-1.5">
                    Worker ID
                  </label>
                  <input
                    type="text"
                    value={workerCodeInput}
                    onChange={(e) => setWorkerCodeInput(e.target.value.toUpperCase())}
                    placeholder="W-001"
                    required
                    className="w-full px-4 py-3 rounded-xl border border-[#CED9D1] bg-[#FAFCFA] text-base font-semibold tracking-wide focus:outline-none focus:ring-2 focus:ring-[#3B8F52]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#202820] mb-1.5">
                    Mobile Number (optional check)
                  </label>
                  <input
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="9848011001"
                    className="w-full px-4 py-3 rounded-xl border border-[#CED9D1] bg-[#FAFCFA] text-base focus:outline-none focus:ring-2 focus:ring-[#3B8F52]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#202820] mb-1.5">
                    4-Digit PIN
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="••••"
                    required
                    className="w-full px-4 py-3 rounded-xl border border-[#CED9D1] bg-[#FAFCFA] text-base tracking-[0.35em] focus:outline-none focus:ring-2 focus:ring-[#3B8F52]"
                  />
                </div>

                {loginError && (
                  <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                    {loginError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loginBusy || !user}
                  className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-[#3B8F52] text-white text-base font-semibold hover:bg-[#317A45] disabled:opacity-55 cursor-pointer transition-colors"
                >
                  {loginBusy ? <Loader2 className="w-5 h-5 animate-spin" /> : <KeyRound className="w-5 h-5" />}
                  Open My Worker Portal
                </button>
              </form>

              {/* Demo Workers Quick-Fill (visible to signed-in admins / preview) */}
              {isAdmin && (
                <div className="mt-6 pt-5 border-t border-[#E5ECE6]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#52665A] mb-2.5">
                    Demo Crew Quick-Fill (Admin Preview)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {INITIAL_WORKFORCE_DEMO_WORKERS.map((d) => (
                      <button
                        key={d.workerCode}
                        type="button"
                        onClick={() => handleQuickDemoFill(d.workerCode, d.phone, d.demoPin)}
                        className="text-left px-2.5 py-2 rounded-xl border border-[#DCE6DE] bg-[#F7F9F5] hover:bg-[#EAF3EB] transition-colors cursor-pointer"
                      >
                        <p className="text-xs font-bold text-[#164B35]">
                          {d.workerCode} · {d.name}
                        </p>
                        <p className="text-[10px] text-[#52665A]">PIN: {d.demoPin}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // AUTHENTICATED WORKER PORTAL (MOBILE-FIRST BIG BUTTON UI)
  // ---------------------------------------------------------------------------
  const beforePhotos = submitPhotos.filter((p) => p.phase === 'before');
  const afterPhotos = submitPhotos.filter((p) => p.phase === 'after');

  return (
    <div className="min-h-screen bg-[#F7F9F5] text-[#202820] pb-24 sm:pb-10">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#164B35] text-white shadow-md">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={activeWorker.photoUrl || '/assets/aistudio/Premium_RS_Landscaping_Logo_e2586ade.png'}
              alt={activeWorker.name}
              className="w-9 h-9 rounded-full object-cover border-2 border-[#A5D66D] bg-white shrink-0"
            />
            <div className="min-w-0 leading-tight">
              <p className="text-sm font-bold truncate">{activeWorker.name}</p>
              <p className="text-[11px] text-[#A5D66D] truncate">
                {activeWorker.workerCode} · RS Landscaping
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <WorkerPortalDownload
              compact
              label="Download"
              className="bg-white/10 hover:bg-white/20 text-white border border-white/20 px-2.5 py-2"
            />
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer relative"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#A5D66D] text-[#164B35] text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="fixed sm:absolute right-3 sm:right-0 top-16 sm:top-12 w-[calc(100vw-1.5rem)] sm:w-80 bg-white text-[#202820] rounded-2xl shadow-2xl border border-[#DCE6DE] p-3 z-50 max-h-80 overflow-y-auto">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#E5ECE6]">
                    <p className="text-xs font-bold text-[#164B35]">Updates</p>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="p-1 text-[#52665A] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-[#52665A] py-4 text-center">No alerts right now.</p>
                  ) : (
                    <div className="space-y-2">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => void markWorkforceNotificationRead(n.id)}
                          className={`w-full text-left p-2.5 rounded-xl border text-xs cursor-pointer ${
                            n.read
                              ? 'bg-white border-[#E5ECE6]'
                              : 'bg-[#EEF6F0] border-[#B7D7BF]'
                          }`}
                        >
                          <p className="font-semibold text-[#164B35]">{n.title}</p>
                          <p className="text-[#52665A] mt-0.5">{n.message}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleSwitchWorker}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
              title="Switch worker / Log out"
              aria-label="Log out"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Desktop inline nav tabs */}
        <div className="hidden sm:flex max-w-3xl mx-auto px-4 pb-2.5 gap-2">
          {[
            { id: 'home' as const, label: 'Home', icon: Home },
            { id: 'tasks' as const, label: `My Tasks (${tasks.length})`, icon: ClipboardList },
            { id: 'history' as const, label: 'Attendance History', icon: History },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  active ? 'bg-white text-[#164B35]' : 'text-white/85 hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-5 space-y-5">
        <AnimatePresence mode="wait">
          {activeTab === 'home' && (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="space-y-5"
            >
              {/* Welcome Card */}
              <div className="rounded-3xl bg-gradient-to-br from-[#164B35] to-[#286F4D] text-white p-5 sm:p-6 shadow-lg">
                <p className="text-xs font-medium text-[#A5D66D]">
                  {new Date().toLocaleDateString('en-IN', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
                <h1 className="mt-1 text-2xl font-bold">
                  {getGreeting()}, {activeWorker.name}!
                </h1>
                <p className="text-sm text-white/80 mt-0.5">{activeWorker.role}</p>

                {/* Primary Check-In / Check-Out CTA */}
                <div className="mt-5">
                  {!todayAttendance ? (
                    <button
                      type="button"
                      onClick={() => void openAttendanceScanner('checkin')}
                      className="w-full py-4 px-5 rounded-2xl bg-[#A5D66D] text-[#164B35] text-base font-extrabold flex items-center justify-center gap-2.5 shadow-md hover:bg-[#B4E082] cursor-pointer transition-colors"
                    >
                      <Camera className="w-6 h-6" />
                      CHECK IN WITH FACE SCAN
                    </button>
                  ) : !todayAttendance.checkOutTime ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 bg-white/15 rounded-2xl px-4 py-3 text-sm">
                        <span className="inline-flex items-center gap-2 font-semibold">
                          <CheckCircle2 className="w-5 h-5 text-[#A5D66D]" />
                          Checked in at {formatTimeShort(todayAttendance.checkInTime)}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#A5D66D] text-[#164B35] text-[11px] font-bold">
                          {todayAttendance.status}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void openAttendanceScanner('checkout')}
                        className="w-full py-4 px-5 rounded-2xl bg-white text-[#164B35] text-base font-extrabold flex items-center justify-center gap-2.5 shadow-md hover:bg-[#F1F6F1] cursor-pointer transition-colors"
                      >
                        <UserCheck className="w-6 h-6 text-[#3B8F52]" />
                        CHECK OUT FOR TODAY
                      </button>
                    </div>
                  ) : (
                    <div className="bg-white/15 rounded-2xl p-4 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-semibold">
                        <CheckCircle2 className="w-5 h-5 text-[#A5D66D]" />
                        Shift complete · {todayAttendance.workingHours.toFixed(1)} hrs logged
                      </span>
                      <span className="text-xs text-white/85">
                        {formatTimeShort(todayAttendance.checkInTime)} –{' '}
                        {formatTimeShort(todayAttendance.checkOutTime)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {attendanceNotice && (
                <div className="rounded-2xl bg-[#E6F4EA] border border-[#96C8A0] text-[#164B35] px-4 py-3 text-sm font-semibold flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 shrink-0 text-[#3B8F52]" />
                  {attendanceNotice}
                </div>
              )}

              {/* Consent-Based Live GPS Location Sharing Card */}
              <div
                className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                  sharingLocation
                    ? 'bg-[#EEF6F0] border-[#3B8F52]'
                    : 'bg-white border-[#DCE6DE]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        sharingLocation ? 'bg-[#3B8F52] text-white' : 'bg-[#EEF5EF] text-[#164B35]'
                      }`}
                    >
                      <Radio className={`w-5 h-5 ${sharingLocation ? 'animate-pulse' : ''}`} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#164B35]">
                        {sharingLocation ? 'Live Location Sharing ON' : 'Share Live Location'}
                      </p>
                      <p className="text-[11px] text-[#52665A] truncate">
                        {sharingLocation
                          ? lastGpsLabel || 'Sending GPS to Admin Dispatch...'
                          : 'Shared only while ON so Admin can assign nearby jobs.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (sharingLocation) {
                        setSharingLocation(false);
                        void stopWorkerLocationSharing(activeWorker.id);
                        notify('Live location sharing stopped.', 'info');
                      } else {
                        setSharingLocation(true);
                        notify('Live GPS sharing enabled for your shift.', 'success');
                      }
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition-colors ${
                      sharingLocation
                        ? 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                        : 'bg-[#164B35] text-white hover:bg-[#1E6045]'
                    }`}
                  >
                    {sharingLocation ? 'Stop' : 'Turn On'}
                  </button>
                </div>

                {gpsError && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                    {gpsError}
                  </p>
                )}

                {sharingLocation && (
                  <div className="grid grid-cols-3 gap-2">
                    {(['Available', 'On the Way', 'At Site'] as WorkerLocationStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setLocationStatus(st)}
                        className={`py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                          locationStatus === st
                            ? 'bg-[#164B35] text-white border-[#164B35]'
                            : 'bg-white text-[#164B35] border-[#CBE0D0] hover:bg-[#F7F9F5]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Big Stat Tiles */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: "Today's Tasks", val: stats.todayCount, color: 'text-[#164B35]' },
                  { label: 'Completed', val: stats.completedCount, color: 'text-[#3B8F52]' },
                  { label: 'Pending', val: stats.pendingCount, color: 'text-amber-700' },
                  { label: 'Month Present', val: `${stats.monthPresent}d`, color: 'text-sky-700' },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="rounded-2xl bg-white border border-[#DCE6DE] p-4 shadow-sm text-center"
                  >
                    <p className={`text-2xl font-extrabold tabular-nums ${s.color}`}>{s.val}</p>
                    <p className="text-xs font-medium text-[#52665A] mt-1">{s.label}</p>
                  </div>
                ))}
              </div>

              {/* Next Priority Tasks Preview */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-[#164B35]">Active Assignments</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('tasks')}
                    className="text-xs font-semibold text-[#3B8F52] hover:underline cursor-pointer"
                  >
                    View all tasks →
                  </button>
                </div>
                {tasks.filter((t) => !['Approved', 'Delivered to Customer'].includes(t.status))
                  .length === 0 ? (
                  <div className="rounded-2xl bg-white border border-[#DCE6DE] p-6 text-center text-sm text-[#52665A]">
                    No active tasks assigned yet. New tasks from Admin will appear here right away.
                  </div>
                ) : (
                  tasks
                    .filter((t) => !['Approved', 'Delivered to Customer'].includes(t.status))
                    .slice(0, 3)
                    .map((task) => {
                      const nextAction = WORKER_NEXT_ACTION[task.status];
                      return (
                        <div
                          key={task.id}
                          className="rounded-2xl bg-white border border-[#DCE6DE] p-4 shadow-sm space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-mono font-bold text-[#3B8F52]">
                                {task.taskCode}
                              </p>
                              <h3 className="text-base font-bold text-[#164B35]">
                                {task.serviceCategory}
                              </h3>
                              <p className="text-sm text-[#202820]">{task.customerName}</p>
                            </div>
                            <span
                              className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border shrink-0 ${
                                TASK_STATUS_STYLE[task.status] || 'bg-gray-100 text-gray-800'
                              }`}
                            >
                              {task.status}
                            </span>
                          </div>
                          <p className="text-xs text-[#52665A] flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 shrink-0 text-[#3B8F52]" />
                            {task.address}
                          </p>
                          <div className="grid grid-cols-2 gap-2">
                            <a
                              href={buildGoogleMapsDirectionsUrl(
                                task.address,
                                task.mapLat,
                                task.mapLng
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="py-2.5 px-3 rounded-xl border border-[#DCE6DE] bg-[#F7F9F5] text-xs font-semibold text-[#164B35] flex items-center justify-center gap-1.5 hover:bg-[#EAF3EB]"
                            >
                              <Navigation className="w-4 h-4" />
                              Navigate
                            </a>
                            {nextAction ? (
                              <button
                                type="button"
                                disabled={updatingTaskId === task.id}
                                onClick={() => void handleAdvanceTask(task)}
                                className="py-2.5 px-3 rounded-xl bg-[#164B35] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#1E6045] cursor-pointer disabled:opacity-60"
                              >
                                {updatingTaskId === task.id ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="w-4 h-4" />
                                )}
                                {nextAction.short}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setActiveTab('tasks')}
                                className="py-2.5 px-3 rounded-xl bg-[#EEF6F0] text-[#164B35] text-xs font-semibold cursor-pointer"
                              >
                                View Details
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                )}
              </section>
            </motion.div>
          )}

          {activeTab === 'tasks' && (
            <motion.div
              key="tasks"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[#164B35]">My Assigned Tasks</h2>
                {tasks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      downloadWorkerTasksListPdf(tasks, activeWorker.workerCode || activeWorker.name);
                      notify('Downloaded all assigned tasks as PDF.', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EEF6F0] border border-[#CBE0D0] text-[#164B35] text-xs font-bold hover:bg-[#DFEEE3] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download All (PDF)
                  </button>
                )}
              </div>
              {tasks.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#DCE6DE] p-8 text-center text-sm text-[#52665A]">
                  You have no assigned tasks yet.
                </div>
              ) : (
                tasks.map((task) => {
                  const nextAction = WORKER_NEXT_ACTION[task.status];
                  const isDone =
                    task.status === 'Approved' || task.status === 'Delivered to Customer';
                  return (
                    <article
                      key={task.id}
                      className="rounded-3xl bg-white border border-[#DCE6DE] p-5 shadow-sm space-y-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-xs font-mono font-bold text-[#3B8F52]">
                            {task.taskCode}
                          </span>
                          <h3 className="text-lg font-bold text-[#164B35]">
                            {task.serviceCategory}
                          </h3>
                          <p className="text-sm font-medium text-[#202820]">{task.customerName}</p>
                        </div>
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border shrink-0 ${
                            TASK_STATUS_STYLE[task.status]
                          }`}
                        >
                          {task.status}
                        </span>
                      </div>

                      {task.adminRejectionNote && (
                        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-800 flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-bold">Admin correction requested:</p>
                            <p>{task.adminRejectionNote}</p>
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#45564C] bg-[#F7F9F5] p-3.5 rounded-2xl border border-[#E5ECE6]">
                        <p className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-[#3B8F52]" />
                          {task.scheduledDate} · {task.scheduledTime || 'Flexible'}
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#3B8F52]" />
                          Est. {task.expectedHours || 2} hrs
                        </p>
                        <p className="sm:col-span-2 flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#3B8F52] shrink-0 mt-0.5" />
                          {task.address}
                        </p>
                      </div>

                      {task.description && (
                        <p className="text-sm text-[#313D35] leading-relaxed">{task.description}</p>
                      )}
                      {task.requirements && (
                        <p className="text-xs text-[#52665A] bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
                          <strong className="text-amber-900">Requirements:</strong>{' '}
                          {task.requirements}
                        </p>
                      )}

                      {/* Quick Action Buttons */}
                      <div className="grid grid-cols-3 gap-2">
                        <a
                          href={buildGoogleMapsDirectionsUrl(
                            task.address,
                            task.mapLat,
                            task.mapLng
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="py-3 px-2.5 rounded-xl bg-[#EEF6F0] border border-[#CBE0D0] text-[#164B35] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#E1F0E5]"
                        >
                          <Navigation className="w-4 h-4 shrink-0" />
                          <span>Navigate</span>
                        </a>
                        <a
                          href={`tel:${task.customerPhone.replace(/\s+/g, '')}`}
                          className="py-3 px-2.5 rounded-xl bg-[#F7F9F5] border border-[#DCE6DE] text-[#202820] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#ECEFEA]"
                        >
                          <Phone className="w-4 h-4 text-[#3B8F52] shrink-0" />
                          <span>Call</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            downloadTaskSheetPdf(task);
                            notify(`Downloaded task sheet ${task.taskCode}.pdf`, 'success');
                          }}
                          className="py-3 px-2.5 rounded-xl bg-[#F7F9F5] border border-[#DCE6DE] text-[#164B35] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#E7F2EA] cursor-pointer"
                        >
                          <Download className="w-4 h-4 shrink-0" />
                          <span>Task PDF</span>
                        </button>
                      </div>

                      {nextAction && (
                        <button
                          type="button"
                          disabled={updatingTaskId === task.id}
                          onClick={() => void handleAdvanceTask(task)}
                          className="w-full py-3.5 px-4 rounded-2xl bg-[#164B35] text-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#1E6045] cursor-pointer disabled:opacity-60"
                        >
                          {updatingTaskId === task.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : task.status === 'Work Started' ? (
                            <Camera className="w-4 h-4" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4" />
                          )}
                          {nextAction.label}
                        </button>
                      )}

                      {task.status === 'Waiting for Admin Approval' && (
                        <div className="flex flex-col sm:flex-row gap-2">
                          <div className="flex-1 rounded-xl bg-orange-50 border border-orange-200 px-3 py-2 text-xs font-medium text-orange-900">
                            Submitted for admin photo approval.
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setWorkSummary(task.workSummary || '');
                              setSubmitTask(task);
                            }}
                            className="px-3.5 py-2 rounded-xl border border-[#DCE6DE] text-xs font-semibold text-[#164B35] hover:bg-[#F7F9F5] cursor-pointer"
                          >
                            Add More Photos
                          </button>
                        </div>
                      )}

                      {isDone && task.feedbackToken && (
                        <div className="rounded-2xl bg-[#EEF6F0] border border-[#CBE0D0] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-[#164B35]">
                            {task.feedbackSubmitted
                              ? 'Customer feedback received!'
                              : 'Share feedback link with customer:'}
                          </p>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void copyFeedbackLink(task.feedbackToken)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#CBE0D0] text-xs font-semibold text-[#164B35] cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              Copy Link
                            </button>
                            <a
                              href={`https://wa.me/${task.customerPhone.replace(/\D/g, '')}?text=${encodeURIComponent(
                                `Thank you for choosing RS Landscaping Services! Please rate our ${task.serviceCategory} work here: ${buildFeedbackUrl(task.feedbackToken)}`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#25D366] text-white text-xs font-semibold"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              WhatsApp
                            </a>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </motion.div>
          )}

          {activeTab === 'history' && (
            <motion.div
              key="history"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              <h2 className="text-lg font-bold text-[#164B35]">My Attendance History</h2>
              {attendance.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#DCE6DE] p-8 text-center text-sm text-[#52665A]">
                  No attendance logs recorded yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {attendance.map((rec) => (
                    <div
                      key={rec.id}
                      className="rounded-2xl bg-white border border-[#DCE6DE] p-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#164B35]">{rec.date}</p>
                        <p className="text-xs text-[#52665A] mt-0.5">
                          In: {formatTimeShort(rec.checkInTime)} · Out:{' '}
                          {rec.checkOutTime ? formatTimeShort(rec.checkOutTime) : 'Active'}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EEF6F0] text-[#164B35]">
                          {rec.status}
                        </span>
                        <p className="text-[11px] text-[#52665A] mt-1 font-mono">
                          {rec.workingHours > 0 ? `${rec.workingHours.toFixed(1)} hrs` : '—'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={onBackHome}
                className="w-full py-3 rounded-xl border border-[#DCE6DE] bg-white text-xs font-semibold text-[#164B35] hover:bg-[#F7F9F5] cursor-pointer"
              >
                ← Back to RS Landscaping Website
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#DCE6DE] flex items-center justify-around py-2 px-3 shadow-[0_-4px_20px_rgba(22,75,53,0.08)]">
        {[
          { id: 'home' as const, label: 'Home', icon: Home },
          { id: 'tasks' as const, label: 'Tasks', icon: ClipboardList },
          { id: 'history' as const, label: 'Attendance', icon: History },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 px-4 py-1.5 rounded-xl cursor-pointer ${
                active ? 'text-[#164B35] bg-[#EEF6F0]' : 'text-[#52665A]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-semibold">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Face Scanner Modal */}
      {faceModal && (
        <FaceScannerModal
          mode="verify"
          workerName={activeWorker.name}
          workerCode={activeWorker.workerCode}
          expectedVector={expectedVector}
          title={faceModal === 'checkin' ? 'Check-In Face Verification' : 'Check-Out Face Verification'}
          allowPinFallback
          onSuccess={handleAttendanceVerified}
          onClose={() => setFaceModal(null)}
        />
      )}

      {/* Before & After Photo Upload + Submit Work Modal */}
      {submitTask && (
        <div className="fixed inset-0 z-[80] bg-[#0F241A]/75 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="px-5 py-4 bg-[#164B35] text-white flex items-center justify-between sticky top-0 z-10">
              <div>
                <h2 className="text-base font-bold">Upload Work Photos & Complete</h2>
                <p className="text-xs text-[#A5D66D]">
                  {submitTask.taskCode} · {submitTask.customerName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubmitTask(null)}
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Before Photos */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-[#164B35]">Before Work Photos</p>
                  <button
                    type="button"
                    disabled={uploadingPhase !== null}
                    onClick={() => beforeFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EEF6F0] text-[#164B35] text-xs font-bold cursor-pointer"
                  >
                    {uploadingPhase === 'before' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    Take / Upload
                  </button>
                  <input
                    ref={beforeFileRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    multiple
                    className="hidden"
                    onChange={(e) => void handlePhotoSelect('before', e.target.files)}
                  />
                </div>
                {beforePhotos.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {beforePhotos.map((p) => (
                      <img
                        key={p.id}
                        src={p.photoUrl}
                        alt="Before work"
                        className="aspect-square rounded-xl object-cover border border-[#DCE6DE]"
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* After Photos */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-[#164B35]">After Work Photos</p>
                  <button
                    type="button"
                    disabled={uploadingPhase !== null}
                    onClick={() => afterFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#164B35] text-white text-xs font-bold cursor-pointer"
                  >
                    {uploadingPhase === 'after' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Camera className="w-3.5 h-3.5" />
                    )}
                    Take / Upload
                  </button>
                  <input
                    ref={afterFileRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    multiple
                    className="hidden"
                    onChange={(e) => void handlePhotoSelect('after', e.target.files)}
                  />
                </div>
                {afterPhotos.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {afterPhotos.map((p) => (
                      <img
                        key={p.id}
                        src={p.photoUrl}
                        alt="After work"
                        className="aspect-square rounded-xl object-cover border border-[#DCE6DE]"
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Summary */}
              <div>
                <label className="block text-sm font-bold text-[#164B35] mb-1.5">
                  Work Summary Note
                </label>
                <textarea
                  rows={3}
                  value={workSummary}
                  onChange={(e) => setWorkSummary(e.target.value)}
                  placeholder="Describe work completed, trimmed areas, waste cleared, or any follow-up needed..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CED9D1] text-sm focus:outline-none focus:ring-2 focus:ring-[#3B8F52]"
                />
              </div>

              <button
                type="button"
                disabled={submittingWork || uploadingPhase !== null}
                onClick={() => void handleSubmitWorkForApproval()}
                className="w-full py-3.5 rounded-2xl bg-[#3B8F52] text-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#317A45] disabled:opacity-60 cursor-pointer"
              >
                {submittingWork ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                Submit for Admin Approval
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

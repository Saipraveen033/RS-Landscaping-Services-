import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Bell,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  History,
  MapPin,
  Plus,
  ScanFace,
  ShieldCheck,
  Star,
  Trash2,
  Users,
  UserCheck,
  UserX,
  Wrench,
} from 'lucide-react';
import {
  AttendanceRecord,
  AuditLogRecord,
  CustomerFeedbackRecord,
  formatTimeShort,
  getTodayDateStr,
  TASK_STATUS_STYLE,
  WorkerLocation,
  WorkforceNotification,
  WorkforceTask,
  WorkforceWorker,
  WorkPhotoRecord,
} from '../../../types/workforce';
import {
  deleteTask,
  deleteWorkforceWorker,
  downloadCsvFile,
  downloadPdfReport,
  markWorkforceNotificationRead,
  saveBiometricProfile,
  seedDemoWorkforce,
  subscribeAttendance,
  subscribeAuditLogs,
  subscribeCustomerFeedback,
  subscribeTasks,
  subscribeWorkerLocations,
  subscribeWorkforceNotifications,
  subscribeWorkforceWorkers,
  subscribeWorkPhotos,
} from '../../../lib/workforceService';
import { encryptBiometricTemplate } from '../../../lib/workforceCrypto';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../Toast';
import { cn, formatCurrency } from '../../../lib/utils';
import { FaceScannerModal, FaceScanResult } from '../../workforce/FaceScannerModal';
import { TaskLocationsMap } from '../../workforce/TaskLocationsMap';
import {
  ManualAttendanceModal,
  TaskFormModal,
  TaskReviewDrawer,
  WorkerFormModal,
} from './WorkforceAdminModals';
import { LiveWorkerDispatchPanel } from './LiveWorkerDispatchPanel';
import { WorkerPortalDownload } from '../../worker/WorkerPortalDownload';
import { downloadTaskSheetPdf, downloadWorkerTasksListPdf } from '../../../lib/workforceTaskPdf';
import type { ServiceBooking } from '../../../types/serviceBooking';

interface WorkforceAdminModuleProps {
  bookings: ServiceBooking[];
  whatsappNumber: string;
  currencySymbol: string;
}

type WfSubTab =
  | 'overview'
  | 'live_map'
  | 'workers'
  | 'attendance'
  | 'tasks'
  | 'approvals'
  | 'feedback'
  | 'reports';

export function WorkforceAdminModule({
  bookings,
  whatsappNumber,
  currencySymbol,
}: WorkforceAdminModuleProps) {
  const { user } = useAuth();
  const { notify } = useToast();

  const [subTab, setSubTab] = useState<WfSubTab>('overview');
  const [workers, setWorkers] = useState<WorkforceWorker[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [tasks, setTasks] = useState<WorkforceTask[]>([]);
  const [photos, setPhotos] = useState<WorkPhotoRecord[]>([]);
  const [feedback, setFeedback] = useState<CustomerFeedbackRecord[]>([]);
  const [notifications, setNotifications] = useState<WorkforceNotification[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [workerLocations, setWorkerLocations] = useState<WorkerLocation[]>([]);

  const [seeding, setSeeding] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [workerModal, setWorkerModal] = useState<{ open: boolean; worker: WorkforceWorker | null }>({
    open: false,
    worker: null,
  });
  const [enrollWorker, setEnrollWorker] = useState<WorkforceWorker | null>(null);
  const [taskModal, setTaskModal] = useState<{ open: boolean; task: WorkforceTask | null }>({
    open: false,
    task: null,
  });
  const [reviewTask, setReviewTask] = useState<WorkforceTask | null>(null);
  const [manualAttOpen, setManualAttOpen] = useState(false);
  const [attDateFilter, setAttDateFilter] = useState(getTodayDateStr());

  useEffect(() => {
    const u1 = subscribeWorkforceWorkers(setWorkers);
    const u2 = subscribeAttendance(setAttendance);
    const u3 = subscribeTasks(setTasks);
    const u4 = subscribeWorkPhotos(setPhotos);
    const u5 = subscribeCustomerFeedback(setFeedback);
    const u6 = subscribeWorkforceNotifications('admin', setNotifications);
    const u7 = subscribeAuditLogs(setAuditLogs);
    const u8 = subscribeWorkerLocations(setWorkerLocations);
    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
      u7();
      u8();
    };
  }, []);

  const today = getTodayDateStr();
  const activeWorkers = useMemo(() => workers.filter((w) => w.active), [workers]);
  const todayAtt = useMemo(() => attendance.filter((a) => a.date === today), [attendance, today]);
  const presentToday = todayAtt.filter((a) => a.status === 'Present' || a.status === 'Late' || a.status === 'Half Day').length;
  const absentToday = Math.max(0, activeWorkers.length - presentToday);
  const currentlyWorking = tasks.filter((t) => ['On the Way', 'Arrived', 'Work Started'].includes(t.status)).length;
  const tasksAssigned = tasks.filter((t) => t.status === 'Assigned' || t.status === 'Accepted').length;
  const tasksInProgress = tasks.filter((t) => ['On the Way', 'Arrived', 'Work Started'].includes(t.status)).length;
  const tasksCompleted = tasks.filter((t) => ['Work Completed', 'Approved', 'Delivered to Customer'].includes(t.status)).length;
  const pendingApprovals = tasks.filter((t) => t.status === 'Waiting for Admin Approval');
  const avgRating = feedback.length
    ? (feedback.reduce((sum, f) => sum + f.rating, 0) / feedback.length).toFixed(1)
    : '—';
  const unreadNotifs = notifications.filter((n) => !n.read).length;

  // Chart data: last 7 days attendance & monthly task overview
  const dailyChartData = useMemo(() => {
    const rows: { day: string; Present: number; Late: number; Tasks: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const dayAtt = attendance.filter((a) => a.date === iso);
      rows.push({
        day: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        Present: dayAtt.filter((a) => a.status === 'Present').length,
        Late: dayAtt.filter((a) => a.status === 'Late').length,
        Tasks: tasks.filter((t) => t.scheduledDate === iso).length,
      });
    }
    return rows;
  }, [attendance, tasks]);

  const monthlyPerformance = useMemo(() => {
    const map = new Map<string, { month: string; Completed: number; Assigned: number }>();
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      map.set(key, {
        month: d.toLocaleDateString('en-IN', { month: 'short' }),
        Completed: 0,
        Assigned: 0,
      });
    }
    tasks.forEach((t) => {
      const key = t.scheduledDate.slice(0, 7);
      const row = map.get(key);
      if (!row) return;
      row.Assigned++;
      if (['Approved', 'Delivered to Customer', 'Work Completed'].includes(t.status)) {
        row.Completed++;
      }
    });
    return Array.from(map.values());
  }, [tasks]);

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      const count = await seedDemoWorkforce();
      notify(
        count > 0
          ? `Added ${count} demo workers (W-001 Ramesh through W-006 Prasad)!`
          : 'All 6 demo workers are already present.',
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to seed demo workers.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleEnrollComplete = async (res: FaceScanResult) => {
    if (!enrollWorker || res.method !== 'face_liveness') return;
    try {
      const enc = await encryptBiometricTemplate(enrollWorker.workerCode, res.vector);
      await saveBiometricProfile({
        worker: enrollWorker,
        encryptedTemplate: enc.encryptedTemplate,
        iv: enc.iv,
        descriptorDigest: enc.descriptorDigest,
        matchVector: res.vector,
        photoUrl: res.photoUrl || undefined,
      });
      notify(`Encrypted face profile saved for ${enrollWorker.name}!`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save face profile.', 'error');
    } finally {
      setEnrollWorker(null);
    }
  };

  const nextWorkerCode = `W-${String(workers.length + 1).padStart(3, '0')}`;
  const filteredAttendance = attendance.filter((a) => !attDateFilter || a.date === attDateFilter);

  const exportAttendanceCsv = () => {
    downloadCsvFile(
      `rs-attendance-${attDateFilter || 'all'}.csv`,
      ['Date', 'Worker ID', 'Name', 'Status', 'Check In', 'Check Out', 'Hours', 'Method', 'Liveness', 'GPS', 'Correction Reason'],
      filteredAttendance.map((a) => [
        a.date,
        a.workerCode,
        a.workerName,
        a.status,
        formatTimeShort(a.checkInTime),
        formatTimeShort(a.checkOutTime),
        a.workingHours,
        a.verificationMethod,
        a.livenessScore,
        a.checkInLat ? `${a.checkInLat.toFixed(4)},${a.checkInLng.toFixed(4)}` : '—',
        a.adminCorrectionReason || '',
      ])
    );
  };

  const exportTasksPdf = () => {
    downloadPdfReport(
      'Workforce Task Report',
      `${tasks.length} total tasks · ${tasksCompleted} completed`,
      ['Task ID', 'Customer', 'Service', 'Date', 'Workers', 'Status', 'Price'],
      tasks.map((t) => [
        t.taskCode,
        t.customerName,
        t.serviceCategory,
        t.scheduledDate,
        t.assignedWorkerNames.join(', ') || 'Unassigned',
        t.status,
        t.servicePrice,
      ]),
      'rs-workforce-tasks.pdf'
    );
  };

  const exportPerformanceCsv = () => {
    downloadCsvFile(
      'rs-worker-performance.csv',
      ['Worker ID', 'Name', 'Role', 'Phone', 'Face Enrolled', 'Completed Projects', 'Active'],
      workers.map((w) => [
        w.workerCode,
        w.name,
        w.role,
        w.phone,
        w.hasFaceProfile ? 'Yes' : 'No',
        w.completedProjectsCount,
        w.active ? 'Active' : 'Inactive',
      ])
    );
  };

  const exportFeedbackPdf = () => {
    downloadPdfReport(
      'Customer Feedback Report',
      `${feedback.length} reviews · Average ${avgRating}★`,
      ['Task ID', 'Customer', 'Service', 'Workers', 'Rating', 'Comment'],
      feedback.map((f) => [
        f.taskCode,
        f.customerName,
        f.serviceCategory,
        f.workerNames.join(', '),
        `${f.rating}/5`,
        f.comment,
      ]),
      'rs-customer-feedback.pdf'
    );
  };

  const liveWorkersCount = useMemo(
    () => workerLocations.filter((w) => w.sharingActive).length,
    [workerLocations]
  );

  const SUB_TABS: { id: WfSubTab; label: string; badge?: number }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'live_map', label: 'Live Map & Dispatch', badge: liveWorkersCount },
    { id: 'workers', label: 'Workers & Face ID', badge: workers.length },
    { id: 'attendance', label: 'Attendance' },
    { id: 'tasks', label: 'Tasks & Map', badge: tasks.length },
    { id: 'approvals', label: 'Photo Approvals', badge: pendingApprovals.length },
    { id: 'feedback', label: 'Feedback', badge: feedback.length },
    { id: 'reports', label: 'Reports & Audit' },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#164B35] via-[#1C5B3F] to-[#2B734B] text-white p-6 flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div>
          <p className="text-xs font-medium text-[#A5D66D] uppercase tracking-wider">
            RS Landscaping Workforce CRM
          </p>
          <h1 className="font-display text-2xl sm:text-3xl mt-1">Operations Command Center</h1>
          <p className="text-xs text-white/80 mt-1">
            Live sync with Worker CRM portal · Face verification · Photo approvals · Feedback automation
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="#worker"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#A5D66D] text-[#164B35] text-xs font-bold hover:bg-[#b5e081]"
          >
            Open Worker Portal
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <WorkerPortalDownload
            compact
            label="Download Worker Portal"
            className="bg-white/15 hover:bg-white/25 text-white border border-white/20"
          />

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNotifs((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifs > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#A5D66D] text-[#164B35] text-[10px] font-bold">
                  {unreadNotifs}
                </span>
              )}
            </button>
            {showNotifs && (
              <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white text-[#202820] rounded-2xl shadow-2xl border border-[#DCE6DE] z-40 overflow-hidden">
                <div className="px-4 py-3 bg-[#F7F9F5] border-b border-[#DCE6DE] flex items-center justify-between">
                  <span className="text-xs font-semibold">Live Notifications</span>
                  <button
                    type="button"
                    onClick={() => setShowNotifs(false)}
                    className="text-[11px] text-[#164B35] font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-[#EEF3EE]">
                  {notifications.length === 0 ? (
                    <p className="p-4 text-xs text-[#76877C] text-center">No notifications yet.</p>
                  ) : (
                    notifications.slice(0, 15).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => void markWorkforceNotificationRead(n.id)}
                        className={cn(
                          'w-full text-left p-3 hover:bg-[#F7F9F5] cursor-pointer space-y-0.5',
                          !n.read && 'bg-[#EEF6F0]'
                        )}
                      >
                        <p className="text-xs font-semibold text-[#164B35]">{n.title}</p>
                        <p className="text-[11px] text-[#52665A]">{n.message}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sub Navigation Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scroll-x-touch">
        {SUB_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={cn(
              'inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border',
              subTab === t.id
                ? 'bg-[#164B35] text-white border-[#164B35]'
                : 'bg-white text-[#45564C] border-[#DCE6DE] hover:bg-[#EEF5EF]'
            )}
          >
            {t.label}
            {typeof t.badge === 'number' && t.badge > 0 && (
              <span
                className={cn(
                  'px-1.5 py-0.5 rounded text-[10px] font-mono',
                  subTab === t.id ? 'bg-white/20 text-white' : 'bg-[#EEF5EF] text-[#164B35]'
                )}
              >
                {t.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ======================= OVERVIEW ======================= */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {[
              { label: 'Total Workers', val: activeWorkers.length, icon: Users, accent: 'text-[#164B35]' },
              { label: 'Present Today', val: presentToday, icon: UserCheck, accent: 'text-[#3B8F52]' },
              { label: 'Absent Today', val: absentToday, icon: UserX, accent: 'text-red-600' },
              { label: 'Currently Working', val: currentlyWorking, icon: Wrench, accent: 'text-amber-600' },
              { label: 'Tasks Assigned', val: tasksAssigned, icon: ClipboardList, accent: 'text-sky-700' },
              { label: 'Tasks In Progress', val: tasksInProgress, icon: Clock, accent: 'text-indigo-700' },
              { label: 'Tasks Completed', val: tasksCompleted, icon: CheckCircle2, accent: 'text-[#164B35]' },
              { label: 'Pending Approvals', val: pendingApprovals.length, icon: Camera, accent: 'text-orange-600' },
              { label: 'Avg Feedback', val: `${avgRating}${avgRating === '—' ? '' : ' ★'}`, icon: Star, accent: 'text-amber-500' },
              { label: "Today's Logs", val: todayAtt.length, icon: ShieldCheck, accent: 'text-[#3B8F52]' },
            ].map((k) => {
              const Icon = k.icon;
              return (
                <div
                  key={k.label}
                  className="glass-card p-4 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[#52665A]">{k.label}</span>
                    <Icon className={`w-4 h-4 ${k.accent}`} />
                  </div>
                  <p className="font-display text-2xl text-[#202820] tabular-nums">{k.val}</p>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="glass-panel p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#202820]">7-Day Attendance & Tasks</h3>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2EBE4" />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="Present" fill="#164B35" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Late" fill="#E6A23C" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Tasks" fill="#A5D66D" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-panel p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#202820]">Monthly Task Performance</h3>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyPerformance}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2EBE4" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="Assigned" stroke="#3B8F52" fill="#A5D66D" fillOpacity={0.28} />
                    <Area type="monotone" dataKey="Completed" stroke="#164B35" fill="#164B35" fillOpacity={0.2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {workers.length === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeedDemo()}
                className="px-4 py-2.5 rounded-xl bg-[#A5D66D] text-[#164B35] text-xs font-bold cursor-pointer"
              >
                {seeding ? 'Loading Demo Workers…' : 'Load 6 Demo Workers (Ramesh → Prasad)'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setTaskModal({ open: true, task: null })}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#164B35] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Assign New Task
            </button>
            <button
              type="button"
              onClick={() => setSubTab('live_map')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#164B35] text-xs font-semibold cursor-pointer"
            >
              <MapPin className="w-4 h-4" />
              Track Worker Locations ({liveWorkersCount} Live)
            </button>
            <button
              type="button"
              onClick={() => setSubTab('approvals')}
              className="px-4 py-2.5 rounded-xl bg-white border border-[#DCE6DE] text-[#164B35] text-xs font-semibold cursor-pointer"
            >
              Review Photo Approvals ({pendingApprovals.length})
            </button>
          </div>
        </div>
      )}

      {/* ======================= LIVE MAP & DISPATCH ======================= */}
      {subTab === 'live_map' && (
        <LiveWorkerDispatchPanel
          workers={workers}
          workerLocations={workerLocations}
          tasks={tasks}
          onOpenTaskReview={(t) => setReviewTask(t)}
          onCreateTask={() => setTaskModal({ open: true, task: null })}
          notify={notify}
        />
      )}

      {/* ======================= WORKERS & BIOMETRICS ======================= */}
      {subTab === 'workers' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-display text-[#202820]">Workforce Directory & Face Profiles</h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeedDemo()}
                className="px-3.5 py-2 rounded-xl border border-[#164B35] text-[#164B35] text-xs font-semibold hover:bg-[#EEF5EF] cursor-pointer"
              >
                {seeding ? 'Seeding…' : 'Seed 6 Demo Workers'}
              </button>
              <button
                type="button"
                onClick={() => setWorkerModal({ open: true, worker: null })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#164B35] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Worker
              </button>
            </div>
          </div>

          {workers.length === 0 ? (
            <div className="glass-panel p-10 text-center space-y-3">
              <Users className="w-10 h-10 text-[#3B8F52] mx-auto" />
              <p className="text-sm font-semibold text-[#202820]">No workforce profiles yet</p>
              <p className="text-xs text-[#52665A] max-w-md mx-auto">
                Click &ldquo;Seed 6 Demo Workers&rdquo; to load Ramesh, Suresh, Mahesh, Ravi, Kumar, and Prasad (PINs 1001–1006).
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {workers.map((w) => {
                const wTasks = tasks.filter((t) => t.assignedWorkerIds.includes(w.id)).length;
                const wPresent = attendance.filter((a) => a.workerId === w.id && a.status !== 'Absent').length;
                return (
                  <div key={w.id} className="glass-card p-5 space-y-4">
                    <div className="flex items-start gap-3.5">
                      <div className="w-14 h-14 rounded-2xl bg-[#EEF5EF] border border-[#DCE6DE] overflow-hidden shrink-0">
                        {w.photoUrl ? (
                          <img src={w.photoUrl} alt={w.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center font-display text-lg text-[#164B35]">
                            {w.name.slice(0, 1)}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-[#164B35] bg-[#EEF5EF] px-2 py-0.5 rounded">
                            {w.workerCode}
                          </span>
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${w.active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
                            {w.active ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-[#202820] mt-1 truncate">{w.name}</h3>
                        <p className="text-xs text-[#52665A] truncate">{w.role}</p>
                        <p className="text-[11px] font-mono text-[#52665A]">{w.phone}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center text-[11px] bg-[#F7F9F5] p-2.5 rounded-xl border border-[#E6EEE8]">
                      <div>
                        <p className="font-mono font-bold text-[#164B35]">{wPresent}</p>
                        <p className="text-[#52665A]">Days</p>
                      </div>
                      <div>
                        <p className="font-mono font-bold text-[#164B35]">{wTasks}</p>
                        <p className="text-[#52665A]">Tasks</p>
                      </div>
                      <div>
                        <p className="font-mono font-bold text-[#164B35]">{w.completedProjectsCount || 0}</p>
                        <p className="text-[#52665A]">Done</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setEnrollWorker(w)}
                        className={cn(
                          'flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold cursor-pointer',
                          w.hasFaceProfile
                            ? 'bg-[#E6F2E9] text-[#164B35] border border-[#96C8A0]'
                            : 'bg-[#164B35] text-white'
                        )}
                      >
                        <ScanFace className="w-3.5 h-3.5" />
                        {w.hasFaceProfile ? 'Re-Enroll Face' : 'Register Face ID'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setWorkerModal({ open: true, worker: w })}
                        className="p-2 rounded-xl border border-[#DCE6DE] text-[#164B35] hover:bg-[#F7F9F5] cursor-pointer"
                        title="Edit worker"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void deleteWorkforceWorker(w).then(() => notify(`Deleted ${w.name}.`, 'success'));
                        }}
                        className="p-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                        title="Delete worker"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================= ATTENDANCE ======================= */}
      {subTab === 'attendance' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-display text-[#202820]">Attendance Records</h2>
              <input
                type="date"
                value={attDateFilter}
                onChange={(e) => setAttDateFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-[#DCE6DE] bg-white text-xs"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={exportAttendanceCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCE6DE] bg-white text-xs font-semibold text-[#164B35] cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                disabled={workers.length === 0}
                onClick={() => setManualAttOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#164B35] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Manual Override
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#DCE6DE] overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F2F7F3] text-[#164B35]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Worker</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Check In</th>
                  <th className="px-4 py-3 font-semibold">Check Out</th>
                  <th className="px-4 py-3 font-semibold">Hours</th>
                  <th className="px-4 py-3 font-semibold">Method</th>
                  <th className="px-4 py-3 font-semibold">GPS</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3EE]">
                {filteredAttendance.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-[#76877C]">
                      No attendance records for {attDateFilter}. Workers check in via the Worker Portal or use Manual Override.
                    </td>
                  </tr>
                ) : (
                  filteredAttendance.map((a) => (
                    <tr key={a.id} className="hover:bg-[#FAFDFB]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-[#EEF5EF] overflow-hidden shrink-0">
                            {a.checkInPhotoUrl || a.workerPhotoUrl ? (
                              <img src={a.checkInPhotoUrl || a.workerPhotoUrl} alt={a.workerName} className="w-full h-full object-cover" />
                            ) : null}
                          </div>
                          <div>
                            <p className="font-semibold text-[#202820]">{a.workerName}</p>
                            <p className="font-mono text-[10px] text-[#52665A]">{a.workerCode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono">{a.date}</td>
                      <td className="px-4 py-3 font-mono">{formatTimeShort(a.checkInTime)}</td>
                      <td className="px-4 py-3 font-mono">
                        {a.checkOutTime ? (
                          formatTimeShort(a.checkOutTime)
                        ) : (
                          <span className="text-amber-700 font-semibold">Missing</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono">{a.workingHours ? `${a.workingHours}h` : '—'}</td>
                      <td className="px-4 py-3 capitalize">
                        {a.verificationMethod.replace('_', ' ')}
                        {a.livenessScore > 0 && <span className="text-[#3B8F52] ml-1">({a.livenessScore}%)</span>}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]">
                        {a.checkInLat ? (
                          <a
                            href={`https://www.google.com/maps?q=${a.checkInLat},${a.checkInLng}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#164B35] hover:underline inline-flex items-center gap-1"
                          >
                            <MapPin className="w-3 h-3" />
                            {a.checkInLat.toFixed(3)},{a.checkInLng.toFixed(3)}
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded font-semibold text-[11px]',
                            a.status === 'Present'
                              ? 'bg-emerald-50 text-emerald-800'
                              : a.status === 'Late'
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-red-50 text-red-700'
                          )}
                        >
                          {a.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================= TASKS & MAP ======================= */}
      {subTab === 'tasks' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-display text-[#202820]">Live Task Monitoring & Map</h2>
            <div className="flex flex-wrap items-center gap-2">
              {tasks.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    downloadWorkerTasksListPdf(tasks, 'All-Tasks', { includePrice: true, currencySymbol });
                    notify('Downloaded all task sheets as PDF.', 'success');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#DCE6DE] text-[#164B35] hover:bg-[#EEF5EF] text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download All (PDF)
                </button>
              )}
              <button
                type="button"
                onClick={() => setTaskModal({ open: true, task: null })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#164B35] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Create & Assign Task
              </button>
            </div>
          </div>

          <TaskLocationsMap
            tasks={tasks}
            workerLocations={workerLocations}
            onSelectTask={(t) => setReviewTask(t)}
            onSelectWorker={() => setSubTab('live_map')}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tasks.length === 0 ? (
              <div className="md:col-span-2 glass-panel p-8 text-center text-xs text-[#52665A]">
                No tasks assigned yet. Create a task or import one from Customer Service Bookings.
              </div>
            ) : (
              tasks.map((t) => (
                <div key={t.id} className="glass-card p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs font-bold text-[#164B35]">{t.taskCode}</p>
                      <h3 className="text-base font-semibold text-[#202820]">{t.serviceCategory}</h3>
                      <p className="text-xs text-[#52665A]">{t.customerName} · {t.customerPhone}</p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap ${TASK_STATUS_STYLE[t.status]}`}>
                      {t.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#45564C] line-clamp-2">{t.address}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52665A] pt-2 border-t border-[#E6EEE8]">
                    <span>
                      {t.scheduledDate} · {t.scheduledTime} ·{' '}
                      <strong className="text-[#164B35]">{formatCurrency(t.servicePrice, currencySymbol)}</strong>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setReviewTask(t)}
                        className="px-3 py-1.5 rounded-lg bg-[#164B35] text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Manage
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          downloadTaskSheetPdf(t, { includePrice: true, currencySymbol });
                          notify(`Downloaded ${t.taskCode} task sheet PDF.`, 'success');
                        }}
                        title="Download Task Sheet PDF"
                        aria-label={`Download ${t.taskCode} PDF`}
                        className="p-1.5 rounded-lg border border-[#DCE6DE] text-[#164B35] hover:bg-[#EEF5EF] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setTaskModal({ open: true, task: t })}
                        title="Edit Task"
                        aria-label={`Edit ${t.taskCode}`}
                        className="p-1.5 rounded-lg border border-[#DCE6DE] text-[#164B35] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteTask(t).then(() => notify(`Deleted ${t.taskCode}`, 'success'))}
                        title="Delete Task"
                        aria-label={`Delete ${t.taskCode}`}
                        className="p-1.5 rounded-lg border border-red-200 text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ======================= PHOTO APPROVALS ======================= */}
      {subTab === 'approvals' && (
        <div className="space-y-4">
          <h2 className="text-lg font-display text-[#202820]">
            Work Photograph Verification ({pendingApprovals.length} pending)
          </h2>
          {pendingApprovals.length === 0 ? (
            <div className="glass-panel p-10 text-center space-y-2">
              <CheckCircle2 className="w-9 h-9 text-[#3B8F52] mx-auto" />
              <p className="text-sm font-semibold text-[#202820]">All caught up!</p>
              <p className="text-xs text-[#52665A]">
                When workers upload before/after photos and submit tasks, they appear here for review.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingApprovals.map((t) => {
                const tPhotos = photos.filter((p) => p.taskId === t.id);
                return (
                  <div key={t.id} className="glass-card p-5 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-mono text-xs font-bold text-[#164B35]">{t.taskCode}</p>
                        <h3 className="text-base font-semibold text-[#202820]">{t.serviceCategory}</h3>
                        <p className="text-xs text-[#52665A]">{t.customerName} · {t.assignedWorkerNames.join(', ')}</p>
                      </div>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-orange-50 text-orange-800 border border-orange-200">
                        {tPhotos.length} photos
                      </span>
                    </div>
                    {tPhotos.length > 0 && (
                      <div className="grid grid-cols-4 gap-1.5">
                        {tPhotos.slice(0, 4).map((p) => (
                          <img key={p.id} src={p.photoUrl} alt={p.phase} className="w-full h-16 object-cover rounded-lg border border-[#DCE6DE]" />
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setReviewTask(t)}
                      className="w-full py-2.5 rounded-xl bg-[#164B35] text-white text-xs font-semibold cursor-pointer"
                    >
                      Verify Photos & Approve / Reject
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================= FEEDBACK ======================= */}
      {subTab === 'feedback' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-display text-[#202820]">
              Customer Feedback ({feedback.length}) · Avg {avgRating}★
            </h2>
            <button
              type="button"
              onClick={exportFeedbackPdf}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCE6DE] bg-white text-xs font-semibold text-[#164B35] cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              Export PDF
            </button>
          </div>
          {feedback.length === 0 ? (
            <div className="glass-panel p-10 text-center text-xs text-[#52665A]">
              No customer ratings submitted yet. Approve completed tasks to share secure feedback links.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {feedback.map((f) => (
                <div key={f.id} className="glass-card p-5 space-y-2.5">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-semibold text-[#202820]">{f.customerName}</p>
                      <p className="text-xs text-[#52665A]">
                        {f.taskCode} · {f.serviceCategory}
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5 text-amber-500">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star key={n} className={`w-3.5 h-3.5 ${n <= f.rating ? 'fill-current' : 'opacity-25'}`} />
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-[#202820] leading-relaxed">{f.comment}</p>
                  {f.photoUrl && (
                    <img src={f.photoUrl} alt="Customer feedback" className="w-full h-36 object-cover rounded-xl border border-[#DCE6DE]" />
                  )}
                  <p className="text-[11px] text-[#52665A]">Workers: {f.workerNames.join(', ') || '—'}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================= REPORTS & AUDIT ======================= */}
      {subTab === 'reports' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              { label: 'Attendance Report (CSV)', onClick: exportAttendanceCsv, icon: FileSpreadsheet },
              { label: 'Tasks Report (PDF)', onClick: exportTasksPdf, icon: FileText },
              { label: 'Worker Productivity (CSV)', onClick: exportPerformanceCsv, icon: Download },
              { label: 'Customer Feedback (PDF)', onClick: exportFeedbackPdf, icon: Star },
            ].map((r) => {
              const Icon = r.icon;
              return (
                <button
                  key={r.label}
                  type="button"
                  onClick={r.onClick}
                  className="glass-card p-5 text-left flex items-center gap-3 hover:border-[#164B35] cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#EEF5EF] text-[#164B35] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#202820]">{r.label}</p>
                    <p className="text-[11px] text-[#52665A]">Instant download</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="bg-white rounded-2xl border border-[#DCE6DE] overflow-hidden">
            <div className="px-5 py-3.5 bg-[#F2F7F3] border-b border-[#DCE6DE] flex items-center gap-2">
              <History className="w-4 h-4 text-[#164B35]" />
              <h3 className="text-sm font-semibold text-[#164B35]">Security & Admin Audit Logs</h3>
            </div>
            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FAFDFB] text-[#52665A] sticky top-0">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Action</th>
                    <th className="px-4 py-2.5 font-semibold">Module</th>
                    <th className="px-4 py-2.5 font-semibold">Actor</th>
                    <th className="px-4 py-2.5 font-semibold">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3EE]">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="px-4 py-2.5 font-semibold text-[#202820]">{log.action}</td>
                      <td className="px-4 py-2.5 text-[#52665A]">{log.module}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-[#52665A]">{log.actorEmail}</td>
                      <td className="px-4 py-2.5 text-[#45564C]">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {workerModal.open && (
        <WorkerFormModal
          worker={workerModal.worker}
          nextCode={nextWorkerCode}
          onSaved={(msg) => notify(msg, 'success')}
          onClose={() => setWorkerModal({ open: false, worker: null })}
        />
      )}
      {enrollWorker && (
        <FaceScannerModal
          mode="enroll"
          workerName={enrollWorker.name}
          workerCode={enrollWorker.workerCode}
          allowPinFallback={false}
          onSuccess={handleEnrollComplete}
          onClose={() => setEnrollWorker(null)}
        />
      )}
      {taskModal.open && (
        <TaskFormModal
          task={taskModal.task}
          workers={workers}
          bookings={bookings}
          onSaved={(msg) => notify(msg, 'success')}
          onClose={() => setTaskModal({ open: false, task: null })}
        />
      )}
      {manualAttOpen && (
        <ManualAttendanceModal
          workers={workers}
          onSaved={(msg) => notify(msg, 'success')}
          onClose={() => setManualAttOpen(false)}
        />
      )}
      {reviewTask && (
        <TaskReviewDrawer
          task={reviewTask}
          photos={photos}
          adminEmail={user?.email || 'admin@rslandscaping.in'}
          whatsappNumber={whatsappNumber}
          onUpdated={(msg) => notify(msg, 'success')}
          onClose={() => setReviewTask(null)}
        />
      )}
    </div>
  );
}

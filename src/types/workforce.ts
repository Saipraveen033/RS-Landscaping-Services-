import { Timestamp } from 'firebase/firestore';

export const WORKFORCE_ROLES = [
  'Lawn & Grass Cutting Specialist',
  'Garden Maintenance Technician',
  'Tree Trimming & Pruning Specialist',
  'Plant Installation Expert',
  'Irrigation Technician',
  'Landscape Designer',
  'Field Supervisor',
] as const;

export type WorkforceRole = (typeof WORKFORCE_ROLES)[number];

export const TASK_SERVICE_CATEGORIES = [
  'Grass Cutting',
  'Garden Maintenance',
  'Lawn Cleaning',
  'Tree Trimming',
  'Plant Installation',
  'Landscaping',
  'Garden Designing',
  'Irrigation Maintenance',
] as const;

export type TaskServiceCategory = (typeof TASK_SERVICE_CATEGORIES)[number];

export const TASK_STATUSES = [
  'Assigned',
  'Accepted',
  'On the Way',
  'Arrived',
  'Work Started',
  'Work Completed',
  'Waiting for Admin Approval',
  'Approved',
  'Delivered to Customer',
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

export const ATTENDANCE_STATUSES = ['Present', 'Late', 'Half Day', 'Absent'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const VERIFICATION_METHODS = ['face_liveness', 'manual_admin', 'pin_fallback'] as const;
export type VerificationMethod = (typeof VERIFICATION_METHODS)[number];

export const WORKER_LOCATION_STATUSES = ['Available', 'On the Way', 'At Site', 'Offline'] as const;
export type WorkerLocationStatus = (typeof WORKER_LOCATION_STATUSES)[number];

export interface WorkerLocation {
  id: string; // equals workerId
  workerId: string;
  workerCode: string;
  workerName: string;
  role: string;
  photoUrl: string;
  lat: number;
  lng: number;
  accuracyMeters: number;
  sharingActive: boolean;
  status: WorkerLocationStatus;
  currentTaskId: string;
  currentTaskCode: string;
  source: 'gps_live' | 'checkin' | 'task_update' | 'manual_admin';
  updatedAtIso: string;
  updatedAt?: Timestamp;
}

export interface WorkforceWorker {
  id: string;
  workerCode: string; // e.g., W-001
  name: string;
  phone: string;
  email: string;
  role: string;
  photoUrl: string;
  active: boolean;
  authUid: string; // Optional linked Firebase Auth UID for strict worker-only access
  passcodeHash: string; // Salted SHA-256 hash
  faceConsent: boolean;
  faceConsentAt: string;
  hasFaceProfile: boolean;
  completedProjectsCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WorkerBiometricProfile {
  id: string; // equals workerId
  workerId: string;
  workerCode: string;
  encryptedTemplate: string; // AES-GCM encrypted JSON descriptor (base64)
  iv: string; // AES-GCM initialization vector (base64)
  descriptorDigest: string; // SHA-256 integrity hash
  /** Compact 64-element normalized brightness/structure vector for live similarity comparison */
  matchVector: number[];
  consentGiven: boolean;
  consentTimestamp: string;
  enrolledByEmail: string;
  active: boolean;
  updatedAt?: Timestamp;
}

export interface AttendanceRecord {
  id: string; // `${workerId}_${date}`
  workerId: string;
  workerCode: string;
  workerName: string;
  workerPhotoUrl: string;
  date: string; // YYYY-MM-DD (local / IST)
  checkInTime: string; // ISO string
  checkOutTime: string; // ISO string or ''
  checkInLat: number;
  checkInLng: number;
  checkInAddress: string;
  checkOutLat: number;
  checkOutLng: number;
  checkInPhotoUrl: string;
  checkOutPhotoUrl: string;
  verificationMethod: VerificationMethod;
  livenessScore: number; // 0..100
  status: AttendanceStatus;
  workingHours: number;
  missingCheckOut: boolean;
  adminCorrectionReason: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WorkforceCustomer {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  mapLat: number;
  mapLng: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WorkforceTask {
  id: string;
  taskCode: string; // e.g., TSK-1001
  bookingId: string; // Optional link from service_bookings
  customerId: string;
  customerName: string;
  customerPhone: string;
  serviceCategory: string;
  address: string;
  mapLat: number;
  mapLng: number;
  mapLink: string;
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime: string;
  assignedWorkerIds: string[];
  assignedWorkerNames: string[];
  description: string;
  requirements: string;
  expectedHours: number;
  servicePrice: number;
  status: TaskStatus;
  workSummary: string;
  adminRejectionNote: string;
  feedbackToken: string;
  feedbackSubmitted: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TaskAssignment {
  id: string;
  taskId: string;
  taskCode: string;
  workerId: string;
  workerCode: string;
  workerName: string;
  active: boolean;
  assignedByEmail: string;
  assignedAt?: Timestamp;
}

export interface TaskStatusHistoryRecord {
  id: string;
  taskId: string;
  taskCode: string;
  status: string;
  note: string;
  updatedByUid: string;
  updatedByName: string;
  role: 'admin' | 'worker' | 'system' | 'customer';
  gpsLat: number;
  gpsLng: number;
  createdAt?: Timestamp;
}

export interface WorkPhotoRecord {
  id: string;
  taskId: string;
  taskCode: string;
  workerId: string;
  workerName: string;
  phase: 'before' | 'after' | 'customer';
  photoUrl: string;
  caption: string;
  capturedAt: string;
  createdAt?: Timestamp;
}

export interface CustomerFeedbackRecord {
  id: string;
  taskId: string;
  taskCode: string;
  feedbackToken: string;
  customerName: string;
  serviceCategory: string;
  workerNames: string[];
  rating: number; // 1..5
  comment: string;
  photoUrl: string;
  createdAt?: Timestamp;
}

export interface WorkforceNotification {
  id: string;
  targetRole: 'admin' | 'worker';
  targetWorkerId: string; // '' when admin
  category:
    | 'booking'
    | 'attendance'
    | 'task'
    | 'photo_submission'
    | 'approval'
    | 'rejection'
    | 'feedback';
  title: string;
  message: string;
  taskId: string;
  channelReady: 'in_app' | 'whatsapp_ready' | 'sms_ready';
  read: boolean;
  createdAt?: Timestamp;
}

export interface AuditLogRecord {
  id: string;
  action: string;
  module: string;
  actorUid: string;
  actorEmail: string;
  targetId: string;
  details: string;
  createdAt?: Timestamp;
}

export interface DemoWorkerSeed {
  workerCode: string;
  name: string;
  phone: string;
  email: string;
  role: string;
  photoUrl: string;
  demoPin: string;
}

export const INITIAL_WORKFORCE_DEMO_WORKERS: DemoWorkerSeed[] = [
  {
    workerCode: 'W-001',
    name: 'Ramesh',
    phone: '9848011001',
    email: 'ramesh@rslandscaping.in',
    role: 'Lawn & Grass Cutting Specialist',
    photoUrl: '/src/assets/images/service_grass_cutting_1798394707545.jpg',
    demoPin: '1001',
  },
  {
    workerCode: 'W-002',
    name: 'Suresh',
    phone: '9848011002',
    email: 'suresh@rslandscaping.in',
    role: 'Garden Maintenance Technician',
    photoUrl: '/src/assets/images/service_garden_maintenance_1798394707441.jpg',
    demoPin: '1002',
  },
  {
    workerCode: 'W-003',
    name: 'Mahesh',
    phone: '9848011003',
    email: 'mahesh@rslandscaping.in',
    role: 'Tree Trimming & Pruning Specialist',
    photoUrl: '/src/assets/images/service_pest_control_1798394711319.jpg',
    demoPin: '1003',
  },
  {
    workerCode: 'W-004',
    name: 'Ravi',
    phone: '9848011004',
    email: 'ravi@rslandscaping.in',
    role: 'Plant Installation Expert',
    photoUrl: '/src/assets/images/service_green_wall_1798104241728.jpg',
    demoPin: '1004',
  },
  {
    workerCode: 'W-005',
    name: 'Kumar',
    phone: '9848011005',
    email: 'kumar@rslandscaping.in',
    role: 'Irrigation Technician',
    photoUrl: '/src/assets/images/service_drip_irrigation_1798104241476.jpg',
    demoPin: '1005',
  },
  {
    workerCode: 'W-006',
    name: 'Prasad',
    phone: '9848011006',
    email: 'prasad@rslandscaping.in',
    role: 'Field Supervisor',
    photoUrl: '/src/assets/images/project_terrace_garden_1798104241886.jpg',
    demoPin: '1006',
  },
];

export const TASK_STATUS_STYLE: Record<TaskStatus, string> = {
  Assigned: 'bg-[#EEF3EE] text-[#2B4333] border-[#C9D8CC]',
  Accepted: 'bg-sky-50 text-sky-800 border-sky-200',
  'On the Way': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  Arrived: 'bg-violet-50 text-violet-800 border-violet-200',
  'Work Started': 'bg-amber-50 text-amber-800 border-amber-200',
  'Work Completed': 'bg-teal-50 text-teal-800 border-teal-200',
  'Waiting for Admin Approval': 'bg-orange-50 text-orange-800 border-orange-200',
  Approved: 'bg-[#E2F2E6] text-[#164B35] border-[#96C8A0]',
  'Delivered to Customer': 'bg-[#164B35] text-white border-[#164B35]',
};

export const WORKER_NEXT_ACTION: Partial<
  Record<TaskStatus, { next: TaskStatus; label: string; short: string }>
> = {
  Assigned: { next: 'Accepted', label: 'Accept Task', short: 'Accept' },
  Accepted: { next: 'On the Way', label: 'Start Journey', short: 'Start Journey' },
  'On the Way': { next: 'Arrived', label: 'Reached Customer Location', short: 'I Arrived' },
  Arrived: { next: 'Work Started', label: 'Start Work', short: 'Start Work' },
  'Work Started': {
    next: 'Waiting for Admin Approval',
    label: 'Complete & Upload Photos',
    short: 'Complete Work',
  },
};

export function getTodayDateStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatTimeShort(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

export function calcWorkingHours(checkInIso: string, checkOutIso: string): number {
  if (!checkInIso || !checkOutIso) return 0;
  const a = new Date(checkInIso).getTime();
  const b = new Date(checkOutIso).getTime();
  if (Number.isNaN(a) || Number.isNaN(b) || b <= a) return 0;
  return Math.round(((b - a) / 3600000) * 100) / 100;
}

export function isLateArrival(checkInIso: string, cutoffHour = 9, cutoffMinute = 15): boolean {
  if (!checkInIso) return false;
  const d = new Date(checkInIso);
  if (Number.isNaN(d.getTime())) return false;
  return d.getHours() > cutoffHour || (d.getHours() === cutoffHour && d.getMinutes() > cutoffMinute);
}

export function buildGoogleMapsDirectionsUrl(address: string, lat?: number, lng?: number): string {
  if (lat && lng && Math.abs(lat) > 0.01 && Math.abs(lng) > 0.01) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address || 'Hyderabad')}`;
}

export function buildFeedbackUrl(token: string): string {
  if (typeof window === 'undefined') return `#feedback/${token}`;
  return `${window.location.origin}${window.location.pathname}#feedback/${token}`;
}

export function sanitizeCsvCell(value: unknown): string {
  const s = String(value ?? '').replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export function formatLocationAge(iso: string): { label: string; isFresh: boolean } {
  if (!iso) return { label: 'No update', isFresh: false };
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return { label: 'No update', isFresh: false };
  const diffSec = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (diffSec < 60) return { label: 'Live just now', isFresh: true };
  const mins = Math.floor(diffSec / 60);
  if (mins < 5) return { label: `${mins}m ago`, isFresh: true };
  if (mins < 60) return { label: `${mins}m ago`, isFresh: false };
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return { label: `${hrs}h ago`, isFresh: false };
  return { label: `${Math.floor(hrs / 24)}d ago`, isFresh: false };
}

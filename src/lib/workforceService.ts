import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  Unsubscribe,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { jsPDF } from 'jspdf';
import { auth, db, getStorageErrorMessage, handleFirestoreError, OperationType, storage } from './firebase';
import {
  AttendanceRecord,
  AttendanceStatus,
  AuditLogRecord,
  calcWorkingHours,
  CustomerFeedbackRecord,
  getTodayDateStr,
  INITIAL_WORKFORCE_DEMO_WORKERS,
  isLateArrival,
  sanitizeCsvCell,
  TaskAssignment,
  TaskStatus,
  TaskStatusHistoryRecord,
  VerificationMethod,
  WorkerBiometricProfile,
  WorkerLocation,
  WorkerLocationStatus,
  WorkforceCustomer,
  WorkforceNotification,
  WorkforceTask,
  WorkforceWorker,
  WorkPhotoRecord,
} from '../types/workforce';
import { generateSecureToken, hashPasscode } from './workforceCrypto';

// Collection names matching the 12-table architecture
export const WF_COLS = {
  workers: 'workforce_workers',
  biometrics: 'worker_biometric_profiles',
  attendance: 'attendance',
  customers: 'workforce_customers',
  tasks: 'tasks',
  assignments: 'task_assignments',
  history: 'task_status_history',
  photos: 'work_photos',
  feedback: 'customer_feedback',
  notifications: 'workforce_notifications',
  auditLogs: 'audit_logs',
  workerLocations: 'worker_locations',
} as const;

// ---------------------------------------------------------------------------
// Image compression + Firebase Storage upload
// ---------------------------------------------------------------------------

export async function compressDataUrlToBlob(
  dataUrl: string,
  maxWidth = 960,
  quality = 0.78
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const longest = Math.max(1, img.width, img.height);
      const scale = Math.min(1, maxWidth / longest);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Canvas context unavailable'));
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Failed to encode photo'))),
        'image/jpeg',
        quality
      );
    };
    img.onerror = () => reject(new Error('Failed to load image for compression'));
    img.src = dataUrl;
  });
}

async function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image file.'));
    img.src = src;
  });
}

async function canvasToJpegBlob(
  img: HTMLImageElement,
  maxDimension: number,
  quality: number
): Promise<Blob> {
  const longest = Math.max(1, img.width, img.height);
  const scale = Math.min(1, maxDimension / longest);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Failed to encode photo'))),
      'image/jpeg',
      quality
    );
  });
}

/**
 * Aggressively compresses any image (even large 10-25 MB phone photos) down
 * under targetBytes using multi-pass dimension scaling and JPEG quality tuning.
 */
async function compressImageAdaptively(
  dataUrlOrFile: string | File,
  targetBytes = 320 * 1024,
  initialMaxDim = 1024
): Promise<{ blob: Blob; originalKb: number; compressedKb: number }> {
  let objectUrl = '';
  let originalBytes = 0;

  try {
    let src: string;
    if (typeof dataUrlOrFile === 'string') {
      src = dataUrlOrFile;
      originalBytes = Math.round((dataUrlOrFile.length * 3) / 4);
    } else {
      originalBytes = dataUrlOrFile.size;
      objectUrl = URL.createObjectURL(dataUrlOrFile);
      src = objectUrl;
    }

    const img = await loadImageElement(src);
    const passes: Array<[number, number]> = [
      [initialMaxDim, 0.78],
      [Math.min(initialMaxDim, 840), 0.68],
      [Math.min(initialMaxDim, 720), 0.58],
      [Math.min(initialMaxDim, 600), 0.48],
      [Math.min(initialMaxDim, 480), 0.38],
      [360, 0.32],
    ];

    let bestBlob: Blob | null = null;
    for (const [maxDim, quality] of passes) {
      const candidate = await canvasToJpegBlob(img, maxDim, quality);
      if (!bestBlob || candidate.size < bestBlob.size) {
        bestBlob = candidate;
      }
      if (candidate.size <= targetBytes) {
        bestBlob = candidate;
        break;
      }
    }

    if (!bestBlob) throw new Error('Could not compress image.');

    return {
      blob: bestBlob,
      originalKb: Math.max(1, Math.round(originalBytes / 1024)),
      compressedKb: Math.max(1, Math.round(bestBlob.size / 1024)),
    };
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadWorkforcePhoto(
  folder: 'workers' | 'attendance' | 'tasks' | 'feedback',
  dataUrlOrFile: string | File,
  prefix = 'photo'
): Promise<string> {
  const safeName = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.jpg`;
  const storageRef = ref(storage, `workforce/${folder}/${safeName}`);
  const targetBytes = folder === 'workers' ? 180 * 1024 : 380 * 1024;
  const initialMaxDim = folder === 'workers' ? 720 : 1120;

  const { blob } = await compressImageAdaptively(dataUrlOrFile, targetBytes, initialMaxDim);
  try {
    await uploadBytes(storageRef, blob, { contentType: 'image/jpeg' });
    return await getDownloadURL(storageRef);
  } catch (err) {
    throw new Error(getStorageErrorMessage(err));
  }
}

// ---------------------------------------------------------------------------
// Audit Logs & Notifications
// ---------------------------------------------------------------------------

export async function writeAuditLog(params: {
  action: string;
  module: string;
  targetId: string;
  details: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, WF_COLS.auditLogs), {
      action: params.action.slice(0, 140),
      module: params.module.slice(0, 60),
      actorUid: auth.currentUser?.uid || 'system',
      actorEmail: auth.currentUser?.email || 'worker-session@rslandscaping.in',
      targetId: (params.targetId || 'general').slice(0, 128),
      details: params.details.slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Audit log write skipped:', err);
  }
}

export async function pushWorkforceNotification(params: {
  targetRole: 'admin' | 'worker';
  targetWorkerId?: string;
  category: WorkforceNotification['category'];
  title: string;
  message: string;
  taskId?: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, WF_COLS.notifications), {
      targetRole: params.targetRole,
      targetWorkerId: params.targetWorkerId || '',
      category: params.category,
      title: params.title.slice(0, 120),
      message: params.message.slice(0, 500),
      taskId: params.taskId || '',
      channelReady: 'whatsapp_ready',
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Notification write skipped:', err);
  }
}

export async function markWorkforceNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, WF_COLS.notifications, id), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${WF_COLS.notifications}/${id}`);
  }
}

// ---------------------------------------------------------------------------
// Workers CRUD & Biometrics
// ---------------------------------------------------------------------------

export function subscribeWorkforceWorkers(
  onData: (workers: WorkforceWorker[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, WF_COLS.workers), orderBy('workerCode', 'asc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorkforceWorker, 'id'>) })));
    },
    (err) => onError?.(err)
  );
}

export async function fetchWorkforceWorkers(): Promise<WorkforceWorker[]> {
  try {
    const q = query(collection(db, WF_COLS.workers), orderBy('workerCode', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorkforceWorker, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, WF_COLS.workers);
  }
}

export async function saveWorkforceWorker(
  input: {
    id?: string;
    workerCode: string;
    name: string;
    phone: string;
    email: string;
    role: string;
    photoUrl: string;
    active: boolean;
    authUid?: string;
    pin?: string;
    faceConsent?: boolean;
  }
): Promise<string> {
  const path = input.id ? `${WF_COLS.workers}/${input.id}` : WF_COLS.workers;
  try {
    if (input.id) {
      const updates: Record<string, unknown> = {
        workerCode: input.workerCode.trim().toUpperCase(),
        name: input.name.trim(),
        phone: input.phone.trim(),
        email: input.email.trim(),
        role: input.role.trim(),
        photoUrl: input.photoUrl.trim(),
        active: input.active,
        authUid: (input.authUid || '').trim(),
        updatedAt: serverTimestamp(),
      };
      if (input.pin && input.pin.trim().length >= 4) {
        updates.passcodeHash = await hashPasscode(input.pin.trim());
      }
      if (typeof input.faceConsent === 'boolean') {
        updates.faceConsent = input.faceConsent;
        if (input.faceConsent) updates.faceConsentAt = new Date().toISOString();
      }
      await updateDoc(doc(db, WF_COLS.workers, input.id), updates);
      await writeAuditLog({
        action: 'Updated Worker Profile',
        module: 'Workforce Workers',
        targetId: input.id,
        details: `${input.workerCode} – ${input.name} (${input.active ? 'Active' : 'Inactive'})`,
      });
      return input.id;
    }

    const pinHash = await hashPasscode((input.pin || '1234').trim());
    const docRef = await addDoc(collection(db, WF_COLS.workers), {
      workerCode: input.workerCode.trim().toUpperCase(),
      name: input.name.trim(),
      phone: input.phone.trim(),
      email: input.email.trim(),
      role: input.role.trim(),
      photoUrl: input.photoUrl.trim(),
      active: input.active,
      authUid: (input.authUid || '').trim(),
      passcodeHash: pinHash,
      faceConsent: Boolean(input.faceConsent),
      faceConsentAt: input.faceConsent ? new Date().toISOString() : '',
      hasFaceProfile: false,
      completedProjectsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      action: 'Created Worker Profile',
      module: 'Workforce Workers',
      targetId: docRef.id,
      details: `${input.workerCode} – ${input.name}`,
    });
    return docRef.id;
  } catch (err) {
    handleFirestoreError(err, input.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteWorkforceWorker(worker: WorkforceWorker): Promise<void> {
  try {
    await deleteDoc(doc(db, WF_COLS.workers, worker.id));
    await deleteDoc(doc(db, WF_COLS.biometrics, worker.id)).catch(() => undefined);
    await writeAuditLog({
      action: 'Deleted Worker Profile',
      module: 'Workforce Workers',
      targetId: worker.id,
      details: `${worker.workerCode} – ${worker.name}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${WF_COLS.workers}/${worker.id}`);
  }
}

export async function saveBiometricProfile(params: {
  worker: WorkforceWorker;
  encryptedTemplate: string;
  iv: string;
  descriptorDigest: string;
  matchVector: number[];
  photoUrl?: string;
}): Promise<void> {
  const { worker } = params;
  const nowIso = new Date().toISOString();
  try {
    await setDoc(doc(db, WF_COLS.biometrics, worker.id), {
      workerId: worker.id,
      workerCode: worker.workerCode,
      encryptedTemplate: params.encryptedTemplate,
      iv: params.iv,
      descriptorDigest: params.descriptorDigest,
      matchVector: params.matchVector.slice(0, 64),
      consentGiven: true,
      consentTimestamp: nowIso,
      enrolledByEmail: auth.currentUser?.email || 'admin@rslandscaping.in',
      active: true,
      updatedAt: serverTimestamp(),
    });
    const workerPatch: Record<string, unknown> = {
      faceConsent: true,
      faceConsentAt: nowIso,
      hasFaceProfile: true,
      updatedAt: serverTimestamp(),
    };
    if (params.photoUrl) workerPatch.photoUrl = params.photoUrl;
    await updateDoc(doc(db, WF_COLS.workers, worker.id), workerPatch);
    await writeAuditLog({
      action: 'Registered Biometric Face Profile',
      module: 'Face Biometrics',
      targetId: worker.id,
      details: `Encrypted template registered with consent for ${worker.workerCode} – ${worker.name}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${WF_COLS.biometrics}/${worker.id}`);
  }
}

export async function fetchBiometricProfile(workerId: string): Promise<WorkerBiometricProfile | null> {
  try {
    const snap = await getDoc(doc(db, WF_COLS.biometrics, workerId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<WorkerBiometricProfile, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `${WF_COLS.biometrics}/${workerId}`);
  }
}

export async function seedDemoWorkforce(): Promise<number> {
  const existing = await fetchWorkforceWorkers();
  const existingCodes = new Set(existing.map((w) => w.workerCode.toUpperCase()));
  let created = 0;

  for (const w of INITIAL_WORKFORCE_DEMO_WORKERS) {
    if (existingCodes.has(w.workerCode.toUpperCase())) continue;
    await saveWorkforceWorker({
      workerCode: w.workerCode,
      name: w.name,
      phone: w.phone,
      email: w.email,
      role: w.role,
      photoUrl: w.photoUrl,
      active: true,
      pin: w.demoPin,
      faceConsent: false,
    });
    created++;
  }

  await writeAuditLog({
    action: 'Seeded Demo Workforce Roster',
    module: 'Workforce Workers',
    targetId: 'roster',
    details: `Loaded ${created} demo workers (W-001 through W-006)`,
  });
  return created;
}

// ---------------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------------

export function subscribeAttendance(
  onData: (rows: AttendanceRecord[]) => void,
  onError?: (err: unknown) => void,
  workerIdFilter?: string
): Unsubscribe {
  const q = workerIdFilter
    ? query(collection(db, WF_COLS.attendance), where('workerId', '==', workerIdFilter), limit(90))
    : query(collection(db, WF_COLS.attendance), orderBy('date', 'desc'), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AttendanceRecord, 'id'>),
      }));
      list.sort((a, b) => b.date.localeCompare(a.date));
      onData(list);
    },
    (err) => onError?.(err)
  );
}

export async function recordCheckIn(params: {
  worker: WorkforceWorker;
  lat: number;
  lng: number;
  address: string;
  photoUrl: string;
  verificationMethod: VerificationMethod;
  livenessScore: number;
}): Promise<AttendanceRecord> {
  const date = getTodayDateStr();
  const id = `${params.worker.id}_${date}`;
  const nowIso = new Date().toISOString();
  const late = isLateArrival(nowIso);
  const status: AttendanceStatus = late ? 'Late' : 'Present';

  const payload = {
    workerId: params.worker.id,
    workerCode: params.worker.workerCode,
    workerName: params.worker.name,
    workerPhotoUrl: params.photoUrl || params.worker.photoUrl || '',
    date,
    checkInTime: nowIso,
    checkOutTime: '',
    checkInLat: Number(params.lat || 0),
    checkInLng: Number(params.lng || 0),
    checkInAddress: (params.address || '').slice(0, 260),
    checkOutLat: 0,
    checkOutLng: 0,
    checkInPhotoUrl: params.photoUrl || '',
    checkOutPhotoUrl: '',
    verificationMethod: params.verificationMethod,
    livenessScore: Math.round(params.livenessScore || 0),
    status,
    workingHours: 0,
    missingCheckOut: true,
    adminCorrectionReason: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, WF_COLS.attendance, id), payload);
    await pushWorkforceNotification({
      targetRole: 'admin',
      category: 'attendance',
      title: `${params.worker.name} checked in (${status})`,
      message: `${params.worker.workerCode} verified via ${params.verificationMethod.replace('_', ' ')} at ${new Date(nowIso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}.`,
    });
    await writeAuditLog({
      action: 'Worker Check-In',
      module: 'Attendance',
      targetId: id,
      details: `${params.worker.workerCode} – ${params.worker.name} (${status}, ${params.verificationMethod}, liveness ${params.livenessScore}%)`,
    });
    return { id, ...(payload as unknown as Omit<AttendanceRecord, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${WF_COLS.attendance}/${id}`);
  }
}

export async function recordCheckOut(params: {
  worker: WorkforceWorker;
  existing: AttendanceRecord;
  lat: number;
  lng: number;
  photoUrl: string;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  const hours = calcWorkingHours(params.existing.checkInTime, nowIso);
  try {
    await updateDoc(doc(db, WF_COLS.attendance, params.existing.id), {
      checkOutTime: nowIso,
      checkOutLat: Number(params.lat || 0),
      checkOutLng: Number(params.lng || 0),
      checkOutPhotoUrl: params.photoUrl || '',
      workingHours: hours,
      missingCheckOut: false,
      updatedAt: serverTimestamp(),
    });
    await pushWorkforceNotification({
      targetRole: 'admin',
      category: 'attendance',
      title: `${params.worker.name} checked out`,
      message: `${params.worker.workerCode} completed ${hours.toFixed(1)} hrs today.`,
    });
    await writeAuditLog({
      action: 'Worker Check-Out',
      module: 'Attendance',
      targetId: params.existing.id,
      details: `${params.worker.workerCode} – ${hours.toFixed(2)} hrs logged`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${WF_COLS.attendance}/${params.existing.id}`);
  }
}

export async function adminCorrectAttendance(params: {
  worker: WorkforceWorker;
  date: string;
  status: AttendanceStatus;
  checkInTime: string;
  checkOutTime: string;
  reason: string;
}): Promise<void> {
  const id = `${params.worker.id}_${params.date}`;
  const hours = calcWorkingHours(params.checkInTime, params.checkOutTime);
  try {
    await setDoc(
      doc(db, WF_COLS.attendance, id),
      {
        workerId: params.worker.id,
        workerCode: params.worker.workerCode,
        workerName: params.worker.name,
        workerPhotoUrl: params.worker.photoUrl || '',
        date: params.date,
        checkInTime: params.checkInTime,
        checkOutTime: params.checkOutTime,
        checkInLat: 0,
        checkInLng: 0,
        checkInAddress: 'Admin manual record',
        checkOutLat: 0,
        checkOutLng: 0,
        checkInPhotoUrl: '',
        checkOutPhotoUrl: '',
        verificationMethod: 'manual_admin',
        livenessScore: 0,
        status: params.status,
        workingHours: hours,
        missingCheckOut: Boolean(params.checkInTime && !params.checkOutTime),
        adminCorrectionReason: params.reason.trim().slice(0, 300),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    await writeAuditLog({
      action: 'Admin Manual Attendance Override',
      module: 'Attendance',
      targetId: id,
      details: `${params.worker.workerCode} set to ${params.status} on ${params.date}. Reason: ${params.reason}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${WF_COLS.attendance}/${id}`);
  }
}

// ---------------------------------------------------------------------------
// Customers, Tasks, Assignments & Timeline History
// ---------------------------------------------------------------------------

export function subscribeTasks(
  onData: (tasks: WorkforceTask[]) => void,
  onError?: (err: unknown) => void,
  workerIdFilter?: string
): Unsubscribe {
  const q = workerIdFilter
    ? query(
        collection(db, WF_COLS.tasks),
        where('assignedWorkerIds', 'array-contains', workerIdFilter),
        limit(100)
      )
    : query(collection(db, WF_COLS.tasks), orderBy('scheduledDate', 'desc'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorkforceTask, 'id'>) }));
      list.sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate));
      onData(list);
    },
    (err) => onError?.(err)
  );
}

export function subscribeTaskHistory(
  taskId: string,
  onData: (entries: TaskStatusHistoryRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, WF_COLS.history), where('taskId', '==', taskId), limit(60));
  return onSnapshot(q, (snap) => {
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TaskStatusHistoryRecord, 'id'>),
    }));
    items.sort((a, b) => {
      const ta = a.createdAt?.toMillis?.() ?? 0;
      const tb = b.createdAt?.toMillis?.() ?? 0;
      return ta - tb;
    });
    onData(items);
  });
}

export async function createOrUpdateTask(input: {
  id?: string;
  taskCode?: string;
  bookingId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  serviceCategory: string;
  address: string;
  mapLat: number;
  mapLng: number;
  mapLink?: string;
  scheduledDate: string;
  scheduledTime: string;
  assignedWorkers: WorkforceWorker[];
  description: string;
  requirements: string;
  expectedHours: number;
  servicePrice: number;
}): Promise<string> {
  const workerIds = input.assignedWorkers.map((w) => w.id);
  const workerNames = input.assignedWorkers.map((w) => `${w.workerCode} – ${w.name}`);
  const taskCode = input.taskCode || `TSK-${Math.floor(1000 + Math.random() * 9000)}`;
  const mapLink =
    input.mapLink ||
    (input.mapLat && input.mapLng
      ? `https://www.google.com/maps/search/?api=1&query=${input.mapLat},${input.mapLng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(input.address)}`);

  try {
    if (input.id) {
      await updateDoc(doc(db, WF_COLS.tasks, input.id), {
        customerName: input.customerName.trim(),
        customerPhone: input.customerPhone.trim(),
        serviceCategory: input.serviceCategory,
        address: input.address.trim(),
        mapLat: Number(input.mapLat || 0),
        mapLng: Number(input.mapLng || 0),
        mapLink,
        scheduledDate: input.scheduledDate,
        scheduledTime: input.scheduledTime,
        assignedWorkerIds: workerIds,
        assignedWorkerNames: workerNames,
        description: input.description.trim(),
        requirements: input.requirements.trim(),
        expectedHours: Number(input.expectedHours || 2),
        servicePrice: Number(input.servicePrice || 0),
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog({
        action: 'Updated Task Assignment',
        module: 'Tasks',
        targetId: input.id,
        details: `${taskCode} – ${input.serviceCategory} assigned to ${workerNames.join(', ') || 'Unassigned'}`,
      });
      return input.id;
    }

    // Create/record customer entry in workforce_customers
    const custRef = await addDoc(collection(db, WF_COLS.customers), {
      name: input.customerName.trim(),
      phone: input.customerPhone.trim(),
      email: (input.customerEmail || '').trim(),
      address: input.address.trim(),
      mapLat: Number(input.mapLat || 0),
      mapLng: Number(input.mapLng || 0),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const feedbackToken = generateSecureToken(12);
    const taskRef = await addDoc(collection(db, WF_COLS.tasks), {
      taskCode,
      bookingId: input.bookingId || '',
      customerId: custRef.id,
      customerName: input.customerName.trim(),
      customerPhone: input.customerPhone.trim(),
      serviceCategory: input.serviceCategory,
      address: input.address.trim(),
      mapLat: Number(input.mapLat || 0),
      mapLng: Number(input.mapLng || 0),
      mapLink,
      scheduledDate: input.scheduledDate,
      scheduledTime: input.scheduledTime,
      assignedWorkerIds: workerIds,
      assignedWorkerNames: workerNames,
      description: input.description.trim(),
      requirements: input.requirements.trim(),
      expectedHours: Number(input.expectedHours || 2),
      servicePrice: Number(input.servicePrice || 0),
      status: 'Assigned' as TaskStatus,
      workSummary: '',
      adminRejectionNote: '',
      feedbackToken,
      feedbackSubmitted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Write normalized task_assignments records
    for (const w of input.assignedWorkers) {
      await addDoc(collection(db, WF_COLS.assignments), {
        taskId: taskRef.id,
        taskCode,
        workerId: w.id,
        workerCode: w.workerCode,
        workerName: w.name,
        active: true,
        assignedByEmail: auth.currentUser?.email || 'admin@rslandscaping.in',
        assignedAt: serverTimestamp(),
      });
      await pushWorkforceNotification({
        targetRole: 'worker',
        targetWorkerId: w.id,
        category: 'task',
        title: `New task assigned: ${input.serviceCategory}`,
        message: `${taskCode} for ${input.customerName} on ${input.scheduledDate} (${input.scheduledTime}).`,
        taskId: taskRef.id,
      });
    }

    await addDoc(collection(db, WF_COLS.history), {
      taskId: taskRef.id,
      taskCode,
      status: 'Assigned',
      note: `Created & assigned to ${workerNames.join(', ') || 'Unassigned'}`,
      updatedByUid: auth.currentUser?.uid || 'admin',
      updatedByName: auth.currentUser?.email || 'Admin',
      role: 'admin',
      gpsLat: 0,
      gpsLng: 0,
      createdAt: serverTimestamp(),
    });

    await writeAuditLog({
      action: 'Created Landscaping Task',
      module: 'Tasks',
      targetId: taskRef.id,
      details: `${taskCode} – ${input.customerName} (${input.serviceCategory})`,
    });

    return taskRef.id;
  } catch (err) {
    handleFirestoreError(err, input.id ? OperationType.UPDATE : OperationType.CREATE, WF_COLS.tasks);
  }
}

export async function updateTaskStatus(params: {
  task: WorkforceTask;
  status: TaskStatus;
  note: string;
  actorName: string;
  actorRole: 'admin' | 'worker';
  gpsLat?: number;
  gpsLng?: number;
  workSummary?: string;
  adminRejectionNote?: string;
}): Promise<void> {
  const patch: Record<string, unknown> = {
    status: params.status,
    updatedAt: serverTimestamp(),
  };
  if (typeof params.workSummary === 'string') patch.workSummary = params.workSummary.slice(0, 1200);
  if (typeof params.adminRejectionNote === 'string') {
    patch.adminRejectionNote = params.adminRejectionNote.slice(0, 600);
  }

  try {
    await updateDoc(doc(db, WF_COLS.tasks, params.task.id), patch);
    await addDoc(collection(db, WF_COLS.history), {
      taskId: params.task.id,
      taskCode: params.task.taskCode,
      status: params.status,
      note: params.note.slice(0, 400),
      updatedByUid: auth.currentUser?.uid || 'worker',
      updatedByName: params.actorName.slice(0, 120),
      role: params.actorRole,
      gpsLat: Number(params.gpsLat || 0),
      gpsLng: Number(params.gpsLng || 0),
      createdAt: serverTimestamp(),
    });

    // Notify counterpart automatically
    if (params.actorRole === 'worker') {
      await pushWorkforceNotification({
        targetRole: 'admin',
        category: params.status === 'Waiting for Admin Approval' ? 'photo_submission' : 'task',
        title: `${params.task.taskCode}: ${params.status}`,
        message: `${params.actorName} updated ${params.task.serviceCategory} (${params.task.customerName}). ${params.note}`,
        taskId: params.task.id,
      });
    } else if (params.status === 'Approved' || params.status === 'Delivered to Customer') {
      // Increment completed project count for assigned workers on Approved
      if (params.status === 'Approved') {
        for (const wid of params.task.assignedWorkerIds) {
          const wRef = doc(db, WF_COLS.workers, wid);
          const snap = await getDoc(wRef).catch(() => null);
          if (snap?.exists()) {
            const cur = Number((snap.data() as WorkforceWorker).completedProjectsCount || 0);
            await updateDoc(wRef, { completedProjectsCount: cur + 1, updatedAt: serverTimestamp() });
          }
          await pushWorkforceNotification({
            targetRole: 'worker',
            targetWorkerId: wid,
            category: 'approval',
            title: `Work approved: ${params.task.taskCode}`,
            message: `Admin approved your ${params.task.serviceCategory} photos for ${params.task.customerName}.`,
            taskId: params.task.id,
          });
        }
      }
      await writeAuditLog({
        action: `Task ${params.status}`,
        module: 'Task Verification',
        targetId: params.task.id,
        details: `${params.task.taskCode} – ${params.note}`,
      });
    } else if (params.adminRejectionNote) {
      for (const wid of params.task.assignedWorkerIds) {
        await pushWorkforceNotification({
          targetRole: 'worker',
          targetWorkerId: wid,
          category: 'rejection',
          title: `Correction needed: ${params.task.taskCode}`,
          message: params.adminRejectionNote,
          taskId: params.task.id,
        });
      }
      await writeAuditLog({
        action: 'Task Correction Requested',
        module: 'Task Verification',
        targetId: params.task.id,
        details: `${params.task.taskCode} – ${params.adminRejectionNote}`,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${WF_COLS.tasks}/${params.task.id}`);
  }
}

export async function deleteTask(task: WorkforceTask): Promise<void> {
  try {
    await deleteDoc(doc(db, WF_COLS.tasks, task.id));
    await writeAuditLog({
      action: 'Deleted Task',
      module: 'Tasks',
      targetId: task.id,
      details: `${task.taskCode} – ${task.customerName}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${WF_COLS.tasks}/${task.id}`);
  }
}

// ---------------------------------------------------------------------------
// Work Photos (Before / After / Customer)
// ---------------------------------------------------------------------------

export function subscribeWorkPhotos(
  onData: (photos: WorkPhotoRecord[]) => void,
  taskId?: string
): Unsubscribe {
  const q = taskId
    ? query(collection(db, WF_COLS.photos), where('taskId', '==', taskId), limit(60))
    : query(collection(db, WF_COLS.photos), orderBy('capturedAt', 'desc'), limit(200));
  return onSnapshot(q, (snap) => {
    onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorkPhotoRecord, 'id'>) })));
  });
}

export async function addWorkPhoto(params: {
  taskId: string;
  taskCode: string;
  workerId: string;
  workerName: string;
  phase: 'before' | 'after' | 'customer';
  photoUrl: string;
  caption?: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, WF_COLS.photos), {
      taskId: params.taskId,
      taskCode: params.taskCode,
      workerId: params.workerId,
      workerName: params.workerName,
      phase: params.phase,
      photoUrl: params.photoUrl,
      caption: (params.caption || '').slice(0, 240),
      capturedAt: new Date().toISOString(),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, WF_COLS.photos);
  }
}

// ---------------------------------------------------------------------------
// Customer Feedback (Public secure token submission + Admin read)
// ---------------------------------------------------------------------------

export function subscribeCustomerFeedback(
  onData: (items: CustomerFeedbackRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, WF_COLS.feedback), orderBy('createdAt', 'desc'), limit(150));
  return onSnapshot(q, (snap) => {
    onData(
      snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CustomerFeedbackRecord, 'id'>) }))
    );
  });
}

export async function fetchTaskByFeedbackToken(token: string): Promise<WorkforceTask | null> {
  try {
    const q = query(collection(db, WF_COLS.tasks), where('feedbackToken', '==', token), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { id: d.id, ...(d.data() as Omit<WorkforceTask, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, WF_COLS.tasks);
  }
}

export async function submitCustomerFeedback(params: {
  task: WorkforceTask;
  rating: number;
  comment: string;
  photoUrl?: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, WF_COLS.feedback), {
      taskId: params.task.id,
      taskCode: params.task.taskCode,
      feedbackToken: params.task.feedbackToken,
      customerName: params.task.customerName,
      serviceCategory: params.task.serviceCategory,
      workerNames: params.task.assignedWorkerNames,
      rating: Math.max(1, Math.min(5, Math.round(params.rating))),
      comment: params.comment.trim().slice(0, 1200),
      photoUrl: params.photoUrl || '',
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, WF_COLS.tasks, params.task.id), {
      feedbackSubmitted: true,
      updatedAt: serverTimestamp(),
    });
    await pushWorkforceNotification({
      targetRole: 'admin',
      category: 'feedback',
      title: `New ${params.rating}★ feedback on ${params.task.taskCode}`,
      message: `${params.task.customerName} rated ${params.task.serviceCategory}: "${params.comment.slice(0, 120)}"`,
      taskId: params.task.id,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, WF_COLS.feedback);
  }
}

// ---------------------------------------------------------------------------
// Notifications & Audit Logs Subscriptions
// ---------------------------------------------------------------------------

export function subscribeWorkforceNotifications(
  targetRole: 'admin' | 'worker',
  onData: (items: WorkforceNotification[]) => void,
  workerId?: string
): Unsubscribe {
  const q =
    targetRole === 'admin'
      ? query(collection(db, WF_COLS.notifications), where('targetRole', '==', 'admin'), limit(50))
      : query(
          collection(db, WF_COLS.notifications),
          where('targetWorkerId', '==', workerId || '__none__'),
          limit(50)
        );
  return onSnapshot(q, (snap) => {
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<WorkforceNotification, 'id'>),
    }));
    items.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    onData(items);
  });
}

export function subscribeAuditLogs(onData: (items: AuditLogRecord[]) => void): Unsubscribe {
  const q = query(collection(db, WF_COLS.auditLogs), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(q, (snap) => {
    onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogRecord, 'id'>) })));
  });
}

export async function fetchTaskAssignments(): Promise<TaskAssignment[]> {
  const q = query(collection(db, WF_COLS.assignments), limit(200));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TaskAssignment, 'id'>) }));
}

export async function fetchWorkforceCustomers(): Promise<WorkforceCustomer[]> {
  const q = query(collection(db, WF_COLS.customers), limit(200));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorkforceCustomer, 'id'>) }));
}

// ---------------------------------------------------------------------------
// CSV & PDF Report Exports
// ---------------------------------------------------------------------------

export function downloadCsvFile(filename: string, headers: string[], rows: unknown[][]): void {
  const lines = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((r) => r.map(sanitizeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadPdfReport(
  title: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][],
  filename: string
): void {
  const docPdf = new jsPDF({ orientation: headers.length > 5 ? 'landscape' : 'portrait' });
  docPdf.setFillColor(22, 75, 53);
  docPdf.rect(0, 0, docPdf.internal.pageSize.getWidth(), 22, 'F');
  docPdf.setTextColor(255, 255, 255);
  docPdf.setFontSize(14);
  docPdf.text(`RS Landscaping Services — ${title}`, 14, 14);
  docPdf.setTextColor(60, 75, 65);
  docPdf.setFontSize(9);
  docPdf.text(`${subtitle} · Generated ${new Date().toLocaleString('en-IN')}`, 14, 30);

  const pageW = docPdf.internal.pageSize.getWidth();
  const colW = (pageW - 28) / Math.max(1, headers.length);
  let y = 40;

  // Header row
  docPdf.setFillColor(235, 243, 237);
  docPdf.rect(14, y - 5, pageW - 28, 8, 'F');
  docPdf.setFontSize(8);
  docPdf.setTextColor(22, 75, 53);
  headers.forEach((h, i) => docPdf.text(String(h).slice(0, 22), 16 + i * colW, y));
  y += 8;

  docPdf.setTextColor(32, 40, 32);
  rows.forEach((r) => {
    if (y > docPdf.internal.pageSize.getHeight() - 16) {
      docPdf.addPage();
      y = 20;
    }
    r.forEach((cell, i) => {
      docPdf.text(String(cell ?? '').slice(0, 24), 16 + i * colW, y);
    });
    y += 6.5;
  });

  docPdf.save(filename);
}

// ---------------------------------------------------------------------------
// Live Worker Location Tracking & Dispatch Management
// ---------------------------------------------------------------------------

export function subscribeWorkerLocations(
  onData: (locations: WorkerLocation[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, WF_COLS.workerLocations), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorkerLocation, 'id'>) }))
      );
    },
    (err) => onError?.(err)
  );
}

export async function upsertWorkerLocation(params: {
  worker: WorkforceWorker;
  lat: number;
  lng: number;
  accuracyMeters?: number;
  sharingActive: boolean;
  status: WorkerLocationStatus;
  currentTaskId?: string;
  currentTaskCode?: string;
  source: WorkerLocation['source'];
}): Promise<void> {
  if (!Number.isFinite(params.lat) || !Number.isFinite(params.lng)) return;
  const nowIso = new Date().toISOString();
  try {
    await setDoc(
      doc(db, WF_COLS.workerLocations, params.worker.id),
      {
        workerId: params.worker.id,
        workerCode: params.worker.workerCode,
        workerName: params.worker.name,
        role: params.worker.role,
        photoUrl: params.worker.photoUrl || '',
        lat: Number(params.lat),
        lng: Number(params.lng),
        accuracyMeters: Math.max(0, Math.round(params.accuracyMeters || 0)),
        sharingActive: Boolean(params.sharingActive),
        status: params.status,
        currentTaskId: params.currentTaskId || '',
        currentTaskCode: params.currentTaskCode || '',
        source: params.source,
        updatedAtIso: nowIso,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('Worker location update skipped:', err);
  }
}

export async function stopWorkerLocationSharing(workerId: string): Promise<void> {
  try {
    await updateDoc(doc(db, WF_COLS.workerLocations, workerId), {
      sharingActive: false,
      status: 'Offline',
      updatedAtIso: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Location doc may not exist yet; safe to ignore
  }
}

export async function dispatchTaskToWorker(params: {
  task: WorkforceTask;
  worker: WorkforceWorker;
  distanceKm?: number | null;
  mode: 'assign' | 'add';
}): Promise<void> {
  const { task, worker, mode } = params;
  const nextIds =
    mode === 'add'
      ? Array.from(new Set([...task.assignedWorkerIds, worker.id]))
      : [worker.id];
  const existingNameMap = new Map<string, string>();
  task.assignedWorkerIds.forEach((id, idx) => {
    if (task.assignedWorkerNames[idx]) existingNameMap.set(id, task.assignedWorkerNames[idx]);
  });
  existingNameMap.set(worker.id, `${worker.workerCode} – ${worker.name}`);
  const nextNames = nextIds.map((id) => existingNameMap.get(id) || worker.name);

  const distNote =
    typeof params.distanceKm === 'number' && Number.isFinite(params.distanceKm)
      ? ` (~${params.distanceKm.toFixed(1)} km away)`
      : '';

  try {
    await updateDoc(doc(db, WF_COLS.tasks, task.id), {
      assignedWorkerIds: nextIds,
      assignedWorkerNames: nextNames,
      updatedAt: serverTimestamp(),
    });

    await addDoc(collection(db, WF_COLS.assignments), {
      taskId: task.id,
      taskCode: task.taskCode,
      workerId: worker.id,
      workerCode: worker.workerCode,
      workerName: worker.name,
      active: true,
      assignedByEmail: auth.currentUser?.email || 'admin@rslandscaping.in',
      assignedAt: serverTimestamp(),
    });

    await addDoc(collection(db, WF_COLS.history), {
      taskId: task.id,
      taskCode: task.taskCode,
      status: task.status,
      note:
        mode === 'add'
          ? `Added ${worker.workerCode} – ${worker.name}${distNote} via Live Dispatch Map`
          : `Dispatched/reassigned to ${worker.workerCode} – ${worker.name}${distNote} via Live Dispatch Map`,
      updatedByUid: auth.currentUser?.uid || 'admin',
      updatedByName: auth.currentUser?.email || 'Admin',
      role: 'admin',
      gpsLat: 0,
      gpsLng: 0,
      createdAt: serverTimestamp(),
    });

    await pushWorkforceNotification({
      targetRole: 'worker',
      targetWorkerId: worker.id,
      category: 'task',
      title: `Dispatched: ${task.taskCode} (${task.serviceCategory})`,
      message: `${task.customerName} · ${task.address}${distNote}. Open your portal to accept and navigate.`,
      taskId: task.id,
    });

    await writeAuditLog({
      action: mode === 'add' ? 'Added Worker via Live Map' : 'Dispatched Task via Live Map',
      module: 'Live Dispatch',
      targetId: task.id,
      details: `${task.taskCode} → ${worker.workerCode} – ${worker.name}${distNote}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${WF_COLS.tasks}/${task.id}`);
  }
}

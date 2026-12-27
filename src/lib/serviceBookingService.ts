import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { z } from 'zod';
import { db, handleFirestoreError, OperationType } from './firebase';
import { logActivity } from './dataService';
import { isSafeUrl } from './utils';
import {
  AppNotification,
  BOOKING_DURATIONS,
  BOOKING_FREQUENCIES,
  BookingPaymentStatus,
  CustomerProfile,
  INITIAL_STARTER_WORKERS,
  SavedAddress,
  ServiceBooking,
  ServiceBookingStatus,
  ServiceReview,
  WORKER_ROLES,
  WorkerProfile,
} from '../types/serviceBooking';

const safeUrlSchema = z
  .string()
  .max(600)
  .refine((val) => isSafeUrl(val), 'Enter a valid http(s) URL or leave empty.');

export const workerSchema = z.object({
  name: z.string().trim().min(2, 'Worker name is required.').max(120),
  role: z.enum(WORKER_ROLES),
  experienceYears: z.number().min(0).max(60),
  hourlyRate: z.number().min(0).max(50000),
  halfDayRate: z.number().min(0).max(100000),
  fullDayRate: z.number().min(0).max(200000),
  rating: z.number().min(0).max(5).default(4.8),
  completedJobs: z.number().int().min(0).max(100000).default(0),
  available: z.boolean().default(true),
  skills: z.array(z.string().trim().min(1).max(60)).max(6),
  avatarUrl: safeUrlSchema.default(''),
  locationArea: z.string().trim().max(160).default('Hyderabad'),
});

export const serviceBookingCreateSchema = z.object({
  customerUid: z.string().min(1).max(128).regex(/^[a-zA-Z0-9_\-]+$/),
  customerName: z.string().trim().min(2, 'Enter your full name.').max(120),
  customerPhone: z
    .string()
    .trim()
    .min(7, 'Enter a valid mobile number.')
    .max(24)
    .regex(/^[0-9+()\-\s]+$/, 'Mobile number contains invalid characters.'),
  customerEmail: z
    .string()
    .trim()
    .max(160)
    .refine((v) => v === '' || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), 'Enter a valid email.'),
  bookingType: z.enum(['service', 'worker']),
  serviceId: z.string().trim().max(128).default(''),
  serviceTitle: z.string().trim().min(2).max(140),
  selectedSubServices: z.array(z.string().trim().min(1).max(120)).max(8).default([]),
  workerRole: z.string().trim().max(80).default(''),
  workerCount: z.number().int().min(1).max(20).default(1),
  durationType: z.enum(BOOKING_DURATIONS),
  frequency: z.enum(BOOKING_FREQUENCIES),
  scheduledDate: z.string().trim().min(4, 'Choose a preferred date.').max(40),
  scheduledTime: z.string().trim().min(2, 'Choose a preferred time slot.').max(60),
  address: z.string().trim().min(5, 'Enter the complete service address.').max(400),
  pincode: z
    .string()
    .trim()
    .min(4, 'Enter a valid pincode.')
    .max(12)
    .regex(/^[a-zA-Z0-9\s\-]+$/, 'Pincode contains invalid characters.'),
  mapLocationLabel: z.string().trim().max(300).default(''),
  distanceKm: z.number().min(0).max(5000).default(0),
  isFreeSiteVisit: z.boolean().default(true),
  siteVisitCharge: z.number().min(0).max(1000000).default(0),
  estimatedAmount: z.number().min(0).max(50000000).default(0),
  paymentMethod: z.string().trim().max(80).default('Pay After Service / UPI / Cash'),
  requestQuotation: z.boolean().default(false),
  photoUrls: z.array(safeUrlSchema).max(6).default([]),
  notes: z.string().trim().max(1500).default(''),
});

// ---------- Reads ----------

export async function fetchWorkers(maxItems = 50): Promise<WorkerProfile[]> {
  try {
    const q = query(collection(db, 'workers'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorkerProfile, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'workers');
  }
}

export async function fetchAllServiceBookings(maxItems = 150): Promise<ServiceBooking[]> {
  try {
    const q = query(collection(db, 'service_bookings'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ServiceBooking, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'service_bookings');
  }
}

export async function fetchCustomerServiceBookings(uid: string, maxItems = 60): Promise<ServiceBooking[]> {
  try {
    const q = query(
      collection(db, 'service_bookings'),
      where('customerUid', '==', uid),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ServiceBooking, 'id'>) }));
    return list.sort((a, b) => {
      const am = a.createdAt?.toMillis?.() ?? 0;
      const bm = b.createdAt?.toMillis?.() ?? 0;
      return bm - am;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'service_bookings');
  }
}

export async function fetchServiceReviews(includeUnapproved = false, maxItems = 60): Promise<ServiceReview[]> {
  try {
    const q = includeUnapproved
      ? query(collection(db, 'service_reviews'), orderBy('createdAt', 'desc'), limit(maxItems))
      : query(collection(db, 'service_reviews'), where('approved', '==', true), limit(maxItems));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ServiceReview, 'id'>) }));
    return list.sort((a, b) => {
      const am = a.createdAt?.toMillis?.() ?? 0;
      const bm = b.createdAt?.toMillis?.() ?? 0;
      return bm - am;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'service_reviews');
  }
}

export async function fetchCustomerProfile(uid: string): Promise<CustomerProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'customer_profiles', uid));
    if (!snap.exists()) return null;
    return snap.data() as CustomerProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `customer_profiles/${uid}`);
  }
}

export async function fetchUserNotifications(uid: string, maxItems = 30): Promise<AppNotification[]> {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', uid),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) }));
    return list.sort((a, b) => {
      const am = a.createdAt?.toMillis?.() ?? 0;
      const bm = b.createdAt?.toMillis?.() ?? 0;
      return bm - am;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

// ---------- Mutations ----------

export async function saveWorker(
  input: z.input<typeof workerSchema>,
  existingId?: string
): Promise<string> {
  const valid = workerSchema.parse(input);
  try {
    if (existingId) {
      await updateDoc(doc(db, 'workers', existingId), {
        ...valid,
        updatedAt: serverTimestamp(),
      });
      void logActivity(`Updated worker "${valid.name}"`, 'Workers');
      return existingId;
    } else {
      const ref = await addDoc(collection(db, 'workers'), {
        ...valid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logActivity(`Added worker "${valid.name}" (${valid.role})`, 'Workers');
      return ref.id;
    }
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, existingId ? `workers/${existingId}` : 'workers');
  }
}

export async function deleteWorker(id: string, name: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workers', id));
    void logActivity(`Deleted worker "${name}"`, 'Workers');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workers/${id}`);
  }
}

export async function seedStarterWorkers(): Promise<number> {
  try {
    const batch = writeBatch(db);
    for (const w of INITIAL_STARTER_WORKERS) {
      const ref = doc(collection(db, 'workers'));
      batch.set(ref, {
        ...w,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    void logActivity(`Seeded ${INITIAL_STARTER_WORKERS.length} starter gardening workers`, 'Workers');
    return INITIAL_STARTER_WORKERS.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'workers');
  }
}

export async function createServiceBooking(
  input: z.input<typeof serviceBookingCreateSchema>
): Promise<{ id: string; bookingNumber: string }> {
  const valid = serviceBookingCreateSchema.parse(input);
  const bookingNumber = `RS-SRV-${String(Math.floor(100000 + Math.random() * 900000))}`;
  const nowIso = new Date().toISOString();
  const paymentStatus: BookingPaymentStatus = valid.requestQuotation ? 'Quote Required' : 'Pending';

  try {
    const ref = await addDoc(collection(db, 'service_bookings'), {
      bookingNumber,
      customerUid: valid.customerUid,
      customerName: valid.customerName,
      customerPhone: valid.customerPhone,
      customerEmail: valid.customerEmail,
      bookingType: valid.bookingType,
      serviceId: valid.serviceId,
      serviceTitle: valid.serviceTitle,
      selectedSubServices: valid.selectedSubServices,
      workerRole: valid.workerRole,
      workerCount: valid.workerCount,
      durationType: valid.durationType,
      frequency: valid.frequency,
      scheduledDate: valid.scheduledDate,
      scheduledTime: valid.scheduledTime,
      address: valid.address,
      pincode: valid.pincode,
      mapLocationLabel: valid.mapLocationLabel,
      distanceKm: Math.round(valid.distanceKm * 100) / 100,
      isFreeSiteVisit: valid.isFreeSiteVisit,
      siteVisitCharge: Math.round(valid.siteVisitCharge),
      estimatedAmount: Math.round(valid.estimatedAmount),
      finalAmount: Math.round(valid.estimatedAmount),
      paymentStatus,
      paymentMethod: valid.paymentMethod,
      requestQuotation: valid.requestQuotation,
      photoUrls: valid.photoUrls,
      notes: valid.notes,
      assignedWorkerIds: [],
      assignedWorkerNames: [],
      status: 'Booking Requested',
      statusHistory: [
        {
          status: 'Booking Requested',
          timestamp: nowIso,
          note: valid.requestQuotation
            ? 'Custom quotation & service request received.'
            : 'Booking request received by RS Landscaping Services.',
        },
      ],
      adminNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Create confirmation notification for the customer
    try {
      await addDoc(collection(db, 'notifications'), {
        recipientUid: valid.customerUid,
        bookingId: ref.id,
        bookingNumber,
        title: 'Booking Requested',
        message: `Your request ${bookingNumber} for ${valid.serviceTitle} is received. We will confirm shortly.`,
        read: false,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking notification
    }

    return { id: ref.id, bookingNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'service_bookings');
  }
}

export async function adminUpdateServiceBooking(
  booking: ServiceBooking,
  updates: {
    status: ServiceBookingStatus;
    assignedWorkerIds: string[];
    assignedWorkerNames: string[];
    finalAmount: number;
    paymentStatus: BookingPaymentStatus;
    adminNotes: string;
    scheduledDate: string;
    scheduledTime: string;
    statusNote?: string;
  }
): Promise<void> {
  const statusChanged = updates.status !== booking.status;
  const nextHistory = statusChanged
    ? [
        ...(booking.statusHistory || []).slice(-12),
        {
          status: updates.status,
          timestamp: new Date().toISOString(),
          note:
            updates.statusNote?.trim() ||
            (updates.status === 'Worker Assigned' && updates.assignedWorkerNames.length > 0
              ? `Assigned: ${updates.assignedWorkerNames.join(', ')}`
              : `Status updated to ${updates.status}.`),
        },
      ]
    : (booking.statusHistory || []).slice(0, 14);

  try {
    await updateDoc(doc(db, 'service_bookings', booking.id), {
      status: updates.status,
      statusHistory: nextHistory,
      assignedWorkerIds: updates.assignedWorkerIds.slice(0, 6),
      assignedWorkerNames: updates.assignedWorkerNames.slice(0, 6),
      finalAmount: Math.max(0, Math.round(updates.finalAmount || 0)),
      paymentStatus: updates.paymentStatus,
      adminNotes: updates.adminNotes.slice(0, 1500),
      scheduledDate: updates.scheduledDate.slice(0, 40),
      scheduledTime: updates.scheduledTime.slice(0, 60),
      updatedAt: serverTimestamp(),
    });

    if (statusChanged && booking.customerUid) {
      try {
        await addDoc(collection(db, 'notifications'), {
          recipientUid: booking.customerUid,
          bookingId: booking.id,
          bookingNumber: booking.bookingNumber,
          title: `Booking ${updates.status}`,
          message:
            updates.status === 'Worker Assigned' && updates.assignedWorkerNames.length > 0
              ? `${updates.assignedWorkerNames.join(', ')} assigned for ${booking.serviceTitle} (${booking.bookingNumber}).`
              : `Your booking ${booking.bookingNumber} for ${booking.serviceTitle} is now "${updates.status}".`,
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Notification send skipped:', err);
      }
    }

    void logActivity(`Updated booking ${booking.bookingNumber} to ${updates.status}`, 'Bookings');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `service_bookings/${booking.id}`);
  }
}

export async function cancelCustomerBooking(booking: ServiceBooking, reason: string): Promise<void> {
  const nextHistory = [
    ...(booking.statusHistory || []).slice(-12),
    {
      status: 'Cancelled',
      timestamp: new Date().toISOString(),
      note: reason.trim().slice(0, 200) || 'Cancelled by customer.',
    },
  ];
  try {
    await updateDoc(doc(db, 'service_bookings', booking.id), {
      status: 'Cancelled',
      statusHistory: nextHistory,
      notes: (reason.trim() || booking.notes || '').slice(0, 1500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `service_bookings/${booking.id}`);
  }
}

export async function deleteServiceBooking(id: string, bookingNumber: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'service_bookings', id));
    void logActivity(`Deleted booking ${bookingNumber}`, 'Bookings');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `service_bookings/${id}`);
  }
}

export async function submitServiceReview(params: {
  booking: ServiceBooking;
  rating: number;
  comment: string;
}): Promise<string> {
  const rating = Math.min(5, Math.max(1, Math.round(params.rating)));
  const comment = params.comment.trim().slice(0, 1000);
  if (comment.length < 3) throw new Error('Please write at least a short review comment.');

  try {
    const ref = await addDoc(collection(db, 'service_reviews'), {
      bookingId: params.booking.id,
      bookingNumber: params.booking.bookingNumber,
      customerUid: params.booking.customerUid,
      customerName: params.booking.customerName.slice(0, 120),
      serviceTitle: params.booking.serviceTitle.slice(0, 140),
      rating,
      comment,
      approved: true,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'service_reviews');
  }
}

export async function moderateServiceReview(
  id: string,
  approved: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'service_reviews', id), { approved });
    void logActivity(`${approved ? 'Approved' : 'Hidden'} customer review`, 'Reviews');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `service_reviews/${id}`);
  }
}

export async function deleteServiceReview(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'service_reviews', id));
    void logActivity('Deleted customer review', 'Reviews');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `service_reviews/${id}`);
  }
}

export async function saveCustomerProfile(params: {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  savedAddresses: SavedAddress[];
}): Promise<void> {
  const sanitizedPhone = params.phone.trim();
  if (sanitizedPhone && (sanitizedPhone.length < 7 || !/^[0-9+()\-\s]+$/.test(sanitizedPhone))) {
    throw new Error('Enter a valid phone number.');
  }
  const cleanAddresses = params.savedAddresses.slice(0, 6).map((a) => ({
    label: a.label.trim().slice(0, 40) || 'Home',
    address: a.address.trim().slice(0, 300),
    pincode: a.pincode.trim().slice(0, 12),
    mapLocationLabel: (a.mapLocationLabel || '').trim().slice(0, 200),
  }));
  try {
    await setDoc(doc(db, 'customer_profiles', params.uid), {
      uid: params.uid,
      displayName: params.displayName.trim().slice(0, 120),
      email: params.email.trim().slice(0, 160),
      phone: sanitizedPhone.slice(0, 24),
      savedAddresses: cleanAddresses,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `customer_profiles/${params.uid}`);
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
  }
}

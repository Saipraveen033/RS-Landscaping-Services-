import React, { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link as LinkIcon,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  ATTENDANCE_STATUSES,
  AttendanceStatus,
  buildFeedbackUrl,
  buildGoogleMapsDirectionsUrl,
  getTodayDateStr,
  TASK_SERVICE_CATEGORIES,
  TASK_STATUS_STYLE,
  TaskStatusHistoryRecord,
  WORKFORCE_ROLES,
  WorkforceTask,
  WorkforceWorker,
  WorkPhotoRecord,
} from '../../../types/workforce';
import {
  adminCorrectAttendance,
  createOrUpdateTask,
  saveWorkforceWorker,
  subscribeTaskHistory,
  updateTaskStatus,
  uploadWorkforcePhoto,
} from '../../../lib/workforceService';
import { buildWhatsAppUrl, cn, isSafeUrl, normalizeImageLink } from '../../../lib/utils';
import type { ServiceBooking } from '../../../types/serviceBooking';

// ---------------------------------------------------------------------------
// 1. Add / Edit Worker Modal
// ---------------------------------------------------------------------------
export function WorkerFormModal({
  worker,
  nextCode,
  onSaved,
  onClose,
}: {
  worker: WorkforceWorker | null;
  nextCode: string;
  onSaved: (msg: string) => void;
  onClose: () => void;
}) {
  const [workerCode, setWorkerCode] = useState(worker?.workerCode || nextCode);
  const [name, setName] = useState(worker?.name || '');
  const [phone, setPhone] = useState(worker?.phone || '');
  const [email, setEmail] = useState(worker?.email || '');
  const [role, setRole] = useState(worker?.role || WORKFORCE_ROLES[0]);
  const [photoUrl, setPhotoUrl] = useState(worker?.photoUrl || '');
  const [authUid, setAuthUid] = useState(worker?.authUid || '');
  const [pin, setPin] = useState('');
  const [active, setActive] = useState(worker ? worker.active : true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [photoLink, setPhotoLink] = useState('');

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const url = await uploadWorkforcePhoto('workers', file, workerCode || 'worker');
      setPhotoUrl(url);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not upload photo to storage. Try pasting an image link.'
      );
    } finally {
      setUploading(false);
      input.value = '';
    }
  };

  const handlePhotoLink = (raw: string) => {
    setPhotoLink(raw);
    const normalized = normalizeImageLink(raw);
    if (!normalized) return;
    if (isSafeUrl(normalized) && normalized.length <= 600) {
      setPhotoUrl(normalized);
      setError('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!worker && pin.trim().length < 4) {
      setError('Please set a 4+ digit login PIN for the worker.');
      return;
    }
    setSaving(true);
    try {
      await saveWorkforceWorker({
        id: worker?.id,
        workerCode,
        name,
        phone,
        email,
        role,
        photoUrl,
        active,
        authUid,
        pin: pin.trim() || undefined,
      });
      onSaved(worker ? `Updated ${workerCode} – ${name}` : `Added ${workerCode} – ${name}`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save worker.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] bg-[#0F241A]/60 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-[#DCE6DE] overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 bg-[#164B35] text-white flex items-center justify-between">
          <h2 className="text-base font-semibold">
            {worker ? `Edit Worker · ${worker.workerCode}` : 'Add Workforce Member'}
          </h2>
          <button type="button" onClick={onClose} className="p-1 hover:bg-white/15 rounded-lg cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
          )}

          <div className="space-y-2.5">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-[#EEF5EF] border border-[#DCE6DE] overflow-hidden flex items-center justify-center shrink-0">
                {photoUrl ? (
                  <img src={photoUrl} alt={name} className="w-full h-full object-cover" />
                ) : (
                  <Camera className="w-6 h-6 text-[#52665A]" />
                )}
              </div>
              <div className="space-y-1">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#DCE6DE] bg-[#F7F9F5] text-xs font-semibold text-[#164B35] hover:bg-[#E7F2EA] cursor-pointer">
                  {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  {uploading ? 'Compressing & Uploading...' : 'Upload Photo'}
                  <input type="file" accept="image/*" onChange={(e) => void handlePhoto(e)} className="hidden" />
                </label>
                <p className="text-[10px] text-[#5A6B60]">
                  Large photos are auto-compressed under 180 KB before upload.
                </p>
              </div>
            </div>
            <div className="relative">
              <LinkIcon className="w-3.5 h-3.5 text-[#5A6B60] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="url"
                value={photoLink}
                onChange={(e) => handlePhotoLink(e.target.value)}
                onPaste={(e) => {
                  const pasted = e.clipboardData.getData('text').trim();
                  if (pasted) {
                    e.preventDefault();
                    handlePhotoLink(pasted);
                  }
                }}
                placeholder="Or paste photo link (Google Drive / Dropbox / https://...)"
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[#DCE6DE] bg-[#F7F9F5] focus:border-[#164B35] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[#202820]">Unique Worker ID *</span>
              <input
                required
                value={workerCode}
                onChange={(e) => setWorkerCode(e.target.value)}
                placeholder="W-007"
                className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE] focus:border-[#164B35] focus:outline-none font-mono"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[#202820]">Full Name *</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ramesh"
                className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE] focus:border-[#164B35] focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[#202820]">Mobile Number *</span>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9848011001"
                className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE] focus:border-[#164B35] focus:outline-none font-mono"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[#202820]">Email (optional)</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="worker@rslandscaping.in"
                className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE] focus:border-[#164B35] focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="font-semibold text-[#202820]">Role / Specialty *</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE] focus:border-[#164B35] focus:outline-none bg-white"
              >
                {WORKFORCE_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[#202820]">
                {worker ? 'New Login PIN (optional)' : 'Worker Login PIN *'}
              </span>
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="4–6 digit PIN"
                className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE] focus:border-[#164B35] focus:outline-none font-mono"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[#202820]">Linked Auth UID (optional)</span>
              <input
                value={authUid}
                onChange={(e) => setAuthUid(e.target.value)}
                placeholder="Firebase UID for strict login"
                className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE] focus:border-[#164B35] focus:outline-none font-mono text-[11px]"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#202820] cursor-pointer">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="accent-[#164B35]"
            />
            Active workforce member (visible for task assignment)
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E6EEE8]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#DCE6DE] text-xs font-semibold text-[#45564C] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#164B35] text-white text-xs font-semibold hover:bg-[#1E6045] disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {worker ? 'Save Changes' : 'Create Worker'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Create / Edit Task Modal (with optional Service Booking import)
// ---------------------------------------------------------------------------
export function TaskFormModal({
  task,
  workers,
  bookings,
  onSaved,
  onClose,
}: {
  task: WorkforceTask | null;
  workers: WorkforceWorker[];
  bookings: ServiceBooking[];
  onSaved: (msg: string) => void;
  onClose: () => void;
}) {
  const [customerName, setCustomerName] = useState(task?.customerName || '');
  const [customerPhone, setCustomerPhone] = useState(task?.customerPhone || '');
  const [serviceCategory, setServiceCategory] = useState(task?.serviceCategory || TASK_SERVICE_CATEGORIES[0]);
  const [address, setAddress] = useState(task?.address || '');
  const [mapLat, setMapLat] = useState(String(task?.mapLat || 17.4326));
  const [mapLng, setMapLng] = useState(String(task?.mapLng || 78.4071));
  const [scheduledDate, setScheduledDate] = useState(task?.scheduledDate || getTodayDateStr());
  const [scheduledTime, setScheduledTime] = useState(task?.scheduledTime || '09:00 AM');
  const [selectedWorkerIds, setSelectedWorkerIds] = useState<string[]>(task?.assignedWorkerIds || []);
  const [description, setDescription] = useState(task?.description || '');
  const [requirements, setRequirements] = useState(task?.requirements || '');
  const [expectedHours, setExpectedHours] = useState(String(task?.expectedHours || 2));
  const [servicePrice, setServicePrice] = useState(String(task?.servicePrice || 1200));
  const [bookingId, setBookingId] = useState(task?.bookingId || '');
  const [saving, setSaving] = useState(false);

  const activeWorkers = workers.filter((w) => w.active);

  const importBooking = (bkId: string) => {
    const bk = bookings.find((b) => b.id === bkId);
    if (!bk) return;
    setBookingId(bk.id);
    setCustomerName(bk.customerName);
    setCustomerPhone(bk.customerPhone);
    setAddress(bk.address);
    setScheduledDate(bk.scheduledDate || getTodayDateStr());
    setScheduledTime(bk.scheduledTime || '09:00 AM');
    setDescription(`${bk.serviceTitle}${bk.selectedSubServices?.length ? ` (${bk.selectedSubServices.join(', ')})` : ''}`);
    setRequirements(bk.notes || '');
    setServicePrice(String(bk.finalAmount || bk.estimatedAmount || 0));
  };

  const toggleWorker = (id: string) => {
    setSelectedWorkerIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const assigned = workers.filter((w) => selectedWorkerIds.includes(w.id));
      await createOrUpdateTask({
        id: task?.id,
        taskCode: task?.taskCode,
        bookingId,
        customerName,
        customerPhone,
        serviceCategory,
        address,
        mapLat: Number(mapLat) || 0,
        mapLng: Number(mapLng) || 0,
        scheduledDate,
        scheduledTime,
        assignedWorkers: assigned,
        description,
        requirements,
        expectedHours: Number(expectedHours) || 2,
        servicePrice: Number(servicePrice) || 0,
      });
      onSaved(task ? `Updated task ${task.taskCode}` : 'Task created & assigned to workers!');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] bg-[#0F241A]/60 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-[#DCE6DE] overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 bg-[#164B35] text-white flex items-center justify-between">
          <h2 className="text-base font-semibold">
            {task ? `Edit Task · ${task.taskCode}` : 'Assign New Landscaping Task'}
          </h2>
          <button type="button" onClick={onClose} className="p-1 hover:bg-white/15 rounded-lg cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {!task && bookings.length > 0 && (
            <label className="block space-y-1 text-xs bg-[#F0F7F2] p-3 rounded-xl border border-[#C8DEC9]">
              <span className="font-semibold text-[#164B35]">Quick Import from Customer Service Booking</span>
              <select
                value={bookingId}
                onChange={(e) => importBooking(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#C8DEC9] bg-white text-xs"
              >
                <option value="">Select a booking to auto-fill…</option>
                {bookings.slice(0, 20).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.bookingNumber} · {b.customerName} — {b.serviceTitle} ({b.scheduledDate})
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-[#202820]">Customer Name *</span>
              <input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE]" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[#202820]">Customer Phone *</span>
              <input required value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE] font-mono" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[#202820]">Service Category *</span>
              <select value={serviceCategory} onChange={(e) => setServiceCategory(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE] bg-white">
                {TASK_SERVICE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[#202820]">Service Price (₹)</span>
              <input type="number" min="0" value={servicePrice} onChange={(e) => setServicePrice(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE] font-mono" />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="font-semibold text-[#202820]">Customer Address *</span>
              <input required value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Plot / Villa, Area, City, PIN" className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE]" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[#202820]">Latitude</span>
              <input type="number" step="any" value={mapLat} onChange={(e) => setMapLat(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE] font-mono" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[#202820]">Longitude</span>
              <input type="number" step="any" value={mapLng} onChange={(e) => setMapLng(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE] font-mono" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[#202820]">Scheduled Date *</span>
              <input required type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE]" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[#202820]">Scheduled Time *</span>
              <input required value={scheduledTime} onChange={(e) => setScheduledTime(e.target.value)} placeholder="09:00 AM" className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE]" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[#202820]">Expected Hours</span>
              <input type="number" min="0.5" step="0.5" value={expectedHours} onChange={(e) => setExpectedHours(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE] font-mono" />
            </label>
          </div>

          {/* Multi-Worker Assignment */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#202820]">Assign Worker(s) / Team</p>
            {activeWorkers.length === 0 ? (
              <p className="text-xs text-[#52665A]">Add workers first (or load the 6 demo workers).</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeWorkers.map((w) => {
                  const picked = selectedWorkerIds.includes(w.id);
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => toggleWorker(w.id)}
                      className={cn(
                        'flex items-center gap-2.5 p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer',
                        picked
                          ? 'bg-[#E6F2E9] border-[#164B35] text-[#164B35]'
                          : 'bg-white border-[#DCE6DE] text-[#202820] hover:bg-[#F7F9F5]'
                      )}
                    >
                      <span className="font-mono font-semibold">{w.workerCode}</span>
                      <span className="font-medium truncate">{w.name}</span>
                      <span className="ml-auto text-[10px] opacity-75 truncate max-w-[90px]">{w.role}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[#202820]">Work Description</span>
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE]" />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[#202820]">Customer Requirements</span>
            <textarea rows={2} value={requirements} onChange={(e) => setRequirements(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE]" />
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E6EEE8]">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-[#DCE6DE] text-xs font-semibold text-[#45564C] cursor-pointer">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#164B35] text-white text-xs font-semibold hover:bg-[#1E6045] disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {task ? 'Update Task' : 'Create & Assign'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. Manual Admin Attendance Override Modal (with Audit Log reason)
// ---------------------------------------------------------------------------
export function ManualAttendanceModal({
  workers,
  onSaved,
  onClose,
}: {
  workers: WorkforceWorker[];
  onSaved: (msg: string) => void;
  onClose: () => void;
}) {
  const [workerId, setWorkerId] = useState(workers[0]?.id || '');
  const [date, setDate] = useState(getTodayDateStr());
  const [status, setStatus] = useState<AttendanceStatus>('Present');
  const [checkIn, setCheckIn] = useState('09:00');
  const [checkOut, setCheckOut] = useState('17:30');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const w = workers.find((x) => x.id === workerId);
    if (!w) return;
    setSaving(true);
    try {
      const checkInIso = status === 'Absent' ? '' : new Date(`${date}T${checkIn}:00`).toISOString();
      const checkOutIso = status === 'Absent' || !checkOut ? '' : new Date(`${date}T${checkOut}:00`).toISOString();
      await adminCorrectAttendance({
        worker: w,
        date,
        status,
        checkInTime: checkInIso,
        checkOutTime: checkOutIso,
        reason,
      });
      onSaved(`Attendance corrected for ${w.workerCode} – ${w.name} (audit logged).`);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] bg-[#0F241A]/60 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#DCE6DE] overflow-hidden">
        <div className="px-6 py-4 bg-[#164B35] text-white flex items-center justify-between">
          <h2 className="text-base font-semibold">Manual Attendance Override</h2>
          <button type="button" onClick={onClose} className="p-1 hover:bg-white/15 rounded-lg cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="font-semibold">Worker</span>
            <select required value={workerId} onChange={(e) => setWorkerId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE] bg-white">
              {workers.map((w) => (
                <option key={w.id} value={w.id}>{w.workerCode} – {w.name}</option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-semibold">Date</span>
              <input required type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE]" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Status</span>
              <select value={status} onChange={(e) => setStatus(e.target.value as AttendanceStatus)} className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE] bg-white">
                {ATTENDANCE_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Check In</span>
              <input type="time" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE]" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Check Out</span>
              <input type="time" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE]" />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="font-semibold">Mandatory Audit Reason *</span>
            <textarea required rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g., Network issue during morning site check-in" className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE]" />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-[#DCE6DE] font-semibold cursor-pointer">Cancel</button>
            <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#164B35] text-white font-semibold cursor-pointer">
              {saving ? 'Saving...' : 'Save & Log Override'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. Task Detail & Photo Verification Drawer
// ---------------------------------------------------------------------------
export function TaskReviewDrawer({
  task,
  photos,
  adminEmail,
  whatsappNumber,
  onUpdated,
  onClose,
}: {
  task: WorkforceTask;
  photos: WorkPhotoRecord[];
  adminEmail: string;
  whatsappNumber: string;
  onUpdated: (msg: string) => void;
  onClose: () => void;
}) {
  const [history, setHistory] = useState<TaskStatusHistoryRecord[]>([]);
  const [rejectNote, setRejectNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const unsub = subscribeTaskHistory(task.id, setHistory);
    return () => unsub();
  }, [task.id]);

  const beforePhotos = photos.filter((p) => p.taskId === task.id && p.phase === 'before');
  const afterPhotos = photos.filter((p) => p.taskId === task.id && p.phase === 'after');
  const feedbackLink = buildFeedbackUrl(task.feedbackToken);

  const handleApprove = async () => {
    setBusy(true);
    try {
      await updateTaskStatus({
        task,
        status: 'Approved',
        note: 'Work photographs verified and approved by admin.',
        actorName: adminEmail || 'Admin',
        actorRole: 'admin',
      });
      onUpdated(`Approved ${task.taskCode}! Customer feedback link ready.`);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleDeliver = async () => {
    setBusy(true);
    try {
      await updateTaskStatus({
        task,
        status: 'Delivered to Customer',
        note: 'Completion summary & feedback link shared with customer.',
        actorName: adminEmail || 'Admin',
        actorRole: 'admin',
      });
      onUpdated(`Marked ${task.taskCode} Delivered to Customer.`);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (!rejectNote.trim()) return;
    setBusy(true);
    try {
      await updateTaskStatus({
        task,
        status: 'Work Started',
        note: `Correction requested: ${rejectNote.trim()}`,
        actorName: adminEmail || 'Admin',
        actorRole: 'admin',
        adminRejectionNote: rejectNote.trim(),
      });
      onUpdated(`Correction instructions sent to worker for ${task.taskCode}.`);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] bg-[#0F241A]/60 flex justify-end">
      <div className="w-full max-w-xl bg-white h-full overflow-y-auto shadow-2xl border-l border-[#DCE6DE] flex flex-col">
        <div className="sticky top-0 z-10 px-6 py-4 bg-[#164B35] text-white flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono text-[#A5D66D]">{task.taskCode}</p>
            <h2 className="text-base font-semibold">{task.serviceCategory}</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 hover:bg-white/15 rounded-lg cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`px-2.5 py-1 rounded-lg border font-semibold ${TASK_STATUS_STYLE[task.status]}`}>
              {task.status}
            </span>
            <a
              href={buildGoogleMapsDirectionsUrl(task.address, task.mapLat, task.mapLng)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EEF5EF] text-[#164B35] font-semibold hover:bg-[#DCECE0]"
            >
              <Navigation className="w-3.5 h-3.5" />
              Open in Google Maps
            </a>
          </div>

          <div className="p-4 rounded-2xl bg-[#F7F9F5] border border-[#DCE6DE] space-y-1.5">
            <p className="text-sm font-semibold text-[#202820]">{task.customerName}</p>
            <p className="text-[#52665A] font-mono">{task.customerPhone}</p>
            <p className="text-[#45564C] flex items-start gap-1.5">
              <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#164B35]" />
              {task.address}
            </p>
            <p className="text-[#52665A]">
              Scheduled: <strong>{task.scheduledDate}</strong> at <strong>{task.scheduledTime}</strong>
            </p>
            <p className="text-[#52665A]">
              Assigned: <strong>{task.assignedWorkerNames.join(', ') || 'Unassigned'}</strong>
            </p>
          </div>

          {task.workSummary && (
            <div className="p-4 rounded-2xl bg-[#F0F7F2] border border-[#C8DEC9]">
              <p className="font-semibold text-[#164B35] mb-1">Worker Completion Notes</p>
              <p className="text-[#202820] leading-relaxed">{task.workSummary}</p>
            </div>
          )}

          {/* Before & After Photos */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#202820]">Before-Work Photos ({beforePhotos.length})</h3>
            {beforePhotos.length === 0 ? (
              <p className="text-[#76877C] italic">No before-work photographs uploaded yet.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {beforePhotos.map((p) => (
                  <div key={p.id} className="rounded-xl overflow-hidden border border-[#DCE6DE] bg-[#F7F9F5]">
                    <img src={p.photoUrl} alt="Before work" className="w-full h-32 object-cover" />
                    <p className="p-2 text-[10px] text-[#52665A] truncate">
                      {p.workerName} · {new Date(p.capturedAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <h3 className="text-sm font-semibold text-[#202820] pt-1">After-Work Photos ({afterPhotos.length})</h3>
            {afterPhotos.length === 0 ? (
              <p className="text-[#76877C] italic">No after-work photographs uploaded yet.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {afterPhotos.map((p) => (
                  <div key={p.id} className="rounded-xl overflow-hidden border border-[#DCE6DE] bg-[#F7F9F5]">
                    <img src={p.photoUrl} alt="After work" className="w-full h-32 object-cover" />
                    <p className="p-2 text-[10px] text-[#52665A] truncate">
                      {p.workerName} · {new Date(p.capturedAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Admin Approve / Reject Actions */}
          {(task.status === 'Waiting for Admin Approval' || task.status === 'Work Completed') && (
            <div className="p-4 rounded-2xl border border-[#DCE6DE] bg-[#FCFDFB] space-y-3">
              <p className="font-semibold text-[#202820]">Verify & Approve Work</p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleApprove()}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#164B35] text-white font-semibold hover:bg-[#1E6045] cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Approve Work & Unlock Feedback Link
              </button>
              <textarea
                rows={2}
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                placeholder="Correction instructions if rejecting submission..."
                className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE]"
              />
              <button
                type="button"
                disabled={busy || !rejectNote.trim()}
                onClick={() => void handleReject()}
                className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 font-semibold disabled:opacity-50 cursor-pointer"
              >
                <XCircle className="w-4 h-4" />
                Reject & Request Correction
              </button>
            </div>
          )}

          {/* Customer Feedback Link Sharing (After Approval) */}
          {(task.status === 'Approved' || task.status === 'Delivered to Customer') && (
            <div className="p-4 rounded-2xl bg-[#EEF6F0] border border-[#BFD8C4] space-y-3">
              <p className="font-semibold text-[#164B35]">Customer Feedback Link</p>
              <p className="font-mono text-[11px] bg-white px-3 py-2 rounded-lg border border-[#DCE6DE] break-all">
                {feedbackLink}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(feedbackLink);
                    onUpdated('Feedback link copied!');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#DCE6DE] text-[#164B35] font-semibold cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy Link
                </button>
                <a
                  href={buildWhatsAppUrl(
                    task.customerPhone || whatsappNumber,
                    `Hello ${task.customerName}! Your RS Landscaping ${task.serviceCategory} (${task.taskCode}) is complete. Please share your rating & feedback here: ${feedbackLink}`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#164B35] text-white font-semibold"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Send via WhatsApp
                </a>
                <a
                  href={`#feedback/${task.feedbackToken}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#164B35] text-[#164B35] font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Preview Form
                </a>
                {task.status === 'Approved' && (
                  <button
                    type="button"
                    onClick={() => void handleDeliver()}
                    className="px-3 py-2 rounded-lg bg-[#A5D66D] text-[#164B35] font-semibold cursor-pointer"
                  >
                    Mark Delivered
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Status History Timeline */}
          <div className="space-y-2 pt-2 border-t border-[#E6EEE8]">
            <h3 className="text-sm font-semibold text-[#202820]">Activity Timeline</h3>
            <div className="space-y-2.5 pl-3 border-l-2 border-[#DCE6DE]">
              {history.map((h) => (
                <div key={h.id} className="relative pl-3">
                  <span className="absolute -left-[19px] top-1 w-2.5 h-2.5 rounded-full bg-[#3B8F52] border-2 border-white" />
                  <p className="font-semibold text-[#202820]">{h.status}</p>
                  <p className="text-[#52665A]">{h.note}</p>
                  <p className="text-[10px] text-[#76877C]">
                    {h.updatedByName} ({h.role})
                    {h.createdAt?.toDate ? ` · ${h.createdAt.toDate().toLocaleString('en-IN')}` : ''}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

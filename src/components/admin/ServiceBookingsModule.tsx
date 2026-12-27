import React, { useMemo, useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Download,
  Loader2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { SiteContent } from '../../types/crm';
import {
  ALL_SERVICE_BOOKING_STATUSES,
  BOOKING_PAYMENT_STATUSES,
  BookingPaymentStatus,
  ServiceBooking,
  ServiceBookingStatus,
  WorkerProfile,
} from '../../types/serviceBooking';
import {
  adminUpdateServiceBooking,
  deleteServiceBooking,
} from '../../lib/serviceBookingService';
import { downloadServiceBookingReceipt } from '../../lib/serviceInvoicePdf';
import { cn, formatCurrency } from '../../lib/utils';
import { MediaImage } from '../MediaImage';
import { useToast } from '../Toast';
import { BookingStatusTracker } from '../booking/BookingStatusTracker';

interface ServiceBookingsModuleProps {
  bookings: ServiceBooking[];
  workers: WorkerProfile[];
  content: SiteContent;
  currencySymbol: string;
  onRefresh: () => Promise<void>;
}

export function ServiceBookingsModule({
  bookings,
  workers,
  content,
  currencySymbol,
  onRefresh,
}: ServiceBookingsModuleProps) {
  const { notify } = useToast();
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [selected, setSelected] = useState<ServiceBooking | null>(null);
  const [saving, setSaving] = useState(false);

  // Drawer form state
  const [editStatus, setEditStatus] = useState<ServiceBookingStatus>('Booking Requested');
  const [editPaymentStatus, setEditPaymentStatus] = useState<BookingPaymentStatus>('Pending');
  const [editFinalAmount, setEditFinalAmount] = useState<number>(0);
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editAdminNotes, setEditAdminNotes] = useState('');
  const [editWorkerIds, setEditWorkerIds] = useState<string[]>([]);
  const [statusNote, setStatusNote] = useState('');

  const filtered = useMemo(() => {
    if (statusFilter === 'All') return bookings;
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  const kpis = useMemo(() => {
    const active = bookings.filter((b) => !['Work Completed', 'Payment Completed', 'Cancelled'].includes(b.status)).length;
    const completed = bookings.filter((b) => ['Work Completed', 'Payment Completed'].includes(b.status)).length;
    const paidRev = bookings
      .filter((b) => b.paymentStatus === 'Paid' || b.status === 'Payment Completed')
      .reduce((sum, b) => sum + (b.finalAmount || b.estimatedAmount || 0), 0);
    return { total: bookings.length, active, completed, paidRev };
  }, [bookings]);

  const openDrawer = (b: ServiceBooking) => {
    setSelected(b);
    setEditStatus(b.status);
    setEditPaymentStatus(b.paymentStatus);
    setEditFinalAmount(b.finalAmount || b.estimatedAmount || 0);
    setEditDate(b.scheduledDate);
    setEditTime(b.scheduledTime);
    setEditAdminNotes(b.adminNotes || '');
    setEditWorkerIds(b.assignedWorkerIds || []);
    setStatusNote('');
  };

  const toggleWorker = (id: string) => {
    setEditWorkerIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 6 ? [...prev, id] : prev
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const assignedWorkerNames = editWorkerIds
        .map((wid) => workers.find((w) => w.id === wid)?.name || '')
        .filter(Boolean);
      await adminUpdateServiceBooking(selected, {
        status: editStatus,
        assignedWorkerIds: editWorkerIds,
        assignedWorkerNames,
        finalAmount: Number(editFinalAmount) || 0,
        paymentStatus: editPaymentStatus,
        adminNotes: editAdminNotes,
        scheduledDate: editDate,
        scheduledTime: editTime,
        statusNote,
      });
      notify(`Updated ${selected.bookingNumber} & notified customer.`, 'success');
      await onRefresh();
      setSelected(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update booking.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (b: ServiceBooking) => {
    try {
      await deleteServiceBooking(b.id, b.bookingNumber);
      notify(`Deleted booking ${b.bookingNumber}.`, 'info');
      await onRefresh();
      setSelected(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not delete booking.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#174D35]">Service & Worker Bookings</h2>
          <p className="text-xs text-[#52665A]">
            Accept bookings, assign workers, update 8-stage progress, and automatically notify customers.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Bookings', value: kpis.total, icon: CalendarCheck },
          { label: 'Active / Upcoming', value: kpis.active, icon: Users },
          { label: 'Completed Jobs', value: kpis.completed, icon: CheckCircle2 },
          { label: 'Service Revenue (Paid)', value: formatCurrency(kpis.paidRev, currencySymbol), icon: Download },
        ].map((k) => (
          <div key={k.label} className="glass-card p-4">
            <p className="text-xs text-[#52665A]">{k.label}</p>
            <p className="text-2xl font-bold text-[#174D35] mt-1 tabular-nums">{k.value}</p>
          </div>
        ))}
      </div>

      {/* Status filter pills */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {['All', ...ALL_SERVICE_BOOKING_STATUSES].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border cursor-pointer shrink-0',
              statusFilter === st
                ? 'bg-[#174D35] text-white border-[#174D35]'
                : 'bg-white text-[#52665A] border-[#D8E2DB]'
            )}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Bookings table */}
      <div className="glass-panel overflow-x-auto">
        {filtered.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#52665A]">No bookings match this filter.</p>
        ) : (
          <table className="w-full text-left text-xs min-w-[780px]">
            <thead className="border-b border-[#D8E2DB] text-[#52665A] bg-white/50">
              <tr>
                <th className="p-3.5">Booking ID</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Service / Workers</th>
                <th className="p-3.5">Schedule</th>
                <th className="p-3.5">Assigned</th>
                <th className="p-3.5">Amount</th>
                <th className="p-3.5">Stage</th>
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => (
                <tr key={b.id} className="border-b border-[#EDF3EE] hover:bg-white/60">
                  <td className="p-3.5 font-bold text-[#174D35] tabular-nums">{b.bookingNumber}</td>
                  <td className="p-3.5">
                    <p className="font-semibold text-[#174D35]">{b.customerName}</p>
                    <p className="text-[11px] text-[#52665A]">{b.customerPhone}</p>
                  </td>
                  <td className="p-3.5">
                    <p className="font-semibold">{b.serviceTitle}</p>
                    <p className="text-[11px] text-[#52665A]">
                      {b.durationType} · {b.frequency}
                    </p>
                  </td>
                  <td className="p-3.5 tabular-nums">
                    <p>{b.scheduledDate}</p>
                    <p className="text-[11px] text-[#52665A]">{b.scheduledTime}</p>
                  </td>
                  <td className="p-3.5 text-[11px] text-[#258653] font-medium">
                    {b.assignedWorkerNames?.length ? b.assignedWorkerNames.join(', ') : 'Unassigned'}
                  </td>
                  <td className="p-3.5 font-bold tabular-nums">
                    {formatCurrency(b.finalAmount || b.estimatedAmount, currencySymbol)}
                    <span className="block text-[10px] font-normal text-[#52665A]">{b.paymentStatus}</span>
                  </td>
                  <td className="p-3.5">
                    <span className="px-2 py-1 rounded-md bg-[#DDF2E2] text-[#174D35] font-semibold whitespace-nowrap">
                      {b.status}
                    </span>
                  </td>
                  <td className="p-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => openDrawer(b)}
                      className="px-3 py-1.5 rounded-lg bg-[#174D35] text-white font-semibold cursor-pointer"
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Manage Booking Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#0C2218]/45 backdrop-blur-xs">
          <div className="w-full max-w-xl bg-[#F5F8F4] h-[100dvh] flex flex-col shadow-2xl border-l border-[#D8E2DB]">
            <div className="flex items-center justify-between p-5 bg-white border-b border-[#D8E2DB]">
              <div>
                <p className="text-xs font-bold text-[#258653] tabular-nums">{selected.bookingNumber}</p>
                <h3 className="text-lg font-bold text-[#174D35]">{selected.serviceTitle}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="w-9 h-9 rounded-full bg-[#EDF3EE] flex items-center justify-center text-[#174D35] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 min-h-0 overflow-y-auto scroll-y-touch p-5 space-y-5">
              <BookingStatusTracker status={editStatus} history={selected.statusHistory} compact />

              <div className="rounded-xl bg-white border border-[#D8E2DB] p-4 text-xs space-y-1">
                <p className="font-bold text-[#174D35]">{selected.customerName} ({selected.customerPhone})</p>
                <p className="text-[#52665A]">{selected.address} — {selected.pincode}</p>
                <p className="text-[#52665A]">
                  Distance: {selected.distanceKm.toFixed(1)} km ({selected.isFreeSiteVisit ? 'FREE visit' : `Charge: ${formatCurrency(selected.siteVisitCharge, currencySymbol)}`})
                </p>
                {selected.notes && <p className="text-[#2E4C3B] pt-1">Customer Notes: {selected.notes}</p>}
              </div>

              {selected.photoUrls?.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#174D35]">Customer Garden Photos</p>
                  <div className="flex gap-2 overflow-x-auto">
                    {selected.photoUrls.map((url, idx) => (
                      <div key={idx} className="w-20 h-20 rounded-xl overflow-hidden border border-[#D8E2DB] shrink-0">
                        <MediaImage src={url} alt="Garden photo" className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#52665A] mb-1">Booking Stage (8-step)</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as ServiceBookingStatus)}
                    className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3 py-2 text-sm text-[#174D35]"
                  >
                    {ALL_SERVICE_BOOKING_STATUSES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#52665A] mb-1">Payment Status</label>
                  <select
                    value={editPaymentStatus}
                    onChange={(e) => setEditPaymentStatus(e.target.value as BookingPaymentStatus)}
                    className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3 py-2 text-sm text-[#174D35]"
                  >
                    {BOOKING_PAYMENT_STATUSES.map((ps) => (
                      <option key={ps} value={ps}>{ps}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#52665A] mb-1">
                  Notification Message (optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Ramesh & Suresh arriving by 9:15 AM"
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#52665A] mb-1">Final Price ({currencySymbol})</label>
                  <input
                    type="number"
                    min={0}
                    value={editFinalAmount}
                    onChange={(e) => setEditFinalAmount(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#52665A] mb-1">Date</label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full rounded-xl border border-[#D8E2DB] bg-white px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#52665A] mb-1">Time Slot</label>
                  <input
                    type="text"
                    value={editTime}
                    onChange={(e) => setEditTime(e.target.value)}
                    className="w-full rounded-xl border border-[#D8E2DB] bg-white px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Assign Workers */}
              <div>
                <label className="block text-xs font-bold text-[#174D35] mb-2">
                  Assign Gardening Workers ({editWorkerIds.length}/6)
                </label>
                {workers.length === 0 ? (
                  <p className="text-xs text-[#52665A] bg-white border border-[#D8E2DB] rounded-xl p-3">
                    Add workers in the "Workers Team" CRM tab first to assign them to bookings.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {workers.map((w) => {
                      const picked = editWorkerIds.includes(w.id);
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => toggleWorker(w.id)}
                          className={cn(
                            'px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer',
                            picked
                              ? 'bg-[#174D35] text-white border-[#174D35]'
                              : 'bg-white text-[#174D35] border-[#D8E2DB]'
                          )}
                        >
                          {picked ? '✓ ' : '+ '}
                          {w.name} ({w.role.split(' ')[0]})
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#52665A] mb-1">Admin Internal Notes</label>
                <textarea
                  rows={2}
                  value={editAdminNotes}
                  onChange={(e) => setEditAdminNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3 py-2 text-sm"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#D8E2DB]">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => downloadServiceBookingReceipt(selected, content)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#D8E2DB] text-xs font-semibold text-[#174D35] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Receipt
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(selected)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#174D35] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save & Notify
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useMemo, useState } from 'react';
import { Download, FileText, Loader2, MessageCircle, Search, Trash2, X } from 'lucide-react';
import { ENQUIRY_STATUSES, Enquiry, EnquiryStatus } from '../../types/crm';
import { deleteEnquiry, updateEnquiry } from '../../lib/dataService';
import { buildWhatsAppUrl, exportToCsv, formatShortDate } from '../../lib/utils';
import { useToast } from '../Toast';

interface EnquiriesModuleProps {
  enquiries: Enquiry[];
  onRefresh: () => Promise<void>;
  onCreateQuoteFromEnquiry: (enquiry: Enquiry) => void;
}

export function EnquiriesModule({
  enquiries,
  onRefresh,
  onCreateQuoteFromEnquiry,
}: EnquiriesModuleProps) {
  const { notify } = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selected, setSelected] = useState<Enquiry | null>(null);
  const [draftStatus, setDraftStatus] = useState<EnquiryStatus>('New');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftAssigned, setDraftAssigned] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enquiries.filter((e) => {
      const sOk = statusFilter === 'All' || e.status === statusFilter;
      const qOk =
        !q ||
        e.customerName.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        e.phone.includes(q) ||
        e.requiredService.toLowerCase().includes(q);
      return sOk && qOk;
    });
  }, [enquiries, search, statusFilter]);

  const openEnquiry = (enq: Enquiry) => {
    setSelected(enq);
    setDraftStatus(enq.status);
    setDraftNotes(enq.notes || '');
    setDraftAssigned(enq.assignedTo || '');
  };

  const handleSaveUpdate = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await updateEnquiry(
        selected.id,
        { status: draftStatus, notes: draftNotes, assignedTo: draftAssigned },
        selected.customerName
      );
      notify('Enquiry updated.', 'success');
      await onRefresh();
      setSelected(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update enquiry.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    exportToCsv(
      'rs-landscaping-enquiries.csv',
      ['Date', 'Customer', 'Phone', 'Email', 'Location', 'Service', 'Status', 'Assigned To', 'Description', 'Notes'],
      filtered.map((e) => [
        e.enquiryDate,
        e.customerName,
        e.phone,
        e.email,
        e.location,
        e.requiredService,
        e.status,
        e.assignedTo,
        e.projectDescription,
        e.notes,
      ])
    );
    notify('Enquiry CSV report downloaded.', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl text-[#142019]">Customer Enquiries</h2>
          <p className="text-sm text-[#5A6B60]">
            Track every website lead from New through Confirmed & Completed, assign staff, or message on WhatsApp.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D8E2DB] bg-white text-sm font-medium text-[#142019] hover:bg-[#F2F7F3] cursor-pointer whitespace-nowrap"
        >
          <Download className="w-4 h-4 text-[#143A28]" />
          Download CSV
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#5A6B60] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer, phone, service..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
        >
          <option value="All">All Statuses</option>
          {ENQUIRY_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-[#D8E2DB] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F2F7F3] text-xs font-medium text-[#45564C] border-b border-[#D8E2DB]">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Assigned</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7F0EA]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-[#5A6B60]">
                    No enquiries yet. Submissions from the public website contact form appear here automatically.
                  </td>
                </tr>
              ) : (
                filtered.map((enq) => (
                  <tr key={enq.id} className="hover:bg-[#F8FAF8]">
                    <td className="px-4 py-3 text-xs text-[#5A6B60] tabular-nums whitespace-nowrap">
                      {formatShortDate(enq.enquiryDate)}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => openEnquiry(enq)}
                        className="text-left hover:text-[#143A28] cursor-pointer"
                      >
                        <p className="font-medium text-[#142019]">{enq.customerName}</p>
                        <p className="text-xs text-[#5A6B60]">{enq.phone}</p>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-[#45564C]">{enq.requiredService}</td>
                    <td className="px-4 py-3 text-[#5A6B60]">{enq.location || '—'}</td>
                    <td className="px-4 py-3 text-xs font-medium text-[#143A28] whitespace-nowrap">{enq.status}</td>
                    <td className="px-4 py-3 text-xs text-[#5A6B60]">{enq.assignedTo || 'Unassigned'}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <a
                        href={buildWhatsAppUrl(
                          enq.phone,
                          `Hello ${enq.customerName}, thank you for contacting RS Landscaping Services regarding ${enq.requiredService}.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Contact on WhatsApp"
                        className="inline-flex p-1.5 rounded-md hover:bg-[#E7F0EA] text-[#1B4D36]"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                      <button
                        type="button"
                        onClick={() => onCreateQuoteFromEnquiry(enq)}
                        title="Create Quotation"
                        className="p-1.5 rounded-md hover:bg-[#E7F0EA] text-[#143A28] cursor-pointer ml-1"
                      >
                        <FileText className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteEnquiry(enq.id, enq.customerName);
                          notify('Enquiry deleted.', 'success');
                          await onRefresh();
                        }}
                        title="Delete Enquiry"
                        className="p-1.5 rounded-md hover:bg-red-50 text-red-700 cursor-pointer ml-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Enquiry Detail Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end">
          <div className="w-full max-w-lg bg-white h-[100dvh] overflow-y-auto scroll-y-touch safe-top safe-bottom p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between border-b border-[#D8E2DB] pb-4">
              <div>
                <h3 className="font-display text-2xl text-[#142019]">{selected.customerName}</h3>
                <p className="text-xs text-[#5A6B60]">{selected.email} · {selected.phone}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="p-2 rounded-lg hover:bg-[#F2F7F3] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-sm bg-[#F8FAF8] p-4 rounded-lg border border-[#D8E2DB]">
              <p><span className="font-medium">Service:</span> {selected.requiredService}</p>
              <p><span className="font-medium">Location:</span> {selected.location || 'Not provided'}</p>
              <p><span className="font-medium">Date:</span> {formatShortDate(selected.enquiryDate)}</p>
              <p className="pt-2 text-[#384A3F] leading-relaxed">{selected.projectDescription || 'No project notes provided.'}</p>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium">Pipeline Status</span>
              <select
                value={draftStatus}
                onChange={(e) => setDraftStatus(e.target.value as EnquiryStatus)}
                className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
              >
                {ENQUIRY_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium">Assign to Staff Member</span>
              <input
                value={draftAssigned}
                onChange={(e) => setDraftAssigned(e.target.value)}
                placeholder="e.g. Suresh (Site Engineer)"
                className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium">Internal Notes</span>
              <textarea
                rows={4}
                value={draftNotes}
                onChange={(e) => setDraftNotes(e.target.value)}
                placeholder="Site visit summary, budget notes, follow-up dates..."
                className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg"
              />
            </label>

            <div className="flex flex-wrap gap-3 pt-3 border-t border-[#D8E2DB]">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveUpdate()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36] cursor-pointer"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Save Changes
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = selected;
                  setSelected(null);
                  onCreateQuoteFromEnquiry(target);
                }}
                className="px-4 py-2.5 rounded-lg border border-[#D8E2DB] text-sm font-medium text-[#142019] hover:bg-[#F2F7F3] cursor-pointer"
              >
                Build Quotation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

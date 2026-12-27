import React, { useMemo, useState } from 'react';
import { Loader2, MessageCircle, Plus, Printer, Trash2, X } from 'lucide-react';
import {
  Enquiry,
  Plant,
  Product,
  QUOTATION_STATUSES,
  Quotation,
  QuotationLineItem,
  QuotationStatus,
  ServiceItem,
  SiteContent,
} from '../../types/crm';
import { deleteQuotation, saveQuotation } from '../../lib/dataService';
import { buildWhatsAppUrl, formatCurrency, generateQuoteNumber } from '../../lib/utils';
import { useToast } from '../Toast';

interface QuotationsModuleProps {
  quotations: Quotation[];
  plants: Plant[];
  products: Product[];
  services: ServiceItem[];
  content: SiteContent;
  seedEnquiry?: Enquiry | null;
  onClearSeedEnquiry: () => void;
  onRefresh: () => Promise<void>;
}

export function QuotationsModule({
  quotations,
  plants,
  products,
  services,
  content,
  seedEnquiry,
  onClearSeedEnquiry,
  onRefresh,
}: QuotationsModuleProps) {
  const { notify } = useToast();
  const currency = content.currencySymbol || '₹';

  const [editorOpen, setEditorOpen] = useState(Boolean(seedEnquiry));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [printQuote, setPrintQuote] = useState<Quotation | null>(null);
  const [saving, setSaving] = useState(false);

  const [quoteNumber, setQuoteNumber] = useState(generateQuoteNumber());
  const [customerName, setCustomerName] = useState(seedEnquiry?.customerName || '');
  const [customerPhone, setCustomerPhone] = useState(seedEnquiry?.phone || '');
  const [customerEmail, setCustomerEmail] = useState(seedEnquiry?.email || '');
  const [customerLocation, setCustomerLocation] = useState(seedEnquiry?.location || '');
  const [items, setItems] = useState<QuotationLineItem[]>(
    seedEnquiry
      ? [{ name: seedEnquiry.requiredService, type: 'Service', quantity: 1, unitPrice: 0, total: 0 }]
      : []
  );
  const [labourCharges, setLabourCharges] = useState(0);
  const [transportationCharges, setTransportationCharges] = useState(0);
  const [additionalCosts, setAdditionalCosts] = useState(0);
  const [gstPercent, setGstPercent] = useState(content.defaultGstPercent ?? 18);
  const [status, setStatus] = useState<QuotationStatus>('Draft');
  const [notes, setNotes] = useState('Quotation valid for 15 days. 50% advance to initiate execution.');
  const [validUntil, setValidUntil] = useState(() => {
    const d = new Date(Date.now() + 15 * 86400000);
    return d.toISOString().slice(0, 10);
  });

  const totals = useMemo(() => {
    const itemsSum = items.reduce((s, it) => s + it.quantity * it.unitPrice, 0);
    const subtotal = itemsSum + labourCharges + transportationCharges + additionalCosts;
    const gstAmount = (subtotal * gstPercent) / 100;
    const finalAmount = subtotal + gstAmount;
    return { itemsSum, subtotal, gstAmount, finalAmount };
  }, [items, labourCharges, transportationCharges, additionalCosts, gstPercent]);

  const openNew = () => {
    setEditingId(null);
    setQuoteNumber(generateQuoteNumber());
    setCustomerName('');
    setCustomerPhone('');
    setCustomerEmail('');
    setCustomerLocation('');
    setItems([{ name: 'Green Wall Installation', type: 'Service', quantity: 1, unitPrice: 950, total: 950 }]);
    setLabourCharges(0);
    setTransportationCharges(0);
    setAdditionalCosts(0);
    setGstPercent(content.defaultGstPercent ?? 18);
    setStatus('Draft');
    setEditorOpen(true);
  };

  const openEdit = (q: Quotation) => {
    setEditingId(q.id);
    setQuoteNumber(q.quoteNumber);
    setCustomerName(q.customerName);
    setCustomerPhone(q.customerPhone);
    setCustomerEmail(q.customerEmail);
    setCustomerLocation(q.customerLocation);
    setItems(q.items || []);
    setLabourCharges(q.labourCharges);
    setTransportationCharges(q.transportationCharges);
    setAdditionalCosts(q.additionalCosts);
    setGstPercent(q.gstPercent);
    setStatus(q.status);
    setNotes(q.notes);
    setValidUntil(q.validUntil);
    setEditorOpen(true);
  };

  const addLineItem = () => {
    setItems([...items, { name: '', type: 'Plant', quantity: 1, unitPrice: 0, total: 0 }]);
  };

  const pickCatalogItem = (idx: number, val: string) => {
    const [kind, id] = val.split('::');
    if (kind === 'plant') {
      const p = plants.find((x) => x.id === id);
      if (!p) return;
      const price = p.discountPrice > 0 && p.discountPrice < p.regularPrice ? p.discountPrice : p.regularPrice;
      setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, name: p.name, type: 'Plant', unitPrice: price, total: it.quantity * price } : it)));
    } else if (kind === 'product') {
      const p = products.find((x) => x.id === id);
      if (!p) return;
      const price = p.discountPrice > 0 && p.discountPrice < p.regularPrice ? p.discountPrice : p.regularPrice;
      setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, name: p.name, type: 'Product', unitPrice: price, total: it.quantity * price } : it)));
    } else if (kind === 'service') {
      const s = services.find((x) => x.id === id);
      if (!s) return;
      setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, name: s.title, type: 'Service', unitPrice: s.startingPrice, total: it.quantity * s.startingPrice } : it)));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveQuotation(
        {
          quoteNumber,
          customerName,
          customerPhone,
          customerEmail,
          customerLocation,
          items: items.filter((it) => it.name.trim()).map((it) => ({
            ...it,
            total: it.quantity * it.unitPrice,
          })),
          labourCharges: Number(labourCharges) || 0,
          transportationCharges: Number(transportationCharges) || 0,
          additionalCosts: Number(additionalCosts) || 0,
          gstPercent: Number(gstPercent) || 0,
          status,
          notes,
          validUntil,
        },
        editingId || undefined
      );
      notify(editingId ? 'Quotation updated.' : 'Quotation created.', 'success');
      onClearSeedEnquiry();
      await onRefresh();
      setEditorOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save quotation.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const getWhatsAppShareUrl = (q: Quotation) => {
    const lines = q.items
      .map((it) => `• ${it.name} × ${it.quantity}: ${formatCurrency(it.quantity * it.unitPrice, currency)}`)
      .join('\n');
    const msg = `*${content.businessName} — Quotation ${q.quoteNumber}*\nHello ${q.customerName},\n\n${lines}\nLabour: ${formatCurrency(q.labourCharges, currency)}\nTransport: ${formatCurrency(q.transportationCharges, currency)}\nGST (${q.gstPercent}%): ${formatCurrency(q.gstAmount, currency)}\n*Final Total: ${formatCurrency(q.finalAmount, currency)}*\nValid until: ${q.validUntil}`;
    return buildWhatsAppUrl(q.customerPhone, msg);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="font-display text-2xl text-[#142019]">Quotations</h2>
          <p className="text-sm text-[#5A6B60]">
            Build itemized quotes with GST, print/export as PDF, and share directly through WhatsApp.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36] cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          New Quotation
        </button>
      </div>

      {/* Quotes Table */}
      <div className="bg-white border border-[#D8E2DB] rounded-xl overflow-hidden no-print">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F2F7F3] text-xs font-medium text-[#45564C] border-b border-[#D8E2DB]">
              <tr>
                <th className="px-4 py-3">Quote #</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Valid Until</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Final Amount</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7F0EA]">
              {quotations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-[#5A6B60]">
                    No quotations created yet.
                  </td>
                </tr>
              ) : (
                quotations.map((q) => (
                  <tr key={q.id} className="hover:bg-[#F8FAF8]">
                    <td className="px-4 py-3 font-mono text-xs font-medium text-[#143A28]">
                      <button type="button" onClick={() => openEdit(q)} className="hover:underline cursor-pointer">
                        {q.quoteNumber}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#142019]">{q.customerName}</p>
                      <p className="text-xs text-[#5A6B60]">{q.customerPhone}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#5A6B60] tabular-nums">{q.validUntil || '—'}</td>
                    <td className="px-4 py-3 text-xs font-medium text-[#143A28]">{q.status}</td>
                    <td className="px-4 py-3 text-right font-mono font-medium tabular-nums">
                      {formatCurrency(q.finalAmount, currency)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setPrintQuote(q)}
                        title="Print / Download PDF"
                        className="p-1.5 rounded-md hover:bg-[#E7F0EA] text-[#143A28] cursor-pointer"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                      <a
                        href={getWhatsAppShareUrl(q)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Share via WhatsApp"
                        className="inline-flex p-1.5 rounded-md hover:bg-[#E7F0EA] text-[#1B4D36] ml-1"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteQuotation(q.id, q.quoteNumber);
                          notify('Quotation deleted.', 'success');
                          await onRefresh();
                        }}
                        title="Delete"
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

      {/* Quotation Builder Drawer */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end no-print">
          <div className="w-full max-w-3xl bg-white h-[100dvh] overflow-y-auto scroll-y-touch safe-top safe-bottom p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-[#D8E2DB] pb-4">
              <h3 className="font-display text-2xl">{editingId ? `Edit ${quoteNumber}` : 'Create Quotation'}</h3>
              <button type="button" onClick={() => { setEditorOpen(false); onClearSeedEnquiry(); }} className="p-2 rounded-lg hover:bg-[#F2F7F3] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Quote Number</span>
                  <input required value={quoteNumber} onChange={(e) => setQuoteNumber(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-[#D8E2DB] rounded-lg" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Status</span>
                  <select value={status} onChange={(e) => setStatus(e.target.value as QuotationStatus)} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white">
                    {QUOTATION_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Valid Until</span>
                  <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Customer Name *</span>
                  <input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Customer Phone *</span>
                  <input required value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Customer Email</span>
                  <input type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Site Location</span>
                  <input value={customerLocation} onChange={(e) => setCustomerLocation(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
                </label>
              </div>

              {/* Line Items */}
              <div className="space-y-3 pt-2 border-t border-[#D8E2DB]">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">Line Items</span>
                  <button type="button" onClick={addLineItem} className="text-xs font-semibold text-[#143A28] hover:underline cursor-pointer">
                    + Add Line Item
                  </button>
                </div>

                {items.map((it, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-end p-3 rounded-lg bg-[#F8FAF8] border border-[#E7F0EA]">
                    <div className="col-span-12 sm:col-span-5 space-y-1">
                      <select
                        onChange={(e) => pickCatalogItem(idx, e.target.value)}
                        defaultValue=""
                        className="w-full px-2 py-1 text-xs border border-[#D8E2DB] rounded bg-white text-[#5A6B60]"
                      >
                        <option value="">Quick pick from catalog...</option>
                        <optgroup label="Services">
                          {services.map((s) => <option key={s.id} value={`service::${s.id}`}>{s.title} ({formatCurrency(s.startingPrice, currency)})</option>)}
                        </optgroup>
                        <optgroup label="Plants">
                          {plants.map((p) => <option key={p.id} value={`plant::${p.id}`}>{p.name} ({formatCurrency(p.discountPrice || p.regularPrice, currency)})</option>)}
                        </optgroup>
                        <optgroup label="Products">
                          {products.map((p) => <option key={p.id} value={`product::${p.id}`}>{p.name} ({formatCurrency(p.discountPrice || p.regularPrice, currency)})</option>)}
                        </optgroup>
                      </select>
                      <input
                        required
                        value={it.name}
                        onChange={(e) => setItems((prev) => prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row)))}
                        placeholder="Item or service description"
                        className="w-full px-2.5 py-1.5 text-sm border border-[#D8E2DB] rounded bg-white"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <span className="text-[10px] text-[#5A6B60]">Qty</span>
                      <input
                        type="number"
                        min={1}
                        value={it.quantity}
                        onChange={(e) => {
                          const qty = Math.max(1, Number(e.target.value) || 1);
                          setItems((prev) => prev.map((row, i) => (i === idx ? { ...row, quantity: qty, total: qty * row.unitPrice } : row)));
                        }}
                        className="w-full px-2 py-1.5 text-sm font-mono border border-[#D8E2DB] rounded bg-white"
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-3">
                      <span className="text-[10px] text-[#5A6B60]">Unit Price ({currency})</span>
                      <input
                        type="number"
                        min={0}
                        value={it.unitPrice}
                        onChange={(e) => {
                          const price = Math.max(0, Number(e.target.value) || 0);
                          setItems((prev) => prev.map((row, i) => (i === idx ? { ...row, unitPrice: price, total: row.quantity * price } : row)));
                        }}
                        className="w-full px-2 py-1.5 text-sm font-mono border border-[#D8E2DB] rounded bg-white"
                      />
                    </div>
                    <div className="col-span-3 sm:col-span-2 flex items-center justify-end gap-1 pb-1.5">
                      <span className="font-mono text-xs font-medium tabular-nums truncate">
                        {formatCurrency(it.quantity * it.unitPrice, currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-red-700 p-1 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Charges & GST */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Labour ({currency})</span>
                  <input type="number" min={0} value={labourCharges} onChange={(e) => setLabourCharges(Number(e.target.value))} className="w-full px-3 py-2 text-sm font-mono border border-[#D8E2DB] rounded-lg" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Transport ({currency})</span>
                  <input type="number" min={0} value={transportationCharges} onChange={(e) => setTransportationCharges(Number(e.target.value))} className="w-full px-3 py-2 text-sm font-mono border border-[#D8E2DB] rounded-lg" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Additional ({currency})</span>
                  <input type="number" min={0} value={additionalCosts} onChange={(e) => setAdditionalCosts(Number(e.target.value))} className="w-full px-3 py-2 text-sm font-mono border border-[#D8E2DB] rounded-lg" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">GST (%)</span>
                  <input type="number" min={0} max={50} value={gstPercent} onChange={(e) => setGstPercent(Number(e.target.value))} className="w-full px-3 py-2 text-sm font-mono border border-[#D8E2DB] rounded-lg" />
                </label>
              </div>

              <div className="bg-[#F2F7F3] border border-[#D8E2DB] rounded-lg p-4 space-y-1.5 text-sm">
                <div className="flex justify-between"><span>Subtotal</span><span className="font-mono tabular-nums">{formatCurrency(totals.subtotal, currency)}</span></div>
                <div className="flex justify-between"><span>GST ({gstPercent}%)</span><span className="font-mono tabular-nums">{formatCurrency(totals.gstAmount, currency)}</span></div>
                <div className="flex justify-between font-semibold text-base text-[#143A28] pt-2 border-t border-[#D8E2DB]">
                  <span>Final Amount</span>
                  <span className="font-mono tabular-nums">{formatCurrency(totals.finalAmount, currency)}</span>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium">Terms / Notes</span>
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg" />
              </label>

              <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36] disabled:opacity-60 cursor-pointer">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingId ? 'Update Quotation' : 'Save Quotation'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Printable PDF Quotation Modal */}
      {printQuote && (
        <div className="fixed inset-0 z-50 bg-black/50 overflow-y-auto p-6">
          <div className="max-w-3xl mx-auto bg-white rounded-xl p-8 sm:p-10 space-y-6 border border-[#D8E2DB]">
            <div className="flex justify-between items-start no-print border-b border-[#E7F0EA] pb-4">
              <span className="text-sm font-medium text-[#5A6B60]">Quotation Print Preview</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#143A28] text-white text-xs font-medium cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save PDF
                </button>
                <button type="button" onClick={() => setPrintQuote(null)} className="p-2 rounded-lg border border-[#D8E2DB] cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex justify-between items-start border-b border-[#D8E2DB] pb-6">
              <div className="space-y-1">
                <img
                  src="/assets/aistudio/Premium_RS_Landscaping_Logo_e2586ade.png"
                  alt={content.businessName}
                  className="h-16 w-auto object-contain mb-2"
                />
                <h1 className="font-display text-lg text-[#143A28]">{content.businessName}</h1>
                <p className="text-xs text-[#5A6B60]">{content.businessAddress}</p>
                <p className="text-xs text-[#5A6B60]">{content.contactPhone} · {content.contactEmail}</p>
                {content.gstNumber && <p className="text-xs font-mono text-[#5A6B60] mt-1">GSTIN: {content.gstNumber}</p>}
              </div>
              <div className="text-right">
                <p className="text-xs text-[#5A6B60]">Quotation</p>
                <p className="font-mono text-lg font-medium text-[#142019]">{printQuote.quoteNumber}</p>
                <p className="text-xs text-[#5A6B60] mt-1">Valid until: {printQuote.validUntil || '15 days'}</p>
              </div>
            </div>

            <div className="text-sm">
              <p className="text-xs text-[#5A6B60] mb-1">Prepared for</p>
              <p className="font-semibold text-[#142019]">{printQuote.customerName}</p>
              <p className="text-[#45564C]">{printQuote.customerPhone} {printQuote.customerEmail && `· ${printQuote.customerEmail}`}</p>
              {printQuote.customerLocation && <p className="text-[#45564C]">{printQuote.customerLocation}</p>}
            </div>

            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-[#143A28] text-xs text-[#45564C]">
                  <th className="py-2 text-left">Description</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">Rate</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7F0EA]">
                {printQuote.items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5">{it.name} <span className="text-xs text-[#76877C]">({it.type})</span></td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{it.quantity}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{formatCurrency(it.unitPrice, currency)}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{formatCurrency(it.quantity * it.unitPrice, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="ml-auto max-w-xs space-y-1.5 text-sm pt-2">
              <div className="flex justify-between"><span>Labour Charges</span><span className="font-mono tabular-nums">{formatCurrency(printQuote.labourCharges, currency)}</span></div>
              <div className="flex justify-between"><span>Transportation</span><span className="font-mono tabular-nums">{formatCurrency(printQuote.transportationCharges, currency)}</span></div>
              {printQuote.additionalCosts > 0 && (
                <div className="flex justify-between"><span>Additional Costs</span><span className="font-mono tabular-nums">{formatCurrency(printQuote.additionalCosts, currency)}</span></div>
              )}
              <div className="flex justify-between pt-2 border-t border-[#E7F0EA]"><span>Subtotal</span><span className="font-mono tabular-nums">{formatCurrency(printQuote.subtotal, currency)}</span></div>
              <div className="flex justify-between"><span>GST ({printQuote.gstPercent}%)</span><span className="font-mono tabular-nums">{formatCurrency(printQuote.gstAmount, currency)}</span></div>
              <div className="flex justify-between font-semibold text-base text-[#143A28] pt-2 border-t border-[#143A28]">
                <span>Total Payable</span>
                <span className="font-mono tabular-nums">{formatCurrency(printQuote.finalAmount, currency)}</span>
              </div>
            </div>

            {printQuote.notes && (
              <p className="text-xs text-[#5A6B60] pt-4 border-t border-[#E7F0EA]">{printQuote.notes}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

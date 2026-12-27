import React, { useMemo, useState } from 'react';
import {
  Download,
  Eye,
  FileText,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { CustomerOrder, ORDER_STATUSES, OrderStatus, SiteContent } from '../../types/crm';
import { deleteOrder, updateOrderStatus } from '../../lib/dataService';
import {
  buildReceiptDataFromOrder,
  derivePaymentStatus,
  downloadA4InvoicePdf,
  downloadThermalPdf,
  printA4Invoice,
  printThermalReceipt80mm,
  ReceiptOrderData,
} from '../../lib/receiptDocument';
import { buildWhatsAppUrl, cn, formatCurrency } from '../../lib/utils';
import { MediaImage } from '../MediaImage';
import { useToast } from '../Toast';
import { ThermalReceipt3D } from '../shop/ThermalReceipt3D';

interface OrdersModuleProps {
  orders: CustomerOrder[];
  content: SiteContent;
  currencySymbol: string;
  onRefresh: () => Promise<void>;
}

const STATUS_STYLE: Record<OrderStatus, string> = {
  Pending: 'text-amber-800',
  Confirmed: 'text-[#143A28]',
  Packed: 'text-sky-800',
  'Out for Delivery': 'text-indigo-800',
  Delivered: 'text-emerald-800',
  Cancelled: 'text-red-700',
};

export function OrdersModule({ orders, content, currencySymbol, onRefresh }: OrdersModuleProps) {
  const { notify } = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [selectedOrder, setSelectedOrder] = useState<CustomerOrder | null>(null);
  const [reprintData, setReprintData] = useState<ReceiptOrderData | null>(null);
  const [draftStatus, setDraftStatus] = useState<OrderStatus>('Pending');
  const [draftNotes, setDraftNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const pendingCount = useMemo(() => orders.filter((o) => o.status === 'Pending').length, [orders]);
  const deliveredCount = useMemo(() => orders.filter((o) => o.status === 'Delivered').length, [orders]);
  const totalValue = useMemo(
    () => orders.filter((o) => o.status !== 'Cancelled').reduce((sum, o) => sum + (o.totalAmount || 0), 0),
    [orders]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      const stOk = statusFilter === 'All' || o.status === statusFilter;
      const qOk =
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.city.toLowerCase().includes(q) ||
        o.items.some((i) => i.name.toLowerCase().includes(q));
      return stOk && qOk;
    });
  }, [orders, search, statusFilter]);

  const openOrder = (o: CustomerOrder) => {
    setSelectedOrder(o);
    setDraftStatus(o.status);
    setDraftNotes(o.notes || '');
  };

  const makeReceipt = (o: CustomerOrder) => buildReceiptDataFromOrder(o, content);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setSaving(true);
    try {
      await updateOrderStatus(selectedOrder.id, selectedOrder.orderNumber, draftStatus, draftNotes);
      notify(`Order ${selectedOrder.orderNumber} updated to ${draftStatus}.`, 'success');
      await onRefresh();
      setSelectedOrder({ ...selectedOrder, status: draftStatus, notes: draftNotes });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update order.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (o: CustomerOrder) => {
    try {
      await deleteOrder(o.id, o.orderNumber);
      notify(`Deleted order ${o.orderNumber}.`, 'success');
      if (selectedOrder?.id === o.id) setSelectedOrder(null);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete order.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl text-[#142019]">Order Management & Receipts</h2>
        <p className="text-sm text-[#5A6B60] tabular-nums">
          {orders.length} total
          <span aria-hidden="true" className="mx-1.5">·</span>
          <span className={pendingCount > 0 ? 'text-amber-800 font-medium' : ''}>
            {pendingCount} pending
          </span>
          <span aria-hidden="true" className="mx-1.5">·</span>
          <span>{deliveredCount} delivered</span>
          <span aria-hidden="true" className="mx-1.5">·</span>
          <span className="font-mono text-[#143A28] font-medium">
            {formatCurrency(totalValue, currencySymbol)} order value
          </span>
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#5A6B60] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order ID, customer, phone, plant name, or city..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'All' | OrderStatus)}
          className="px-3.5 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
        >
          <option value="All">All Statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-[#D8E2DB] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F2F7F3] text-xs font-medium text-[#45564C] border-b border-[#D8E2DB]">
              <tr>
                <th className="px-4 py-3">Order ID & Date</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Ordered Plants</th>
                <th className="px-4 py-3">Payment & Status</th>
                <th className="px-4 py-3 text-right">Grand Total</th>
                <th className="px-4 py-3">Order Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7F0EA]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-[#5A6B60]">
                    No customer orders yet. Orders placed from the website cart will appear here live.
                  </td>
                </tr>
              ) : (
                filtered.map((o) => {
                  const qtySum = o.items.reduce((s, i) => s + i.quantity, 0);
                  const payStatus = derivePaymentStatus(o.paymentMethod, o.status);
                  return (
                    <tr
                      key={o.id}
                      onClick={() => openOrder(o)}
                      className="hover:bg-[#F8FAF8] cursor-pointer"
                    >
                      <td className="px-4 py-3">
                        <p className="font-mono font-semibold text-[#143A28]">{o.orderNumber}</p>
                        <p className="text-xs text-[#76877C] tabular-nums">
                          {o.orderDate}
                          {o.orderType === 'Bulk / Corporate' && (
                            <span className="text-[#143A28] font-semibold"> · Bulk</span>
                          )}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#142019]">{o.companyName || o.customerName}</p>
                        <p className="text-xs text-[#5A6B60]">
                          {o.customerPhone} · {o.city}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[#45564C] max-w-[200px]">
                        <p className="truncate font-medium text-[#142019]">
                          {o.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')}
                        </p>
                        <p className="text-xs text-[#76877C] tabular-nums">
                          {qtySum} {qtySum === 1 ? 'unit' : 'units'} ({o.items.length} line{o.items.length === 1 ? '' : 's'})
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="text-xs font-medium text-[#142019]">{o.paymentMethod}</p>
                        <p className="text-[11px] font-semibold text-[#1B5C3B]">{payStatus}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#143A28]">
                        {o.totalAmount > 0 ? formatCurrency(o.totalAmount, currencySymbol) : 'Quote'}
                        {o.discountSavings > 0 && (
                          <span className="block text-[10px] font-sans font-normal text-[#1B5C3B]">
                            Disc. {formatCurrency(o.discountSavings, currencySymbol)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={cn('text-xs font-semibold', STATUS_STYLE[o.status])}>
                          {o.status}
                        </span>
                      </td>
                      <td
                        className="px-4 py-3 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openOrder(o)}
                            title="View Order"
                            aria-label={`View order ${o.orderNumber}`}
                            className="p-1.5 rounded-md hover:bg-[#E7F0EA] text-[#143A28] cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => printThermalReceipt80mm(makeReceipt(o))}
                            title="Print 80mm Receipt"
                            aria-label={`Print receipt for ${o.orderNumber}`}
                            className="p-1.5 rounded-md hover:bg-[#E7F0EA] text-[#143A28] cursor-pointer"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadThermalPdf(makeReceipt(o))}
                            title="Download Receipt PDF"
                            aria-label={`Download PDF for ${o.orderNumber}`}
                            className="p-1.5 rounded-md hover:bg-[#E7F0EA] text-[#143A28] cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setReprintData(makeReceipt(o))}
                            title="Reprint 3D Thermal Receipt"
                            aria-label={`Reprint 3D receipt for ${o.orderNumber}`}
                            className="p-1.5 rounded-md hover:bg-[#E7F0EA] text-[#143A28] cursor-pointer"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(o)}
                            title="Delete Order"
                            aria-label={`Delete order ${o.orderNumber}`}
                            className="p-1.5 rounded-md hover:bg-red-50 text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail & Actions Drawer */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end">
          <div className="w-full max-w-xl bg-white h-[100dvh] overflow-y-auto scroll-y-touch safe-top safe-bottom p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between gap-3 border-b border-[#D8E2DB] pb-4">
              <div>
                <p className="text-xs font-mono text-[#1B4D36]">
                  {selectedOrder.orderNumber} · {selectedOrder.orderType || 'Retail'}
                </p>
                <h3 className="font-display text-2xl text-[#142019]">
                  {selectedOrder.companyName || selectedOrder.customerName}
                </h3>
                <p className="text-xs text-[#5A6B60] mt-0.5 tabular-nums">
                  Placed on {selectedOrder.orderDate} · {selectedOrder.paymentMethod}
                </p>
                <p className="text-xs font-semibold text-[#143A28] mt-1">
                  Payment Status: {derivePaymentStatus(selectedOrder.paymentMethod, selectedOrder.status)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order details"
                className="p-2 rounded-lg hover:bg-[#F2F7F3] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Print, PDF & 3D Reprint Action Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => printThermalReceipt80mm(makeReceipt(selectedOrder))}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#143A28] text-white text-xs font-semibold hover:bg-[#1B4D36] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print 80mm
              </button>
              <button
                type="button"
                onClick={() => printA4Invoice(makeReceipt(selectedOrder))}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#143A28] bg-white text-[#143A28] text-xs font-semibold hover:bg-[#F2F7F3] cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                A4 Invoice
              </button>
              <button
                type="button"
                onClick={() => setReprintData(makeReceipt(selectedOrder))}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#E9F1EB] text-[#143A28] text-xs font-semibold hover:bg-[#DCE9DF] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reprint 3D
              </button>
              <button
                type="button"
                onClick={() => downloadThermalPdf(makeReceipt(selectedOrder))}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#D8E2DB] bg-white text-[#142019] text-xs font-medium hover:bg-[#F2F7F3] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Thermal PDF
              </button>
              <button
                type="button"
                onClick={() => downloadA4InvoicePdf(makeReceipt(selectedOrder))}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#D8E2DB] bg-white text-[#142019] text-xs font-medium hover:bg-[#F2F7F3] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                A4 PDF
              </button>
              <a
                href={buildWhatsAppUrl(
                  selectedOrder.customerPhone,
                  `Hello ${selectedOrder.customerName}, regarding your ${content.businessName} order ${selectedOrder.orderNumber} (status: ${draftStatus}).`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#D8E2DB] bg-white text-xs font-medium text-[#143A28] hover:bg-[#F2F7F3]"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp
              </a>
            </div>

            {/* Customer Details Section */}
            <div className="bg-[#F8FAF8] border border-[#D8E2DB] rounded-xl p-4 space-y-2 text-sm">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1B4D36] pb-1">
                <User className="w-3.5 h-3.5" />
                Customer Details
              </div>
              <p className="font-semibold text-[#142019]">
                {selectedOrder.customerName}
                {selectedOrder.companyName ? ` (${selectedOrder.companyName})` : ''}
              </p>
              {selectedOrder.gstNumber && (
                <p className="text-xs font-mono text-[#45564C]">GSTIN: {selectedOrder.gstNumber}</p>
              )}
              <div className="flex items-center gap-2 text-[#142019]">
                <Phone className="w-4 h-4 text-[#143A28] shrink-0" />
                <span>{selectedOrder.customerPhone}</span>
                {selectedOrder.customerEmail && (
                  <span className="text-[#5A6B60] truncate">· {selectedOrder.customerEmail}</span>
                )}
              </div>
              <div className="flex items-start gap-2 text-[#45564C]">
                <MapPin className="w-4 h-4 text-[#143A28] mt-0.5 shrink-0" />
                <span>
                  {selectedOrder.deliveryAddress}, {selectedOrder.city} — {selectedOrder.pincode}
                </span>
              </div>
            </div>

            {/* Ordered Items & Exact Bill Breakdown */}
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-[#142019]">Ordered Plants & Items</h4>
              <div className="border border-[#D8E2DB] rounded-xl divide-y divide-[#E7F0EA]">
                {selectedOrder.items.map((item, idx) => (
                  <div key={`${item.itemId}-${idx}`} className="p-3 flex items-center gap-3">
                    <div className="w-12 h-12 rounded-md overflow-hidden border border-[#D8E2DB] shrink-0">
                      <MediaImage src={item.imageUrl} alt={item.name} className="w-full h-full" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#142019] truncate">{item.name}</p>
                      <p className="text-xs text-[#5A6B60] tabular-nums">
                        {item.itemType} · Qty: {item.quantity} · {item.variantLabel || item.unit}
                      </p>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums">
                      {item.priceOnRequest ? (
                        <span className="font-sans font-medium text-amber-800">Quote</span>
                      ) : (
                        <>
                          <p className="font-semibold text-[#143A28]">
                            {formatCurrency(item.total, currencySymbol)}
                          </p>
                          <p className="text-[#76877C]">
                            {formatCurrency(item.unitPrice, currencySymbol)} ea
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 text-sm pt-2 px-1">
                {selectedOrder.discountSavings > 0 && (
                  <>
                    <div className="flex justify-between text-[#45564C]">
                      <span>MRP Total</span>
                      <span className="font-mono tabular-nums">
                        {formatCurrency(selectedOrder.subtotal + selectedOrder.discountSavings, currencySymbol)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#1B4D36]">
                      <span>Discount</span>
                      <span className="font-mono tabular-nums">
                        − {formatCurrency(selectedOrder.discountSavings, currencySymbol)}
                      </span>
                    </div>
                  </>
                )}
                <div className="flex justify-between text-[#45564C]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(selectedOrder.subtotal, currencySymbol)}
                  </span>
                </div>
                <div className="flex justify-between text-[#45564C]">
                  <span>Delivery Charges</span>
                  <span className="font-mono tabular-nums">
                    {selectedOrder.deliveryFee === 0
                      ? 'FREE'
                      : formatCurrency(selectedOrder.deliveryFee, currencySymbol)}
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-base text-[#142019] pt-2 border-t border-[#D8E2DB]">
                  <span>Grand Total</span>
                  <span className="font-mono tabular-nums text-[#143A28]">
                    {selectedOrder.totalAmount > 0
                      ? formatCurrency(selectedOrder.totalAmount, currencySymbol)
                      : 'Quote on call'}
                  </span>
                </div>
              </div>
            </div>

            {/* Status Update Form */}
            <form onSubmit={handleSave} className="space-y-4 pt-4 border-t border-[#D8E2DB]">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#142019]">Order Status</span>
                <select
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value as OrderStatus)}
                  className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#142019]">Internal Dispatch Notes</span>
                <textarea
                  rows={3}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Driver assigned, delivery slot, or confirmed quote amount..."
                  className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg"
                />
              </label>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36] disabled:opacity-60 cursor-pointer"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Update Order Status
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Live 3D Thermal Receipt Printer Reprint Modal */}
      {reprintData && (
        <ThermalReceipt3D
          data={reprintData}
          titleLabel="CRM Receipt Reprint"
          onClose={() => setReprintData(null)}
          closeLabel="Back to Orders"
          showWhatsApp
        />
      )}
    </div>
  );
}

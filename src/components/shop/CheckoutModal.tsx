import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Building2,
  CheckCircle2,
  CreditCard,
  Landmark,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import { PAYMENT_METHODS, PaymentMethod } from '../../types/crm';
import { useCart } from '../../context/CartContext';
import { placeCustomerOrder } from '../../lib/dataService';
import { buildWhatsAppUrl, cn, formatCurrency } from '../../lib/utils';
import { MediaImage } from '../MediaImage';
import { useToast } from '../Toast';

interface CheckoutModalProps {
  currencySymbol: string;
  whatsappNumber: string;
}

interface PlacedReceipt {
  orderNumber: string;
  orderType: 'Retail' | 'Bulk / Corporate';
  companyName: string;
  customerName: string;
  deliveryAddress: string;
  city: string;
  pincode: string;
  paymentMethod: PaymentMethod;
  totalAmount: number;
  deliveryFee: number;
  hasQuoteItems: boolean;
  itemCount: number;
  summaryText: string;
}

const CASHFREE_CHANNELS = [
  { id: 'upi', label: 'UPI / QR', icon: Smartphone, hint: 'GPay, PhonePe, Paytm, BHIM' },
  { id: 'card', label: 'Cards', icon: CreditCard, hint: 'Visa, Mastercard, RuPay' },
  { id: 'netbanking', label: 'NetBanking', icon: Landmark, hint: 'HDFC, ICICI, SBI & 50+ banks' },
  { id: 'wallet', label: 'Wallets', icon: Wallet, hint: 'Amazon Pay, Paytm, Freecharge' },
] as const;

export function CheckoutModal({ currencySymbol, whatsappNumber }: CheckoutModalProps) {
  const { notify } = useToast();
  const {
    items,
    itemCount,
    mrpTotal,
    subtotal,
    discountSavings,
    deliveryFee,
    totalAmount,
    hasQuoteItems,
    isCheckoutOpen,
    checkoutOrderType,
    setCheckoutOrderType,
    closeCheckout,
    clearCart,
  } = useCart();

  const [cashfreeChannel, setCashfreeChannel] = useState<'upi' | 'card' | 'netbanking' | 'wallet'>('upi');
  const [form, setForm] = useState({
    companyName: '',
    gstNumber: '',
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    deliveryAddress: '',
    city: 'Hyderabad',
    pincode: '',
    paymentMethod: 'Cashfree Online (UPI / Card / NetBanking)' as PaymentMethod,
  });
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<PlacedReceipt | null>(null);

  useEffect(() => {
    if (isCheckoutOpen && checkoutOrderType === 'Bulk / Corporate') {
      setForm((prev) =>
        prev.paymentMethod === 'Cash on Delivery'
          ? { ...prev, paymentMethod: 'Corporate Invoice / Quote' }
          : prev
      );
    }
  }, [isCheckoutOpen, checkoutOrderType]);

  const handleClose = () => {
    setReceipt(null);
    closeCheckout();
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      notify('Add at least one plant or product to your cart first.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await placeCustomerOrder({
        orderType: checkoutOrderType,
        companyName: checkoutOrderType === 'Bulk / Corporate' ? form.companyName : '',
        gstNumber: checkoutOrderType === 'Bulk / Corporate' ? form.gstNumber : '',
        customerName: form.customerName,
        customerPhone: form.customerPhone,
        customerEmail: form.customerEmail,
        deliveryAddress: form.deliveryAddress,
        city: form.city,
        pincode: form.pincode,
        paymentMethod: form.paymentMethod,
        items: items.map((it) => ({
          itemId: it.itemId,
          itemType: it.itemType,
          name: it.name,
          variantLabel: it.variantLabel || '',
          imageUrl: it.imageUrl || '',
          unit: it.unit,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          regularPrice: it.regularPrice,
          priceOnRequest: it.priceOnRequest,
        })),
      });

      const summaryLines = items
        .map(
          (i) =>
            `${i.quantity}x ${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ''} (${
              i.priceOnRequest ? 'Quote' : formatCurrency(i.unitPrice * i.quantity, currencySymbol)
            })`
        )
        .join(', ');

      setReceipt({
        orderNumber: res.orderNumber,
        orderType: checkoutOrderType,
        companyName: checkoutOrderType === 'Bulk / Corporate' ? form.companyName.trim() : '',
        customerName: form.customerName.trim(),
        deliveryAddress: form.deliveryAddress.trim(),
        city: form.city.trim(),
        pincode: form.pincode.trim(),
        paymentMethod: form.paymentMethod,
        totalAmount: res.totalAmount,
        deliveryFee: res.deliveryFee,
        hasQuoteItems: res.hasQuoteItems,
        itemCount,
        summaryText: summaryLines,
      });

      clearCart();
      setForm({
        companyName: '',
        gstNumber: '',
        customerName: '',
        customerPhone: '',
        customerEmail: '',
        deliveryAddress: '',
        city: 'Hyderabad',
        pincode: '',
        paymentMethod: 'Cashfree Online (UPI / Card / NetBanking)',
      });
      notify(`Order ${res.orderNumber} placed successfully.`, 'success');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message.includes('{')
            ? 'Could not place your order right now. Please check your details and try again.'
            : err.message
          : 'Failed to place order.';
      notify(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const isCashfree = form.paymentMethod === 'Cashfree Online (UPI / Card / NetBanking)';

  return (
    <AnimatePresence>
      {isCheckoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/50"
          />

          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            className="relative z-10 w-full max-w-4xl max-h-[92vh] bg-[#F8FAF8] rounded-2xl overflow-hidden flex flex-col shadow-2xl border border-[#D8E2DB]"
          >
            {/* Header */}
            <div className="px-6 h-16 bg-white border-b border-[#D8E2DB] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <Truck className="w-5 h-5 text-[#143A28]" />
                <h2 className="font-display text-xl text-[#142019]">
                  {receipt ? 'Order Confirmed' : 'Secure Checkout & Delivery'}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close checkout"
                className="p-2 rounded-lg hover:bg-[#F2F7F3] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 p-5 sm:p-6">
              {receipt ? (
                <div className="max-w-lg mx-auto bg-white border border-[#D8E2DB] rounded-xl p-6 sm:p-8 text-center space-y-5">
                  <div className="mx-auto w-14 h-14 rounded-full bg-[#E7F0EA] text-[#143A28] flex items-center justify-center">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-xs font-mono uppercase tracking-wider text-[#1B4D36]">
                      {receipt.orderType} · {receipt.orderNumber}
                    </p>
                    <h3 className="font-display text-2xl text-[#142019]">
                      Thank you, {receipt.companyName || receipt.customerName}!
                    </h3>
                    <p className="text-sm text-[#5A6B60]">
                      Your order has been saved with RS Landscaping Plants. Our delivery team will confirm dispatch shortly.
                    </p>
                  </div>

                  <div className="text-left bg-[#F8FAF8] border border-[#D8E2DB] rounded-lg p-4 space-y-2 text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="text-[#5A6B60]">Items</span>
                      <span className="font-mono font-medium tabular-nums">{receipt.itemCount}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#5A6B60]">Payment</span>
                      <span className="font-medium text-[#142019] text-right">{receipt.paymentMethod}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#5A6B60]">Delivery</span>
                      <span className="text-right text-[#142019] max-w-[65%]">
                        {receipt.deliveryAddress}, {receipt.city} — {receipt.pincode}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 pt-2 border-t border-[#D8E2DB] font-semibold">
                      <span>Order Total</span>
                      <span className="font-mono tabular-nums text-[#143A28]">
                        {receipt.totalAmount > 0
                          ? formatCurrency(receipt.totalAmount, currencySymbol)
                          : 'Quote on call'}
                      </span>
                    </div>
                    {receipt.paymentMethod === 'Cashfree Online (UPI / Card / NetBanking)' && (
                      <p className="text-xs text-[#143A28] bg-[#EDF5EF] rounded-md px-3 py-2 mt-1">
                        Payment link / Cashfree verification is pending gateway activation. No amount has been charged yet.
                      </p>
                    )}
                    {receipt.hasQuoteItems && (
                      <p className="text-xs text-amber-800 pt-1">
                        Includes price-on-request items. Final quote will be confirmed on call.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 justify-center pt-1">
                    <a
                      href={buildWhatsAppUrl(
                        whatsappNumber,
                        `Hello RS Landscaping Plants, I placed ${receipt.orderType} order ${receipt.orderNumber} (${receipt.summaryText}) for delivery to ${receipt.city} - ${receipt.pincode}. Payment: ${receipt.paymentMethod}.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36]"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Confirm on WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={handleClose}
                      className="px-5 py-2.5 rounded-lg border border-[#D8E2DB] bg-white text-sm font-medium text-[#142019] hover:bg-[#F2F7F3] cursor-pointer"
                    >
                      Continue Shopping
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Left: Order Type + Address + Payment */}
                  <div className="lg:col-span-7 space-y-5">
                    {/* Order Type Toggle */}
                    <div className="bg-white border border-[#D8E2DB] rounded-xl p-1.5 grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCheckoutOrderType('Retail')}
                        className={cn(
                          'py-2.5 px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2',
                          checkoutOrderType === 'Retail'
                            ? 'bg-[#143A28] text-white'
                            : 'text-[#45564C] hover:bg-[#F2F7F3]'
                        )}
                      >
                        <Truck className="w-4 h-4" />
                        Retail / Home Order
                      </button>
                      <button
                        type="button"
                        onClick={() => setCheckoutOrderType('Bulk / Corporate')}
                        className={cn(
                          'py-2.5 px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2',
                          checkoutOrderType === 'Bulk / Corporate'
                            ? 'bg-[#143A28] text-white'
                            : 'text-[#45564C] hover:bg-[#F2F7F3]'
                        )}
                      >
                        <Building2 className="w-4 h-4" />
                        Bulk / Corporate
                      </button>
                    </div>

                    {/* Address Card */}
                    <div className="bg-white border border-[#D8E2DB] rounded-xl p-5 space-y-4">
                      <div className="flex items-center gap-2 text-sm font-semibold text-[#142019]">
                        <MapPin className="w-4 h-4 text-[#143A28]" />
                        1. Delivery & Contact Details
                      </div>

                      {checkoutOrderType === 'Bulk / Corporate' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-[#F2F7F3] border border-[#D8E2DB] rounded-lg p-3.5">
                          <label className="block space-y-1">
                            <span className="text-xs font-medium text-[#142019]">Company / Organization *</span>
                            <input
                              required
                              value={form.companyName}
                              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                              placeholder="e.g. Crestwood Technologies"
                              className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-xs font-medium text-[#142019]">GST Number (optional)</span>
                            <input
                              value={form.gstNumber}
                              onChange={(e) => setForm({ ...form, gstNumber: e.target.value.toUpperCase() })}
                              placeholder="36AABCU9603R1ZM"
                              className="w-full px-3 py-2 text-sm font-mono border border-[#D8E2DB] rounded-lg bg-white"
                            />
                          </label>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <label className="block space-y-1">
                          <span className="text-xs font-medium text-[#45564C]">Full Name *</span>
                          <input
                            required
                            value={form.customerName}
                            onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                            placeholder="e.g. Suresh Reddy"
                            className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-xs font-medium text-[#45564C]">Mobile Number *</span>
                          <input
                            required
                            type="tel"
                            value={form.customerPhone}
                            onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                            placeholder="+91 98765 43210"
                            className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg"
                          />
                        </label>
                      </div>

                      <label className="block space-y-1">
                        <span className="text-xs font-medium text-[#45564C]">Email (optional)</span>
                        <input
                          type="email"
                          value={form.customerEmail}
                          onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                          placeholder="you@company.com"
                          className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-xs font-medium text-[#45564C]">House / Office, Street & Landmark *</span>
                        <textarea
                          required
                          rows={2}
                          value={form.deliveryAddress}
                          onChange={(e) => setForm({ ...form, deliveryAddress: e.target.value })}
                          placeholder="Plot 12, Road No. 4, Near Botanical Park..."
                          className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg"
                        />
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <label className="block space-y-1">
                          <span className="text-xs font-medium text-[#45564C]">City *</span>
                          <input
                            required
                            value={form.city}
                            onChange={(e) => setForm({ ...form, city: e.target.value })}
                            placeholder="Hyderabad"
                            className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-xs font-medium text-[#45564C]">Pincode *</span>
                          <input
                            required
                            value={form.pincode}
                            onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                            placeholder="500033"
                            className="w-full px-3 py-2 text-sm font-mono border border-[#D8E2DB] rounded-lg"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Payment Options incl. Cashfree Layout & COD */}
                    <div className="bg-white border border-[#D8E2DB] rounded-xl p-5 space-y-3">
                      <p className="text-sm font-semibold text-[#142019]">2. Payment Method</p>

                      <div className="space-y-2.5">
                        {PAYMENT_METHODS.map((method) => {
                          const active = form.paymentMethod === method;
                          const isCfOption = method === 'Cashfree Online (UPI / Card / NetBanking)';
                          return (
                            <div
                              key={method}
                              className={cn(
                                'rounded-xl border transition-colors overflow-hidden',
                                active ? 'border-[#143A28] bg-[#F6FAF7]' : 'border-[#D8E2DB]'
                              )}
                            >
                              <label className="flex items-center justify-between gap-3 p-3.5 cursor-pointer">
                                <div className="flex items-center gap-3">
                                  <input
                                    type="radio"
                                    name="paymentMethod"
                                    checked={active}
                                    onChange={() => setForm({ ...form, paymentMethod: method })}
                                    className="accent-[#143A28]"
                                  />
                                  <div>
                                    <span className="text-sm font-semibold text-[#142019] block">{method}</span>
                                    <span className="text-[11px] text-[#5A6B60]">
                                      {isCfOption && 'Secured by Cashfree Payments · Instant UPI, Cards, NetBanking'}
                                      {method === 'Cash on Delivery' && 'Pay cash directly to our delivery executive'}
                                      {method === 'UPI on Delivery' && 'Inspect your plants first, then scan & pay via UPI'}
                                      {method === 'Corporate Invoice / Quote' && 'GST tax invoice for bulk / corporate bank transfer'}
                                    </span>
                                  </div>
                                </div>
                                {isCfOption && (
                                  <span className="shrink-0 text-[10px] font-bold tracking-wide uppercase px-2 py-0.5 rounded bg-[#1D3557] text-white">
                                    Cashfree
                                  </span>
                                )}
                              </label>

                              {/* Cashfree Payment Gateway Layout Panel */}
                              {isCfOption && active && (
                                <div className="px-4 pb-4 pt-2 border-t border-[#D8E2DB] bg-white space-y-3">
                                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                    {CASHFREE_CHANNELS.map((ch) => {
                                      const Icon = ch.icon;
                                      const chActive = cashfreeChannel === ch.id;
                                      return (
                                        <button
                                          key={ch.id}
                                          type="button"
                                          onClick={() => setCashfreeChannel(ch.id)}
                                          className={cn(
                                            'p-2.5 rounded-lg border text-left transition-colors cursor-pointer',
                                            chActive
                                              ? 'border-[#1D3557] bg-[#F1F5FA]'
                                              : 'border-[#D8E2DB] hover:bg-[#F8FAF8]'
                                          )}
                                        >
                                          <Icon className={cn('w-4 h-4 mb-1', chActive ? 'text-[#1D3557]' : 'text-[#5A6B60]')} />
                                          <p className="text-xs font-semibold text-[#142019]">{ch.label}</p>
                                          <p className="text-[10px] text-[#5A6B60] leading-tight mt-0.5">{ch.hint}</p>
                                        </button>
                                      );
                                    })}
                                  </div>
                                  <p className="flex items-start gap-2 text-[11px] text-[#45564C] bg-[#F1F5FA] border border-[#CBD5E1] rounded-lg px-3 py-2">
                                    <Lock className="w-3.5 h-3.5 text-[#1D3557] shrink-0 mt-0.5" />
                                    <span>
                                      Cashfree checkout layout ready — your order is saved as <strong>Pending</strong> so our team can send your secure Cashfree payment link after confirming plant stock. No card details are entered here.
                                    </span>
                                  </p>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Right: Order Summary */}
                  <div className="lg:col-span-5 space-y-4">
                    <div className="bg-white border border-[#D8E2DB] rounded-xl p-5 space-y-4">
                      <h3 className="text-sm font-semibold text-[#142019] border-b border-[#E7F0EA] pb-2.5">
                        Order Summary ({itemCount} {itemCount === 1 ? 'item' : 'items'})
                      </h3>

                      {items.length === 0 ? (
                        <p className="text-xs text-[#5A6B60] py-4 text-center">
                          Your cart is empty. Close checkout to add plants or supplies.
                        </p>
                      ) : (
                        <div className="max-h-56 overflow-y-auto space-y-3 pr-1">
                          {items.map((it) => (
                            <div key={it.key} className="flex items-center gap-3 text-sm">
                              <div className="w-11 h-11 rounded-md overflow-hidden border border-[#D8E2DB] shrink-0">
                                <MediaImage src={it.imageUrl} alt={it.name} className="w-full h-full" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-[#142019] truncate">{it.name}</p>
                                <p className="text-[11px] text-[#5A6B60] truncate tabular-nums">
                                  Qty: {it.quantity}
                                  {it.variantLabel ? ` · ${it.variantLabel}` : ` · ${it.unit}`}
                                </p>
                              </div>
                              <span className="font-mono text-xs font-medium text-[#143A28] tabular-nums shrink-0">
                                {it.priceOnRequest
                                  ? 'Quote'
                                  : formatCurrency(it.unitPrice * it.quantity, currencySymbol)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="space-y-2 text-sm pt-3 border-t border-[#E7F0EA]">
                        <div className="flex justify-between text-[#45564C]">
                          <span>Total MRP</span>
                          <span className="font-mono tabular-nums">{formatCurrency(mrpTotal, currencySymbol)}</span>
                        </div>
                        {discountSavings > 0 && (
                          <div className="flex justify-between text-[#1B4D36]">
                            <span>Discount</span>
                            <span className="font-mono tabular-nums">− {formatCurrency(discountSavings, currencySymbol)}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-[#45564C]">
                          <span>Delivery</span>
                          <span className={deliveryFee === 0 ? 'text-[#1B4D36] font-medium' : 'font-mono tabular-nums'}>
                            {deliveryFee === 0 ? 'FREE' : formatCurrency(deliveryFee, currencySymbol)}
                          </span>
                        </div>
                        <div className="flex justify-between text-base font-semibold text-[#142019] pt-2.5 border-t border-[#D8E2DB]">
                          <span>Payable Amount</span>
                          <span className="font-mono tabular-nums text-[#143A28]">
                            {subtotal > 0 ? formatCurrency(totalAmount, currencySymbol) : 'Quote on call'}
                          </span>
                        </div>
                        {checkoutOrderType === 'Bulk / Corporate' && (
                          <p className="text-xs text-[#1B4D36]">
                            Bulk discount & GST tax invoice will be applied on your final confirmation.
                          </p>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={submitting || items.length === 0}
                        className={cn(
                          'w-full py-3 rounded-lg text-sm font-semibold disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer transition-colors',
                          isCashfree
                            ? 'bg-[#1D3557] text-white hover:bg-[#162842]'
                            : 'bg-[#143A28] text-white hover:bg-[#1B4D36]'
                        )}
                      >
                        {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                        {submitting
                          ? 'Placing Order...'
                          : isCashfree
                            ? 'Place Order & Request Cashfree Link'
                            : checkoutOrderType === 'Bulk / Corporate'
                              ? 'Submit Bulk / Corporate Order'
                              : 'Place Order'}
                      </button>

                      <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#5A6B60]">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#1B4D36]" />
                        Direct nursery dispatch · Cashfree & COD supported
                      </p>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

import jsPDF from 'jspdf';
import { CustomerOrder, OrderStatus, PaymentMethod, SiteContent } from '../types/crm';
import { formatCurrency } from './utils';

export interface ReceiptLineItem {
  name: string;
  variantLabel?: string;
  itemType: 'Plant' | 'Product';
  quantity: number;
  unitPrice: number;
  regularPrice: number;
  total: number;
  priceOnRequest: boolean;
}

export interface ReceiptOrderData {
  orderNumber: string;
  orderType: 'Retail' | 'Bulk / Corporate';
  companyName: string;
  gstNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  deliveryAddress: string;
  city: string;
  pincode: string;
  orderDate: string;
  orderTime: string;
  items: ReceiptLineItem[];
  subtotal: number;
  discountSavings: number;
  deliveryFee: number;
  totalAmount: number;
  hasQuoteItems: boolean;
  paymentMethod: PaymentMethod;
  paymentStatus: string;
  orderStatus: OrderStatus;
  businessName: string;
  businessPhone: string;
  businessEmail: string;
  businessAddress: string;
  businessGst: string;
  businessWebsite: string;
  currencySymbol: string;
  whatsappNumber: string;
}

export function derivePaymentStatus(
  paymentMethod: PaymentMethod,
  orderStatus: OrderStatus
): string {
  if (orderStatus === 'Cancelled') return 'Cancelled';
  if (paymentMethod === 'Cashfree Online (UPI / Card / NetBanking)') {
    return orderStatus === 'Delivered' ? 'Paid (Verified)' : 'Pending Activation';
  }
  if (paymentMethod === 'Corporate Invoice / Quote') {
    return orderStatus === 'Delivered' ? 'Invoice Paid' : 'Invoice Pending';
  }
  if (orderStatus === 'Delivered') return 'Paid';
  return paymentMethod === 'Cash on Delivery' ? 'Pay on Delivery' : 'UPI on Delivery';
}

export function formatOrderTimestamp(dateObj: Date): { orderDate: string; orderTime: string } {
  const orderDate = dateObj.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const orderTime = dateObj.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return { orderDate, orderTime };
}

export function buildReceiptDataFromOrder(
  order: CustomerOrder,
  content: SiteContent
): ReceiptOrderData {
  let dt: Date;
  if (order.createdAt && typeof order.createdAt.toDate === 'function') {
    dt = order.createdAt.toDate();
  } else if (order.orderDate) {
    const parsed = new Date(order.orderDate);
    dt = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  } else {
    dt = new Date();
  }
  const { orderDate, orderTime } = formatOrderTimestamp(dt);
  const website =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.host
      : 'rslandscaping.in';

  return {
    orderNumber: order.orderNumber,
    orderType: order.orderType || 'Retail',
    companyName: order.companyName || '',
    gstNumber: order.gstNumber || '',
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerEmail: order.customerEmail || '',
    deliveryAddress: order.deliveryAddress,
    city: order.city,
    pincode: order.pincode,
    orderDate: order.orderDate || orderDate,
    orderTime,
    items: order.items.map((it) => ({
      name: it.name,
      variantLabel: it.variantLabel || '',
      itemType: it.itemType,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      regularPrice: it.regularPrice,
      total: it.total,
      priceOnRequest: it.priceOnRequest,
    })),
    subtotal: order.subtotal,
    discountSavings: order.discountSavings,
    deliveryFee: order.deliveryFee,
    totalAmount: order.totalAmount,
    hasQuoteItems: order.hasQuoteItems,
    paymentMethod: order.paymentMethod,
    paymentStatus: derivePaymentStatus(order.paymentMethod, order.status),
    orderStatus: order.status,
    businessName: content.businessName || 'RS LANDSCAPING SERVICES',
    businessPhone: content.contactPhone || '',
    businessEmail: content.contactEmail || '',
    businessAddress: content.businessAddress || '',
    businessGst: content.gstNumber || '',
    businessWebsite: website,
    currencySymbol: content.currencySymbol || '₹',
    whatsappNumber: content.whatsappNumber || '',
  };
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function moneyPdfSafe(amount: number, symbol: string): string {
  // jsPDF built-in Helvetica lacks the ₹ glyph in WinAnsi encoding; use "Rs. " for crisp PDF rendering
  const safePrefix = symbol === '₹' ? 'Rs. ' : `${symbol} `;
  return `${safePrefix}${Math.round(amount).toLocaleString('en-IN')}`;
}

export function buildOrderSummaryText(data: ReceiptOrderData): string {
  return data.items
    .map(
      (it) =>
        `${it.quantity}x ${it.name}${it.variantLabel ? ` (${it.variantLabel})` : ''} (${
          it.priceOnRequest ? 'Quote' : formatCurrency(it.total, data.currencySymbol)
        })`
    )
    .join(', ');
}

function printHtmlViaHiddenIframe(html: string): void {
  const existing = document.getElementById('rs-print-iframe');
  if (existing) existing.remove();

  const iframe = document.createElement('iframe');
  iframe.id = 'rs-print-iframe';
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) return;

  doc.open();
  doc.write(html);
  doc.close();

  const win = iframe.contentWindow;
  window.setTimeout(() => {
    win.focus();
    win.print();
    window.setTimeout(() => iframe.remove(), 1200);
  }, 180);
}

/**
 * Physical 80mm thermal receipt roll print template (never prints the 3D animation).
 */
export function printThermalReceipt80mm(data: ReceiptOrderData): void {
  const cur = data.currencySymbol;
  const mrpTotal = data.subtotal + data.discountSavings;
  const rows = data.items
    .map((it) => {
      const label = escapeHtml(`${it.name}${it.variantLabel ? ` (${it.variantLabel})` : ''}`);
      const amt = it.priceOnRequest ? 'Quote' : escapeHtml(formatCurrency(it.total, cur));
      return `
        <tr>
          <td class="item-name">${label}<div class="item-sub">${escapeHtml(
            it.priceOnRequest ? 'Quote on call' : `${formatCurrency(it.unitPrice, cur)} each`
          )}</div></td>
          <td class="item-qty">x${it.quantity}</td>
          <td class="item-amt">${amt}</td>
        </tr>`;
    })
    .join('');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(data.orderNumber)} - Thermal Receipt</title>
  <style>
    @page { size: 80mm auto; margin: 3mm; }
    * { box-sizing: border-box; }
    body {
      width: 74mm;
      margin: 0 auto;
      padding: 4mm 2mm;
      font-family: "Courier New", Courier, monospace;
      font-size: 11px;
      line-height: 1.38;
      color: #111;
      background: #fff;
    }
    .center { text-align: center; }
    .brand { font-size: 15px; font-weight: 700; letter-spacing: 0.4px; margin: 0; }
    .tagline { font-size: 10px; margin: 2px 0 6px; }
    .title { font-size: 12px; font-weight: 700; border-top: 1px dashed #222; border-bottom: 1px dashed #222; padding: 4px 0; margin: 6px 0; }
    .hr { border-top: 1px dashed #333; margin: 7px 0; }
    .kv { display: flex; justify-content: space-between; gap: 6px; margin: 2px 0; }
    .kv .k { color: #333; }
    .kv .v { font-weight: 700; text-align: right; }
    .sec { font-weight: 700; margin: 6px 0 3px; font-size: 11px; }
    table { width: 100%; border-collapse: collapse; margin-top: 3px; }
    th { text-align: left; border-bottom: 1px dashed #222; padding: 3px 0; font-size: 10px; }
    th.r, td.item-amt { text-align: right; }
    th.c, td.item-qty { text-align: center; }
    td { padding: 4px 0; vertical-align: top; }
    .item-name { width: 58%; word-break: break-word; }
    .item-sub { font-size: 9px; color: #555; }
    .item-qty { width: 14%; }
    .item-amt { width: 28%; font-weight: 700; white-space: nowrap; }
    .grand { display: flex; justify-content: space-between; font-size: 14px; font-weight: 700; border-top: 2px solid #111; border-bottom: 2px solid #111; padding: 5px 0; margin: 6px 0; }
    .footer { font-size: 10px; margin-top: 10px; line-height: 1.45; }
  </style>
</head>
<body>
  <div class="center">
    <p class="brand">${escapeHtml(data.businessName.toUpperCase())}</p>
    <p class="tagline">Bringing Nature Closer to You.</p>
    <div class="title">ORDER RECEIPT</div>
  </div>

  <div class="kv"><span class="k">Order ID:</span><span class="v">${escapeHtml(data.orderNumber)}</span></div>
  <div class="kv"><span class="k">Date:</span><span class="v">${escapeHtml(data.orderDate)}</span></div>
  <div class="kv"><span class="k">Time:</span><span class="v">${escapeHtml(data.orderTime)}</span></div>
  <div class="kv"><span class="k">Type:</span><span class="v">${escapeHtml(data.orderType)}</span></div>

  <div class="hr"></div>
  <div class="sec">CUSTOMER DETAILS</div>
  ${data.companyName ? `<div><strong>Company:</strong> ${escapeHtml(data.companyName)}</div>` : ''}
  ${data.gstNumber ? `<div><strong>GSTIN:</strong> ${escapeHtml(data.gstNumber)}</div>` : ''}
  <div><strong>Customer:</strong> ${escapeHtml(data.customerName)}</div>
  <div><strong>Phone:</strong> ${escapeHtml(data.customerPhone)}</div>
  <div><strong>Address:</strong> ${escapeHtml(`${data.deliveryAddress}, ${data.city} - ${data.pincode}`)}</div>

  <div class="hr"></div>
  <div class="sec">ORDERED PLANTS &amp; ITEMS</div>
  <table>
    <thead>
      <tr>
        <th>Item</th>
        <th class="c">Qty</th>
        <th class="r">Amount</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>

  <div class="hr"></div>
  ${
    data.discountSavings > 0
      ? `<div class="kv"><span class="k">MRP Total:</span><span class="v">${escapeHtml(formatCurrency(mrpTotal, cur))}</span></div>
         <div class="kv"><span class="k">Discount:</span><span class="v">-${escapeHtml(formatCurrency(data.discountSavings, cur))}</span></div>`
      : ''
  }
  <div class="kv"><span class="k">Subtotal:</span><span class="v">${escapeHtml(formatCurrency(data.subtotal, cur))}</span></div>
  <div class="kv"><span class="k">Delivery Charges:</span><span class="v">${
    data.deliveryFee === 0 ? 'FREE' : escapeHtml(formatCurrency(data.deliveryFee, cur))
  }</span></div>

  <div class="grand">
    <span>GRAND TOTAL</span>
    <span>${
      data.totalAmount > 0 ? escapeHtml(formatCurrency(data.totalAmount, cur)) : 'Quote'
    }</span>
  </div>

  <div class="kv"><span class="k">Payment Method:</span><span class="v">${escapeHtml(data.paymentMethod)}</span></div>
  <div class="kv"><span class="k">Payment Status:</span><span class="v">${escapeHtml(data.paymentStatus)}</span></div>
  <div class="kv"><span class="k">Order Status:</span><span class="v">${escapeHtml(data.orderStatus)}</span></div>
  ${data.hasQuoteItems ? `<p style="font-size:9px;margin:6px 0;">* Includes price-on-request items to be confirmed on call.</p>` : ''}

  <div class="hr"></div>
  <div class="center footer">
    <strong>THANK YOU FOR SHOPPING!</strong><br />
    ${escapeHtml(data.businessName.toUpperCase())}<br />
    ${data.businessPhone ? `Contact: ${escapeHtml(data.businessPhone)}<br />` : ''}
    ${data.businessWebsite ? `Website: ${escapeHtml(data.businessWebsite)}<br />` : ''}
    ${data.businessGst ? `GSTIN: ${escapeHtml(data.businessGst)}` : ''}
  </div>
</body>
</html>`;

  printHtmlViaHiddenIframe(html);
}

/**
 * Full-page A4 Invoice Print Template.
 */
export function printA4Invoice(data: ReceiptOrderData): void {
  const cur = data.currencySymbol;
  const mrpTotal = data.subtotal + data.discountSavings;
  const rows = data.items
    .map(
      (it, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td>
          <strong>${escapeHtml(it.name)}</strong>
          ${it.variantLabel ? `<div style="font-size:11px;color:#5A6B60;">${escapeHtml(it.variantLabel)}</div>` : ''}
        </td>
        <td>${escapeHtml(it.itemType)}</td>
        <td style="text-align:center;">${it.quantity}</td>
        <td style="text-align:right;">${it.priceOnRequest ? 'Quote' : escapeHtml(formatCurrency(it.unitPrice, cur))}</td>
        <td style="text-align:right;font-weight:700;">${it.priceOnRequest ? 'Quote' : escapeHtml(formatCurrency(it.total, cur))}</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(data.orderNumber)} - A4 Invoice</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
      color: #142019;
      background: #fff;
      font-size: 13px;
      line-height: 1.5;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 3px solid #143A28;
      padding-bottom: 16px;
      margin-bottom: 20px;
    }
    .brand { font-size: 22px; font-weight: 800; color: #143A28; margin: 0; }
    .tag { font-size: 12px; color: #4A5F52; margin: 2px 0 6px; }
    .inv-title { font-size: 20px; font-weight: 700; color: #143A28; text-align: right; margin: 0; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
    .box { border: 1px solid #D4E0D6; background: #F8FAF8; padding: 12px 14px; border-radius: 6px; }
    .box h4 { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.6px; color: #1B5C3B; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    th { background: #143A28; color: #fff; text-align: left; padding: 9px 10px; font-size: 12px; }
    td { padding: 9px 10px; border-bottom: 1px solid #E3ECE5; vertical-align: top; }
    .totals { width: 300px; margin-left: auto; border: 1px solid #D4E0D6; border-radius: 6px; overflow: hidden; }
    .trow { display: flex; justify-content: space-between; padding: 8px 12px; border-bottom: 1px solid #E3ECE5; }
    .trow.grand { background: #143A28; color: #fff; font-weight: 800; font-size: 15px; border-bottom: none; }
    .foot { margin-top: 32px; padding-top: 12px; border-top: 1px solid #D4E0D6; text-align: center; font-size: 11px; color: #5A6B60; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <p class="brand">${escapeHtml(data.businessName.toUpperCase())}</p>
      <p class="tag">Bringing Nature Closer to You.</p>
      <div style="font-size:12px;color:#45564C;">
        ${escapeHtml(data.businessAddress)}<br />
        ${data.businessPhone ? `Phone: ${escapeHtml(data.businessPhone)}` : ''}
        ${data.businessEmail ? ` · Email: ${escapeHtml(data.businessEmail)}` : ''}<br />
        ${data.businessGst ? `GSTIN: ${escapeHtml(data.businessGst)}` : ''}
      </div>
    </div>
    <div>
      <p class="inv-title">TAX / ORDER INVOICE</p>
      <div style="text-align:right;font-size:12px;margin-top:6px;">
        <strong>Order ID:</strong> ${escapeHtml(data.orderNumber)}<br />
        <strong>Date:</strong> ${escapeHtml(data.orderDate)} · ${escapeHtml(data.orderTime)}<br />
        <strong>Order Type:</strong> ${escapeHtml(data.orderType)}
      </div>
    </div>
  </div>

  <div class="meta">
    <div class="box">
      <h4>Billed &amp; Delivered To</h4>
      ${data.companyName ? `<strong>${escapeHtml(data.companyName)}</strong><br />` : ''}
      <strong>${escapeHtml(data.customerName)}</strong><br />
      ${escapeHtml(data.deliveryAddress)}<br />
      ${escapeHtml(`${data.city} - ${data.pincode}`)}<br />
      Phone: ${escapeHtml(data.customerPhone)}
      ${data.customerEmail ? `<br />Email: ${escapeHtml(data.customerEmail)}` : ''}
      ${data.gstNumber ? `<br />GSTIN: ${escapeHtml(data.gstNumber)}` : ''}
    </div>
    <div class="box">
      <h4>Payment &amp; Fulfillment</h4>
      <div><strong>Payment Method:</strong> ${escapeHtml(data.paymentMethod)}</div>
      <div><strong>Payment Status:</strong> ${escapeHtml(data.paymentStatus)}</div>
      <div><strong>Order Status:</strong> ${escapeHtml(data.orderStatus)}</div>
      <div><strong>Website:</strong> ${escapeHtml(data.businessWebsite)}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:44px;text-align:center;">#</th>
        <th>Plant / Product Description</th>
        <th style="width:86px;">Type</th>
        <th style="width:60px;text-align:center;">Qty</th>
        <th style="width:105px;text-align:right;">Unit Price</th>
        <th style="width:115px;text-align:right;">Line Total</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>

  <div class="totals">
    ${
      data.discountSavings > 0
        ? `<div class="trow"><span>MRP Total</span><span>${escapeHtml(formatCurrency(mrpTotal, cur))}</span></div>
           <div class="trow" style="color:#1B5C3B;"><span>Discount</span><span>- ${escapeHtml(formatCurrency(data.discountSavings, cur))}</span></div>`
        : ''
    }
    <div class="trow"><span>Subtotal</span><span>${escapeHtml(formatCurrency(data.subtotal, cur))}</span></div>
    <div class="trow"><span>Delivery Charges</span><span>${data.deliveryFee === 0 ? 'FREE' : escapeHtml(formatCurrency(data.deliveryFee, cur))}</span></div>
    <div class="trow grand"><span>GRAND TOTAL</span><span>${data.totalAmount > 0 ? escapeHtml(formatCurrency(data.totalAmount, cur)) : 'Quote'}</span></div>
  </div>

  ${
    data.hasQuoteItems
      ? `<p style="font-size:11px;color:#92400E;margin-top:12px;">Note: Order includes price-on-request items. Final quote will be confirmed separately.</p>`
      : ''
  }

  <div class="foot">
    <strong>Thank you for shopping with ${escapeHtml(data.businessName)}!</strong><br />
    Bringing Nature Closer to You. · This is a computer-generated order invoice.
  </div>
</body>
</html>`;

  printHtmlViaHiddenIframe(html);
}

/**
 * Download crisp 80mm thermal receipt PDF via jsPDF.
 */
export function downloadThermalPdf(data: ReceiptOrderData): void {
  const estHeight = Math.max(150, 118 + data.items.length * 10 + (data.discountSavings > 0 ? 10 : 0));
  const doc = new jsPDF({ unit: 'mm', format: [80, estHeight] });
  const cur = data.currencySymbol;
  let y = 10;

  doc.setFont('courier', 'bold');
  doc.setFontSize(12);
  doc.text(data.businessName.toUpperCase(), 40, y, { align: 'center' });
  y += 4.5;
  doc.setFont('courier', 'normal');
  doc.setFontSize(7.5);
  doc.text('Bringing Nature Closer to You.', 40, y, { align: 'center' });
  y += 5;

  const dash = () => {
    doc.setLineDashPattern([1, 1], 0);
    doc.line(5, y, 75, y);
    doc.setLineDashPattern([], 0);
    y += 4;
  };

  dash();
  doc.setFont('courier', 'bold');
  doc.setFontSize(9.5);
  doc.text('ORDER RECEIPT', 40, y, { align: 'center' });
  y += 4.5;
  dash();

  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  const kv = (k: string, v: string, bold = false) => {
    doc.setFont('courier', 'normal');
    doc.text(k, 5, y);
    doc.setFont('courier', bold ? 'bold' : 'normal');
    doc.text(v, 75, y, { align: 'right' });
    y += 4;
  };

  kv('Order ID:', data.orderNumber, true);
  kv('Date:', data.orderDate);
  kv('Time:', data.orderTime);
  dash();

  doc.setFont('courier', 'bold');
  doc.text('CUSTOMER DETAILS', 5, y);
  y += 4;
  doc.setFont('courier', 'normal');
  if (data.companyName) {
    doc.text(`Company: ${data.companyName}`, 5, y);
    y += 3.8;
  }
  doc.text(`Name: ${data.customerName}`, 5, y);
  y += 3.8;
  doc.text(`Phone: ${data.customerPhone}`, 5, y);
  y += 3.8;
  const addrLines = doc.splitTextToSize(
    `Address: ${data.deliveryAddress}, ${data.city} - ${data.pincode}`,
    70
  );
  doc.text(addrLines, 5, y);
  y += addrLines.length * 3.8 + 1;
  dash();

  doc.setFont('courier', 'bold');
  doc.text('ORDERED PLANTS & ITEMS', 5, y);
  y += 4.5;

  data.items.forEach((it) => {
    doc.setFont('courier', 'bold');
    const nameLine = doc.splitTextToSize(
      `${it.name}${it.variantLabel ? ` (${it.variantLabel})` : ''}`,
      42
    );
    doc.text(nameLine, 5, y);
    doc.text(`x${it.quantity}`, 51, y, { align: 'center' });
    doc.text(it.priceOnRequest ? 'Quote' : moneyPdfSafe(it.total, cur), 75, y, { align: 'right' });
    y += Math.max(1, nameLine.length) * 3.8;
    doc.setFont('courier', 'normal');
    doc.setFontSize(7);
    doc.text(it.priceOnRequest ? 'Price on request' : `${moneyPdfSafe(it.unitPrice, cur)} each`, 5, y);
    doc.setFontSize(8);
    y += 4;
  });

  dash();
  if (data.discountSavings > 0) {
    kv('MRP Total:', moneyPdfSafe(data.subtotal + data.discountSavings, cur));
    kv('Discount:', `-${moneyPdfSafe(data.discountSavings, cur)}`);
  }
  kv('Subtotal:', moneyPdfSafe(data.subtotal, cur));
  kv('Delivery Charges:', data.deliveryFee === 0 ? 'FREE' : moneyPdfSafe(data.deliveryFee, cur));

  y += 1;
  doc.setLineWidth(0.5);
  doc.line(5, y - 2.5, 75, y - 2.5);
  doc.setFont('courier', 'bold');
  doc.setFontSize(10.5);
  doc.text('GRAND TOTAL', 5, y + 1.5);
  doc.text(data.totalAmount > 0 ? moneyPdfSafe(data.totalAmount, cur) : 'Quote', 75, y + 1.5, {
    align: 'right',
  });
  y += 5;
  doc.line(5, y - 1, 75, y - 1);
  y += 3;

  doc.setFont('courier', 'normal');
  doc.setFontSize(7.5);
  kv('Payment:', data.paymentMethod.slice(0, 26));
  kv('Status:', data.paymentStatus, true);
  dash();

  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.text('THANK YOU FOR SHOPPING!', 40, y, { align: 'center' });
  y += 4;
  doc.setFont('courier', 'normal');
  doc.setFontSize(7.2);
  doc.text(data.businessName.toUpperCase(), 40, y, { align: 'center' });
  y += 3.6;
  if (data.businessPhone) {
    doc.text(`Contact: ${data.businessPhone}`, 40, y, { align: 'center' });
    y += 3.6;
  }
  if (data.businessWebsite) {
    doc.text(`Website: ${data.businessWebsite}`, 40, y, { align: 'center' });
  }

  doc.save(`${data.orderNumber}-thermal-receipt.pdf`);
}

/**
 * Download full-page A4 Invoice PDF via jsPDF.
 */
export function downloadA4InvoicePdf(data: ReceiptOrderData): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const cur = data.currencySymbol;
  let y = 18;

  // Header band
  doc.setFillColor(20, 58, 40);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(data.businessName.toUpperCase(), 14, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('Bringing Nature Closer to You.', 14, 20.5);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('ORDER INVOICE', 196, 15, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`${data.orderNumber}  |  ${data.orderDate} ${data.orderTime}`, 196, 21, { align: 'right' });

  doc.setTextColor(20, 32, 25);
  y = 40;

  // Business + Customer blocks
  doc.setDrawColor(212, 224, 214);
  doc.setFillColor(248, 250, 248);
  doc.roundedRect(14, y, 88, 34, 2, 2, 'FD');
  doc.roundedRect(108, y, 88, 34, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(27, 92, 59);
  doc.text('BILLED & DELIVERED TO', 18, y + 6);
  doc.text('PAYMENT & BUSINESS INFO', 112, y + 6);

  doc.setTextColor(20, 32, 25);
  doc.setFontSize(9.5);
  let cy = y + 12;
  if (data.companyName) {
    doc.text(data.companyName, 18, cy);
    cy += 4.5;
  }
  doc.setFont('helvetica', 'bold');
  doc.text(data.customerName, 18, cy);
  cy += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Phone: ${data.customerPhone}`, 18, cy);
  cy += 4.2;
  const addr = doc.splitTextToSize(`${data.deliveryAddress}, ${data.city} - ${data.pincode}`, 80);
  doc.text(addr, 18, cy);

  let by = y + 12;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Payment: ${data.paymentMethod}`, 112, by);
  by += 4.5;
  doc.text(`Payment Status: ${data.paymentStatus}`, 112, by);
  by += 4.5;
  doc.text(`Order Status: ${data.orderStatus}`, 112, by);
  by += 4.5;
  if (data.businessPhone) {
    doc.text(`Contact: ${data.businessPhone}`, 112, by);
    by += 4.5;
  }
  if (data.businessGst) doc.text(`GSTIN: ${data.businessGst}`, 112, by);

  y = 84;

  // Table header
  doc.setFillColor(20, 58, 40);
  doc.rect(14, y, 182, 8.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('#', 18, y + 5.7);
  doc.text('Plant / Product', 28, y + 5.7);
  doc.text('Type', 112, y + 5.7);
  doc.text('Qty', 136, y + 5.7, { align: 'center' });
  doc.text('Unit Price', 164, y + 5.7, { align: 'right' });
  doc.text('Amount', 192, y + 5.7, { align: 'right' });
  y += 12;

  doc.setTextColor(20, 32, 25);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  data.items.forEach((it, idx) => {
    if (y > 255) {
      doc.addPage();
      y = 20;
    }
    const label = doc.splitTextToSize(
      `${it.name}${it.variantLabel ? ` (${it.variantLabel})` : ''}`,
      78
    );
    doc.text(String(idx + 1), 18, y);
    doc.text(label, 28, y);
    doc.text(it.itemType, 112, y);
    doc.text(String(it.quantity), 136, y, { align: 'center' });
    doc.text(it.priceOnRequest ? 'Quote' : moneyPdfSafe(it.unitPrice, cur), 164, y, {
      align: 'right',
    });
    doc.setFont('helvetica', 'bold');
    doc.text(it.priceOnRequest ? 'Quote' : moneyPdfSafe(it.total, cur), 192, y, {
      align: 'right',
    });
    doc.setFont('helvetica', 'normal');
    y += Math.max(1, label.length) * 4.8 + 2.5;
    doc.setDrawColor(232, 240, 234);
    doc.line(14, y - 1.5, 196, y - 1.5);
  });

  y += 6;
  if (y > 240) {
    doc.addPage();
    y = 20;
  }

  // Totals box
  const tx = 122;
  doc.setFontSize(9.5);
  const trow = (label: string, val: string) => {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(70, 86, 76);
    doc.text(label, tx, y);
    doc.setTextColor(20, 32, 25);
    doc.text(val, 192, y, { align: 'right' });
    y += 6;
  };
  if (data.discountSavings > 0) {
    trow('MRP Total', moneyPdfSafe(data.subtotal + data.discountSavings, cur));
    trow('Discount Applied', `- ${moneyPdfSafe(data.discountSavings, cur)}`);
  }
  trow('Subtotal', moneyPdfSafe(data.subtotal, cur));
  trow('Delivery Charges', data.deliveryFee === 0 ? 'FREE' : moneyPdfSafe(data.deliveryFee, cur));

  doc.setFillColor(20, 58, 40);
  doc.rect(tx - 4, y - 3.5, 78, 10, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('GRAND TOTAL', tx, y + 3);
  doc.text(data.totalAmount > 0 ? moneyPdfSafe(data.totalAmount, cur) : 'Quote', 192, y + 3, {
    align: 'right',
  });

  doc.setTextColor(90, 107, 96);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `Thank you for shopping with ${data.businessName}!  |  ${data.businessWebsite}`,
    105,
    284,
    { align: 'center' }
  );

  doc.save(`${data.orderNumber}-invoice-a4.pdf`);
}

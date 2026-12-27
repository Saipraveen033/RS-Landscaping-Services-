import { jsPDF } from 'jspdf';
import { ServiceBooking } from '../types/serviceBooking';
import { SiteContent } from '../types/crm';

export function downloadServiceBookingReceipt(booking: ServiceBooking, content: SiteContent): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const currency = content.currencySymbol === '₹' ? 'Rs. ' : `${content.currencySymbol || 'Rs. '} `;
  const fmt = (n: number) => `${currency}${Math.round(n).toLocaleString('en-IN')}`;

  // Header band
  doc.setFillColor(23, 77, 53);
  doc.rect(0, 0, 595, 108, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.text(content.businessName || 'RS Landscaping Services', 40, 48);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(content.businessAddress || 'Hyderabad', 40, 68);
  doc.text(`Phone: ${content.contactPhone || ''}   |   Email: ${content.contactEmail || ''}`, 40, 84);
  if (content.gstNumber) {
    doc.text(`GSTIN: ${content.gstNumber}`, 420, 48);
  }
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('SERVICE RECEIPT', 420, 72);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(booking.bookingNumber, 420, 88);

  // Customer & Booking Info
  let y = 140;
  doc.setTextColor(23, 77, 53);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('CUSTOMER DETAILS', 40, y);
  doc.text('SCHEDULE & STATUS', 320, y);
  y += 18;
  doc.setTextColor(40, 55, 48);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(booking.customerName, 40, y);
  doc.text(`Status: ${booking.status}`, 320, y);
  y += 15;
  doc.text(`Phone: ${booking.customerPhone}`, 40, y);
  doc.text(`Date: ${booking.scheduledDate}`, 320, y);
  y += 15;
  if (booking.customerEmail) {
    doc.text(`Email: ${booking.customerEmail}`, 40, y);
  }
  doc.text(`Slot: ${booking.scheduledTime}`, 320, y);
  y += 15;
  const addrLines = doc.splitTextToSize(`${booking.address} - ${booking.pincode}`, 250);
  doc.text(addrLines, 40, y);
  doc.text(`Payment: ${booking.paymentStatus}`, 320, y);
  y += Math.max(addrLines.length * 14, 24) + 22;

  // Service Breakdown Table
  doc.setFillColor(221, 242, 226);
  doc.rect(40, y, 515, 28, 'F');
  doc.setTextColor(23, 77, 53);
  doc.setFont('helvetica', 'bold');
  doc.text('DESCRIPTION', 52, y + 18);
  doc.text('PLAN', 330, y + 18);
  doc.text('AMOUNT', 485, y + 18);
  y += 46;

  doc.setTextColor(35, 48, 42);
  doc.setFont('helvetica', 'normal');
  doc.text(booking.serviceTitle, 52, y);
  doc.text(`${booking.durationType} / ${booking.frequency}`, 330, y);
  const servicePart = Math.max(0, (booking.finalAmount || booking.estimatedAmount) - (booking.siteVisitCharge || 0));
  doc.text(booking.requestQuotation && servicePart === 0 ? 'Quote' : fmt(servicePart), 480, y);
  y += 18;

  if (booking.selectedSubServices?.length) {
    const subLines = doc.splitTextToSize(`Includes: ${booking.selectedSubServices.join(', ')}`, 360);
    doc.setFontSize(9);
    doc.setTextColor(82, 102, 90);
    doc.text(subLines, 52, y);
    y += subLines.length * 13 + 6;
  }

  doc.setFontSize(10);
  doc.setTextColor(35, 48, 42);
  if (booking.bookingType === 'worker' || booking.workerCount > 1) {
    doc.text(`Workers Requested: ${booking.workerCount} (${booking.workerRole || 'Garden Crew'})`, 52, y);
    y += 16;
  }
  if (booking.assignedWorkerNames?.length) {
    doc.text(`Assigned Crew: ${booking.assignedWorkerNames.join(', ')}`, 52, y);
    y += 16;
  }

  doc.text(
    booking.isFreeSiteVisit
      ? `Site Inspection (${booking.distanceKm.toFixed(1)} km — within free radius)`
      : `Site Inspection Charge (${booking.distanceKm.toFixed(1)} km)`,
    52,
    y
  );
  doc.text(booking.isFreeSiteVisit ? 'FREE' : fmt(booking.siteVisitCharge || 0), 480, y);
  y += 28;

  doc.setDrawColor(200, 215, 205);
  doc.line(40, y, 555, y);
  y += 24;

  // Total
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(23, 77, 53);
  const grandTotal = booking.finalAmount || booking.estimatedAmount || 0;
  doc.text('Total Payable / Paid', 310, y);
  doc.text(booking.requestQuotation && grandTotal === 0 ? 'Custom Quote' : fmt(grandTotal), 460, y);

  y += 24;
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(95, 110, 102);
  doc.text(`Payment Method: ${booking.paymentMethod}`, 40, y);

  // Footer
  doc.setFontSize(9);
  doc.setTextColor(110, 125, 116);
  doc.text('Thank you for choosing RS Landscaping Services — Bringing Nature Closer to You.', 40, 790);

  doc.save(`${booking.bookingNumber}-receipt.pdf`);
}

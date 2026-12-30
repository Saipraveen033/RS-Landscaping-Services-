import { jsPDF } from 'jspdf';
import { buildGoogleMapsDirectionsUrl, WorkforceTask } from '../types/workforce';

interface TaskPdfOptions {
  includePrice?: boolean;
  currencySymbol?: string;
}

function renderTaskPage(doc: jsPDF, task: WorkforceTask, opts: TaskPdfOptions = {}) {
  const margin = 16;
  const pageW = doc.internal.pageSize.getWidth();
  const maxW = pageW - margin * 2;
  let y = 16;

  // Forest green header band
  doc.setFillColor(22, 75, 53);
  doc.roundedRect(margin, y, maxW, 24, 3, 3, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('RS Landscaping Services — Field Task Sheet', margin + 6, y + 10);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Task ID: ${task.taskCode}   |   Status: ${task.status}`, margin + 6, y + 18);
  y += 32;

  // Service & Schedule Highlight Card
  doc.setFillColor(244, 248, 244);
  doc.setDrawColor(216, 226, 219);
  doc.roundedRect(margin, y, maxW, 26, 2.5, 2.5, 'FD');
  doc.setTextColor(22, 75, 53);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(task.serviceCategory || 'Landscaping Task', margin + 5, y + 9);
  doc.setTextColor(69, 86, 76);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Date: ${task.scheduledDate || 'TBD'}   |   Time: ${task.scheduledTime || 'Flexible'}   |   Est. Hours: ${task.expectedHours || 2} hrs`,
    margin + 5,
    y + 17
  );
  if (opts.includePrice && task.servicePrice > 0) {
    const sym = opts.currencySymbol || 'Rs. ';
    const safeSym = sym === '₹' ? 'Rs. ' : sym;
    doc.setFont('helvetica', 'bold');
    doc.text(`Service Price: ${safeSym}${task.servicePrice.toLocaleString('en-IN')}`, margin + 5, y + 23);
  }
  y += 34;

  const drawField = (label: string, value: string, highlight = false) => {
    const safeVal = (value || '—').trim() || '—';
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(22, 75, 53);
    doc.text(label, margin, y);
    y += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(highlight ? 153 : 32, highlight ? 27 : 40, highlight ? 27 : 32);
    const lines = doc.splitTextToSize(safeVal, maxW);
    doc.text(lines, margin, y);
    y += lines.length * 5.2 + 5;

    if (y > doc.internal.pageSize.getHeight() - 28) {
      doc.addPage();
      y = 18;
    }
  };

  drawField('CUSTOMER NAME', task.customerName);
  drawField('CUSTOMER PHONE', task.customerPhone);
  drawField('SERVICE ADDRESS', task.address);
  drawField(
    'GOOGLE MAPS DIRECTIONS',
    buildGoogleMapsDirectionsUrl(task.address, task.mapLat, task.mapLng)
  );
  drawField(
    'ASSIGNED WORKER(S)',
    task.assignedWorkerNames?.length ? task.assignedWorkerNames.join(', ') : 'Assigned Crew'
  );
  if (task.description) {
    drawField('WORK DESCRIPTION', task.description);
  }
  if (task.requirements) {
    drawField('CUSTOMER REQUIREMENTS', task.requirements);
  }
  if (task.workSummary) {
    drawField('WORK SUMMARY / NOTES', task.workSummary);
  }
  if (task.adminRejectionNote) {
    drawField('ADMIN CORRECTION REQUESTED', task.adminRejectionNote, true);
  }

  // Footer line
  const footY = doc.internal.pageSize.getHeight() - 12;
  doc.setDrawColor(220, 230, 222);
  doc.line(margin, footY - 4, pageW - margin, footY - 4);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(110, 125, 115);
  doc.text(
    `Generated ${new Date().toLocaleString('en-IN')} · RS Landscaping Worker Field Sheet`,
    margin,
    footY
  );
}

export function downloadTaskSheetPdf(task: WorkforceTask, opts: TaskPdfOptions = {}): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  renderTaskPage(doc, task, opts);
  const safeCode = (task.taskCode || 'task').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`RS-Task-${safeCode}.pdf`);
}

export function downloadWorkerTasksListPdf(
  tasks: WorkforceTask[],
  label = 'Crew',
  opts: TaskPdfOptions = {}
): void {
  if (!tasks.length) return;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  tasks.forEach((task, idx) => {
    if (idx > 0) doc.addPage();
    renderTaskPage(doc, task, opts);
  });
  const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32) || 'Tasks';
  const dateStr = new Date().toISOString().slice(0, 10);
  doc.save(`RS-Tasks-${safeLabel}-${dateStr}.pdf`);
}

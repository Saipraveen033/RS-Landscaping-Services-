import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ReceiptOrderData } from '../../../lib/receiptDocument';
import { formatCurrency } from '../../../lib/utils';

export interface BuiltPrinter {
  group: THREE.Group;
  slotWorldY: number;
  slotWorldZ: number;
  printHeadGlowMat: THREE.MeshBasicMaterial;
  printHeadBar: THREE.Mesh;
  statusLedMat: THREE.MeshStandardMaterial;
  feedBtn: THREE.Mesh;
}

export interface ProgressiveReceiptCanvas {
  fullCanvas: HTMLCanvasElement;
  liveCanvas: HTMLCanvasElement;
  liveCtx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  widthPx: number;
  heightPx: number;
  aspectHeightToWidth: number;
  /** Y fractions (0..1) corresponding to logical print sections for smooth stage narration */
  milestones: { label: string; fraction: number }[];
  renderProgress: (fraction: number, glowIntensity: number) => void;
}

function createPrinterBadgeTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#143A28';
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.fillStyle = '#D9A929';
  ctx.fillRect(0, 0, c.width, 5);
  ctx.fillRect(0, c.height - 5, c.width, 5);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 44px Georgia, serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('RS', 32, 64);

  ctx.fillStyle = '#B8E0C4';
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('THERMAL DISPATCH PRINTER', 112, 52);

  ctx.fillStyle = '#F2CF66';
  ctx.font = '500 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('Bringing Nature Closer to You.', 112, 84);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Compact premium white & natural forest-green 3D thermal receipt printer.
 * Bottom-center grounded at y = 0; front paper outlet faces +Z.
 */
export function buildThermalPrinter(anisotropy: number): {
  printer: BuiltPrinter;
  badgeTexture: THREE.CanvasTexture;
} {
  const group = new THREE.Group();

  const whiteShell = new THREE.MeshPhysicalMaterial({
    color: 0xf9faf6,
    roughness: 0.28,
    metalness: 0.04,
    clearcoat: 0.55,
    clearcoatRoughness: 0.16,
  });
  const creamTrim = new THREE.MeshStandardMaterial({
    color: 0xe6e9df,
    roughness: 0.45,
    metalness: 0.04,
  });
  const greenBody = new THREE.MeshPhysicalMaterial({
    color: 0x143a28,
    roughness: 0.34,
    metalness: 0.08,
    clearcoat: 0.45,
    clearcoatRoughness: 0.22,
  });
  const sageAccent = new THREE.MeshStandardMaterial({
    color: 0x2d6b4a,
    roughness: 0.42,
    metalness: 0.06,
  });
  const darkSlot = new THREE.MeshStandardMaterial({
    color: 0x1a1e1c,
    roughness: 0.72,
    metalness: 0.28,
  });
  const steelBar = new THREE.MeshStandardMaterial({
    color: 0xd8dedb,
    roughness: 0.22,
    metalness: 0.9,
  });
  const footMat = new THREE.MeshStandardMaterial({
    color: 0x222624,
    roughness: 0.92,
  });

  // 4 rubberized feet grounded at y = 0
  const footGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.08, 16);
  const footCoords: [number, number][] = [
    [-1.18, -0.78],
    [1.18, -0.78],
    [-1.18, 0.72],
    [1.18, 0.72],
  ];
  footCoords.forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(footGeo, footMat);
    foot.position.set(fx, 0.04, fz);
    foot.castShadow = true;
    group.add(foot);
  });

  // Lower forest-green plinth chassis
  const base = new THREE.Mesh(new RoundedBoxGeometry(2.96, 0.56, 2.05, 5, 0.1), greenBody);
  base.position.set(0, 0.36, 0);
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Subtle gold trim strip wrapping base waist
  const waistStrip = new THREE.Mesh(new THREE.BoxGeometry(2.98, 0.035, 2.07), new THREE.MeshStandardMaterial({
    color: 0xd9a929,
    roughness: 0.3,
    metalness: 0.75,
  }));
  waistStrip.position.set(0, 0.635, 0);
  group.add(waistStrip);

  // Upper matte white thermal housing
  const upperRear = new THREE.Mesh(new RoundedBoxGeometry(2.88, 1.18, 1.38, 6, 0.16), whiteShell);
  upperRear.position.set(0, 1.2, -0.28);
  upperRear.castShadow = true;
  upperRear.receiveShadow = true;
  group.add(upperRear);

  // Rounded front paper-roll cowl curving forward
  const cowlGeo = new THREE.CylinderGeometry(0.72, 0.72, 2.88, 28, 1, false, 0, Math.PI);
  cowlGeo.rotateZ(Math.PI / 2);
  const cowl = new THREE.Mesh(cowlGeo, whiteShell);
  cowl.position.set(0, 1.12, 0.32);
  cowl.scale.set(1, 0.92, 0.84);
  cowl.castShadow = true;
  cowl.receiveShadow = true;
  group.add(cowl);

  // Front lower apron framing the receipt exit lip
  const frontLip = new THREE.Mesh(new RoundedBoxGeometry(2.88, 0.34, 0.42, 4, 0.06), creamTrim);
  frontLip.position.set(0, 0.78, 0.84);
  frontLip.castShadow = true;
  frontLip.receiveShadow = true;
  group.add(frontLip);

  // Deep front paper outlet cavity (receipt emerges right from here)
  const slotWidth = 2.04;
  const slotY = 0.98;
  const slotZ = 0.95;
  const slotCavity = new THREE.Mesh(new THREE.BoxGeometry(slotWidth + 0.16, 0.11, 0.24), darkSlot);
  slotCavity.position.set(0, slotY, slotZ - 0.04);
  group.add(slotCavity);

  // Serrated metallic tear bar along top lip of outlet
  const tearBar = new THREE.Mesh(new THREE.BoxGeometry(slotWidth + 0.06, 0.022, 0.05), steelBar);
  tearBar.position.set(0, slotY + 0.052, slotZ + 0.07);
  group.add(tearBar);

  // Animated thermal print-head glow strip inside the mouth
  const printHeadGlowMat = new THREE.MeshBasicMaterial({
    color: 0x7ef29d,
    transparent: true,
    opacity: 0.0,
  });
  const printHeadBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.036, 0.03),
    printHeadGlowMat
  );
  printHeadBar.position.set(0, slotY - 0.015, slotZ + 0.092);
  group.add(printHeadBar);

  // Top green paper-cover release strip + crease
  const lidSeam = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.018, 0.03), darkSlot);
  lidSeam.position.set(0, 1.79, 0.1);
  group.add(lidSeam);

  const releaseTab = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.06, 0.16, 2, 0.02), sageAccent);
  releaseTab.position.set(0, 1.81, -0.02);
  group.add(releaseTab);

  // Top-right Feed button & illuminated status LED
  const feedBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.07, 20), greenBody);
  feedBtn.position.set(1.06, 1.8, -0.18);
  feedBtn.castShadow = true;
  group.add(feedBtn);

  const statusLedMat = new THREE.MeshStandardMaterial({
    color: 0x2ec768,
    emissive: 0x38e57d,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  const led = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 16), statusLedMat);
  led.position.set(0.76, 1.8, -0.18);
  group.add(led);

  // Crisp RS Landscaping printer nameplate decal on lower front green fascia
  const badgeTexture = createPrinterBadgeTexture(anisotropy);
  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(1.78, 0.44),
    new THREE.MeshStandardMaterial({
      map: badgeTexture,
      roughness: 0.32,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  badge.position.set(0, 0.35, 1.032);
  group.add(badge);

  // Side recessed air vents for product-render realism
  for (const side of [-1, 1]) {
    for (let v = 0; v < 4; v++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.045, 0.62), darkSlot);
      vent.position.set(side * 1.445, 0.92 + v * 0.12, -0.25);
      group.add(vent);
    }
  }

  return {
    printer: {
      group,
      slotWorldY: slotY,
      slotWorldZ: slotZ + 0.08,
      printHeadGlowMat,
      printHeadBar,
      statusLedMat,
      feedBtn,
    },
    badgeTexture,
  };
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = String(text || '').split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.length > 0 ? lines : [''];
}

/**
 * Generates a high-DPI offscreen thermal receipt canvas strictly from real order data,
 * plus a live progressively-revealed CanvasTexture driven by GSAP progress (0..1).
 */
export function buildProgressiveReceiptCanvas(
  data: ReceiptOrderData,
  anisotropy: number
): ProgressiveReceiptCanvas {
  const widthPx = 768;
  const padX = 48;
  const contentW = widthPx - padX * 2;
  const cur = data.currencySymbol || '₹';

  // First pass: measure exact total height so long multi-plant orders fit comfortably
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d')!;
  mctx.font = '600 23px "IBM Plex Mono", "Courier New", monospace';

  const addrText = `${data.deliveryAddress}, ${data.city} - ${data.pincode}`;
  const addrLines = wrapCanvasText(mctx, addrText, contentW - 140);

  let estH = 380; // Header + Order Meta
  estH += (data.companyName ? 34 : 0) + (data.gstNumber ? 34 : 0) + 125 + addrLines.length * 30;
  estH += 72; // ORDERED PLANTS heading
  data.items.forEach((it) => {
    const labelLines = wrapCanvasText(
      mctx,
      `${it.name}${it.variantLabel ? ` (${it.variantLabel})` : ''}`,
      contentW - 210
    );
    estH += labelLines.length * 30 + 34;
  });
  estH += 130 + (data.discountSavings > 0 ? 74 : 0); // Totals
  estH += 140; // Grand total + payment
  estH += 210; // Barcode + thank-you footer + bottom serrated edge

  const heightPx = Math.max(1080, estH);

  const fullCanvas = document.createElement('canvas');
  fullCanvas.width = widthPx;
  fullCanvas.height = heightPx;
  const ctx = fullCanvas.getContext('2d')!;

  // Realistic slightly-warm white thermal paper base with subtle micro-grain
  ctx.fillStyle = '#FCFBF7';
  ctx.fillRect(0, 0, widthPx, heightPx);
  ctx.fillStyle = 'rgba(130, 128, 114, 0.035)';
  for (let i = 0; i < 650; i++) {
    ctx.fillRect(Math.random() * widthPx, Math.random() * heightPx, 2, 2);
  }

  // Subtle side edge shadow vignettes on thermal roll
  const edgeGradL = ctx.createLinearGradient(0, 0, 26, 0);
  edgeGradL.addColorStop(0, 'rgba(20, 32, 24, 0.08)');
  edgeGradL.addColorStop(1, 'rgba(20, 32, 24, 0)');
  ctx.fillStyle = edgeGradL;
  ctx.fillRect(0, 0, 26, heightPx);

  const edgeGradR = ctx.createLinearGradient(widthPx, 0, widthPx - 26, 0);
  edgeGradR.addColorStop(0, 'rgba(20, 32, 24, 0.08)');
  edgeGradR.addColorStop(1, 'rgba(20, 32, 24, 0)');
  ctx.fillStyle = edgeGradR;
  ctx.fillRect(widthPx - 26, 0, 26, heightPx);

  const ink = '#19221C';
  const muted = '#516157';
  const brandGreen = '#143A28';
  const milestones: { label: string; fraction: number }[] = [];
  const mark = (label: string, py: number) => {
    milestones.push({ label, fraction: Math.max(0.02, Math.min(0.98, py / heightPx)) });
  };

  let y = 52;

  const drawDashed = () => {
    ctx.save();
    ctx.strokeStyle = '#6A786F';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(widthPx - padX, y);
    ctx.stroke();
    ctx.restore();
    y += 28;
  };

  const drawKv = (k: string, v: string, bold = false, color = ink) => {
    ctx.textAlign = 'left';
    ctx.font = '500 22px "IBM Plex Mono", "Courier New", monospace';
    ctx.fillStyle = muted;
    ctx.fillText(k, padX, y);
    ctx.textAlign = 'right';
    ctx.font = `${bold ? '700' : '600'} 22px "IBM Plex Mono", "Courier New", monospace`;
    ctx.fillStyle = color;
    ctx.fillText(v, widthPx - padX, y);
    y += 34;
  };

  // Header emblem stripe
  ctx.fillStyle = brandGreen;
  ctx.fillRect(padX, y - 16, contentW, 10);
  y += 26;

  // Business Name & Tagline
  mark('Printing header...', y);
  ctx.textAlign = 'center';
  ctx.fillStyle = brandGreen;
  ctx.font = '700 34px Georgia, serif';
  ctx.fillText(data.businessName.toUpperCase(), widthPx / 2, y);
  y += 34;

  ctx.fillStyle = muted;
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('Bringing Nature Closer to You.', widthPx / 2, y);
  y += 34;

  // ORDER RECEIPT title band
  drawDashed();
  ctx.textAlign = 'center';
  ctx.fillStyle = ink;
  ctx.font = '700 28px "IBM Plex Mono", "Courier New", monospace';
  ctx.fillText('ORDER RECEIPT', widthPx / 2, y);
  y += 26;
  drawDashed();

  // Order ID, Date, Time
  mark('Printing Order ID & Date...', y);
  drawKv('Order ID:', data.orderNumber, true, brandGreen);
  drawKv('Date:', data.orderDate);
  drawKv('Time:', data.orderTime);
  drawKv('Order Type:', data.orderType);
  y += 4;
  drawDashed();

  // Customer Details
  mark('Printing customer details...', y);
  ctx.textAlign = 'left';
  ctx.fillStyle = brandGreen;
  ctx.font = '700 23px "IBM Plex Mono", "Courier New", monospace';
  ctx.fillText('CUSTOMER DETAILS', padX, y);
  y += 34;

  if (data.companyName) {
    drawKv('Company:', data.companyName.slice(0, 26), true);
  }
  if (data.gstNumber) {
    drawKv('GSTIN:', data.gstNumber);
  }
  drawKv('Customer:', data.customerName.slice(0, 28), true);
  drawKv('Phone:', data.customerPhone);

  ctx.textAlign = 'left';
  ctx.font = '500 21px "IBM Plex Mono", "Courier New", monospace';
  ctx.fillStyle = muted;
  ctx.fillText('Address:', padX, y);
  ctx.fillStyle = ink;
  ctx.font = '600 21px "IBM Plex Mono", "Courier New", monospace';
  addrLines.forEach((line, i) => {
    ctx.textAlign = 'right';
    ctx.fillText(line, widthPx - padX, y + i * 28);
  });
  y += addrLines.length * 28 + 18;
  drawDashed();

  // Ordered Plants Section
  ctx.textAlign = 'left';
  ctx.fillStyle = brandGreen;
  ctx.font = '700 23px "IBM Plex Mono", "Courier New", monospace';
  ctx.fillText('ORDERED PLANTS & ITEMS', padX, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = muted;
  ctx.font = '600 19px "IBM Plex Mono", "Courier New", monospace';
  ctx.fillText('QTY      PRICE', widthPx - padX, y);
  y += 34;

  data.items.forEach((it) => {
    const labelStr = `${it.name}${it.variantLabel ? ` (${it.variantLabel})` : ''}`;
    mark(`Printing ${it.name} (x${it.quantity})...`, y);
    const wrapped = wrapCanvasText(ctx, labelStr, contentW - 210);
    ctx.textAlign = 'left';
    ctx.fillStyle = ink;
    ctx.font = '700 22px "IBM Plex Mono", "Courier New", monospace';
    wrapped.forEach((ln, li) => {
      ctx.fillText(ln, padX, y + li * 28);
    });

    ctx.textAlign = 'right';
    ctx.fillStyle = brandGreen;
    ctx.fillText(`x${it.quantity}`, widthPx - padX - 130, y);

    ctx.fillStyle = ink;
    const priceText = it.priceOnRequest
      ? 'Quote'
      : formatCurrency(it.total, cur);
    ctx.fillText(priceText, widthPx - padX, y);

    y += wrapped.length * 28;
    ctx.textAlign = 'left';
    ctx.fillStyle = muted;
    ctx.font = '500 18px "IBM Plex Mono", "Courier New", monospace';
    ctx.fillText(
      it.priceOnRequest ? 'Price on request' : `${formatCurrency(it.unitPrice, cur)} each`,
      padX,
      y
    );
    y += 32;
  });

  y += 4;
  drawDashed();

  // Totals
  mark('Printing totals...', y);
  if (data.discountSavings > 0) {
    drawKv('MRP Total:', formatCurrency(data.subtotal + data.discountSavings, cur));
    drawKv('Discount:', `- ${formatCurrency(data.discountSavings, cur)}`, false, '#1B6B42');
  }
  drawKv('Subtotal:', formatCurrency(data.subtotal, cur));
  drawKv(
    'Delivery Charges:',
    data.deliveryFee === 0 ? 'FREE' : formatCurrency(data.deliveryFee, cur)
  );
  y += 6;

  // Bold GRAND TOTAL band
  ctx.fillStyle = brandGreen;
  ctx.fillRect(padX - 10, y - 34, contentW + 20, 56);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 26px "IBM Plex Mono", "Courier New", monospace';
  ctx.fillText('GRAND TOTAL', padX + 4, y + 4);
  ctx.textAlign = 'right';
  ctx.font = '700 30px "IBM Plex Mono", "Courier New", monospace';
  ctx.fillText(
    data.totalAmount > 0 ? formatCurrency(data.totalAmount, cur) : 'Quote',
    widthPx - padX - 4,
    y + 4
  );
  y += 54;

  // Payment details
  mark('Printing payment status...', y);
  drawKv('Payment:', data.paymentMethod.slice(0, 26));
  drawKv('Payment Status:', data.paymentStatus, true, brandGreen);
  drawKv('Order Status:', data.orderStatus, true);
  y += 4;
  drawDashed();

  // Decorative crisp thermal barcode
  const codeStartX = padX + 86;
  const codeW = contentW - 172;
  ctx.fillStyle = ink;
  for (let bx = 0; bx < codeW; bx += 7) {
    const seed = Math.sin((bx + data.orderNumber.charCodeAt(bx % data.orderNumber.length)) * 0.77);
    const barW = seed > 0.25 ? 4 : seed > -0.35 ? 2 : 0;
    if (barW > 0) ctx.fillRect(codeStartX + bx, y, barW, 48);
  }
  y += 72;

  // Footer
  mark('Finalizing receipt...', y);
  ctx.textAlign = 'center';
  ctx.fillStyle = brandGreen;
  ctx.font = '700 24px "IBM Plex Mono", "Courier New", monospace';
  ctx.fillText('THANK YOU FOR SHOPPING!', widthPx / 2, y);
  y += 32;

  ctx.fillStyle = ink;
  ctx.font = '700 20px Georgia, serif';
  ctx.fillText(data.businessName.toUpperCase(), widthPx / 2, y);
  y += 28;

  ctx.fillStyle = muted;
  ctx.font = '500 18px "IBM Plex Mono", "Courier New", monospace';
  if (data.businessPhone) {
    ctx.fillText(`Contact: ${data.businessPhone}`, widthPx / 2, y);
    y += 25;
  }
  if (data.businessWebsite) {
    ctx.fillText(`Website: ${data.businessWebsite}`, widthPx / 2, y);
  }

  // Live progressively-printed canvas starting completely blank thermal paper
  const liveCanvas = document.createElement('canvas');
  liveCanvas.width = widthPx;
  liveCanvas.height = heightPx;
  const liveCtx = liveCanvas.getContext('2d')!;
  liveCtx.fillStyle = '#FCFBF7';
  liveCtx.fillRect(0, 0, widthPx, heightPx);

  const texture = new THREE.CanvasTexture(liveCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;

  let lastDrawnY = -1;

  const renderProgress = (fraction: number, glowIntensity: number) => {
    const clamped = Math.max(0, Math.min(1, fraction));
    const drawY = Math.round(clamped * heightPx);
    if (drawY === lastDrawnY && glowIntensity <= 0.01) return;
    lastDrawnY = drawY;

    // Blank paper background below the thermal burn line
    liveCtx.fillStyle = '#FCFBF7';
    liveCtx.fillRect(0, 0, widthPx, heightPx);

    // Reveal exact printed pixels from top to active print line
    if (drawY > 0) {
      liveCtx.drawImage(fullCanvas, 0, 0, widthPx, drawY, 0, 0, widthPx, drawY);
    }

    // Subtle warm thermal burn edge right along the printing line
    if (glowIntensity > 0.02 && clamped > 0.01 && clamped < 0.99) {
      const grad = liveCtx.createLinearGradient(0, Math.max(0, drawY - 22), 0, drawY + 6);
      grad.addColorStop(0, 'rgba(46, 199, 104, 0)');
      grad.addColorStop(0.65, `rgba(46, 199, 104, ${0.24 * glowIntensity})`);
      grad.addColorStop(1, `rgba(20, 58, 40, ${0.14 * glowIntensity})`);
      liveCtx.fillStyle = grad;
      liveCtx.fillRect(padX - 10, Math.max(0, drawY - 22), contentW + 20, 28);
    }

    texture.needsUpdate = true;
  };

  return {
    fullCanvas,
    liveCanvas,
    liveCtx,
    texture,
    widthPx,
    heightPx,
    aspectHeightToWidth: heightPx / widthPx,
    milestones,
    renderProgress,
  };
}

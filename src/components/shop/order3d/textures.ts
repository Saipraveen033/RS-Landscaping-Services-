import * as THREE from 'three';

function finishColorTex(canvas: HTMLCanvasElement, anisotropy: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createTruckSideLogoTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 440;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Crisp off-white panel base
  ctx.fillStyle = '#FBFBF7';
  ctx.fillRect(0, 0, w, h);

  // Bottom forest green stripe
  ctx.fillStyle = '#143A28';
  ctx.fillRect(0, h - 86, w, 86);

  // Thin warm gold accent rule
  ctx.fillStyle = '#D9A929';
  ctx.fillRect(0, h - 94, w, 8);

  // Stylized leaf emblem on left
  ctx.save();
  ctx.translate(152, 182);
  ctx.fillStyle = '#143A28';
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#75B87B';
  ctx.beginPath();
  ctx.moveTo(-24, 28);
  ctx.quadraticCurveTo(-36, -24, 24, -38);
  ctx.quadraticCurveTo(36, 12, -24, 28);
  ctx.fill();
  ctx.strokeStyle = '#FBFBF7';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-24, 28);
  ctx.quadraticCurveTo(0, 0, 18, -28);
  ctx.stroke();
  ctx.restore();

  // Brand typography
  ctx.fillStyle = '#143A28';
  ctx.font = '700 84px Georgia, serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('RS', 260, 150);

  ctx.fillStyle = '#1B4D36';
  ctx.font = '700 50px system-ui, -apple-system, sans-serif';
  ctx.fillText('LANDSCAPING', 392, 148);

  ctx.fillStyle = '#A8821D';
  ctx.font = '600 32px system-ui, -apple-system, sans-serif';
  ctx.fillText('S E R V I C E S', 262, 218);

  ctx.fillStyle = '#4A5D51';
  ctx.font = 'italic 28px Georgia, serif';
  ctx.fillText('Bringing Nature Closer to You.', 262, 274);

  // Bottom bar label
  ctx.fillStyle = '#CBE4D3';
  ctx.font = '600 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('NURSERY DISPATCH  ·  LIVE PLANTS  ·  LANDSCAPING', 64, h - 42);

  return finishColorTex(canvas, anisotropy);
}

export function createBoxLogoTexture(anisotropy: number): THREE.CanvasTexture {
  const s = 512;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  // Warm kraft cardboard background
  ctx.fillStyle = '#C8A173';
  ctx.fillRect(0, 0, s, s);

  // Subtle fiber lines
  ctx.fillStyle = 'rgba(130, 92, 48, 0.14)';
  for (let i = 0; i < 90; i++) {
    ctx.fillRect(0, Math.random() * s, s, 2);
  }

  // Green branded RS tape strip along top
  ctx.fillStyle = '#143A28';
  ctx.fillRect(0, 0, s, 54);
  ctx.fillStyle = '#F5C52C';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RS LANDSCAPING SERVICES  ·  LIVE PLANT', s / 2, 34);

  // Center stamped box badge
  ctx.strokeStyle = '#143A28';
  ctx.lineWidth = 5;
  ctx.strokeRect(72, 138, s - 144, 210);

  ctx.fillStyle = '#143A28';
  ctx.font = '700 54px Georgia, serif';
  ctx.fillText('RS', s / 2, 206);
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText('LANDSCAPING', s / 2, 250);
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('HANDLE WITH CARE', s / 2, 286);
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillText('Bringing Nature Closer to You.', s / 2, 322);

  // Up arrows mark
  ctx.fillStyle = '#533B20';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('↑ ↑  THIS SIDE UP', s / 2, 420);

  return finishColorTex(canvas, anisotropy);
}

export function createWoodTableTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#B88D5E';
  ctx.fillRect(0, 0, w, h);

  // Plank seams & grain
  for (let p = 0; p < 6; p++) {
    const y = (p * h) / 6;
    ctx.fillStyle = p % 2 === 0 ? 'rgba(145, 102, 58, 0.14)' : 'rgba(215, 178, 130, 0.14)';
    ctx.fillRect(0, y, w, h / 6);
    ctx.fillStyle = 'rgba(92, 60, 30, 0.35)';
    ctx.fillRect(0, y, w, 2);
    for (let g = 0; g < 14; g++) {
      ctx.fillStyle = 'rgba(105, 70, 38, 0.08)';
      ctx.fillRect(0, y + 6 + g * 5, w, 1.5);
    }
  }

  const tex = finishColorTex(canvas, anisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createRoadTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm slate-stone garden road
  ctx.fillStyle = '#4B524E';
  ctx.fillRect(0, 0, w, h);

  // Subtle speckle noise
  for (let i = 0; i < 2400; i++) {
    const v = 65 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v + 3},${v})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }

  // Cream shoulder stripes
  ctx.fillStyle = 'rgba(244, 241, 232, 0.72)';
  ctx.fillRect(28, 0, 10, h);
  ctx.fillRect(w - 38, 0, 10, h);

  // Center dashed line
  ctx.fillStyle = '#F5E8C4';
  for (let y = 0; y < h; y += 96) {
    ctx.fillRect(w / 2 - 5, y + 12, 10, 48);
  }

  const tex = finishColorTex(canvas, anisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 7);
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(s / 2, s / 2, s * 0.08, s / 2, s / 2, s * 0.48);
  grad.addColorStop(0, 'rgba(20, 36, 26, 0.46)');
  grad.addColorStop(0.55, 'rgba(20, 36, 26, 0.16)');
  grad.addColorStop(1, 'rgba(20, 36, 26, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createParticleTexture(): THREE.CanvasTexture {
  const s = 64;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.85)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

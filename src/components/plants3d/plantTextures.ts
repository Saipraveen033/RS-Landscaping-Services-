import * as THREE from 'three';

export type LeafPattern =
  | 'solid'
  | 'variegated-edge'
  | 'pink-blush'
  | 'white-variegated'
  | 'golden'
  | 'fern'
  | 'palm'
  | 'succulent';

export interface LeafTextureOptions {
  baseColor: string;
  veinColor: string;
  edgeColor?: string;
  centerColor?: string;
  pattern?: LeafPattern;
}

export interface PlantTextureSet {
  soilMap: THREE.CanvasTexture;
  soilBump: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  shadowMap: THREE.CanvasTexture;
  terracottaMap: THREE.CanvasTexture;
  terracottaBump: THREE.CanvasTexture;
  stoneMap: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  ceramicBump: THREE.CanvasTexture;
  createLeafMap: (opts: LeafTextureOptions) => THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Detects software WebGL renderers (SwiftShader, llvmpipe, softpipe, etc.)
 * to dial down GPU cost (MSAA, shadows, DPR, damping) without altering scene content.
 */
export function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  let canvas: HTMLCanvasElement | null = null;
  try {
    canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
      : String(gl.getParameter(gl.RENDERER));
    const isSoft = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
    const loseExt = gl.getExtension('WEBGL_lose_context');
    if (loseExt) loseExt.loseContext();
    return isSoft;
  } catch {
    return false;
  } finally {
    canvas = null;
  }
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, anisotropy);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export function createPlantTextureSet(maxAnisotropy: number): PlantTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const tracked: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    tracked.push(t);
    return t;
  };

  // --- Rich Potting Soil (albedo + bump) ---
  const [soilCanvas, sCtx] = makeCanvas(256);
  const [soilBumpCanvas, sbCtx] = makeCanvas(256);
  const sRand = seededRand(101);
  sCtx.fillStyle = '#33241B';
  sCtx.fillRect(0, 0, 256, 256);
  sbCtx.fillStyle = '#707070';
  sbCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1600; i++) {
    const x = sRand() * 256;
    const y = sRand() * 256;
    const r = 1 + sRand() * 3.8;
    const tone = sRand();
    if (tone > 0.94) {
      // Perlite flecks
      sCtx.fillStyle = `rgba(218,210,198,${0.55 + sRand() * 0.3})`;
      sbCtx.fillStyle = '#d4d4d4';
    } else if (tone > 0.6) {
      sCtx.fillStyle = `rgba(74,52,37,${0.5 + sRand() * 0.35})`;
      sbCtx.fillStyle = '#999999';
    } else {
      sCtx.fillStyle = `rgba(34,23,16,${0.45 + sRand() * 0.4})`;
      sbCtx.fillStyle = '#383838';
    }
    sCtx.beginPath();
    sCtx.arc(x, y, r, 0, Math.PI * 2);
    sCtx.fill();
    sbCtx.beginPath();
    sbCtx.arc(x, y, r, 0, Math.PI * 2);
    sbCtx.fill();
  }
  const soilMap = track(finalizeTexture(soilCanvas, true, aniso, 1, 1));
  const soilBump = track(finalizeTexture(soilBumpCanvas, false, aniso, 1, 1));

  // --- Fibrous Bark (albedo + bump) ---
  const [barkCanvas, bCtx] = makeCanvas(256);
  const [barkBumpCanvas, bbCtx] = makeCanvas(256);
  const bRand = seededRand(202);
  bCtx.fillStyle = '#5D4634';
  bCtx.fillRect(0, 0, 256, 256);
  bbCtx.fillStyle = '#808080';
  bbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = bRand() * 256;
    const w = 1 + bRand() * 3.5;
    const shade = bRand();
    bCtx.fillStyle = shade > 0.5 ? `rgba(110,85,64,${0.32 + bRand() * 0.25})` : `rgba(52,38,26,${0.38 + bRand() * 0.3})`;
    bCtx.fillRect(x, 0, w, 256);
    bbCtx.fillStyle = shade > 0.5 ? '#b6b6b6' : '#404040';
    bbCtx.fillRect(x, 0, w, 256);
  }
  for (let i = 0; i < 90; i++) {
    const x = bRand() * 256;
    const y = bRand() * 256;
    const lw = 8 + bRand() * 20;
    bCtx.fillStyle = `rgba(38,27,18,${0.35 + bRand() * 0.2})`;
    bCtx.fillRect(x, y, lw, 1.5);
  }
  const barkMap = track(finalizeTexture(barkCanvas, true, aniso, 1, 2));
  const barkBump = track(finalizeTexture(barkBumpCanvas, false, aniso, 1, 2));

  // --- Terracotta Clay (albedo + bump) ---
  const [tcCanvas, tcCtx] = makeCanvas(256);
  const [tcBumpCanvas, tcbCtx] = makeCanvas(256);
  const tcRand = seededRand(303);
  const tcGrad = tcCtx.createLinearGradient(0, 0, 0, 256);
  tcGrad.addColorStop(0, '#C57050');
  tcGrad.addColorStop(0.55, '#B55D3F');
  tcGrad.addColorStop(1, '#9E4B32');
  tcCtx.fillStyle = tcGrad;
  tcCtx.fillRect(0, 0, 256, 256);
  tcbCtx.fillStyle = '#808080';
  tcbCtx.fillRect(0, 0, 256, 256);
  // Subtle wheel rings
  for (let y = 0; y < 256; y += 3) {
    const a = 0.03 + tcRand() * 0.05;
    tcCtx.fillStyle = tcRand() > 0.5 ? `rgba(255,220,195,${a})` : `rgba(80,35,20,${a})`;
    tcCtx.fillRect(0, y, 256, 1.5);
    tcbCtx.fillStyle = tcRand() > 0.5 ? '#989898' : '#686868';
    tcbCtx.fillRect(0, y, 256, 1.5);
  }
  // Fine mineral efflorescence & grit
  for (let i = 0; i < 650; i++) {
    const x = tcRand() * 256;
    const y = tcRand() * 256;
    const r = 0.6 + tcRand() * 1.8;
    tcCtx.fillStyle = tcRand() > 0.85 ? 'rgba(235,222,208,0.12)' : 'rgba(92,42,26,0.12)';
    tcCtx.beginPath();
    tcCtx.arc(x, y, r, 0, Math.PI * 2);
    tcCtx.fill();
  }
  const terracottaMap = track(finalizeTexture(tcCanvas, true, aniso, 1, 1));
  const terracottaBump = track(finalizeTexture(tcBumpCanvas, false, aniso, 1, 1));

  // --- Fluted Travertine / Stone ---
  const [stCanvas, stCtx] = makeCanvas(256);
  const [stBumpCanvas, stbCtx] = makeCanvas(256);
  const stRand = seededRand(404);
  stCtx.fillStyle = '#DCD8CF';
  stCtx.fillRect(0, 0, 256, 256);
  stbCtx.fillStyle = '#808080';
  stbCtx.fillRect(0, 0, 256, 256);
  const fluteCount = 24;
  const fluteW = 256 / fluteCount;
  for (let i = 0; i < fluteCount; i++) {
    const x = i * fluteW;
    const fg = stCtx.createLinearGradient(x, 0, x + fluteW, 0);
    fg.addColorStop(0, '#C7C2B7');
    fg.addColorStop(0.45, '#EAE6DE');
    fg.addColorStop(1, '#BEBAB0');
    stCtx.fillStyle = fg;
    stCtx.fillRect(x, 0, fluteW, 256);

    const bg = stbCtx.createLinearGradient(x, 0, x + fluteW, 0);
    bg.addColorStop(0, '#363636');
    bg.addColorStop(0.5, '#eaeaea');
    bg.addColorStop(1, '#363636');
    stbCtx.fillStyle = bg;
    stbCtx.fillRect(x, 0, fluteW, 256);
  }
  for (let i = 0; i < 900; i++) {
    stCtx.fillStyle = stRand() > 0.5 ? 'rgba(130,122,110,0.08)' : 'rgba(255,255,255,0.1)';
    stCtx.fillRect(stRand() * 256, stRand() * 256, 1.5, 1.5);
  }
  const stoneMap = track(finalizeTexture(stCanvas, true, aniso, 2, 1));
  const stoneBump = track(finalizeTexture(stBumpCanvas, false, aniso, 2, 1));

  // --- Subtle Ceramic Glaze Bump ---
  const [cerBumpCanvas, cbCtx] = makeCanvas(128);
  const cbRand = seededRand(505);
  cbCtx.fillStyle = '#808080';
  cbCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    cbCtx.fillStyle = cbRand() > 0.5 ? '#888888' : '#787878';
    cbCtx.fillRect(0, y, 128, 2);
  }
  const ceramicBump = track(finalizeTexture(cerBumpCanvas, false, aniso, 1, 1));

  // --- Soft Radial Floor Contact Shadow ---
  const [shCanvas, shCtx] = makeCanvas(256);
  const shGrad = shCtx.createRadialGradient(128, 128, 14, 128, 128, 124);
  shGrad.addColorStop(0, 'rgba(16, 28, 20, 0.34)');
  shGrad.addColorStop(0.42, 'rgba(16, 28, 20, 0.16)');
  shGrad.addColorStop(0.75, 'rgba(16, 28, 20, 0.05)');
  shGrad.addColorStop(1, 'rgba(16, 28, 20, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 256, 256);
  const shadowMap = track(new THREE.CanvasTexture(shCanvas));
  shadowMap.needsUpdate = true;

  // --- Leaf Map Factory (cached by options key) ---
  const leafCache = new Map<string, THREE.CanvasTexture>();
  const createLeafMap = (opts: LeafTextureOptions): THREE.CanvasTexture => {
    const key = JSON.stringify(opts);
    const existing = leafCache.get(key);
    if (existing) return existing;

    const [lc, ctx] = makeCanvas(256);
    const pattern = opts.pattern || 'solid';

    // Background base gradient (darker at petiole base, brighter toward tip)
    const baseGrad = ctx.createLinearGradient(0, 256, 0, 0);
    baseGrad.addColorStop(0, opts.baseColor);
    baseGrad.addColorStop(1, opts.edgeColor || opts.baseColor);
    ctx.fillStyle = pattern === 'variegated-edge' ? opts.baseColor : baseGrad;
    ctx.fillRect(0, 0, 256, 256);

    if (pattern === 'variegated-edge') {
      // Golden / cream outer borders like Snake Plant or Song of India
      ctx.fillStyle = opts.edgeColor || '#D8C75E';
      ctx.fillRect(0, 0, 34, 256);
      ctx.fillRect(222, 0, 34, 256);
      // Soft cross-banding mottling across center
      const lr = seededRand(707);
      for (let y = 0; y < 256; y += 14) {
        ctx.fillStyle = `rgba(182, 208, 162, ${0.14 + lr() * 0.14})`;
        ctx.fillRect(34, y, 188, 6 + lr() * 4);
      }
      ctx.strokeStyle = 'rgba(22, 48, 28, 0.25)';
      ctx.lineWidth = 2;
      for (let x = 44; x < 216; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 256);
        ctx.stroke();
      }
    } else if (pattern === 'pink-blush') {
      // Aglaonema Pink / Syngonium Pink central flush + dappled flecks
      const rad = ctx.createRadialGradient(128, 130, 12, 128, 130, 118);
      rad.addColorStop(0, opts.centerColor || '#DE7A8B');
      rad.addColorStop(0.55, 'rgba(222, 122, 139, 0.35)');
      rad.addColorStop(1, 'rgba(222, 122, 139, 0)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, 256, 256);
    } else if (pattern === 'white-variegated') {
      const rad = ctx.createRadialGradient(128, 128, 16, 128, 128, 120);
      rad.addColorStop(0, opts.centerColor || '#E8EFE4');
      rad.addColorStop(0.62, 'rgba(224, 234, 218, 0.5)');
      rad.addColorStop(1, 'rgba(224, 234, 218, 0)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, 256, 256);
    } else if (pattern === 'golden') {
      const rad = ctx.createLinearGradient(0, 256, 256, 0);
      rad.addColorStop(0, opts.baseColor);
      rad.addColorStop(0.5, opts.centerColor || '#C7CA4D');
      rad.addColorStop(1, opts.edgeColor || '#8FA834');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, 256, 256);
    } else if (pattern === 'succulent') {
      const grad = ctx.createLinearGradient(0, 256, 0, 0);
      grad.addColorStop(0, '#5E7C6B');
      grad.addColorStop(0.6, opts.baseColor);
      grad.addColorStop(1, opts.edgeColor || '#B6C9B8');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      // Soft powdery glaucous highlight
      const srg = ctx.createRadialGradient(128, 110, 10, 128, 110, 120);
      srg.addColorStop(0, 'rgba(235, 245, 238, 0.22)');
      srg.addColorStop(1, 'rgba(235, 245, 238, 0)');
      ctx.fillStyle = srg;
      ctx.fillRect(0, 0, 256, 256);
    } else if (pattern === 'palm' || pattern === 'fern') {
      ctx.strokeStyle = opts.veinColor;
      ctx.lineWidth = 2;
      for (let x = 28; x < 256; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 256);
        ctx.stroke();
      }
    }

    // Center midrib & lateral veins (skip for succulent/variegated-edge)
    if (pattern !== 'succulent' && pattern !== 'variegated-edge') {
      ctx.strokeStyle = opts.veinColor;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(128, 256);
      ctx.lineTo(128, 8);
      ctx.stroke();

      ctx.lineWidth = 2;
      const veinPairs = pattern === 'palm' ? 4 : 8;
      for (let i = 1; i <= veinPairs; i++) {
        const y = 240 - i * (215 / veinPairs);
        ctx.beginPath();
        ctx.moveTo(128, y);
        ctx.quadraticCurveTo(78, y - 16, 16, y - 34);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(128, y);
        ctx.quadraticCurveTo(178, y - 16, 240, y - 34);
        ctx.stroke();
      }
    }

    const tex = track(finalizeTexture(lc, true, aniso, 1, 1));
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    leafCache.set(key, tex);
    return tex;
  };

  return {
    soilMap,
    soilBump,
    barkMap,
    barkBump,
    shadowMap,
    terracottaMap,
    terracottaBump,
    stoneMap,
    stoneBump,
    ceramicBump,
    createLeafMap,
    dispose: () => {
      tracked.forEach((t) => t.dispose());
      leafCache.clear();
    },
  };
}

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import gsap from 'gsap';
import {
  CheckCircle2,
  Download,
  FileText,
  MessageCircle,
  Printer,
  RotateCcw,
  SkipForward,
  X,
} from 'lucide-react';
import {
  buildOrderSummaryText,
  downloadA4InvoicePdf,
  downloadThermalPdf,
  printA4Invoice,
  printThermalReceipt80mm,
  ReceiptOrderData,
} from '../../lib/receiptDocument';
import { buildWhatsAppUrl, formatCurrency } from '../../lib/utils';
import { buildProgressiveReceiptCanvas, buildThermalPrinter } from './order3d/printerModel';

interface ThermalReceipt3DProps {
  data: ReceiptOrderData;
  titleLabel?: string;
  onClose: () => void;
  closeLabel?: string;
  showWhatsApp?: boolean;
  sequenceMode?: boolean;
  sequenceDurationSec?: number;
  onSequenceComplete?: () => void;
  onSkipSequence?: () => void;
}

const SHELF_TOP_Y = 2.05;
const PAPER_WORLD_W = 1.94;
const PRINT_DURATION_BASE = 8.4;

export function ThermalReceipt3D({
  data,
  titleLabel = 'Order Confirmed',
  onClose,
  closeLabel = 'Continue Shopping',
  showWhatsApp = true,
  sequenceMode = false,
  sequenceDurationSec = 3.6,
  onSequenceComplete,
  onSkipSequence,
}: ThermalReceipt3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const onSequenceCompleteRef = useRef(onSequenceComplete);
  onSequenceCompleteRef.current = onSequenceComplete;
  const [stageLabel, setStageLabel] = useState('Initializing printer...');
  const [progress, setProgress] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [webglReady, setWebglReady] = useState(true);

  const summaryText = buildOrderSummaryText(data);

  const handleReplay = () => {
    setCompleted(false);
    setProgress(0);
    setStageLabel('Printing header...');
    tlRef.current?.restart(true);
  };

  const handleSkip = () => {
    if (sequenceMode && onSkipSequence) {
      onSkipSequence();
      return;
    }
    tlRef.current?.progress(1);
    setProgress(1);
    setStageLabel('Receipt ready');
    setCompleted(true);
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      const probeCanvas = document.createElement('canvas');
      const glProbe = (probeCanvas.getContext('webgl2') ||
        probeCanvas.getContext('webgl') ||
        probeCanvas.getContext('experimental-webgl')) as
        | WebGL2RenderingContext
        | WebGLRenderingContext
        | null;
      if (!glProbe) {
        setWebglReady(false);
        setCompleted(true);
        setProgress(1);
        if (sequenceMode && onSequenceCompleteRef.current) {
          window.setTimeout(() => onSequenceCompleteRef.current?.(), 400);
        }
        return;
      }

      const debugExt = glProbe.getExtension('WEBGL_debug_renderer_info');
      const gpuStr = debugExt ? String(glProbe.getParameter(debugExt.UNMASKED_RENDERER_WEBGL)) : '';
      const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuStr);

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: isSoftwareGl ? 'low-power' : 'high-performance',
        alpha: false,
      });

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;
      const isMobileViewport = width < 768;
      const maxDpr = isMobileViewport ? 1.5 : 2;
      const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, maxDpr);
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.04;
      renderer.shadowMap.enabled = !isSoftwareGl;
      if (!isSoftwareGl) {
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const maxAniso = isSoftwareGl ? 1 : Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

      // Soft warm cream-sage studio scene
      const scene = new THREE.Scene();
      const bgHex = 0xedf1ea;
      scene.background = new THREE.Color(bgHex);
      scene.fog = new THREE.Fog(bgHex, 16, 40);

      const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 80);

      // Studio PMREM reflections
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      scene.environmentIntensity = 0.7;

      // Natural soft daylight studio lighting
      const hemi = new THREE.HemisphereLight(0xf6faf5, 0xcad4c4, 0.92);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff8eb, 2.05);
      keyLight.position.set(4.5, 7.5, 8.2);
      if (!isSoftwareGl) {
        keyLight.castShadow = true;
        const shadowRes = isMobileViewport ? 1024 : 2048;
        keyLight.shadow.mapSize.set(shadowRes, shadowRes);
        keyLight.shadow.camera.near = 1;
        keyLight.shadow.camera.far = 28;
        keyLight.shadow.camera.left = -6;
        keyLight.shadow.camera.right = 6;
        keyLight.shadow.camera.top = 7;
        keyLight.shadow.camera.bottom = -7;
        keyLight.shadow.bias = -0.0004;
        keyLight.shadow.normalBias = 0.025;
      }
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xd9f0dd, 0.72);
      rimLight.position.set(-5.5, 4.0, -4.0);
      scene.add(rimLight);

      // Clean architectural studio backdrop wall behind the shelf
      const backdropWall = new THREE.Mesh(
        new THREE.PlaneGeometry(34, 24),
        new THREE.MeshStandardMaterial({ color: 0xecf0e8, roughness: 0.94, metalness: 0.0 })
      );
      backdropWall.position.set(0, 1.0, -1.55);
      backdropWall.receiveShadow = true;
      scene.add(backdropWall);

      // Minimal elevated POS counter shelf so the thermal paper physically unfolds straight downward past the front edge
      const shelfMat = new THREE.MeshStandardMaterial({
        color: 0xe2e5dc,
        roughness: 0.68,
        metalness: 0.04,
      });
      const shelfTrimMat = new THREE.MeshStandardMaterial({
        color: 0xc2aa82,
        roughness: 0.55,
        metalness: 0.08,
      });
      const shelfDepth = 2.6;
      const shelfFrontZ = 1.0;
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, shelfDepth), shelfMat);
      shelf.position.set(0, SHELF_TOP_Y - 0.08, shelfFrontZ - shelfDepth / 2);
      shelf.castShadow = true;
      shelf.receiveShadow = true;
      scene.add(shelf);

      const shelfEdge = new THREE.Mesh(new THREE.BoxGeometry(5.62, 0.16, 0.08), shelfTrimMat);
      shelfEdge.position.set(0, SHELF_TOP_Y - 0.08, shelfFrontZ);
      shelfEdge.receiveShadow = true;
      scene.add(shelfEdge);

      // Subtle botanical potted accent prop on the left edge of the shelf (adds brand warmth without distracting)
      const miniPot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.18, 0.34, 20),
        new THREE.MeshStandardMaterial({ color: 0xc97b55, roughness: 0.72 })
      );
      miniPot.position.set(-2.12, SHELF_TOP_Y + 0.17, -0.35);
      miniPot.castShadow = true;
      scene.add(miniPot);

      const leafMat = new THREE.MeshStandardMaterial({ color: 0x296939, roughness: 0.52 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.48, 5), leafMat);
        frond.position.set(
          -2.12 + Math.cos(a) * 0.12,
          SHELF_TOP_Y + 0.48,
          -0.35 + Math.sin(a) * 0.12
        );
        frond.rotation.z = -Math.cos(a) * 0.48;
        frond.rotation.x = Math.sin(a) * 0.48;
        frond.castShadow = true;
        scene.add(frond);
      }

      // Build the compact white & forest-green RS 3D Thermal Printer grounded flush on shelf
      const { printer, badgeTexture } = buildThermalPrinter(maxAniso);
      printer.group.position.set(0, SHELF_TOP_Y, -0.02);
      scene.add(printer.group);

      // Build high-DPI progressive receipt canvas from REAL saved order data
      const receipt = buildProgressiveReceiptCanvas(data, maxAniso);
      const totalPaperH = Math.min(4.85, Math.max(2.95, PAPER_WORLD_W * receipt.aspectHeightToWidth));

      // Dynamic downward-unfolding thermal paper mesh (PlaneGeometry with vertical curl segments)
      const segsY = 40;
      const paperGeo = new THREE.PlaneGeometry(PAPER_WORLD_W, 1, 1, segsY);
      const paperMat = new THREE.MeshStandardMaterial({
        map: receipt.texture,
        roughness: 0.84,
        metalness: 0.0,
        side: THREE.DoubleSide,
      });
      const paperMesh = new THREE.Mesh(paperGeo, paperMat);
      paperMesh.castShadow = true;
      paperMesh.receiveShadow = true;
      scene.add(paperMesh);

      const paperPosAttr = paperGeo.getAttribute('position') as THREE.BufferAttribute;
      const paperUvAttr = paperGeo.getAttribute('uv') as THREE.BufferAttribute;

      const slotY = SHELF_TOP_Y + printer.slotWorldY - 0.02;
      const slotZ = printer.group.position.z + printer.slotWorldZ;

      // Update unfolding geometry: top edge pinned at printer slot, bottom edge unfolds downward right-side-up!
      const updatePaperGeometry = (feedFrac: number, swayPhase: number, swayAmp: number) => {
        const clamped = Math.max(0.015, Math.min(1, feedFrac));
        const curH = clamped * totalPaperH;

        for (let row = 0; row <= segsY; row++) {
          const t = row / segsY; // 0 = TOP edge at slot, 1 = BOTTOM leading tip
          const s = t * curH;

          // Smooth physical downward drop curving forward off the printer outlet then hanging naturally with subtle bow
          const curlForward = Math.sin(Math.min(1, s / 0.55) * (Math.PI / 2)) * 0.16;
          const lowerBow = Math.sin(t * Math.PI) * 0.1 * clamped;
          const flutter = Math.sin(swayPhase + t * 2.4) * swayAmp * t;

          const y = slotY - s;
          const z = slotZ + 0.06 + curlForward + lowerBow + flutter;

          // PlaneGeometry vertex order has row 0 at top (+Y), row segsY at bottom (-Y)
          const leftIdx = row * 2;
          const rightIdx = row * 2 + 1;
          paperPosAttr.setXYZ(leftIdx, -PAPER_WORLD_W / 2, y, z);
          paperPosAttr.setXYZ(rightIdx, PAPER_WORLD_W / 2, y, z);

          // Progressive UV mapping so top canvas pixels reveal cleanly from top down as paper grows
          const uvY = 1.0 - t * clamped;
          paperUvAttr.setXY(leftIdx, 0, uvY);
          paperUvAttr.setXY(rightIdx, 1, uvY);
        }

        paperPosAttr.needsUpdate = true;
        paperUvAttr.needsUpdate = true;
        paperGeo.computeVertexNormals();
      };

      // Initial tiny peek of blank thermal slip at slot
      receipt.renderProgress(0, 0);
      updatePaperGeometry(0.02, 0, 0);

      // Camera framing responsive to viewport & receipt length
      const isNarrow = width < 768;
      const finalMidY = slotY - totalPaperH * 0.48;
      const startCam = { x: 1.55, y: SHELF_TOP_Y + 1.48, z: isNarrow ? 7.4 : 6.1 };
      const startLook = { x: 0, y: SHELF_TOP_Y + 0.72, z: 0.4 };
      const endCam = {
        x: isNarrow ? 0 : 0.72,
        y: finalMidY + 0.58,
        z: isNarrow ? Math.max(8.4, totalPaperH * 1.95) : Math.max(6.8, totalPaperH * 1.62),
      };
      const endLook = {
        x: isNarrow ? 0 : 0.42,
        y: finalMidY + 0.35,
        z: 0.9,
      };

      const camProxy = { ...startCam };
      const lookProxy = { ...startLook };
      const animState = {
        feed: 0.02,
        print: 0,
        swayAmp: 0,
        headSweep: 0,
        glow: 0,
      };

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // Compute duration: fast 3.6s in combined order sequence, full paced receipt in CRM standalone mode
      const duration = sequenceMode
        ? Math.max(3.0, Math.min(4.2, sequenceDurationSec))
        : Math.min(13.5, Math.max(PRINT_DURATION_BASE, 6.2 + data.items.length * 0.55));
      let lastStage = '';
      let doneFired = false;

      const tl = gsap.timeline({
        paused: false,
        onStart: () => {
          doneFired = false;
          lastStage = 'Printing header...';
          setStageLabel(lastStage);
          setProgress(0);
          setCompleted(false);
        },
        onUpdate: () => {
          const p = tl.progress();
          setProgress(p);

          // Update live print stage narration matching exact printed receipt line
          let nextLabel = 'Printing header...';
          for (let i = 0; i < receipt.milestones.length; i++) {
            if (animState.print >= receipt.milestones[i].fraction - 0.02) {
              nextLabel = receipt.milestones[i].label;
            }
          }
          if (p > 0.96) nextLabel = sequenceMode ? 'Receipt printed — packing plants next...' : 'Receipt ready!';
          if (nextLabel !== lastStage) {
            lastStage = nextLabel;
            setStageLabel(nextLabel);
          }

          receipt.renderProgress(animState.print, animState.glow);
          printer.printHeadGlowMat.opacity = animState.glow * 0.9;
          printer.printHeadBar.position.x = Math.sin(animState.headSweep * Math.PI * 24) * 0.78;
        },
        onComplete: () => {
          if (!doneFired) {
            doneFired = true;
            receipt.renderProgress(1, 0);
            printer.printHeadGlowMat.opacity = 0;
            setProgress(1);
            setStageLabel(sequenceMode ? 'Receipt printed — packing plants next...' : 'Receipt ready!');
            setCompleted(true);
            if (sequenceMode && onSequenceCompleteRef.current) {
              window.setTimeout(() => onSequenceCompleteRef.current?.(), 350);
            }
          }
        },
      });

      // Tiny button press click as printer wakes up
      tl.to(printer.feedBtn.position, { y: 1.765, duration: 0.12, yoyo: true, repeat: 1 }, 0.25);

      // Glow strip activates at print start
      tl.to(animState, { glow: 1, duration: 0.25, ease: 'power2.out' }, 0.45);

      // Main synchronized paper-unfolding + progressive top-to-bottom printing sweep
      tl.to(
        animState,
        {
          feed: 1,
          print: 1,
          headSweep: 1,
          duration: duration - 1.5,
          ease: 'power1.inOut',
        },
        0.55
      );

      // Smooth camera glide tracking downward as the receipt unfolds
      tl.to(
        camProxy,
        { x: endCam.x, y: endCam.y, z: endCam.z, duration: duration - 0.6, ease: 'power2.inOut' },
        0.55
      );
      tl.to(
        lookProxy,
        { x: endLook.x, y: endLook.y, z: endLook.z, duration: duration - 0.6, ease: 'power2.inOut' },
        0.55
      );

      // Subtle paper settle & print-head cool down at finish
      tl.to(animState, { glow: 0, duration: 0.35, ease: 'power2.out' }, duration - 1.0);
      tl.to(
        animState,
        { swayAmp: 0.045, duration: 0.35, ease: 'power2.out', yoyo: true, repeat: 1 },
        duration - 0.95
      );

      tlRef.current = tl;

      let disposed = false;
      let rafId = 0;
      let timerId: number | null = null;
      const clock = new THREE.Clock();

      const afterDraw = (cb: () => void) => {
        if (!isSoftwareGl) {
          rafId = requestAnimationFrame(cb);
          return;
        }
        const gl = renderer.getContext();
        if (typeof gl.finish === 'function') gl.finish();
        timerId = window.setTimeout(() => {
          rafId = requestAnimationFrame(cb);
        }, 50);
      };

      const renderTick = () => {
        if (disposed) return;
        if (document.hidden) {
          timerId = window.setTimeout(() => {
            rafId = requestAnimationFrame(renderTick);
          }, 250);
          return;
        }
        const elapsed = clock.getElapsedTime();

        // Always keep a delicate idle breathing flutter once settled
        const idleFlutter = tl.progress() >= 0.98 ? 0.014 : animState.swayAmp;
        updatePaperGeometry(animState.feed, elapsed * 2.1, idleFlutter);

        // Soft pulsing power LED
        printer.statusLedMat.emissiveIntensity =
          tl.progress() < 0.98 ? 1.5 + Math.sin(elapsed * 12) * 0.6 : 1.1;

        camera.position.set(camProxy.x, camProxy.y, camProxy.z);
        camera.lookAt(lookProxy.x, lookProxy.y, lookProxy.z);

        renderer.render(scene, camera);
        afterDraw(renderTick);
      };

      renderTick();

      const handleResize = () => {
        if (!container || disposed) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', handleResize);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        if (timerId !== null) window.clearTimeout(timerId);
        window.removeEventListener('resize', handleResize);
        tl.kill();
        tlRef.current = null;
        pmrem.dispose();
        scene.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.geometry?.dispose();
            const mat = m.material;
            if (Array.isArray(mat)) mat.forEach((mm) => mm.dispose());
            else mat?.dispose();
          }
        });
        envTex.dispose();
        badgeTexture.dispose();
        receipt.texture.dispose();
        renderer.dispose();
      };
    } catch {
      setWebglReady(false);
      setCompleted(true);
      setProgress(1);
      if (sequenceMode && onSequenceCompleteRef.current) {
        window.setTimeout(() => onSequenceCompleteRef.current?.(), 300);
      }
    }
  }, [data, sequenceMode, sequenceDurationSec]);

  return (
    <div className="fixed inset-0 z-[75] bg-[#EDF1EA] flex flex-col overflow-hidden safe-top safe-bottom">
      {/* Full-viewport 3D Thermal Receipt Printer Canvas */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full pointer-events-none touch-pan-y"
        aria-label="3D thermal receipt printer printing order bill"
      />

      {!webglReady && (
        <div className="absolute inset-0 bg-[#EDF1EA] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-[#D4E0D6] rounded-2xl p-6 shadow-lg text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-[#143A28] mx-auto" />
            <h2 className="font-display text-xl font-bold text-[#143A28]">{titleLabel}</h2>
            <p className="text-sm text-[#4F6356]">
              Order <strong>{data.orderNumber}</strong> saved for {data.customerName}. Use the
              buttons below to print or download your receipt.
            </p>
          </div>
        </div>
      )}

      {/* Top minimal brand bar */}
      <div className="relative z-10 px-4 sm:px-6 pt-4 flex items-start justify-between gap-3 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-3 bg-[#FBFBF7]/95 border border-[#D4E0D6] rounded-xl px-3.5 py-2 shadow-sm">
          <img
            src="/assets/aistudio/Premium_RS_Landscaping_Logo_e2586ade.png"
            alt="RS Landscaping Services"
            className="w-8 h-8 object-contain rounded-md bg-white border border-[#E5ECE6] p-0.5 shrink-0"
          />
          <div className="leading-tight">
            <p className="font-display text-sm font-bold text-[#143A28]">
              {data.businessName.toUpperCase()}
            </p>
            <p className="text-[11px] font-mono text-[#526559]">
              {titleLabel} · {data.orderNumber}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close receipt printer view"
          className="pointer-events-auto p-2.5 rounded-xl bg-[#FBFBF7]/95 border border-[#D4E0D6] text-[#143A28] hover:bg-white shadow-sm cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Live Progressive Print Status Pill (while printing or handing off in sequenceMode) */}
      {(!completed || sequenceMode) && (
        <div className="relative z-10 mt-auto mb-5 px-4 flex justify-center pointer-events-none">
          <div className="pointer-events-auto w-full max-w-md bg-[#FBFBF7]/95 border border-[#CFE0D2] rounded-2xl px-4 py-3 shadow-lg space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                {sequenceMode && (
                  <p className="text-[10px] font-mono uppercase tracking-widest text-[#1B5C3B] font-semibold">
                    Step 1 of 4 · Printing Bill
                  </p>
                )}
                <span className="text-xs font-mono font-semibold text-[#143A28] truncate block">
                  {stageLabel}
                </span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-[#4F6356] shrink-0">
                {Math.round(progress * 100)}%
              </span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex-1 h-1.5 rounded-full bg-[#DCE6DE] overflow-hidden">
                <div
                  className="h-full bg-[#143A28] transition-[width] duration-75"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>
              <button
                type="button"
                onClick={handleSkip}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#143A28] hover:underline whitespace-nowrap cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                {sequenceMode ? 'Skip All' : 'Skip'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Completed Action Dock & Print/PDF Controls (standalone CRM receipt mode only) */}
      {completed && !sequenceMode && (
        <motion.div
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="relative z-20 mt-auto lg:mt-0 lg:fixed lg:right-6 lg:bottom-6 lg:top-20 w-full lg:w-[340px] flex flex-col justify-end pointer-events-none px-3 pb-3 lg:p-0"
        >
          <div className="pointer-events-auto bg-[#FBFBF7]/95 border border-[#C7D9CA] rounded-2xl shadow-2xl p-4 sm:p-5 space-y-4 max-h-[60dvh] lg:max-h-full overflow-y-auto scroll-y-touch">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-full bg-[#143A28] text-white flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#1B5C3B] font-semibold">
                  {data.orderNumber}
                </p>
                <h3 className="font-display text-lg font-bold text-[#142019] leading-tight">
                  Receipt Printed
                </h3>
                <p className="text-xs text-[#526559] mt-0.5">
                  {data.customerName} · {data.items.reduce((s, i) => s + i.quantity, 0)} items
                </p>
              </div>
            </div>

            <div className="bg-white border border-[#DCE6DE] rounded-xl p-3 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#526559]">Subtotal</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(data.subtotal, data.currencySymbol)}
                </span>
              </div>
              {data.discountSavings > 0 && (
                <div className="flex justify-between text-[#1B5C3B]">
                  <span>Discount</span>
                  <span className="font-mono tabular-nums">
                    −{formatCurrency(data.discountSavings, data.currencySymbol)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#526559]">Delivery</span>
                <span className="font-mono tabular-nums">
                  {data.deliveryFee === 0
                    ? 'FREE'
                    : formatCurrency(data.deliveryFee, data.currencySymbol)}
                </span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-[#DCE6DE] font-bold text-sm text-[#143A28]">
                <span>Grand Total</span>
                <span className="font-mono tabular-nums">
                  {data.totalAmount > 0
                    ? formatCurrency(data.totalAmount, data.currencySymbol)
                    : 'Quote'}
                </span>
              </div>
              <div className="flex justify-between pt-1 text-[11px] text-[#526559]">
                <span>Status</span>
                <span className="font-semibold text-[#143A28]">{data.paymentStatus}</span>
              </div>
            </div>

            {data.paymentMethod === 'Cashfree Online (UPI / Card / NetBanking)' && (
              <p className="text-[11px] text-[#143A28] bg-[#EDF5EF] border border-[#CFE0D2] rounded-lg px-3 py-2">
                Cashfree verification pending gateway activation. No amount charged yet.
              </p>
            )}

            {/* Primary Real Print & PDF Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => printThermalReceipt80mm(data)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#143A28] text-white text-xs font-semibold hover:bg-[#1B4D36] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print 80mm
              </button>
              <button
                type="button"
                onClick={() => printA4Invoice(data)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#143A28] bg-white text-[#143A28] text-xs font-semibold hover:bg-[#F2F7F3] cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                A4 Invoice
              </button>
              <button
                type="button"
                onClick={() => downloadThermalPdf(data)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#E9F1EB] text-[#143A28] text-xs font-semibold hover:bg-[#DCE9DF] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Thermal PDF
              </button>
              <button
                type="button"
                onClick={() => downloadA4InvoicePdf(data)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#E9F1EB] text-[#143A28] text-xs font-semibold hover:bg-[#DCE9DF] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                A4 PDF
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleReplay}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#C9DACA] bg-white text-xs font-semibold text-[#143A28] hover:bg-[#F2F7F3] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reprint / Replay
              </button>
              {showWhatsApp && data.whatsappNumber && (
                <a
                  href={buildWhatsAppUrl(
                    data.whatsappNumber,
                    `Hello ${data.businessName}, my order ${data.orderNumber} (${summaryText}) total ${
                      data.totalAmount > 0
                        ? formatCurrency(data.totalAmount, data.currencySymbol)
                        : 'Quote'
                    } is placed for ${data.city} - ${data.pincode}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#1F6A44] text-white text-xs font-semibold hover:bg-[#143A28]"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-lg border border-[#D4E0D6] bg-white text-xs font-semibold text-[#142019] hover:bg-[#F2F7F3] cursor-pointer"
            >
              {closeLabel}
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
}

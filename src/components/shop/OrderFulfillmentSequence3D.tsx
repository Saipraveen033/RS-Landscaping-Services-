import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import gsap from 'gsap';
import {
  CheckCircle2,
  Download,
  FileText,
  MapPin,
  MessageCircle,
  Package,
  Printer,
  RotateCcw,
  SkipForward,
  Truck,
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
import {
  createBoxLogoTexture,
  createContactShadowTexture,
  createParticleTexture,
  createRoadTexture,
  createTruckSideLogoTexture,
  createWoodTableTexture,
} from './order3d/textures';
import {
  buildCardboardBox,
  buildDeliveryTruck,
  buildPackingTable,
  buildPottedPlant,
  buildRoadsideTree,
  buildWorkerHands,
} from './order3d/models';

interface OrderFulfillmentSequence3DProps {
  data: ReceiptOrderData;
  startAtEnd?: boolean;
  onReplayFull: () => void;
  onClose: () => void;
}

const PACKING_DURATION = 3.2; // Step 2: 0.0 -> 3.2s
const LOADING_END = 5.6; // Step 3: 3.2 -> 5.6s
const DEPARTURE_END = 7.8; // Step 4: 5.6 -> 7.8s
const TRUCK_START_Z = 0.2;
const TRUCK_END_Z = 15.2;
const WHEEL_RADIUS = 0.42;

const STAGE_COPY = [
  {
    badge: 'Step 2 of 4 · Plant Packing',
    title: 'YOUR PLANTS ARE BEING PACKED',
    subtitle: 'Protective wrapping & RS Landscaping branded boxes.',
  },
  {
    badge: 'Step 3 of 4 · Truck Loading',
    title: 'YOUR ORDER IS READY FOR DISPATCH',
    subtitle: 'Loading boxes safely into our white-and-green delivery truck.',
  },
  {
    badge: 'Step 4 of 4 · On the Way',
    title: 'YOUR PLANTS ARE ON THE WAY!',
    subtitle: 'Our RS Landscaping van is rolling out toward your doorstep.',
  },
];

export function OrderFulfillmentSequence3D({
  data,
  startAtEnd = false,
  onReplayFull,
  onClose,
}: OrderFulfillmentSequence3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  const [stageIdx, setStageIdx] = useState(startAtEnd ? 2 : 0);
  const [progress, setProgress] = useState(startAtEnd ? 1 : 0);
  const [showConfirmed, setShowConfirmed] = useState(startAtEnd);
  const [webglReady, setWebglReady] = useState(true);

  const heroSpecies = useMemo(() => {
    const names = data.items.map((it) => it.name).filter(Boolean);
    return names.length > 0 ? names.slice(0, 5) : ['Monstera'];
  }, [data.items]);

  const totalItems = useMemo(
    () => data.items.reduce((sum, it) => sum + it.quantity, 0),
    [data.items]
  );

  const summaryText = useMemo(() => buildOrderSummaryText(data), [data]);
  const currentStage = STAGE_COPY[stageIdx] ?? STAGE_COPY[0];
  const isCashfree = data.paymentMethod === 'Cashfree Online (UPI / Card / NetBanking)';

  const handleSkip = () => {
    tlRef.current?.progress(1);
    setStageIdx(2);
    setProgress(1);
    setShowConfirmed(true);
  };

  useEffect(() => {
    if (startAtEnd) return;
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
        setShowConfirmed(true);
        setProgress(1);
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
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.shadowMap.enabled = !isSoftwareGl;
      if (!isSoftwareGl) {
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const maxAniso = isSoftwareGl ? 1 : Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

      const scene = new THREE.Scene();
      const skyHex = 0xf1f4ea;
      scene.background = new THREE.Color(skyHex);
      scene.fog = new THREE.Fog(skyHex, 18, 52);

      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 110);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      scene.environmentIntensity = 0.72;

      const hemiLight = new THREE.HemisphereLight(0xe6f2ff, 0xc9d4ba, 0.92);
      scene.add(hemiLight);

      const sunKey = new THREE.DirectionalLight(0xfff4dc, 2.2);
      sunKey.position.set(10, 16, 12);
      if (!isSoftwareGl) {
        sunKey.castShadow = true;
        const shadowRes = isMobileViewport ? 1024 : 2048;
        sunKey.shadow.mapSize.set(shadowRes, shadowRes);
        sunKey.shadow.camera.near = 2;
        sunKey.shadow.camera.far = 48;
        sunKey.shadow.camera.left = -16;
        sunKey.shadow.camera.right = 18;
        sunKey.shadow.camera.top = 20;
        sunKey.shadow.camera.bottom = -12;
        sunKey.shadow.bias = -0.0006;
        sunKey.shadow.normalBias = 0.03;
      }
      scene.add(sunKey);

      const rimLight = new THREE.DirectionalLight(0xd9f0dc, 0.78);
      rimLight.position.set(-10, 8, -8);
      scene.add(rimLight);

      // Shared branded textures
      const truckSideTex = createTruckSideLogoTexture(maxAniso);
      const boxLogoTex = createBoxLogoTexture(maxAniso);
      const woodTex = createWoodTableTexture(maxAniso);
      const roadTex = createRoadTexture(maxAniso);
      const shadowTex = createContactShadowTexture();
      const particleTex = createParticleTexture();
      const disposableTextures: THREE.Texture[] = [
        envTex,
        truckSideTex,
        boxLogoTex,
        woodTex,
        roadTex,
        shadowTex,
        particleTex,
      ];

      // Ground & flanking greenery lawns
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(90, 90),
        new THREE.MeshStandardMaterial({ color: 0xe6ece0, roughness: 0.94 })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
      scene.add(ground);

      const lawnMat = new THREE.MeshStandardMaterial({ color: 0xcfe0c2, roughness: 0.96 });
      const lawnLeft = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.02, 48), lawnMat);
      lawnLeft.position.set(-2.6, 0.01, 10);
      lawnLeft.receiveShadow = true;
      scene.add(lawnLeft);

      const lawnRight = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.02, 48), lawnMat);
      lawnRight.position.set(10.1, 0.01, 10);
      lawnRight.receiveShadow = true;
      scene.add(lawnRight);

      // Garden road running forward along +Z
      const road = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2, 50),
        new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.86, metalness: 0.02 })
      );
      road.rotation.x = -Math.PI / 2;
      road.position.set(4.6, 0.025, 12);
      road.receiveShadow = true;
      scene.add(road);

      const curbMat = new THREE.MeshStandardMaterial({ color: 0xcbc7b9, roughness: 0.88 });
      for (const cx of [2.42, 6.78]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 50), curbMat);
        curb.position.set(cx, 0.05, 12);
        curb.receiveShadow = true;
        scene.add(curb);
      }

      const addContactShadow = (x: number, y: number, z: number, sx: number, sz: number) => {
        const disc = new THREE.Mesh(
          new THREE.PlaneGeometry(sx, sz),
          new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.58 })
        );
        disc.rotation.x = -Math.PI / 2;
        disc.position.set(x, y, z);
        scene.add(disc);
        return disc;
      };
      addContactShadow(0.4, 0.028, -1.8, 3.8, 2.5);
      const truckShadow = addContactShadow(4.6, 0.032, TRUCK_START_Z, 3.4, 6.2);

      // Packing Station Table
      const table = buildPackingTable(woodTex);
      table.position.set(0.4, 0, -1.8);
      scene.add(table);

      const workerHands = buildWorkerHands();
      workerHands.position.set(0.4, 2.35, -1.2);
      scene.add(workerHands);

      // Actual ordered plants arranged beside/onto packing table
      const heroPlants = heroSpecies.map((name, idx) => {
        const built = buildPottedPlant(name, idx + 1);
        const startX = -2.2 + (idx % 3) * 0.65;
        const startZ = -1.25 - Math.floor(idx / 3) * 0.65;
        built.group.position.set(startX, idx === 0 ? 0.02 : 0.02, startZ);
        built.group.scale.setScalar(0.88);
        scene.add(built.group);
        return { ...built, startX, startZ };
      });
      const leadPlant = heroPlants[0];

      // Main RS branded cardboard box on table
      const mainBox = buildCardboardBox(boxLogoTex);
      mainBox.group.position.set(0.4, 1.12, -1.8);
      scene.add(mainBox.group);

      // Extra sealed RS boxes ready to load alongside
      const extraBoxCount = Math.min(Math.max(totalItems - 1, 1), 2);
      const extraBoxes = Array.from({ length: extraBoxCount }, (_, idx) => {
        const b = buildCardboardBox(boxLogoTex);
        b.flaps.forEach((f) => {
          f.rotation.x = 0;
          f.rotation.z = 0;
        });
        b.tapeSeal.visible = true;
        b.tapeSeal.scale.set(1, 1, 1);
        b.group.scale.setScalar(0.86);
        b.group.position.set(idx === 0 ? 1.44 : 1.38, idx === 0 ? 1.12 : 0.02, idx === 0 ? -1.96 : -0.85);
        scene.add(b.group);
        return b;
      });

      // White & green RS Delivery Truck
      const truck = buildDeliveryTruck(truckSideTex);
      truck.group.position.set(4.6, 0, TRUCK_START_Z);
      scene.add(truck.group);

      // Roadside trees framing the garden departure lane
      const treeSpots: [number, number][] = [
        [1.45, 3.2],
        [7.75, 3.8],
        [1.55, 8.6],
        [7.65, 9.2],
        [1.4, 14.0],
        [7.8, 14.8],
        [1.55, 19.8],
        [7.65, 20.6],
        [7.8, -3.4],
      ];
      treeSpots.forEach(([tx, tz], i) => {
        const tr = buildRoadsideTree(i);
        tr.position.set(tx, 0, tz);
        tr.scale.setScalar(0.86 + (i % 3) * 0.16);
        scene.add(tr);
      });

      // Celebration particles revealed on departure settle
      const pCount = 72;
      const pPositions = new Float32Array(pCount * 3);
      const pColors = new Float32Array(pCount * 3);
      const pPalette = [
        new THREE.Color(0x75b87b),
        new THREE.Color(0xe5b93c),
        new THREE.Color(0x2a7a47),
        new THREE.Color(0xd7e8c9),
      ];
      for (let i = 0; i < pCount; i++) {
        pPositions[i * 3] = 4.6 + (Math.random() - 0.5) * 9;
        pPositions[i * 3 + 1] = 0.6 + Math.random() * 4.4;
        pPositions[i * 3 + 2] = TRUCK_END_Z + (Math.random() - 0.5) * 7.5;
        const c = pPalette[i % pPalette.length];
        pColors[i * 3] = c.r;
        pColors[i * 3 + 1] = c.g;
        pColors[i * 3 + 2] = c.b;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
      pGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3));
      const pMat = new THREE.PointsMaterial({
        size: 0.24,
        map: particleTex,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const particles = new THREE.Points(pGeo, pMat);
      scene.add(particles);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      const camPosProxy = { x: -0.6, y: 3.15, z: 2.85 };
      const lookProxy = { x: 0.2, y: 1.25, z: -1.65 };
      let currentStageRef = 0;
      let doneFired = false;

      const tl = gsap.timeline({
        paused: false,
        onUpdate: () => {
          const p = tl.progress();
          setProgress(p);
          const t = tl.time();
          const idx = t < PACKING_DURATION ? 0 : t < LOADING_END ? 1 : 2;
          if (idx !== currentStageRef) {
            currentStageRef = idx;
            setStageIdx(idx);
          }
        },
        onComplete: () => {
          if (!doneFired) {
            doneFired = true;
            setStageIdx(2);
            setProgress(1);
            setShowConfirmed(true);
          }
        },
      });

      // --- STEP 2 (0.0 -> 3.2s): PLANT PACKING ---
      // Ordered plants glide neatly onto the packing table
      heroPlants.forEach((hp, i) => {
        if (i === 0) {
          tl.to(hp.group.position, { x: 0.4, y: 1.88, z: -1.8, duration: 0.85, ease: 'power2.inOut' }, 0.1);
        } else {
          const tx = -0.32 + ((i - 1) % 2) * 0.65;
          const tz = -1.65 - Math.floor((i - 1) / 2) * 0.42;
          tl.to(hp.group.position, { x: tx, y: 1.12, z: tz, duration: 0.72, ease: 'power2.out' }, 0.12 + i * 0.12);
        }
      });

      // Camera frames packing station smoothly
      tl.to(camPosProxy, { x: 0.6, y: 2.95, z: 2.05, duration: 1.2, ease: 'power2.inOut' }, 0.0);
      tl.to(lookProxy, { x: 0.4, y: 1.38, z: -1.8, duration: 1.2, ease: 'power2.inOut' }, 0.0);

      // Worker hands glide in and wrap lead pot with protective collar
      tl.set(workerHands, { visible: true }, 0.72);
      tl.fromTo(
        workerHands.position,
        { x: 0.4, y: 2.55, z: -0.95 },
        { x: 0.4, y: 2.05, z: -1.78, duration: 0.45, ease: 'power2.out' },
        0.72
      );
      tl.set(leadPlant.collarMesh, { visible: true }, 1.05);
      tl.to(leadPlant.collarMesh.scale, { x: 1, y: 1, z: 1, duration: 0.38, ease: 'back.out(1.6)' }, 1.05);

      // Lower packed plant into box & tuck neatly
      tl.to(leadPlant.group.position, { y: 1.15, duration: 0.48, ease: 'power2.inOut' }, 1.45);
      tl.to(leadPlant.group.scale, { x: 0.56, y: 0.54, z: 0.56, duration: 0.4, ease: 'power2.inOut' }, 1.45);
      tl.to(workerHands.position, { y: 1.65, duration: 0.42, ease: 'power2.inOut' }, 1.45);
      tl.to(workerHands.position, { y: 2.8, z: -0.85, duration: 0.35, ease: 'power2.in' }, 1.9);
      tl.set(workerHands, { visible: false }, 2.26);

      // Hide companion table plants inside boxes smoothly as box closes
      tl.set(leadPlant.group, { visible: false }, 2.18);
      heroPlants.slice(1).forEach((hp) => {
        tl.to(hp.group.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.32, ease: 'power2.in' }, 1.95);
        tl.set(hp.group, { visible: false }, 2.28);
      });

      // Box flaps close + RS forest-green tape seal sweeps shut
      tl.to(mainBox.flaps[0].rotation, { x: 0, duration: 0.36, ease: 'power2.inOut' }, 2.02);
      tl.to(mainBox.flaps[1].rotation, { x: 0, duration: 0.36, ease: 'power2.inOut' }, 2.02);
      tl.to(mainBox.flaps[2].rotation, { z: 0, duration: 0.34, ease: 'power2.inOut' }, 2.18);
      tl.to(mainBox.flaps[3].rotation, { z: 0, duration: 0.34, ease: 'power2.inOut' }, 2.18);
      tl.set(mainBox.tapeSeal, { visible: true }, 2.42);
      tl.to(mainBox.tapeSeal.scale, { z: 1, duration: 0.38, ease: 'power3.out' }, 2.42);

      // Packed box slides slightly toward the waiting RS truck
      tl.to(mainBox.group.position, { x: 1.95, duration: 0.42, ease: 'power2.inOut' }, 2.75);

      // --- STEP 3 (3.2 -> 5.6s): TRUCK LOADING ---
      tl.to(camPosProxy, { x: 1.05, y: 3.1, z: -4.95, duration: 1.05, ease: 'power2.inOut' }, PACKING_DURATION);
      tl.to(lookProxy, { x: 4.35, y: 1.35, z: -1.1, duration: 1.05, ease: 'power2.inOut' }, PACKING_DURATION);

      // Rear cargo doors swing wide open
      tl.to(truck.leftDoorPivot.rotation, { y: 2.05, duration: 0.48, ease: 'power2.out' }, PACKING_DURATION + 0.08);
      tl.to(truck.rightDoorPivot.rotation, { y: -2.05, duration: 0.48, ease: 'power2.out' }, PACKING_DURATION + 0.08);

      // Main packed box arcs into cargo bay
      tl.to(mainBox.group.position, { x: 4.2, z: -0.35, duration: 0.72, ease: 'power2.inOut' }, PACKING_DURATION + 0.45);
      tl.to(mainBox.group.position, { y: 1.92, duration: 0.34, ease: 'power2.out' }, PACKING_DURATION + 0.45);
      tl.to(mainBox.group.position, { y: 0.72, duration: 0.38, ease: 'bounce.out' }, PACKING_DURATION + 0.79);
      tl.call(
        () => {
          truck.cargoSlot.add(mainBox.group);
          mainBox.group.position.set(-0.42, 0.0, 0.42);
        },
        undefined,
        PACKING_DURATION + 1.22
      );

      // Companion sealed boxes enter cargo bay
      extraBoxes.forEach((eb, i) => {
        const st = PACKING_DURATION + 0.62 + i * 0.22;
        const slotX = i % 2 === 0 ? 0.44 : -0.4;
        const slotZ = i === 0 ? 0.35 : -0.45;
        tl.to(eb.group.position, { x: 4.6 + slotX, z: -0.82 + slotZ, duration: 0.62, ease: 'power2.inOut' }, st);
        tl.to(eb.group.position, { y: 1.85, duration: 0.28, ease: 'power2.out' }, st);
        tl.to(eb.group.position, { y: 0.72, duration: 0.32, ease: 'power2.in' }, st + 0.28);
        tl.call(
          () => {
            truck.cargoSlot.add(eb.group);
            eb.group.position.set(slotX, 0.0, slotZ);
          },
          undefined,
          st + 0.65
        );
      });

      // Rear cargo doors close securely
      tl.to(truck.leftDoorPivot.rotation, { y: 0, duration: 0.45, ease: 'power2.in' }, LOADING_END - 0.62);
      tl.to(truck.rightDoorPivot.rotation, { y: 0, duration: 0.45, ease: 'power2.in' }, LOADING_END - 0.62);

      // Headlights ignite right as loading finishes
      truck.headlightMats.forEach((m) => {
        tl.to(m, { emissiveIntensity: 2.6, duration: 0.32, ease: 'power2.out' }, LOADING_END - 0.16);
      });
      truck.headlightBeams.forEach((b) => {
        tl.to(b.material as THREE.MeshBasicMaterial, { opacity: 0.24, duration: 0.38, ease: 'power2.out' }, LOADING_END - 0.16);
      });

      // --- STEP 4 (5.6 -> 7.8s): TRUCK DEPARTURE ---
      tl.to(camPosProxy, { x: 10.6, y: 2.95, z: 4.0, duration: 0.65, ease: 'power2.inOut' }, LOADING_END);
      tl.to(lookProxy, { x: 4.6, y: 1.25, z: 1.6, duration: 0.65, ease: 'power2.inOut' }, LOADING_END);

      const driveProxy = { z: TRUCK_START_Z };
      tl.to(
        driveProxy,
        {
          z: TRUCK_END_Z,
          duration: 2.05,
          ease: 'power2.inOut',
          onUpdate: () => {
            truck.group.position.z = driveProxy.z;
            truckShadow.position.z = driveProxy.z;
            const rotX = (driveProxy.z - TRUCK_START_Z) / WHEEL_RADIUS;
            for (const w of truck.wheels) {
              w.rotation.x = rotX;
            }
          },
        },
        LOADING_END + 0.08
      );

      tl.to(camPosProxy, { x: 11.2, y: 3.1, z: TRUCK_END_Z + 4.8, duration: 2.05, ease: 'power2.inOut' }, LOADING_END + 0.08);
      tl.to(lookProxy, { x: 4.6, y: 1.32, z: TRUCK_END_Z + 0.4, duration: 2.05, ease: 'power2.inOut' }, LOADING_END + 0.08);
      tl.to(pMat, { opacity: 0.8, duration: 0.55, ease: 'power2.out' }, DEPARTURE_END - 0.55);

      tl.to({}, { duration: 0.05 }, DEPARTURE_END - 0.05);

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
        for (let i = 0; i < heroPlants.length; i++) {
          heroPlants[i].leavesGroup.rotation.z = Math.sin(elapsed * 1.45 + i * 1.1) * 0.032;
        }
        if (pMat.opacity > 0.05) {
          const posAttr = pGeo.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i < pCount; i++) {
            let py = posAttr.getY(i) + 0.008;
            if (py > 5.2) py = 0.6;
            posAttr.setY(i, py);
          }
          posAttr.needsUpdate = true;
        }
        camera.position.set(camPosProxy.x, camPosProxy.y, camPosProxy.z);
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
          if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
            const m = obj as THREE.Mesh;
            m.geometry?.dispose();
            const mat = m.material;
            if (Array.isArray(mat)) mat.forEach((mm) => mm.dispose());
            else mat?.dispose();
          }
        });
        disposableTextures.forEach((t) => t.dispose());
        renderer.dispose();
      };
    } catch {
      setWebglReady(false);
      setShowConfirmed(true);
      setProgress(1);
    }
  }, [heroSpecies, totalItems, startAtEnd]);

  // Combined progress across all 4 steps (Phase 1 occupies 0 -> 35%, Phase 2 occupies 35 -> 100%)
  const overallPct = Math.round(35 + progress * 65);

  return (
    <div className="fixed inset-0 z-[75] bg-[#F1F4EA] flex flex-col overflow-hidden safe-top safe-bottom">
      {/* 3D Packing / Loading / Departure Stage */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full pointer-events-none touch-pan-y"
        aria-label="3D plant packing, truck loading, and departure animation"
      />

      {(!webglReady || startAtEnd) && (
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(155deg, #F5F6EE 0%, #E4EFE5 52%, #CFE3D3 100%)',
          }}
        />
      )}

      {/* Top minimal glass brand bar */}
      <div className="relative z-10 px-4 sm:px-6 pt-4 flex items-start justify-between gap-3 pointer-events-none">
        <div className="pointer-events-auto glass-panel flex items-center gap-3 px-3.5 py-2 rounded-2xl">
          <img
            src="/assets/aistudio/Premium_RS_Landscaping_Logo_e2586ade.png"
            alt="RS Landscaping Services"
            className="w-8 h-8 object-contain rounded-lg bg-white/90 border border-white/80 p-0.5 shrink-0"
          />
          <div className="leading-tight">
            <p className="font-display text-sm font-bold text-[#174D35]">
              RS LANDSCAPING SERVICES
            </p>
            <p className="text-[11px] font-mono text-[#52665A]">
              Order {data.orderNumber}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close order confirmation"
          className="pointer-events-auto glass-panel p-2.5 rounded-2xl text-[#174D35] hover:bg-white/90 transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Live Step Narration Pill (Steps 2, 3, 4) */}
      {!showConfirmed && (
        <div className="relative z-10 mt-auto mb-5 px-4 flex justify-center pointer-events-none">
          <motion.div
            key={currentStage.badge}
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto glass-panel-strong w-full max-w-lg px-5 py-4 text-center rounded-2xl"
          >
            <p className="text-[10px] font-mono uppercase tracking-widest text-[#1B5C3B] font-semibold">
              {currentStage.badge} · {data.orderNumber}
            </p>
            <h2 className="mt-1 font-display text-lg sm:text-2xl font-bold text-[#143A28] tracking-tight">
              {currentStage.title}
            </h2>
            <p className="mt-0.5 text-xs text-[#4F6356]">{currentStage.subtitle}</p>

            <div className="mt-3 flex items-center gap-3">
              <div className="flex-1 h-1.5 rounded-full bg-[#DCE6DE] overflow-hidden">
                <div
                  className="h-full bg-[#143A28] transition-[width] duration-75"
                  style={{ width: `${overallPct}%` }}
                />
              </div>
              <button
                type="button"
                onClick={handleSkip}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#143A28] hover:underline whitespace-nowrap cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                Skip
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* FINAL ORDER CONFIRMATION CARD */}
      {showConfirmed && (
        <div className="relative z-20 mt-auto w-full px-3 sm:px-6 pb-6 flex justify-center overflow-y-auto scroll-y-touch max-h-[86dvh]">
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="w-full max-w-2xl glass-panel-strong rounded-3xl overflow-hidden"
          >
            {/* Green Glass Header with Animated Tick & Ripple */}
            <div className="bg-gradient-to-r from-[#174D35] to-[#258653] text-white px-5 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-center gap-3.5 relative overflow-hidden">
              <div className="relative w-12 h-12 rounded-full bg-white/15 border border-[#72B879]/60 flex items-center justify-center shrink-0">
                <span aria-hidden="true" className="glass-ripple absolute inset-0 rounded-full border-2 border-[#DDF2E2]/70" />
                <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
                  <motion.circle
                    cx="24"
                    cy="24"
                    r="20"
                    stroke="#7CE095"
                    strokeWidth="3"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.5, ease: 'easeOut' }}
                  />
                  <motion.path
                    d="M15 24.5L21 30.5L33.5 18"
                    stroke="#FFFFFF"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.4, delay: 0.3, ease: 'easeOut' }}
                  />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#B6E6C2]">
                  <span>Order ID: {data.orderNumber}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 font-bold text-white">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#7CE095]" />
                    STATUS: CONFIRMED
                  </span>
                </div>
                <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight mt-0.5 leading-snug">
                  THANK YOU FOR CHOOSING RS LANDSCAPING SERVICES
                </h2>
                <p className="text-xs text-[#D7ECDC] mt-0.5">
                  Customer: {data.companyName || data.customerName} · Your plants are on their way!
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-6 space-y-4">
              {/* Key Confirmation Summary Metrics */}
              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div className="bg-white border border-[#DCE6DE] rounded-xl p-3">
                  <p className="text-[#5B6D62]">Order ID</p>
                  <p className="font-mono font-semibold text-[#142019] mt-0.5 truncate">
                    {data.orderNumber}
                  </p>
                </div>
                <div className="bg-white border border-[#DCE6DE] rounded-xl p-3">
                  <p className="text-[#5B6D62]">Customer</p>
                  <p className="font-semibold text-[#142019] mt-0.5 truncate">
                    {data.customerName}
                  </p>
                </div>
                <div className="bg-white border border-[#DCE6DE] rounded-xl p-3">
                  <p className="text-[#5B6D62]">Final Amount</p>
                  <p className="font-mono font-bold text-[#143A28] mt-0.5 tabular-nums">
                    {data.totalAmount > 0
                      ? formatCurrency(data.totalAmount, data.currencySymbol)
                      : 'Quote'}
                  </p>
                </div>
              </div>

              {/* Ordered Items */}
              <div className="bg-white border border-[#DCE6DE] rounded-xl overflow-hidden">
                <div className="px-4 py-2 bg-[#F2F7F3] border-b border-[#DCE6DE] flex items-center justify-between text-xs font-semibold text-[#143A28]">
                  <span className="inline-flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5" />
                    Ordered Items ({totalItems})
                  </span>
                  <span className="font-mono text-[11px]">{data.paymentStatus}</span>
                </div>
                <div className="max-h-28 overflow-y-auto divide-y divide-[#EEF3EF]">
                  {data.items.map((it, idx) => (
                    <div
                      key={`${it.name}-${idx}`}
                      className="px-4 py-2 flex items-center justify-between gap-3 text-xs"
                    >
                      <span className="text-[#142019] truncate">
                        {it.quantity}× {it.name}
                        {it.variantLabel ? ` (${it.variantLabel})` : ''}
                      </span>
                      <span className="font-mono font-semibold text-[#143A28] tabular-nums shrink-0">
                        {it.priceOnRequest
                          ? 'Quote'
                          : formatCurrency(it.total, data.currencySymbol)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Delivery & Payment */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-white border border-[#DCE6DE] rounded-xl p-3 flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[#143A28] shrink-0 mt-0.5" />
                  <p className="text-[#142019] leading-snug">
                    {data.deliveryAddress}, {data.city} — {data.pincode}
                  </p>
                </div>
                <div className="bg-white border border-[#DCE6DE] rounded-xl p-3 flex items-start gap-2">
                  <Truck className="w-4 h-4 text-[#143A28] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="font-medium text-[#142019]">{data.paymentMethod}</p>
                    <p className="text-[#5B6D62] mt-0.5">
                      Delivery:{' '}
                      {data.deliveryFee === 0
                        ? 'FREE'
                        : formatCurrency(data.deliveryFee, data.currencySymbol)}
                    </p>
                  </div>
                </div>
              </div>

              {isCashfree && (
                <p className="text-[11px] text-[#143A28] bg-[#EDF5EF] border border-[#CFE0D2] rounded-lg px-3 py-2">
                  Cashfree verification pending gateway activation. No amount has been charged yet.
                </p>
              )}

              {/* Receipt Print & PDF Controls */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => printThermalReceipt80mm(data)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#143A28] text-white text-xs font-semibold hover:bg-[#1B4D36] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print 80mm
                </button>
                <button
                  type="button"
                  onClick={() => printA4Invoice(data)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#143A28] bg-white text-[#143A28] text-xs font-semibold hover:bg-[#F2F7F3] cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  A4 Invoice
                </button>
                <button
                  type="button"
                  onClick={() => downloadThermalPdf(data)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#E9F1EB] text-[#143A28] text-xs font-semibold hover:bg-[#DCE9DF] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Thermal PDF
                </button>
                <button
                  type="button"
                  onClick={() => downloadA4InvoicePdf(data)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#E9F1EB] text-[#143A28] text-xs font-semibold hover:bg-[#DCE9DF] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  A4 PDF
                </button>
              </div>

              {/* Replay, WhatsApp & Close */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={onReplayFull}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#C9DACA] bg-white text-xs sm:text-sm font-semibold text-[#143A28] hover:bg-[#F2F7F3] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Replay Animation
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  {data.whatsappNumber && (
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
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#1F6A44] text-white text-xs sm:text-sm font-semibold hover:bg-[#143A28]"
                    >
                      <MessageCircle className="w-4 h-4" />
                      WhatsApp
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-lg bg-[#E9F1EB] text-[#143A28] text-xs sm:text-sm font-semibold hover:bg-[#DCE9DF] cursor-pointer"
                  >
                    Continue Shopping
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

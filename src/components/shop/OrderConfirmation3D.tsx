import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import gsap from 'gsap';
import {
  CheckCircle2,
  MapPin,
  MessageCircle,
  Package,
  RotateCcw,
  SkipForward,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import { PaymentMethod } from '../../types/crm';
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

export interface OrderedLineSnapshot {
  name: string;
  quantity: number;
  variantLabel?: string;
  unitPrice: number;
  total: number;
  priceOnRequest: boolean;
  itemType: 'Plant' | 'Product';
}

export interface PlacedOrderReceipt {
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
  items: OrderedLineSnapshot[];
}

interface OrderConfirmation3DProps {
  order: PlacedOrderReceipt;
  currencySymbol: string;
  whatsappNumber: string;
  onClose: () => void;
}

interface SceneCopy {
  step: number;
  label: string;
  title: string;
  subtitle: string;
}

const SCENE_TIMELINE_COPY: SceneCopy[] = [
  {
    step: 1,
    label: 'Scene 1 · Order Placed',
    title: 'YOUR ORDER IS RECEIVED!',
    subtitle: 'Thank you for choosing RS Landscaping Services.',
  },
  {
    step: 2,
    label: 'Scene 2 · Plant Selection',
    title: 'SELECTING YOUR PLANTS',
    subtitle: 'Fresh specimens hand-picked from our nursery benches.',
  },
  {
    step: 3,
    label: 'Scene 3 · Plant Packaging',
    title: 'YOUR PLANTS ARE BEING PACKED',
    subtitle: 'Protective collars, cushioned crates & RS green tape seal.',
  },
  {
    step: 4,
    label: 'Scene 4 · Loading Truck',
    title: 'YOUR PLANTS ARE READY TO GO!',
    subtitle: 'Carefully loaded inside our RS Landscaping delivery van.',
  },
  {
    step: 5,
    label: 'Scene 5 · Departure',
    title: 'ORDER DISPATCHED!',
    subtitle: 'Headlights on — leaving the nursery for your doorstep.',
  },
  {
    step: 6,
    label: 'Scene 6 · Confirmed',
    title: 'ORDER CONFIRMED!',
    subtitle: 'Your plants are on their way!',
  },
];

const NURSERY_SHOWCASE_SPECIES = [
  'Monstera',
  'Schefflera',
  'Spider Plant',
  'Dracaena',
  'Croton',
  'Pothos',
  'Tulasi',
  'Jasmine',
  'Rose Plants',
  'Nandi Vardhanam',
  'Mahabilvam',
];

const TOTAL_DURATION = 14.4;
const TRUCK_START_Z = 0.2;
const TRUCK_END_Z = 15.8;
const WHEEL_RADIUS = 0.42;

export function OrderConfirmation3D({
  order,
  currencySymbol,
  whatsappNumber,
  onClose,
}: OrderConfirmation3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [webglReady, setWebglReady] = useState(true);
  const [showSummaryCard, setShowSummaryCard] = useState(false);

  const heroSpecies = useMemo(() => {
    const names = order.items.map((it) => it.name).filter(Boolean);
    return names.length > 0 ? names.slice(0, 6) : ['Monstera'];
  }, [order.items]);

  const currentScene = SCENE_TIMELINE_COPY[sceneIndex] ?? SCENE_TIMELINE_COPY[0];
  const isCashfree = order.paymentMethod === 'Cashfree Online (UPI / Card / NetBanking)';

  const handleReplay = () => {
    setShowSummaryCard(false);
    setSceneIndex(0);
    setProgress(0);
    if (timelineRef.current) {
      timelineRef.current.restart(true);
    }
  };

  const handleSkipToEnd = () => {
    if (timelineRef.current) {
      timelineRef.current.progress(1);
    }
    setSceneIndex(5);
    setProgress(1);
    setShowSummaryCard(true);
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Renderer creation with WebGL fallback guard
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
        setSceneIndex(5);
        setProgress(1);
        setShowSummaryCard(true);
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

      const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.shadowMap.enabled = !isSoftwareGl;
      if (!isSoftwareGl) {
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;
      const maxAniso = isSoftwareGl ? 1 : Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

      // Scene & cream/light-green studio atmosphere
      const scene = new THREE.Scene();
      const skyHex = 0xf1f4ea;
      scene.background = new THREE.Color(skyHex);
      scene.fog = new THREE.Fog(skyHex, 18, 52);

      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 110);
      const lookTarget = new THREE.Vector3(-4.2, 1.0, -1.8);
      camera.position.set(-8.8, 4.4, 5.2);
      camera.lookAt(lookTarget);

      // Studio PMREM reflections via RoomEnvironment
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      scene.environmentIntensity = 0.72;

      // Soft natural sunlight rig
      const hemiLight = new THREE.HemisphereLight(0xe6f2ff, 0xc9d4ba, 0.9);
      hemiLight.position.set(0, 18, 0);
      scene.add(hemiLight);

      const sunKey = new THREE.DirectionalLight(0xfff4dc, 2.25);
      sunKey.position.set(10, 16, 12);
      if (!isSoftwareGl) {
        sunKey.castShadow = true;
        sunKey.shadow.mapSize.set(2048, 2048);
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

      const rimLight = new THREE.DirectionalLight(0xd9f0dc, 0.75);
      rimLight.position.set(-12, 8, -10);
      scene.add(rimLight);

      // Textures
      const truckSideTex = createTruckSideLogoTexture(maxAniso);
      const boxLogoTex = createBoxLogoTexture(maxAniso);
      const woodTex = createWoodTableTexture(maxAniso);
      const roadTex = createRoadTexture(maxAniso);
      const shadowTex = createContactShadowTexture();
      const particleTex = createParticleTexture();

      // Track disposable assets
      const disposableTextures: THREE.Texture[] = [
        envTex,
        truckSideTex,
        boxLogoTex,
        woodTex,
        roadTex,
        shadowTex,
        particleTex,
      ];

      // Main ground plane
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(90, 90),
        new THREE.MeshStandardMaterial({ color: 0xe6ece0, roughness: 0.94, metalness: 0.0 })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
      scene.add(ground);

      // Subtle garden lawn strips flanking the road
      const lawnMat = new THREE.MeshStandardMaterial({ color: 0xd1e1c4, roughness: 0.96 });
      const lawnLeft = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.02, 46), lawnMat);
      lawnLeft.position.set(-2.6, 0.01, 10);
      lawnLeft.receiveShadow = true;
      scene.add(lawnLeft);

      const lawnRight = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.02, 46), lawnMat);
      lawnRight.position.set(10.0, 0.01, 10);
      lawnRight.receiveShadow = true;
      scene.add(lawnRight);

      // Miniature wooden nursery deck (left/back)
      const deckMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.76 });
      const deck = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.14, 5.4), deckMat);
      deck.position.set(-5.2, 0.07, -2.2);
      deck.receiveShadow = true;
      deck.castShadow = true;
      scene.add(deck);

      // Stone border trim around deck
      const trimMat = new THREE.MeshStandardMaterial({ color: 0xd8d3c6, roughness: 0.85 });
      const deckTrim = new THREE.Mesh(new THREE.BoxGeometry(6.62, 0.08, 5.62), trimMat);
      deckTrim.position.set(-5.2, 0.04, -2.2);
      deckTrim.receiveShadow = true;
      scene.add(deckTrim);

      // Central selection plinth (Scene 2)
      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(1.55, 1.65, 0.08, 32),
        new THREE.MeshStandardMaterial({ color: 0xf4f2eb, roughness: 0.65 })
      );
      plinth.position.set(-1.6, 0.04, -0.6);
      plinth.receiveShadow = true;
      scene.add(plinth);

      // Departure Road running along +Z
      const road = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2, 50),
        new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.86, metalness: 0.02 })
      );
      road.rotation.x = -Math.PI / 2;
      road.position.set(4.6, 0.025, 12);
      road.receiveShadow = true;
      scene.add(road);

      // Road curb stones
      const curbMat = new THREE.MeshStandardMaterial({ color: 0xcbc7b9, roughness: 0.88 });
      for (const cx of [2.42, 6.78]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 50), curbMat);
        curb.position.set(cx, 0.05, 12);
        curb.receiveShadow = true;
        scene.add(curb);
      }

      // Soft contact shadow discs under key zones
      const addContactShadow = (x: number, y: number, z: number, sx: number, sz: number) => {
        const disc = new THREE.Mesh(
          new THREE.PlaneGeometry(sx, sz),
          new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.6 })
        );
        disc.rotation.x = -Math.PI / 2;
        disc.position.set(x, y, z);
        scene.add(disc);
        return disc;
      };
      addContactShadow(0.4, 0.028, -1.8, 3.8, 2.5);
      const truckShadow = addContactShadow(4.6, 0.032, TRUCK_START_Z, 3.4, 6.2);

      // Scene 1 ambient nursery display plants (full species lineup along back/left deck)
      const ambientPlants: THREE.Group[] = [];
      NURSERY_SHOWCASE_SPECIES.forEach((spName, idx) => {
        const built = buildPottedPlant(spName, idx);
        const row = Math.floor(idx / 4);
        const col = idx % 4;
        const px = -7.3 + col * 1.38 + (row % 2) * 0.25;
        const pz = -4.1 + row * 1.45;
        built.group.position.set(px, 0.14, pz);
        built.group.scale.setScalar(0.82 + (idx % 3) * 0.08);
        built.group.rotation.y = (idx * 1.1) % (Math.PI * 2);
        scene.add(built.group);
        ambientPlants.push(built.leavesGroup);
      });

      // Hero ordered plants (driven by real order.items!)
      const heroCount = Math.max(1, Math.min(heroSpecies.length, 5));
      const heroPlants = heroSpecies.slice(0, heroCount).map((name, idx) => {
        const built = buildPottedPlant(name, idx + 1);
        const homeX = -4.8 + (idx % 3) * 1.15;
        const homeZ = -0.35 - Math.floor(idx / 3) * 1.0;
        built.group.position.set(homeX, 0.14, homeZ);
        built.group.scale.setScalar(0.92);
        scene.add(built.group);
        return {
          ...built,
          name,
          homePos: new THREE.Vector3(homeX, 0.14, homeZ),
        };
      });

      // Oak Packing Station Table
      const table = buildPackingTable(woodTex);
      table.position.set(0.4, 0, -1.8);
      scene.add(table);

      // Worker hands (appear over packing table in Scene 3)
      const workerHands = buildWorkerHands();
      workerHands.position.set(0.4, 2.2, -1.2);
      scene.add(workerHands);

      // Branded RS cardboard boxes (one hero box packed live + stacked companion boxes)
      const mainBox = buildCardboardBox(boxLogoTex);
      mainBox.group.position.set(0.4, 1.12, -1.8);
      scene.add(mainBox.group);

      const extraBoxCount = Math.min(Math.max(order.itemCount - 1, 1), 3);
      const extraBoxes = Array.from({ length: extraBoxCount }, (_, idx) => {
        const b = buildCardboardBox(boxLogoTex);
        // Pre-closed stacked boxes beside the table ready to load
        b.flaps.forEach((f) => {
          f.rotation.x = 0;
          f.rotation.z = 0;
        });
        b.tapeSeal.visible = true;
        b.tapeSeal.scale.set(1, 1, 1);
        b.group.scale.setScalar(0.86);
        b.group.position.set(1.42, 1.12, -2.02 + idx * 0.04);
        b.group.visible = idx === 0;
        if (idx > 0) {
          b.group.position.set(1.48 - idx * 0.2, 0.02, -0.7 - idx * 0.65);
          b.group.visible = true;
        }
        scene.add(b.group);
        return b;
      });

      // White & Green RS Delivery Truck
      const truck = buildDeliveryTruck(truckSideTex);
      truck.group.position.set(4.6, 0, TRUCK_START_Z);
      scene.add(truck.group);

      // Roadside trees framing the departure avenue
      const treeSpots: [number, number][] = [
        [1.45, 3.5],
        [7.75, 4.0],
        [1.55, 8.8],
        [7.65, 9.4],
        [1.4, 14.2],
        [7.8, 15.0],
        [1.55, 20.0],
        [7.65, 20.8],
        [1.45, 25.8],
        [7.75, 26.2],
        [7.8, -3.4],
        [-8.3, -4.4],
      ];
      treeSpots.forEach(([tx, tz], i) => {
        const tr = buildRoadsideTree(i);
        tr.position.set(tx, 0, tz);
        tr.scale.setScalar(0.85 + (i % 3) * 0.16);
        scene.add(tr);
      });

      // Subtle celebration leaf-gold dust particles (revealed in Scene 6)
      const pCount = 85;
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
        pPositions[i * 3 + 1] = 0.6 + Math.random() * 4.5;
        pPositions[i * 3 + 2] = TRUCK_END_Z + (Math.random() - 0.5) * 8;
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

      // Compile shaders once on hardware WebGL
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // Reusable temp objects to avoid per-frame GC
      const camPosProxy = { x: -8.8, y: 4.4, z: 5.2 };
      const lookProxy = { x: -4.2, y: 1.0, z: -1.8 };
      const leadPlant = heroPlants[0];
      const sceneBucketRef = { current: 0 };
      const summaryShownRef = { current: false };

      // Build the 6-scene GSAP Timeline (~14.4s)
      const tl = gsap.timeline({
        paused: false,
        onUpdate: () => {
          const p = tl.progress();
          setProgress(p);
          const t = tl.time();
          const idx =
            t < 2.2 ? 0 : t < 4.8 ? 1 : t < 7.6 ? 2 : t < 10.6 ? 3 : t < 13.4 ? 4 : 5;
          if (idx !== sceneBucketRef.current) {
            sceneBucketRef.current = idx;
            setSceneIndex(idx);
          }
          if (idx === 5 && !summaryShownRef.current) {
            summaryShownRef.current = true;
            setShowSummaryCard(true);
          } else if (idx < 5 && summaryShownRef.current) {
            summaryShownRef.current = false;
            setShowSummaryCard(false);
          }
        },
        onComplete: () => {
          setSceneIndex(5);
          setProgress(1);
          setShowSummaryCard(true);
        },
      });

      // Reset callback on replay
      tl.eventCallback('onStart', () => {
        sceneBucketRef.current = 0;
        summaryShownRef.current = false;
        // Re-parent hero plant & boxes back to world if moved into cargo/box
        if (leadPlant.group.parent !== scene) {
          scene.add(leadPlant.group);
        }
        heroPlants.forEach((hp) => {
          hp.group.visible = true;
          hp.group.position.copy(hp.homePos);
          hp.group.scale.setScalar(0.92);
          hp.collarMesh.visible = false;
          hp.collarMesh.scale.set(0.01, 0.01, 0.01);
        });

        if (mainBox.group.parent !== scene) {
          scene.add(mainBox.group);
        }
        mainBox.group.position.set(0.4, 1.12, -1.8);
        mainBox.group.scale.setScalar(1);
        mainBox.flaps[0].rotation.x = 1.9;
        mainBox.flaps[1].rotation.x = -1.9;
        mainBox.flaps[2].rotation.z = 1.95;
        mainBox.flaps[3].rotation.z = -1.95;
        mainBox.tapeSeal.visible = false;
        mainBox.tapeSeal.scale.set(1, 1, 0.01);

        extraBoxes.forEach((eb, i) => {
          if (eb.group.parent !== scene) scene.add(eb.group);
          eb.group.scale.setScalar(0.86);
          if (i === 0) {
            eb.group.position.set(1.42, 1.12, -2.02);
          } else {
            eb.group.position.set(1.48 - i * 0.2, 0.02, -0.7 - i * 0.65);
          }
          eb.group.visible = true;
        });

        truck.group.position.set(4.6, 0, TRUCK_START_Z);
        truckShadow.position.set(4.6, 0.032, TRUCK_START_Z);
        truck.leftDoorPivot.rotation.y = 0;
        truck.rightDoorPivot.rotation.y = 0;
        truck.wheels.forEach((w) => (w.rotation.x = 0));
        truck.headlightMats.forEach((m) => (m.emissiveIntensity = 0.05));
        truck.headlightBeams.forEach((b) => {
          (b.material as THREE.MeshBasicMaterial).opacity = 0;
        });
        pMat.opacity = 0;
        workerHands.visible = false;
      });

      // --- SCENE 1 (0.0 -> 2.2s): ORDER PLACED — Miniature Nursery Overview ---
      tl.to(camPosProxy, { x: -6.4, y: 3.4, z: 4.5, duration: 2.2, ease: 'power2.inOut' }, 0);
      tl.to(lookProxy, { x: -4.6, y: 0.9, z: -1.8, duration: 2.2, ease: 'power2.inOut' }, 0);

      // --- SCENE 2 (2.2 -> 4.8s): PLANT SELECTION — Ordered plants glide to central plinth ---
      tl.to(camPosProxy, { x: -2.2, y: 2.8, z: 4.2, duration: 2.2, ease: 'power2.inOut' }, 2.2);
      tl.to(lookProxy, { x: -1.6, y: 0.85, z: -0.6, duration: 2.2, ease: 'power2.inOut' }, 2.2);

      heroPlants.forEach((hp, i) => {
        const angle = (i / heroPlants.length) * Math.PI * 2 - 0.5;
        const radius = heroPlants.length === 1 ? 0 : 0.72;
        const tx = -1.6 + Math.cos(angle) * radius;
        const tz = -0.6 + Math.sin(angle) * radius;
        const startT = 2.35 + i * 0.22;
        tl.to(
          hp.group.position,
          { x: tx, z: tz, duration: 1.05, ease: 'power2.out' },
          startT
        );
        tl.to(
          hp.group.position,
          { y: 0.55, duration: 0.42, ease: 'power2.out', yoyo: true, repeat: 1 },
          startT
        );
      });

      // --- SCENE 3 (4.8 -> 7.6s): PLANT PACKAGING — Table, hands, collar, box flaps & RS tape ---
      tl.to(camPosProxy, { x: 0.5, y: 3.05, z: 2.15, duration: 1.2, ease: 'power2.inOut' }, 4.8);
      tl.to(lookProxy, { x: 0.4, y: 1.38, z: -1.8, duration: 1.2, ease: 'power2.inOut' }, 4.8);

      // Lead plant moves onto table right above open box
      tl.to(
        leadPlant.group.position,
        { x: 0.4, y: 1.85, z: -1.8, duration: 0.75, ease: 'power2.inOut' },
        4.9
      );

      // Worker hands glide in & pick up pot
      tl.set(workerHands, { visible: true }, 5.1);
      tl.fromTo(
        workerHands.position,
        { x: 0.4, y: 2.55, z: -1.0 },
        { x: 0.4, y: 2.05, z: -1.78, duration: 0.45, ease: 'power2.out' },
        5.1
      );

      // Protective tissue collar wraps around pot
      tl.set(leadPlant.collarMesh, { visible: true }, 5.55);
      tl.to(
        leadPlant.collarMesh.scale,
        { x: 1, y: 1, z: 1, duration: 0.42, ease: 'back.out(1.6)' },
        5.55
      );

      // Lower plant gently inside box & tuck slightly so flaps close cleanly
      tl.to(
        leadPlant.group.position,
        { y: 1.15, duration: 0.55, ease: 'power2.inOut' },
        5.95
      );
      tl.to(
        leadPlant.group.scale,
        { x: 0.56, y: 0.54, z: 0.56, duration: 0.45, ease: 'power2.inOut' },
        5.95
      );
      tl.to(
        workerHands.position,
        { y: 1.65, duration: 0.5, ease: 'power2.inOut' },
        5.95
      );
      // Hands withdraw
      tl.to(workerHands.position, { y: 2.8, z: -0.9, duration: 0.45, ease: 'power2.in' }, 6.42);
      tl.set(workerHands, { visible: false }, 6.88);

      // 4 Cardboard box flaps fold shut
      tl.to(mainBox.flaps[0].rotation, { x: 0, duration: 0.45, ease: 'power2.inOut' }, 6.52);
      tl.to(mainBox.flaps[1].rotation, { x: 0, duration: 0.45, ease: 'power2.inOut' }, 6.52);
      tl.to(mainBox.flaps[2].rotation, { z: 0, duration: 0.42, ease: 'power2.inOut' }, 6.72);
      tl.to(mainBox.flaps[3].rotation, { z: 0, duration: 0.42, ease: 'power2.inOut' }, 6.72);

      // RS forest-green tape seal sweeps across the top seam
      tl.set(mainBox.tapeSeal, { visible: true }, 7.02);
      tl.to(mainBox.tapeSeal.scale, { z: 1, duration: 0.48, ease: 'power3.out' }, 7.02);

      // Hide lead plant inside box right as lid closes cleanly
      tl.set(leadPlant.group, { visible: false }, 6.96);

      // --- SCENE 4 (7.6 -> 10.6s): LOADING INTO DELIVERY TRUCK ---
      tl.to(camPosProxy, { x: 1.1, y: 3.15, z: -4.9, duration: 1.25, ease: 'power2.inOut' }, 7.6);
      tl.to(lookProxy, { x: 4.3, y: 1.35, z: -1.1, duration: 1.25, ease: 'power2.inOut' }, 7.6);

      // Rear hinged doors swing wide open outward rearwards (-Z)
      tl.to(truck.leftDoorPivot.rotation, { y: 2.05, duration: 0.65, ease: 'power2.out' }, 7.75);
      tl.to(truck.rightDoorPivot.rotation, { y: -2.05, duration: 0.65, ease: 'power2.out' }, 7.75);

      // Main packed box arcs into cargo bay
      tl.to(
        mainBox.group.position,
        { x: 4.2, z: -0.35, duration: 0.9, ease: 'power2.inOut' },
        8.25
      );
      tl.to(
        mainBox.group.position,
        { y: 1.95, duration: 0.42, ease: 'power2.out' },
        8.25
      );
      tl.to(
        mainBox.group.position,
        { y: 0.72, duration: 0.45, ease: 'bounce.out' },
        8.67
      );
      tl.call(
        () => {
          truck.cargoSlot.add(mainBox.group);
          mainBox.group.position.set(-0.42, 0.0, 0.42);
        },
        undefined,
        9.18
      );

      // Extra sealed boxes load inside right alongside
      extraBoxes.forEach((eb, i) => {
        const startT = 8.45 + i * 0.25;
        const slotX = i % 2 === 0 ? 0.44 : -0.4;
        const slotZ = i === 0 ? 0.35 : -0.45;
        tl.to(
          eb.group.position,
          { x: 4.6 + slotX, z: -0.82 + slotZ, duration: 0.78, ease: 'power2.inOut' },
          startT
        );
        tl.to(eb.group.position, { y: 1.85, duration: 0.36, ease: 'power2.out' }, startT);
        tl.to(eb.group.position, { y: 0.72, duration: 0.4, ease: 'power2.in' }, startT + 0.36);
        tl.call(
          () => {
            truck.cargoSlot.add(eb.group);
            eb.group.position.set(slotX, 0.0, slotZ);
          },
          undefined,
          startT + 0.8
        );
      });

      // Rear doors close cleanly once cargo is loaded
      tl.to(truck.leftDoorPivot.rotation, { y: 0, duration: 0.58, ease: 'power2.in' }, 9.95);
      tl.to(truck.rightDoorPivot.rotation, { y: 0, duration: 0.58, ease: 'power2.in' }, 9.95);

      // --- SCENE 5 (10.6 -> 13.4s): DELIVERY DEPARTURE — Headlights on & driving down road ---
      tl.to(camPosProxy, { x: 10.6, y: 2.95, z: 4.2, duration: 1.0, ease: 'power2.inOut' }, 10.6);
      tl.to(lookProxy, { x: 4.6, y: 1.25, z: 1.6, duration: 1.0, ease: 'power2.inOut' }, 10.6);

      // Headlights ignite + beam cones fade in
      truck.headlightMats.forEach((m) => {
        tl.to(m, { emissiveIntensity: 2.6, duration: 0.4, ease: 'power2.out' }, 10.65);
      });
      truck.headlightBeams.forEach((b) => {
        tl.to(
          b.material as THREE.MeshBasicMaterial,
          { opacity: 0.22, duration: 0.5, ease: 'power2.out' },
          10.65
        );
      });

      // Truck drives smoothly forward along +Z with proportional wheel rotation
      const driveProxy = { z: TRUCK_START_Z };
      tl.to(
        driveProxy,
        {
          z: TRUCK_END_Z,
          duration: 2.65,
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
        10.75
      );

      // Camera tracks smoothly alongside truck showing RS Landscaping logo panel
      tl.to(
        camPosProxy,
        { x: 11.4, y: 3.1, z: TRUCK_END_Z + 4.8, duration: 2.65, ease: 'power2.inOut' },
        10.75
      );
      tl.to(
        lookProxy,
        { x: 4.6, y: 1.35, z: TRUCK_END_Z + 0.4, duration: 2.65, ease: 'power2.inOut' },
        10.75
      );

      // --- SCENE 6 (13.4 -> 14.4s): ORDER CONFIRMATION — Hero settle & celebration particles ---
      tl.to(
        camPosProxy,
        { x: 10.0, y: 3.2, z: TRUCK_END_Z + 6.4, duration: 1.0, ease: 'power2.out' },
        13.4
      );
      tl.to(
        lookProxy,
        { x: 4.6, y: 1.05, z: TRUCK_END_Z, duration: 1.0, ease: 'power2.out' },
        13.4
      );
      tl.to(pMat, { opacity: 0.85, duration: 0.75, ease: 'power2.out' }, 13.35);

      // Ensure total timeline duration reaches ~14.4s
      tl.to({}, { duration: 0.1 }, TOTAL_DURATION - 0.1);

      timelineRef.current = tl;

      // Render loop with gentle leaf sway, particle drift, and software-GL pacing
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
        const elapsed = clock.getElapsedTime();

        // Subtle organic leaf breeze on nursery & hero plants
        for (let i = 0; i < ambientPlants.length; i++) {
          ambientPlants[i].rotation.z = Math.sin(elapsed * 1.15 + i * 0.7) * 0.028;
        }
        for (let i = 0; i < heroPlants.length; i++) {
          heroPlants[i].leavesGroup.rotation.z = Math.sin(elapsed * 1.45 + i * 1.1) * 0.035;
        }

        // Gentle upward float of Scene 6 particles
        if (pMat.opacity > 0.05) {
          const posAttr = pGeo.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i < pCount; i++) {
            let py = posAttr.getY(i) + 0.008;
            if (py > 5.4) py = 0.6;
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
        timelineRef.current = null;
        pmrem.dispose();
        scene.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
            const mesh = obj as THREE.Mesh;
            mesh.geometry?.dispose();
            const mat = mesh.material;
            if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
            else mat?.dispose();
          }
        });
        disposableTextures.forEach((t) => t.dispose());
        renderer.dispose();
      };
    } catch {
      setWebglReady(false);
      setSceneIndex(5);
      setProgress(1);
      setShowSummaryCard(true);
    }
  }, [heroSpecies, order.itemCount]);

  return (
    <div className="fixed inset-0 z-[70] bg-[#F1F4EA] flex flex-col overflow-hidden safe-top safe-bottom">
      {/* Full-viewport Three.js WebGL Stage (zero backdrop-blur overlays) */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full pointer-events-none touch-pan-y"
        aria-label="3D plant order fulfillment and delivery animation"
      />

      {/* Fallback calm botanical gradient if WebGL is unavailable */}
      {!webglReady && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(155deg, #F5F6EE 0%, #E4EFE5 52%, #CFE3D3 100%)',
          }}
        />
      )}

      {/* Top Brand Header Bar */}
      <div className="relative z-10 px-4 sm:px-7 pt-4 sm:pt-5 flex items-start justify-between gap-3 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-3 bg-[#FBFBF7]/95 border border-[#D4E0D6] rounded-xl px-3.5 py-2 shadow-sm">
          <img
            src="/assets/aistudio/Premium_RS_Landscaping_Logo_e2586ade.png"
            alt="RS Landscaping Services"
            className="w-9 h-9 object-contain rounded-md bg-white border border-[#E5ECE6] p-0.5 shrink-0"
          />
          <div className="leading-tight">
            <p className="font-display text-sm sm:text-base font-bold text-[#143A28] tracking-tight">
              RS LANDSCAPING SERVICES
            </p>
            <p className="text-[11px] text-[#556B5E]">Bringing Nature Closer to You.</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close order confirmation"
          className="pointer-events-auto p-2.5 rounded-xl bg-[#FBFBF7]/95 border border-[#D4E0D6] text-[#143A28] hover:bg-white shadow-sm cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Live Scene Headline Overlay (Scenes 1–5) */}
      {!showSummaryCard && (
        <div className="relative z-10 mt-auto mb-4 sm:mb-7 px-4 sm:px-7 flex flex-col items-center pointer-events-none">
          <motion.div
            key={currentScene.step}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="w-full max-w-xl bg-[#FBFBF7]/95 border border-[#D4E0D6] rounded-2xl px-5 py-4 shadow-lg text-center pointer-events-auto"
          >
            <p className="text-[11px] font-mono uppercase tracking-widest text-[#1B5C3B] font-semibold">
              {currentScene.label} · {order.orderNumber}
            </p>
            <h2 className="mt-1 font-display text-xl sm:text-2xl font-bold text-[#143A28] tracking-tight">
              {currentScene.title}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#4F6356]">{currentScene.subtitle}</p>

            {/* Scene 1 subtle order-received notification */}
            {sceneIndex === 0 && (
              <div className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E7F2EA] text-[#143A28] text-[11px] font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'} queued for dispatch
              </div>
            )}

            {/* Scene 2 ordered plants badge strip */}
            {sceneIndex === 1 && (
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
                {order.items.slice(0, 4).map((it, idx) => (
                  <span
                    key={`${it.name}-${idx}`}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EDF5EF] border border-[#CFE0D3] text-[11px] font-medium text-[#143A28]"
                  >
                    <Package className="w-3 h-3" />
                    {it.quantity}× {it.name}
                  </span>
                ))}
                {order.items.length > 4 && (
                  <span className="text-[11px] font-medium text-[#556B5E]">
                    +{order.items.length - 4} more
                  </span>
                )}
              </div>
            )}

            {/* Progress track + playback controls */}
            <div className="mt-4 flex items-center gap-3">
              <div className="flex-1 h-1.5 rounded-full bg-[#DCE6DE] overflow-hidden">
                <div
                  className="h-full bg-[#143A28] transition-[width] duration-75"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>
              <button
                type="button"
                onClick={handleSkipToEnd}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#143A28] hover:underline whitespace-nowrap cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                Skip
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* SCENE 6: ORDER CONFIRMATION SUMMARY CARD */}
      {showSummaryCard && (
        <div className="relative z-20 mt-auto w-full px-3 sm:px-6 pb-6 flex justify-center overflow-y-auto scroll-y-touch max-h-[82dvh]">
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="w-full max-w-2xl bg-[#FBFBF7]/95 border border-[#C9DACA] rounded-2xl shadow-2xl overflow-hidden"
          >
            {/* Top green header with animated SVG checkmark */}
            <div className="bg-[#143A28] text-white px-5 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-center gap-3.5">
              <div className="w-12 h-12 rounded-full bg-[#1E593B] border border-[#6CC282]/50 flex items-center justify-center shrink-0">
                <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
                  <motion.circle
                    cx="24"
                    cy="24"
                    r="20"
                    stroke="#7CE095"
                    strokeWidth="3"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.55, ease: 'easeOut' }}
                  />
                  <motion.path
                    d="M15 24.5L21 30.5L33.5 18"
                    stroke="#FFFFFF"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.45, delay: 0.35, ease: 'easeOut' }}
                  />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono uppercase tracking-wider text-[#B6E6C2]">
                    <Sparkles className="w-3.5 h-3.5" />
                    {order.orderType} · {order.orderNumber}
                  </span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight mt-0.5">
                  ORDER CONFIRMED!
                </h2>
                <p className="text-xs sm:text-sm text-[#D7ECDC]">
                  Your plants are on their way, {order.companyName || order.customerName}!
                </p>
              </div>
            </div>

            {/* Real Order Details */}
            <div className="p-4 sm:p-6 space-y-4">
              {/* Actual Ordered Items */}
              <div className="bg-white border border-[#DCE6DE] rounded-xl overflow-hidden">
                <div className="px-4 py-2 bg-[#F2F7F3] border-b border-[#DCE6DE] flex items-center justify-between text-xs font-semibold text-[#143A28]">
                  <span className="inline-flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5" />
                    Ordered Plants & Products ({order.itemCount})
                  </span>
                  <span className="font-mono tabular-nums">
                    {order.totalAmount > 0
                      ? formatCurrency(order.totalAmount, currencySymbol)
                      : 'Quote on call'}
                  </span>
                </div>
                <div className="max-h-32 overflow-y-auto divide-y divide-[#EEF3EF]">
                  {order.items.map((it, idx) => (
                    <div
                      key={`${it.name}-${idx}`}
                      className="px-4 py-2 flex items-center justify-between gap-3 text-xs sm:text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#142019] truncate">
                          {it.name}
                          {it.variantLabel ? ` (${it.variantLabel})` : ''}
                        </p>
                        <p className="text-[11px] text-[#5B6D62]">
                          {it.itemType} · Qty {it.quantity}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#143A28] tabular-nums shrink-0">
                        {it.priceOnRequest
                          ? 'Quote'
                          : formatCurrency(it.total, currencySymbol)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Address & Payment Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                <div className="bg-white border border-[#DCE6DE] rounded-xl p-3.5 flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#143A28] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5B6D62]">
                      Delivery Address
                    </p>
                    <p className="text-[#142019] mt-0.5 leading-snug">
                      {order.deliveryAddress}, {order.city} — {order.pincode}
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-[#DCE6DE] rounded-xl p-3.5 flex items-start gap-2.5">
                  <Truck className="w-4 h-4 text-[#143A28] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5B6D62]">
                      Payment Method
                    </p>
                    <p className="text-[#142019] font-medium mt-0.5">{order.paymentMethod}</p>
                    <p className="text-[11px] text-[#1B5C3B] font-mono tabular-nums mt-0.5">
                      Delivery:{' '}
                      {order.deliveryFee === 0
                        ? 'FREE'
                        : formatCurrency(order.deliveryFee, currencySymbol)}
                    </p>
                  </div>
                </div>
              </div>

              {isCashfree && (
                <p className="text-xs text-[#143A28] bg-[#EDF5EF] border border-[#CBE0D0] rounded-lg px-3.5 py-2">
                  Payment link / Cashfree verification is pending gateway activation. No amount has been charged yet.
                </p>
              )}

              {order.hasQuoteItems && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2">
                  Includes price-on-request items. Our nursery team will confirm the final quote on call.
                </p>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleReplay}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#C9DACA] bg-white text-xs sm:text-sm font-semibold text-[#143A28] hover:bg-[#F2F7F3] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Replay Animation
                </button>

                <div className="flex flex-wrap items-center gap-2.5">
                  <a
                    href={buildWhatsAppUrl(
                      whatsappNumber,
                      `Hello RS Landscaping Services, I placed ${order.orderType} order ${order.orderNumber} (${order.summaryText}) for delivery to ${order.city} - ${order.pincode}. Payment: ${order.paymentMethod}.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#143A28] text-white text-xs sm:text-sm font-semibold hover:bg-[#1B4D36]"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Confirm on WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-lg bg-[#E9F1EB] text-[#143A28] text-xs sm:text-sm font-semibold hover:bg-[#DCE9DF] cursor-pointer"
                  >
                    Continue Shopping
                  </button>
                </div>
              </div>

              <p className="text-center text-[11px] font-medium text-[#5B6D62] pt-2 border-t border-[#E6EFE8]">
                RS LANDSCAPING SERVICES · Bringing Nature Closer to You.
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

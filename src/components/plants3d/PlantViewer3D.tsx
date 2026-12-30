import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  Move3d,
  RotateCcw,
  RotateCw,
  Wind,
  X,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { createPlantTextureSet, detectSoftwareGl, PlantTextureSet } from './plantTextures';
import {
  buildPlant3DModel,
  BuiltPlant3D,
  PLANT_SIZE_OPTIONS,
  PlantSizeId,
  POT_STYLE_OPTIONS,
  PotMaterialType,
  resolvePlantProfile,
} from './plantModels';

type CameraPresetId = 'front' | 'top' | 'detail' | 'reset';

export interface PlantViewer3DProps {
  plantName: string;
  scientificName?: string;
  category?: string;
  heightLabel?: string;
  /** Controlled pot color hex (optional; falls back to internal state). */
  potColorHex?: string;
  /** Controlled pot material (optional; falls back to internal state). */
  potMaterial?: PotMaterialType;
  /** Controlled plant size (optional; falls back to internal state). */
  plantSize?: PlantSizeId;
  onPotStyleChange?: (hex: string, material: PotMaterialType) => void;
  onSizeChange?: (size: PlantSizeId) => void;
  className?: string;
  /** When true, opens cleanly in a full-viewport inspection overlay. */
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onCloseFullscreen?: () => void;
  compact?: boolean;
}

export function PlantViewer3D({
  plantName,
  scientificName = '',
  category = '',
  heightLabel,
  potColorHex,
  potMaterial,
  plantSize,
  onPotStyleChange,
  onSizeChange,
  className,
  isFullscreen = false,
  onToggleFullscreen,
  onCloseFullscreen,
  compact = false,
}: PlantViewer3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [internalPotId, setInternalPotId] = useState<string>('ivory');
  const [internalSize, setInternalSize] = useState<PlantSizeId>('Medium');
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [breezeEnabled, setBreezeEnabled] = useState<boolean>(false);
  const [dockOpen, setDockOpen] = useState<boolean>(!compact);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('front');
  const [isSoftwareRenderer, setIsSoftwareRenderer] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<boolean>(false);

  const resolvedPotOption = useMemo(
    () => POT_STYLE_OPTIONS.find((p) => p.id === internalPotId) || POT_STYLE_OPTIONS[0],
    [internalPotId]
  );

  const activePotHex = potColorHex ?? resolvedPotOption.hex;
  const activePotMaterial: PotMaterialType = potMaterial ?? resolvedPotOption.material;
  const activeSizeId: PlantSizeId = plantSize ?? internalSize;
  const activeScale = useMemo(
    () => PLANT_SIZE_OPTIONS.find((s) => s.id === activeSizeId)?.scale ?? 1.0,
    [activeSizeId]
  );

  const profile = useMemo(
    () => resolvePlantProfile(plantName, scientificName, category),
    [plantName, scientificName, category]
  );

  // Refs to imperatively bridge React prop/state updates into the single Three.js lifecycle
  const engineRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    textures: PlantTextureSet;
    plant: BuiltPlant3D | null;
    requestRender: () => void;
    jumpToPreset: (preset: CameraPresetId) => void;
    setAutoRotate: (v: boolean) => void;
    setBreeze: (v: boolean) => void;
    frameCurrentPlant: (instant?: boolean) => void;
  } | null>(null);

  const latestPropsRef = useRef({
    plantName,
    scientificName,
    category,
    activePotHex,
    activePotMaterial,
    activeScale,
    autoRotate,
    breezeEnabled,
  });
  latestPropsRef.current = {
    plantName,
    scientificName,
    category,
    activePotHex,
    activePotMaterial,
    activeScale,
    autoRotate,
    breezeEnabled,
  };

  // --- Single-init Three.js Scene Lifecycle ---
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftGl = detectSoftwareGl();
    setIsSoftwareRenderer(isSoftGl);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftGl,
        powerPreference: isSoftGl ? 'default' : 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglError(true);
      return;
    }

    const width = Math.max(200, container.clientWidth);
    const height = Math.max(200, container.clientHeight);
    renderer.setPixelRatio(isSoftGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = !isSoftGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#EFF4EE');
    scene.fog = new THREE.Fog('#EFF4EE', 7.5, 16);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    camera.position.set(1.85, 1.85, 3.25);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minPolarAngle = 0.12;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minDistance = 1.45;
    controls.maxDistance = 6.2;
    controls.target.set(0, 0.95, 0);
    controls.autoRotate = !isSoftGl && latestPropsRef.current.autoRotate;
    controls.autoRotateSpeed = 1.25;

    // RoomEnvironment PBR lighting on every device
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    // Warm/cool 3-point botanical studio lighting
    const hemiLight = new THREE.HemisphereLight('#F4F9F5', '#C6BBA8', 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF5E2', 1.85);
    keyLight.position.set(3.2, 5.2, 3.4);
    if (!isSoftGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 14;
      keyLight.shadow.camera.left = -2.2;
      keyLight.shadow.camera.right = 2.2;
      keyLight.shadow.camera.top = 3.2;
      keyLight.shadow.camera.bottom = -1.2;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      keyLight.shadow.radius = 3;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#D2E8DC', 0.72);
    rimLight.position.set(-3.0, 2.8, -3.2);
    scene.add(rimLight);

    // Procedural PBR texture set
    const textures = createPlantTextureSet(renderer.capabilities.getMaxAnisotropy());

    // Studio floor disc + contact shadow sprite directly beneath saucer
    const floorGeo = new THREE.CircleGeometry(7.5, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#E7EEE5',
      roughness: 0.94,
      metalness: 0.0,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.002;
    floor.receiveShadow = !isSoftGl;
    scene.add(floor);

    const contactGeo = new THREE.PlaneGeometry(1.55, 1.55);
    const contactMat = new THREE.MeshBasicMaterial({
      map: textures.shadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    });
    const contactShadow = new THREE.Mesh(contactGeo, contactMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.002;
    scene.add(contactShadow);

    // Subtle studio pedestal ring for architectural grounding
    const ringGeo = new THREE.RingGeometry(0.45, 0.465, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#9EB2A2',
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
    });
    const pedestalRing = new THREE.Mesh(ringGeo, ringMat);
    pedestalRing.rotation.x = -Math.PI / 2;
    pedestalRing.position.y = 0.004;
    scene.add(pedestalRing);

    // Reusable scratch vectors (zero allocations inside frame loops)
    const box = new THREE.Box3();
    const boxSize = new THREE.Vector3();
    const boxCenter = new THREE.Vector3();
    const transitionTargetPos = new THREE.Vector3();
    const transitionTargetLook = new THREE.Vector3();
    let isTransitioning = false;
    let rafId = 0;
    let renderQueued = false;
    let afterDrawTimer = 0;
    let disposed = false;
    const startTime = performance.now();

    let breezeActive = latestPropsRef.current.breezeEnabled;
    let autoRotateActive = !isSoftGl && latestPropsRef.current.autoRotate;
    let currentPlant: BuiltPlant3D | null = null;

    const computeBaseView = (preset: CameraPresetId) => {
      if (currentPlant) {
        box.setFromObject(currentPlant.group);
        box.getSize(boxSize);
        box.getCenter(boxCenter);
      } else {
        boxSize.set(1.2, 1.9, 1.2);
        boxCenter.set(0, 0.95, 0);
      }
      const maxSpan = Math.max(boxSize.x, boxSize.y * 0.92, boxSize.z, 1.15);
      const fitDist = (maxSpan / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2))) * 1.48;
      const targetY = Math.max(0.5, boxCenter.y * 0.98);

      if (preset === 'top') {
        transitionTargetLook.set(0, targetY * 0.85, 0);
        transitionTargetPos.set(0.35, targetY + fitDist * 1.05, fitDist * 0.42);
      } else if (preset === 'detail') {
        transitionTargetLook.set(0, targetY * 1.18, 0);
        transitionTargetPos.set(fitDist * 0.42, targetY * 1.26, fitDist * 0.56);
      } else {
        transitionTargetLook.set(0, targetY, 0);
        transitionTargetPos.set(fitDist * 0.46, targetY + fitDist * 0.2, fitDist * 0.92);
      }
    };

    const drawFrame = () => {
      renderQueued = false;
      if (disposed) return;

      const now = performance.now();
      const elapsed = (now - startTime) * 0.001;

      if (breezeActive && currentPlant) {
        for (let i = 0; i < currentPlant.swayNodes.length; i++) {
          const n = currentPlant.swayNodes[i];
          const s = Math.sin(elapsed * 1.45 + n.phase) * n.amplitude;
          const s2 = Math.cos(elapsed * 0.95 + n.phase * 1.3) * n.amplitude * 0.45;
          n.object.rotation.z = n.baseRotZ + s;
          n.object.rotation.x = n.baseRotX + s2;
        }
      }

      if (isTransitioning) {
        const lerpAlpha = isSoftGl ? 1 : 0.16;
        camera.position.lerp(transitionTargetPos, lerpAlpha);
        controls.target.lerp(transitionTargetLook, lerpAlpha);
        if (
          camera.position.distanceTo(transitionTargetPos) < 0.025 &&
          controls.target.distanceTo(transitionTargetLook) < 0.025
        ) {
          camera.position.copy(transitionTargetPos);
          controls.target.copy(transitionTargetLook);
          isTransitioning = false;
        }
      }

      const controlsChanged = controls.update();
      renderer.render(scene, camera);

      const keepAnimating =
        isTransitioning || breezeActive || autoRotateActive || (!isSoftGl && controlsChanged);

      if (keepAnimating && !disposed) {
        if (isSoftGl) {
          afterDrawTimer = window.setTimeout(() => {
            requestRender();
          }, 90);
        } else {
          requestRender();
        }
      }
    };

    const requestRender = () => {
      if (renderQueued || disposed) return;
      renderQueued = true;
      rafId = window.requestAnimationFrame(drawFrame);
    };

    const handleControlStart = () => {
      isTransitioning = false;
      if (autoRotateActive) {
        autoRotateActive = false;
        controls.autoRotate = false;
        setAutoRotate(false);
      }
    };

    const handleControlChange = () => {
      requestRender();
    };

    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('change', handleControlChange);

    const frameCurrentPlant = (instant = false) => {
      computeBaseView('front');
      if (instant) {
        camera.position.copy(transitionTargetPos);
        controls.target.copy(transitionTargetLook);
        isTransitioning = false;
      } else {
        isTransitioning = true;
      }
      controls.update();
      requestRender();
    };

    const jumpToPreset = (preset: CameraPresetId) => {
      computeBaseView(preset === 'reset' ? 'front' : preset);
      isTransitioning = true;
      requestRender();
    };

    const setPlantInstance = () => {
      if (currentPlant) {
        scene.remove(currentPlant.group);
        currentPlant.dispose();
        currentPlant = null;
      }
      const p = latestPropsRef.current;
      currentPlant = buildPlant3DModel({
        name: p.plantName,
        scientificName: p.scientificName,
        category: p.category,
        textures,
        potHex: p.activePotHex,
        potMaterial: p.activePotMaterial,
        plantScale: p.activeScale,
      });
      scene.add(currentPlant.group);
      if (engineRef.current) {
        engineRef.current.plant = currentPlant;
      }
      frameCurrentPlant(true);
    };

    engineRef.current = {
      scene,
      camera,
      controls,
      textures,
      plant: null,
      requestRender,
      jumpToPreset,
      setAutoRotate: (v: boolean) => {
        autoRotateActive = v;
        controls.autoRotate = v;
        requestRender();
      },
      setBreeze: (v: boolean) => {
        breezeActive = v;
        if (!v && currentPlant) {
          currentPlant.swayNodes.forEach((n) => {
            n.object.rotation.x = n.baseRotX;
            n.object.rotation.z = n.baseRotZ;
          });
        }
        requestRender();
      },
      frameCurrentPlant,
    };

    setPlantInstance();

    // Responsive ResizeObserver
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed) return;
      const w = Math.max(120, Math.floor(entry.contentRect.width));
      const h = Math.max(120, Math.floor(entry.contentRect.height));
      if (w === renderer.domElement.width / renderer.getPixelRatio() && h === renderer.domElement.height / renderer.getPixelRatio()) {
        return;
      }
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    });
    ro.observe(container);

    // WebGL context-loss guard
    const onLost = (e: Event) => {
      e.preventDefault();
      if (rafId) cancelAnimationFrame(rafId);
      if (afterDrawTimer) clearTimeout(afterDrawTimer);
    };
    const onRestored = () => {
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored, false);

    return () => {
      disposed = true;
      ro.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
      if (afterDrawTimer) clearTimeout(afterDrawTimer);
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('change', handleControlChange);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      if (currentPlant) {
        scene.remove(currentPlant.group);
        currentPlant.dispose();
        currentPlant = null;
      }
      floorGeo.dispose();
      floorMat.dispose();
      contactGeo.dispose();
      contactMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      textures.dispose();
      envTarget.dispose();
      pmrem.dispose();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      engineRef.current = null;
    };
  }, []);

  // --- Rebuild plant geometry only when species props change ---
  const speciesKey = `${plantName}|${scientificName}|${category}`;
  const lastSpeciesRef = useRef(speciesKey);
  useEffect(() => {
    if (lastSpeciesRef.current === speciesKey) return;
    lastSpeciesRef.current = speciesKey;
    const eng = engineRef.current;
    if (!eng) return;
    if (eng.plant) {
      eng.scene.remove(eng.plant.group);
      eng.plant.dispose();
      eng.plant = null;
    }
    const nextPlant = buildPlant3DModel({
      name: plantName,
      scientificName,
      category,
      textures: eng.textures,
      potHex: activePotHex,
      potMaterial: activePotMaterial,
      plantScale: activeScale,
    });
    eng.scene.add(nextPlant.group);
    eng.plant = nextPlant;
    eng.frameCurrentPlant(true);
    setActivePreset('front');
  }, [speciesKey, plantName, scientificName, category, activePotHex, activePotMaterial, activeScale]);

  // --- Update pot style live without rebuilding geometry ---
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng?.plant) return;
    eng.plant.applyPotStyle(activePotHex, activePotMaterial);
    eng.requestRender();
  }, [activePotHex, activePotMaterial]);

  // --- Update plant scale live without rebuilding geometry ---
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng?.plant) return;
    eng.plant.applyPlantScale(activeScale);
    eng.frameCurrentPlant(false);
  }, [activeScale]);

  // --- Sync auto-rotate & breeze toggles ---
  useEffect(() => {
    if (!engineRef.current) return;
    if (isSoftwareRenderer) {
      engineRef.current.setAutoRotate(false);
      return;
    }
    engineRef.current.setAutoRotate(autoRotate);
  }, [autoRotate, isSoftwareRenderer]);

  useEffect(() => {
    engineRef.current?.setBreeze(breezeEnabled);
  }, [breezeEnabled]);

  const handlePotSelect = (opt: (typeof POT_STYLE_OPTIONS)[number]) => {
    setInternalPotId(opt.id);
    onPotStyleChange?.(opt.hex, opt.material);
  };

  const handleSizeSelect = (id: PlantSizeId) => {
    setInternalSize(id);
    onSizeChange?.(id);
  };

  const handlePreset = (preset: CameraPresetId) => {
    setActivePreset(preset === 'reset' ? 'front' : preset);
    engineRef.current?.jumpToPreset(preset);
  };

  const viewerContent = (
    <div
      className={cn(
        'relative overflow-hidden bg-[#EFF4EE] select-none',
        isFullscreen ? 'w-full h-full' : 'w-full h-full rounded-xl border border-[#D8E2DB]',
        className
      )}
    >
      {/* Dedicated empty Three.js WebGL container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {webglError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#EFF4EE] p-6 text-center">
          <Move3d className="w-8 h-8 text-[#5A6B60] mb-2" />
          <p className="text-sm font-semibold text-[#142019]">3D view unavailable on this browser</p>
          <p className="text-xs text-[#5A6B60] mt-1 max-w-xs">
            Please switch back to Photos to inspect {plantName}.
          </p>
        </div>
      )}

      {/* Top HUD Bar (solid clean surface — no backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-start justify-between gap-2 z-10">
        <div className="pointer-events-auto bg-white/95 border border-[#D8E2DB] rounded-lg px-3 py-1.5 shadow-sm max-w-[72%]">
          <div className="flex items-center gap-1.5">
            <Move3d className="w-3.5 h-3.5 text-[#143A28] shrink-0" />
            <span className="text-xs font-semibold text-[#142019] truncate">{plantName}</span>
          </div>
          <p className="text-[11px] text-[#5A6B60] truncate">
            {profile.label}
            {heightLabel ? ` · ${heightLabel}` : ''}
          </p>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {!isFullscreen && onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/95 border border-[#D8E2DB] text-xs font-semibold text-[#143A28] hover:bg-white shadow-sm cursor-pointer"
              title="Open full-screen 3D view"
              aria-label="Open full-screen 3D view"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Expand</span>
            </button>
          )}
          {isFullscreen && onCloseFullscreen && (
            <button
              type="button"
              onClick={onCloseFullscreen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#D8E2DB] text-xs font-semibold text-[#142019] hover:bg-[#F2F7F3] shadow-sm cursor-pointer"
              aria-label="Close full-screen 3D view"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Exit</span>
              <X className="w-3.5 h-3.5 ml-0.5" />
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Bottom Control Dock (solid surface — no backdrop-filter over WebGL) */}
      {!webglError && (
        <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-col items-center pointer-events-none">
          <div className="pointer-events-auto bg-white/95 border border-[#D8E2DB] rounded-xl shadow-sm max-w-full overflow-hidden">
            {/* Compact Header Row */}
            <div className="flex items-center justify-between gap-2 px-3 py-1.5">
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {(['front', 'top', 'detail'] as const).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handlePreset(preset)}
                    className={cn(
                      'px-2.5 py-1 rounded-md text-[11px] font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap',
                      activePreset === preset
                        ? 'bg-[#143A28] text-white'
                        : 'text-[#45564C] hover:bg-[#EDF3EE]'
                    )}
                  >
                    {preset}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => handlePreset('reset')}
                  className="p-1 rounded-md text-[#45564C] hover:bg-[#EDF3EE] cursor-pointer"
                  title="Reset view"
                  aria-label="Reset camera view"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1 shrink-0 border-l border-[#E2EAE4] pl-2">
                {!isSoftwareRenderer && (
                  <button
                    type="button"
                    onClick={() => setAutoRotate((v) => !v)}
                    className={cn(
                      'p-1 rounded-md cursor-pointer transition-colors',
                      autoRotate ? 'bg-[#E5F0E8] text-[#143A28]' : 'text-[#5A6B60] hover:bg-[#EDF3EE]'
                    )}
                    title={autoRotate ? 'Pause spin' : 'Auto-rotate'}
                    aria-label={autoRotate ? 'Pause auto-rotate' : 'Enable auto-rotate'}
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setBreezeEnabled((v) => !v)}
                  className={cn(
                    'p-1 rounded-md cursor-pointer transition-colors',
                    breezeEnabled ? 'bg-[#E5F0E8] text-[#143A28]' : 'text-[#5A6B60] hover:bg-[#EDF3EE]'
                  )}
                  title={breezeEnabled ? 'Pause breeze' : 'Gentle breeze'}
                  aria-label={breezeEnabled ? 'Pause breeze motion' : 'Enable gentle breeze motion'}
                >
                  <Wind className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDockOpen((v) => !v)}
                  className="inline-flex items-center gap-0.5 px-1.5 py-1 rounded-md text-[11px] font-semibold text-[#143A28] hover:bg-[#EDF3EE] cursor-pointer"
                  aria-label={dockOpen ? 'Hide planter options' : 'Show planter options'}
                >
                  <span className="hidden sm:inline">{dockOpen ? 'Hide' : 'Pot'}</span>
                  {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Expanded Planter & Size Customization */}
            {dockOpen && (
              <div className="border-t border-[#E2EAE4] px-3 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-medium text-[#5A6B60] mr-0.5">Pot:</span>
                  {POT_STYLE_OPTIONS.map((opt) => {
                    const selected =
                      activePotHex.toLowerCase() === opt.hex.toLowerCase() &&
                      activePotMaterial === opt.material;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handlePotSelect(opt)}
                        title={`${opt.label} (${opt.material})`}
                        aria-label={`Select ${opt.label} pot`}
                        className={cn(
                          'w-5 h-5 rounded-full border cursor-pointer transition-transform',
                          selected
                            ? 'ring-2 ring-offset-1 ring-[#143A28] border-[#143A28] scale-105'
                            : 'border-[#B8C6BC] hover:scale-105'
                        )}
                        style={{ backgroundColor: opt.hex }}
                      />
                    );
                  })}
                </div>

                <div className="flex items-center gap-1">
                  <span className="text-[11px] font-medium text-[#5A6B60] mr-0.5">Size:</span>
                  {PLANT_SIZE_OPTIONS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleSizeSelect(s.id)}
                      className={cn(
                        'px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer transition-colors',
                        activeSizeId === s.id
                          ? 'bg-[#143A28] text-white'
                          : 'bg-[#F2F6F2] text-[#45564C] hover:bg-[#E2ECE4]'
                      )}
                    >
                      {s.id[0]}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          {!dockOpen && (
            <p className="mt-1 text-[10px] font-medium text-[#45564C] bg-white/85 px-2 py-0.5 rounded">
              Drag to rotate · Scroll or pinch to zoom
            </p>
          )}
        </div>
      )}
    </div>
  );

  if (isFullscreen) {
    return (
      <div className="fixed inset-0 z-[90] bg-[#EFF4EE] flex flex-col">
        {viewerContent}
      </div>
    );
  }

  return viewerContent;
}

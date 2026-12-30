import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { detectSoftwareGl } from '../plants3d/plantTextures';

interface LandscapingHero3DProps {
  className?: string;
}

/**
 * Lightweight 3D animated landscaping island for the Workforce CRM login screen.
 * Automatically adapts cost for software WebGL / low-end mobile GPUs.
 */
export function LandscapingHero3D({ className = '' }: LandscapingHero3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftGl,
        alpha: true,
        powerPreference: isSoftGl ? 'default' : 'high-performance',
      });
    } catch {
      return;
    }

    const w = Math.max(180, container.clientWidth);
    const h = Math.max(180, container.clientHeight);
    renderer.setPixelRatio(isSoftGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(w, h, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 30);
    camera.position.set(3.2, 2.35, 3.8);
    camera.lookAt(0, 0.55, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    const hemi = new THREE.HemisphereLight('#F2F9F0', '#2E593B', 1.0);
    scene.add(hemi);
    const key = new THREE.DirectionalLight('#FFF5DF', 1.75);
    key.position.set(4, 6, 3);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#A5D66D', 0.85);
    rim.position.set(-4, 3, -3);
    scene.add(rim);

    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    const gTrack = <T extends THREE.BufferGeometry>(g: T): T => {
      geos.push(g);
      return g;
    };
    const mTrack = <T extends THREE.Material>(m: T): T => {
      mats.push(m);
      return m;
    };

    const island = new THREE.Group();
    scene.add(island);

    // Layered soil base + lush turf top
    const soilGeo = gTrack(new THREE.CylinderGeometry(1.42, 1.02, 0.42, 32));
    const soilMat = mTrack(new THREE.MeshStandardMaterial({ color: '#5E4431', roughness: 0.94 }));
    const soil = new THREE.Mesh(soilGeo, soilMat);
    soil.position.y = -0.21;
    island.add(soil);

    const turfGeo = gTrack(new THREE.CylinderGeometry(1.46, 1.44, 0.16, 32));
    const turfMat = mTrack(new THREE.MeshStandardMaterial({ color: '#3B8F52', roughness: 0.84 }));
    const turf = new THREE.Mesh(turfGeo, turfMat);
    turf.position.y = 0.05;
    island.add(turf);

    // Stepping stones
    const stoneGeo = gTrack(new THREE.CylinderGeometry(0.18, 0.2, 0.05, 8));
    const stoneMat = mTrack(new THREE.MeshStandardMaterial({ color: '#DFDDD4', roughness: 0.88 }));
    [
      [0.42, 0.14, 0.65],
      [0.12, 0.14, 0.9],
      [0.68, 0.14, 0.35],
    ].forEach(([sx, sy, sz], i) => {
      const st = new THREE.Mesh(stoneGeo, stoneMat);
      st.position.set(sx, sy, sz);
      st.scale.set(1 + (i % 2) * 0.15, 1, 0.85);
      island.add(st);
    });

    // Stylized branching garden tree
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.38, 0.12, -0.22),
      new THREE.Vector3(-0.34, 0.6, -0.18),
      new THREE.Vector3(-0.4, 1.08, -0.24),
    ]);
    const trunkGeo = gTrack(new THREE.TubeGeometry(trunkCurve, 12, 0.085, 8, false));
    const barkMat = mTrack(new THREE.MeshStandardMaterial({ color: '#6E503B', roughness: 0.9 }));
    const trunk = new THREE.Mesh(trunkGeo, barkMat);
    island.add(trunk);

    const canopyColors = ['#164B35', '#276E44', '#3B8F52', '#7BC05D'];
    [
      [-0.4, 1.38, -0.22, 0.56, 0],
      [-0.08, 1.24, -0.05, 0.38, 1],
      [-0.68, 1.2, -0.35, 0.36, 2],
      [-0.36, 1.66, -0.18, 0.34, 3],
      [-0.24, 1.15, -0.45, 0.32, 1],
    ].forEach(([cx, cy, cz, r, ci]) => {
      const cg = gTrack(new THREE.DodecahedronGeometry(r, 1));
      const cm = mTrack(
        new THREE.MeshStandardMaterial({
          color: canopyColors[ci],
          roughness: 0.72,
          flatShading: true,
        })
      );
      const puff = new THREE.Mesh(cg, cm);
      puff.position.set(cx, cy, cz);
      puff.scale.y = 0.88;
      island.add(puff);
    });

    // Terracotta accent planter with compact shrub
    const potPts = [
      new THREE.Vector2(0, 0.12),
      new THREE.Vector2(0.16, 0.12),
      new THREE.Vector2(0.22, 0.44),
      new THREE.Vector2(0.24, 0.48),
      new THREE.Vector2(0.18, 0.48),
      new THREE.Vector2(0, 0.42),
    ];
    const potGeo = gTrack(new THREE.LatheGeometry(potPts, 18));
    const potMat = mTrack(new THREE.MeshStandardMaterial({ color: '#BD6443', roughness: 0.82 }));
    const pot = new THREE.Mesh(potGeo, potMat);
    pot.position.set(0.68, 0, -0.26);
    island.add(pot);

    const shrubGeo = gTrack(new THREE.DodecahedronGeometry(0.26, 1));
    const shrubMat = mTrack(
      new THREE.MeshStandardMaterial({ color: '#A5D66D', roughness: 0.65, flatShading: true })
    );
    const shrub = new THREE.Mesh(shrubGeo, shrubMat);
    shrub.position.set(0.68, 0.64, -0.26);
    island.add(shrub);

    // Instanced swaying grass blades
    const grassCount = 72;
    const bladeGeo = gTrack(new THREE.ConeGeometry(0.032, 0.24, 4));
    bladeGeo.translate(0, 0.12, 0);
    const bladeMat = mTrack(new THREE.MeshStandardMaterial({ color: '#61B45B', roughness: 0.7 }));
    const grassMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);
    const dummy = new THREE.Object3D();
    const gColor = new THREE.Color();
    const shades = ['#3B8F52', '#52A85B', '#7DC45F', '#A5D66D'];
    for (let i = 0; i < grassCount; i++) {
      const a = i * 2.39996;
      const r = 0.28 + Math.sqrt((i + 1) / grassCount) * 1.06;
      dummy.position.set(Math.cos(a) * r, 0.12, Math.sin(a) * r);
      dummy.rotation.set(((i % 5) - 2) * 0.08, a, ((i % 3) - 1) * 0.08);
      dummy.scale.setScalar(0.65 + (i % 4) * 0.18);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(i, dummy.matrix);
      gColor.set(shades[i % shades.length]);
      grassMesh.setColorAt(i, gColor);
    }
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    island.add(grassMesh);

    // Floating decorative lime leaves orbiting gently
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(0.08, 0.09, 0, 0.2);
    leafShape.quadraticCurveTo(-0.08, 0.09, 0, 0);
    const leafGeo = gTrack(new THREE.ShapeGeometry(leafShape, 6));
    const leafMat = mTrack(
      new THREE.MeshStandardMaterial({
        color: '#A5D66D',
        roughness: 0.5,
        side: THREE.DoubleSide,
      })
    );
    const leaves: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(leafGeo, leafMat);
      m.position.set(Math.cos(i * 1.05) * 1.65, 0.8 + (i % 3) * 0.35, Math.sin(i * 1.05) * 1.65);
      m.rotation.set(0.4 * i, i, 0.3);
      scene.add(m);
      leaves.push(m);
    }

    let disposed = false;
    let rafId = 0;
    let softTimer = 0;
    const t0 = performance.now();

    const draw = () => {
      if (disposed) return;
      const t = (performance.now() - t0) * 0.001;
      island.rotation.y = t * 0.22;
      island.position.y = Math.sin(t * 1.1) * 0.05;
      leaves.forEach((lf, i) => {
        const ang = t * 0.4 + i * ((Math.PI * 2) / leaves.length);
        lf.position.x = Math.cos(ang) * 1.6;
        lf.position.z = Math.sin(ang) * 1.6;
        lf.position.y = 0.72 + Math.sin(t * 1.6 + i) * 0.24 + (i % 2) * 0.35;
        lf.rotation.y = -ang;
        lf.rotation.z = Math.sin(t * 2 + i) * 0.4;
      });
      renderer.render(scene, camera);

      if (isSoftGl) {
        softTimer = window.setTimeout(() => {
          rafId = requestAnimationFrame(draw);
        }, 120);
      } else {
        rafId = requestAnimationFrame(draw);
      }
    };
    draw();

    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || disposed) return;
      const nw = Math.max(160, Math.floor(rect.width));
      const nh = Math.max(160, Math.floor(rect.height));
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh, false);
    });
    ro.observe(container);

    return () => {
      disposed = true;
      ro.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
      if (softTimer) clearTimeout(softTimer);
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className={`w-full h-full ${className}`} aria-hidden="true" />;
}

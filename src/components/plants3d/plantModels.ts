import * as THREE from 'three';
import { LeafPattern, PlantTextureSet } from './plantTextures';

export type PlantArchetype =
  | 'fiddle'
  | 'palm'
  | 'monstera'
  | 'snake'
  | 'flowering'
  | 'peace-lily'
  | 'agave'
  | 'fern'
  | 'broadleaf'
  | 'bamboo';

export type PotMaterialType = 'Ceramic' | 'Terracotta' | 'Fluted Stone' | 'Fiber' | 'Grow Bag';

export interface PotStyleOption {
  id: string;
  label: string;
  hex: string;
  material: PotMaterialType;
}

export const POT_STYLE_OPTIONS: PotStyleOption[] = [
  { id: 'ivory', label: 'Ivory Ceramic', hex: '#EFECE4', material: 'Ceramic' },
  { id: 'terracotta', label: 'Terracotta', hex: '#B55D3F', material: 'Terracotta' },
  { id: 'stone', label: 'Fluted Stone', hex: '#D8D4CB', material: 'Fluted Stone' },
  { id: 'forest', label: 'Forest Green', hex: '#1B4332', material: 'Ceramic' },
  { id: 'teal', label: 'Ocean Teal', hex: '#1F6D78', material: 'Ceramic' },
  { id: 'charcoal', label: 'Charcoal', hex: '#282C2A', material: 'Fiber' },
];

export const PLANT_SIZE_OPTIONS = [
  { id: 'Small', label: 'Small', scale: 0.78 },
  { id: 'Medium', label: 'Medium', scale: 1.0 },
  { id: 'Large', label: 'Large', scale: 1.22 },
] as const;

export type PlantSizeId = (typeof PLANT_SIZE_OPTIONS)[number]['id'];

export interface PlantSpeciesProfile {
  archetype: PlantArchetype;
  label: string;
  leafBase: string;
  leafEdge: string;
  leafVein: string;
  leafCenter?: string;
  leafPattern: LeafPattern;
  flowerColor?: string;
  stemColor?: string;
  roughness: number;
}

export function resolvePlantProfile(
  name: string,
  scientificName = '',
  category = ''
): PlantSpeciesProfile {
  const hay = `${name} ${scientificName} ${category}`.toLowerCase();

  if (/(snake|sansevieria|dracaena|song of india)/.test(hay)) {
    const isGold = /gold|laurentii|song of india/.test(hay);
    return {
      archetype: 'snake',
      label: 'Architectural Sword Foliage',
      leafBase: '#274E31',
      leafEdge: isGold ? '#DFC85C' : '#96B373',
      leafVein: '#1E3C24',
      leafPattern: 'variegated-edge',
      roughness: 0.36,
    };
  }

  if (/(bamboo)/.test(hay)) {
    return {
      archetype: 'bamboo',
      label: 'Segmented Bamboo Culms',
      leafBase: '#3A7039',
      leafEdge: '#5F9A4D',
      leafVein: '#2D592C',
      leafPattern: 'palm',
      stemColor: '#76914A',
      roughness: 0.42,
    };
  }

  if (/(palm|areca|dypsis|foxtail|royal|coconut|kentia)/.test(hay)) {
    return {
      archetype: 'palm',
      label: 'Feather Palm Cluster',
      leafBase: '#2F6C36',
      leafEdge: '#55964C',
      leafVein: '#24542A',
      leafPattern: 'palm',
      stemColor: '#697F43',
      roughness: 0.38,
    };
  }

  if (/(monstera|broken heart|philodendron|alocasia|calathea|pothos)/.test(hay)) {
    return {
      archetype: 'monstera',
      label: 'Split-Leaf Tropical Foliage',
      leafBase: '#1F5632',
      leafEdge: '#397B49',
      leafVein: '#669B66',
      leafPattern: 'solid',
      stemColor: '#2E5B32',
      roughness: 0.3,
    };
  }

  if (/(peace lily|spathiphyllum|jasmine|mogra|white flower|parijatham)/.test(hay)) {
    return {
      archetype: 'peace-lily',
      label: 'Glossy Spathe Bloom',
      leafBase: '#1B4B2D',
      leafEdge: '#2E6F42',
      leafVein: '#5A9061',
      leafPattern: 'solid',
      flowerColor: '#F7F8F4',
      stemColor: '#2B5B35',
      roughness: 0.28,
    };
  }

  if (/(agave|aloe|succulent|jade|cactus|echeveria|haworthia)/.test(hay)) {
    return {
      archetype: 'agave',
      label: 'Sculptural Succulent Rosette',
      leafBase: '#729A83',
      leafEdge: '#ABC4B2',
      leafVein: '#5A7F6A',
      leafPattern: 'succulent',
      roughness: 0.56,
    };
  }

  if (/(fern|nephrolepis|tulsi|tulasi|mint|pudina|herb|medicinal|vertical garden|grass|border)/.test(hay)) {
    return {
      archetype: 'fern',
      label: 'Layered Frond & Herb Canopy',
      leafBase: '#33763B',
      leafEdge: '#66AA57',
      leafVein: '#2A5D2E',
      leafPattern: 'fern',
      stemColor: '#486E34',
      roughness: 0.48,
    };
  }

  if (/(hibiscus|ixora|bougainvillea|rose|petunia|heliconia|flowering|rojas|marigold)/.test(hay)) {
    let flowerColor = '#D93B52';
    if (/pink|bougainvillea/.test(hay)) flowerColor = '#D83D86';
    else if (/yellow|gold|marigold/.test(hay)) flowerColor = '#F0A929';
    else if (/orange|ixora|heliconia/.test(hay)) flowerColor = '#E3572B';
    else if (/purple|lavender|petunia/.test(hay)) flowerColor = '#8A4FB8';
    return {
      archetype: 'flowering',
      label: 'Flowering Botanical Shrub',
      leafBase: '#27592F',
      leafEdge: '#478449',
      leafVein: '#1E4625',
      leafPattern: 'solid',
      flowerColor,
      stemColor: '#4C4A33',
      roughness: 0.36,
    };
  }

  if (/(aglaonema|syngonium|croton|colour|color|bird of paradise)/.test(hay)) {
    const isPink = /pink|red|ruby/.test(hay);
    const isWhite = /white|snow/.test(hay);
    const isGold = /gold|yellow/.test(hay);
    return {
      archetype: 'broadleaf',
      label: 'Ornamental Foliage Cluster',
      leafBase: isWhite ? '#46734E' : '#265836',
      leafEdge: isGold ? '#BCC64C' : isWhite ? '#DCE6D6' : '#407E4E',
      leafVein: isPink ? '#E18D9D' : isWhite ? '#EBF2E7' : '#7BA87A',
      leafCenter: isPink ? '#DC6D82' : isWhite ? '#ECF2E7' : isGold ? '#D6CE4B' : undefined,
      leafPattern: isPink ? 'pink-blush' : isWhite ? 'white-variegated' : isGold ? 'golden' : 'solid',
      stemColor: isPink ? '#9E6E74' : '#57734E',
      roughness: 0.32,
    };
  }

  // Default: Fiddle Leaf Fig / Ficus / Indoor Specimen Tree
  return {
    archetype: 'fiddle',
    label: 'Broadleaf Specimen Tree',
    leafBase: '#1F4D2C',
    leafEdge: '#3B7544',
    leafVein: '#669B62',
    leafPattern: 'solid',
    stemColor: '#664E3B',
    roughness: 0.28,
  };
}

export interface SwayNode {
  object: THREE.Object3D;
  baseRotX: number;
  baseRotZ: number;
  phase: number;
  amplitude: number;
}

export interface BuiltPlant3D {
  group: THREE.Group;
  plantPivot: THREE.Group;
  swayNodes: SwayNode[];
  profile: PlantSpeciesProfile;
  applyPotStyle: (hex: string, material: PotMaterialType) => void;
  applyPlantScale: (scale: number) => void;
  dispose: () => void;
}

/** Gently bends a flat leaf BufferGeometry into a natural arched & cupped shape. */
function curveLeafGeometry(
  geo: THREE.BufferGeometry,
  archStrength = 0.22,
  cupStrength = 0.08,
  lengthHint = 1
): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp(y / Math.max(0.001, lengthHint), 0, 1);
    const archZ = -archStrength * t * t + 0.05 * Math.sin(t * Math.PI);
    const cupZ = Math.abs(x) * Math.abs(x) * cupStrength * (0.4 + 0.6 * t);
    pos.setZ(i, pos.getZ(i) + archZ + cupZ);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function makeNormalizedShapeGeometry(shape: THREE.Shape, curveSegments = 18): THREE.ShapeGeometry {
  const geo = new THREE.ShapeGeometry(shape, curveSegments);
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const w = Math.max(0.0001, bb.max.x - bb.min.x);
  const h = Math.max(0.0001, bb.max.y - bb.min.y);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) - bb.min.x) / w;
    const v = (pos.getY(i) - bb.min.y) / h;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geo;
}

function createFiddleLeafGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.11, 0.04, 0.14, 0.16, 0.1, 0.27);
  s.bezierCurveTo(0.16, 0.36, 0.21, 0.48, 0.16, 0.58);
  s.bezierCurveTo(0.11, 0.66, 0.04, 0.72, 0, 0.74);
  s.bezierCurveTo(-0.04, 0.72, -0.11, 0.66, -0.16, 0.58);
  s.bezierCurveTo(-0.21, 0.48, -0.16, 0.36, -0.1, 0.27);
  s.bezierCurveTo(-0.14, 0.16, -0.11, 0.04, 0, 0);
  const g = makeNormalizedShapeGeometry(s, 14);
  return curveLeafGeometry(g, 0.24, 0.75, 0.74);
}

function createMonsteraLeafGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0.06);
  s.bezierCurveTo(0.12, -0.02, 0.27, 0.08, 0.3, 0.24);
  // Side fenestration notches (right)
  s.lineTo(0.18, 0.27);
  s.lineTo(0.32, 0.33);
  s.bezierCurveTo(0.34, 0.44, 0.3, 0.52, 0.26, 0.56);
  s.lineTo(0.15, 0.54);
  s.lineTo(0.22, 0.61);
  s.bezierCurveTo(0.16, 0.72, 0.06, 0.8, 0, 0.83);
  // Mirror left side
  s.bezierCurveTo(-0.06, 0.8, -0.16, 0.72, -0.22, 0.61);
  s.lineTo(-0.15, 0.54);
  s.lineTo(-0.26, 0.56);
  s.bezierCurveTo(-0.3, 0.52, -0.34, 0.44, -0.32, 0.33);
  s.lineTo(-0.18, 0.27);
  s.lineTo(-0.3, 0.24);
  s.bezierCurveTo(-0.27, 0.08, -0.12, -0.02, 0, 0.06);
  const g = makeNormalizedShapeGeometry(s, 10);
  return curveLeafGeometry(g, 0.26, 0.38, 0.83);
}

function createArrowLeafGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0.05);
  s.bezierCurveTo(0.08, -0.03, 0.16, 0.02, 0.18, 0.14);
  s.bezierCurveTo(0.2, 0.28, 0.12, 0.45, 0, 0.58);
  s.bezierCurveTo(-0.12, 0.45, -0.2, 0.28, -0.18, 0.14);
  s.bezierCurveTo(-0.16, 0.02, -0.08, -0.03, 0, 0.05);
  const g = makeNormalizedShapeGeometry(s, 14);
  return curveLeafGeometry(g, 0.18, 0.55, 0.58);
}

function createLanceLeafGeo(width = 0.06, length = 0.58, arch = 0.18): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(width, length * 0.36, width * 0.42, length * 0.78);
  s.lineTo(0, length);
  s.lineTo(-width * 0.42, length * 0.78);
  s.quadraticCurveTo(-width, length * 0.36, 0, 0);
  const g = makeNormalizedShapeGeometry(s, 10);
  return curveLeafGeometry(g, arch, 1.8, length);
}

function createSwordBladeGeo(height: number, width: number, twist: number): THREE.BufferGeometry {
  const segsY = 12;
  const g = new THREE.PlaneGeometry(width, height, 3, segsY);
  g.translate(0, height / 2, 0);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp(y / height, 0, 1);
    // Taper to pointed sword tip
    const taper = t > 0.72 ? 1 - ((t - 0.72) / 0.28) * 0.96 : 0.8 + Math.sin(t * Math.PI) * 0.28;
    const tx = x * taper;
    const cup = -Math.abs(tx) * 0.35;
    const angle = t * twist;
    const rx = tx * Math.cos(angle) - cup * Math.sin(angle);
    const rz = tx * Math.sin(angle) + cup * Math.cos(angle) + Math.sin(t * Math.PI) * 0.025;
    pos.setXYZ(i, rx, y, rz);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

function createAgaveBladeGeo(length: number, baseWidth: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-baseWidth * 0.5, 0);
  s.bezierCurveTo(-baseWidth * 0.65, length * 0.35, -baseWidth * 0.35, length * 0.75, 0, length);
  s.bezierCurveTo(baseWidth * 0.35, length * 0.75, baseWidth * 0.65, length * 0.35, baseWidth * 0.5, 0);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 10,
  });
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp(y / length, 0, 1);
    const arch = -0.14 * t * t + 0.04 * Math.sin(t * Math.PI);
    const thicknessScale = 1 - t * 0.72;
    const cup = Math.abs(x) * 0.25;
    pos.setXYZ(i, x, y, z * thicknessScale + arch + cup);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

function createFlowerHead(
  petalColor: string,
  centerColor: string,
  geoTracker: (g: THREE.BufferGeometry) => THREE.BufferGeometry,
  matTracker: <T extends THREE.Material>(m: T) => T,
  scale = 1,
  spatheMode = false
): THREE.Group {
  const flower = new THREE.Group();
  if (spatheMode) {
    // Peace lily sculpted white spathe & yellow-cream spadix
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.11, 0.06, 0.12, 0.2, 0.05, 0.31);
    s.lineTo(0, 0.38);
    s.lineTo(-0.05, 0.31);
    s.bezierCurveTo(-0.12, 0.2, -0.11, 0.06, 0, 0);
    const spatheGeo = geoTracker(curveLeafGeometry(makeNormalizedShapeGeometry(s, 14), -0.06, 1.4, 0.38));
    const spatheMat = matTracker(
      new THREE.MeshStandardMaterial({
        color: petalColor,
        roughness: 0.42,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    );
    const spathe = new THREE.Mesh(spatheGeo, spatheMat);
    spathe.castShadow = true;
    flower.add(spathe);

    const spadixGeo = geoTracker(new THREE.CylinderGeometry(0.016, 0.022, 0.22, 10));
    spadixGeo.translate(0, 0.14, 0.045);
    const spadixMat = matTracker(new THREE.MeshStandardMaterial({ color: '#EAE1A8', roughness: 0.8 }));
    const spadix = new THREE.Mesh(spadixGeo, spadixMat);
    spadix.rotation.x = 0.2;
    flower.add(spadix);
  } else {
    // Multi-petal hibiscus / rose / ixora bloom
    const petalShape = new THREE.Shape();
    petalShape.moveTo(0, 0);
    petalShape.bezierCurveTo(0.06, 0.03, 0.09, 0.11, 0.05, 0.16);
    petalShape.quadraticCurveTo(0, 0.19, -0.05, 0.16);
    petalShape.bezierCurveTo(-0.09, 0.11, -0.06, 0.03, 0, 0);
    const petalGeo = geoTracker(curveLeafGeometry(makeNormalizedShapeGeometry(petalShape, 10), -0.05, 0.9, 0.18));
    const petalMat = matTracker(
      new THREE.MeshStandardMaterial({
        color: petalColor,
        roughness: 0.48,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    );
    for (let p = 0; p < 5; p++) {
      const petal = new THREE.Mesh(petalGeo, petalMat);
      petal.rotation.order = 'YXZ';
      petal.rotation.y = (p / 5) * Math.PI * 2;
      petal.rotation.x = -1.05;
      petal.castShadow = true;
      flower.add(petal);
    }
    const centerGeo = geoTracker(new THREE.SphereGeometry(0.032, 10, 8));
    const centerMat = matTracker(new THREE.MeshStandardMaterial({ color: centerColor, roughness: 0.65 }));
    const center = new THREE.Mesh(centerGeo, centerMat);
    center.position.y = 0.02;
    flower.add(center);

    const stamenGeo = geoTracker(new THREE.CylinderGeometry(0.005, 0.007, 0.11, 6));
    const stamen = new THREE.Mesh(stamenGeo, centerMat);
    stamen.position.y = 0.07;
    flower.add(stamen);
  }
  flower.scale.setScalar(scale);
  return flower;
}

export function buildPlant3DModel(options: {
  name: string;
  scientificName?: string;
  category?: string;
  textures: PlantTextureSet;
  potHex?: string;
  potMaterial?: PotMaterialType;
  plantScale?: number;
}): BuiltPlant3D {
  const { textures } = options;
  const profile = resolvePlantProfile(options.name, options.scientificName, options.category);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const root = new THREE.Group();
  const swayNodes: SwayNode[] = [];
  const addSway = (object: THREE.Object3D, phase: number, amplitude = 0.032) => {
    swayNodes.push({
      object,
      baseRotX: object.rotation.x,
      baseRotZ: object.rotation.z,
      phase,
      amplitude,
    });
  };

  // --- 1. Planter Assembly (flush on y = 0) ---
  const saucerH = 0.075;
  const potBottomY = 0.04;
  const potH = 0.62;
  const potTopY = potBottomY + potH;
  const soilY = potTopY - 0.065;

  const saucerPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.32, 0),
    new THREE.Vector2(0.38, saucerH),
    new THREE.Vector2(0.355, saucerH + 0.015),
    new THREE.Vector2(0.31, 0.03),
    new THREE.Vector2(0, 0.03),
  ];
  const saucerGeo = trackGeo(new THREE.LatheGeometry(saucerPts, 40));

  const potPts = [
    new THREE.Vector2(0, potBottomY),
    new THREE.Vector2(0.28, potBottomY),
    new THREE.Vector2(0.315, potBottomY + 0.14),
    new THREE.Vector2(0.365, potBottomY + 0.36),
    new THREE.Vector2(0.39, potTopY - 0.06),
    new THREE.Vector2(0.415, potTopY - 0.035),
    new THREE.Vector2(0.418, potTopY),
    new THREE.Vector2(0.37, potTopY),
    new THREE.Vector2(0.345, potTopY - 0.09),
    new THREE.Vector2(0.26, soilY - 0.04),
    new THREE.Vector2(0, soilY - 0.04),
  ];
  const potGeo = trackGeo(new THREE.LatheGeometry(potPts, 44));

  const potMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: options.potHex || '#EFECE4',
      roughness: 0.42,
      metalness: 0.02,
      bumpScale: 0.014,
    })
  );
  const saucerMesh = new THREE.Mesh(saucerGeo, potMat);
  saucerMesh.castShadow = true;
  saucerMesh.receiveShadow = true;
  const potMesh = new THREE.Mesh(potGeo, potMat);
  potMesh.castShadow = true;
  potMesh.receiveShadow = true;
  root.add(saucerMesh, potMesh);

  const applyPotStyle = (hex: string, materialType: PotMaterialType) => {
    if (materialType === 'Terracotta') {
      potMat.map = textures.terracottaMap;
      potMat.bumpMap = textures.terracottaBump;
      potMat.bumpScale = 0.018;
      potMat.roughness = 0.86;
      potMat.metalness = 0.0;
      potMat.color.set('#E9C2B3');
    } else if (materialType === 'Fluted Stone') {
      potMat.map = textures.stoneMap;
      potMat.bumpMap = textures.stoneBump;
      potMat.bumpScale = 0.036;
      potMat.roughness = 0.78;
      potMat.metalness = 0.02;
      potMat.color.set(hex || '#E7E4DC');
    } else if (materialType === 'Grow Bag') {
      potMat.map = null;
      potMat.bumpMap = textures.soilBump;
      potMat.bumpScale = 0.015;
      potMat.roughness = 0.9;
      potMat.metalness = 0.0;
      potMat.color.set(hex || '#343836');
    } else if (materialType === 'Fiber') {
      potMat.map = null;
      potMat.bumpMap = textures.ceramicBump;
      potMat.bumpScale = 0.01;
      potMat.roughness = 0.62;
      potMat.metalness = 0.04;
      potMat.color.set(hex || '#2E3330');
    } else {
      // Satin glazed ceramic
      potMat.map = null;
      potMat.bumpMap = textures.ceramicBump;
      potMat.bumpScale = 0.008;
      potMat.roughness = 0.3;
      potMat.metalness = 0.04;
      potMat.color.set(hex || '#EFECE4');
    }
    potMat.needsUpdate = true;
  };
  applyPotStyle(options.potHex || '#EFECE4', options.potMaterial || 'Ceramic');

  // Soil Mound
  const soilGeo = trackGeo(new THREE.SphereGeometry(0.355, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.45));
  soilGeo.scale(1, 0.24, 1);
  const soilMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.soilMap,
      bumpMap: textures.soilBump,
      bumpScale: 0.026,
      roughness: 0.95,
      metalness: 0.0,
    })
  );
  const soilMesh = new THREE.Mesh(soilGeo, soilMat);
  soilMesh.position.y = soilY - 0.035;
  soilMesh.receiveShadow = true;
  root.add(soilMesh);

  // Decorative River Pebbles via InstancedMesh
  const pebbleCount = 26;
  const pebbleGeo = trackGeo(new THREE.DodecahedronGeometry(0.036, 1));
  pebbleGeo.scale(1.15, 0.6, 0.95);
  const pebbleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#D5CFC3',
      roughness: 0.72,
      metalness: 0.02,
    })
  );
  const pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
  pebbles.castShadow = true;
  pebbles.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const pColor = new THREE.Color();
  const palette = ['#C9C2B5', '#A79E90', '#DED8CC', '#8F897F', '#B6ACA0'];
  for (let i = 0; i < pebbleCount; i++) {
    const a = (i / pebbleCount) * Math.PI * 2 + (i % 3) * 0.28;
    const r = 0.14 + ((i * 37) % 100) / 100 * 0.18;
    dummy.position.set(Math.cos(a) * r, soilY + 0.022 - r * 0.07, Math.sin(a) * r);
    dummy.rotation.set(i * 0.4, i * 1.1, i * 0.3);
    const sc = 0.65 + ((i * 53) % 100) / 100 * 0.75;
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    pebbles.setMatrixAt(i, dummy.matrix);
    pColor.set(palette[i % palette.length]);
    pebbles.setColorAt(i, pColor);
  }
  pebbles.instanceMatrix.needsUpdate = true;
  if (pebbles.instanceColor) pebbles.instanceColor.needsUpdate = true;
  root.add(pebbles);

  // --- 2. Species-Specific Plant Pivot (anchored inside soil) ---
  const plantPivot = new THREE.Group();
  plantPivot.position.y = soilY + 0.01;
  root.add(plantPivot);

  const leafMap = textures.createLeafMap({
    baseColor: profile.leafBase,
    edgeColor: profile.leafEdge,
    veinColor: profile.leafVein,
    centerColor: profile.leafCenter,
    pattern: profile.leafPattern,
  });

  const leafMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: leafMap,
      roughness: Math.max(0.26, profile.roughness),
      metalness: 0.0,
      side: THREE.DoubleSide,
    })
  );

  const barkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.barkMap,
      bumpMap: textures.barkBump,
      bumpScale: 0.022,
      color: profile.stemColor ? new THREE.Color(profile.stemColor).lerp(new THREE.Color('#B59A84'), 0.4) : '#D5C2B0',
      roughness: 0.88,
      metalness: 0.0,
    })
  );

  const stemMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: profile.stemColor || '#3D6837',
      roughness: 0.65,
      metalness: 0.0,
    })
  );

  const makeCurvedTube = (pts: THREE.Vector3[], radius: number, radialSegs = 8) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    return trackGeo(new THREE.TubeGeometry(curve, 18, radius, radialSegs, false));
  };

  // --- Archetype Builders ---
  if (profile.archetype === 'fiddle') {
    // Organic forked woody trunk + glossy lyrate leaves
    const mainTrunkPts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.03, 0.34, 0.02),
      new THREE.Vector3(-0.02, 0.72, -0.02),
      new THREE.Vector3(0.01, 1.15, 0.03),
      new THREE.Vector3(0.0, 1.48, 0.0),
    ];
    const trunk = new THREE.Mesh(makeCurvedTube(mainTrunkPts, 0.038, 10), barkMat);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    plantPivot.add(trunk);

    const branch1Pts = [
      new THREE.Vector3(-0.01, 0.68, -0.01),
      new THREE.Vector3(0.14, 0.88, 0.09),
      new THREE.Vector3(0.24, 1.12, 0.14),
    ];
    const branch2Pts = [
      new THREE.Vector3(0.01, 0.82, 0.0),
      new THREE.Vector3(-0.15, 1.02, -0.1),
      new THREE.Vector3(-0.24, 1.24, -0.16),
    ];
    [branch1Pts, branch2Pts].forEach((pts) => {
      const br = new THREE.Mesh(makeCurvedTube(pts, 0.022, 8), barkMat);
      br.castShadow = true;
      plantPivot.add(br);
    });

    const fiddleLeafGeo = trackGeo(createFiddleLeafGeo());
    const anchors: Array<{ p: [number, number, number]; ry: number; rx: number; s: number }> = [
      { p: [0.01, 1.46, 0.0], ry: 0.2, rx: -0.35, s: 0.72 },
      { p: [0.02, 1.38, 0.02], ry: 1.4, rx: -0.55, s: 0.86 },
      { p: [-0.01, 1.32, -0.02], ry: 2.9, rx: -0.6, s: 0.9 },
      { p: [0.01, 1.22, 0.01], ry: 4.3, rx: -0.72, s: 0.96 },
      { p: [0.0, 1.14, 0.02], ry: 5.5, rx: -0.82, s: 0.98 },
      { p: [0.22, 1.1, 0.13], ry: 0.5, rx: -0.68, s: 0.92 },
      { p: [0.16, 0.98, 0.11], ry: 1.9, rx: -0.86, s: 0.84 },
      { p: [0.24, 1.14, 0.15], ry: -0.5, rx: -0.45, s: 0.76 },
      { p: [-0.22, 1.22, -0.15], ry: 3.4, rx: -0.62, s: 0.92 },
      { p: [-0.15, 1.06, -0.11], ry: 2.1, rx: -0.88, s: 0.86 },
      { p: [-0.24, 1.25, -0.17], ry: 4.5, rx: -0.48, s: 0.78 },
      { p: [0.02, 0.96, 0.01], ry: 0.95, rx: -1.0, s: 0.9 },
      { p: [-0.02, 0.88, -0.01], ry: 2.65, rx: -1.04, s: 0.88 },
      { p: [0.0, 0.78, 0.0], ry: 4.8, rx: -1.08, s: 0.85 },
      { p: [0.02, 0.68, 0.0], ry: 1.5, rx: -1.12, s: 0.74 },
      { p: [-0.01, 0.62, 0.0], ry: 3.9, rx: -1.16, s: 0.72 },
    ];
    anchors.forEach((a, idx) => {
      const node = new THREE.Group();
      node.position.set(...a.p);
      node.rotation.order = 'YXZ';
      node.rotation.set(a.rx, a.ry, 0);
      const leaf = new THREE.Mesh(fiddleLeafGeo, leafMat);
      leaf.scale.setScalar(a.s);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      node.add(leaf);
      plantPivot.add(node);
      addSway(node, idx * 0.65, 0.026);
    });
  } else if (profile.archetype === 'monstera') {
    // Moss pole + arching petioles + split heart leaves
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.038, 1.28, 12));
    poleGeo.translate(0, 0.64, -0.08);
    const poleMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.barkMap,
        color: '#8D7459',
        roughness: 0.95,
      })
    );
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.castShadow = true;
    plantPivot.add(pole);

    const leafGeo = trackGeo(createMonsteraLeafGeo());
    const count = 9;
    for (let i = 0; i < count; i++) {
      const tier = i / (count - 1);
      const angle = (i * 2.3999) + 0.3;
      const spread = 0.32 + (1 - tier * 0.45) * 0.34;
      const topY = 0.48 + tier * 0.92;
      const tipX = Math.cos(angle) * spread;
      const tipZ = Math.sin(angle) * spread;

      const node = new THREE.Group();
      const petiole = new THREE.Mesh(
        makeCurvedTube(
          [
            new THREE.Vector3(0, tier * 0.28, -0.02),
            new THREE.Vector3(tipX * 0.45, topY * 0.72, tipZ * 0.45),
            new THREE.Vector3(tipX, topY, tipZ),
          ],
          0.014,
          7
        ),
        stemMat
      );
      petiole.castShadow = true;
      node.add(petiole);

      const leafWrap = new THREE.Group();
      leafWrap.position.set(tipX, topY, tipZ);
      leafWrap.rotation.order = 'YXZ';
      leafWrap.rotation.y = -angle + Math.PI / 2;
      leafWrap.rotation.x = -0.82 - (1 - tier) * 0.32;
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.scale.setScalar(0.66 + (1 - tier * 0.3) * 0.26);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      leafWrap.add(leaf);
      node.add(leafWrap);
      plantPivot.add(node);
      addSway(node, i * 0.8, 0.03);
    }
  } else if (profile.archetype === 'palm') {
    // Clustered ringed canes + arching pinnate feather fronds
    const caneCount = 5;
    const leafletGeo = trackGeo(createLanceLeafGeo(0.034, 0.32, 0.08));
    for (let c = 0; c < caneCount; c++) {
      const ca = (c / caneCount) * Math.PI * 2 + 0.35;
      const cr = c === 0 ? 0.0 : 0.095;
      const h = c === 0 ? 0.82 : 0.46 + (c % 2) * 0.22;
      const cane = new THREE.Mesh(
        makeCurvedTube(
          [
            new THREE.Vector3(Math.cos(ca) * cr * 0.6, 0, Math.sin(ca) * cr * 0.6),
            new THREE.Vector3(Math.cos(ca) * cr * 1.1, h * 0.55, Math.sin(ca) * cr * 1.1),
            new THREE.Vector3(Math.cos(ca) * cr * 1.4, h, Math.sin(ca) * cr * 1.4),
          ],
          0.022,
          8
        ),
        stemMat
      );
      cane.castShadow = true;
      plantPivot.add(cane);

      // Ring scars on cane
      const ringGeo = trackGeo(new THREE.TorusGeometry(0.0235, 0.004, 6, 12));
      for (let r = 1; r <= 3; r++) {
        const ring = new THREE.Mesh(ringGeo, barkMat);
        ring.position.set(
          Math.cos(ca) * cr * (0.6 + r * 0.2),
          (h * r) / 4,
          Math.sin(ca) * cr * (0.6 + r * 0.2)
        );
        ring.rotation.x = Math.PI / 2;
        plantPivot.add(ring);
      }

      const frondsPerCane = c === 0 ? 4 : 3;
      for (let f = 0; f < frondsPerCane; f++) {
        const fa = ca + (f / frondsPerCane) * Math.PI * 2 + c * 0.4;
        const frondPivot = new THREE.Group();
        frondPivot.position.set(Math.cos(ca) * cr * 1.35, h - 0.03, Math.sin(ca) * cr * 1.35);
        frondPivot.rotation.y = fa;

        const frondLen = c === 0 ? 0.95 : 0.72 + (f % 2) * 0.14;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, frondLen * 0.52, frondLen * 0.26),
          new THREE.Vector3(0, frondLen * 0.62, frondLen * 0.68),
          new THREE.Vector3(0, frondLen * 0.28, frondLen * 1.02),
        ]);
        const rachisGeo = trackGeo(new THREE.TubeGeometry(curve, 14, 0.008, 6, false));
        const rachis = new THREE.Mesh(rachisGeo, stemMat);
        rachis.castShadow = true;
        frondPivot.add(rachis);

        const pairs = 9;
        for (let p = 1; p <= pairs; p++) {
          const t = 0.22 + (p / pairs) * 0.76;
          const pt = curve.getPoint(t);
          const tan = curve.getTangent(t);
          const size = Math.sin(t * Math.PI) * 0.95 + 0.35;
          [-1, 1].forEach((side) => {
            const lf = new THREE.Mesh(leafletGeo, leafMat);
            lf.position.copy(pt);
            lf.rotation.order = 'YXZ';
            lf.rotation.y = side * 1.18;
            lf.rotation.x = Math.atan2(tan.y, Math.hypot(tan.x, tan.z)) * -0.45 - 0.45;
            lf.scale.set(0.85, size, 1);
            lf.castShadow = true;
            frondPivot.add(lf);
          });
        }
        plantPivot.add(frondPivot);
        addSway(frondPivot, c * 1.1 + f * 0.7, 0.036);
      }
    }
  } else if (profile.archetype === 'bamboo') {
    const culmCount = 7;
    const bambooMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#6C9444',
        roughness: 0.42,
        metalness: 0.02,
      })
    );
    const leafGeo = trackGeo(createLanceLeafGeo(0.035, 0.3, 0.08));
    for (let i = 0; i < culmCount; i++) {
      const a = (i / culmCount) * Math.PI * 2 + 0.2;
      const r = i === 0 ? 0.02 : 0.08 + (i % 3) * 0.055;
      const h = 1.2 + (i % 3) * 0.26;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;

      const nodeGroup = new THREE.Group();
      nodeGroup.position.set(x, 0, z);
      nodeGroup.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.04;

      const culmGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.028, h, 10));
      culmGeo.translate(0, h / 2, 0);
      const culm = new THREE.Mesh(culmGeo, bambooMat);
      culm.castShadow = true;
      nodeGroup.add(culm);

      const nodeGeo = trackGeo(new THREE.TorusGeometry(0.027, 0.005, 6, 12));
      for (let ny = 0.25; ny < h; ny += 0.28) {
        const ring = new THREE.Mesh(nodeGeo, stemMat);
        ring.position.y = ny;
        ring.rotation.x = Math.PI / 2;
        nodeGroup.add(ring);

        if (ny > h * 0.45) {
          for (let lf = 0; lf < 3; lf++) {
            const leaf = new THREE.Mesh(leafGeo, leafMat);
            leaf.position.y = ny;
            leaf.rotation.order = 'YXZ';
            leaf.rotation.y = a + lf * 2.1 + ny * 2;
            leaf.rotation.x = -0.85 - (lf % 2) * 0.25;
            leaf.scale.setScalar(0.75 + ((i + lf) % 3) * 0.14);
            leaf.castShadow = true;
            nodeGroup.add(leaf);
          }
        }
      }
      plantPivot.add(nodeGroup);
      addSway(nodeGroup, i * 0.85, 0.024);
    }
  } else if (profile.archetype === 'snake') {
    const blades = [
      { h: 1.24, w: 0.17, x: 0.0, z: 0.0, ry: 0.2, rx: 0.03, tw: 0.35 },
      { h: 1.08, w: 0.16, x: 0.09, z: 0.05, ry: 1.1, rx: -0.08, tw: -0.3 },
      { h: 1.15, w: 0.16, x: -0.09, z: 0.06, ry: 2.3, rx: 0.09, tw: 0.25 },
      { h: 0.96, w: 0.15, x: 0.04, z: -0.11, ry: 3.4, rx: -0.1, tw: -0.25 },
      { h: 1.02, w: 0.16, x: -0.12, z: -0.08, ry: 4.5, rx: 0.12, tw: 0.4 },
      { h: 0.84, w: 0.14, x: 0.17, z: -0.04, ry: 5.2, rx: -0.15, tw: -0.2 },
      { h: 0.78, w: 0.13, x: -0.18, z: 0.04, ry: 1.8, rx: 0.15, tw: 0.32 },
      { h: 0.72, w: 0.13, x: 0.06, z: 0.16, ry: 2.9, rx: -0.16, tw: -0.35 },
      { h: 0.82, w: 0.14, x: -0.04, z: -0.18, ry: 0.7, rx: 0.14, tw: 0.28 },
    ];
    blades.forEach((b, i) => {
      const geo = trackGeo(createSwordBladeGeo(b.h, b.w, b.tw));
      const mesh = new THREE.Mesh(geo, leafMat);
      mesh.position.set(b.x, 0, b.z);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.set(b.rx, b.ry, 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      plantPivot.add(mesh);
      addSway(mesh, i * 0.55, 0.015);
    });
  } else if (profile.archetype === 'agave') {
    const bladeCount = 26;
    const goldenAngle = 2.3999632;
    for (let i = 0; i < bladeCount; i++) {
      const t = i / (bladeCount - 1);
      const len = 0.26 + t * 0.52;
      const bw = 0.09 + t * 0.06;
      const geo = trackGeo(createAgaveBladeGeo(len, bw));
      const mesh = new THREE.Mesh(geo, leafMat);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.y = i * goldenAngle;
      mesh.rotation.x = -(0.12 + t * 1.15);
      mesh.position.y = 0.02 + (1 - t) * 0.06;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      plantPivot.add(mesh);
    }
  } else if (profile.archetype === 'peace-lily') {
    const leafGeo = trackGeo(createLanceLeafGeo(0.14, 0.58, 0.26));
    const leafCount = 15;
    for (let i = 0; i < leafCount; i++) {
      const t = i / leafCount;
      const a = i * 2.3999;
      const spread = 0.06 + (1 - t * 0.55) * 0.2;
      const node = new THREE.Group();
      const topY = 0.34 + t * 0.28;
      const stem = new THREE.Mesh(
        makeCurvedTube(
          [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(Math.cos(a) * spread * 0.6, topY * 0.6, Math.sin(a) * spread * 0.6),
            new THREE.Vector3(Math.cos(a) * spread, topY, Math.sin(a) * spread),
          ],
          0.011,
          6
        ),
        stemMat
      );
      stem.castShadow = true;
      node.add(stem);

      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.set(Math.cos(a) * spread, topY, Math.sin(a) * spread);
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = -a + Math.PI / 2;
      leaf.rotation.x = -0.65 - (1 - t) * 0.45;
      leaf.scale.setScalar(0.8 + (i % 3) * 0.14);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      node.add(leaf);
      plantPivot.add(node);
      addSway(node, i * 0.5, 0.025);
    }

    // Elegant white spathes rising above foliage
    for (let f = 0; f < 4; f++) {
      const fa = f * 1.65 + 0.4;
      const fr = 0.08 + (f % 2) * 0.08;
      const fh = 0.86 + (f % 2) * 0.16;
      const fNode = new THREE.Group();
      const stalk = new THREE.Mesh(
        makeCurvedTube(
          [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(Math.cos(fa) * fr * 0.5, fh * 0.55, Math.sin(fa) * fr * 0.5),
            new THREE.Vector3(Math.cos(fa) * fr, fh, Math.sin(fa) * fr),
          ],
          0.01,
          6
        ),
        stemMat
      );
      fNode.add(stalk);
      const bloom = createFlowerHead('#F7F8F2', '#EAE1A8', trackGeo, trackMat, 1.0, true);
      bloom.position.set(Math.cos(fa) * fr, fh - 0.02, Math.sin(fa) * fr);
      bloom.rotation.y = -fa + Math.PI / 2;
      fNode.add(bloom);
      plantPivot.add(fNode);
      addSway(fNode, f * 1.2 + 0.3, 0.032);
    }
  } else if (profile.archetype === 'flowering') {
    // Multi-stemmed woody shrub with lush leaves and vibrant blooms
    const leafGeo = trackGeo(createArrowLeafGeo());
    const branchCount = 6;
    for (let b = 0; b < branchCount; b++) {
      const ba = (b / branchCount) * Math.PI * 2 + 0.25;
      const br = 0.14 + (b % 2) * 0.09;
      const bh = 0.68 + (b % 3) * 0.22;
      const bNode = new THREE.Group();
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(Math.cos(ba) * br * 0.5, bh * 0.55, Math.sin(ba) * br * 0.5),
        new THREE.Vector3(Math.cos(ba) * br * 1.5, bh, Math.sin(ba) * br * 1.5),
      ]);
      const branchMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 12, 0.015, 7, false)), barkMat);
      branchMesh.castShadow = true;
      bNode.add(branchMesh);

      for (let l = 0; l < 6; l++) {
        const lt = 0.35 + (l / 5) * 0.62;
        const pt = curve.getPoint(lt);
        const leaf = new THREE.Mesh(leafGeo, leafMat);
        leaf.position.copy(pt);
        leaf.rotation.order = 'YXZ';
        leaf.rotation.y = ba + l * 1.7;
        leaf.rotation.x = -0.82 - (l % 2) * 0.25;
        leaf.scale.setScalar(0.36 + (l % 3) * 0.07);
        leaf.castShadow = true;
        leaf.receiveShadow = true;
        bNode.add(leaf);
      }

      const tip = curve.getPoint(1);
      const bloom = createFlowerHead(profile.flowerColor || '#D93B52', '#F2C14E', trackGeo, trackMat, 1.05, false);
      bloom.position.copy(tip).add(new THREE.Vector3(0, 0.02, 0));
      bloom.rotation.set(-0.35, ba, 0);
      bNode.add(bloom);

      if (b % 2 === 0) {
        const sideBloom = createFlowerHead(profile.flowerColor || '#D93B52', '#F2C14E', trackGeo, trackMat, 0.85, false);
        sideBloom.position.copy(curve.getPoint(0.72)).add(new THREE.Vector3(Math.cos(ba + 0.7) * 0.08, 0.05, Math.sin(ba + 0.7) * 0.08));
        sideBloom.rotation.set(-0.55, ba + 0.8, 0);
        bNode.add(sideBloom);
      }

      plantPivot.add(bNode);
      addSway(bNode, b * 0.9, 0.028);
    }
  } else if (profile.archetype === 'fern') {
    const frondCount = 20;
    const leafletGeo = trackGeo(createLanceLeafGeo(0.032, 0.14, 0.04));
    for (let i = 0; i < frondCount; i++) {
      const tier = i / frondCount;
      const a = i * 2.39996;
      const len = 0.56 + (1 - tier) * 0.42;
      const lift = 0.28 + tier * 0.52;
      const pivot = new THREE.Group();
      pivot.rotation.y = a;

      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.02, 0),
        new THREE.Vector3(0, lift * 0.78, len * 0.34),
        new THREE.Vector3(0, lift * 0.72, len * 0.74),
        new THREE.Vector3(0, lift * 0.22 - 0.16, len),
      ]);
      const stem = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 12, 0.007, 5, false)), stemMat);
      stem.castShadow = true;
      pivot.add(stem);

      const pairs = 10;
      for (let p = 1; p <= pairs; p++) {
        const t = 0.18 + (p / pairs) * 0.8;
        const pt = curve.getPoint(t);
        const s = (1 - t * 0.52) * 0.95;
        [-1, 1].forEach((side) => {
          const lf = new THREE.Mesh(leafletGeo, leafMat);
          lf.position.copy(pt);
          lf.rotation.order = 'YXZ';
          lf.rotation.y = side * 1.25;
          lf.rotation.x = -0.65 - t * 0.25;
          lf.scale.setScalar(s);
          lf.castShadow = true;
          pivot.add(lf);
        });
      }
      plantPivot.add(pivot);
      addSway(pivot, i * 0.45, 0.036);
    }
  } else {
    // Broadleaf ornamental rosette (Aglaonema, Syngonium, Croton, Bird of Paradise)
    const leafGeo = trackGeo(createArrowLeafGeo());
    const count = 14;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const a = i * 2.39996;
      const spread = 0.08 + (1 - t * 0.55) * 0.24;
      const topY = 0.26 + t * 0.46;
      const node = new THREE.Group();
      const petiole = new THREE.Mesh(
        makeCurvedTube(
          [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(Math.cos(a) * spread * 0.55, topY * 0.6, Math.sin(a) * spread * 0.55),
            new THREE.Vector3(Math.cos(a) * spread, topY, Math.sin(a) * spread),
          ],
          0.012,
          6
        ),
        stemMat
      );
      petiole.castShadow = true;
      node.add(petiole);

      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.set(Math.cos(a) * spread, topY, Math.sin(a) * spread);
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = -a + Math.PI / 2;
      leaf.rotation.x = -0.65 - (1 - t) * 0.45;
      leaf.scale.setScalar(0.68 + (i % 3) * 0.14);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      node.add(leaf);
      plantPivot.add(node);
      addSway(node, i * 0.6, 0.028);
    }
  }

  const applyPlantScale = (scale: number) => {
    plantPivot.scale.setScalar(scale);
  };
  applyPlantScale(options.plantScale ?? 1.0);

  return {
    group: root,
    plantPivot,
    swayNodes,
    profile,
    applyPotStyle,
    applyPlantScale,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

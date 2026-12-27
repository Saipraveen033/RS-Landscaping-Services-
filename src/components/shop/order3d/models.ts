import * as THREE from 'three';

export interface BuiltPlant {
  group: THREE.Group;
  leavesGroup: THREE.Group;
  collarMesh: THREE.Mesh;
}

export interface BuiltBox {
  group: THREE.Group;
  flaps: THREE.Group[];
  tapeSeal: THREE.Mesh;
  innerPlantSlot: THREE.Group;
}

export interface BuiltTruck {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  headlightMats: THREE.MeshStandardMaterial[];
  headlightBeams: THREE.Mesh[];
  cargoSlot: THREE.Group;
}

const POT_PALETTES = [
  0xc97b55, // terracotta
  0xebe6d9, // ivory ceramic
  0x234d37, // deep green ceramic
  0xb98d66, // sandstone
  0xd9d2c4, // warm stone
];

function createLeafShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.18, 0.12, 0.22, 0.36, 0, 0.56);
  s.bezierCurveTo(-0.22, 0.36, -0.18, 0.12, 0, 0);
  return s;
}

function makePlantSilhouette(
  name: string,
  potIndex: number
): { leavesGroup: THREE.Group; potHeight: number; potColor: number } {
  const lower = name.toLowerCase();
  const potHeight = lower.includes('palm') || lower.includes('dracaena') || lower.includes('bamboo') ? 0.56 : 0.44;
  const potColor = POT_PALETTES[potIndex % POT_PALETTES.length];
  const leavesGroup = new THREE.Group();
  leavesGroup.position.y = potHeight - 0.04;

  const isFlowering =
    lower.includes('rose') ||
    lower.includes('jasmine') ||
    lower.includes('hibiscus') ||
    lower.includes('ixora') ||
    lower.includes('nandi') ||
    lower.includes('petunia') ||
    lower.includes('bougainvillea');
  const isCroton = lower.includes('croton') || lower.includes('aglaonema') || lower.includes('pink') || lower.includes('colour');
  const isSucculent = lower.includes('snake') || lower.includes('aloe') || lower.includes('jade') || lower.includes('agave');
  const isArching = lower.includes('spider') || lower.includes('pothos') || lower.includes('money') || lower.includes('palm') || lower.includes('fern');
  const isMonstera = lower.includes('monstera') || lower.includes('alocasia') || lower.includes('philodendron') || lower.includes('broken heart');
  const isTall = lower.includes('dracaena') || lower.includes('schefflera') || lower.includes('bamboo') || lower.includes('song of india') || lower.includes('tulasi') || lower.includes('tulsi') || lower.includes('mahabilvam');

  const leafShape = createLeafShape();
  const leafGeo = new THREE.ShapeGeometry(leafShape, 8);
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x2c5c31, roughness: 0.78 });

  if (isSucculent) {
    // Architectural upright rosette blades
    const bladeGeo = new THREE.ConeGeometry(0.085, 0.72, 6);
    bladeGeo.scale(1, 1, 0.32);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: lower.includes('jade') ? 0x4b8750 : 0x3b7a48,
      roughness: 0.55,
      metalness: 0.02,
    });
    const count = 9;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const blade = new THREE.Mesh(bladeGeo, bladeMat);
      blade.position.set(Math.cos(a) * 0.1, 0.32, Math.sin(a) * 0.1);
      blade.rotation.y = -a + Math.PI / 2;
      blade.rotation.x = 0.12 + (i % 2) * 0.1;
      blade.scale.setScalar(0.85 + (i % 3) * 0.14);
      blade.castShadow = true;
      leavesGroup.add(blade);
    }
  } else if (isArching) {
    // Arching cascading leaves (Spider, Pothos, Palm, Fern)
    const leafMat = new THREE.MeshStandardMaterial({
      color: lower.includes('gold') ? 0x7cb04b : 0x2f7c3c,
      roughness: 0.52,
      side: THREE.DoubleSide,
    });
    const count = 12;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      const scaleLen = lower.includes('palm') ? 1.55 : 1.05;
      leaf.scale.set(0.42, scaleLen, 1);
      leaf.position.set(Math.cos(a) * 0.08, 0.12 + (i % 3) * 0.08, Math.sin(a) * 0.08);
      leaf.rotation.y = -a + Math.PI / 2;
      leaf.rotation.x = 0.95 + (i % 2) * 0.25;
      leaf.castShadow = true;
      leavesGroup.add(leaf);
    }
  } else if (isMonstera) {
    // Large glossy sculptural broad leaves on curved petioles
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x1e5c31,
      roughness: 0.36,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const count = 7;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.3;
      const h = 0.42 + (i % 3) * 0.16;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, h, 6), stemMat);
      stem.position.set(Math.cos(a) * 0.1, h / 2, Math.sin(a) * 0.1);
      stem.rotation.z = -Math.cos(a) * 0.34;
      stem.rotation.x = Math.sin(a) * 0.34;
      stem.castShadow = true;
      leavesGroup.add(stem);

      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.scale.set(1.15, 1.05, 1);
      leaf.position.set(Math.cos(a) * 0.24, h - 0.02, Math.sin(a) * 0.24);
      leaf.rotation.y = -a + Math.PI / 2;
      leaf.rotation.x = 1.08 + (i % 2) * 0.14;
      leaf.castShadow = true;
      leavesGroup.add(leaf);
    }
  } else {
    // Multi-stem branching foliage (Dracaena, Schefflera, Croton, Tulasi, Flowering shrubs)
    const stemCount = isTall ? 3 : 2;
    const baseHue = isCroton ? 0xc24f2d : 0x2f7539;
    const altHue = isCroton ? 0xe0a12a : 0x459449;
    const leafMatA = new THREE.MeshStandardMaterial({ color: baseHue, roughness: 0.48, side: THREE.DoubleSide });
    const leafMatB = new THREE.MeshStandardMaterial({ color: altHue, roughness: 0.5, side: THREE.DoubleSide });

    for (let s = 0; s < stemCount; s++) {
      const sa = (s / stemCount) * Math.PI * 2;
      const r = stemCount > 1 ? 0.09 : 0;
      const sh = isTall ? 0.62 + s * 0.12 : 0.42 + s * 0.08;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, sh, 7), new THREE.MeshStandardMaterial({ color: 0x5c4732, roughness: 0.85 }));
      stem.position.set(Math.cos(sa) * r, sh / 2, Math.sin(sa) * r);
      stem.castShadow = true;
      leavesGroup.add(stem);

      const leafCount = 7;
      for (let i = 0; i < leafCount; i++) {
        const a = (i / leafCount) * Math.PI * 2 + s * 0.8;
        const leaf = new THREE.Mesh(leafGeo, i % 2 === 0 ? leafMatA : leafMatB);
        leaf.scale.set(0.65, 0.72, 1);
        leaf.position.set(Math.cos(sa) * r, sh - 0.04 + (i % 2) * 0.07, Math.sin(sa) * r);
        leaf.rotation.y = -a;
        leaf.rotation.x = 0.85 + (i % 3) * 0.18;
        leaf.castShadow = true;
        leavesGroup.add(leaf);
      }

      if (isFlowering) {
        const bloomColor = lower.includes('jasmine') || lower.includes('nandi')
          ? 0xfffaf0
          : lower.includes('rose')
            ? 0xd63b54
            : 0xe6513a;
        const bloomMat = new THREE.MeshStandardMaterial({ color: bloomColor, roughness: 0.45 });
        for (let b = 0; b < 3; b++) {
          const ba = (b / 3) * Math.PI * 2 + s;
          const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.07, 1), bloomMat);
          bloom.position.set(
            Math.cos(sa) * r + Math.cos(ba) * 0.18,
            sh + 0.08 + (b % 2) * 0.06,
            Math.sin(sa) * r + Math.sin(ba) * 0.18
          );
          bloom.castShadow = true;
          leavesGroup.add(bloom);
        }
      }
    }
  }

  return { leavesGroup, potHeight, potColor };
}

export function buildPottedPlant(speciesName: string, index: number): BuiltPlant {
  const group = new THREE.Group();
  const { leavesGroup, potHeight, potColor } = makePlantSilhouette(speciesName, index);

  // Saucer (grounded at y = 0)
  const saucerMat = new THREE.MeshStandardMaterial({ color: potColor, roughness: 0.72, metalness: 0.04 });
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.05, 20), saucerMat);
  saucer.position.y = 0.025;
  saucer.castShadow = true;
  saucer.receiveShadow = true;
  group.add(saucer);

  // Tapered pot body via LatheGeometry
  const pts = [
    new THREE.Vector2(0.0, 0.04),
    new THREE.Vector2(0.2, 0.04),
    new THREE.Vector2(0.27, potHeight - 0.06),
    new THREE.Vector2(0.3, potHeight - 0.05),
    new THREE.Vector2(0.3, potHeight),
    new THREE.Vector2(0.26, potHeight),
    new THREE.Vector2(0.25, potHeight - 0.06),
  ];
  const potGeo = new THREE.LatheGeometry(pts, 24);
  const potMat = new THREE.MeshStandardMaterial({ color: potColor, roughness: 0.65, metalness: 0.06 });
  const pot = new THREE.Mesh(potGeo, potMat);
  pot.castShadow = true;
  pot.receiveShadow = true;
  group.add(pot);

  // Soil mound inside pot
  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.255, 0.255, 0.05, 18),
    new THREE.MeshStandardMaterial({ color: 0x3b2a1f, roughness: 0.96 })
  );
  soil.position.y = potHeight - 0.05;
  soil.receiveShadow = true;
  group.add(soil);

  // Protective tissue wrap collar (hidden until Scene 3 packaging)
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe2,
    roughness: 0.88,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95,
  });
  const collarMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.26, potHeight + 0.08, 18, 1, true), collarMat);
  collarMesh.position.y = (potHeight + 0.08) / 2 + 0.02;
  collarMesh.visible = false;
  collarMesh.scale.set(0.01, 0.01, 0.01);
  group.add(collarMesh);

  group.add(leavesGroup);
  return { group, leavesGroup, collarMesh };
}

export function buildCardboardBox(logoTex: THREE.CanvasTexture): BuiltBox {
  const group = new THREE.Group();
  const w = 0.84;
  const h = 0.72;
  const d = 0.84;
  const thick = 0.028;

  const sideMat = new THREE.MeshStandardMaterial({ map: logoTex, roughness: 0.82, metalness: 0.0 });
  const plainMat = new THREE.MeshStandardMaterial({ color: 0xc8a173, roughness: 0.86, metalness: 0.0 });
  const insideMat = new THREE.MeshStandardMaterial({ color: 0xa68055, roughness: 0.9 });

  // Bottom
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(w, thick, d), plainMat);
  bottom.position.y = thick / 2;
  bottom.castShadow = true;
  bottom.receiveShadow = true;
  group.add(bottom);

  // 4 Walls
  const front = new THREE.Mesh(new THREE.BoxGeometry(w, h, thick), sideMat);
  front.position.set(0, h / 2, d / 2 - thick / 2);
  front.castShadow = true;
  front.receiveShadow = true;
  group.add(front);

  const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, thick), sideMat);
  back.position.set(0, h / 2, -d / 2 + thick / 2);
  back.castShadow = true;
  back.receiveShadow = true;
  group.add(back);

  const left = new THREE.Mesh(new THREE.BoxGeometry(thick, h, d - thick * 2), sideMat);
  left.position.set(-w / 2 + thick / 2, h / 2, 0);
  left.castShadow = true;
  left.receiveShadow = true;
  group.add(left);

  const right = new THREE.Mesh(new THREE.BoxGeometry(thick, h, d - thick * 2), sideMat);
  right.position.set(w / 2 - thick / 2, h / 2, 0);
  right.castShadow = true;
  right.receiveShadow = true;
  group.add(right);

  // Hinged top flaps
  const flaps: THREE.Group[] = [];
  const flapGeoZ = new THREE.BoxGeometry(w, thick, d * 0.5);
  const flapGeoX = new THREE.BoxGeometry(w * 0.5, thick, d);

  const fFront = new THREE.Group();
  fFront.position.set(0, h, d / 2);
  const ffMesh = new THREE.Mesh(flapGeoZ, insideMat);
  ffMesh.position.set(0, 0, -d * 0.25);
  ffMesh.castShadow = true;
  fFront.add(ffMesh);
  fFront.rotation.x = 1.9; // open outward
  group.add(fFront);
  flaps.push(fFront);

  const fBack = new THREE.Group();
  fBack.position.set(0, h, -d / 2);
  const fbMesh = new THREE.Mesh(flapGeoZ, insideMat);
  fbMesh.position.set(0, 0, d * 0.25);
  fbMesh.castShadow = true;
  fBack.add(fbMesh);
  fBack.rotation.x = -1.9;
  group.add(fBack);
  flaps.push(fBack);

  const fLeft = new THREE.Group();
  fLeft.position.set(-w / 2, h, 0);
  const flMesh = new THREE.Mesh(flapGeoX, plainMat);
  flMesh.position.set(w * 0.25, 0, 0);
  flMesh.castShadow = true;
  fLeft.add(flMesh);
  fLeft.rotation.z = 1.95;
  group.add(fLeft);
  flaps.push(fLeft);

  const fRight = new THREE.Group();
  fRight.position.set(w / 2, h, 0);
  const frMesh = new THREE.Mesh(flapGeoX, plainMat);
  frMesh.position.set(-w * 0.25, 0, 0);
  frMesh.castShadow = true;
  fRight.add(frMesh);
  fRight.rotation.z = -1.95;
  group.add(fRight);
  flaps.push(fRight);

  // Branded forest green tape seal strip (hidden until flaps close)
  const tapeSeal = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.018, d + 0.02),
    new THREE.MeshStandardMaterial({ color: 0x143a28, roughness: 0.42 })
  );
  tapeSeal.position.set(0, h + 0.022, 0);
  tapeSeal.scale.set(1, 1, 0.01);
  tapeSeal.visible = false;
  group.add(tapeSeal);

  const innerPlantSlot = new THREE.Group();
  innerPlantSlot.position.y = thick;
  group.add(innerPlantSlot);

  return { group, flaps, tapeSeal, innerPlantSlot };
}

export function buildPackingTable(woodTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  const topMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.62, metalness: 0.02 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x143a28, roughness: 0.42, metalness: 0.55 });

  // Tabletop
  const top = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 1.8), topMat);
  top.position.y = 1.05;
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  // Lower shelf
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.08, 1.5), topMat);
  shelf.position.y = 0.34;
  shelf.receiveShadow = true;
  group.add(shelf);

  // 4 Powder-coated legs
  const legGeo = new THREE.BoxGeometry(0.1, 1.05, 0.1);
  const legCoords = [
    [-1.44, -0.74],
    [1.44, -0.74],
    [-1.44, 0.74],
    [1.44, 0.74],
  ];
  for (const [lx, lz] of legCoords) {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(lx, 0.525, lz);
    leg.castShadow = true;
    group.add(leg);
  }

  // Green tape roll prop
  const tape = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.045, 10, 20),
    new THREE.MeshStandardMaterial({ color: 0x143a28, roughness: 0.4 })
  );
  tape.position.set(-1.18, 1.165, 0.52);
  tape.rotation.x = Math.PI / 2;
  tape.castShadow = true;
  group.add(tape);

  // Kraft wrap roll prop
  const kraft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.7, 16),
    new THREE.MeshStandardMaterial({ color: 0xd4b082, roughness: 0.85 })
  );
  kraft.position.set(1.16, 1.23, -0.45);
  kraft.rotation.z = Math.PI / 2;
  kraft.castShadow = true;
  group.add(kraft);

  return group;
}

export function buildWorkerHands(): THREE.Group {
  const hands = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc9926d, roughness: 0.68 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0x143a28, roughness: 0.75 });

  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.24), skinMat);
    palm.castShadow = true;
    arm.add(palm);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.09, 4, 8), skinMat);
    thumb.position.set(-side * 0.08, 0.02, 0.08);
    thumb.rotation.z = side * 0.6;
    arm.add(thumb);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.5, 12), cuffMat);
    sleeve.position.set(side * 0.28, 0.04, -0.02);
    sleeve.rotation.z = Math.PI / 2;
    sleeve.castShadow = true;
    arm.add(sleeve);

    arm.position.set(side * 0.58, 0, 0);
    hands.add(arm);
  }

  hands.visible = false;
  return hands;
}

export function buildDeliveryTruck(sideTex: THREE.CanvasTexture): BuiltTruck {
  const group = new THREE.Group();

  const whitePaint = new THREE.MeshPhysicalMaterial({
    color: 0xf9faf7,
    roughness: 0.22,
    metalness: 0.06,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const greenPaint = new THREE.MeshPhysicalMaterial({
    color: 0x143a28,
    roughness: 0.26,
    metalness: 0.12,
    clearcoat: 0.7,
    clearcoatRoughness: 0.18,
  });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x262b28, roughness: 0.52, metalness: 0.68 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1b1d1c, roughness: 0.88, metalness: 0.04 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd9dedb, roughness: 0.22, metalness: 0.88 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b3640,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1,
    transparent: true,
    opacity: 0.86,
  });
  const cargoInteriorMat = new THREE.MeshStandardMaterial({ color: 0x434a45, roughness: 0.88 });

  // Truck orientation: faces +Z (front cab at +Z, rear cargo doors at -Z)
  // Chassis frame
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 4.9), darkMetal);
  chassis.position.set(0, 0.55, 0.0);
  chassis.castShadow = true;
  group.add(chassis);

  // Hollow Cargo Box (so boxes sit inside)
  const cargoW = 2.08;
  const cargoH = 1.98;
  const cargoL = 3.2;
  const cargoCenterZ = -0.82;
  const cargoFloorY = 0.68;
  const wallT = 0.08;

  // Cargo Floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(cargoW, wallT, cargoL), cargoInteriorMat);
  floor.position.set(0, cargoFloorY, cargoCenterZ);
  floor.receiveShadow = true;
  group.add(floor);

  // Cargo Roof (green trim band)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(cargoW, wallT, cargoL), whitePaint);
  roof.position.set(0, cargoFloorY + cargoH, cargoCenterZ);
  roof.castShadow = true;
  group.add(roof);

  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(cargoW + 0.04, 0.1, cargoL + 0.04), greenPaint);
  roofTrim.position.set(0, cargoFloorY + cargoH + 0.04, cargoCenterZ);
  group.add(roofTrim);

  // Front cargo bulkhead
  const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(cargoW, cargoH, wallT), whitePaint);
  bulkhead.position.set(0, cargoFloorY + cargoH / 2, cargoCenterZ + cargoL / 2 - wallT / 2);
  bulkhead.castShadow = true;
  group.add(bulkhead);

  // Side walls + crisp RS Landscaping logo panels on both sides
  const sideLogoMat = new THREE.MeshStandardMaterial({
    map: sideTex,
    roughness: 0.28,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(wallT, cargoH, cargoL), whitePaint);
    wall.position.set(side * (cargoW / 2 - wallT / 2), cargoFloorY + cargoH / 2, cargoCenterZ);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);

    const logoPanel = new THREE.Mesh(new THREE.PlaneGeometry(cargoL - 0.18, cargoH - 0.22), sideLogoMat);
    logoPanel.position.set(side * (cargoW / 2 + 0.01), cargoFloorY + cargoH / 2, cargoCenterZ);
    logoPanel.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
    group.add(logoPanel);
  }

  // Rear Hinged Doors (at z = cargoCenterZ - cargoL / 2)
  const rearZ = cargoCenterZ - cargoL / 2;
  const doorW = (cargoW - 0.12) / 2;
  const doorGeo = new THREE.BoxGeometry(doorW, cargoH - 0.1, wallT);

  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.position.set(-cargoW / 2 + 0.04, cargoFloorY + cargoH / 2, rearZ);
  const ld = new THREE.Mesh(doorGeo, greenPaint);
  ld.position.set(doorW / 2, 0, 0);
  ld.castShadow = true;
  leftDoorPivot.add(ld);
  group.add(leftDoorPivot);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.position.set(cargoW / 2 - 0.04, cargoFloorY + cargoH / 2, rearZ);
  const rd = new THREE.Mesh(doorGeo, greenPaint);
  rd.position.set(-doorW / 2, 0, 0);
  rd.castShadow = true;
  rightDoorPivot.add(rd);
  group.add(rightDoorPivot);

  // Rear green bumper step
  const rearStep = new THREE.Mesh(new THREE.BoxGeometry(cargoW, 0.16, 0.26), darkMetal);
  rearStep.position.set(0, 0.48, rearZ - 0.08);
  group.add(rearStep);

  // Front Cab (+Z)
  const cabBody = new THREE.Mesh(new THREE.BoxGeometry(1.94, 1.56, 1.48), whitePaint);
  cabBody.position.set(0, 1.42, 1.62);
  cabBody.castShadow = true;
  cabBody.receiveShadow = true;
  group.add(cabBody);

  // Cab green lower apron / front bumper
  const cabSkirt = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.42, 1.52), greenPaint);
  cabSkirt.position.set(0, 0.8, 1.64);
  cabSkirt.castShadow = true;
  group.add(cabSkirt);

  // Front Windshield
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.72, 0.06), glassMat);
  windshield.position.set(0, 1.68, 2.35);
  group.add(windshield);

  // Side cab windows
  for (const side of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.64, 0.92), glassMat);
    win.position.set(side * 0.96, 1.66, 1.68);
    group.add(win);

    // Wing mirrors
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.08), darkMetal);
    mirror.position.set(side * 1.12, 1.62, 2.1);
    group.add(mirror);
  }

  // Front Grille
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.34, 0.05), darkMetal);
  grille.position.set(0, 1.04, 2.37);
  group.add(grille);

  // Headlights + Light Beam Cones (turn on in Scene 5)
  const headlightMats: THREE.MeshStandardMaterial[] = [];
  const headlightBeams: THREE.Mesh[] = [];
  const beamGeo = new THREE.ConeGeometry(0.75, 3.6, 16, 1, true);
  beamGeo.rotateX(-Math.PI / 2);
  beamGeo.translate(0, 0, 1.8);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff3c4,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  for (const side of [-1, 1]) {
    const hMat = new THREE.MeshStandardMaterial({
      color: 0xf8f6e8,
      emissive: 0xffe49c,
      emissiveIntensity: 0.05,
      roughness: 0.15,
    });
    headlightMats.push(hMat);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.06), hMat);
    hl.position.set(side * 0.72, 1.02, 2.37);
    group.add(hl);

    const beam = new THREE.Mesh(beamGeo, beamMat.clone());
    beam.position.set(side * 0.72, 1.0, 2.4);
    group.add(beam);
    headlightBeams.push(beam);
  }

  // Rear red taillights
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x992020, emissive: 0xdd2222, emissiveIntensity: 0.25, roughness: 0.3 });
  for (const side of [-1, 1]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.05), tailMat);
    tl.position.set(side * 0.78, 0.56, rearZ - 0.16);
    group.add(tl);
  }

  // 4 Rotating Composite Wheels (bottom flush at y = 0)
  const wheels: THREE.Object3D[] = [];
  const wheelPositions: [number, number, number][] = [
    [-0.96, 0.42, 1.56],
    [0.96, 0.42, 1.56],
    [-0.96, 0.42, -1.32],
    [0.96, 0.42, -1.32],
  ];
  const tireGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.3, 18);
  rimGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.BoxGeometry(0.32, 0.06, 0.34);

  for (const [wx, wy, wz] of wheelPositions) {
    const wGroup = new THREE.Group();
    wGroup.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    wGroup.add(tire);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    wGroup.add(rim);
    const spoke = new THREE.Mesh(hubGeo, darkMetal);
    wGroup.add(spoke);
    group.add(wGroup);
    wheels.push(wGroup);
  }

  // Cargo interior slot where packed boxes / plants rest
  const cargoSlot = new THREE.Group();
  cargoSlot.position.set(0, cargoFloorY + wallT / 2, cargoCenterZ);
  group.add(cargoSlot);

  return { group, wheels, leftDoorPivot, rightDoorPivot, headlightMats, headlightBeams, cargoSlot };
}

export function buildRoadsideTree(seed: number): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.16, 1.15, 8),
    new THREE.MeshStandardMaterial({ color: 0x6b4e35, roughness: 0.9 })
  );
  trunk.position.y = 0.575;
  trunk.castShadow = true;
  tree.add(trunk);

  const canopyColor = seed % 2 === 0 ? 0x2f6f3e : 0x3f8548;
  const canopyMat = new THREE.MeshStandardMaterial({ color: canopyColor, roughness: 0.72 });
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 1), canopyMat);
  c1.position.set(0, 1.55, 0);
  c1.castShadow = true;
  tree.add(c1);

  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 1), canopyMat);
  c2.position.set(0.32, 1.9, 0.18);
  c2.castShadow = true;
  tree.add(c2);

  return tree;
}

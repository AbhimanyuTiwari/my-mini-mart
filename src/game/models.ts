import * as THREE from 'three';
import { ProductId } from '../config/types';
import {
  getCowSpotTexture,
  getProductSignTexture,
  getSoilTexture,
  getStripedAwningTexture,
  getWoodPlankTexture,
} from './textures';

export interface CharacterRig {
  group: THREE.Group;
  body: THREE.Group;
  headGroup: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  stackAnchor: THREE.Group;
  crown?: THREE.Group;
  walkPhase: number;
  smoothSpeed: number;
}

const productPrototypeCache = new Map<ProductId, THREE.Group>();
const HAIR_COLORS = ['#451a03', '#78350f', '#1f2937', '#b45309', '#9a3412'];
let hairColorIdx = 0;

// Shared lightweight character geometry/material caches
let sharedShadowGeo: THREE.CircleGeometry | null = null;
let sharedShadowMat: THREE.MeshBasicMaterial | null = null;
let sharedLegGeo: THREE.CapsuleGeometry | null = null;
let sharedShoeGeo: THREE.BoxGeometry | null = null;
let sharedSoleGeo: THREE.BoxGeometry | null = null;
let sharedSoleMat: THREE.MeshStandardMaterial | null = null;
let sharedTorsoGeo: THREE.CapsuleGeometry | null = null;
let sharedArmGeo: THREE.CapsuleGeometry | null = null;
let sharedHandGeo: THREE.SphereGeometry | null = null;
let sharedNeckGeo: THREE.CylinderGeometry | null = null;
let sharedHeadGeo: THREE.SphereGeometry | null = null;
let sharedEarGeo: THREE.SphereGeometry | null = null;
let sharedEyeWhiteGeo: THREE.SphereGeometry | null = null;
let sharedEyePupilGeo: THREE.SphereGeometry | null = null;
let sharedEyeShineGeo: THREE.SphereGeometry | null = null;
let sharedEyebrowGeo: THREE.BoxGeometry | null = null;
let sharedNoseGeo: THREE.SphereGeometry | null = null;
let sharedBlushGeo: THREE.SphereGeometry | null = null;
let sharedSmileGeo: THREE.TorusGeometry | null = null;
let sharedEyeWhiteMat: THREE.MeshStandardMaterial | null = null;
let sharedEyePupilMat: THREE.MeshStandardMaterial | null = null;
let sharedEyeShineMat: THREE.MeshBasicMaterial | null = null;
let sharedBlushMat: THREE.MeshBasicMaterial | null = null;
let sharedSmileMat: THREE.MeshBasicMaterial | null = null;

function ensureSharedCharAssets(): void {
  if (sharedShadowGeo) return;
  sharedShadowGeo = new THREE.CircleGeometry(0.44, 18);
  sharedShadowMat = new THREE.MeshBasicMaterial({
    color: '#1e1b18',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  sharedLegGeo = new THREE.CapsuleGeometry(0.105, 0.24, 6, 10);
  sharedShoeGeo = new THREE.BoxGeometry(0.20, 0.11, 0.30);
  sharedSoleGeo = new THREE.BoxGeometry(0.21, 0.04, 0.31);
  sharedSoleMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 });
  sharedTorsoGeo = new THREE.CapsuleGeometry(0.26, 0.28, 8, 14);
  sharedArmGeo = new THREE.CapsuleGeometry(0.085, 0.22, 6, 8);
  sharedHandGeo = new THREE.SphereGeometry(0.085, 8, 8);
  sharedNeckGeo = new THREE.CylinderGeometry(0.10, 0.12, 0.14, 10);
  sharedHeadGeo = new THREE.SphereGeometry(0.38, 18, 16);
  sharedEarGeo = new THREE.SphereGeometry(0.085, 10, 8);
  sharedEyeWhiteGeo = new THREE.SphereGeometry(0.07, 10, 8);
  sharedEyePupilGeo = new THREE.SphereGeometry(0.045, 10, 8);
  sharedEyeShineGeo = new THREE.SphereGeometry(0.019, 8, 8);
  sharedEyebrowGeo = new THREE.BoxGeometry(0.11, 0.028, 0.025);
  sharedNoseGeo = new THREE.SphereGeometry(0.044, 8, 8);
  sharedBlushGeo = new THREE.SphereGeometry(0.06, 8, 8);
  sharedSmileGeo = new THREE.TorusGeometry(0.082, 0.019, 6, 12, Math.PI);
  sharedEyeWhiteMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2 });
  sharedEyePupilMat = new THREE.MeshStandardMaterial({ color: '#1e1b18', roughness: 0.15 });
  sharedEyeShineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  sharedBlushMat = new THREE.MeshBasicMaterial({
    color: '#fb7185',
    transparent: true,
    opacity: 0.65,
  });
  sharedSmileMat = new THREE.MeshBasicMaterial({ color: '#7c2d12' });
}

function enableShadows(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

function buildProductPrototype(productId: ProductId): THREE.Group {
  const g = new THREE.Group();
  switch (productId) {
    case 'tomato': {
      const berry = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 14, 12),
        new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.22, metalness: 0.05 })
      );
      berry.scale.set(1.08, 0.9, 1.08);
      g.add(berry);
      const leaf = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.09, 5),
        new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.5 })
      );
      leaf.position.y = 0.2;
      leaf.rotation.x = Math.PI;
      g.add(leaf);
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.03, 0.09, 6),
        new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.7 })
      );
      stem.position.y = 0.24;
      g.add(stem);
      break;
    }
    case 'corn': {
      const cob = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.11, 0.28, 6, 12),
        new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.35 })
      );
      cob.rotation.z = 0.35;
      cob.position.y = 0.05;
      g.add(cob);
      const huskMat = new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.55 });
      const husk1 = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 6), huskMat);
      husk1.position.set(-0.08, -0.05, 0.05);
      husk1.rotation.z = 0.7;
      const husk2 = husk1.clone();
      husk2.position.set(0.09, -0.06, -0.04);
      husk2.rotation.z = -0.3;
      g.add(husk1, husk2);
      break;
    }
    case 'milk': {
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.14, 0.34, 12),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.18, metalness: 0.05 })
      );
      bottle.position.y = 0.04;
      const neck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.1, 0.12, 10),
        new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.2 })
      );
      neck.position.y = 0.24;
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, 0.06, 10),
        new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.3 })
      );
      cap.position.y = 0.32;
      const label = new THREE.Mesh(
        new THREE.CylinderGeometry(0.142, 0.142, 0.13, 12),
        new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.35 })
      );
      label.position.y = 0.03;
      g.add(bottle, neck, cap, label);
      break;
    }
    case 'jam': {
      // Glossy ruby-red glass jar with cream label & gingham cap
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.16, 0.28, 14),
        new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.16, metalness: 0.08 })
      );
      jar.position.y = 0.04;
      const label = new THREE.Mesh(
        new THREE.CylinderGeometry(0.162, 0.162, 0.13, 14),
        new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.45 })
      );
      label.position.y = 0.02;
      const labelDot = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 8, 8),
        new THREE.MeshStandardMaterial({ color: '#e11d48', roughness: 0.3 })
      );
      labelDot.position.set(0, 0.02, 0.14);
      const capRim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.145, 0.155, 0.05, 12),
        new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 })
      );
      capRim.position.y = 0.2;
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.14, 0.06, 12),
        new THREE.MeshStandardMaterial({ color: '#f87171', roughness: 0.4 })
      );
      cap.position.y = 0.25;
      g.add(jar, label, labelDot, capRim, cap);
      break;
    }
    case 'pizza': {
      // Golden wood-fired pizza with red sauce, melted cheese, pepperoni & basil
      const crust = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.22, 0.07, 16),
        new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.65 })
      );
      crust.position.y = 0.02;
      const sauce = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 0.03, 16),
        new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.4 })
      );
      sauce.position.y = 0.05;
      const cheese = new THREE.Mesh(
        new THREE.CylinderGeometry(0.185, 0.185, 0.03, 16),
        new THREE.MeshStandardMaterial({ color: '#fde047', roughness: 0.35 })
      );
      cheese.position.y = 0.065;
      g.add(crust, sauce, cheese);
      const pepMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.4 });
      for (const [px, pz] of [
        [-0.08, -0.06],
        [0.08, -0.05],
        [-0.05, 0.09],
        [0.09, 0.07],
      ]) {
        const pep = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.02, 10), pepMat);
        pep.position.set(px, 0.085, pz);
        g.add(pep);
      }
      const basilMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.6 });
      for (const [bx, bz] of [
        [0, 0],
        [0.02, -0.11],
      ]) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), basilMat);
        leaf.scale.set(1.4, 0.4, 0.9);
        leaf.position.set(bx, 0.092, bz);
        g.add(leaf);
      }
      break;
    }
    case 'coffee': {
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.1, 0.3, 12),
        new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.3 })
      );
      cup.position.y = 0.04;
      const sleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.132, 0.118, 0.14, 12),
        new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.7 })
      );
      sleeve.position.y = 0.03;
      const lid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 0.05, 12),
        new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.35 })
      );
      lid.position.y = 0.21;
      g.add(cup, sleeve, lid);
      break;
    }
  }
  enableShadows(g, true, true);
  return g;
}

export function createProductMesh(productId: ProductId, scale = 1): THREE.Group {
  let proto = productPrototypeCache.get(productId);
  if (!proto) {
    proto = buildProductPrototype(productId);
    productPrototypeCache.set(productId, proto);
  }
  const clone = proto.clone(true);
  clone.scale.setScalar(scale);
  return clone;
}

export function createCharacter(options: {
  shirtColor: string;
  apronColor?: string;
  hatColor?: string;
  skinColor?: string;
  isPlayer?: boolean;
  isVip?: boolean;
  scale?: number;
}): CharacterRig {
  ensureSharedCharAssets();
  const {
    shirtColor,
    apronColor,
    hatColor,
    skinColor = '#ffdbba',
    isPlayer = false,
    isVip = false,
    scale = 1,
  } = options;

  const group = new THREE.Group();

  // Ground contact shadow stays anchored on the floor while body bounces
  const shadow = new THREE.Mesh(sharedShadowGeo!, sharedShadowMat!);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  const body = new THREE.Group();
  group.add(body);

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.45 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.36 });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: isVip ? '#7c2d12' : '#334155',
    roughness: 0.52,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: isPlayer ? '#ef4444' : isVip ? '#d97706' : '#1e293b',
    roughness: 0.38,
  });

  // Hip-pivoted legs + cute sneakers (bottom of sole sits right at y ≈ 0.0)
  const makeLeg = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.145, 0.52, 0);

    const leg = new THREE.Mesh(sharedLegGeo!, pantsMat);
    leg.position.y = -0.21;
    pivot.add(leg);

    const shoe = new THREE.Mesh(sharedShoeGeo!, shoeMat);
    shoe.position.set(0, -0.445, 0.05);
    pivot.add(shoe);

    const sole = new THREE.Mesh(sharedSoleGeo!, sharedSoleMat!);
    sole.position.set(0, -0.50, 0.05);
    pivot.add(sole);

    return pivot;
  };
  const leftLegPivot = makeLeg(-1);
  const rightLegPivot = makeLeg(1);
  body.add(leftLegPivot, rightLegPivot);

  // Cute rounded torso
  const torso = new THREE.Mesh(sharedTorsoGeo!, shirtMat);
  torso.position.y = 0.82;
  body.add(torso);

  if (apronColor) {
    const apronMat = new THREE.MeshStandardMaterial({ color: apronColor, roughness: 0.5 });
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.40, 0.16), apronMat);
    apron.position.set(0, 0.74, 0.16);
    body.add(apron);
    const pocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.12, 0.04),
      new THREE.MeshStandardMaterial({ color: '#fef9c3', roughness: 0.5 })
    );
    pocket.position.set(0, 0.67, 0.25);
    body.add(pocket);
  }

  // Shoulder-pivoted arms + skin hands
  const makeArm = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.34, 0.98, 0);
    pivot.rotation.z = side * -0.16;

    const arm = new THREE.Mesh(sharedArmGeo!, shirtMat);
    arm.position.y = -0.17;
    pivot.add(arm);

    const hand = new THREE.Mesh(sharedHandGeo!, skinMat);
    hand.position.y = -0.34;
    pivot.add(hand);

    return pivot;
  };
  const leftArmPivot = makeArm(-1);
  const rightArmPivot = makeArm(1);
  body.add(leftArmPivot, rightArmPivot);

  // Neck separating torso from head
  const neck = new THREE.Mesh(sharedNeckGeo!, skinMat);
  neck.position.y = 1.13;
  body.add(neck);

  // Head group pivoted at neck (head sphere clearly above torso: y = 1.14..1.90)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.16, 0);
  body.add(headGroup);

  const head = new THREE.Mesh(sharedHeadGeo!, skinMat);
  head.position.y = 0.36;
  headGroup.add(head);

  // Ears (helps head read cleanly from every camera angle)
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(sharedEarGeo!, skinMat);
    ear.position.set(side * 0.365, 0.34, 0);
    headGroup.add(ear);
  }

  // Expressive face placed cleanly outside head radius (r = 0.38)
  const browColor = isVip ? '#b45309' : '#451a03';
  const browMat = new THREE.MeshStandardMaterial({ color: browColor, roughness: 0.7 });
  for (const side of [-1, 1]) {
    const sclera = new THREE.Mesh(sharedEyeWhiteGeo!, sharedEyeWhiteMat!);
    sclera.position.set(side * 0.135, 0.38, 0.328);

    const pupil = new THREE.Mesh(sharedEyePupilGeo!, sharedEyePupilMat!);
    pupil.position.set(side * 0.135, 0.38, 0.376);

    const shine = new THREE.Mesh(sharedEyeShineGeo!, sharedEyeShineMat!);
    shine.position.set(side * 0.135 + 0.017, 0.40, 0.408);

    const brow = new THREE.Mesh(sharedEyebrowGeo!, browMat);
    brow.position.set(side * 0.135, 0.475, 0.335);
    brow.rotation.z = side * -0.08;

    const blush = new THREE.Mesh(sharedBlushGeo!, sharedBlushMat!);
    blush.scale.set(1.25, 0.65, 0.42);
    blush.position.set(side * 0.215, 0.275, 0.315);

    headGroup.add(sclera, pupil, shine, brow, blush);
  }

  // Cute button nose
  const nose = new THREE.Mesh(sharedNoseGeo!, skinMat);
  nose.position.set(0, 0.315, 0.385);
  headGroup.add(nose);

  // Cheerful smile
  const smile = new THREE.Mesh(sharedSmileGeo!, sharedSmileMat!);
  smile.position.set(0, 0.245, 0.345);
  smile.rotation.z = Math.PI;
  headGroup.add(smile);

  // Hair or Cap (tilted backward slightly so face/eyes are NEVER covered!)
  const hairCol = isVip ? '#facc15' : HAIR_COLORS[hairColorIdx++ % HAIR_COLORS.length];
  const backHairMat = new THREE.MeshStandardMaterial({ color: hairCol, roughness: 0.65 });

  if (hatColor) {
    const capColor = isPlayer ? '#ef4444' : hatColor;
    const capMat = new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.42 });
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.402, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.42),
      capMat
    );
    cap.position.set(0, 0.40, -0.025);
    cap.rotation.x = -0.22;

    const brim = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.055, 0.24),
      new THREE.MeshStandardMaterial({ color: isPlayer ? '#b91c1c' : hatColor, roughness: 0.38 })
    );
    brim.position.set(0, 0.56, 0.28);
    brim.rotation.x = -0.08;

    // Back hair tuft under cap so rear silhouette looks warm & human
    const backHair = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 10, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.34),
      backHairMat
    );
    backHair.position.set(0, 0.35, -0.10);

    headGroup.add(backHair, cap, brim);

    if (isPlayer) {
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.14, 0.08),
        new THREE.MeshBasicMaterial({ color: '#ffffff' })
      );
      panel.position.set(0, 0.64, 0.25);
      panel.rotation.x = -0.35;
      headGroup.add(panel);
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.05, 0.09),
        new THREE.MeshBasicMaterial({ color: '#22c55e' })
      );
      stripe.position.set(0, 0.62, 0.265);
      stripe.rotation.x = -0.35;
      headGroup.add(stripe);
    }
  } else {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.402, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.46),
      backHairMat
    );
    hair.position.set(0, 0.39, -0.025);
    hair.rotation.x = -0.22;

    const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), backHairMat);
    tuft.position.set(0.04, 0.74, 0.05);
    headGroup.add(hair, tuft);
  }

  let crown: THREE.Group | undefined;
  if (isVip) {
    crown = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      metalness: 0.8,
      roughness: 0.2,
      emissive: '#d97706',
      emissiveIntensity: 0.35,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.14, 8), goldMat);
    crown.add(base);
    for (let i = 0; i < 5; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 6), goldMat);
      const a = (i / 5) * Math.PI * 2;
      spike.position.set(Math.cos(a) * 0.18, 0.14, Math.sin(a) * 0.18);
      crown.add(spike);
    }
    crown.position.y = 0.86;
    headGroup.add(crown);
  }

  // Carry stack anchor cleanly in front of the apron without blocking face
  const stackAnchor = new THREE.Group();
  stackAnchor.position.set(0, 0.78, 0.54);
  body.add(stackAnchor);

  group.scale.setScalar(scale);
  enableShadows(group, true, true);
  // Don't let the contact shadow blob cast or receive shadows
  shadow.castShadow = false;
  shadow.receiveShadow = false;

  return {
    group,
    body,
    headGroup,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    stackAnchor,
    crown,
    walkPhase: 0,
    smoothSpeed: 0,
  };
}

export function createCowMesh(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ map: getCowSpotTexture(), roughness: 0.65 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.68, 0.68), bodyMat);
  torso.position.y = 0.68;
  g.add(torso);

  const legMat = new THREE.MeshStandardMaterial({ color: '#f5f5f4', roughness: 0.7 });
  for (const [lx, lz] of [
    [-0.36, -0.2],
    [-0.36, 0.2],
    [0.36, -0.2],
    [0.36, 0.2],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.45, 8), legMat);
    leg.position.set(lx, 0.22, lz);
    g.add(leg);
  }

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.44), bodyMat);
  head.position.set(0.68, 0.88, 0);
  g.add(head);

  const snout = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.22, 0.36),
    new THREE.MeshStandardMaterial({ color: '#fda4af', roughness: 0.6 })
  );
  snout.position.set(0.92, 0.78, 0);
  g.add(snout);

  const hornMat = new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.5 });
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 6), hornMat);
    horn.position.set(0.62, 1.16, s * 0.18);
    g.add(horn);
  }

  enableShadows(g, true, true);
  return g;
}

export function createProducerStationMesh(
  productId: ProductId,
  awningA: string,
  awningB: string
): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: getWoodPlankTexture(), roughness: 0.7 });

  if (productId === 'tomato' || productId === 'corn') {
    // Raised garden bed with rich furrowed soil and wooden frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.32, 2.2), woodMat);
    frame.position.y = 0.16;
    g.add(frame);

    const soil = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.26, 1.9),
      new THREE.MeshStandardMaterial({ map: getSoilTexture(), roughness: 0.92 })
    );
    soil.position.y = 0.21;
    g.add(soil);

    // Corner wooden posts with tiny lantern/sign feel
    const postMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.7 });
    for (const [px, pz] of [
      [-1.22, -1.02],
      [1.22, -1.02],
      [-1.22, 1.02],
      [1.22, 1.02],
    ]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 0.16), postMat);
      post.position.set(px, 0.24, pz);
      g.add(post);
    }

    // Lush foliage sprouts
    const bushMat = new THREE.MeshStandardMaterial({
      color: productId === 'tomato' ? '#15803d' : '#4d7c0f',
      roughness: 0.7,
    });
    for (let i = -1; i <= 1; i++) {
      for (const j of [-0.45, 0.45]) {
        const bush = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), bushMat);
        bush.scale.set(1.1, 0.75, 1.1);
        bush.position.set(i * 0.68, 0.42, j);
        g.add(bush);
      }
    }
  } else if (productId === 'jam') {
    // Artisan Jam Kettle crafting counter with copper pot, simmering ruby jam & intake hopper
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.88, 1.75), woodMat);
    counter.position.set(0, 0.44, 0);
    g.add(counter);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(2.52, 0.1, 1.82),
      new THREE.MeshStandardMaterial({ color: '#be123c', roughness: 0.4 })
    );
    trim.position.set(0, 0.88, 0);
    g.add(trim);

    const kettleMat = new THREE.MeshStandardMaterial({
      color: '#b45309',
      metalness: 0.65,
      roughness: 0.28,
    });
    const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.48, 0.62, 16), kettleMat);
    kettle.position.set(-0.42, 1.2, -0.18);
    g.add(kettle);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.05, 8, 18), kettleMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(-0.42, 1.5, -0.18);
    g.add(rim);

    const jamSurface = new THREE.Mesh(
      new THREE.CylinderGeometry(0.49, 0.49, 0.06, 16),
      new THREE.MeshStandardMaterial({
        color: '#e11d48',
        emissive: '#9f1239',
        emissiveIntensity: 0.35,
        roughness: 0.18,
      })
    );
    jamSurface.position.set(-0.42, 1.48, -0.18);
    g.add(jamSurface);

    // Brass intake hopper on left for raw tomatoes
    const hopper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.18, 0.38, 10),
      new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.55, roughness: 0.32 })
    );
    hopper.position.set(-0.92, 1.12, 0.36);
    g.add(hopper);

    // Wooden stirring spoon resting inside kettle
    const spoon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.85, 8),
      new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.7 })
    );
    spoon.position.set(-0.32, 1.72, -0.2);
    spoon.rotation.z = -0.32;
    g.add(spoon);

    // Output tray on the right side of the counter
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.08, 1.15),
      new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.45 })
    );
    tray.position.set(0.55, 0.96, 0.08);
    g.add(tray);
  } else if (productId === 'milk') {
    // Cozy dairy pasture pen with wooden fence, corn feed trough, animated cow & milk crate table
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.14, 1.85),
      new THREE.MeshStandardMaterial({ color: '#86efac', roughness: 0.9 })
    );
    pad.position.y = 0.07;
    g.add(pad);

    // Fence rails
    const fenceMat = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.72 });
    const backRail = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.1, 0.1), fenceMat);
    backRail.position.set(0, 0.56, -0.84);
    const backRailLow = backRail.clone();
    backRailLow.position.y = 0.3;
    g.add(backRail, backRailLow);
    for (const px of [-1.18, -0.4, 0.4, 1.18]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.12), fenceMat);
      p.position.set(px, 0.36, -0.84);
      g.add(p);
    }
    const cow = createCowMesh();
    cow.position.set(-0.18, 0.1, -0.22);
    cow.rotation.y = 0.32;
    cow.name = 'dairy_cow';
    g.add(cow);

    // Wooden corn feed trough on left
    const trough = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.28, 0.48),
      woodMat
    );
    trough.position.set(-0.82, 0.26, 0.56);
    g.add(trough);
    const feed = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.12, 0.36),
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.85 })
    );
    feed.position.set(-0.82, 0.38, 0.56);
    g.add(feed);

    // Small milk crate table on right
    const milkTable = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 0.46, 0.72),
      new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.4 })
    );
    milkTable.position.set(0.76, 0.35, 0.46);
    g.add(milkTable);
  } else if (productId === 'pizza') {
    // Charming stone brick wood-fired pizza oven with glowing hearth & checkered pizzeria awning
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.9, 1.65), woodMat);
    counter.position.set(0, 0.45, 0);
    g.add(counter);

    const oven = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 1.12, 1.16),
      new THREE.MeshStandardMaterial({ color: '#d6d3d1', roughness: 0.8 })
    );
    oven.position.set(-0.38, 1.24, -0.15);
    g.add(oven);

    const roof = new THREE.Mesh(
      new THREE.CylinderGeometry(0.74, 0.82, 0.48, 12, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#c2410c', roughness: 0.65 })
    );
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.position.set(-0.38, 1.72, -0.15);
    g.add(roof);

    const glow = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.5, 0.15),
      new THREE.MeshStandardMaterial({
        color: '#fb923c',
        emissive: '#ea580c',
        emissiveIntensity: 1.4,
      })
    );
    glow.position.set(-0.38, 1.2, 0.42);
    g.add(glow);

    const chimney = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.2, 0.82, 10),
      new THREE.MeshStandardMaterial({ color: '#78716c', roughness: 0.75 })
    );
    chimney.position.set(-0.56, 2.32, -0.34);
    g.add(chimney);

    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(2.65, 0.18, 0.92),
      new THREE.MeshStandardMaterial({ map: getStripedAwningTexture('#dc2626', '#fffbeb'), roughness: 0.55 })
    );
    awning.position.set(0, 2.42, -0.35);
    awning.rotation.x = 0.22;
    g.add(awning);
    for (const px of [-1.14, 1.14]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 8), woodMat);
      p.position.set(px, 1.62, -0.68);
      g.add(p);
    }
  } else {
    // Artisan espresso cafe bar
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.95, 1.65), woodMat);
    base.position.y = 0.48;
    g.add(base);
    const machine = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 0.72, 0.72),
      new THREE.MeshStandardMaterial({ color: '#78350f', metalness: 0.5, roughness: 0.28 })
    );
    machine.position.set(0, 1.32, -0.15);
    g.add(machine);
    const brass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.35, 10),
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.85, roughness: 0.2 })
    );
    brass.position.set(0.32, 1.28, 0.26);
    g.add(brass);
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(2.7, 0.2, 0.95),
      new THREE.MeshStandardMaterial({ map: getStripedAwningTexture(awningA, awningB), roughness: 0.55 })
    );
    awning.position.set(0, 2.4, -0.35);
    awning.rotation.x = 0.22;
    g.add(awning);
    for (const px of [-1.15, 1.15]) {
      const p = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 1.5, 8),
        new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.5 })
      );
      p.position.set(px, 1.6, -0.68);
      g.add(p);
    }
  }

  enableShadows(g, true, true);
  return g;
}

export function createShelfMesh(accentColor: string, emoji = ''): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: getWoodPlankTexture('#d9a066', '#9a6330'), roughness: 0.55 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.42 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.8, 1.32), woodMat);
  base.position.y = 0.4;
  g.add(base);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.12, 1.42), accentMat);
  trim.position.y = 0.82;
  g.add(trim);

  // Subtle lip around shelf bin top
  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.14, 0.1), woodMat);
  frontLip.position.set(0, 0.9, 0.62);
  g.add(frontLip);

  // Upright wooden sign board with clear product emoji
  const signPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.1), woodMat);
  signPost.position.set(0, 1.0, -0.6);
  g.add(signPost);

  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.96, 0.86, 0.12),
    woodMat
  );
  signBoard.position.set(0, 1.38, -0.6);
  g.add(signBoard);

  if (emoji) {
    const signFaceMat = new THREE.MeshBasicMaterial({
      map: getProductSignTexture(emoji, accentColor),
    });
    const signFront = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.76), signFaceMat);
    signFront.position.set(0, 1.38, -0.53);
    const signBack = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.76), signFaceMat);
    signBack.rotation.y = Math.PI;
    signBack.position.set(0, 1.38, -0.67);
    g.add(signFront, signBack);
  }

  enableShadows(g, true, true);
  return g;
}

export function createCheckoutCounterMesh(awningA: string, _awningB: string): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: getWoodPlankTexture('#b97a45', '#7d4b23'), roughness: 0.52 });
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.96, 1.24), woodMat);
  counter.position.y = 0.48;
  g.add(counter);

  // Crisp accent band along customer-facing front
  const frontBand = new THREE.Mesh(
    new THREE.BoxGeometry(2.94, 0.18, 0.08),
    new THREE.MeshStandardMaterial({ color: awningA, roughness: 0.4 })
  );
  frontBand.position.set(0, 0.84, 0.62);
  g.add(frontBand);

  // Clean open-top counter slab (NO overhead awning blocking cashier visibility!)
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(3.04, 0.12, 1.38),
    new THREE.MeshStandardMaterial({ color: '#ecfdf5', roughness: 0.24 })
  );
  top.position.y = 0.99;
  g.add(top);

  // Cute chunky cash register on the left side
  const regBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.36, 0.5),
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.35, metalness: 0.3 })
  );
  regBody.position.set(-0.65, 1.22, -0.05);
  g.add(regBody);

  const regScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.26, 0.07),
    new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.6 })
  );
  regScreen.position.set(-0.65, 1.5, -0.18);
  regScreen.rotation.x = -0.22;
  g.add(regScreen);

  // Mini card reader pad
  const reader = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.12, 0.28),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4 })
  );
  reader.position.set(-0.1, 1.11, 0.22);
  reader.rotation.x = -0.28;
  g.add(reader);

  // Clear wooden bagging tray on the right side
  const tray = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.06, 0.78),
    new THREE.MeshStandardMaterial({ color: '#d9a066', roughness: 0.55 })
  );
  tray.position.set(0.75, 1.07, 0);
  g.add(tray);

  enableShadows(g, true, true);
  return g;
}

export function createTrashBinMesh(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.6 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.8 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.86, 0.72), bodyMat);
  body.position.y = 0.5;
  g.add(body);

  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.1, 0.8), darkMat);
  rim.position.y = 0.92;
  g.add(rim);

  const cavity = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.06, 0.62),
    new THREE.MeshBasicMaterial({ color: '#0f172a' })
  );
  cavity.position.y = 0.955;
  g.add(cavity);

  // Hinged lid pivoted at the back edge so dumping items swings it open!
  const lid = new THREE.Group();
  lid.name = 'trash_lid';
  lid.position.set(0, 0.95, -0.36);

  const lidPlate = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.09, 0.78), bodyMat);
  lidPlate.position.set(0, 0.04, 0.36);
  lid.add(lidPlate);

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.09), darkMat);
  handle.position.set(0, 0.1, 0.56);
  lid.add(handle);
  g.add(lid);

  for (const sx of [-0.36, 0.36]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 10), wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(sx, 0.14, -0.26);
    g.add(wheel);
  }

  enableShadows(g, true, true);
  return g;
}

export function createShoppingBagMesh(): THREE.Group {
  const g = new THREE.Group();
  const bagMat = new THREE.MeshStandardMaterial({ color: '#d9a066', roughness: 0.7 });
  const handleMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.75 });

  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.28), bagMat);
  bag.position.y = 0.22;
  g.add(bag);

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.1, 0.3),
    new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.5 })
  );
  stripe.position.y = 0.24;
  g.add(stripe);

  for (const sz of [-0.08, 0.08]) {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 6, 10, Math.PI), handleMat);
    h.position.set(0, 0.44, sz);
    g.add(h);
  }

  enableShadows(g, true, true);
  return g;
}

export function createGuideArrowMesh(): THREE.Group {
  const g = new THREE.Group();
  const fillMat = new THREE.MeshStandardMaterial({
    color: '#fde047',
    emissive: '#f59e0b',
    emissiveIntensity: 0.55,
    roughness: 0.2,
    metalness: 0.1,
  });
  const rimMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.58, 12), fillMat);
  shaft.position.y = 0.78;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.56, 12), fillMat);
  tip.rotation.x = Math.PI;
  tip.position.y = 0.26;
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 12), rimMat);
  topCap.position.y = 1.07;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.045, 8, 16), rimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.52;

  g.add(shaft, tip, topCap, collar);
  return g;
}

export function createTreeMesh(type: 'oak' | 'palm' = 'oak'): THREE.Group {
  const g = new THREE.Group();
  if (type === 'oak') {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.28, 1.4, 8),
      new THREE.MeshStandardMaterial({ color: '#8b5a2b', roughness: 0.85 })
    );
    trunk.position.y = 0.7;
    g.add(trunk);

    const greens = ['#22c55e', '#16a34a', '#4ade80'];
    const blobs = [
      [0, 1.85, 0, 0.92],
      [-0.55, 1.55, 0.3, 0.62],
      [0.52, 1.6, -0.25, 0.66],
      [0.1, 2.35, 0.15, 0.58],
    ];
    blobs.forEach(([x, y, z, r], i) => {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(r, 12, 10),
        new THREE.MeshStandardMaterial({ color: greens[i % greens.length], roughness: 0.72 })
      );
      m.position.set(x, y, z);
      g.add(m);
    });
  } else {
    // Tropical palm tree
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.26, 2.6, 8),
      new THREE.MeshStandardMaterial({ color: '#a16207', roughness: 0.8 })
    );
    trunk.position.y = 1.3;
    trunk.rotation.z = 0.1;
    g.add(trunk);

    const leafMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.6 });
    for (let i = 0; i < 6; i++) {
      const frond = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 1.65), leafMat);
      const a = (i / 6) * Math.PI * 2;
      frond.position.set(-0.1 + Math.cos(a) * 0.65, 2.55, Math.sin(a) * 0.65);
      frond.rotation.y = -a + Math.PI / 2;
      frond.rotation.x = 0.42;
      g.add(frond);
    }
  }
  enableShadows(g, true, true);
  return g;
}

export function createDeliveryVanMesh(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 1.15, 1.35),
    new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.32 })
  );
  body.position.set(-0.3, 0.85, 0);
  g.add(body);

  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.9, 1.25),
    new THREE.MeshStandardMaterial({ color: '#fef9ef', roughness: 0.28 })
  );
  cab.position.set(1.15, 0.72, 0);
  g.add(cab);

  const wind = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.46, 1.05),
    new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.1, metalness: 0.4 })
  );
  wind.position.set(1.61, 0.88, 0);
  g.add(wind);

  const wheelMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 });
  for (const [wx, wz] of [
    [-0.95, -0.68],
    [-0.95, 0.68],
    [1.05, -0.68],
    [1.05, 0.68],
  ]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 12), wheelMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.28, wz);
    g.add(w);
  }

  enableShadows(g, true, true);
  return g;
}

export function createFountainMesh(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.6 });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.38, 16), stoneMat);
  rim.position.y = 0.19;
  g.add(rim);

  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(0.98, 0.98, 0.1, 16),
    new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.1, metalness: 0.25, emissive: '#0284c7', emissiveIntensity: 0.2 })
  );
  water.position.y = 0.38;
  g.add(water);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 0.9, 10), stoneMat);
  spire.position.y = 0.65;
  g.add(spire);

  const topBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.2, 0.2, 12), stoneMat);
  topBowl.position.y = 1.05;
  g.add(topBowl);

  enableShadows(g, true, true);
  return g;
}

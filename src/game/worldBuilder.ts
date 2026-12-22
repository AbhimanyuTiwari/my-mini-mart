import * as THREE from 'three';
import { DECOR_THEMES, PRODUCTS, STORES } from '../config/gameConfig';
import { DecorThemeId, ProductId, StoreId } from '../config/types';
import { formatMoney } from '../core/economy';
import {
  createCheckoutCounterMesh,
  createDeliveryVanMesh,
  createFountainMesh,
  createProducerStationMesh,
  createShelfMesh,
  createTrashBinMesh,
  createTreeMesh,
} from './models';
import {
  AABBCollider,
  CircleCollider,
  makeAABB,
  WorldBounds,
} from './physics';
import {
  drawUnlockPadCanvas,
  getCheckerTileTexture,
  getCobbleTexture,
  getFloorMatTexture,
  getGroundTexture,
  getStripedAwningTexture,
} from './textures';

export interface StationLayout {
  productId: ProductId;
  producerPos: THREE.Vector3;
  producerMatPos: THREE.Vector3;
  shelfPos: THREE.Vector3;
  shelfMatPos: THREE.Vector3;
  unlockPadPos: THREE.Vector3;
}

export const STATION_LAYOUTS: StationLayout[] = [
  {
    productId: 'tomato',
    producerPos: new THREE.Vector3(-4.6, 0, -0.4),
    producerMatPos: new THREE.Vector3(-4.6, 0, 1.3),
    shelfPos: new THREE.Vector3(-0.6, 0, -0.4),
    shelfMatPos: new THREE.Vector3(-0.6, 0, 0.85),
    unlockPadPos: new THREE.Vector3(-4.6, 0, -0.4),
  },
  {
    productId: 'corn',
    producerPos: new THREE.Vector3(-4.6, 0, -4.4),
    producerMatPos: new THREE.Vector3(-4.6, 0, -2.75),
    shelfPos: new THREE.Vector3(-0.6, 0, -4.0),
    shelfMatPos: new THREE.Vector3(-0.6, 0, -2.75),
    unlockPadPos: new THREE.Vector3(-4.6, 0, -4.4),
  },
  {
    productId: 'milk',
    producerPos: new THREE.Vector3(-8.4, 0, -2.4),
    producerMatPos: new THREE.Vector3(-8.4, 0, -0.65),
    shelfPos: new THREE.Vector3(3.0, 0, -0.4),
    shelfMatPos: new THREE.Vector3(3.0, 0, 0.85),
    unlockPadPos: new THREE.Vector3(-8.4, 0, -2.4),
  },
  {
    productId: 'bread',
    producerPos: new THREE.Vector3(-0.6, 0, -7.2),
    producerMatPos: new THREE.Vector3(-0.6, 0, -5.6),
    shelfPos: new THREE.Vector3(3.0, 0, -4.0),
    shelfMatPos: new THREE.Vector3(3.0, 0, -2.75),
    unlockPadPos: new THREE.Vector3(-0.6, 0, -7.2),
  },
  {
    productId: 'steak',
    producerPos: new THREE.Vector3(3.4, 0, -7.2),
    producerMatPos: new THREE.Vector3(3.4, 0, -5.6),
    shelfPos: new THREE.Vector3(6.4, 0, -0.4),
    shelfMatPos: new THREE.Vector3(6.4, 0, 0.85),
    unlockPadPos: new THREE.Vector3(3.4, 0, -7.2),
  },
  {
    productId: 'coffee',
    producerPos: new THREE.Vector3(7.2, 0, -7.2),
    producerMatPos: new THREE.Vector3(7.2, 0, -5.6),
    shelfPos: new THREE.Vector3(6.4, 0, -4.0),
    shelfMatPos: new THREE.Vector3(6.4, 0, -2.75),
    unlockPadPos: new THREE.Vector3(7.2, 0, -7.2),
  },
];

export const CHECKOUT_POS = new THREE.Vector3(3.4, 0, 4.6);
export const CHECKOUT_MAT_POS = new THREE.Vector3(3.4, 0, 3.15);
export const CHECKOUT_QUEUE_START = new THREE.Vector3(3.4, 0, 6.25);
export const CASH_PILE_POS = new THREE.Vector3(0.8, 0, 4.4);
export const TRASH_BIN_POS = new THREE.Vector3(-2.6, 0, 4.6);
export const TRASH_MAT_POS = new THREE.Vector3(-2.6, 0, 3.45);
export const DELIVERY_POS = new THREE.Vector3(-6.8, 0, 6.8);
export const DELIVERY_MAT_POS = new THREE.Vector3(-4.2, 0, 6.8);
export const STORE_ENTRANCE_POS = new THREE.Vector3(0.8, 0, 9.5);
export const PLAYER_SPAWN_POS = new THREE.Vector3(-0.6, 0, 2.35);

export const WORLD_BOUNDS: WorldBounds = {
  minX: -10.4,
  maxX: 9.6,
  minZ: -9.0,
  maxZ: 10.2,
};

const TREE_COORDS: readonly [number, number, number][] = [
  [-12.0, -7.5, 1.15],
  [-12.2, 2.0, 0.98],
  [-11.6, 8.8, 1.1],
  [11.8, -7.2, 1.2],
  [12.0, 1.6, 1.0],
  [11.4, 8.2, 1.12],
  [-5.2, -11.4, 1.05],
  [8.4, -11.2, 1.15],
];

const POT_COORDS: readonly [number, number][] = [
  [-9.6, -8.3],
  [9.0, -8.3],
  [-9.6, 3.4],
  [9.0, 2.2],
];

const LAMP_COORDS: readonly [number, number][] = [
  [-9.6, -5.8],
  [9.0, -2.2],
];

const FOUNTAIN_POS = { x: 7.4, z: 7.4, radius: 1.15 };

export function getProducerCollider(productId: ProductId, pos: THREE.Vector3): AABBCollider {
  if (productId === 'tomato' || productId === 'corn') {
    return makeAABB(`producer_${productId}`, pos.x, pos.z, 1.32, 1.1);
  }
  if (productId === 'milk') {
    return makeAABB(`producer_${productId}`, pos.x, pos.z, 1.4, 1.15);
  }
  if (productId === 'bread') {
    return makeAABB(`producer_${productId}`, pos.x, pos.z, 1.26, 0.86);
  }
  return makeAABB(`producer_${productId}`, pos.x, pos.z, 1.26, 0.84);
}

export function getShelfCollider(productId: ProductId, pos: THREE.Vector3): AABBCollider {
  return makeAABB(`shelf_${productId}`, pos.x, pos.z, 1.18, 0.68);
}

export function getCheckoutCollider(): AABBCollider {
  return makeAABB('checkout', CHECKOUT_POS.x, CHECKOUT_POS.z, 1.5, 0.66);
}

export function getTrashBinCollider(): AABBCollider {
  return makeAABB('trash_bin', TRASH_BIN_POS.x, TRASH_BIN_POS.z, 0.44, 0.42);
}

export function getDeliveryVanCollider(): AABBCollider {
  return makeAABB('delivery_van', DELIVERY_POS.x + 0.15, DELIVERY_POS.z, 1.62, 0.76);
}

export function getWorldColliders(
  unlockedStations: readonly ProductId[]
): { aabbs: AABBCollider[]; circles: CircleCollider[] } {
  const aabbs: AABBCollider[] = [
    getCheckoutCollider(),
    getTrashBinCollider(),
    getDeliveryVanCollider(),
    makeAABB('header_wall', 1.4, -9.4, 7.8, 0.28),
  ];

  for (const layout of STATION_LAYOUTS) {
    if (!unlockedStations.includes(layout.productId)) continue;
    aabbs.push(getProducerCollider(layout.productId, layout.producerPos));
    aabbs.push(getShelfCollider(layout.productId, layout.shelfPos));
  }

  const circles: CircleCollider[] = [
    { id: 'fountain', x: FOUNTAIN_POS.x, z: FOUNTAIN_POS.z, radius: FOUNTAIN_POS.radius },
  ];

  POT_COORDS.forEach(([x, z], i) => {
    circles.push({ id: `pot_${i}`, x, z, radius: 0.44 });
  });
  LAMP_COORDS.forEach(([x, z], i) => {
    circles.push({ id: `lamp_${i}`, x, z, radius: 0.24 });
  });
  TREE_COORDS.forEach(([x, z], i) => {
    circles.push({ id: `tree_${i}`, x, z, radius: 0.55 });
  });

  return { aabbs, circles };
}

export interface BuiltStationObjects {
  productId: ProductId;
  producerGroup: THREE.Group;
  shelfGroup: THREE.Group;
  producerRing: THREE.Mesh;
  shelfRing: THREE.Mesh;
  unlockPad: THREE.Mesh;
  updatePad: (remaining: number, progress: number, affordable: boolean) => void;
  producerItemSlots: THREE.Group;
  shelfItemSlots: THREE.Group;
  cow?: THREE.Object3D;
}

export interface BuiltWorld {
  root: THREE.Group;
  stations: Map<ProductId, BuiltStationObjects>;
  cashPileGroup: THREE.Group;
  checkoutRing: THREE.Mesh;
  trashBinGroup: THREE.Group;
  trashLid: THREE.Object3D | null;
  trashRing: THREE.Mesh;
  deliveryGroup: THREE.Group;
  deliveryRing: THREE.Mesh;
  feverFloorOverlay: THREE.Mesh;
  oceanMesh?: THREE.Mesh;
}

export function buildMarketWorld(
  storeId: StoreId,
  decorId: DecorThemeId
): BuiltWorld {
  const store = STORES[storeId];
  const decor = DECOR_THEMES[decorId];
  const root = new THREE.Group();

  const floorA = decorId === 'classic' ? store.floorPrimary : decor.floorA;
  const floorB = decorId === 'classic' ? store.floorSecondary : decor.floorB;
  const awningA = decorId === 'classic' ? store.awningA : decor.awningA;
  const awningB = decorId === 'classic' ? store.awningB : decor.awningB;

  // Vast surrounding terrain
  const groundStyle = storeId === 'beachside' ? 'sand' : 'grass';
  const terrain = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({
      map: getGroundTexture(store.groundColor, groundStyle),
      roughness: 0.95,
    })
  );
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -0.06;
  terrain.receiveShadow = true;
  root.add(terrain);

  // Tropical shimmering ocean on Beachside Market
  let oceanMesh: THREE.Mesh | undefined;
  if (storeId === 'beachside') {
    oceanMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 20),
      new THREE.MeshStandardMaterial({
        color: '#0ea5e9',
        roughness: 0.12,
        metalness: 0.25,
        emissive: '#0369a1',
        emissiveIntensity: 0.18,
      })
    );
    oceanMesh.rotation.x = -Math.PI / 2;
    oceanMesh.position.set(0, -0.06, -22);
    root.add(oceanMesh);
  }

  // Cobblestone courtyard apron around the farm & entrance
  const plaza = new THREE.Mesh(
    new THREE.BoxGeometry(22.4, 0.1, 21.2),
    new THREE.MeshStandardMaterial({ map: getCobbleTexture(), roughness: 0.85 })
  );
  plaza.position.set(-0.2, -0.05, 0.2);
  plaza.receiveShadow = true;
  root.add(plaza);

  // Flush ceramic checkered market floor covering shelves & checkout (no raised trip bars!)
  const marketFloor = new THREE.Mesh(
    new THREE.BoxGeometry(11.8, 0.14, 12.2),
    new THREE.MeshStandardMaterial({
      map: getCheckerTileTexture(floorA, floorB, 6, 6),
      roughness: storeId === 'mega' ? 0.22 : 0.34,
      metalness: storeId === 'mega' ? 0.08 : 0.02,
    })
  );
  marketFloor.position.set(2.9, -0.066, -0.1);
  marketFloor.receiveShadow = true;
  root.add(marketFloor);

  // Subtle painted floor trim line flush at floor level (zero collision mismatch)
  const trimStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 12.2),
    new THREE.MeshBasicMaterial({ color: decor.trim, transparent: true, opacity: 0.55 })
  );
  trimStrip.rotation.x = -Math.PI / 2;
  trimStrip.position.set(-3.02, 0.006, -0.1);
  root.add(trimStrip);

  // Golden fever overlay (fades in during Rush Hour Fever!)
  const feverFloorOverlay = new THREE.Mesh(
    new THREE.PlaneGeometry(11.6, 12.0),
    new THREE.MeshBasicMaterial({
      color: '#facc15',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  feverFloorOverlay.rotation.x = -Math.PI / 2;
  feverFloorOverlay.position.set(2.9, 0.014, -0.1);
  root.add(feverFloorOverlay);

  // Charming decorative entrance awning arch along back wall
  const headerWall = new THREE.Mesh(
    new THREE.BoxGeometry(15.6, 2.2, 0.45),
    new THREE.MeshStandardMaterial({
      color: storeId === 'mega' ? '#fef3c7' : '#fffbeb',
      roughness: 0.65,
    })
  );
  headerWall.position.set(1.4, 1.1, -9.4);
  headerWall.castShadow = true;
  headerWall.receiveShadow = true;
  root.add(headerWall);

  const mainAwning = new THREE.Mesh(
    new THREE.BoxGeometry(16.2, 0.32, 1.7),
    new THREE.MeshStandardMaterial({
      map: getStripedAwningTexture(awningA, awningB),
      roughness: 0.55,
    })
  );
  mainAwning.position.set(1.4, 2.32, -8.65);
  mainAwning.rotation.x = 0.26;
  mainAwning.castShadow = true;
  root.add(mainAwning);

  // Open-top Checkout Counter & Cash Pile Pad
  const checkoutMesh = createCheckoutCounterMesh(awningA, awningB);
  checkoutMesh.position.copy(CHECKOUT_POS);
  root.add(checkoutMesh);

  const checkoutRing = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 1.65),
    new THREE.MeshBasicMaterial({
      map: getFloorMatTexture('rgba(14, 165, 233, 0.18)', '#0284c7', '🧾'),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    })
  );
  checkoutRing.rotation.x = -Math.PI / 2;
  checkoutRing.position.set(CHECKOUT_MAT_POS.x, 0.018, CHECKOUT_MAT_POS.z);
  root.add(checkoutRing);

  const cashPad = new THREE.Mesh(
    new THREE.PlaneGeometry(2.15, 2.0),
    new THREE.MeshBasicMaterial({
      map: getFloorMatTexture('rgba(34, 197, 94, 0.22)', '#16a34a', '💵'),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    })
  );
  cashPad.rotation.x = -Math.PI / 2;
  cashPad.position.set(CASH_PILE_POS.x, 0.018, CASH_PILE_POS.z);
  root.add(cashPad);

  const cashPileGroup = new THREE.Group();
  cashPileGroup.position.copy(CASH_PILE_POS);
  root.add(cashPileGroup);

  // Wheeled Green Trash Bin (dump unwanted carried items anytime!)
  const trashBinGroup = createTrashBinMesh();
  trashBinGroup.position.copy(TRASH_BIN_POS);
  root.add(trashBinGroup);
  const trashLid = trashBinGroup.getObjectByName('trash_lid') ?? null;

  const trashRing = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.45),
    new THREE.MeshBasicMaterial({
      map: getFloorMatTexture('rgba(239, 68, 68, 0.16)', '#dc2626', '🗑️'),
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  trashRing.rotation.x = -Math.PI / 2;
  trashRing.position.set(TRASH_MAT_POS.x, 0.018, TRASH_MAT_POS.z);
  root.add(trashRing);

  // Express Delivery Van Bay
  const deliveryGroup = new THREE.Group();
  deliveryGroup.position.copy(DELIVERY_POS);
  const van = createDeliveryVanMesh();
  van.rotation.y = 0.18;
  deliveryGroup.add(van);
  root.add(deliveryGroup);

  const deliveryRing = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 2.0),
    new THREE.MeshBasicMaterial({
      map: getFloorMatTexture('rgba(249, 115, 22, 0.22)', '#ea580c', '🚚'),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );
  deliveryRing.rotation.x = -Math.PI / 2;
  deliveryRing.position.set(DELIVERY_MAT_POS.x, 0.018, DELIVERY_MAT_POS.z);
  root.add(deliveryRing);

  // Decorative perimeter trees & courtyard fountain
  const treeType = storeId === 'beachside' ? 'palm' : 'oak';
  for (const [tx, tz, sc] of TREE_COORDS) {
    const t = createTreeMesh(treeType);
    t.position.set(tx, 0, tz);
    t.scale.setScalar(sc);
    root.add(t);
  }

  const fountain = createFountainMesh();
  fountain.position.set(FOUNTAIN_POS.x, 0, FOUNTAIN_POS.z);
  root.add(fountain);

  // Cozy terracotta potted ferns & warm globe lamp posts
  const potMat = new THREE.MeshStandardMaterial({ color: '#c2410c', roughness: 0.65 });
  const plantMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.58 });
  const lampPostMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.4 });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#facc15',
    emissiveIntensity: 0.9,
    roughness: 0.15,
  });
  for (const [px, pz] of POT_COORDS) {
    const potGroup = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.28, 0.5, 10), potMat);
    pot.position.y = 0.25;
    pot.castShadow = true;
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), plantMat);
    bush.position.y = 0.72;
    bush.scale.set(1.05, 0.85, 1.05);
    bush.castShadow = true;
    potGroup.add(pot, bush);
    potGroup.position.set(px, 0, pz);
    root.add(potGroup);
  }
  for (const [lx, lz] of LAMP_COORDS) {
    const lamp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.7, 8), lampPostMat);
    pole.position.y = 1.35;
    pole.castShadow = true;
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), lampBulbMat);
    globe.position.y = 2.82;
    lamp.add(pole, globe);
    lamp.position.set(lx, 0, lz);
    root.add(lamp);
  }

  // Stations (producers + shelves + crisp painted floor unlock decals)
  const stations = new Map<ProductId, BuiltStationObjects>();

  for (const layout of STATION_LAYOUTS) {
    const def = PRODUCTS[layout.productId];
    const producerGroup = createProducerStationMesh(layout.productId, awningA, awningB);
    producerGroup.position.copy(layout.producerPos);
    root.add(producerGroup);

    const cow = producerGroup.getObjectByName('dairy_cow');

    const producerItemSlots = new THREE.Group();
    producerItemSlots.position.y = layout.productId === 'tomato' || layout.productId === 'corn' ? 0.56 : 1.12;
    producerGroup.add(producerItemSlots);

    const producerRing = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 1.55),
      new THREE.MeshBasicMaterial({
        map: getFloorMatTexture('rgba(34, 197, 94, 0.16)', def.color),
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      })
    );
    producerRing.rotation.x = -Math.PI / 2;
    producerRing.position.set(layout.producerMatPos.x, 0.018, layout.producerMatPos.z);
    root.add(producerRing);

    const shelfGroup = createShelfMesh(def.color, def.emoji);
    shelfGroup.position.copy(layout.shelfPos);
    root.add(shelfGroup);

    const shelfItemSlots = new THREE.Group();
    shelfItemSlots.position.y = 0.96;
    shelfGroup.add(shelfItemSlots);

    const shelfRing = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 1.35),
      new THREE.MeshBasicMaterial({
        map: getFloorMatTexture('rgba(250, 204, 21, 0.16)', '#eab308'),
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    shelfRing.rotation.x = -Math.PI / 2;
    shelfRing.position.set(layout.shelfMatPos.x, 0.018, layout.shelfMatPos.z);
    root.add(shelfRing);

    // Dynamic flat floor unlock decal (zero ugly HTML pills or raised slabs!)
    const padCanvas = document.createElement('canvas');
    padCanvas.width = 256;
    padCanvas.height = 208;
    const padTex = new THREE.CanvasTexture(padCanvas);
    padTex.colorSpace = THREE.SRGBColorSpace;
    const unlockPad = new THREE.Mesh(
      new THREE.PlaneGeometry(2.65, 2.15),
      new THREE.MeshBasicMaterial({
        map: padTex,
        transparent: true,
        depthWrite: false,
      })
    );
    unlockPad.rotation.x = -Math.PI / 2;
    unlockPad.position.set(layout.unlockPadPos.x, 0.022, layout.unlockPadPos.z);
    root.add(unlockPad);

    let lastPadKey = '';
    const updatePad = (remaining: number, progress: number, affordable: boolean) => {
      const remRounded = Math.max(0, Math.ceil(remaining));
      const pBucket = Math.round(progress * 40);
      const key = `${remRounded}_${pBucket}_${affordable ? 1 : 0}`;
      if (key === lastPadKey) return;
      lastPadKey = key;
      drawUnlockPadCanvas(
        padCanvas,
        def.emoji,
        def.name.split(' ')[0] === 'Sweet' ? 'Corn' : def.name.split(' ')[0] === 'Fresh' ? 'Milk' : def.name.split(' ')[0] === 'Bakery' ? 'Bakery' : def.name.split(' ')[0] === 'Prime' ? 'Steak' : def.name.split(' ')[0] === 'Artisan' ? 'Cafe' : def.name,
        formatMoney(remRounded),
        progress,
        affordable
      );
      padTex.needsUpdate = true;
    };

    stations.set(layout.productId, {
      productId: layout.productId,
      producerGroup,
      shelfGroup,
      producerRing,
      shelfRing,
      unlockPad,
      updatePad,
      producerItemSlots,
      shelfItemSlots,
      cow,
    });
  }

  return {
    root,
    stations,
    cashPileGroup,
    checkoutRing,
    trashBinGroup,
    trashLid,
    trashRing,
    deliveryGroup,
    deliveryRing,
    feverFloorOverlay,
    oceanMesh,
  };
}

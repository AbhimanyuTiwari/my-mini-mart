import * as THREE from 'three';
import { DECOR_THEMES, PRODUCTS, STORES } from '../config/gameConfig';
import { DecorThemeId, ProductId, StoreId } from '../config/types';
import {
  createCheckoutCounterMesh,
  createDeliveryVanMesh,
  createFountainMesh,
  createProducerStationMesh,
  createShelfMesh,
  createTreeMesh,
} from './models';
import {
  AABBCollider,
  CircleCollider,
  makeAABB,
  WorldBounds,
} from './physics';
import {
  getCheckerTileTexture,
  getCobbleTexture,
  getGroundTexture,
  getRingTexture,
  getStripedAwningTexture,
} from './textures';

export interface StationLayout {
  productId: ProductId;
  producerPos: THREE.Vector3;
  shelfPos: THREE.Vector3;
  unlockPadPos: THREE.Vector3;
}

export const STATION_LAYOUTS: StationLayout[] = [
  {
    productId: 'tomato',
    producerPos: new THREE.Vector3(-6.2, 0, -4.4),
    shelfPos: new THREE.Vector3(-1.4, 0, -1.6),
    unlockPadPos: new THREE.Vector3(-6.2, 0, -4.4),
  },
  {
    productId: 'corn',
    producerPos: new THREE.Vector3(-6.2, 0, -0.4),
    shelfPos: new THREE.Vector3(-1.4, 0, 1.8),
    unlockPadPos: new THREE.Vector3(-6.2, 0, -0.4),
  },
  {
    productId: 'milk',
    producerPos: new THREE.Vector3(-6.2, 0, 3.8),
    shelfPos: new THREE.Vector3(2.2, 0, -1.6),
    unlockPadPos: new THREE.Vector3(-6.2, 0, 3.8),
  },
  {
    productId: 'bread',
    producerPos: new THREE.Vector3(-1.2, 0, -5.8),
    shelfPos: new THREE.Vector3(2.2, 0, 1.8),
    unlockPadPos: new THREE.Vector3(-1.2, 0, -5.8),
  },
  {
    productId: 'steak',
    producerPos: new THREE.Vector3(3.2, 0, -5.8),
    shelfPos: new THREE.Vector3(5.6, 0, -1.6),
    unlockPadPos: new THREE.Vector3(3.2, 0, -5.8),
  },
  {
    productId: 'coffee',
    producerPos: new THREE.Vector3(7.1, 0, -5.8),
    shelfPos: new THREE.Vector3(5.6, 0, 1.8),
    unlockPadPos: new THREE.Vector3(7.1, 0, -5.8),
  },
];

export const CHECKOUT_POS = new THREE.Vector3(3.6, 0, 5.4);
export const CHECKOUT_QUEUE_START = new THREE.Vector3(3.6, 0, 7.6);
export const CASH_PILE_POS = new THREE.Vector3(0.9, 0, 5.4);
export const DELIVERY_POS = new THREE.Vector3(-5.4, 0, 7.6);
export const STORE_ENTRANCE_POS = new THREE.Vector3(0.8, 0, 9.6);
export const PLAYER_SPAWN_POS = new THREE.Vector3(0.8, 0, 2.8);

export const WORLD_BOUNDS: WorldBounds = {
  minX: -9.4,
  maxX: 9.2,
  minZ: -7.5,
  maxZ: 9.8,
};

const TREE_COORDS: readonly [number, number, number][] = [
  [-10.8, -6.5, 1.15],
  [-11.2, 2.5, 0.95],
  [-10.4, 8.2, 1.1],
  [11.2, -5.8, 1.2],
  [11.5, 1.8, 1.0],
  [10.8, 7.6, 1.1],
  [-4.5, -10.2, 1.05],
  [8.2, -10.0, 1.15],
];

const POT_COORDS: readonly [number, number][] = [
  [-8.6, -7.8],
  [9.4, -7.8],
  [-8.6, 5.4],
  [9.4, 1.4],
];

const LAMP_COORDS: readonly [number, number][] = [
  [-8.6, -2.0],
  [9.4, -2.8],
];

const FOUNTAIN_POS = { x: 9.2, z: 5.4, radius: 1.28 };

export function getProducerCollider(productId: ProductId, pos: THREE.Vector3): AABBCollider {
  if (productId === 'tomato' || productId === 'corn') {
    return makeAABB(`producer_${productId}`, pos.x, pos.z, 1.32, 1.12);
  }
  if (productId === 'milk') {
    return makeAABB(`producer_${productId}`, pos.x, pos.z, 1.42, 1.16);
  }
  if (productId === 'bread') {
    return makeAABB(`producer_${productId}`, pos.x, pos.z, 1.28, 0.88);
  }
  return makeAABB(`producer_${productId}`, pos.x, pos.z, 1.28, 0.85);
}

export function getShelfCollider(productId: ProductId, pos: THREE.Vector3): AABBCollider {
  return makeAABB(`shelf_${productId}`, pos.x, pos.z, 1.22, 0.74);
}

export function getCheckoutCollider(): AABBCollider {
  return makeAABB('checkout', CHECKOUT_POS.x, CHECKOUT_POS.z, 1.54, 0.72);
}

export function getDeliveryVanCollider(): AABBCollider {
  return makeAABB('delivery_van', DELIVERY_POS.x + 0.15, DELIVERY_POS.z, 1.65, 0.78);
}

export function getWorldColliders(
  unlockedStations: readonly ProductId[]
): { aabbs: AABBCollider[]; circles: CircleCollider[] } {
  const aabbs: AABBCollider[] = [
    getCheckoutCollider(),
    getDeliveryVanCollider(),
    makeAABB('header_wall', 2.1, -8.2, 5.85, 0.25),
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
    circles.push({ id: `pot_${i}`, x, z, radius: 0.45 });
  });
  LAMP_COORDS.forEach(([x, z], i) => {
    circles.push({ id: `lamp_${i}`, x, z, radius: 0.25 });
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
  unlockPad: THREE.Group;
  producerItemSlots: THREE.Group;
  shelfItemSlots: THREE.Group;
  cow?: THREE.Object3D;
}

export interface BuiltWorld {
  root: THREE.Group;
  stations: Map<ProductId, BuiltStationObjects>;
  cashPileGroup: THREE.Group;
  checkoutRing: THREE.Mesh;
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
    new THREE.PlaneGeometry(76, 76),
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
      new THREE.PlaneGeometry(76, 20),
      new THREE.MeshStandardMaterial({
        color: '#0ea5e9',
        roughness: 0.12,
        metalness: 0.25,
        emissive: '#0369a1',
        emissiveIntensity: 0.18,
      })
    );
    oceanMesh.rotation.x = -Math.PI / 2;
    oceanMesh.position.set(0, -0.06, -21);
    root.add(oceanMesh);
  }

  // Cobblestone courtyard apron outside the store
  const plaza = new THREE.Mesh(
    new THREE.BoxGeometry(20, 0.1, 18.5),
    new THREE.MeshStandardMaterial({ map: getCobbleTexture(), roughness: 0.85 })
  );
  plaza.position.set(0.6, -0.05, 1.2);
  plaza.receiveShadow = true;
  root.add(plaza);

  // Main ceramic checkered market floor
  const marketFloor = new THREE.Mesh(
    new THREE.BoxGeometry(11.4, 0.14, 9.6),
    new THREE.MeshStandardMaterial({
      map: getCheckerTileTexture(floorA, floorB, 5, 4),
      roughness: storeId === 'mega' ? 0.22 : 0.35,
      metalness: storeId === 'mega' ? 0.08 : 0.02,
    })
  );
  marketFloor.position.set(2.1, -0.065, 0.6);
  marketFloor.receiveShadow = true;
  root.add(marketFloor);

  // Warm wooden border trim around the market floor
  const borderMat = new THREE.MeshStandardMaterial({
    color: decor.trim,
    roughness: 0.45,
    metalness: decorId === 'royal' ? 0.45 : 0.05,
  });
  const backBorder = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.22, 0.32), borderMat);
  backBorder.position.set(2.1, 0.06, -4.3);
  const rightBorder = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 9.8), borderMat);
  rightBorder.position.set(7.9, 0.06, 0.6);
  root.add(backBorder, rightBorder);

  // Golden fever overlay (fades in during Rush Hour Fever!)
  const feverFloorOverlay = new THREE.Mesh(
    new THREE.PlaneGeometry(11.2, 9.4),
    new THREE.MeshBasicMaterial({
      color: '#facc15',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  feverFloorOverlay.rotation.x = -Math.PI / 2;
  feverFloorOverlay.position.set(2.1, 0.016, 0.6);
  root.add(feverFloorOverlay);

  // Charming decorative entrance awning arch along back wall
  const headerWall = new THREE.Mesh(
    new THREE.BoxGeometry(11.6, 2.2, 0.4),
    new THREE.MeshStandardMaterial({
      color: storeId === 'mega' ? '#fef3c7' : '#fffbeb',
      roughness: 0.65,
    })
  );
  headerWall.position.set(2.1, 1.1, -8.2);
  headerWall.castShadow = true;
  headerWall.receiveShadow = true;
  root.add(headerWall);

  const mainAwning = new THREE.Mesh(
    new THREE.BoxGeometry(12.2, 0.32, 1.8),
    new THREE.MeshStandardMaterial({
      map: getStripedAwningTexture(awningA, awningB),
      roughness: 0.55,
    })
  );
  mainAwning.position.set(2.1, 2.3, -7.4);
  mainAwning.rotation.x = 0.28;
  mainAwning.castShadow = true;
  root.add(mainAwning);

  // Checkout Counter & Cash Pile Pad
  const checkoutMesh = createCheckoutCounterMesh(awningA, awningB);
  checkoutMesh.position.copy(CHECKOUT_POS);
  root.add(checkoutMesh);

  const checkoutRing = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.6),
    new THREE.MeshBasicMaterial({
      map: getRingTexture('#38bdf8'),
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  checkoutRing.rotation.x = -Math.PI / 2;
  checkoutRing.position.set(CHECKOUT_POS.x, 0.02, CHECKOUT_POS.z - 1.55);
  root.add(checkoutRing);

  const cashPad = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 2.1),
    new THREE.MeshBasicMaterial({
      map: getRingTexture('#22c55e'),
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  cashPad.rotation.x = -Math.PI / 2;
  cashPad.position.set(CASH_PILE_POS.x, 0.02, CASH_PILE_POS.z);
  root.add(cashPad);

  const cashPileGroup = new THREE.Group();
  cashPileGroup.position.copy(CASH_PILE_POS);
  root.add(cashPileGroup);

  // Express Delivery Van Bay
  const deliveryGroup = new THREE.Group();
  deliveryGroup.position.copy(DELIVERY_POS);
  const van = createDeliveryVanMesh();
  van.rotation.y = 0.22;
  deliveryGroup.add(van);
  root.add(deliveryGroup);

  const deliveryRing = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 2.5),
    new THREE.MeshBasicMaterial({
      map: getRingTexture('#f97316'),
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    })
  );
  deliveryRing.rotation.x = -Math.PI / 2;
  deliveryRing.position.set(DELIVERY_POS.x + 2.4, 0.02, DELIVERY_POS.z);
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

  // Cozy terracotta potted ferns & warm globe lamp posts for diorama charm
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

  // Stations (producers + shelves + unlock pads)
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
      new THREE.PlaneGeometry(2.5, 2.5),
      new THREE.MeshBasicMaterial({
        map: getRingTexture(def.color),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    producerRing.rotation.x = -Math.PI / 2;
    producerRing.position.set(layout.producerPos.x, 0.02, layout.producerPos.z + 1.65);
    root.add(producerRing);

    const shelfGroup = createShelfMesh(def.color);
    shelfGroup.position.copy(layout.shelfPos);
    root.add(shelfGroup);

    const shelfItemSlots = new THREE.Group();
    shelfItemSlots.position.y = 0.98;
    shelfGroup.add(shelfItemSlots);

    const shelfRing = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 2.2),
      new THREE.MeshBasicMaterial({
        map: getRingTexture('#facc15'),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    shelfRing.rotation.x = -Math.PI / 2;
    shelfRing.position.set(layout.shelfPos.x, 0.02, layout.shelfPos.z + 1.05);
    root.add(shelfRing);

    // Unlock pad (golden floor plate shown before station is purchased)
    const unlockPad = new THREE.Group();
    unlockPad.position.set(layout.producerPos.x, 0.04, layout.producerPos.z);
    const padPlate = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.14, 1.9),
      new THREE.MeshStandardMaterial({
        color: '#fef08a',
        emissive: '#f59e0b',
        emissiveIntensity: 0.25,
        roughness: 0.35,
      })
    );
    padPlate.receiveShadow = true;
    const padBorder = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 0.1, 2.1),
      new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.4 })
    );
    padBorder.position.y = -0.02;
    unlockPad.add(padBorder, padPlate);
    root.add(unlockPad);

    stations.set(layout.productId, {
      productId: layout.productId,
      producerGroup,
      shelfGroup,
      producerRing,
      shelfRing,
      unlockPad,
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
    deliveryGroup,
    deliveryRing,
    feverFloorOverlay,
    oceanMesh,
  };
}

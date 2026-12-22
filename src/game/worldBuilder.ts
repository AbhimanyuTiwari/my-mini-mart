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
  getFloorMatTexture,
  getGroundTexture,
  getParkingCurbTexture,
  getRoadTexture,
  getStoreFloorTexture,
  getStoreSignTexture,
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
export const CHECKOUT_QUEUE_START = new THREE.Vector3(3.4, 0, 6.15);
export const CASH_PILE_POS = new THREE.Vector3(0.8, 0, 4.4);
// Tucked snugly inside the front-left 90-degree indoor corner of the store
export const TRASH_BIN_POS = new THREE.Vector3(-2.12, 0, 6.45);
export const TRASH_MAT_POS = new THREE.Vector3(-1.12, 0, 6.25);
export const DELIVERY_POS = new THREE.Vector3(-6.8, 0, 6.8);
export const DELIVERY_MAT_POS = new THREE.Vector3(-4.2, 0, 6.8);
export const STORE_ENTRANCE_POS = new THREE.Vector3(2.4, 0, 9.5);
export const PLAYER_SPAWN_POS = new THREE.Vector3(-0.6, 0, 2.35);

export const WORLD_BOUNDS: WorldBounds = {
  minX: -10.4,
  maxX: 8.35,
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
  [-9.6, 5.2],
  [9.8, -8.3],
  [9.8, 3.0],
];

const LAMP_COORDS: readonly [number, number][] = [
  [-9.6, -5.8],
  [9.8, -2.5],
];

const FOUNTAIN_POS = { x: -7.8, z: 3.4, radius: 1.05 };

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
    // Supermarket outer & partition walls (huge farm archway on left, wide front entrance!)
    makeAABB('header_wall', 2.95, -9.4, 5.5, 0.25),
    makeAABB('right_wall', 8.75, -1.1, 0.25, 8.05),
    makeAABB('left_wall_back', -2.85, -7.45, 0.22, 1.68),
    makeAABB('left_wall_front', -2.85, 5.9, 0.22, 1.05),
    makeAABB('front_wall_left', -1.625, 7.2, 1.22, 0.2),
    makeAABB('front_wall_right', 6.975, 7.2, 1.77, 0.2),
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

  // Compact concrete driveway pad under Delivery Van (outdoor farm stays lush green grass!)
  const driveway = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 0.08, 3.2),
    new THREE.MeshStandardMaterial({ color: '#d6d3d1', roughness: 0.9 })
  );
  driveway.position.set(-6.8, -0.04, 6.8);
  driveway.receiveShadow = true;
  root.add(driveway);

  // Authentic bright indoor supermarket floor (x: -2.85..8.75, z: -9.4..7.2)
  const marketFloor = new THREE.Mesh(
    new THREE.BoxGeometry(11.6, 0.12, 16.6),
    new THREE.MeshStandardMaterial({
      map: getStoreFloorTexture(floorA, floorB, 4, 5),
      roughness: storeId === 'mega' ? 0.2 : 0.3,
      metalness: storeId === 'mega' ? 0.08 : 0.03,
    })
  );
  marketFloor.position.set(2.95, -0.056, -1.1);
  marketFloor.receiveShadow = true;
  root.add(marketFloor);

  // Golden fever overlay (fades in during Rush Hour Fever!)
  const feverFloorOverlay = new THREE.Mesh(
    new THREE.PlaneGeometry(11.2, 16.0),
    new THREE.MeshBasicMaterial({
      color: '#facc15',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  feverFloorOverlay.rotation.x = -Math.PI / 2;
  feverFloorOverlay.position.set(2.95, 0.014, -1.1);
  root.add(feverFloorOverlay);

  // --- AUTHENTIC SUPERMARKET STORE ARCHITECTURE ---
  const wallMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.62 });
  const fasciaGreenMat = new THREE.MeshStandardMaterial({ color: awningA, roughness: 0.42 });
  const fasciaBlueMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.42 });
  const baseboardMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.55 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    transparent: true,
    opacity: 0.5,
    roughness: 0.1,
    metalness: 0.25,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.35, metalness: 0.4 });

  // 1) Back Supermarket Wall with fascia stripes, display windows & glowing Signboard
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.8, 2.65, 0.45), wallMat);
  backWall.position.set(2.95, 1.325, -9.4);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  root.add(backWall);

  const backGreenBand = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.34, 0.52), fasciaGreenMat);
  backGreenBand.position.set(2.95, 2.52, -9.38);
  const backBlueBand = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.18, 0.52), fasciaBlueMat);
  backBlueBand.position.set(2.95, 2.24, -9.38);
  const backBaseboard = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.22, 0.08), baseboardMat);
  backBaseboard.position.set(2.95, 0.11, -9.15);
  root.add(backGreenBand, backBlueBand, backBaseboard);

  // Back storefront striped awning canopy
  const mainAwning = new THREE.Mesh(
    new THREE.BoxGeometry(12.1, 0.22, 1.45),
    new THREE.MeshStandardMaterial({
      map: getStripedAwningTexture(awningA, awningB),
      roughness: 0.52,
    })
  );
  mainAwning.position.set(2.95, 2.02, -8.7);
  mainAwning.rotation.x = 0.24;
  mainAwning.castShadow = true;
  root.add(mainAwning);

  // Glowing 3D "NEIGHBORHOOD MART" / store signboard mounted above back fascia
  const signBacking = new THREE.Mesh(
    new THREE.BoxGeometry(7.0, 1.45, 0.22),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35 })
  );
  signBacking.position.set(2.95, 3.35, -9.32);
  signBacking.castShadow = true;
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(6.75, 1.32),
    new THREE.MeshBasicMaterial({ map: getStoreSignTexture(store.name, awningA) })
  );
  signFace.position.set(2.95, 3.35, -9.2);
  root.add(signBacking, signFace);

  // Sunlit display windows along back wall
  for (const wx of [-0.6, 6.5]) {
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(2.78, 1.24, 0.08), frameMat);
    winFrame.position.set(wx, 1.15, -9.15);
    const winPane = new THREE.Mesh(new THREE.PlaneGeometry(2.56, 1.04), glassMat);
    winPane.position.set(wx, 1.15, -9.10);
    root.add(winFrame, winPane);
  }

  // 2) Right Supermarket Wall with matching retail stripes & windows
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.85, 16.8), wallMat);
  rightWall.position.set(8.75, 0.925, -1.1);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  const rightGreenBand = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.26, 16.9), fasciaGreenMat);
  rightGreenBand.position.set(8.75, 1.76, -1.1);
  const rightBlueBand = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 16.9), fasciaBlueMat);
  rightBlueBand.position.set(8.75, 1.54, -1.1);
  root.add(rightWall, rightGreenBand, rightBlueBand);
  for (const wz of [-5.8, -1.0, 3.6]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.9), glassMat);
    pane.rotation.y = -Math.PI / 2;
    pane.position.set(8.51, 0.95, wz);
    root.add(pane);
  }

  // 3) Left Indoor/Outdoor Partition Wall with HUGE open farm archway (z: -5.6..4.8)
  const leftWallBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.85, 3.8), wallMat);
  leftWallBack.position.set(-2.85, 0.925, -7.5);
  leftWallBack.castShadow = true;
  leftWallBack.receiveShadow = true;
  const leftBackGreen = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.26, 3.9), fasciaGreenMat);
  leftBackGreen.position.set(-2.85, 1.76, -7.5);
  const leftBackBlue = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 3.9), fasciaBlueMat);
  leftBackBlue.position.set(-2.85, 1.54, -7.5);

  const leftWallFront = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.45, 2.4), wallMat);
  leftWallFront.position.set(-2.85, 0.725, 6.0);
  leftWallFront.castShadow = true;
  leftWallFront.receiveShadow = true;
  const leftFrontGreen = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 2.5), fasciaGreenMat);
  leftFrontGreen.position.set(-2.85, 1.38, 6.0);
  const leftFrontBlue = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 2.5), fasciaBlueMat);
  leftFrontBlue.position.set(-2.85, 1.19, 6.0);
  root.add(leftWallBack, leftBackGreen, leftBackBlue, leftWallFront, leftFrontGreen, leftFrontBlue);

  // Subtle green doorway threshold marking the farm-to-store archway
  const farmThreshold = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 10.4),
    new THREE.MeshBasicMaterial({ color: awningA, transparent: true, opacity: 0.4 })
  );
  farmThreshold.rotation.x = -Math.PI / 2;
  farmThreshold.position.set(-2.85, 0.012, -0.4);
  root.add(farmThreshold);

  // 4) Low Front Glass Cutaway Storefront + Wide Sliding Door Entrance + Coral Welcome Mat
  const frontLeftWall = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.42, 0.36), wallMat);
  frontLeftWall.position.set(-1.625, 0.21, 7.2);
  frontLeftWall.castShadow = true;
  const frontLeftStripe = new THREE.Mesh(new THREE.BoxGeometry(2.47, 0.14, 0.42), fasciaGreenMat);
  frontLeftStripe.position.set(-1.625, 0.40, 7.2);
  const frontLeftGlass = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.28, 0.08), glassMat);
  frontLeftGlass.position.set(-1.625, 0.61, 7.2);

  const frontRightWall = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.42, 0.36), wallMat);
  frontRightWall.position.set(6.975, 0.21, 7.2);
  frontRightWall.castShadow = true;
  const frontRightStripe = new THREE.Mesh(new THREE.BoxGeometry(3.57, 0.14, 0.42), fasciaGreenMat);
  frontRightStripe.position.set(6.975, 0.40, 7.2);
  const frontRightGlass = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.28, 0.08), glassMat);
  frontRightGlass.position.set(6.975, 0.61, 7.2);
  root.add(frontLeftWall, frontLeftStripe, frontLeftGlass, frontRightWall, frontRightStripe, frontRightGlass);

  // Silver entrance door pillars & slid-open glass panels
  for (const px of [-0.38, 5.18]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.9, 0.26), frameMat);
    pillar.position.set(px, 0.45, 7.2);
    pillar.castShadow = true;
    root.add(pillar);
  }
  for (const dx of [-0.95, 5.75]) {
    const slidingGlass = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.06), glassMat);
    slidingGlass.position.set(dx, 0.38, 7.06);
    root.add(slidingGlass);
  }

  // Iconic coral-red supermarket welcome mat inside entrance
  const welcomeMat = new THREE.Mesh(
    new THREE.PlaneGeometry(5.0, 1.25),
    new THREE.MeshBasicMaterial({ color: '#fb7185', transparent: true, opacity: 0.72 })
  );
  welcomeMat.rotation.x = -Math.PI / 2;
  welcomeMat.position.set(2.4, 0.015, 6.65);
  root.add(welcomeMat);

  // 5) Outdoor Sidewalk, Iconic Red/White Striped Curb & Asphalt Road
  const sidewalk = new THREE.Mesh(
    new THREE.BoxGeometry(26, 0.08, 2.2),
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.85 })
  );
  sidewalk.position.set(-0.5, -0.04, 8.45);
  sidewalk.receiveShadow = true;
  root.add(sidewalk);

  const curb = new THREE.Mesh(
    new THREE.BoxGeometry(26, 0.14, 0.38),
    new THREE.MeshStandardMaterial({ map: getParkingCurbTexture(), roughness: 0.6 })
  );
  curb.position.set(-0.5, 0.02, 9.65);
  curb.receiveShadow = true;
  root.add(curb);

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 5.6),
    new THREE.MeshStandardMaterial({ map: getRoadTexture(), roughness: 0.92 })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(-0.5, -0.05, 12.6);
  road.receiveShadow = true;
  root.add(road);

  // 6) Cute indoor shopping basket stack tucked cleanly in the front-right corner
  const basketGroup = new THREE.Group();
  const basketColors = ['#ef4444', '#0ea5e9', '#22c55e'];
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.24, 0.42),
      new THREE.MeshStandardMaterial({ color: basketColors[i], roughness: 0.45 })
    );
    b.position.y = 0.12 + i * 0.18;
    b.castShadow = true;
    basketGroup.add(b);
  }
  basketGroup.position.set(8.15, 0, 6.45);
  root.add(basketGroup);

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

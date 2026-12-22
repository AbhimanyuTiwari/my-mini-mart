import * as THREE from 'three';
import { ADMOB_CONFIG } from '../config/ads';
import {
  DAILY_REWARDS,
  DECOR_THEMES,
  PRODUCT_ORDER,
  PRODUCTS,
  STORES,
  WORKERS,
} from '../config/gameConfig';
import {
  DecorThemeId,
  DeliveryOrder,
  GameSaveData,
  HUDStateSnapshot,
  ProductId,
  StoreId,
  UpgradeDef,
  WorkerRole,
} from '../config/types';
import { audio } from '../core/audio';
import {
  addXp,
  formatMoney,
  getHarvestSpeedMultiplier,
  getPlayerCarryCapacity,
  getPlayerMoveSpeed,
  getPrestigeStarsAvailable,
  getProductSalePrice,
  getReadyAchievements,
  getReadyQuests,
  getTodayDateString,
  getUpgradeCost,
  getUpgradeDef,
  getWorkerCost,
  getWorkerSpeedMultiplier,
  getXpForLevel,
  isDailyRewardReady,
} from '../core/economy';
import { haptics } from '../core/haptics';
import { persistSave } from '../core/storage';
import { CharacterRig, createCharacter, createProductMesh } from './models';
import { ParticleSystem } from './particles';
import {
  BuiltWorld,
  buildMarketWorld,
  CASH_PILE_POS,
  CHECKOUT_POS,
  CHECKOUT_QUEUE_START,
  DELIVERY_POS,
  PLAYER_SPAWN_POS,
  STATION_LAYOUTS,
  STORE_ENTRANCE_POS,
} from './worldBuilder';

interface FloatingLabelItem {
  id: string;
  text: string;
  color: string;
  worldPos: THREE.Vector3;
  life: number;
  maxLife: number;
  big?: boolean;
}

interface WorldBadge {
  key: string;
  worldPos: THREE.Vector3;
  html: string;
  kind: 'unlock' | 'want' | 'delivery' | 'cash';
}

interface CustomerEntity {
  id: number;
  rig: CharacterRig;
  isVip: boolean;
  state: 'entering' | 'to_shelf' | 'browsing' | 'to_queue' | 'queued' | 'leaving';
  wantProduct: ProductId;
  wantQty: number;
  gotQty: number;
  browseTimer: number;
  targetPos: THREE.Vector3;
  carriedMeshes: THREE.Object3D[];
}

interface WorkerEntity {
  id: number;
  role: WorkerRole;
  rig: CharacterRig;
  targetPos: THREE.Vector3;
  carriedProduct: ProductId | null;
  carriedCount: number;
  actionCooldown: number;
  state: 'idle' | 'to_producer' | 'to_shelf' | 'to_checkout';
  targetProduct: ProductId | null;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HUDStateSnapshot) => void;
  onToast: (message: string, tone?: 'success' | 'gold' | 'info' | 'warn') => void;
  onFloatingLabels: (
    labels: { x: number; y: number; text: string; color: string; opacity: number; scale: number; big?: boolean }[],
    badges: { key: string; x: number; y: number; html: string; kind: WorldBadge['kind'] }[]
  ) => void;
  onLevelUp: (level: number, gems: number) => void;
  onStateChange: () => void;
}

const CUSTOMER_SHIRTS = ['#ef4444', '#3b82f6', '#a855f7', '#ec4899', '#14b8a6', '#f97316', '#eab308'];

export class GameEngine {
  private container: HTMLElement;
  private save: GameSaveData;
  private callbacks: EngineCallbacks;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private dirLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private particles = new ParticleSystem();
  private world!: BuiltWorld;

  private playerRig!: CharacterRig;
  private playerPos = PLAYER_SPAWN_POS.clone();
  private playerVel = new THREE.Vector3();
  private playerFacing = 0;
  private carriedProduct: ProductId | null = null;
  private carriedCount = 0;
  private harvestCooldown = 0;
  private stockCooldown = 0;
  private checkoutCooldown = 0;
  private cashPickupCooldown = 0;

  private produceTimers = new Map<ProductId, number>();
  private customers: CustomerEntity[] = [];
  private workers: WorkerEntity[] = [];
  private nextEntityId = 1;
  private customerSpawnTimer = 1.2;

  private delivery: DeliveryOrder | null = null;
  private deliverySpawnTimer = 10;

  private feverProgress = 0; // 0..1
  private feverActive = false;
  private feverTimeLeft = 0;
  private comboCount = 0;
  private comboDecayTimer = 0;

  private inputMove = new THREE.Vector2(0, 0);
  private keysPressed = new Set<string>();
  private pointerTarget: THREE.Vector3 | null = null;
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  private floatingLabels: FloatingLabelItem[] = [];
  private cashWindow: { t: number; amount: number }[] = [];

  private rafId: number | null = null;
  private lastTime = 0;
  private hudTimer = 0;
  private saveTimer = 0;
  private animTime = 0;
  private fpsSamples = 0;
  private fpsAccum = 0;
  private currentFps = 60;
  private disposed = false;

  constructor(container: HTMLElement, save: GameSaveData, callbacks: EngineCallbacks) {
    this.container = container;
    this.save = save;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    const store = STORES[save.activeStore];
    this.scene.background = new THREE.Color(store.skyTop);
    this.scene.fog = new THREE.Fog(store.skyBottom, 26, 62);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.5, 110);
    this.camera.position.set(1.5, 18.5, 17.5);
    this.camera.lookAt(0.5, 0, 1.5);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    // Warm sunlit three-point Toy-Box lighting
    this.hemiLight = new THREE.HemisphereLight('#fff8e7', '#6a8e5e', 0.92);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight('#fff2d6', 1.48);
    this.dirLight.position.set(14, 24, 14);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.width = 2048;
    this.dirLight.shadow.mapSize.height = 2048;
    this.dirLight.shadow.camera.near = 4;
    this.dirLight.shadow.camera.far = 56;
    const d = 17;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);

    const rimLight = new THREE.DirectionalLight('#93c5fd', 0.42);
    rimLight.position.set(-14, 10, -14);
    this.scene.add(rimLight);

    this.scene.add(this.particles.group);

    this.createPlayer();
    this.rebuildWorld();
    this.bindEvents();
    this.start();
  }

  private createPlayer(): void {
    this.playerRig = createCharacter({
      shirtColor: '#fffbeb',
      apronColor: '#16a34a',
      hatColor: '#16a34a',
      isPlayer: true,
      scale: 1.06,
    });
    this.playerRig.group.position.copy(this.playerPos);
    this.scene.add(this.playerRig.group);
  }

  public rebuildWorld(): void {
    if (this.world) {
      this.scene.remove(this.world.root);
    }
    const store = STORES[this.save.activeStore];
    this.scene.background = new THREE.Color(store.skyTop);
    this.scene.fog = new THREE.Fog(store.skyBottom, 26, 62);

    this.world = buildMarketWorld(this.save.activeStore, this.save.activeDecor);
    this.scene.add(this.world.root);

    // Clear existing customers & workers for clean store switch
    for (const c of this.customers) this.scene.remove(c.rig.group);
    this.customers = [];
    for (const w of this.workers) this.scene.remove(w.rig.group);
    this.workers = [];
    this.particles.clear();

    this.produceTimers.clear();
    for (const pid of PRODUCT_ORDER) {
      this.produceTimers.set(pid, 0);
    }

    this.syncWorkerEntities();
    this.syncStationVisuals();
    this.syncCashPileVisuals();

    // Seed 2 cheerful shoppers immediately so the mart looks alive on frame 1!
    this.spawnCustomer(false);
    this.spawnCustomer(false);
  }

  public syncWorkerEntities(): void {
    const storeData = this.save.stores[this.save.activeStore];
    const desired: WorkerRole[] = [];
    for (const role of ['cashier', 'stocker', 'harvester', 'manager'] as WorkerRole[]) {
      for (let i = 0; i < storeData.workers[role]; i++) {
        desired.push(role);
      }
    }

    // Simple rebuild if count changed
    if (this.workers.length !== desired.length) {
      for (const w of this.workers) this.scene.remove(w.rig.group);
      this.workers = [];
      desired.forEach((role, idx) => {
        const def = WORKERS[role];
        const rig = createCharacter({
          shirtColor: '#f8fafc',
          apronColor: def.color,
          hatColor: def.hatColor,
          isVip: role === 'manager',
          scale: 0.98,
        });
        const spawn =
          role === 'cashier'
            ? new THREE.Vector3(CHECKOUT_POS.x, 0, CHECKOUT_POS.z - 1.5)
            : new THREE.Vector3(-2 + (idx % 3) * 1.8, 0, 2.5 - Math.floor(idx / 3) * 1.5);
        rig.group.position.copy(spawn);
        this.scene.add(rig.group);
        this.workers.push({
          id: this.nextEntityId++,
          role,
          rig,
          targetPos: spawn.clone(),
          carriedProduct: null,
          carriedCount: 0,
          actionCooldown: 0,
          state: 'idle',
          targetProduct: null,
        });
      });
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('pointerdown', this.handleCanvasTap);
  }

  private handleResize = (): void => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.keysPressed.add(e.key.toLowerCase());
    audio.unlock();
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.key.toLowerCase());
  };

  private handleCanvasTap = (e: PointerEvent): void => {
    audio.unlock();
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      hit.x = THREE.MathUtils.clamp(hit.x, -8.5, 8.8);
      hit.z = THREE.MathUtils.clamp(hit.z, -7.2, 8.8);
      this.pointerTarget = hit;
    }
  };

  public setJoystickVector(dx: number, dy: number): void {
    this.inputMove.set(dx, dy);
    if (Math.hypot(dx, dy) > 0.08) {
      this.pointerTarget = null;
      audio.unlock();
    }
  }

  public getSave(): GameSaveData {
    return this.save;
  }

  public isFeverActive(): boolean {
    return this.feverActive;
  }

  public getDelivery(): DeliveryOrder | null {
    return this.delivery;
  }

  public replaceSave(next: GameSaveData): void {
    this.save = next;
    this.carriedCount = 0;
    this.carriedProduct = null;
    this.rebuildCarriedStack(this.playerRig, null, 0);
    this.rebuildWorld();
    this.emitHud();
    this.callbacks.onStateChange();
  }

  public applyUpgrade(id: UpgradeDef['id']): boolean {
    const def = getUpgradeDef(id);
    const current = this.save.upgrades[id];
    if (current >= def.maxLevel) return false;
    const cost = getUpgradeCost(def, current);
    if (this.save.cash < cost) return false;

    this.save.cash -= cost;
    this.save.upgrades[id] += 1;
    this.save.stats.totalUpgradesBought += 1;
    audio.playUpgrade();
    haptics.success();
    this.particles.confetti(this.playerPos.clone().add(new THREE.Vector3(0, 1.4, 0)), 14);
    this.addFloatingLabel(this.playerPos, `${def.name} Lv.${this.save.upgrades[id]}!`, '#facc15', true);
    persistSave(this.save);
    this.emitHud();
    this.callbacks.onStateChange();
    return true;
  }

  public hireWorker(role: WorkerRole): boolean {
    const def = WORKERS[role];
    const storeData = this.save.stores[this.save.activeStore];
    const count = storeData.workers[role];
    if (count >= def.maxCount) return false;
    const cost = getWorkerCost(role, count);
    if (this.save.cash < cost) return false;

    this.save.cash -= cost;
    storeData.workers[role] += 1;
    this.syncWorkerEntities();
    audio.playUnlock();
    haptics.success();
    this.particles.confetti(this.playerPos.clone().add(new THREE.Vector3(0, 1.4, 0)), 16);
    this.callbacks.onToast(`Hired ${def.name}!`, 'success');
    persistSave(this.save);
    this.emitHud();
    this.callbacks.onStateChange();
    return true;
  }

  public switchOrUnlockStore(storeId: StoreId): { switched: boolean; unlockedNow: boolean } {
    const def = STORES[storeId];
    let unlockedNow = false;
    if (!this.save.unlockedStores.includes(storeId)) {
      if (this.save.cash < def.unlockCost || this.save.prestigeStars < def.requiredStars) {
        return { switched: false, unlockedNow: false };
      }
      this.save.cash -= def.unlockCost;
      this.save.unlockedStores.push(storeId);
      unlockedNow = true;
      audio.playUnlock();
      haptics.success();
    }
    this.save.activeStore = storeId;
    this.carriedCount = 0;
    this.carriedProduct = null;
    this.rebuildCarriedStack(this.playerRig, null, 0);
    this.playerPos.copy(PLAYER_SPAWN_POS);
    this.rebuildWorld();
    persistSave(this.save);
    this.callbacks.onToast(`Welcome to ${def.name}!`, 'gold');
    this.emitHud();
    this.callbacks.onStateChange();
    return { switched: true, unlockedNow };
  }

  public selectOrBuyDecor(decorId: DecorThemeId): boolean {
    const def = DECOR_THEMES[decorId];
    if (!this.save.unlockedDecor.includes(decorId)) {
      if (this.save.cash < def.cost) return false;
      this.save.cash -= def.cost;
      this.save.unlockedDecor.push(decorId);
      audio.playUnlock();
      haptics.success();
    }
    this.save.activeDecor = decorId;
    this.rebuildWorld();
    persistSave(this.save);
    this.callbacks.onToast(`Theme: ${def.name}`, 'info');
    this.emitHud();
    this.callbacks.onStateChange();
    return true;
  }

  public activateDoubleCashBoost(): void {
    const now = Date.now();
    this.save.boosts.doubleCashUntil =
      Math.max(now, this.save.boosts.doubleCashUntil) + ADMOB_CONFIG.rewards.doubleCashDurationMs;
    audio.playFeverStart();
    this.callbacks.onToast('2x Cash Boost active for 2 min!', 'gold');
    persistSave(this.save);
    this.emitHud();
  }

  public activateTurboSpeedBoost(): void {
    const now = Date.now();
    this.save.boosts.turboSpeedUntil =
      Math.max(now, this.save.boosts.turboSpeedUntil) + ADMOB_CONFIG.rewards.turboSpeedDurationMs;
    audio.playUpgrade();
    this.callbacks.onToast('Turbo Speed active for 2 min!', 'success');
    persistSave(this.save);
    this.emitHud();
  }

  public instantRestockAll(): void {
    const storeData = this.save.stores[this.save.activeStore];
    for (const pid of storeData.unlockedStations) {
      storeData.shelfCounts[pid] = PRODUCTS[pid].shelfCapacity;
      storeData.producerCounts[pid] = 6;
    }
    this.syncStationVisuals();
    this.particles.confetti(new THREE.Vector3(1.5, 1.8, 0), 26);
    audio.playUnlock();
    this.callbacks.onToast('All shelves & farms instantly restocked!', 'success');
    persistSave(this.save);
  }

  public summonVipRush(): void {
    for (let i = 0; i < ADMOB_CONFIG.rewards.vipSummonCount; i++) {
      this.spawnCustomer(true);
    }
    audio.playVipChime();
    this.callbacks.onToast('3 Golden VIP Shoppers arrived!', 'gold');
  }

  public claimQuest(questId: string): boolean {
    const ready = getReadyQuests(this.save).find((q) => q.id === questId);
    if (!ready) return false;
    this.save.claimedQuests.push(ready.id);
    this.grantCash(ready.rewardCash, this.playerPos);
    this.save.gems += ready.rewardGems;
    const lv = addXp(this.save, ready.rewardXp);
    if (lv.leveledUp) this.callbacks.onLevelUp(this.save.level, lv.gemReward);
    audio.playUnlock();
    haptics.success();
    this.callbacks.onToast(`Quest claimed: +${formatMoney(ready.rewardCash)} +${ready.rewardGems}💎`, 'gold');
    persistSave(this.save);
    this.emitHud();
    this.callbacks.onStateChange();
    return true;
  }

  public claimAchievement(achId: string): boolean {
    const ready = getReadyAchievements(this.save).find((a) => a.id === achId);
    if (!ready) return false;
    this.save.claimedAchievements.push(ready.id);
    this.save.gems += ready.rewardGems;
    audio.playUnlock();
    haptics.success();
    this.callbacks.onToast(`Trophy claimed: +${ready.rewardGems}💎`, 'gold');
    persistSave(this.save);
    this.emitHud();
    this.callbacks.onStateChange();
    return true;
  }

  public claimDailyReward(doubled = false): boolean {
    if (!isDailyRewardReady(this.save)) return false;
    const nextDay = (this.save.dailyStreak % 7) + 1;
    const def = DAILY_REWARDS[nextDay - 1];
    const mult = doubled ? 2 : 1;
    this.save.dailyStreak = nextDay;
    this.save.lastDailyClaimDate = getTodayDateString();
    this.grantCash(def.cash * mult, this.playerPos);
    this.save.gems += def.gems * mult;
    audio.playUnlock();
    haptics.success();
    this.callbacks.onToast(
      `Day ${nextDay} Reward: +${formatMoney(def.cash * mult)} +${def.gems * mult}💎`,
      'gold'
    );
    persistSave(this.save);
    this.emitHud();
    this.callbacks.onStateChange();
    return true;
  }

  public performPrestige(): boolean {
    const gain = getPrestigeStarsAvailable(this.save);
    if (gain <= 0) return false;
    this.save.prestigeStars += gain;
    this.save.prestigeCount += 1;
    this.save.cash = 150 + this.save.prestigeStars * 60;
    this.save.upgrades = {
      speed: 0,
      capacity: 0,
      harvest: 0,
      goldenTools: 0,
      workerSpeed: 0,
    };
    this.save.stores[this.save.activeStore] = {
      unlockedStations: ['tomato'],
      shelfCounts: { tomato: 4, corn: 0, milk: 0, bread: 0, steak: 0, coffee: 0 },
      producerCounts: { tomato: 4, corn: 0, milk: 0, bread: 0, steak: 0, coffee: 0 },
      workers: { cashier: 0, stocker: 0, harvester: 0, manager: 0 },
      cashPile: 0,
    };
    this.carriedCount = 0;
    this.carriedProduct = null;
    this.rebuildCarriedStack(this.playerRig, null, 0);
    this.rebuildWorld();
    audio.playFeverStart();
    this.particles.confetti(this.playerPos.clone().add(new THREE.Vector3(0, 1.8, 0)), 32);
    this.callbacks.onToast(`Prestige! +${gain}★ permanent boost`, 'gold');
    persistSave(this.save);
    this.emitHud();
    this.callbacks.onStateChange();
    return true;
  }

  private grantCash(amount: number, pos?: THREE.Vector3): void {
    const clean = Math.round(amount);
    if (clean <= 0) return;
    this.save.cash += clean;
    this.save.stats.lifetimeCash += clean;
    this.cashWindow.push({ t: this.animTime, amount: clean });
    if (pos) {
      this.addFloatingLabel(pos, `+${formatMoney(clean)}`, '#4ade80');
    }
  }

  private addFever(amount: number): void {
    if (this.feverActive) return;
    this.feverProgress = Math.min(1, this.feverProgress + amount);
    if (this.feverProgress >= 1) {
      this.feverActive = true;
      this.feverTimeLeft = 15;
      this.save.stats.totalFeverTriggers += 1;
      audio.setFeverMode(true);
      audio.playFeverStart();
      haptics.success();
      this.particles.confetti(this.playerPos.clone().add(new THREE.Vector3(0, 2, 0)), 30);
      this.addFloatingLabel(this.playerPos, 'RUSH FEVER 2X!', '#facc15', true);
      this.callbacks.onToast('🔥 Rush Hour Fever! 2x Cash & Speed!', 'gold');
    }
  }

  private addFloatingLabel(worldPos: THREE.Vector3, text: string, color: string, big = false): void {
    this.floatingLabels.push({
      id: `${Date.now()}_${Math.random()}`,
      text,
      color,
      worldPos: worldPos.clone().add(new THREE.Vector3(0, 2.2, 0)),
      life: 0,
      maxLife: big ? 1.45 : 1.0,
      big,
    });
  }

  private start(): void {
    this.lastTime = performance.now();
    const loop = (now: number) => {
      if (this.disposed) return;
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      this.fpsAccum += rawDt;
      this.fpsSamples += 1;
      if (this.fpsAccum >= 0.6) {
        this.currentFps = Math.round(this.fpsSamples / this.fpsAccum);
        this.fpsAccum = 0;
        this.fpsSamples = 0;
      }

      this.update(dt);
      this.renderer.render(this.scene, this.camera);
      this.updateProjectedUI();

      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  private update(dt: number): void {
    this.animTime += dt;
    this.updateFever(dt);
    this.updatePlayer(dt);
    this.updateProducers(dt);
    this.updateInteractions(dt);
    this.updateWorkers(dt);
    this.updateCustomers(dt);
    this.updateDelivery(dt);
    this.updateWorldAnimations(dt);
    this.particles.update(dt);
    this.updateFloatingLabels(dt);
    this.updateCamera(dt);

    // Prune cash/sec window
    const cutoff = this.animTime - 10;
    this.cashWindow = this.cashWindow.filter((c) => c.t >= cutoff);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.14) {
      this.hudTimer = 0;
      this.emitHud();
    }

    this.saveTimer += dt;
    if (this.saveTimer >= 5) {
      this.saveTimer = 0;
      persistSave(this.save);
    }
  }

  private updateFever(dt: number): void {
    if (this.comboDecayTimer > 0) {
      this.comboDecayTimer -= dt;
      if (this.comboDecayTimer <= 0) this.comboCount = 0;
    }

    if (this.feverActive) {
      this.feverTimeLeft -= dt;
      this.feverProgress = Math.max(0, this.feverTimeLeft / 15);
      const overlayMat = this.world.feverFloorOverlay.material as THREE.MeshBasicMaterial;
      overlayMat.opacity = 0.16 + Math.sin(this.animTime * 9) * 0.08;
      if (this.feverTimeLeft <= 0) {
        this.feverActive = false;
        this.feverProgress = 0;
        overlayMat.opacity = 0;
        audio.setFeverMode(false);
      }
    }
  }

  private updatePlayer(dt: number): void {
    let mx = this.inputMove.x;
    let my = this.inputMove.y;

    if (this.keysPressed.has('w') || this.keysPressed.has('arrowup')) my -= 1;
    if (this.keysPressed.has('s') || this.keysPressed.has('arrowdown')) my += 1;
    if (this.keysPressed.has('a') || this.keysPressed.has('arrowleft')) mx -= 1;
    if (this.keysPressed.has('d') || this.keysPressed.has('arrowright')) mx += 1;

    if (Math.hypot(mx, my) > 0.05) {
      this.pointerTarget = null;
      const len = Math.hypot(mx, my);
      if (len > 1) {
        mx /= len;
        my /= len;
      }
    } else if (this.pointerTarget) {
      const to = this.pointerTarget.clone().sub(this.playerPos);
      to.y = 0;
      const dist = to.length();
      if (dist > 0.35) {
        mx = to.x / dist;
        my = to.z / dist;
      } else {
        this.pointerTarget = null;
      }
    }

    const speed = getPlayerMoveSpeed(this.save) * (this.feverActive ? 1.18 : 1);
    this.playerVel.set(mx * speed, 0, my * speed);
    this.playerPos.addScaledVector(this.playerVel, dt);
    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -8.8, 8.8);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -7.2, 9.0);

    const moving = Math.hypot(mx, my) > 0.08;
    if (moving) {
      const targetAngle = Math.atan2(mx, my);
      let diff = targetAngle - this.playerFacing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerFacing += diff * Math.min(1, dt * 14);
    }

    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.playerFacing;
    this.animateCharacter(this.playerRig, moving, this.carriedCount > 0, dt);
  }

  private animateCharacter(rig: CharacterRig, moving: boolean, carrying: boolean, _dt: number): void {
    const t = this.animTime * (this.feverActive ? 14 : 11);
    if (moving) {
      rig.leftLeg.rotation.x = Math.sin(t) * 0.58;
      rig.rightLeg.rotation.x = -Math.sin(t) * 0.58;
      rig.body.position.y = Math.abs(Math.sin(t)) * 0.14;
      rig.body.scale.set(1 + Math.sin(t * 2) * 0.04, 1 - Math.sin(t * 2) * 0.04, 1);
    } else {
      rig.leftLeg.rotation.x *= 0.8;
      rig.rightLeg.rotation.x *= 0.8;
      rig.body.position.y = Math.sin(this.animTime * 2.5) * 0.03;
      rig.body.scale.set(1, 1, 1);
    }
    if (carrying) {
      rig.leftArm.rotation.x = -1.15;
      rig.rightArm.rotation.x = -1.15;
      rig.stackAnchor.rotation.z = moving ? Math.sin(t * 0.5) * 0.08 : 0;
    } else {
      rig.leftArm.rotation.x = moving ? -Math.sin(t) * 0.45 : 0;
      rig.rightArm.rotation.x = moving ? Math.sin(t) * 0.45 : 0;
      rig.stackAnchor.rotation.z = 0;
    }
    if (rig.crown) {
      rig.crown.rotation.y += 0.03;
    }
  }

  private rebuildCarriedStack(rig: CharacterRig, productId: ProductId | null, count: number): void {
    while (rig.stackAnchor.children.length > 0) {
      rig.stackAnchor.remove(rig.stackAnchor.children[0]);
    }
    if (!productId || count <= 0) return;
    const visualCount = Math.min(count, 10);
    for (let i = 0; i < visualCount; i++) {
      const m = createProductMesh(productId, 0.72);
      m.position.y = i * 0.25;
      rig.stackAnchor.add(m);
    }
  }

  private updateProducers(dt: number): void {
    const storeData = this.save.stores[this.save.activeStore];
    const harvestMult = getHarvestSpeedMultiplier(this.save) * (this.feverActive ? 1.45 : 1);

    for (const pid of storeData.unlockedStations) {
      const maxReady = 6;
      if (storeData.producerCounts[pid] >= maxReady) continue;
      const t = (this.produceTimers.get(pid) ?? 0) + dt * harvestMult;
      const req = PRODUCTS[pid].produceTime;
      if (t >= req) {
        this.produceTimers.set(pid, t - req);
        storeData.producerCounts[pid] += 1;
        this.syncSingleStationItems(pid);
      } else {
        this.produceTimers.set(pid, t);
      }
    }
  }

  private updateInteractions(dt: number): void {
    this.harvestCooldown = Math.max(0, this.harvestCooldown - dt);
    this.stockCooldown = Math.max(0, this.stockCooldown - dt);
    this.checkoutCooldown = Math.max(0, this.checkoutCooldown - dt);
    this.cashPickupCooldown = Math.max(0, this.cashPickupCooldown - dt);

    const storeData = this.save.stores[this.save.activeStore];
    const cap = getPlayerCarryCapacity(this.save);

    for (const layout of STATION_LAYOUTS) {
      const pid = layout.productId;
      const unlocked = storeData.unlockedStations.includes(pid);

      // Unlock pad interaction
      if (!unlocked) {
        const distPad = this.playerPos.distanceTo(layout.unlockPadPos);
        const cost = Math.round(PRODUCTS[pid].unlockCost * STORES[this.save.activeStore].priceMultiplier);
        if (distPad < 1.95 && this.save.cash >= cost) {
          this.save.cash -= cost;
          storeData.unlockedStations.push(pid);
          storeData.producerCounts[pid] = 3;
          storeData.shelfCounts[pid] = 2;
          this.syncStationVisuals();
          audio.playUnlock();
          haptics.success();
          this.particles.confetti(layout.producerPos.clone().add(new THREE.Vector3(0, 1.2, 0)), 22);
          this.addFloatingLabel(layout.producerPos, `${PRODUCTS[pid].name} UNLOCKED!`, '#facc15', true);
          this.callbacks.onToast(`Unlocked ${PRODUCTS[pid].name} station!`, 'gold');
          persistSave(this.save);
          this.callbacks.onStateChange();
        }
        continue;
      }

      // Harvest from producer
      const harvestZone = new THREE.Vector3(layout.producerPos.x, 0, layout.producerPos.z + 1.5);
      if (
        this.harvestCooldown <= 0 &&
        this.playerPos.distanceTo(harvestZone) < 1.85 &&
        storeData.producerCounts[pid] > 0 &&
        this.carriedCount < cap &&
        (this.carriedProduct === null || this.carriedProduct === pid)
      ) {
        storeData.producerCounts[pid] -= 1;
        this.carriedProduct = pid;
        this.carriedCount += 1;
        this.save.stats.totalHarvests += 1;
        this.harvestCooldown = 0.14;
        this.addFever(0.03);
        audio.playHarvest();
        haptics.light();
        this.particles.burst(
          layout.producerPos.clone().add(new THREE.Vector3(0, 0.9, 0)),
          PRODUCTS[pid].color,
          6,
          3.2
        );
        this.rebuildCarriedStack(this.playerRig, this.carriedProduct, this.carriedCount);
        this.syncSingleStationItems(pid);
      }

      // Stock shelf
      if (
        this.stockCooldown <= 0 &&
        this.playerPos.distanceTo(layout.shelfPos) < 1.95 &&
        this.carriedProduct === pid &&
        this.carriedCount > 0 &&
        storeData.shelfCounts[pid] < PRODUCTS[pid].shelfCapacity
      ) {
        storeData.shelfCounts[pid] += 1;
        this.carriedCount -= 1;
        this.save.stats.totalStocked += 1;
        if (this.carriedCount === 0) this.carriedProduct = null;
        this.stockCooldown = 0.11;
        this.addFever(0.035);
        audio.playStock();
        haptics.light();
        this.particles.burst(
          layout.shelfPos.clone().add(new THREE.Vector3(0, 1.1, 0)),
          PRODUCTS[pid].color,
          5,
          2.6
        );
        this.rebuildCarriedStack(this.playerRig, this.carriedProduct, this.carriedCount);
        this.syncSingleStationItems(pid);
      }
    }

    // Checkout interaction (player stands behind register ring)
    const checkoutZone = new THREE.Vector3(CHECKOUT_POS.x, 0, CHECKOUT_POS.z - 1.7);
    if (this.checkoutCooldown <= 0 && this.playerPos.distanceTo(checkoutZone) < 2.0) {
      if (this.processNextCheckout()) {
        this.checkoutCooldown = 0.5;
      }
    }

    // Cash pile vacuum pickup
    if (
      this.cashPickupCooldown <= 0 &&
      storeData.cashPile > 0 &&
      this.playerPos.distanceTo(CASH_PILE_POS) < 2.1
    ) {
      const pickup = storeData.cashPile;
      storeData.cashPile = 0;
      this.grantCash(pickup, CASH_PILE_POS);
      this.syncCashPileVisuals();
      this.cashPickupCooldown = 0.25;
      audio.playCoinPickup();
      haptics.medium();
      this.particles.burst(
        CASH_PILE_POS.clone().add(new THREE.Vector3(0, 0.6, 0)),
        '#facc15',
        12,
        4.4,
        'coin'
      );
    }

    // Delivery van dropoff
    if (this.delivery && this.carriedProduct === this.delivery.productId && this.carriedCount > 0) {
      const deliveryZone = new THREE.Vector3(DELIVERY_POS.x + 1.9, 0, DELIVERY_POS.z);
      if (this.playerPos.distanceTo(deliveryZone) < 2.1) {
        const needed = this.delivery.quantity - this.delivery.delivered;
        const give = Math.min(needed, this.carriedCount);
        this.delivery.delivered += give;
        this.carriedCount -= give;
        if (this.carriedCount === 0) this.carriedProduct = null;
        this.rebuildCarriedStack(this.playerRig, this.carriedProduct, this.carriedCount);
        audio.playStock();
        this.particles.burst(DELIVERY_POS.clone().add(new THREE.Vector3(0, 1.3, 0)), '#f97316', 10, 4.0);

        if (this.delivery.delivered >= this.delivery.quantity) {
          this.grantCash(this.delivery.rewardCash, DELIVERY_POS);
          this.save.gems += this.delivery.rewardGems;
          this.save.stats.totalDeliveries += 1;
          const lv = addXp(this.save, 35);
          if (lv.leveledUp) this.callbacks.onLevelUp(this.save.level, lv.gemReward);
          this.addFever(0.28);
          audio.playUnlock();
          haptics.success();
          this.particles.confetti(DELIVERY_POS.clone().add(new THREE.Vector3(0, 1.8, 0)), 22);
          this.callbacks.onToast(
            `Delivery Complete! +${formatMoney(this.delivery.rewardCash)} +${this.delivery.rewardGems}💎`,
            'gold'
          );
          this.delivery = null;
          this.deliverySpawnTimer = 18;
          this.callbacks.onStateChange();
        }
      }
    }
  }

  private processNextCheckout(): boolean {
    const front = this.customers.find((c) => c.state === 'queued');
    if (!front) return false;

    const unitPrice = getProductSalePrice(front.wantProduct, this.save, this.feverActive, front.isVip);
    const total = unitPrice * Math.max(1, front.gotQty);
    const storeData = this.save.stores[this.save.activeStore];
    storeData.cashPile += total;
    this.syncCashPileVisuals();

    this.comboCount += 1;
    this.comboDecayTimer = 4.5;
    this.save.stats.totalCheckouts += 1;
    if (front.isVip) this.save.stats.totalVips += 1;

    const xpAmt = PRODUCTS[front.wantProduct].xpReward * (front.isVip ? 2 : 1);
    const lv = addXp(this.save, xpAmt);
    if (lv.leveledUp) {
      this.callbacks.onLevelUp(this.save.level, lv.gemReward);
    }

    this.addFever(front.isVip ? 0.22 : 0.08);
    audio.playCash(this.comboCount);
    haptics.light();
    this.particles.burst(
      CHECKOUT_POS.clone().add(new THREE.Vector3(0, 1.5, 0)),
      front.isVip ? '#facc15' : '#4ade80',
      front.isVip ? 14 : 8,
      4.0,
      'coin'
    );
    this.addFloatingLabel(
      CHECKOUT_POS,
      front.isVip ? `VIP +${formatMoney(total)}!` : `+${formatMoney(total)}`,
      front.isVip ? '#facc15' : '#4ade80',
      front.isVip
    );

    front.state = 'leaving';
    front.targetPos.copy(STORE_ENTRANCE_POS);
    this.reassignQueuePositions();
    return true;
  }

  private updateWorkers(dt: number): void {
    const storeData = this.save.stores[this.save.activeStore];
    const spd = 4.4 * getWorkerSpeedMultiplier(this.save) * (this.feverActive ? 1.25 : 1);

    for (const w of this.workers) {
      w.actionCooldown = Math.max(0, w.actionCooldown - dt);
      const pos = w.rig.group.position;

      if (w.role === 'cashier') {
        const spot = new THREE.Vector3(CHECKOUT_POS.x, 0, CHECKOUT_POS.z - 1.55);
        this.moveToward(w.rig, spot, spd, dt);
        if (pos.distanceTo(spot) < 0.7 && w.actionCooldown <= 0) {
          if (this.processNextCheckout()) {
            w.actionCooldown = 0.85 / getWorkerSpeedMultiplier(this.save);
          }
        }
        continue;
      }

      if (w.role === 'manager' && this.customers.some((c) => c.state === 'queued')) {
        const spot = new THREE.Vector3(CHECKOUT_POS.x + 0.8, 0, CHECKOUT_POS.z - 1.55);
        const moved = this.moveToward(w.rig, spot, spd * 1.15, dt);
        this.animateCharacter(w.rig, moved, w.carriedCount > 0, dt);
        if (pos.distanceTo(spot) < 1.1 && w.actionCooldown <= 0) {
          if (this.processNextCheckout()) {
            w.actionCooldown = 0.7;
          }
        }
        continue;
      }

      // Harvester, Stocker, or idle Manager smart loop
      if (w.carriedCount === 0) {
        // Find shelf that needs stocking most
        let chosen: ProductId | null = null;
        let lowestRatio = 1.0;
        for (const pid of storeData.unlockedStations) {
          const cap = PRODUCTS[pid].shelfCapacity;
          const ratio = storeData.shelfCounts[pid] / cap;
          if (storeData.producerCounts[pid] > 0 && ratio < lowestRatio) {
            lowestRatio = ratio;
            chosen = pid;
          }
        }
        if (!chosen) {
          this.animateCharacter(w.rig, false, false, dt);
          continue;
        }
        const layout = STATION_LAYOUTS.find((l) => l.productId === chosen)!;
        const target = new THREE.Vector3(layout.producerPos.x, 0, layout.producerPos.z + 1.45);
        const moved = this.moveToward(w.rig, target, spd, dt);
        this.animateCharacter(w.rig, moved, false, dt);
        if (pos.distanceTo(target) < 1.2 && w.actionCooldown <= 0 && storeData.producerCounts[chosen] > 0) {
          const take = Math.min(w.role === 'manager' ? 4 : 3, storeData.producerCounts[chosen]);
          storeData.producerCounts[chosen] -= take;
          w.carriedProduct = chosen;
          w.carriedCount = take;
          w.targetProduct = chosen;
          this.rebuildCarriedStack(w.rig, w.carriedProduct, w.carriedCount);
          this.syncSingleStationItems(chosen);
          w.actionCooldown = 0.35;
        }
      } else if (w.carriedProduct) {
        const layout = STATION_LAYOUTS.find((l) => l.productId === w.carriedProduct)!;
        const moved = this.moveToward(w.rig, layout.shelfPos, spd, dt);
        this.animateCharacter(w.rig, moved, true, dt);
        if (pos.distanceTo(layout.shelfPos) < 1.35 && w.actionCooldown <= 0) {
          const cap = PRODUCTS[w.carriedProduct].shelfCapacity;
          const room = Math.max(0, cap - storeData.shelfCounts[w.carriedProduct]);
          const put = Math.min(room, w.carriedCount);
          if (put > 0) {
            storeData.shelfCounts[w.carriedProduct] += put;
            w.carriedCount -= put;
            this.syncSingleStationItems(w.carriedProduct);
          } else {
            w.carriedCount = 0;
          }
          if (w.carriedCount === 0) {
            w.carriedProduct = null;
          }
          this.rebuildCarriedStack(w.rig, w.carriedProduct, w.carriedCount);
          w.actionCooldown = 0.25;
        }
      }
    }
  }

  private moveToward(rig: CharacterRig, target: THREE.Vector3, speed: number, dt: number): boolean {
    const pos = rig.group.position;
    const dx = target.x - pos.x;
    const dz = target.z - pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.16) return false;
    const step = Math.min(dist, speed * dt);
    pos.x += (dx / dist) * step;
    pos.z += (dz / dist) * step;
    rig.group.rotation.y = Math.atan2(dx, dz);
    return true;
  }

  private spawnCustomer(forceVip: boolean): void {
    const maxCustomers = this.feverActive ? 9 : 6;
    if (!forceVip && this.customers.length >= maxCustomers) return;

    const storeData = this.save.stores[this.save.activeStore];
    const unlocked = storeData.unlockedStations;
    const wantProduct = unlocked[Math.floor(Math.random() * unlocked.length)];
    const isVip = forceVip || Math.random() < 0.12;
    const wantQty = isVip ? 2 + Math.floor(Math.random() * 2) : 1 + Math.floor(Math.random() * 2);

    const rig = createCharacter({
      shirtColor: isVip ? '#fbbf24' : CUSTOMER_SHIRTS[Math.floor(Math.random() * CUSTOMER_SHIRTS.length)],
      isVip,
      scale: isVip ? 1.12 : 0.96,
    });
    const spawn = STORE_ENTRANCE_POS.clone().add(
      new THREE.Vector3((Math.random() - 0.5) * 2.5, 0, Math.random() * 1.4)
    );
    rig.group.position.copy(spawn);
    this.scene.add(rig.group);

    const layout = STATION_LAYOUTS.find((l) => l.productId === wantProduct)!;
    if (isVip) audio.playVipChime();

    const spreadAngle = ((this.nextEntityId % 5) - 2) * 0.52;
    this.customers.push({
      id: this.nextEntityId++,
      rig,
      isVip,
      state: 'to_shelf',
      wantProduct,
      wantQty,
      gotQty: 0,
      browseTimer: 0,
      targetPos: layout.shelfPos
        .clone()
        .add(new THREE.Vector3(Math.sin(spreadAngle) * 1.45, 0, 1.25 + Math.abs(Math.cos(spreadAngle)) * 0.35)),
      carriedMeshes: [],
    });
  }

  private updateCustomers(dt: number): void {
    this.customerSpawnTimer -= dt;
    if (this.customerSpawnTimer <= 0) {
      this.spawnCustomer(false);
      this.customerSpawnTimer = this.feverActive ? 1.9 : 3.4;
    }

    const storeData = this.save.stores[this.save.activeStore];
    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];
      const spd = c.isVip ? 4.1 : 3.3;

      if (c.state === 'to_shelf') {
        const moved = this.moveToward(c.rig, c.targetPos, spd, dt);
        this.animateCharacter(c.rig, moved, false, dt);
        if (!moved) {
          c.state = 'browsing';
          c.browseTimer = 0.55;
        }
      } else if (c.state === 'browsing') {
        this.animateCharacter(c.rig, false, false, dt);
        if (storeData.shelfCounts[c.wantProduct] > 0) {
          c.browseTimer -= dt;
          if (c.browseTimer <= 0) {
            const take = Math.min(c.wantQty - c.gotQty, storeData.shelfCounts[c.wantProduct]);
            storeData.shelfCounts[c.wantProduct] -= take;
            c.gotQty += take;
            this.syncSingleStationItems(c.wantProduct);
            this.rebuildCarriedStack(c.rig, c.wantProduct, c.gotQty);
            if (c.gotQty >= 1) {
              c.state = 'to_queue';
              this.reassignQueuePositions();
            }
          }
        }
      } else if (c.state === 'to_queue') {
        const moved = this.moveToward(c.rig, c.targetPos, spd, dt);
        this.animateCharacter(c.rig, moved, true, dt);
        if (!moved) {
          c.state = 'queued';
        }
      } else if (c.state === 'queued') {
        this.animateCharacter(c.rig, false, true, dt);
        this.moveToward(c.rig, c.targetPos, spd, dt);
      } else if (c.state === 'leaving') {
        const moved = this.moveToward(c.rig, c.targetPos, spd * 1.15, dt);
        this.animateCharacter(c.rig, moved, true, dt);
        if (!moved) {
          this.scene.remove(c.rig.group);
          this.customers.splice(i, 1);
        }
      }
    }
  }

  private reassignQueuePositions(): void {
    const queued = this.customers.filter((c) => c.state === 'to_queue' || c.state === 'queued');
    queued.forEach((c, idx) => {
      c.targetPos.set(CHECKOUT_QUEUE_START.x, 0, CHECKOUT_QUEUE_START.z + idx * 1.05 - 0.8);
    });
  }

  private updateDelivery(dt: number): void {
    if (this.delivery) {
      this.delivery.timeLeft -= dt;
      if (this.delivery.timeLeft <= 0) {
        this.delivery = null;
        this.deliverySpawnTimer = 14;
      }
      return;
    }

    this.deliverySpawnTimer -= dt;
    if (this.deliverySpawnTimer <= 0) {
      const unlocked = this.save.stores[this.save.activeStore].unlockedStations;
      const pid = unlocked[Math.floor(Math.random() * unlocked.length)];
      const qty = 3 + Math.min(4, Math.floor(this.save.level / 2));
      const baseReward = qty * getProductSalePrice(pid, this.save, false, false) * 1.65;
      this.delivery = {
        id: `del_${Date.now()}`,
        productId: pid,
        quantity: qty,
        delivered: 0,
        rewardCash: Math.round(baseReward),
        rewardGems: 4 + Math.floor(qty / 2),
        timeLeft: 75,
        duration: 75,
      };
      this.callbacks.onToast(`Express Order: ${qty}x ${PRODUCTS[pid].name}!`, 'info');
    }
  }

  private updateWorldAnimations(dt: number): void {
    // Gentle pulse on interactive rings
    const pulse = 1 + Math.sin(this.animTime * 4) * 0.04;
    this.world.checkoutRing.scale.setScalar(pulse);
    this.world.deliveryRing.scale.setScalar(this.delivery ? 1 + Math.sin(this.animTime * 6) * 0.08 : 0.85);
    this.world.deliveryRing.visible = this.delivery !== null;

    for (const s of this.world.stations.values()) {
      if (s.cow) {
        s.cow.position.y = 0.1 + Math.abs(Math.sin(this.animTime * 2.2)) * 0.04;
        s.cow.rotation.y = 0.35 + Math.sin(this.animTime * 0.9) * 0.12;
      }
      s.unlockPad.position.y = 0.08 + Math.sin(this.animTime * 3.5) * 0.04;
    }

    if (this.world.oceanMesh) {
      this.world.oceanMesh.position.y = -0.06 + Math.sin(this.animTime * 1.6) * 0.04;
    }
  }

  private syncStationVisuals(): void {
    const storeData = this.save.stores[this.save.activeStore];
    for (const [pid, obj] of this.world.stations.entries()) {
      const unlocked = storeData.unlockedStations.includes(pid);
      obj.producerGroup.visible = unlocked;
      obj.shelfGroup.visible = unlocked;
      obj.producerRing.visible = unlocked;
      obj.shelfRing.visible = unlocked;
      obj.unlockPad.visible = !unlocked;
      if (unlocked) {
        this.syncSingleStationItems(pid);
      }
    }
  }

  private syncSingleStationItems(pid: ProductId): void {
    const obj = this.world.stations.get(pid);
    if (!obj) return;
    const storeData = this.save.stores[this.save.activeStore];

    while (obj.producerItemSlots.children.length > 0) {
      obj.producerItemSlots.remove(obj.producerItemSlots.children[0]);
    }
    const pCount = Math.min(storeData.producerCounts[pid], 6);
    for (let i = 0; i < pCount; i++) {
      const m = createProductMesh(pid, 0.85);
      m.position.set(((i % 3) - 1) * 0.62, 0.1, Math.floor(i / 3) * 0.56 - 0.28);
      obj.producerItemSlots.add(m);
    }

    while (obj.shelfItemSlots.children.length > 0) {
      obj.shelfItemSlots.remove(obj.shelfItemSlots.children[0]);
    }
    const sCount = Math.min(storeData.shelfCounts[pid], 8);
    for (let i = 0; i < sCount; i++) {
      const m = createProductMesh(pid, 0.78);
      m.position.set(((i % 4) - 1.5) * 0.48, 0.1, Math.floor(i / 4) * 0.48 - 0.24);
      obj.shelfItemSlots.add(m);
    }
  }

  private syncCashPileVisuals(): void {
    const group = this.world.cashPileGroup;
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
    const amount = this.save.stores[this.save.activeStore].cashPile;
    if (amount <= 0) return;
    const stacks = Math.min(18, Math.max(1, Math.ceil(amount / 18)));
    const billMat = new THREE.MeshStandardMaterial({
      color: '#22c55e',
      roughness: 0.35,
      emissive: '#15803d',
      emissiveIntensity: 0.22,
    });
    const bandMat = new THREE.MeshStandardMaterial({ color: '#fef08a', roughness: 0.4 });
    for (let i = 0; i < stacks; i++) {
      const bill = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.3), billMat);
      const col = i % 3;
      const row = Math.floor(i / 3) % 2;
      const layer = Math.floor(i / 6);
      bill.position.set((col - 1) * 0.62, 0.14 + layer * 0.16, (row - 0.5) * 0.42);
      bill.castShadow = true;
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.15, 0.32), bandMat);
      bill.add(band);
      group.add(bill);
    }
  }

  private updateFloatingLabels(dt: number): void {
    for (let i = this.floatingLabels.length - 1; i >= 0; i--) {
      const l = this.floatingLabels[i];
      l.life += dt;
      l.worldPos.y += dt * 1.6;
      if (l.life >= l.maxLife) {
        this.floatingLabels.splice(i, 1);
      }
    }
  }

  private updateCamera(dt: number): void {
    const desired = new THREE.Vector3(
      this.playerPos.x * 0.36 + 0.5,
      19.8,
      this.playerPos.z * 0.34 + 19.2
    );
    this.camera.position.lerp(desired, Math.min(1, dt * 4.5));
    this.camera.lookAt(this.playerPos.x * 0.32 + 0.3, 0.2, this.playerPos.z * 0.32 + 1.5);
  }

  private projectToScreen(pos: THREE.Vector3): { x: number; y: number; visible: boolean } {
    const v = pos.clone().project(this.camera);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
      visible: v.z < 1 && v.x >= -1.15 && v.x <= 1.15 && v.y >= -1.15 && v.y <= 1.15,
    };
  }

  private updateProjectedUI(): void {
    const labels = this.floatingLabels
      .map((l) => {
        const s = this.projectToScreen(l.worldPos);
        const t = 1 - l.life / l.maxLife;
        return {
          x: s.x,
          y: s.y,
          text: l.text,
          color: l.color,
          opacity: Math.min(1, t * 1.5),
          scale: l.big ? 1.12 + (1 - t) * 0.15 : 0.96 + (1 - t) * 0.1,
          big: l.big,
          visible: s.visible,
        };
      })
      .filter((x) => x.visible);

    const badges: { key: string; x: number; y: number; html: string; kind: WorldBadge['kind'] }[] = [];
    const storeData = this.save.stores[this.save.activeStore];

    // Unlock pad price badges
    for (const layout of STATION_LAYOUTS) {
      if (!storeData.unlockedStations.includes(layout.productId)) {
        const cost = Math.round(PRODUCTS[layout.productId].unlockCost * STORES[this.save.activeStore].priceMultiplier);
        const canAfford = this.save.cash >= cost;
        const s = this.projectToScreen(layout.unlockPadPos.clone().add(new THREE.Vector3(0, 0.85, 0)));
        if (s.visible) {
          badges.push({
            key: `unlock_${layout.productId}`,
            x: s.x,
            y: s.y,
            html: `<span class="badge-unlock ${canAfford ? 'affordable' : ''}">${PRODUCTS[layout.productId].emoji} ${formatMoney(cost)}</span>`,
            kind: 'unlock',
          });
        }
      }
    }

    // Customer wanted item bubble
    for (const c of this.customers) {
      if (c.state === 'to_shelf' || c.state === 'browsing') {
        const s = this.projectToScreen(c.rig.group.position.clone().add(new THREE.Vector3(0, 2.35, 0)));
        if (s.visible) {
          const def = PRODUCTS[c.wantProduct];
          badges.push({
            key: `cust_${c.id}`,
            x: s.x,
            y: s.y,
            html: `<span class="badge-want ${c.isVip ? 'vip' : ''}">${def.emoji}</span>`,
            kind: 'want',
          });
        }
      }
    }

    // Cash pile badge
    if (storeData.cashPile > 0) {
      const s = this.projectToScreen(CASH_PILE_POS.clone().add(new THREE.Vector3(0, 1.15, 0)));
      if (s.visible) {
        badges.push({
          key: 'cash_pile',
          x: s.x,
          y: s.y,
          html: `<span class="badge-cash">${formatMoney(storeData.cashPile)}</span>`,
          kind: 'cash',
        });
      }
    }

    // Delivery van badge
    if (this.delivery) {
      const s = this.projectToScreen(DELIVERY_POS.clone().add(new THREE.Vector3(0, 2.25, 0)));
      if (s.visible) {
        const def = PRODUCTS[this.delivery.productId];
        badges.push({
          key: 'delivery',
          x: s.x,
          y: s.y,
          html: `<span class="badge-delivery">🚚 ${def.emoji} ${this.delivery.delivered}/${this.delivery.quantity}</span>`,
          kind: 'delivery',
        });
      }
    }

    this.callbacks.onFloatingLabels(labels, badges);
  }

  private emitHud(): void {
    const now = Date.now();
    const cps = this.cashWindow.reduce((sum, c) => sum + c.amount, 0) / 10;
    this.callbacks.onHudUpdate({
      cash: this.save.cash,
      gems: this.save.gems,
      level: this.save.level,
      xp: this.save.xp,
      xpForNext: getXpForLevel(this.save.level),
      prestigeStars: this.save.prestigeStars,
      activeStore: this.save.activeStore,
      storeName: STORES[this.save.activeStore].name,
      feverProgress: this.feverProgress,
      feverActive: this.feverActive,
      feverTimeLeft: Math.ceil(this.feverTimeLeft),
      carriedCount: this.carriedCount,
      carriedCapacity: getPlayerCarryCapacity(this.save),
      carriedProduct: this.carriedProduct,
      doubleCashLeft: Math.max(0, Math.ceil((this.save.boosts.doubleCashUntil - now) / 1000)),
      turboSpeedLeft: Math.max(0, Math.ceil((this.save.boosts.turboSpeedUntil - now) / 1000)),
      delivery: this.delivery ? { ...this.delivery } : null,
      readyQuestCount: getReadyQuests(this.save).length,
      readyAchievementCount: getReadyAchievements(this.save).length,
      dailyReady: isDailyRewardReady(this.save),
      comboCount: this.comboCount,
      cashPerSecond: Math.round(cps),
      fps: this.currentFps,
    });
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handleCanvasTap);
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

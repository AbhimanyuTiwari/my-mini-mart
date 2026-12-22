import { ADMOB_CONFIG } from '../config/ads';
import {
  ACHIEVEMENTS,
  DECOR_THEMES,
  PRODUCTS,
  QUESTS,
  SAVE_VERSION,
  STORES,
  UPGRADES,
  WORKERS,
} from '../config/gameConfig';
import {
  AchievementDef,
  GameSaveData,
  ProductId,
  QuestDef,
  StoreId,
  StoreProgress,
  UpgradeDef,
  WorkerRole,
} from '../config/types';

export function createEmptyStoreProgress(): StoreProgress {
  return {
    unlockedStations: ['tomato'],
    unlockPaid: {
      tomato: 0,
      corn: 0,
      jam: 0,
      milk: 0,
      pizza: 0,
      coffee: 0,
    },
    shelfCounts: {
      tomato: 3,
      corn: 0,
      jam: 0,
      milk: 0,
      pizza: 0,
      coffee: 0,
    },
    producerCounts: {
      tomato: 3,
      corn: 0,
      jam: 0,
      milk: 0,
      pizza: 0,
      coffee: 0,
    },
    machineInputs: {
      tomato: {},
      corn: {},
      jam: {},
      milk: {},
      pizza: {},
      coffee: {},
    },
    workers: {
      cashier: 0,
      stocker: 0,
      harvester: 0,
      manager: 0,
    },
    cashPile: 0,
  };
}

export function getMachineInputCount(
  store: StoreProgress,
  machinePid: ProductId,
  inputPid: ProductId
): number {
  return store.machineInputs?.[machinePid]?.[inputPid] ?? 0;
}

export function getMachineInputMaxBuffer(
  machinePid: ProductId,
  inputPid: ProductId
): number {
  const recipe = PRODUCTS[machinePid]?.recipe;
  if (!recipe) return 0;
  const req = recipe.find((r) => r.productId === inputPid);
  return req ? req.qty * 2 : 0;
}

export function canDepositMachineInput(
  store: StoreProgress,
  machinePid: ProductId,
  inputPid: ProductId
): boolean {
  const maxBuf = getMachineInputMaxBuffer(machinePid, inputPid);
  if (maxBuf <= 0) return false;
  return getMachineInputCount(store, machinePid, inputPid) < maxBuf;
}

export function depositMachineInput(
  store: StoreProgress,
  machinePid: ProductId,
  inputPid: ProductId
): boolean {
  if (!canDepositMachineInput(store, machinePid, inputPid)) return false;
  if (!store.machineInputs) {
    store.machineInputs = {
      tomato: {},
      corn: {},
      jam: {},
      milk: {},
      pizza: {},
      coffee: {},
    };
  }
  if (!store.machineInputs[machinePid]) {
    store.machineInputs[machinePid] = {};
  }
  store.machineInputs[machinePid][inputPid] = getMachineInputCount(store, machinePid, inputPid) + 1;
  return true;
}

export function hasRecipeIngredients(
  store: StoreProgress,
  machinePid: ProductId
): boolean {
  const recipe = PRODUCTS[machinePid]?.recipe;
  if (!recipe || recipe.length === 0) return true;
  return recipe.every((r) => getMachineInputCount(store, machinePid, r.productId) >= r.qty);
}

export function consumeRecipeIngredients(
  store: StoreProgress,
  machinePid: ProductId
): boolean {
  const recipe = PRODUCTS[machinePid]?.recipe;
  if (!recipe || recipe.length === 0) return true;
  if (!hasRecipeIngredients(store, machinePid)) return false;
  for (const r of recipe) {
    store.machineInputs[machinePid][r.productId] =
      getMachineInputCount(store, machinePid, r.productId) - r.qty;
  }
  return true;
}

export function getRecipeHintText(pid: ProductId): string {
  const def = PRODUCTS[pid];
  if (!def?.recipe || def.recipe.length === 0) return '';
  const inputs = def.recipe.map((r) => `${r.qty}${PRODUCTS[r.productId].emoji}`).join('+');
  return `${inputs}→${def.emoji}`;
}

export function createInitialSave(now = Date.now()): GameSaveData {
  return {
    version: SAVE_VERSION,
    cash: 60,
    gems: 15,
    xp: 0,
    level: 1,
    prestigeStars: 0,
    prestigeCount: 0,
    activeStore: 'neighborhood',
    unlockedStores: ['neighborhood'],
    activeDecor: 'classic',
    unlockedDecor: ['classic'],
    upgrades: {
      speed: 0,
      capacity: 0,
      harvest: 0,
      goldenTools: 0,
      workerSpeed: 0,
    },
    stores: {
      neighborhood: createEmptyStoreProgress(),
      beachside: createEmptyStoreProgress(),
      mega: createEmptyStoreProgress(),
    },
    boosts: {
      doubleCashUntil: 0,
      turboSpeedUntil: 0,
    },
    settings: {
      musicEnabled: true,
      sfxEnabled: true,
      hapticsEnabled: true,
      showJoystickHint: true,
    },
    stats: {
      lifetimeCash: 60,
      totalHarvests: 0,
      totalStocked: 0,
      totalCheckouts: 0,
      totalVips: 0,
      totalDeliveries: 0,
      totalFeverTriggers: 0,
      totalUpgradesBought: 0,
      totalAdsWatched: 0,
      sessionCount: 1,
    },
    claimedQuests: [],
    claimedAchievements: [],
    dailyStreak: 0,
    lastDailyClaimDate: '',
    lastSavedAt: now,
    adHistory: {
      lastInterstitialAt: 0,
      interstitialTimestamps: [],
    },
  };
}

export function formatMoney(amount: number): string {
  const n = Math.max(0, Math.floor(amount));
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n.toLocaleString('en-US')}`;
}

export function formatCompact(amount: number): string {
  const n = Math.max(0, Math.floor(amount));
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return `${n}`;
}

export function getXpForLevel(level: number): number {
  return Math.round(60 + Math.pow(level, 1.55) * 38);
}

export function addXp(
  save: GameSaveData,
  amount: number
): { leveledUp: boolean; levelsGained: number; gemReward: number } {
  let levelsGained = 0;
  let gemReward = 0;
  save.xp += Math.max(0, Math.round(amount));
  while (save.xp >= getXpForLevel(save.level)) {
    save.xp -= getXpForLevel(save.level);
    save.level += 1;
    levelsGained += 1;
    gemReward += 5 + Math.floor(save.level / 2);
  }
  if (gemReward > 0) save.gems += gemReward;
  return { leveledUp: levelsGained > 0, levelsGained, gemReward };
}

export function getUpgradeCost(def: UpgradeDef, currentLevel: number): number {
  return Math.round(def.baseCost * Math.pow(def.costGrowth, currentLevel));
}

export function getWorkerCost(role: WorkerRole, currentCount: number): number {
  const def = WORKERS[role];
  return Math.round(def.baseCost * Math.pow(def.costGrowth, currentCount));
}

export function getUpgradeDef(id: UpgradeDef['id']): UpgradeDef {
  return UPGRADES.find((u) => u.id === id)!;
}

export function getPlayerMoveSpeed(save: GameSaveData, now = Date.now()): number {
  const base = 7.4;
  const upgradeBonus = save.upgrades.speed * 0.65;
  const turboMult = save.boosts.turboSpeedUntil > now ? 1.48 : 1.0;
  return (base + upgradeBonus) * turboMult;
}

export function getPlayerCarryCapacity(save: GameSaveData): number {
  return 4 + save.upgrades.capacity * 2;
}

export function getHarvestSpeedMultiplier(save: GameSaveData): number {
  return 1 + save.upgrades.harvest * 0.22;
}

export function getWorkerSpeedMultiplier(save: GameSaveData): number {
  return 1 + save.upgrades.workerSpeed * 0.22;
}

export function getPrestigeMultiplier(prestigeStars: number): number {
  return 1 + prestigeStars * 0.35;
}

export function getTotalCashMultiplier(
  save: GameSaveData,
  feverActive: boolean,
  now = Date.now()
): number {
  const storeMult = STORES[save.activeStore].priceMultiplier;
  const goldenMult = 1 + save.upgrades.goldenTools * 0.2;
  const decorMult = 1 + (DECOR_THEMES[save.activeDecor]?.cashBonus ?? 0);
  const prestigeMult = getPrestigeMultiplier(save.prestigeStars);
  const doubleMult = save.boosts.doubleCashUntil > now ? 2.0 : 1.0;
  const feverMult = feverActive ? 2.0 : 1.0;
  const managerBonus = 1 + save.stores[save.activeStore].workers.manager * 0.15;
  return storeMult * goldenMult * decorMult * prestigeMult * doubleMult * feverMult * managerBonus;
}

export function getProductSalePrice(
  productId: ProductId,
  save: GameSaveData,
  feverActive: boolean,
  isVip = false,
  now = Date.now()
): number {
  const base = PRODUCTS[productId].sellPrice;
  const mult = getTotalCashMultiplier(save, feverActive, now);
  const vipMult = isVip ? 2.5 : 1.0;
  return Math.max(1, Math.round(base * mult * vipMult));
}

export function getTotalWorkers(save: GameSaveData): number {
  return Object.values(save.stores).reduce(
    (sum, s) =>
      sum + s.workers.cashier + s.workers.stocker + s.workers.harvester + s.workers.manager,
    0
  );
}

export function calculateOfflineEarnings(
  save: GameSaveData,
  now = Date.now()
): { elapsedSeconds: number; amount: number } {
  const rawElapsed = Math.floor((now - save.lastSavedAt) / 1000);
  // Minimum 90 seconds away to show popup, capped at 8 hours
  const elapsedSeconds = Math.max(0, Math.min(rawElapsed, 8 * 3600));
  if (elapsedSeconds < 90) return { elapsedSeconds: 0, amount: 0 };

  const store = save.stores[save.activeStore];
  const workerPower =
    store.workers.cashier * 1.4 +
    store.workers.stocker * 1.1 +
    store.workers.harvester * 0.9 +
    store.workers.manager * 2.2;
  const stationPower = store.unlockedStations.length * 0.8;
  const baseRatePerSec = (1.6 + workerPower * 2.4 + stationPower) * getTotalCashMultiplier(save, false, now) * 0.32;
  const amount = Math.max(25, Math.round(baseRatePerSec * elapsedSeconds));
  return { elapsedSeconds, amount };
}

export function getPrestigeStarsAvailable(save: GameSaveData): number {
  if (save.stats.lifetimeCash < 5000) return 0;
  const totalEarnable = Math.floor(Math.sqrt(save.stats.lifetimeCash / 5000));
  return Math.max(0, totalEarnable - save.prestigeStars);
}

export function getQuestProgress(save: GameSaveData, quest: QuestDef): number {
  switch (quest.metric) {
    case 'harvests':
      return save.stats.totalHarvests;
    case 'stocked':
      return save.stats.totalStocked;
    case 'checkouts':
      return save.stats.totalCheckouts;
    case 'cashEarned':
      return Math.floor(save.stats.lifetimeCash);
    case 'deliveries':
      return save.stats.totalDeliveries;
    case 'vipsServed':
      return save.stats.totalVips;
    case 'feverTriggers':
      return save.stats.totalFeverTriggers;
    case 'upgradesBought':
      return save.stats.totalUpgradesBought;
  }
}

export function getReadyQuests(save: GameSaveData): QuestDef[] {
  return QUESTS.filter(
    (q) => !save.claimedQuests.includes(q.id) && getQuestProgress(save, q) >= q.target
  );
}

export function getAchievementProgress(save: GameSaveData, ach: AchievementDef): number {
  switch (ach.metric) {
    case 'lifetimeCash':
      return Math.floor(save.stats.lifetimeCash);
    case 'totalCheckouts':
      return save.stats.totalCheckouts;
    case 'totalHarvests':
      return save.stats.totalHarvests;
    case 'totalWorkers':
      return getTotalWorkers(save);
    case 'storesUnlocked':
      return save.unlockedStores.length;
    case 'prestigeCount':
      return save.prestigeCount;
    case 'totalVips':
      return save.stats.totalVips;
    case 'totalDeliveries':
      return save.stats.totalDeliveries;
  }
}

export function getReadyAchievements(save: GameSaveData): AchievementDef[] {
  return ACHIEVEMENTS.filter(
    (a) =>
      !save.claimedAchievements.includes(a.id) &&
      getAchievementProgress(save, a) >= a.target
  );
}

export function getTodayDateString(now = Date.now()): string {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isDailyRewardReady(save: GameSaveData, now = Date.now()): boolean {
  return save.lastDailyClaimDate !== getTodayDateString(now);
}

export function canShowInterstitial(
  save: GameSaveData,
  sessionStartedAt: number,
  feverActive: boolean,
  now = Date.now()
): boolean {
  if (feverActive) return false;
  const policy = ADMOB_CONFIG.interstitialPolicy;
  if (now - sessionStartedAt < policy.minSessionDelayMs) return false;
  if (now - save.adHistory.lastInterstitialAt < policy.cooldownMs) return false;
  const oneHourAgo = now - 3600_000;
  const recentCount = save.adHistory.interstitialTimestamps.filter((t) => t > oneHourAgo).length;
  return recentCount < policy.maxPerHour;
}

export function recordInterstitialShown(save: GameSaveData, now = Date.now()): void {
  save.adHistory.lastInterstitialAt = now;
  const oneHourAgo = now - 3600_000;
  save.adHistory.interstitialTimestamps = [
    ...save.adHistory.interstitialTimestamps.filter((t) => t > oneHourAgo),
    now,
  ];
  save.stats.totalAdsWatched += 1;
}

export function canUnlockStore(save: GameSaveData, storeId: StoreId): boolean {
  if (save.unlockedStores.includes(storeId)) return true;
  const def = STORES[storeId];
  return save.cash >= def.unlockCost && save.prestigeStars >= def.requiredStars;
}

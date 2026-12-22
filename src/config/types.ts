export type ProductId = 'tomato' | 'corn' | 'jam' | 'milk' | 'pizza' | 'coffee';

export type StoreId = 'neighborhood' | 'beachside' | 'mega';

export type DecorThemeId = 'classic' | 'botanical' | 'royal';

export type WorkerRole = 'cashier' | 'stocker' | 'harvester' | 'manager';

export type StationKind = 'producer' | 'shelf' | 'checkout' | 'unlockPad';

export type BoostType = 'doubleCash' | 'turboSpeed';

export interface RecipeInput {
  productId: ProductId;
  qty: number;
}

export interface ProductDef {
  id: ProductId;
  name: string;
  emoji: string;
  sellPrice: number;
  xpReward: number;
  produceTime: number;
  color: string;
  accent: string;
  shelfCapacity: number;
  unlockCost: number;
  tier: 1 | 2 | 3;
  recipe?: RecipeInput[];
  storeUnlockLevel?: number;
}

export interface StoreDef {
  id: StoreId;
  name: string;
  subtitle: string;
  unlockCost: number;
  requiredStars: number;
  priceMultiplier: number;
  accentColor: string;
  skyTop: string;
  skyBottom: string;
  groundColor: string;
  floorPrimary: string;
  floorSecondary: string;
  awningA: string;
  awningB: string;
  products: ProductId[];
}

export interface DecorThemeDef {
  id: DecorThemeId;
  name: string;
  cost: number;
  description: string;
  cashBonus: number;
  floorA: string;
  floorB: string;
  trim: string;
  awningA: string;
  awningB: string;
}

export interface UpgradeDef {
  id: 'speed' | 'capacity' | 'harvest' | 'goldenTools' | 'workerSpeed';
  name: string;
  description: string;
  baseCost: number;
  costGrowth: number;
  maxLevel: number;
  icon: string;
}

export interface WorkerDef {
  role: WorkerRole;
  name: string;
  description: string;
  baseCost: number;
  costGrowth: number;
  maxCount: number;
  color: string;
  hatColor: string;
}

export interface QuestDef {
  id: string;
  title: string;
  description: string;
  target: number;
  metric:
    | 'harvests'
    | 'stocked'
    | 'checkouts'
    | 'cashEarned'
    | 'deliveries'
    | 'vipsServed'
    | 'feverTriggers'
    | 'upgradesBought';
  rewardCash: number;
  rewardGems: number;
  rewardXp: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  target: number;
  metric:
    | 'lifetimeCash'
    | 'totalCheckouts'
    | 'totalHarvests'
    | 'totalWorkers'
    | 'storesUnlocked'
    | 'prestigeCount'
    | 'totalVips'
    | 'totalDeliveries';
  rewardGems: number;
  icon: string;
}

export interface DailyRewardDef {
  day: number;
  cash: number;
  gems: number;
  label: string;
}

export interface DeliveryOrder {
  id: string;
  productId: ProductId;
  quantity: number;
  delivered: number;
  rewardCash: number;
  rewardGems: number;
  timeLeft: number;
  duration: number;
}

export interface StoreProgress {
  unlockedStations: ProductId[];
  unlockPaid: Record<ProductId, number>;
  shelfCounts: Record<ProductId, number>;
  producerCounts: Record<ProductId, number>;
  machineInputs: Record<ProductId, Partial<Record<ProductId, number>>>;
  workers: Record<WorkerRole, number>;
  cashPile: number;
}

export interface ActiveBoosts {
  doubleCashUntil: number;
  turboSpeedUntil: number;
}

export interface SaveSettings {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  hapticsEnabled: boolean;
  showJoystickHint: boolean;
}

export interface LifetimeStats {
  lifetimeCash: number;
  totalHarvests: number;
  totalStocked: number;
  totalCheckouts: number;
  totalVips: number;
  totalDeliveries: number;
  totalFeverTriggers: number;
  totalUpgradesBought: number;
  totalAdsWatched: number;
  sessionCount: number;
}

export interface GameSaveData {
  version: number;
  cash: number;
  gems: number;
  xp: number;
  level: number;
  prestigeStars: number;
  prestigeCount: number;
  activeStore: StoreId;
  unlockedStores: StoreId[];
  activeDecor: DecorThemeId;
  unlockedDecor: DecorThemeId[];
  upgrades: Record<UpgradeDef['id'], number>;
  stores: Record<StoreId, StoreProgress>;
  boosts: ActiveBoosts;
  settings: SaveSettings;
  stats: LifetimeStats;
  claimedQuests: string[];
  claimedAchievements: string[];
  dailyStreak: number;
  lastDailyClaimDate: string; // YYYY-MM-DD
  lastSavedAt: number; // epoch ms
  adHistory: {
    lastInterstitialAt: number;
    interstitialTimestamps: number[];
  };
}

export interface HUDStateSnapshot {
  cash: number;
  gems: number;
  level: number;
  xp: number;
  xpForNext: number;
  prestigeStars: number;
  activeStore: StoreId;
  storeName: string;
  feverProgress: number; // 0..1
  feverActive: boolean;
  feverTimeLeft: number;
  carriedCount: number;
  carriedCapacity: number;
  carriedProduct: ProductId | null;
  doubleCashLeft: number;
  turboSpeedLeft: number;
  delivery: DeliveryOrder | null;
  readyQuestCount: number;
  readyAchievementCount: number;
  dailyReady: boolean;
  comboCount: number;
  cashPerSecond: number;
  fps: number;
}

export type RewardedPlacement =
  | 'double_cash'
  | 'instant_restock'
  | 'turbo_speed'
  | 'summon_vip'
  | 'offline_double'
  | 'daily_double';

export type InterstitialPlacement =
  | 'store_switch'
  | 'prestige'
  | 'level_milestone';

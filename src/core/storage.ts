import { PRODUCT_ORDER, SAVE_VERSION, STORAGE_KEY } from '../config/gameConfig';
import { GameSaveData, ProductId } from '../config/types';
import { createEmptyStoreProgress, createInitialSave } from './economy';

function migrateProductId(rawId: string): ProductId | null {
  if (rawId === 'bread') return 'pizza';
  if (rawId === 'steak') return 'jam';
  return PRODUCT_ORDER.includes(rawId as ProductId) ? (rawId as ProductId) : null;
}

function mergeProductRecord(
  base: Record<ProductId, number>,
  raw?: Record<string, number>
): Record<ProductId, number> {
  const out = { ...base };
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw)) {
    const mapped = migrateProductId(k);
    if (mapped && typeof v === 'number' && Number.isFinite(v)) {
      out[mapped] = v;
    }
  }
  return out;
}

function mergeStore(base: ReturnType<typeof createEmptyStoreProgress>, raw?: Partial<ReturnType<typeof createEmptyStoreProgress>>) {
  if (!raw) return base;
  const unlockedSet = new Set<ProductId>();
  if (Array.isArray(raw.unlockedStations)) {
    for (const id of raw.unlockedStations) {
      const mapped = migrateProductId(id as string);
      if (mapped) unlockedSet.add(mapped);
    }
  }
  if (unlockedSet.size === 0) unlockedSet.add('tomato');
  else unlockedSet.add('tomato');

  const machineInputs = { ...base.machineInputs };
  if (raw.machineInputs && typeof raw.machineInputs === 'object') {
    for (const pid of PRODUCT_ORDER) {
      const rawEntry = (raw.machineInputs as Record<string, Partial<Record<ProductId, number>>>)[pid];
      machineInputs[pid] = rawEntry && typeof rawEntry === 'object' ? { ...rawEntry } : {};
    }
  }

  return {
    unlockedStations: Array.from(unlockedSet),
    unlockPaid: mergeProductRecord(base.unlockPaid, raw.unlockPaid as Record<string, number> | undefined),
    shelfCounts: mergeProductRecord(base.shelfCounts, raw.shelfCounts as Record<string, number> | undefined),
    producerCounts: mergeProductRecord(base.producerCounts, raw.producerCounts as Record<string, number> | undefined),
    machineInputs,
    workers: { ...base.workers, ...(raw.workers ?? {}) },
    cashPile: typeof raw.cashPile === 'number' && Number.isFinite(raw.cashPile) ? raw.cashPile : base.cashPile,
  };
}

export function loadSave(): GameSaveData {
  const fresh = createInitialSave();
  try {
    const rawText = localStorage.getItem(STORAGE_KEY);
    if (!rawText) return fresh;
    const raw = JSON.parse(rawText) as Partial<GameSaveData>;
    const merged: GameSaveData = {
      ...fresh,
      ...raw,
      version: SAVE_VERSION,
      upgrades: { ...fresh.upgrades, ...(raw.upgrades ?? {}) },
      stores: {
        neighborhood: mergeStore(fresh.stores.neighborhood, raw.stores?.neighborhood),
        beachside: mergeStore(fresh.stores.beachside, raw.stores?.beachside),
        mega: mergeStore(fresh.stores.mega, raw.stores?.mega),
      },
      boosts: { ...fresh.boosts, ...(raw.boosts ?? {}) },
      settings: { ...fresh.settings, ...(raw.settings ?? {}) },
      stats: { ...fresh.stats, ...(raw.stats ?? {}) },
      claimedQuests: Array.isArray(raw.claimedQuests) ? raw.claimedQuests : [],
      claimedAchievements: Array.isArray(raw.claimedAchievements) ? raw.claimedAchievements : [],
      unlockedStores: Array.isArray(raw.unlockedStores) && raw.unlockedStores.length > 0 ? raw.unlockedStores : ['neighborhood'],
      unlockedDecor: Array.isArray(raw.unlockedDecor) && raw.unlockedDecor.length > 0 ? raw.unlockedDecor : ['classic'],
      adHistory: {
        lastInterstitialAt: raw.adHistory?.lastInterstitialAt ?? 0,
        interstitialTimestamps: Array.isArray(raw.adHistory?.interstitialTimestamps)
          ? raw.adHistory.interstitialTimestamps
          : [],
      },
    };
    merged.stats.sessionCount += 1;
    return merged;
  } catch {
    return fresh;
  }
}

export function persistSave(save: GameSaveData): void {
  try {
    save.lastSavedAt = Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

export function resetSave(): GameSaveData {
  const fresh = createInitialSave();
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    // Ignore
  }
  return fresh;
}

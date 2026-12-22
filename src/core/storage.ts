import { SAVE_VERSION, STORAGE_KEY } from '../config/gameConfig';
import { GameSaveData } from '../config/types';
import { createEmptyStoreProgress, createInitialSave } from './economy';

function mergeStore(base: ReturnType<typeof createEmptyStoreProgress>, raw?: Partial<ReturnType<typeof createEmptyStoreProgress>>) {
  if (!raw) return base;
  return {
    unlockedStations: Array.isArray(raw.unlockedStations) && raw.unlockedStations.length > 0 ? raw.unlockedStations : base.unlockedStations,
    unlockPaid: { ...base.unlockPaid, ...(raw.unlockPaid ?? {}) },
    shelfCounts: { ...base.shelfCounts, ...(raw.shelfCounts ?? {}) },
    producerCounts: { ...base.producerCounts, ...(raw.producerCounts ?? {}) },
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

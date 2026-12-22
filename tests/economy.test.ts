import { describe, expect, it } from 'vitest';
import {
  addXp,
  calculateOfflineEarnings,
  canDepositMachineInput,
  canShowInterstitial,
  canUnlockStore,
  consumeRecipeIngredients,
  createEmptyStoreProgress,
  createInitialSave,
  depositMachineInput,
  formatMoney,
  getMachineInputCount,
  getMachineInputMaxBuffer,
  getPlayerCarryCapacity,
  getPlayerMoveSpeed,
  getPrestigeMultiplier,
  getPrestigeStarsAvailable,
  getProductSalePrice,
  getReadyQuests,
  getRecipeHintText,
  getUpgradeCost,
  getUpgradeDef,
  getWorkerCost,
  hasRecipeIngredients,
  isDailyRewardReady,
  recordInterstitialShown,
} from '../src/core/economy';
import { ADMOB_CONFIG } from '../src/config/ads';
import { PRODUCTS } from '../src/config/gameConfig';

describe('FreshCart Mart Economy & Progression', () => {
  it('formats money cleanly across scales', () => {
    expect(formatMoney(0)).toBe('$0');
    expect(formatMoney(450)).toBe('$450');
    expect(formatMoney(12500)).toBe('$12.5K');
    expect(formatMoney(2500000)).toBe('$2.50M');
  });

  it('calculates upgrade and worker costs exponentially', () => {
    const speed = getUpgradeDef('speed');
    expect(getUpgradeCost(speed, 0)).toBe(speed.baseCost);
    expect(getUpgradeCost(speed, 3)).toBeGreaterThan(getUpgradeCost(speed, 2));

    expect(getWorkerCost('cashier', 0)).toBe(140);
    expect(getWorkerCost('cashier', 1)).toBeGreaterThan(140);
  });

  it('applies speed, carry capacity, prestige, double cash, fever, and VIP multipliers', () => {
    const now = 1_000_000;
    const save = createInitialSave(now);

    const baseSpeed = getPlayerMoveSpeed(save, now);
    save.upgrades.speed = 2;
    save.boosts.turboSpeedUntil = now + 60_000;
    expect(getPlayerMoveSpeed(save, now)).toBeGreaterThan(baseSpeed * 1.4);

    expect(getPlayerCarryCapacity(save)).toBe(4);
    save.upgrades.capacity = 3;
    expect(getPlayerCarryCapacity(save)).toBe(10);

    const normalPrice = getProductSalePrice('tomato', save, false, false, now);
    const feverPrice = getProductSalePrice('tomato', save, true, false, now);
    const vipPrice = getProductSalePrice('tomato', save, true, true, now);
    expect(feverPrice).toBe(normalPrice * 2);
    expect(vipPrice).toBeGreaterThan(feverPrice * 2);

    expect(getPrestigeMultiplier(4)).toBeCloseTo(2.4);
  });

  it('levels up and grants gem rewards on XP thresholds', () => {
    const save = createInitialSave();
    const startGems = save.gems;
    const res = addXp(save, 250);
    expect(res.leveledUp).toBe(true);
    expect(save.level).toBeGreaterThan(1);
    expect(save.gems).toBeGreaterThan(startGems);
  });

  it('calculates offline idle earnings safely with min threshold and 8h cap', () => {
    const now = 10_000_000;
    const save = createInitialSave(now - 30_000); // only 30s away
    expect(calculateOfflineEarnings(save, now).amount).toBe(0);

    save.lastSavedAt = now - 3600_000; // 1 hour away
    const oneHr = calculateOfflineEarnings(save, now);
    expect(oneHr.elapsedSeconds).toBe(3600);
    expect(oneHr.amount).toBeGreaterThan(0);

    save.lastSavedAt = now - 48 * 3600_000; // 48 hours away -> capped to 8h
    const capped = calculateOfflineEarnings(save, now);
    expect(capped.elapsedSeconds).toBe(8 * 3600);
  });

  it('tracks prestige stars availability properly', () => {
    const save = createInitialSave();
    expect(getPrestigeStarsAvailable(save)).toBe(0);
    save.stats.lifetimeCash = 20_000;
    expect(getPrestigeStarsAvailable(save)).toBe(2);
  });

  it('enforces fair interstitial cooldowns and never interrupts fever', () => {
    const start = 10_000_000;
    const save = createInitialSave(start);

    // Too early in session
    expect(canShowInterstitial(save, start, false, start + 10_000)).toBe(false);
    // Allowed after min session delay
    const afterStart = start + ADMOB_CONFIG.interstitialPolicy.minSessionDelayMs + 1000;
    expect(canShowInterstitial(save, start, false, afterStart)).toBe(true);
    // Never during Rush Hour Fever
    expect(canShowInterstitial(save, start, true, afterStart)).toBe(false);

    // Record shown -> blocked by cooldown
    recordInterstitialShown(save, afterStart);
    expect(canShowInterstitial(save, start, false, afterStart + 20_000)).toBe(false);
    expect(
      canShowInterstitial(
        save,
        start,
        false,
        afterStart + ADMOB_CONFIG.interstitialPolicy.cooldownMs + 1000
      )
    ).toBe(true);
  });

  it('detects ready quests, daily rewards, and store unlock rules', () => {
    const save = createInitialSave();
    expect(isDailyRewardReady(save)).toBe(true);
    expect(getReadyQuests(save).length).toBe(0);

    save.stats.totalHarvests = 12;
    expect(getReadyQuests(save).some((q) => q.id === 'q_harvest_10')).toBe(true);

    expect(canUnlockStore(save, 'beachside')).toBe(false);
    save.cash = 5000;
    expect(canUnlockStore(save, 'beachside')).toBe(true);
    expect(canUnlockStore(save, 'mega')).toBe(false);
  });

  it('paces raw produce slower and enforces multi-layer crafting recipes & value-add pricing', () => {
    expect(PRODUCTS.tomato.produceTime).toBeGreaterThanOrEqual(4.0);
    expect(PRODUCTS.corn.produceTime).toBeGreaterThanOrEqual(5.0);

    // Value-add pricing exceeds sum of ingredients
    expect(PRODUCTS.jam.sellPrice).toBeGreaterThan(PRODUCTS.tomato.sellPrice * 3);
    expect(PRODUCTS.milk.sellPrice).toBeGreaterThan(PRODUCTS.corn.sellPrice * 2);
    expect(PRODUCTS.pizza.sellPrice).toBeGreaterThan(PRODUCTS.tomato.sellPrice * 2 + PRODUCTS.milk.sellPrice);
    expect(PRODUCTS.coffee.sellPrice).toBeGreaterThan(PRODUCTS.milk.sellPrice * 2);

    expect(getRecipeHintText('tomato')).toBe('');
    expect(getRecipeHintText('jam')).toBe('3🍅→🍯');
    expect(getRecipeHintText('milk')).toBe('2🌽→🥛');
    expect(getRecipeHintText('pizza')).toBe('2🍅+1🥛→🍕');
    expect(getRecipeHintText('coffee')).toBe('2🥛→☕');

    const store = createEmptyStoreProgress();
    expect(store.shelfCounts.tomato).toBe(3);
    expect(store.producerCounts.tomato).toBe(3);

    // Single-ingredient crafting: 3 tomato -> 1 jam (buffer cap = 6)
    expect(getMachineInputMaxBuffer('jam', 'tomato')).toBe(6);
    expect(hasRecipeIngredients(store, 'jam')).toBe(false);
    expect(depositMachineInput(store, 'jam', 'tomato')).toBe(true);
    expect(depositMachineInput(store, 'jam', 'tomato')).toBe(true);
    expect(hasRecipeIngredients(store, 'jam')).toBe(false);
    expect(depositMachineInput(store, 'jam', 'tomato')).toBe(true);
    expect(hasRecipeIngredients(store, 'jam')).toBe(true);
    expect(consumeRecipeIngredients(store, 'jam')).toBe(true);
    expect(getMachineInputCount(store, 'jam', 'tomato')).toBe(0);

    // Buffer caps cleanly at 2x recipe qty
    for (let i = 0; i < 6; i++) {
      expect(depositMachineInput(store, 'jam', 'tomato')).toBe(true);
    }
    expect(canDepositMachineInput(store, 'jam', 'tomato')).toBe(false);
    expect(depositMachineInput(store, 'jam', 'tomato')).toBe(false);

    // Reject unrelated ingredients
    expect(depositMachineInput(store, 'jam', 'corn')).toBe(false);

    // Multi-ingredient crafting: 2 tomato + 1 milk -> 1 pizza
    expect(depositMachineInput(store, 'pizza', 'tomato')).toBe(true);
    expect(depositMachineInput(store, 'pizza', 'tomato')).toBe(true);
    expect(hasRecipeIngredients(store, 'pizza')).toBe(false);
    expect(depositMachineInput(store, 'pizza', 'milk')).toBe(true);
    expect(hasRecipeIngredients(store, 'pizza')).toBe(true);
    expect(consumeRecipeIngredients(store, 'pizza')).toBe(true);
    expect(getMachineInputCount(store, 'pizza', 'tomato')).toBe(0);
    expect(getMachineInputCount(store, 'pizza', 'milk')).toBe(0);
  });
});

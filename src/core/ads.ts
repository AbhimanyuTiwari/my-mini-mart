import { Capacitor } from '@capacitor/core';
import {
  AdMob,
  InterstitialAdPluginEvents,
  RewardAdPluginEvents,
} from '@capacitor-community/admob';
import { ADMOB_CONFIG } from '../config/ads';
import {
  GameSaveData,
  InterstitialPlacement,
  RewardedPlacement,
} from '../config/types';
import { audio } from './audio';
import { canShowInterstitial, recordInterstitialShown } from './economy';

export interface SimulatedAdRequest {
  type: 'rewarded' | 'interstitial';
  placement: string;
  label: string;
  durationSec: number;
  onComplete: (rewarded: boolean) => void;
}

type SimulatedAdHandler = (req: SimulatedAdRequest) => void;

class AdsService {
  private initialized = false;
  private isNative = Capacitor.isNativePlatform();
  private simulatedHandler: SimulatedAdHandler | null = null;
  private sessionStartedAt = Date.now();

  setSimulatedAdHandler(handler: SimulatedAdHandler): void {
    this.simulatedHandler = handler;
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
    this.sessionStartedAt = Date.now();

    if (!this.isNative) {
      return;
    }

    try {
      await AdMob.initialize({
        initializeForTesting: ADMOB_CONFIG.isTesting,
      });
      await this.preloadRewarded();
      await this.preloadInterstitial();
    } catch {
      // Safe fallback if native plugin fails in emulator without Play Services
    }
  }

  private async preloadRewarded(): Promise<void> {
    if (!this.isNative) return;
    try {
      await AdMob.prepareRewardVideoAd({
        adId: ADMOB_CONFIG.rewardedAdUnitId,
        isTesting: ADMOB_CONFIG.isTesting,
      });
    } catch {
      // Ignore preload errors
    }
  }

  private async preloadInterstitial(): Promise<void> {
    if (!this.isNative) return;
    try {
      await AdMob.prepareInterstitial({
        adId: ADMOB_CONFIG.interstitialAdUnitId,
        isTesting: ADMOB_CONFIG.isTesting,
      });
    } catch {
      // Ignore preload errors
    }
  }

  async showRewarded(
    save: GameSaveData,
    placement: RewardedPlacement,
    label: string
  ): Promise<boolean> {
    await this.initialize();

    if (this.isNative) {
      return new Promise<boolean>((resolve) => {
        let earned = false;
        let settled = false;
        const rewardSub = AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
          earned = true;
        });
        const cleanup = async () => {
          (await rewardSub).remove();
          (await dismissSub).remove();
          (await failSub).remove();
          audio.resume();
        };
        const dismissSub = AdMob.addListener(RewardAdPluginEvents.Dismissed, async () => {
          if (settled) return;
          settled = true;
          await cleanup();
          if (earned) save.stats.totalAdsWatched += 1;
          this.preloadRewarded();
          resolve(earned);
        });
        const failSub = AdMob.addListener(RewardAdPluginEvents.FailedToShow, async () => {
          if (settled) return;
          settled = true;
          await cleanup();
          this.preloadRewarded();
          resolve(false);
        });
        audio.pause();
        AdMob.showRewardVideoAd().catch(async () => {
          if (settled) return;
          settled = true;
          await cleanup();
          this.preloadRewarded();
          resolve(false);
        });
      });
    }

    // Web / testing preview modal
    if (this.simulatedHandler) {
      return new Promise<boolean>((resolve) => {
        this.simulatedHandler!({
          type: 'rewarded',
          placement,
          label,
          durationSec: 3,
          onComplete: (rewarded) => {
            if (rewarded) save.stats.totalAdsWatched += 1;
            resolve(rewarded);
          },
        });
      });
    }

    save.stats.totalAdsWatched += 1;
    return true;
  }

  async maybeShowInterstitial(
    save: GameSaveData,
    placement: InterstitialPlacement,
    feverActive: boolean
  ): Promise<boolean> {
    await this.initialize();
    if (!canShowInterstitial(save, this.sessionStartedAt, feverActive)) {
      return false;
    }

    if (this.isNative) {
      return new Promise<boolean>((resolve) => {
        let settled = false;
        const cleanup = async () => {
          (await dismissSub).remove();
          (await failSub).remove();
          audio.resume();
        };
        const dismissSub = AdMob.addListener(InterstitialAdPluginEvents.Dismissed, async () => {
          if (settled) return;
          settled = true;
          await cleanup();
          recordInterstitialShown(save);
          this.preloadInterstitial();
          resolve(true);
        });
        const failSub = AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, async () => {
          if (settled) return;
          settled = true;
          await cleanup();
          this.preloadInterstitial();
          resolve(false);
        });
        audio.pause();
        AdMob.showInterstitial().catch(async () => {
          if (settled) return;
          settled = true;
          await cleanup();
          this.preloadInterstitial();
          resolve(false);
        });
      });
    }

    if (this.simulatedHandler) {
      return new Promise<boolean>((resolve) => {
        this.simulatedHandler!({
          type: 'interstitial',
          placement,
          label: 'Quick Sponsor Break',
          durationSec: 2,
          onComplete: () => {
            recordInterstitialShown(save);
            resolve(true);
          },
        });
      });
    }

    recordInterstitialShown(save);
    return true;
  }
}

export const ads = new AdsService();

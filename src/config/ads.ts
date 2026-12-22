/**
 * Centralized Google AdMob Configuration for FreshCart Mart
 *
 * IMPORTANT: These are Google's OFFICIAL AdMob TEST IDs.
 * They are safe for testing and committing to GitHub.
 * Before uploading your signed release AAB to Google Play Store,
 * replace these with your own real AdMob App ID & Ad Unit IDs from
 * https://admob.google.com/
 *
 * NOTE: Banner ads are intentionally DISABLED for a clean, premium screen.
 * Only Rewarded and fair cooldown-gated Interstitial ads are used.
 */

export const ADMOB_CONFIG = {
  /** Use Google's test ads while developing/testing. Set to false with real IDs for production. */
  isTesting: true,

  /**
   * Android AdMob App ID (also mirrored in android/app/src/main/AndroidManifest.xml)
   * Official Google Sample App ID:
   */
  androidAppId: 'ca-app-pub-3940256099942544~3347511713',

  /** Rewarded Ad Unit ID (official Google test ID) */
  rewardedAdUnitId: 'ca-app-pub-3940256099942544/5224354917',

  /** Interstitial Ad Unit ID (official Google test ID) */
  interstitialAdUnitId: 'ca-app-pub-3940256099942544/1033173712',

  /** Fair interstitial frequency capping so gameplay stays addictive and never frustrating */
  interstitialPolicy: {
    /** Never show interstitial during the first 60 seconds of a session */
    minSessionDelayMs: 60_000,
    /** Minimum wait between consecutive interstitials */
    cooldownMs: 90_000,
    /** Hard cap per hour */
    maxPerHour: 12,
  },

  /** Rewarded ad boost durations */
  rewards: {
    doubleCashDurationMs: 120_000, // 2 minutes of 2x revenue
    turboSpeedDurationMs: 120_000, // 2 minutes of +50% speed
    vipSummonCount: 3, // Spawns 3 high-tipping VIP shoppers
  },
} as const;

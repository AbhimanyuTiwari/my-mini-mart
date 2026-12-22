# FreshCart Mart

A vibrant, sunlit **Warm Toy-Box 3D** supermarket tycoon game built with **Three.js + TypeScript + Vite** and packaged with **Capacitor Android** for Google Play Store (`com.yoursmallapp.freshcartmart`).

<p align="center">
  <img src="playstore/feature-graphic-1024x500.png" alt="FreshCart Mart Feature Graphic" width="100%" />
</p>

## Screenshots & APK Download
- **Android Debug APK:** [Download `FreshCartMart-v1.0.0-debug.apk`](releases/FreshCartMart-v1.0.0-debug.apk) (8.9 MB)

### Live 3D Gameplay
![FreshCart Mart Live 3D Gameplay](playstore/screenshot-gameplay.png)

### App Icon & Splash Screen
| App Icon (512×512) | Splash Screen (Portrait) |
| :---: | :---: |
| <img src="playstore/icon-512.png" alt="FreshCart Mart App Icon" width="220" /> | <img src="playstore/splash-portrait.png" alt="FreshCart Mart Splash Screen" width="220" /> |

## Features
- **Top-notch 3D Toy-Box Graphics:** Procedural ceramic tiles, wood planks, scalloped striped awnings, furrowed garden soil, lush trees/palms, shimmering beachside ocean, spotted dairy cow, glowing bakery oven, espresso cafe bar, butcher grill, soft PCF shadows, ACES filmic tone mapping, and bouncy squash-and-stretch character animations.
- **Deep Addictive Gameplay:**
  - 6 product lines: **Tomato, Sweet Corn, Fresh Milk, Bakery Loaf, Prime Steak, Artisan Coffee**
  - **3 unlockable stores:** Neighborhood Mart, Beachside Market, Mega Supermarket
  - **Autonomous AI Staff:** Cashiers, Stockers, Harvesters, Super Managers
  - **Rush Hour Fever Mode** (combo meter, golden floor glow, confetti, 2x revenue, upbeat tempo boost)
  - **Golden VIP Customers** (2.5x tips) & **Express Delivery Van** timed orders
  - **Upgrades & Decor Themes:** Speed, Capacity, Harvest Speed, Golden Tools, Worker Speed + Classic Sunlit, Cozy Botanical & Royal Gold themes
  - **Meta Progression:** Quests, Achievements, 7-Day Daily Rewards, Offline Idle Earnings, Level-Up Gems & Prestige Stars
- **Clean AdMob Monetization (No Banner Ads):**
  - Centralized config in [`src/config/ads.ts`](src/config/ads.ts) using **Google's official AdMob TEST IDs**
  - Rewarded ads: `2x Cash Boost`, `Turbo Speed`, `Instant Restock`, `Summon VIP Rush`, `2x Offline Earnings`, `2x Daily Reward`
  - Interstitial ads: cooldown-gated (`>= 90s`, never in first 60s, never during Rush Hour Fever)
  - Interactive simulated Ad Preview modal on web for full testing
- **Procedural Audio & Haptics:** Zero-copyright Web Audio marimba music + juicy SFX + Capacitor Haptics.

## Commands
```bash
npm install
npm run dev        # Start local dev server
npm run build      # Typecheck + production Vite build
npm test           # Run Vitest unit tests
npm run cap:sync   # Build web bundle and sync into android/
```

## Publishing to Google Play Store
1. **Replace AdMob Test IDs** before building your signed release:
   - [`src/config/ads.ts`](src/config/ads.ts) (`androidAppId`, `rewardedAdUnitId`, `interstitialAdUnitId`, and set `isTesting: false`)
   - [`android/app/src/main/AndroidManifest.xml`](android/app/src/main/AndroidManifest.xml) (`com.google.android.gms.ads.APPLICATION_ID`)
2. **Host Privacy Policy:** Upload `playstore/privacy-policy.html` (update contact email) and paste its URL in Google Play Console.
3. **Open in Android Studio & Build Signed AAB:**
   ```bash
   npm run cap:sync
   npx cap open android
   ```
   In Android Studio: **Build → Generate Signed Bundle / APK → Android App Bundle (`.aab`)**.
4. **Upload Play Store Graphics** from `playstore/`:
   - `icon-512.png` (512×512 App Icon)
   - `feature-graphic-1024x500.png` (1024×500 Feature Graphic)
   - `splash-portrait.png` (1080×1920 Splash Screen)
   - `store-listing.md` (Ready-to-paste title, short & full description)

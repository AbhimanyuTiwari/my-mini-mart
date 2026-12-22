import './style.css';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { ads } from './core/ads';
import { audio } from './core/audio';
import { calculateOfflineEarnings } from './core/economy';
import { haptics } from './core/haptics';
import { loadSave, persistSave } from './core/storage';
import { GameEngine } from './game/GameEngine';
import { UIManager } from './ui/UIManager';

async function initNativeChrome(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setOverlaysWebView({ overlay: true });
    await SplashScreen.hide();
  } catch {
    // Ignore on emulators without plugin support
  }
}

function boot(): void {
  const container = document.getElementById('canvas-container')!;
  const save = loadSave();

  audio.setMusicEnabled(save.settings.musicEnabled);
  audio.setSfxEnabled(save.settings.sfxEnabled);
  haptics.enabled = save.settings.hapticsEnabled;

  let ui!: UIManager;
  const engine = new GameEngine(container, save, {
    onHudUpdate: (snapshot) => ui?.updateHUD(snapshot),
    onToast: (msg, tone) => ui?.showToast(msg, tone),
    onFloatingLabels: (labels, badges) => ui?.renderWorldLayer(labels, badges),
    onLevelUp: (level, gems) => {
      ui?.showToast(`🎉 Level ${level}! +${gems}💎`, 'gold');
      audio.playUnlock();
    },
    onStateChange: () => ui?.refreshOpenModal(),
  });

  ui = new UIManager(engine);

  // Initialize AdMob silently in background
  ads.initialize().catch(() => {});
  initNativeChrome().catch(() => {});

  // Play button dismisses splash screen and unlocks audio
  const splash = document.getElementById('splash-overlay')!;
  const playBtn = document.getElementById('btn-play')!;
  playBtn.addEventListener('click', () => {
    audio.unlock();
    audio.playUpgrade();
    splash.classList.add('hidden');

    // Show offline idle earnings welcome back popup if player was away > 90s
    const offline = calculateOfflineEarnings(save);
    if (offline.amount > 0) {
      ui.showOfflineEarnings(offline.elapsedSeconds, offline.amount);
    }
  });

  // Expose lightweight debug handle for automated checks
  (window as unknown as Record<string, unknown>).__FRESHCART__ = {
    engine,
    ui,
  };

  // Persist cleanly on exit / tab switch
  window.addEventListener('visibilitychange', () => {
    if (document.hidden) persistSave(engine.getSave());
  });
  window.addEventListener('pagehide', () => persistSave(engine.getSave()));
}

boot();

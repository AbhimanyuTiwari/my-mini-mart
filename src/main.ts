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
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color: '#1b2e23' });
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
    onFloatingLabels: (labels, badges, edgeAlerts) => ui?.renderWorldLayer(labels, badges, edgeAlerts),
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
  let gameStarted = false;
  playBtn.addEventListener('click', () => {
    if (gameStarted) return;
    gameStarted = true;
    audio.unlock();
    audio.playUpgrade();
    splash.classList.add('hidden');

    // Show offline idle earnings welcome back popup if player was away > 90s
    const offline = calculateOfflineEarnings(save);
    if (offline.amount > 0) {
      ui.showOfflineEarnings(offline.elapsedSeconds, offline.amount);
    }
  });

  const setAppPaused = (paused: boolean): void => {
    if (paused) {
      audio.pause();
      engine.pause();
      ui?.resetJoystick();
      persistSave(engine.getSave());
    } else if (!document.hidden) {
      engine.resume();
      audio.resume();
    }
  };

  let lastBackPressAt = 0;
  const handleBackPress = (): 'handled' | 'warned' | 'exit' => {
    if (ui.handleBackAction()) {
      lastBackPressAt = 0;
      return 'handled';
    }
    const now = Date.now();
    if (now - lastBackPressAt < 2000) {
      persistSave(engine.getSave());
      audio.pause();
      return 'exit';
    }
    lastBackPressAt = now;
    ui.showToast('Press back again to exit', 'info');
    return 'warned';
  };

  // Expose lightweight debug & native lifecycle handle
  (window as unknown as Record<string, unknown>).__FRESHCART__ = {
    engine,
    ui,
    setAppPaused,
    handleBackPress,
  };

  // Pause audio/engine cleanly on lock screen, app switch, or tab background
  document.addEventListener('visibilitychange', () => setAppPaused(document.hidden));
  document.addEventListener('pause', () => setAppPaused(true));
  document.addEventListener('resume', () => setAppPaused(false));
  window.addEventListener('blur', () => setAppPaused(true));
  window.addEventListener('focus', () => {
    if (!document.hidden) setAppPaused(false);
  });
  window.addEventListener('pagehide', () => setAppPaused(true));
  window.addEventListener('pageshow', () => {
    if (!document.hidden) setAppPaused(false);
  });
}

boot();

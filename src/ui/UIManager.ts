import { ADMOB_CONFIG } from '../config/ads';
import {
  ACHIEVEMENTS,
  DAILY_REWARDS,
  DECOR_ORDER,
  DECOR_THEMES,
  PRODUCTS,
  QUESTS,
  STORE_ORDER,
  STORES,
  UPGRADES,
  WORKER_ORDER,
  WORKERS,
} from '../config/gameConfig';
import { HUDStateSnapshot, RewardedPlacement } from '../config/types';
import { ads, SimulatedAdRequest } from '../core/ads';
import { audio } from '../core/audio';
import {
  formatCompact,
  formatMoney,
  getAchievementProgress,
  getPrestigeMultiplier,
  getPrestigeStarsAvailable,
  getQuestProgress,
  getUpgradeCost,
  getWorkerCost,
  isDailyRewardReady,
} from '../core/economy';
import { haptics } from '../core/haptics';
import { persistSave, resetSave } from '../core/storage';
import { GameEngine } from '../game/GameEngine';

type ModalKind =
  | null
  | 'upgrades'
  | 'staff'
  | 'stores'
  | 'quests'
  | 'daily'
  | 'boosts'
  | 'settings'
  | 'offline'
  | 'ad_sim';

export class UIManager {
  private engine: GameEngine;
  private hudLayer: HTMLElement;
  private worldLayer: HTMLElement;
  private modalLayer: HTMLElement;
  private toastLayer: HTMLElement;

  private activeModal: ModalKind = null;
  private renderedModalKind: ModalKind = null;
  private questTab: 'quests' | 'achievements' = 'quests';
  private upgradeTab: 'gear' | 'decor' = 'gear';
  private offlineData: { elapsedSeconds: number; amount: number } | null = null;
  private activeAdReq: SimulatedAdRequest | null = null;
  private lastHud: HUDStateSnapshot | null = null;

  // Cached HUD element refs for flicker-free updates
  private elCash!: HTMLElement;
  private elGems!: HTMLElement;
  private elStars!: HTMLElement;
  private elLevel!: HTMLElement;
  private elXpFill!: HTMLElement;
  private elStoreName!: HTMLElement;
  private elFeverWrap!: HTMLElement;
  private elFeverLabel!: HTMLElement;
  private elFeverFill!: HTMLElement;
  private elCarryChip!: HTMLElement;
  private elDotQuests!: HTMLElement;
  private elDotDaily!: HTMLElement;

  // Floating joystick state
  private resetJoystickFn: () => void = () => {};
  // Flicker-free world-projected DOM element caches
  private badgeEls = new Map<string, { el: HTMLElement; html: string }>();
  private labelEls = new Map<string, HTMLElement>();
  private alertEls = new Map<string, { el: HTMLElement; html: string }>();
  private offlineClaiming = false;
  private dragHintEl: HTMLElement | null = null;
  private dragHintDismissed = false;

  constructor(engine: GameEngine) {
    this.engine = engine;
    this.hudLayer = document.getElementById('hud-layer')!;
    this.worldLayer = document.getElementById('world-layer')!;
    this.modalLayer = document.getElementById('modal-layer')!;
    this.toastLayer = document.getElementById('toast-layer')!;

    this.buildHUD();
    this.buildJoystick();

    ads.setSimulatedAdHandler((req) => {
      this.activeAdReq = req;
      this.openModal('ad_sim');
    });

    this.modalLayer.addEventListener('click', (e) => {
      if (e.target === this.modalLayer && this.activeModal !== 'ad_sim' && this.activeModal !== 'offline') {
        this.closeModal();
      }
    });
  }

  private buildHUD(): void {
    this.hudLayer.innerHTML = `
      <div class="hud-top">
        <div class="hud-row">
          <div class="hud-pills">
            <div class="pill pill-cash"><span>💵</span><span id="hud-cash">$60</span></div>
            <div class="pill pill-gems"><span>💎</span><span id="hud-gems">15</span></div>
            <div class="pill pill-stars" id="hud-stars-pill" style="display:none"><span>★</span><span id="hud-stars">0</span></div>
            <div class="pill pill-level">
              <span id="hud-level">Lv.1</span>
              <div class="xp-bar"><div class="xp-fill" id="hud-xp-fill" style="width:0%"></div></div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <div class="pill" style="font-size:12px;padding:5px 10px;" id="hud-store">Neighborhood Mart</div>
            <button class="btn-icon" id="btn-settings" aria-label="Settings">⚙️</button>
          </div>
        </div>
        <div class="hud-row" style="align-items:center;">
          <div class="fever-wrap" id="hud-fever-wrap">
            <span id="hud-fever-label">🔥 FEVER</span>
            <div class="fever-track"><div class="fever-fill" id="hud-fever-fill" style="width:0%"></div></div>
          </div>
          <div class="carry-chip" id="hud-carry">🧺 0/4</div>
        </div>
      </div>

      <div class="boost-rail">
        <button class="boost-btn" data-boost="double_cash" aria-label="2x Cash Boost">
          <span class="ad-tag">AD</span>
          <span class="emo">💰</span>
          <span>2x Cash</span>
        </button>
        <button class="boost-btn blue" data-boost="turbo_speed" aria-label="Turbo Speed Boost">
          <span class="ad-tag">AD</span>
          <span class="emo">⚡</span>
          <span>Turbo</span>
        </button>
        <button class="boost-btn green" data-boost="instant_restock" aria-label="Instant Restock">
          <span class="ad-tag">AD</span>
          <span class="emo">📦</span>
          <span>Restock</span>
        </button>
        <button class="boost-btn purple" data-boost="summon_vip" aria-label="Summon VIP Rush">
          <span class="ad-tag">AD</span>
          <span class="emo">👑</span>
          <span>VIPs</span>
        </button>
      </div>

      <div class="drag-hint" id="drag-hint">👆 Drag anywhere to move</div>

      <div class="joystick-zone" id="joystick-zone">
        <div class="joystick-knob" id="joystick-knob"></div>
      </div>

      <nav class="bottom-dock" aria-label="Main Menu">
        <button class="dock-btn primary" data-open="upgrades"><span class="ico">⬆️</span><span>Upgrade</span></button>
        <button class="dock-btn" data-open="staff"><span class="ico">🧑‍🍳</span><span>Staff</span></button>
        <button class="dock-btn" data-open="stores"><span class="ico">🏪</span><span>Stores</span></button>
        <button class="dock-btn" data-open="quests">
          <span class="ico">🎯</span><span>Quests</span>
          <span class="notif-dot" id="dot-quests" style="display:none">0</span>
        </button>
        <button class="dock-btn" data-open="daily">
          <span class="ico">🎁</span><span>Daily</span>
          <span class="notif-dot" id="dot-daily" style="display:none">!</span>
        </button>
        <button class="dock-btn" data-open="boosts"><span class="ico">✨</span><span>Boosts</span></button>
      </nav>
    `;

    this.elCash = document.getElementById('hud-cash')!;
    this.elGems = document.getElementById('hud-gems')!;
    this.elStars = document.getElementById('hud-stars')!;
    this.elLevel = document.getElementById('hud-level')!;
    this.elXpFill = document.getElementById('hud-xp-fill')!;
    this.elStoreName = document.getElementById('hud-store')!;
    this.elFeverWrap = document.getElementById('hud-fever-wrap')!;
    this.elFeverLabel = document.getElementById('hud-fever-label')!;
    this.elFeverFill = document.getElementById('hud-fever-fill')!;
    this.elCarryChip = document.getElementById('hud-carry')!;
    this.elDotQuests = document.getElementById('dot-quests')!;
    this.elDotDaily = document.getElementById('dot-daily')!;
    this.dragHintEl = document.getElementById('drag-hint');

    document.getElementById('btn-settings')!.addEventListener('click', () => {
      audio.playClick();
      this.openModal('settings');
    });

    this.hudLayer.querySelectorAll('[data-open]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playClick();
        this.openModal(btn.getAttribute('data-open') as ModalKind);
      });
    });

    this.hudLayer.querySelectorAll('[data-boost]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playClick();
        const kind = btn.getAttribute('data-boost') as RewardedPlacement;
        this.triggerRewardedBoost(kind);
      });
    });
  }

  public resetJoystick(): void {
    this.resetJoystickFn();
  }

  private buildJoystick(): void {
    const zone = document.getElementById('joystick-zone')!;
    const knob = document.getElementById('joystick-knob')!;
    const canvasContainer = document.getElementById('canvas-container')!;
    const splash = document.getElementById('splash-overlay')!;

    let activeId: number | null = null;
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let isDragging = false;
    const maxRadius = 46;

    const placeZone = (cx: number, cy: number) => {
      const margin = 56;
      const x = Math.max(margin, Math.min(window.innerWidth - margin, cx));
      const y = Math.max(margin, Math.min(window.innerHeight - margin, cy));
      zone.style.left = `${x}px`;
      zone.style.top = `${y}px`;
      return { x, y };
    };

    const dismissHint = () => {
      if (!this.dragHintDismissed) {
        this.dragHintDismissed = true;
        this.dragHintEl?.classList.add('hidden');
      }
    };

    const reset = () => {
      activeId = null;
      isDragging = false;
      zone.classList.remove('active');
      knob.style.transform = 'translate3d(0px, 0px, 0px)';
      this.engine.setJoystickVector(0, 0);
    };
    this.resetJoystickFn = reset;

    const updateStick = (clientX: number, clientY: number) => {
      let dx = clientX - startX;
      let dy = clientY - startY;
      let dist = Math.hypot(dx, dy);

      if (!isDragging && dist > 6) {
        isDragging = true;
        zone.classList.add('active');
        dismissHint();
      }
      if (!isDragging) return;

      // Smoothly pull floating anchor when dragging far for instant reversals
      if (dist > maxRadius * 1.35) {
        const pull = dist - maxRadius * 1.35;
        const nextAnchor = placeZone(
          startX + (dx / dist) * pull,
          startY + (dy / dist) * pull
        );
        startX = nextAnchor.x;
        startY = nextAnchor.y;
        dx = clientX - startX;
        dy = clientY - startY;
        dist = Math.hypot(dx, dy);
      }

      let kx = dx;
      let ky = dy;
      if (dist > maxRadius) {
        kx = (dx / dist) * maxRadius;
        ky = (dy / dist) * maxRadius;
      }
      knob.style.transform = `translate3d(${kx.toFixed(1)}px, ${ky.toFixed(1)}px, 0px)`;
      this.engine.setJoystickVector(kx / maxRadius, ky / maxRadius);
    };

    const onDown = (e: PointerEvent) => {
      if (activeId !== null) return;
      if (!splash.classList.contains('hidden')) return;
      if (this.activeModal !== null) return;
      e.stopPropagation();

      activeId = e.pointerId;
      startTime = performance.now();
      isDragging = false;

      const anchor = placeZone(e.clientX, e.clientY);
      startX = anchor.x;
      startY = anchor.y;
      knob.style.transform = 'translate3d(0px, 0px, 0px)';
    };

    const onMove = (e: PointerEvent) => {
      if (activeId !== e.pointerId) return;
      updateStick(e.clientX, e.clientY);
    };

    const onUp = (e: PointerEvent) => {
      if (activeId !== e.pointerId) return;
      const wasTap = !isDragging && performance.now() - startTime < 280;
      const tapX = e.clientX;
      const tapY = e.clientY;
      reset();
      if (wasTap) {
        dismissHint();
        this.engine.setTapTargetFromClientPos(tapX, tapY);
      }
    };

    canvasContainer.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', reset, { passive: true });
  }

  public updateHUD(hud: HUDStateSnapshot): void {
    this.lastHud = hud;
    this.elCash.textContent = formatMoney(hud.cash);
    this.elGems.textContent = formatCompact(hud.gems);
    const starsPill = document.getElementById('hud-stars-pill')!;
    starsPill.style.display = hud.prestigeStars > 0 ? 'inline-flex' : 'none';
    this.elStars.textContent = `${hud.prestigeStars}`;
    this.elLevel.textContent = `Lv.${hud.level}`;
    const xpPct = Math.min(100, Math.round((hud.xp / Math.max(1, hud.xpForNext)) * 100));
    this.elXpFill.style.width = `${xpPct}%`;
    this.elStoreName.textContent = hud.storeName;

    this.elFeverWrap.classList.toggle('active', hud.feverActive);
    this.elFeverLabel.textContent = hud.feverActive
      ? `🔥 ${hud.feverTimeLeft}s 2X`
      : hud.comboCount > 1
      ? `🔥 x${hud.comboCount}`
      : '🔥 FEVER';
    this.elFeverFill.style.width = `${Math.round(hud.feverProgress * 100)}%`;

    const prodEmoji = hud.carriedProduct ? PRODUCTS[hud.carriedProduct].emoji : '🧺';
    const isMax = hud.carriedCount >= hud.carriedCapacity && hud.carriedCapacity > 0;
    this.elCarryChip.textContent = isMax
      ? `${prodEmoji} MAX (${hud.carriedCount})`
      : `${prodEmoji} ${hud.carriedCount}/${hud.carriedCapacity}`;
    this.elCarryChip.classList.toggle('full', isMax);

    const qReady = hud.readyQuestCount + hud.readyAchievementCount;
    this.elDotQuests.style.display = qReady > 0 ? 'inline-flex' : 'none';
    this.elDotQuests.textContent = `${qReady}`;
    this.elDotDaily.style.display = hud.dailyReady ? 'inline-flex' : 'none';
  }

  public renderWorldLayer(
    labels: { id: string; x: number; y: number; text: string; color: string; opacity: number; scale: number; big?: boolean }[],
    badges: { key: string; x: number; y: number; html: string; kind: string }[],
    edgeAlerts: { key: string; x: number; y: number; angleDeg: number; emoji: string; kind: string }[] = []
  ): void {
    // Diff badges by key to preserve CSS animations and eliminate 60fps DOM thrashing
    const seenBadges = new Set<string>();
    for (const b of badges) {
      seenBadges.add(b.key);
      let entry = this.badgeEls.get(b.key);
      if (!entry) {
        const el = document.createElement('div');
        el.className = 'world-badge';
        el.innerHTML = b.html;
        this.worldLayer.appendChild(el);
        entry = { el, html: b.html };
        this.badgeEls.set(b.key, entry);
      } else if (entry.html !== b.html) {
        entry.el.innerHTML = b.html;
        entry.html = b.html;
      }
      entry.el.style.transform = `translate3d(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
    for (const [key, entry] of this.badgeEls.entries()) {
      if (!seenBadges.has(key)) {
        entry.el.remove();
        this.badgeEls.delete(key);
      }
    }

    // Diff off-screen directional edge alerts (animate inner span so wrapper translate3d stays exact!)
    const seenAlerts = new Set<string>();
    for (const a of edgeAlerts) {
      seenAlerts.add(a.key);
      const html = `<span class="edge-alert-inner ${a.kind}"><span class="edge-alert-icon">${a.emoji}</span><span class="edge-alert-bang">!</span><span class="edge-alert-arrow" style="transform:rotate(${a.angleDeg.toFixed(0)}deg)">▸</span></span>`;
      let entry = this.alertEls.get(a.key);
      if (!entry) {
        const el = document.createElement('div');
        el.className = 'edge-alert';
        el.innerHTML = html;
        this.worldLayer.appendChild(el);
        entry = { el, html };
        this.alertEls.set(a.key, entry);
      } else if (entry.html !== html) {
        entry.el.innerHTML = html;
        entry.html = html;
      }
      entry.el.style.transform = `translate3d(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
    for (const [key, entry] of this.alertEls.entries()) {
      if (!seenAlerts.has(key)) {
        entry.el.remove();
        this.alertEls.delete(key);
      }
    }

    // Diff floating labels by id
    const seenLabels = new Set<string>();
    for (const l of labels) {
      seenLabels.add(l.id);
      let el = this.labelEls.get(l.id);
      if (!el) {
        el = document.createElement('div');
        el.className = `world-float ${l.big ? 'big' : ''}`;
        el.textContent = l.text;
        el.style.color = l.color;
        this.worldLayer.appendChild(el);
        this.labelEls.set(l.id, el);
      }
      el.style.opacity = l.opacity.toFixed(2);
      el.style.transform = `translate3d(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${l.scale.toFixed(2)})`;
    }
    for (const [id, el] of this.labelEls.entries()) {
      if (!seenLabels.has(id)) {
        el.remove();
        this.labelEls.delete(id);
      }
    }
  }

  public showToast(message: string, tone: 'success' | 'gold' | 'info' | 'warn' = 'info'): void {
    const el = document.createElement('div');
    el.className = `toast ${tone}`;
    el.textContent = message;
    this.toastLayer.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 2200);
  }

  public showOfflineEarnings(elapsedSeconds: number, amount: number): void {
    this.offlineData = { elapsedSeconds, amount };
    this.openModal('offline');
  }

  public openModal(kind: ModalKind): void {
    this.resetJoystick();
    this.activeModal = kind;
    if (!kind) {
      this.renderedModalKind = null;
      this.modalLayer.classList.remove('open');
      this.modalLayer.innerHTML = '';
      return;
    }
    this.modalLayer.classList.add('open');
    this.renderModal();
  }

  public closeModal(): void {
    this.activeModal = null;
    this.renderedModalKind = null;
    this.modalLayer.classList.remove('open');
    this.modalLayer.innerHTML = '';
  }

  public handleBackAction(): boolean {
    if (!this.activeModal) return false;
    if (this.activeModal === 'ad_sim' || this.activeModal === 'offline') {
      return true;
    }
    audio.playClick();
    this.closeModal();
    return true;
  }

  public refreshOpenModal(): void {
    if (this.activeModal && this.activeModal !== 'ad_sim') {
      this.renderModal();
    }
  }

  private async triggerRewardedBoost(placement: RewardedPlacement): Promise<void> {
    const labels: Record<RewardedPlacement, string> = {
      double_cash: '2x Cash Boost (2 Minutes)',
      turbo_speed: 'Turbo Speed Boost (2 Minutes)',
      instant_restock: 'Instant Full Restock',
      summon_vip: 'Summon 3 Golden VIPs',
      offline_double: '2x Offline Earnings',
      daily_double: '2x Daily Reward',
    };
    const ok = await ads.showRewarded(this.engine.getSave(), placement, labels[placement]);
    if (!ok) {
      this.showToast('Ad not ready yet — try again shortly!', 'info');
      return;
    }
    if (placement === 'double_cash') this.engine.activateDoubleCashBoost();
    if (placement === 'turbo_speed') this.engine.activateTurboSpeedBoost();
    if (placement === 'instant_restock') this.engine.instantRestockAll();
    if (placement === 'summon_vip') this.engine.summonVipRush();
    persistSave(this.engine.getSave());
  }

  private renderModal(): void {
    const save = this.engine.getSave();
    const m = this.activeModal;
    if (!m) return;

    let title = '';
    let bodyHtml = '';
    let closable = true;

    if (m === 'upgrades') {
      title = '⬆️ Upgrades & Decor';
      bodyHtml = `
        <div class="tab-row">
          <button class="tab-btn ${this.upgradeTab === 'gear' ? 'active' : ''}" data-utab="gear">Gear Upgrades</button>
          <button class="tab-btn ${this.upgradeTab === 'decor' ? 'active' : ''}" data-utab="decor">Store Themes</button>
        </div>
      `;
      if (this.upgradeTab === 'gear') {
        const iconMap: Record<string, string> = {
          speed: '👟',
          capacity: '🧺',
          harvest: '🌾',
          gold: '🛠️',
          team: '☕',
        };
        bodyHtml += UPGRADES.map((u) => {
          const lv = save.upgrades[u.id];
          const maxed = lv >= u.maxLevel;
          const cost = getUpgradeCost(u, lv);
          const canBuy = !maxed && save.cash >= cost;
          return `
            <div class="item-card">
              <div class="item-icon">${iconMap[u.icon] ?? '⬆️'}</div>
              <div class="item-info">
                <div class="item-title">${u.name} <span style="color:#15803d">Lv.${lv}/${u.maxLevel}</span></div>
                <div class="item-desc">${u.description}</div>
              </div>
              <button class="action-btn" data-upgrade="${u.id}" ${canBuy ? '' : 'disabled'}>
                ${maxed ? 'MAX' : formatMoney(cost)}
              </button>
            </div>
          `;
        }).join('');
      } else {
        bodyHtml += DECOR_ORDER.map((id) => {
          const d = DECOR_THEMES[id];
          const owned = save.unlockedDecor.includes(id);
          const active = save.activeDecor === id;
          const canBuy = !owned && save.cash >= d.cost;
          return `
            <div class="item-card">
              <div class="item-icon" style="background:linear-gradient(135deg,${d.floorA},${d.floorB})">🎨</div>
              <div class="item-info">
                <div class="item-title">${d.name}</div>
                <div class="item-desc">${d.description}</div>
              </div>
              <button class="action-btn ${active ? 'gold' : ''}" data-decor="${id}" ${active || (!owned && !canBuy) ? 'disabled' : ''}>
                ${active ? 'Active' : owned ? 'Equip' : formatMoney(d.cost)}
              </button>
            </div>
          `;
        }).join('');
      }
    } else if (m === 'staff') {
      title = '🧑‍🍳 Hire Staff';
      const storeData = save.stores[save.activeStore];
      const emojiMap: Record<string, string> = {
        cashier: '🧾',
        stocker: '📦',
        harvester: '🧑‍🌾',
        manager: '👑',
      };
      bodyHtml = WORKER_ORDER.map((role) => {
        const w = WORKERS[role];
        const count = storeData.workers[role];
        const maxed = count >= w.maxCount;
        const cost = getWorkerCost(role, count);
        const canBuy = !maxed && save.cash >= cost;
        return `
          <div class="item-card">
            <div class="item-icon">${emojiMap[role]}</div>
            <div class="item-info">
              <div class="item-title">${w.name} <span style="color:#0284c7">${count}/${w.maxCount}</span></div>
              <div class="item-desc">${w.description}</div>
            </div>
            <button class="action-btn blue" data-hire="${role}" ${canBuy ? '' : 'disabled'}>
              ${maxed ? 'FULL' : formatMoney(cost)}
            </button>
          </div>
        `;
      }).join('');
    } else if (m === 'stores') {
      title = '🏪 Stores & Prestige';
      bodyHtml = STORE_ORDER.map((sid) => {
        const s = STORES[sid];
        const unlocked = save.unlockedStores.includes(sid);
        const active = save.activeStore === sid;
        const canUnlock = save.cash >= s.unlockCost && save.prestigeStars >= s.requiredStars;
        return `
          <div class="item-card">
            <div class="item-icon">${sid === 'beachside' ? '🏖️' : sid === 'mega' ? '🏛️' : '🏬'}</div>
            <div class="item-info">
              <div class="item-title">${s.name}</div>
              <div class="item-desc">${s.subtitle}</div>
              <div class="item-meta">${s.priceMultiplier}x prices ${s.requiredStars > 0 ? `• Needs ${s.requiredStars}★` : ''}</div>
            </div>
            <button class="action-btn ${active ? 'gold' : ''}" data-store="${sid}" ${active || (!unlocked && !canUnlock) ? 'disabled' : ''}>
              ${active ? 'Open' : unlocked ? 'Visit' : formatMoney(s.unlockCost)}
            </button>
          </div>
        `;
      }).join('');

      const gain = getPrestigeStarsAvailable(save);
      bodyHtml += `
        <div class="item-card" style="background:linear-gradient(135deg,#fffbeb,#fef3c7);border-color:#f59e0b;">
          <div class="item-icon" style="background:#fde68a">🌟</div>
          <div class="item-info">
            <div class="item-title">Prestige Stars (${save.prestigeStars}★)</div>
            <div class="item-desc">Permanent bonus: +${Math.round((getPrestigeMultiplier(save.prestigeStars) - 1) * 100)}% cash on all stores</div>
            <div class="item-meta">${gain > 0 ? `Reset for +${gain}★ now!` : 'Earn $5,000 lifetime cash for your first ★'}</div>
          </div>
          <button class="action-btn gold" id="btn-prestige" ${gain > 0 ? '' : 'disabled'}>
            ${gain > 0 ? `Claim +${gain}★` : 'Locked'}
          </button>
        </div>
      `;
    } else if (m === 'quests') {
      title = '🎯 Quests & Trophies';
      bodyHtml = `
        <div class="tab-row">
          <button class="tab-btn ${this.questTab === 'quests' ? 'active' : ''}" data-qtab="quests">Quests</button>
          <button class="tab-btn ${this.questTab === 'achievements' ? 'active' : ''}" data-qtab="achievements">Achievements</button>
        </div>
      `;
      if (this.questTab === 'quests') {
        bodyHtml += QUESTS.map((q) => {
          const claimed = save.claimedQuests.includes(q.id);
          const prog = Math.min(q.target, getQuestProgress(save, q));
          const pct = Math.round((prog / q.target) * 100);
          const ready = !claimed && prog >= q.target;
          return `
            <div class="item-card">
              <div class="item-info">
                <div class="item-title">${q.title}</div>
                <div class="item-desc">${q.description} (${prog}/${q.target})</div>
                <div class="progress-mini"><div style="width:${pct}%"></div></div>
                <div class="item-meta">+${formatMoney(q.rewardCash)} • +${q.rewardGems}💎</div>
              </div>
              <button class="action-btn ${ready ? 'gold' : ''}" data-quest="${q.id}" ${ready ? '' : 'disabled'}>
                ${claimed ? 'Done' : ready ? 'Claim!' : `${pct}%`}
              </button>
            </div>
          `;
        }).join('');
      } else {
        bodyHtml += ACHIEVEMENTS.map((a) => {
          const claimed = save.claimedAchievements.includes(a.id);
          const prog = Math.min(a.target, getAchievementProgress(save, a));
          const pct = Math.round((prog / a.target) * 100);
          const ready = !claimed && prog >= a.target;
          return `
            <div class="item-card">
              <div class="item-icon">${a.icon}</div>
              <div class="item-info">
                <div class="item-title">${a.title}</div>
                <div class="item-desc">${a.description} (${prog}/${a.target})</div>
                <div class="progress-mini"><div style="width:${pct}%"></div></div>
                <div class="item-meta">+${a.rewardGems}💎</div>
              </div>
              <button class="action-btn purple" data-ach="${a.id}" ${ready ? '' : 'disabled'}>
                ${claimed ? 'Done' : ready ? 'Claim!' : `${pct}%`}
              </button>
            </div>
          `;
        }).join('');
      }
    } else if (m === 'daily') {
      title = '🎁 7-Day Daily Rewards';
      const ready = isDailyRewardReady(save);
      const nextDay = (save.dailyStreak % 7) + 1;
      bodyHtml = `
        <div class="daily-grid">
          ${DAILY_REWARDS.map((d) => {
            const isClaimed = save.dailyStreak >= d.day && !(ready && nextDay === 1);
            const isToday = ready && d.day === nextDay;
            return `
              <div class="daily-cell ${isClaimed ? 'claimed' : ''} ${isToday ? 'today' : ''}">
                <div>Day ${d.day}</div>
                <div style="font-size:18px;margin:3px 0">${d.day === 7 ? '🏆' : '🎁'}</div>
                <div>${formatMoney(d.cash)}</div>
                <div style="color:#7e22ce">+${d.gems}💎</div>
              </div>
            `;
          }).join('')}
        </div>
        <div style="display:flex;gap:8px;margin-top:8px;">
          <button class="action-btn" style="flex:1" id="btn-daily-claim" ${ready ? '' : 'disabled'}>
            ${ready ? 'Claim Reward' : 'Come back tomorrow!'}
          </button>
          <button class="action-btn gold" style="flex:1" id="btn-daily-double" ${ready ? '' : 'disabled'}>
            🎬 Watch Ad (2x!)
          </button>
        </div>
      `;
    } else if (m === 'boosts') {
      title = '✨ Rewarded Boost Shop';
      bodyHtml = `
        <div class="item-card">
          <div class="item-icon">💰</div>
          <div class="item-info">
            <div class="item-title">2x Cash Boost</div>
            <div class="item-desc">Double all checkout revenue for 2 minutes</div>
          </div>
          <button class="action-btn gold" data-modal-boost="double_cash">🎬 Watch Ad</button>
        </div>
        <div class="item-card">
          <div class="item-icon">⚡</div>
          <div class="item-info">
            <div class="item-title">Turbo Speed</div>
            <div class="item-desc">Run +48% faster for 2 minutes</div>
          </div>
          <button class="action-btn blue" data-modal-boost="turbo_speed">🎬 Watch Ad</button>
        </div>
        <div class="item-card">
          <div class="item-icon">📦</div>
          <div class="item-info">
            <div class="item-title">Instant Restock</div>
            <div class="item-desc">Fill every unlocked shelf &amp; producer immediately</div>
          </div>
          <button class="action-btn" data-modal-boost="instant_restock">🎬 Watch Ad</button>
        </div>
        <div class="item-card">
          <div class="item-icon">👑</div>
          <div class="item-info">
            <div class="item-title">Summon VIP Rush</div>
            <div class="item-desc">Spawn 3 crowned VIP shoppers paying 2.5x!</div>
          </div>
          <button class="action-btn purple" data-modal-boost="summon_vip">🎬 Watch Ad</button>
        </div>
        <div style="font-size:11px;color:#6b5642;text-align:center;font-weight:700;padding-top:4px;">
          Zero banner ads! Only optional rewarded boosts &amp; fair cooldown interstitials.
        </div>
      `;
    } else if (m === 'settings') {
      title = '⚙️ Settings';
      bodyHtml = `
        <div class="setting-row">
          <span>🎵 Background Music</span>
          <button class="action-btn ${save.settings.musicEnabled ? '' : 'red'}" id="set-music">
            ${save.settings.musicEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
        <div class="setting-row">
          <span>🔊 Sound Effects</span>
          <button class="action-btn ${save.settings.sfxEnabled ? '' : 'red'}" id="set-sfx">
            ${save.settings.sfxEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
        <div class="setting-row">
          <span>📳 Haptics</span>
          <button class="action-btn ${save.settings.hapticsEnabled ? '' : 'red'}" id="set-haptics">
            ${save.settings.hapticsEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
        <div class="item-card" style="background:#f8fafc;">
          <div class="item-info">
            <div class="item-title">Stats &amp; Build Info</div>
            <div class="item-desc">Lifetime Cash: ${formatMoney(save.stats.lifetimeCash)} • Checkouts: ${save.stats.totalCheckouts} • Ads: ${save.stats.totalAdsWatched}</div>
            <div class="item-desc">AdMob Mode: ${ADMOB_CONFIG.isTesting ? 'Google Test IDs' : 'Production'} • FPS: ${this.lastHud?.fps ?? 60}</div>
          </div>
        </div>
        <button class="action-btn red" id="btn-reset-save">Reset Progress</button>
      `;
    } else if (m === 'offline' && this.offlineData) {
      title = '🌙 Welcome Back!';
      closable = false;
      const mins = Math.floor(this.offlineData.elapsedSeconds / 60);
      bodyHtml = `
        <div class="ad-sim-box">
          <div style="font-size:44px;margin-bottom:8px;">💰</div>
          <div style="font-family:'Fredoka',sans-serif;font-size:18px;">Your staff kept working for ${mins} min!</div>
          <div style="font-family:'Fredoka',sans-serif;font-size:34px;color:#15803d;margin:8px 0 18px;">
            +${formatMoney(this.offlineData.amount)}
          </div>
          <div style="display:flex;gap:8px;">
            <button class="action-btn" style="flex:1" id="btn-offline-claim">Claim</button>
            <button class="action-btn gold" style="flex:1" id="btn-offline-double">🎬 Claim 2x!</button>
          </div>
        </div>
      `;
    } else if (m === 'ad_sim' && this.activeAdReq) {
      const req = this.activeAdReq;
      title = req.type === 'rewarded' ? '🎬 Rewarded Ad Preview' : '📺 Interstitial Ad Preview';
      closable = false;
      bodyHtml = `
        <div class="ad-sim-box">
          <div class="ad-sim-spinner"></div>
          <div style="font-family:'Fredoka',sans-serif;font-size:18px;margin-bottom:6px;">${req.label}</div>
          <div style="font-size:12px;font-weight:700;color:#6b5642;margin-bottom:14px;">
            Simulated Google AdMob Test Ad (Native Android uses real AdMob SDK)
          </div>
          <div id="ad-countdown" style="font-family:'Fredoka',sans-serif;font-size:20px;color:#ea580c;margin-bottom:14px;">
            Reward in ${req.durationSec}s...
          </div>
          <div style="display:flex;gap:8px;justify-content:center;">
            <button class="action-btn" id="btn-ad-done" disabled>Claiming...</button>
            ${req.type === 'rewarded' ? '<button class="action-btn red" id="btn-ad-cancel">Close</button>' : ''}
          </div>
        </div>
      `;
    }

    const existingCard = this.modalLayer.querySelector('.modal-card');
    const existingBody = existingCard?.querySelector('.modal-body') as HTMLElement | null;
    if (this.renderedModalKind === m && existingCard && existingBody) {
      const prevScroll = existingBody.scrollTop;
      const titleEl = existingCard.querySelector('.modal-title');
      if (titleEl) titleEl.textContent = title;
      const headerEl = existingCard.querySelector('.modal-header');
      const closeBtnEl = existingCard.querySelector('#btn-modal-close');
      if (closable && !closeBtnEl && headerEl) {
        headerEl.insertAdjacentHTML('beforeend', '<button class="modal-close" id="btn-modal-close">✕</button>');
      } else if (!closable && closeBtnEl) {
        closeBtnEl.remove();
      }
      existingBody.innerHTML = bodyHtml;
      existingBody.scrollTop = prevScroll;
    } else {
      this.renderedModalKind = m;
      this.modalLayer.innerHTML = `
        <div class="modal-card">
          <div class="modal-header">
            <h2 class="modal-title">${title}</h2>
            ${closable ? '<button class="modal-close" id="btn-modal-close">✕</button>' : ''}
          </div>
          <div class="modal-body">${bodyHtml}</div>
        </div>
      `;
    }

    this.bindModalEvents();
  }

  private bindModalEvents(): void {
    const save = this.engine.getSave();
    const closeBtn = document.getElementById('btn-modal-close');
    if (closeBtn) {
      closeBtn.onclick = (e) => {
        e.stopPropagation();
        audio.playClick();
        this.closeModal();
      };
    }

    this.modalLayer.querySelectorAll('[data-utab]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.upgradeTab = el.getAttribute('data-utab') as 'gear' | 'decor';
        this.renderModal();
      });
    });

    this.modalLayer.querySelectorAll('[data-qtab]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.questTab = el.getAttribute('data-qtab') as 'quests' | 'achievements';
        this.renderModal();
      });
    });

    this.modalLayer.querySelectorAll('[data-upgrade]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = el.getAttribute('data-upgrade') as Parameters<GameEngine['applyUpgrade']>[0];
        this.engine.applyUpgrade(id);
      });
    });

    this.modalLayer.querySelectorAll('[data-decor]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = el.getAttribute('data-decor') as Parameters<GameEngine['selectOrBuyDecor']>[0];
        this.engine.selectOrBuyDecor(id);
      });
    });

    this.modalLayer.querySelectorAll('[data-hire]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const role = el.getAttribute('data-hire') as Parameters<GameEngine['hireWorker']>[0];
        this.engine.hireWorker(role);
      });
    });

    this.modalLayer.querySelectorAll('[data-store]').forEach((el) => {
      el.addEventListener('click', async (e) => {
        e.stopPropagation();
        const sid = el.getAttribute('data-store') as Parameters<GameEngine['switchOrUnlockStore']>[0];
        const res = this.engine.switchOrUnlockStore(sid);
        if (res.switched) {
          this.closeModal();
          await ads.maybeShowInterstitial(save, 'store_switch', this.engine.isFeverActive());
        }
      });
    });

    document.getElementById('btn-prestige')?.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (this.engine.performPrestige()) {
        this.closeModal();
        await ads.maybeShowInterstitial(save, 'prestige', false);
      }
    });

    this.modalLayer.querySelectorAll('[data-quest]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.engine.claimQuest(el.getAttribute('data-quest')!);
      });
    });

    this.modalLayer.querySelectorAll('[data-ach]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.engine.claimAchievement(el.getAttribute('data-ach')!);
      });
    });

    document.getElementById('btn-daily-claim')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.engine.claimDailyReward(false)) this.closeModal();
    });

    document.getElementById('btn-daily-double')?.addEventListener('click', async (e) => {
      e.stopPropagation();
      const btn = e.currentTarget as HTMLButtonElement;
      btn.disabled = true;
      const ok = await ads.showRewarded(save, 'daily_double', '2x Daily Login Reward');
      if (ok) {
        if (this.engine.claimDailyReward(true)) {
          this.closeModal();
        }
      } else {
        this.showToast('Ad not ready yet — try again shortly!', 'info');
        if (this.activeModal === 'daily') this.renderModal();
      }
    });

    this.modalLayer.querySelectorAll('[data-modal-boost]').forEach((el) => {
      el.addEventListener('click', () => {
        const kind = el.getAttribute('data-modal-boost') as RewardedPlacement;
        this.triggerRewardedBoost(kind);
      });
    });

    document.getElementById('set-music')?.addEventListener('click', () => {
      save.settings.musicEnabled = !save.settings.musicEnabled;
      audio.setMusicEnabled(save.settings.musicEnabled);
      persistSave(save);
      this.renderModal();
    });

    document.getElementById('set-sfx')?.addEventListener('click', () => {
      save.settings.sfxEnabled = !save.settings.sfxEnabled;
      audio.setSfxEnabled(save.settings.sfxEnabled);
      persistSave(save);
      this.renderModal();
    });

    document.getElementById('set-haptics')?.addEventListener('click', () => {
      save.settings.hapticsEnabled = !save.settings.hapticsEnabled;
      haptics.enabled = save.settings.hapticsEnabled;
      persistSave(save);
      this.renderModal();
    });

    document.getElementById('btn-reset-save')?.addEventListener('click', () => {
      const fresh = resetSave();
      this.engine.replaceSave(fresh);
      this.showToast('Progress reset!', 'warn');
      this.closeModal();
    });

    document.getElementById('btn-offline-claim')?.addEventListener('click', () => {
      if (!this.offlineData || this.offlineClaiming) return;
      this.offlineClaiming = true;
      const amt = this.offlineData.amount;
      save.cash += amt;
      save.stats.lifetimeCash += amt;
      persistSave(save);
      this.engine.emitHudNow();
      this.showToast(`Claimed ${formatMoney(amt)}!`, 'success');
      this.offlineData = null;
      this.offlineClaiming = false;
      this.closeModal();
    });

    document.getElementById('btn-offline-double')?.addEventListener('click', async (e) => {
      if (!this.offlineData || this.offlineClaiming) return;
      this.offlineClaiming = true;
      const btn = e.currentTarget as HTMLButtonElement;
      btn.disabled = true;
      const amt = this.offlineData.amount;
      const ok = await ads.showRewarded(save, 'offline_double', '2x Offline Idle Earnings');
      const finalAmt = ok ? amt * 2 : amt;
      save.cash += finalAmt;
      save.stats.lifetimeCash += finalAmt;
      persistSave(save);
      this.engine.emitHudNow();
      this.showToast(`Claimed ${formatMoney(finalAmt)}!`, ok ? 'gold' : 'success');
      this.offlineData = null;
      this.offlineClaiming = false;
      this.closeModal();
    });

    if (this.activeModal === 'ad_sim' && this.activeAdReq) {
      const req = this.activeAdReq;
      const cdEl = document.getElementById('ad-countdown')!;
      const doneBtn = document.getElementById('btn-ad-done') as HTMLButtonElement;
      const cancelBtn = document.getElementById('btn-ad-cancel');
      let remaining = req.durationSec;

      const timer = window.setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          clearInterval(timer);
          cdEl.textContent = 'Ready!';
          doneBtn.disabled = false;
          doneBtn.textContent = req.type === 'rewarded' ? 'Claim Reward!' : 'Continue';
        } else {
          cdEl.textContent = `${req.type === 'rewarded' ? 'Reward' : 'Continue'} in ${remaining}s...`;
        }
      }, 1000);

      doneBtn.addEventListener('click', () => {
        clearInterval(timer);
        this.activeAdReq = null;
        this.closeModal();
        req.onComplete(true);
      });

      cancelBtn?.addEventListener('click', () => {
        clearInterval(timer);
        this.activeAdReq = null;
        this.closeModal();
        req.onComplete(false);
      });
    }
  }
}

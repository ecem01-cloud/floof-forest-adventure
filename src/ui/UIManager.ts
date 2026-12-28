import { AnimalDeliverySystem } from '../camp/AnimalDeliverySystem';
import { CampManager } from '../camp/CampManager';
import { gameEvents } from '../core/EventBus';
import { GameManager } from '../core/GameManager';
import {
  ALL_RESOURCES,
  ANIMAL_CONFIGS,
  BACKPACK_LEVELS,
  BUILDING_CONFIGS,
  CHARACTER_CONFIGS,
  ENVIRONMENT_CONFIGS,
  GameState,
  ObstacleCategory,
  PRIMARY_RESOURCES,
  RESOURCE_META,
  sumInventory,
  type AnimalId,
  type BuildingId,
  type CharacterId,
  type EnvironmentId,
  type ResourceInventory,
  type RunSummary,
} from '../core/types';
import { AudioManager } from '../systems/AudioManager';
import { BackpackSystem } from '../systems/BackpackSystem';
import { InputManager } from '../systems/InputManager';
import { ScoreManager } from '../systems/ScoreManager';

type CampTab = 'deliveries' | 'backpack' | 'buildings' | 'characters' | 'worlds' | 'storage';

/**
 * Observer-driven UIManager rendering and updating all screens cleanly:
 * Main Menu, Gameplay HUD, Pause Menu, Results/Game Over Screen, and Forest Camp.
 * Every button invokes a real gameplay/economy action.
 */
export class UIManager {
  private static instance: UIManager | null = null;

  public static getInstance(): UIManager {
    if (!UIManager.instance) {
      UIManager.instance = new UIManager();
    }
    return UIManager.instance;
  }

  private root!: HTMLElement;
  private hitFlashEl!: HTMLElement;
  private toastContainer!: HTMLElement;
  private activeCampTab: CampTab = 'deliveries';
  private hitBannerTimer: number | null = null;
  private hitFlashTimer: number | null = null;

  private screens = new Map<GameState, HTMLElement>();

  // Cached DOM refs for smooth 60fps HUD updates
  private hudHearts: HTMLElement[] = [];
  private hudBpText!: HTMLElement;
  private hudBpLevel!: HTMLElement;
  private hudBpFill!: HTMLElement;
  private hudDist!: HTMLElement;
  private hudCombo!: HTMLElement;
  private hudSpeed!: HTMLElement;
  private hudHitBanner!: HTMLElement;
  private hudResValues = new Map<string, HTMLElement>();
  private hudBonusPill!: HTMLElement;
  private hudCampBtn!: HTMLButtonElement;

  private menuBestEl!: HTMLElement;
  private menuGoldEl!: HTMLElement;
  private menuCpEl!: HTMLElement;
  private menuHeroTag!: HTMLElement;
  private menuWorldTag!: HTMLElement;

  private campGoldEl!: HTMLElement;
  private campCpEl!: HTMLElement;
  private campBestEl!: HTMLElement;
  private campGridEl!: HTMLElement;
  private campDrawerEl!: HTMLElement;
  private campDistBannerEl!: HTMLElement;
  private campTabBtns = new Map<CampTab, HTMLButtonElement>();

  private resultsTitleEl!: HTMLElement;
  private resultsSubEl!: HTMLElement;
  private resultsGridEl!: HTMLElement;
  private resultsBankedEl!: HTMLElement;

  private muteButtons: HTMLButtonElement[] = [];

  init(root: HTMLElement): void {
    this.root = root;
    this.hitFlashEl = document.getElementById('hit-flash')!;
    this.toastContainer = document.getElementById('toast-container')!;

    this.buildMenuScreen();
    this.buildHudScreen();
    this.buildPauseScreen();
    this.buildResultsScreen();
    this.buildCampScreen();

    this.bindEvents();
    this.syncMuteButtons(AudioManager.getInstance().isMuted());
  }

  private makeMuteButton(): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.className = 'btn btn-cream btn-icon interactive';
    btn.title = 'Toggle Sound';
    btn.setAttribute('aria-label', 'Toggle Sound');
    btn.textContent = '🔊';
    btn.addEventListener('click', () => {
      AudioManager.getInstance().unlock();
      AudioManager.getInstance().toggleMute();
    });
    this.muteButtons.push(btn);
    return btn;
  }

  private syncMuteButtons(muted: boolean): void {
    for (const b of this.muteButtons) {
      b.textContent = muted ? '🔇' : '🔊';
    }
  }

  private buildMenuScreen(): void {
    const el = document.createElement('section');
    el.id = 'screen-menu';
    el.className = 'screen';

    el.innerHTML = `
      <div class="menu-topbar">
        <div class="menu-stats">
          <div class="pill">🏆 Best: <span id="menu-best">0 m</span></div>
          <div class="pill">🪙 <span id="menu-gold">0</span></div>
          <div class="pill">🌿 <span id="menu-cp">0</span> CP</div>
        </div>
        <div id="menu-top-right"></div>
      </div>

      <div class="menu-hero interactive">
        <div>
          <h1 class="game-logo">FLOOF</h1>
          <div class="game-subtitle">Forest Adventure</div>
        </div>
        <p class="menu-tagline">
          Sprint through sunlit woodland trails, pack berries &amp; rare crystals, dodge forest hazards,
          and grow a cozy camp with Bunny, Nutty, Prickle, and Honey.
        </p>
        <div class="menu-actions">
          <button id="btn-play" class="btn btn-primary btn-lg">▶ Play Run</button>
          <button id="btn-open-camp" class="btn btn-amber btn-lg">🏕 Forest Camp</button>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <div class="pill" style="font-size:0.86rem;">🐾 <span id="menu-hero-tag">Floof</span></div>
          <div class="pill" style="font-size:0.86rem;">🗺 <span id="menu-world-tag">Whispering Woods</span></div>
        </div>
      </div>

      <div class="menu-bottom">
        <div class="controls-bar">
          <span><span class="kbd">A</span><span class="kbd">←</span> Left</span>
          <span><span class="kbd">D</span><span class="kbd">→</span> Right</span>
          <span><span class="kbd">Space</span><span class="kbd">↑</span> Jump</span>
          <span><span class="kbd">S</span><span class="kbd">↓</span> Slide</span>
          <span><span class="kbd">P</span> Pause</span>
          <span>📱 Swipe supported</span>
        </div>
      </div>
    `;

    this.root.appendChild(el);
    el.querySelector('#menu-top-right')!.appendChild(this.makeMuteButton());
    this.menuBestEl = el.querySelector('#menu-best')!;
    this.menuGoldEl = el.querySelector('#menu-gold')!;
    this.menuCpEl = el.querySelector('#menu-cp')!;
    this.menuHeroTag = el.querySelector('#menu-hero-tag')!;
    this.menuWorldTag = el.querySelector('#menu-world-tag')!;

    el.querySelector('#btn-play')!.addEventListener('click', () => GameManager.getInstance().startRun());
    el.querySelector('#btn-open-camp')!.addEventListener('click', () => GameManager.getInstance().goToCamp());

    this.screens.set(GameState.MENU, el);
  }

  private buildHudScreen(): void {
    const el = document.createElement('section');
    el.id = 'screen-hud';
    el.className = 'screen';

    el.innerHTML = `
      <div class="hud-top">
        <div class="hud-left">
          <div class="pill">
            <div class="hearts-row" id="hud-hearts" aria-label="Health">
              <span class="heart">❤️</span>
              <span class="heart">❤️</span>
              <span class="heart">❤️</span>
            </div>
          </div>
          <div class="pill backpack-hud">
            <div class="backpack-hud-head">
              <span>🎒 <span id="hud-bp-level">Lv1 Pack</span></span>
              <span id="hud-bp-text">0 / 30</span>
            </div>
            <div class="progress-track">
              <div id="hud-bp-fill" class="progress-fill"></div>
            </div>
          </div>
        </div>

        <div class="hud-center">
          <div class="pill distance-pill"><span id="hud-dist">0 m</span></div>
          <div style="display:flex; gap:6px;">
            <div class="pill sub-pill" id="hud-speed">13.5 m/s</div>
            <div class="pill sub-pill" id="hud-combo" style="display:none; background:#e08e1b;">x2 Combo!</div>
          </div>
          <div id="hud-hit-banner" class="hit-banner"></div>
        </div>

        <div class="hud-right" id="hud-right-controls">
          <button id="btn-hud-camp" class="btn btn-amber btn-sm interactive" title="Bank items & return to camp">🏕 Camp</button>
          <button id="btn-hud-pause" class="btn btn-cream btn-icon interactive" title="Pause" aria-label="Pause">⏸</button>
        </div>
      </div>

      <div class="touch-controls">
        <div class="touch-cluster">
          <button id="touch-left" class="touch-btn" aria-label="Move Left">◀</button>
          <button id="touch-right" class="touch-btn" aria-label="Move Right">▶</button>
        </div>
        <div class="touch-cluster">
          <button id="touch-slide" class="touch-btn" aria-label="Slide">▼</button>
          <button id="touch-jump" class="touch-btn" aria-label="Jump">▲</button>
        </div>
      </div>

      <div class="hud-bottom">
        <div class="resource-strip" id="hud-res-strip">
          ${PRIMARY_RESOURCES.map(
            (k) => `<div class="res-chip" title="${RESOURCE_META[k].name}">${RESOURCE_META[k].icon} <span id="hud-res-${k}">0</span></div>`
          ).join('')}
          <div class="res-chip" id="hud-bonus-pill" style="display:none; border-left:2px solid rgba(92,59,35,0.18); padding-left:10px;">
            🥕🌸🍑 <span id="hud-res-bonus">0</span>
          </div>
        </div>
      </div>
    `;

    this.root.appendChild(el);
    el.querySelector('#hud-right-controls')!.prepend(this.makeMuteButton());

    this.hudHearts = Array.from(el.querySelectorAll('#hud-hearts .heart'));
    this.hudBpText = el.querySelector('#hud-bp-text')!;
    this.hudBpLevel = el.querySelector('#hud-bp-level')!;
    this.hudBpFill = el.querySelector('#hud-bp-fill')!;
    this.hudDist = el.querySelector('#hud-dist')!;
    this.hudSpeed = el.querySelector('#hud-speed')!;
    this.hudCombo = el.querySelector('#hud-combo')!;
    this.hudHitBanner = el.querySelector('#hud-hit-banner')!;
    this.hudBonusPill = el.querySelector('#hud-bonus-pill')!;

    for (const k of PRIMARY_RESOURCES) {
      this.hudResValues.set(k, el.querySelector(`#hud-res-${k}`)!);
    }
    this.hudResValues.set('bonus', el.querySelector('#hud-res-bonus')!);

    this.hudCampBtn = el.querySelector('#btn-hud-camp') as HTMLButtonElement;
    el.querySelector('#btn-hud-pause')!.addEventListener('click', () => GameManager.getInstance().togglePause());
    this.hudCampBtn.addEventListener('click', () => GameManager.getInstance().endRunEarlyAndReturnCamp());

    // Mobile/clickable touch controls
    const inp = InputManager.getInstance();
    el.querySelector('#touch-left')!.addEventListener('click', () => inp.triggerAction('left'));
    el.querySelector('#touch-right')!.addEventListener('click', () => inp.triggerAction('right'));
    el.querySelector('#touch-jump')!.addEventListener('click', () => inp.triggerAction('jump'));
    el.querySelector('#touch-slide')!.addEventListener('click', () => inp.triggerAction('slide'));

    this.screens.set(GameState.PLAYING, el);
  }

  private buildPauseScreen(): void {
    const el = document.createElement('section');
    el.id = 'screen-pause';
    el.className = 'screen modal-backdrop';

    el.innerHTML = `
      <div class="panel-card modal-card">
        <h2 class="modal-title">⏸ Paused</h2>
        <p style="margin:0; font-weight:700; color:#73533a;">
          Take a breather! Return to camp anytime to safely bank your backpack items.
        </p>
        <div class="modal-actions">
          <button id="btn-resume" class="btn btn-primary">▶ Resume</button>
          <button id="btn-pause-restart" class="btn btn-cream">↻ Restart</button>
          <button id="btn-pause-camp" class="btn btn-amber">🏕 Bank &amp; Camp</button>
          <button id="btn-pause-menu" class="btn btn-cream">⌂ Menu</button>
        </div>
      </div>
    `;

    this.root.appendChild(el);
    el.querySelector('#btn-resume')!.addEventListener('click', () => GameManager.getInstance().togglePause());
    el.querySelector('#btn-pause-restart')!.addEventListener('click', () => GameManager.getInstance().startRun());
    el.querySelector('#btn-pause-camp')!.addEventListener('click', () => GameManager.getInstance().endRunEarlyAndReturnCamp());
    el.querySelector('#btn-pause-menu')!.addEventListener('click', () => GameManager.getInstance().goToMenu());

    this.screens.set(GameState.PAUSED, el);
  }

  private buildResultsScreen(): void {
    const el = document.createElement('section');
    el.id = 'screen-results';
    el.className = 'screen modal-backdrop';

    el.innerHTML = `
      <div class="panel-card modal-card">
        <h2 class="modal-title" id="res-title">Run Complete!</h2>
        <p id="res-sub" style="margin:0; font-weight:800; color:#3d7d44;"></p>
        <div class="stats-grid" id="res-stats-grid"></div>
        <div>
          <div style="font-size:0.8rem; font-weight:800; text-transform:uppercase; color:#7c5c43; margin-bottom:6px;">
            Items Safely Banked to Camp Storage
          </div>
          <div class="banked-list" id="res-banked-list"></div>
        </div>
        <div class="modal-actions">
          <button id="btn-res-retry" class="btn btn-primary">▶ Play Again</button>
          <button id="btn-res-camp" class="btn btn-amber">🏕 Forest Camp</button>
          <button id="btn-res-menu" class="btn btn-cream">⌂ Menu</button>
        </div>
      </div>
    `;

    this.root.appendChild(el);
    this.resultsTitleEl = el.querySelector('#res-title')!;
    this.resultsSubEl = el.querySelector('#res-sub')!;
    this.resultsGridEl = el.querySelector('#res-stats-grid')!;
    this.resultsBankedEl = el.querySelector('#res-banked-list')!;

    el.querySelector('#btn-res-retry')!.addEventListener('click', () => GameManager.getInstance().startRun());
    el.querySelector('#btn-res-camp')!.addEventListener('click', () => GameManager.getInstance().goToCamp());
    el.querySelector('#btn-res-menu')!.addEventListener('click', () => GameManager.getInstance().goToMenu());

    this.screens.set(GameState.RESULTS, el);
  }

  private buildCampScreen(): void {
    const el = document.createElement('section');
    el.id = 'screen-camp';
    el.className = 'screen';

    el.innerHTML = `
      <div class="camp-header">
        <div class="camp-title-group">
          <div class="camp-badge">🏕 Forest Camp</div>
          <div class="pill">🪙 <span id="camp-gold">0</span></div>
          <div class="pill">🌿 <span id="camp-cp">0</span> CP</div>
          <div class="pill">🏆 <span id="camp-best">0 m</span></div>
        </div>
        <div id="camp-top-actions" style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <button id="btn-camp-overview" class="btn btn-cream btn-sm interactive" title="Reset camera view">🎥 Overview</button>
          <button id="btn-camp-play" class="btn btn-primary btn-sm interactive">▶ Start Run</button>
          <button id="btn-camp-menu" class="btn btn-cream btn-sm interactive">⌂ Menu</button>
        </div>
      </div>

      <div id="camp-dist-banner" class="dist-banner">
        <span>🎁 Floof is delivering resources to friends...</span>
        <button id="btn-skip-dist" class="btn btn-cream btn-sm">Skip ⏭</button>
      </div>

      <div class="panel-card camp-drawer" id="camp-drawer">
        <div class="camp-tabs">
          <div class="tab-group" id="camp-tab-buttons"></div>
          <button id="btn-camp-reset" class="btn btn-cream btn-sm" title="Reset all progress">↺ Reset Save</button>
        </div>
        <div class="camp-grid" id="camp-grid"></div>
      </div>
    `;

    this.root.appendChild(el);
    el.querySelector('#camp-top-actions')!.appendChild(this.makeMuteButton());

    this.campGoldEl = el.querySelector('#camp-gold')!;
    this.campCpEl = el.querySelector('#camp-cp')!;
    this.campBestEl = el.querySelector('#camp-best')!;
    this.campGridEl = el.querySelector('#camp-grid')!;
    this.campDrawerEl = el.querySelector('#camp-drawer')!;
    this.campDistBannerEl = el.querySelector('#camp-dist-banner')!;
    el.querySelector('#btn-skip-dist')!.addEventListener('click', () => {
      CampManager.getInstance().skipDistributionSequence();
    });

    const tabs: { id: CampTab; label: string }[] = [
      { id: 'deliveries', label: '📦 Deliveries' },
      { id: 'backpack', label: '🎒 Backpack' },
      { id: 'buildings', label: '🏠 Buildings' },
      { id: 'characters', label: '🐾 Animals' },
      { id: 'worlds', label: '🗺 Worlds' },
      { id: 'storage', label: '🧺 Storage' },
    ];
    const tabContainer = el.querySelector('#camp-tab-buttons')!;
    for (const t of tabs) {
      const btn = document.createElement('button');
      btn.className = `tab-btn ${t.id === this.activeCampTab ? 'active' : ''}`;
      btn.textContent = t.label;
      btn.addEventListener('click', () => {
        AudioManager.getInstance().playClick();
        this.activeCampTab = t.id;
        for (const [id, b] of this.campTabBtns.entries()) {
          b.classList.toggle('active', id === this.activeCampTab);
        }
        GameManager.getInstance().focusCampZone(null);
        this.renderCampTab();
      });
      this.campTabBtns.set(t.id, btn);
      tabContainer.appendChild(btn);
    }

    el.querySelector('#btn-camp-overview')!.addEventListener('click', () => {
      AudioManager.getInstance().playClick();
      GameManager.getInstance().focusCampZone(null);
    });
    el.querySelector('#btn-camp-play')!.addEventListener('click', () => GameManager.getInstance().startRun());
    el.querySelector('#btn-camp-menu')!.addEventListener('click', () => GameManager.getInstance().goToMenu());
    el.querySelector('#btn-camp-reset')!.addEventListener('click', () => {
      if (confirm('Reset all saved gold, camp upgrades, and storage back to start?')) {
        GameManager.getInstance().resetAllSaveData();
      }
    });

    this.screens.set(GameState.CAMP, el);
  }

  private bindEvents(): void {
    gameEvents.on('game:stateChanged', ({ next }) => {
      for (const [state, el] of this.screens.entries()) {
        el.classList.toggle('active', state === next);
      }
      if (next === GameState.MENU) {
        this.syncMenuStats();
      } else if (next === GameState.CAMP) {
        this.renderCampTab();
      }
    });

    gameEvents.on('health:changed', ({ current }) => {
      this.hudHearts.forEach((h, idx) => {
        h.classList.toggle('lost', idx >= current);
      });
    });

    gameEvents.on('backpack:changed', ({ items, total, capacity, ratio }) => {
      const lv = BackpackSystem.getInstance().getLevel();
      this.hudBpLevel.textContent = `Lv${lv} Pack`;
      this.hudBpText.textContent = `${total} / ${capacity}`;
      this.hudBpFill.style.width = `${Math.round(ratio * 100)}%`;
      this.hudBpFill.classList.toggle('warn', ratio >= 0.72 && ratio < 1);
      this.hudBpFill.classList.toggle('full', ratio >= 1);

      const isFull = ratio >= 1;
      this.hudCampBtn.classList.toggle('btn-camp-ready', isFull);
      this.hudCampBtn.textContent = isFull ? '🏕 Pack Full! Return' : '🏕 Camp';

      for (const k of PRIMARY_RESOURCES) {
        const el = this.hudResValues.get(k);
        if (el) el.textContent = String(items[k] ?? 0);
      }
      const bonus = (items.carrot ?? 0) + (items.flower ?? 0) + (items.fruit ?? 0);
      const bonusEl = this.hudResValues.get('bonus');
      if (bonusEl) bonusEl.textContent = String(bonus);
      this.hudBonusPill.style.display = bonus > 0 ? 'inline-flex' : 'none';
    });

    gameEvents.on('camp:distributionStarted', () => {
      this.campDrawerEl.style.display = 'none';
      this.campDistBannerEl.classList.add('active');
    });

    gameEvents.on('camp:distributionFinished', () => {
      this.campDistBannerEl.classList.remove('active');
      this.campDrawerEl.style.display = 'flex';
      this.renderCampTab();
    });

    gameEvents.on('score:updated', ({ distance, speed, combo }) => {
      this.hudDist.textContent = `${distance} m`;
      this.hudSpeed.textContent = `${speed.toFixed(1)} m/s`;
      if (combo >= 2) {
        this.hudCombo.style.display = 'inline-flex';
        this.hudCombo.textContent = `x${combo} Combo`;
      } else {
        this.hudCombo.style.display = 'none';
      }
    });

    gameEvents.on('obstacle:hit', ({ name, category, hpLost, itemsLost }) => {
      const cls = category === ObstacleCategory.HEAVY ? 'heavy' : category === ObstacleCategory.MEDIUM ? 'medium' : 'light';
      const parts: string[] = [];
      if (hpLost > 0) parts.push(`-${hpLost} HP`);
      if (itemsLost > 0) parts.push(`-${itemsLost} items`);
      this.hudHitBanner.textContent = `💥 ${name}: ${parts.join(', ') || 'Ouch!'}`;
      this.hudHitBanner.className = `hit-banner visible ${cls}`;
      if (this.hitBannerTimer) window.clearTimeout(this.hitBannerTimer);
      this.hitBannerTimer = window.setTimeout(() => {
        this.hudHitBanner.classList.remove('visible');
      }, 1500);

      if (hpLost > 0) {
        this.hitFlashEl.classList.add('active');
        if (this.hitFlashTimer) window.clearTimeout(this.hitFlashTimer);
        this.hitFlashTimer = window.setTimeout(() => {
          this.hitFlashEl.classList.remove('active');
        }, 220);
      }
    });

    gameEvents.on('run:ended', (summary) => {
      this.populateResults(summary);
    });

    gameEvents.on('camp:updated', () => {
      this.syncMenuStats();
      this.campGoldEl.textContent = String(CampManager.getInstance().getGold());
      this.campCpEl.textContent = String(CampManager.getInstance().getCampPoints());
      this.campBestEl.textContent = `${ScoreManager.getInstance().getBestDistance()} m`;
      if (GameManager.getInstance().getState() === GameState.CAMP) {
        this.renderCampTab();
      }
    });

    gameEvents.on('toast', ({ message, tone }) => {
      this.showToast(message, tone);
    });

    gameEvents.on('audio:muteChanged', ({ muted }) => {
      this.syncMuteButtons(muted);
    });
  }

  private syncMenuStats(): void {
    const camp = CampManager.getInstance();
    this.menuBestEl.textContent = `${ScoreManager.getInstance().getBestDistance()} m`;
    this.menuGoldEl.textContent = String(camp.getGold());
    this.menuCpEl.textContent = String(camp.getCampPoints());
    const charCfg = CHARACTER_CONFIGS[camp.getSelectedCharacter()];
    const envCfg = ENVIRONMENT_CONFIGS[camp.getSelectedEnvironment()];
    this.menuHeroTag.textContent = `${charCfg.name} (${charCfg.species})`;
    this.menuWorldTag.textContent = envCfg.name;
  }

  private populateResults(summary: RunSummary): void {
    this.resultsTitleEl.textContent = summary.endedByDeath ? '💔 Run Ended!' : '🏕 Back at Camp!';
    this.resultsSubEl.textContent = summary.isNewBest
      ? `🎉 New personal best: ${summary.distance} m!`
      : `Earned +${summary.goldFromRun} Gold for your forest camp.`;

    this.resultsGridEl.innerHTML = `
      <div class="stat-tile"><div class="stat-val">${summary.distance} m</div><div class="stat-lbl">Distance</div></div>
      <div class="stat-tile"><div class="stat-val">${summary.bestDistance} m</div><div class="stat-lbl">Best</div></div>
      <div class="stat-tile"><div class="stat-val">+${summary.goldFromRun}g</div><div class="stat-lbl">Gold Earned</div></div>
      <div class="stat-tile"><div class="stat-val">${summary.itemsBanked}</div><div class="stat-lbl">Banked</div></div>
      <div class="stat-tile"><div class="stat-val">${summary.itemsLost}</div><div class="stat-lbl">Items Lost</div></div>
      <div class="stat-tile"><div class="stat-val">${summary.obstaclesDodged}</div><div class="stat-lbl">Dodged</div></div>
    `;

    const bankedChips = ALL_RESOURCES
      .filter((k) => summary.bankedBreakdown[k] > 0)
      .map((k) => `<span class="banked-chip">${RESOURCE_META[k].icon} ${summary.bankedBreakdown[k]} ${RESOURCE_META[k].shortName}</span>`)
      .join('');
    this.resultsBankedEl.innerHTML = bankedChips || '<span class="banked-chip">No items left in pack this run.</span>';
  }

  private renderCampTab(): void {
    const camp = CampManager.getInstance();
    const backpack = BackpackSystem.getInstance();
    const storage: ResourceInventory = backpack.getStorageItems();
    const gold = camp.getGold();
    const cp = camp.getCampPoints();

    this.campGoldEl.textContent = String(gold);
    this.campCpEl.textContent = String(cp);
    this.campBestEl.textContent = `${ScoreManager.getInstance().getBestDistance()} m`;

    const prevScroll = this.campGridEl.scrollTop;
    this.campGridEl.innerHTML = '';

    if (this.activeCampTab === 'deliveries') {
      const deliveries = AnimalDeliverySystem.getInstance();
      (['bunny', 'nutty', 'prickle', 'honey_bear'] as AnimalId[]).forEach((aid) => {
        const cfg = ANIMAL_CONFIGS[aid];
        const order = deliveries.getOrder(aid);
        const bLv = camp.getBuildingLevel(cfg.buildingId);
        const mult = AnimalDeliverySystem.computeBuildingMultiplier(bLv);
        const canDeliver = deliveries.canFulfill(aid, backpack);
        const estGold = Math.round(order.goldReward * mult);
        const estCp = Math.round(order.campPointReward * mult);

        const reqHtml = ALL_RESOURCES
          .filter((k) => (order.requirements[k] ?? 0) > 0)
          .map((k) => {
            const need = order.requirements[k] ?? 0;
            const have = storage[k] ?? 0;
            return `<span class="req-pill ${have >= need ? 'met' : ''}">${RESOURCE_META[k].icon} ${have}/${need}</span>`;
          })
          .join('');

        const card = document.createElement('div');
        card.className = `camp-card ${canDeliver ? 'ready' : ''}`;
        card.innerHTML = `
          <div>
            <div class="camp-card-head">
              <div>
                <h3 class="camp-card-title">${cfg.name}</h3>
                <div class="camp-card-sub">Near ${cfg.locationLabel} • Lv${bLv} (${Math.round((mult - 1) * 100)}% bonus)</div>
              </div>
              <button class="btn btn-cream btn-sm" data-focus="1" title="View in camp">👁</button>
            </div>
            <div class="req-row" style="margin-top:8px;">${reqHtml}</div>
          </div>
          <div class="camp-card-footer">
            <span class="reward-text">+${estGold}g • +${estCp} CP</span>
            <button class="btn ${canDeliver ? 'btn-primary' : 'btn-cream'} btn-sm" data-deliver="1" ${canDeliver ? '' : 'disabled'}>
              ${canDeliver ? 'Deliver!' : 'Gather'}
            </button>
          </div>
        `;
        card.querySelector('[data-focus]')!.addEventListener('click', () => {
          GameManager.getInstance().focusCampZone(cfg.campPosition);
        });
        card.querySelector('[data-deliver]')!.addEventListener('click', () => {
          const res = camp.deliverToAnimal(aid);
          if (!res.success && res.reason) this.showToast(res.reason, 'warn');
        });
        this.campGridEl.appendChild(card);
      });
      return;
    }

    if (this.activeCampTab === 'backpack') {
      const currentLv = backpack.getLevel();
      BACKPACK_LEVELS.forEach((cfg) => {
        const owned = currentLv >= cfg.level;
        const isNext = cfg.level === currentLv + 1;
        const affordable = gold >= cfg.goldCost && cp >= cfg.campPointCost;
        const card = document.createElement('div');
        card.className = `camp-card ${owned ? 'ready' : ''}`;
        card.innerHTML = `
          <div>
            <h3 class="camp-card-title">Lv${cfg.level}: ${cfg.label}</h3>
            <div class="camp-card-sub">Capacity: <strong>${cfg.capacity} items</strong></div>
          </div>
          <div class="camp-card-footer">
            <span class="reward-text">${owned ? 'Owned' : `${cfg.goldCost}g • ${cfg.campPointCost} CP`}</span>
            <button class="btn ${isNext && affordable ? 'btn-primary' : 'btn-cream'} btn-sm" ${isNext && affordable ? '' : 'disabled'}>
              ${owned ? '✓ Active' : isNext ? 'Upgrade' : 'Locked'}
            </button>
          </div>
        `;
        if (isNext && affordable) {
          card.querySelector('button')!.addEventListener('click', () => {
            const res = camp.upgradeBackpack();
            if (!res.success && res.reason) this.showToast(res.reason, 'warn');
          });
        }
        this.campGridEl.appendChild(card);
      });
      return;
    }

    if (this.activeCampTab === 'buildings') {
      (['bakery', 'squirrel_house', 'garden', 'picnic_area'] as BuildingId[]).forEach((bid) => {
        const cfg = BUILDING_CONFIGS[bid];
        const lv = camp.getBuildingLevel(bid);
        const maxed = lv >= cfg.maxLevel;
        const goldCost = maxed ? 0 : cfg.goldCosts[lv];
        const cpCost = maxed ? 0 : cfg.campPointCosts[lv];
        const affordable = !maxed && gold >= goldCost && cp >= cpCost;
        const pips = Array.from({ length: cfg.maxLevel }, (_, i) => `<span class="level-pip ${i < lv ? 'filled' : ''}"></span>`).join('');

        const card = document.createElement('div');
        card.className = `camp-card ${maxed ? 'ready' : ''}`;
        card.innerHTML = `
          <div>
            <div class="camp-card-head">
              <div>
                <h3 class="camp-card-title">${cfg.name}</h3>
                <div class="camp-card-sub">${cfg.perks[Math.min(lv, cfg.perks.length - 1)]}</div>
              </div>
              <button class="btn btn-cream btn-sm" data-focus="1" title="Inspect building">👁</button>
            </div>
            <div class="level-pips" style="margin-top:8px;">${pips}</div>
          </div>
          <div class="camp-card-footer">
            <span class="reward-text">${maxed ? 'Max Level' : `${goldCost}g • ${cpCost} CP`}</span>
            <button class="btn ${affordable ? 'btn-primary' : 'btn-cream'} btn-sm" data-upg="1" ${affordable ? '' : 'disabled'}>
              ${maxed ? '✓ Max' : lv === 0 ? 'Unlock' : `Upgrade Lv${lv + 1}`}
            </button>
          </div>
        `;
        card.querySelector('[data-focus]')!.addEventListener('click', () => {
          GameManager.getInstance().focusCampZone(cfg.campPosition);
        });
        card.querySelector('[data-upg]')!.addEventListener('click', () => {
          const res = camp.upgradeBuilding(bid);
          if (!res.success && res.reason) this.showToast(res.reason, 'warn');
        });
        this.campGridEl.appendChild(card);
      });
      return;
    }

    if (this.activeCampTab === 'characters') {
      const unlocked = camp.getUnlockedCharacters();
      const selected = camp.getSelectedCharacter();
      (['floof', 'bunny', 'nutty', 'prickle', 'honey_bear'] as CharacterId[]).forEach((cid) => {
        const cfg = CHARACTER_CONFIGS[cid];
        const isUnlocked = unlocked.includes(cid);
        const isSelected = selected === cid;
        const affordable = gold >= cfg.goldCost && cp >= cfg.campPointCost;

        const card = document.createElement('div');
        card.className = `camp-card ${isSelected ? 'ready' : ''}`;
        card.innerHTML = `
          <div>
            <h3 class="camp-card-title">${cfg.name} (${cfg.species})</h3>
            <div class="camp-card-sub">${cfg.trait}</div>
          </div>
          <div class="camp-card-footer">
            <span class="reward-text">${isUnlocked ? 'Unlocked' : `${cfg.goldCost}g • ${cfg.campPointCost} CP`}</span>
            <button class="btn ${isSelected ? 'btn-cream' : isUnlocked || affordable ? 'btn-primary' : 'btn-cream'} btn-sm" ${isSelected || (!isUnlocked && !affordable) ? 'disabled' : ''}>
              ${isSelected ? '✓ Playing' : isUnlocked ? 'Select' : 'Unlock'}
            </button>
          </div>
        `;
        if (!isSelected && (isUnlocked || affordable)) {
          card.querySelector('button')!.addEventListener('click', () => {
            const res = camp.unlockOrSelectCharacter(cid);
            if (!res.success && res.reason) this.showToast(res.reason, 'warn');
          });
        }
        this.campGridEl.appendChild(card);
      });
      return;
    }

    if (this.activeCampTab === 'worlds') {
      const unlocked = camp.getUnlockedEnvironments();
      const selected = camp.getSelectedEnvironment();
      (['whispering_woods', 'autumn_grove', 'crystal_glade'] as EnvironmentId[]).forEach((eid) => {
        const cfg = ENVIRONMENT_CONFIGS[eid];
        const isUnlocked = unlocked.includes(eid);
        const isSelected = selected === eid;
        const affordable = gold >= cfg.goldCost && cp >= cfg.campPointCost;

        const card = document.createElement('div');
        card.className = `camp-card ${isSelected ? 'ready' : ''}`;
        card.innerHTML = `
          <div>
            <h3 class="camp-card-title">${cfg.name}</h3>
            <div class="camp-card-sub">${cfg.subtitle}</div>
          </div>
          <div class="camp-card-footer">
            <span class="reward-text">${isUnlocked ? 'Unlocked' : `${cfg.goldCost}g • ${cfg.campPointCost} CP`}</span>
            <button class="btn ${isSelected ? 'btn-cream' : isUnlocked || affordable ? 'btn-primary' : 'btn-cream'} btn-sm" ${isSelected || (!isUnlocked && !affordable) ? 'disabled' : ''}>
              ${isSelected ? '✓ Selected' : isUnlocked ? 'Select' : 'Unlock'}
            </button>
          </div>
        `;
        if (!isSelected && (isUnlocked || affordable)) {
          card.querySelector('button')!.addEventListener('click', () => {
            const res = camp.unlockOrSelectEnvironment(eid);
            if (!res.success && res.reason) this.showToast(res.reason, 'warn');
          });
        }
        this.campGridEl.appendChild(card);
      });
      return;
    }

    // Storage tab
    const totalStored = sumInventory(storage);
    ALL_RESOURCES.forEach((k) => {
      const meta = RESOURCE_META[k];
      const count = storage[k] ?? 0;
      const card = document.createElement('div');
      card.className = 'camp-card';
      card.innerHTML = `
        <div class="camp-card-head">
          <div>
            <h3 class="camp-card-title">${meta.icon} ${meta.name}</h3>
            <div class="camp-card-sub">${meta.isPrimary ? 'Core Resource' : 'Camp Delivery Bonus'} • Total stored: ${totalStored}</div>
          </div>
          <span style="font-family:var(--font-display); font-size:1.5rem;">${count}</span>
        </div>
      `;
      this.campGridEl.appendChild(card);
    });
    this.campGridEl.scrollTop = prevScroll;
  }

  private showToast(message: string, tone: 'info' | 'success' | 'warn' | 'danger'): void {
    const el = document.createElement('div');
    el.className = `toast ${tone}`;
    el.textContent = message;
    this.toastContainer.appendChild(el);
    window.setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      window.setTimeout(() => el.remove(), 260);
    }, 2300);
  }
}

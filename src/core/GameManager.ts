import * as THREE from 'three';
import { AnimalDeliverySystem } from '../camp/AnimalDeliverySystem';
import { CampManager } from '../camp/CampManager';
import { AudioManager } from '../systems/AudioManager';
import { BackpackSystem } from '../systems/BackpackSystem';
import { CollectibleManager } from '../systems/CollectibleManager';
import { HealthSystem } from '../systems/HealthSystem';
import { InputManager } from '../systems/InputManager';
import { ObstacleManager } from '../systems/ObstacleManager';
import { PlayerController } from '../systems/PlayerController';
import { SaveSystem } from '../systems/SaveSystem';
import { ScoreManager } from '../systems/ScoreManager';
import { LevelGenerator } from '../world/LevelGenerator';
import { gameEvents } from './EventBus';
import { SceneManager } from './SceneManager';
import {
  GameState,
  OBSTACLE_META,
  ObstacleCategory,
  RESOURCE_META,
  type EnvironmentId,
  type PerformanceSnapshot,
  type RunSummary,
  type SaveData,
} from './types';

/**
 * Central Singleton GameManager coordinating the GameState FSM,
 * requestAnimationFrame loop, gameplay simulation, persistence,
 * and live performance instrumentation.
 */
export class GameManager {
  private static instance: GameManager | null = null;

  public static getInstance(): GameManager {
    if (!GameManager.instance) {
      GameManager.instance = new GameManager();
    }
    return GameManager.instance;
  }

  private state: GameState = GameState.MENU;
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private campOrbitAngle = 0;
  private campFocusTarget: THREE.Vector3 | null = null;
  private campFocusCam: THREE.Vector3 | null = null;

  // Real runtime frame metrics
  private frameTimes: number[] = [];
  private fpsEstimate = 60;
  private avgFrameMs = 16.6;

  private readonly sceneManager = SceneManager.getInstance;
  private readonly player = PlayerController.getInstance();
  private readonly input = InputManager.getInstance();
  private readonly obstacles = ObstacleManager.getInstance();
  private readonly collectibles = CollectibleManager.getInstance();
  private readonly backpack = BackpackSystem.getInstance();
  private readonly health = HealthSystem.getInstance();
  private readonly score = ScoreManager.getInstance();
  private readonly audio = AudioManager.getInstance();
  private readonly level = LevelGenerator.getInstance();
  private readonly camp = CampManager.getInstance();
  private readonly deliveries = AnimalDeliverySystem.getInstance();
  private readonly saveSystem = SaveSystem.getInstance();

  private sceneMgr!: SceneManager;
  private lastRunSummary: RunSummary | null = null;
  private pendingBankedForCamp: RunSummary['bankedBreakdown'] | null = null;
  private gateRespawnTimer = 0;

  private readonly tmpCamPos = new THREE.Vector3();
  private readonly tmpCamLook = new THREE.Vector3();
  private readonly tmpBurstPos = new THREE.Vector3();

  init(canvas: HTMLCanvasElement): void {
    this.sceneMgr = this.sceneManager(canvas);

    // Load saved state before constructing 3D camp/player
    const saved = this.saveSystem.load();
    this.backpack.setLevel(saved.backpackLevel);
    this.backpack.loadStorage(saved.storage);
    this.score.setBestDistance(saved.bestDistance);
    this.deliveries.loadOrders(saved.activeOrders);
    this.audio.setMuted(saved.muted);
    this.camp.loadFromSave(saved);

    this.camp.setCallbacks(
      (pos, color, count) => this.sceneMgr.spawnBurst(pos, color, count, 5.5, 10, 0.72),
      () => this.persistProgress()
    );

    // Build 3D world layers
    this.sceneMgr.applyEnvironment(saved.selectedEnvironment);
    this.level.init(this.sceneMgr.scene, saved.selectedEnvironment);
    this.obstacles.init(this.sceneMgr.scene);
    this.collectibles.init(this.sceneMgr.scene);
    this.camp.initScene(this.sceneMgr.scene);
    this.player.setCharacter(saved.selectedCharacter, this.sceneMgr.scene);

    // Wire inputs & events
    this.input.attach(window);
    this.bindEvents();

    // Enter Menu state
    this.setState(GameState.MENU);
    this.camp.emitState();

    // Expose read-only diagnostics handle for automated verification & profiling
    (window as unknown as Record<string, unknown>).__FLOOF_DEBUG__ = {
      getState: () => this.state,
      getPlayerState: () => this.player.getState(),
      getLane: () => this.player.getLane(),
      getHealth: () => this.health.hp,
      getDistance: () => this.score.getDistance(),
      getSpeed: () => this.score.getCurrentSpeed(),
      getBackpack: () => ({
        total: this.backpack.getTotalCount(),
        capacity: this.backpack.getCapacity(),
        level: this.backpack.getLevel(),
        items: this.backpack.getRunItems(),
      }),
      getCamp: () => ({
        gold: this.camp.getGold(),
        campPoints: this.camp.getCampPoints(),
        storage: this.backpack.getStorageItems(),
        buildingLevels: this.camp.getAllBuildingLevels(),
        selectedCharacter: this.camp.getSelectedCharacter(),
        selectedEnvironment: this.camp.getSelectedEnvironment(),
      }),
      getPerf: () => this.getPerformanceSnapshot(),
      forceEndRunForTest: () => this.finishRun(false),
    };

    // Start loop
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      this.rafId = requestAnimationFrame(tick);
      const rawDtMs = now - this.lastTimestamp;
      this.lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDtMs / 1000));

      this.recordFrameTime(rawDtMs);
      this.update(dt);
      this.sceneMgr.render();
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private bindEvents(): void {
    gameEvents.on('input:action', ({ action }) => {
      this.audio.unlock();
      if (action === 'pause') {
        if (this.state === GameState.PLAYING) {
          this.setState(GameState.PAUSED);
        } else if (this.state === GameState.PAUSED) {
          this.setState(GameState.PLAYING);
        }
        return;
      }

      if (this.state !== GameState.PLAYING) return;

      if (action === 'left') {
        if (this.player.moveLeft()) this.audio.playLaneSwitch();
      } else if (action === 'right') {
        if (this.player.moveRight()) this.audio.playLaneSwitch();
      } else if (action === 'jump') {
        if (this.player.jump()) {
          this.audio.playJump();
          this.tmpBurstPos.copy(this.player.getPosition());
          this.tmpBurstPos.y = 0.1;
          this.sceneMgr.spawnBurst(this.tmpBurstPos, 0xd8c3a5, 6, 3.0, 9, 0.35);
        }
      } else if (action === 'slide') {
        if (this.player.slide()) {
          this.audio.playSlide();
          this.tmpBurstPos.copy(this.player.getPosition());
          this.tmpBurstPos.y = 0.12;
          this.sceneMgr.spawnBurst(this.tmpBurstPos, 0xd8c3a5, 6, 3.2, 8, 0.32);
        }
      }
    });

    gameEvents.on('backpack:changed', ({ ratio }) => {
      this.player.updateBackpackVisual(ratio, this.backpack.getLevel());
    });

    gameEvents.on('backpack:full', () => {
      this.audio.playBackpackFull();
      this.tmpBurstPos.copy(this.player.getPosition());
      this.tmpBurstPos.y += 1.05;
      this.sceneMgr.spawnBurst(this.tmpBurstPos, 0x6ef29e, 16, 5.0, 8, 0.7);
      this.level.spawnCampGate(-95);
      this.gateRespawnTimer = 18;
      gameEvents.emit('toast', {
        message: '🎒 Çanta doldu! Yeşil kapıdan geç veya "Kampa Dön" butonuna bas!',
        tone: 'warn',
      });
    });

    gameEvents.on('health:depleted', () => {
      if (this.state === GameState.PLAYING) {
        this.player.triggerDeath();
        this.finishRun(true);
      }
    });

    gameEvents.on('audio:muteChanged', () => {
      this.persistProgress();
    });
  }

  getState(): GameState {
    return this.state;
  }

  getLastRunSummary(): RunSummary | null {
    return this.lastRunSummary;
  }

  setState(next: GameState): void {
    const prev = this.state;
    this.state = next;

    if (next === GameState.MENU) {
      this.audio.setMode('menu');
      this.campFocusTarget = null;
      this.camp.setVisible(false);
      this.level.setVisible(true);
      this.obstacles.releaseAll();
      this.collectibles.releaseAll();
      this.applyActiveEnvironment(this.camp.getSelectedEnvironment());
      this.player.setCharacter(this.camp.getSelectedCharacter(), this.sceneMgr.scene);
      this.player.setCampMode(false);
      this.player.resetForMenu();
      this.player.container.rotation.y = Math.PI - 0.58;
      this.player.updateBackpackVisual(0.45, this.backpack.getLevel());
      this.tmpCamPos.set(0.35, 2.25, 4.95);
      this.tmpCamLook.set(-1.1, 1.05, 0.0);
      this.sceneMgr.setCameraTarget(this.tmpCamPos, this.tmpCamLook, prev === GameState.MENU);
    } else if (next === GameState.PLAYING) {
      this.audio.unlock();
      this.audio.setMode('run');
      this.camp.setVisible(false);
      this.level.setVisible(true);
      this.applyActiveEnvironment(this.camp.getSelectedEnvironment());
      this.player.setCharacter(this.camp.getSelectedCharacter(), this.sceneMgr.scene);
      this.player.setCampMode(false);

      if (prev !== GameState.PAUSED) {
        this.health.reset();
        this.backpack.resetRun();
        this.score.resetRun();
        this.player.resetForRun();
        this.player.updateBackpackVisual(0, this.backpack.getLevel());
        this.level.resetForRun(this.obstacles, this.collectibles);
        this.tmpCamPos.set(0, 4.9, 8.1);
        this.tmpCamLook.set(0, 1.45, -6.0);
        this.sceneMgr.setCameraTarget(this.tmpCamPos, this.tmpCamLook, true);
      }
    } else if (next === GameState.PAUSED) {
      // Simulation halts cleanly while scene renders gently
    } else if (next === GameState.RESULTS) {
      this.audio.setMode('menu');
    } else if (next === GameState.CAMP) {
      this.audio.unlock();
      this.audio.setMode('camp');
      this.level.setVisible(false);
      this.obstacles.releaseAll();
      this.collectibles.releaseAll();
      this.player.setCampMode(true);
      this.sceneMgr.applyEnvironment('whispering_woods');
      this.camp.setVisible(true);
      this.campFocusTarget = null;
      this.campFocusCam = null;
      this.campOrbitAngle = 0.22;
      this.tmpCamPos.set(3.2, 9.2, 16.4);
      this.tmpCamLook.set(0, -1.05, 0.2);
      this.sceneMgr.setCameraTarget(this.tmpCamPos, this.tmpCamLook, prev !== GameState.CAMP);

      if (this.pendingBankedForCamp) {
        const toDistribute = this.pendingBankedForCamp;
        this.pendingBankedForCamp = null;
        this.camp.playDistributionSequence(toDistribute);
      }
    }

    gameEvents.emit('game:stateChanged', { prev, next });
  }

  startRun(): void {
    this.audio.playClick();
    this.pendingBankedForCamp = null;
    this.gateRespawnTimer = 0;
    this.setState(GameState.PLAYING);
  }

  togglePause(): void {
    this.audio.playClick();
    if (this.state === GameState.PLAYING) {
      this.setState(GameState.PAUSED);
    } else if (this.state === GameState.PAUSED) {
      this.setState(GameState.PLAYING);
    }
  }

  endRunEarlyAndReturnCamp(): void {
    this.audio.playClick();
    if (this.state === GameState.PLAYING || this.state === GameState.PAUSED) {
      this.finishRun(false, true);
    } else {
      this.setState(GameState.CAMP);
    }
  }

  goToCamp(): void {
    this.audio.playClick();
    this.setState(GameState.CAMP);
  }

  goToMenu(): void {
    this.audio.playClick();
    this.setState(GameState.MENU);
  }

  focusCampZone(pos: [number, number, number] | null): void {
    if (!pos) {
      this.campFocusTarget = null;
      this.campFocusCam = null;
      return;
    }
    const target = new THREE.Vector3(pos[0], 1.35, pos[2]);
    const dir = target.clone().normalize();
    const cam = target.clone().addScaledVector(dir, -7.2);
    cam.y = 4.6;
    this.campFocusTarget = target;
    this.campFocusCam = cam;
  }

  applyActiveEnvironment(envId: EnvironmentId): void {
    this.sceneMgr.applyEnvironment(envId);
    this.level.setEnvironment(envId);
  }

  private finishRun(endedByDeath: boolean, directToCamp = false): void {
    if (endedByDeath) {
      this.audio.playGameOver();
    } else {
      this.audio.playDelivery();
    }
    const envId = this.camp.getSelectedEnvironment();
    const collectedBeforeLoss = this.backpack.getCollectedBeforeLoss();
    const itemsLost = this.backpack.getLostThisRun();
    const bankedBreakdown = this.backpack.bankRunItems();
    const itemsBanked = Object.values(bankedBreakdown).reduce((a, b) => a + b, 0);
    const goldFromRun = this.score.calculateRunGold(bankedBreakdown, envId);
    const isNewBest = this.score.commitBestDistance();

    const summary: RunSummary = {
      distance: this.score.getDistance(),
      bestDistance: this.score.getBestDistance(),
      isNewBest,
      elapsedSeconds: this.score.getElapsedSeconds(),
      collectedBeforeLoss,
      itemsLost,
      itemsBanked,
      bankedBreakdown,
      goldFromRun,
      obstaclesDodged: this.score.getObstaclesDodged(),
      collisionsCount: this.score.getCollisionsCount(),
      environmentId: envId,
      endedByDeath,
      maxSpeedReached: this.score.getMaxSpeedReached(),
    };
    this.lastRunSummary = summary;
    this.pendingBankedForCamp = itemsBanked > 0 ? bankedBreakdown : null;
    this.camp.recordRunCompleted(goldFromRun);
    this.persistProgress();
    gameEvents.emit('run:ended', summary);
    this.setState(directToCamp ? GameState.CAMP : GameState.RESULTS);
  }

  private update(dt: number): void {
    if (this.state === GameState.MENU) {
      // Gentle living forest scroll on main menu backdrop
      this.level.update(dt, 4.2, this.obstacles, this.collectibles, false);
      this.player.update(dt, 0, false);
      const t = performance.now() * 0.0005;
      this.tmpCamPos.set(Math.sin(t) * 0.45 + 0.35, 2.25, 4.95);
      this.tmpCamLook.set(-1.1, 1.05, 0.0);
      this.sceneMgr.setCameraTarget(this.tmpCamPos, this.tmpCamLook);
      this.sceneMgr.setFov(50, dt);
      this.sceneMgr.update(dt);
      return;
    }

    if (this.state === GameState.PLAYING) {
      this.health.update(dt);
      this.score.update(dt);
      const speed = this.score.getCurrentSpeed();

      this.player.update(dt, speed, this.health.isInvulnerable);
      const crossedCampGate = this.level.update(dt, speed, this.obstacles, this.collectibles, true);
      if (crossedCampGate) {
        this.finishRun(false, true);
        return;
      }

      if (this.backpack.isFull()) {
        this.gateRespawnTimer -= dt;
        if (this.gateRespawnTimer <= 0) {
          this.level.spawnCampGate(-95);
          this.gateRespawnTimer = 18;
        }
      }

      this.obstacles.update(dt, speed, () => this.score.registerDodge());
      this.collectibles.update(dt, speed);

      const playerBox = this.player.getColliderAABB();

      // Collectible pickup checks
      this.collectibles.checkCollection(playerBox, (kind, pos) => {
        const added = this.backpack.addItem(kind, 1);
        if (added > 0) {
          const combo = this.score.registerCollect();
          const meta = RESOURCE_META[kind];
          this.audio.playCollect(combo, kind === 'crystal');
          this.sceneMgr.spawnBurst(pos, meta.color, kind === 'crystal' ? 14 : 7, 4.4, 9, 0.45);
          gameEvents.emit('collectible:collected', {
            kind,
            amount: added,
            totalItems: this.backpack.getTotalCount(),
            capacity: this.backpack.getCapacity(),
            combo,
          });
          return true;
        }
        return false;
      });

      // Obstacle collision checks (single-processing guaranteed per obstacle + i-frames)
      const hitObs = this.obstacles.checkCollision(playerBox);
      if (hitObs) {
        const meta = OBSTACLE_META[hitObs.kind];
        this.score.registerCollision();
        this.player.triggerHurt();
        this.audio.playHit(meta.category);

        let itemsLost = 0;
        let hpLost = 0;

        if (meta.category === ObstacleCategory.LIGHT) {
          itemsLost = this.backpack.removeRandomRange(meta.itemLossMin, meta.itemLossMax);
          this.health.triggerGraceWindow(0.45);
          this.sceneMgr.addShake(0.22);
        } else if (meta.category === ObstacleCategory.MEDIUM) {
          hpLost = this.health.applyDamage(meta.hpDamage);
          itemsLost = this.backpack.removeRandomRange(meta.itemLossMin, meta.itemLossMax);
          this.sceneMgr.addShake(0.42);
        } else {
          // HEAVY: -2 HP and -30% backpack contents
          hpLost = this.health.applyDamage(meta.hpDamage);
          itemsLost = this.backpack.removePercentage(meta.itemLossPercent);
          this.sceneMgr.addShake(0.68);
        }

        this.tmpBurstPos.copy(this.player.getPosition());
        this.tmpBurstPos.y = 1.0;
        this.sceneMgr.spawnBurst(
          this.tmpBurstPos,
          meta.category === ObstacleCategory.HEAVY ? 0xff4545 : 0xffb347,
          14,
          5.8,
          14,
          0.55
        );

        gameEvents.emit('obstacle:hit', {
          kind: hitObs.kind,
          name: meta.name,
          category: meta.category,
          hpLost,
          itemsLost,
          lane: hitObs.lane,
          worldZ: hitObs.z,
        });
      }

      // Dynamic chase camera with lateral follow, subtle banking roll & speed FOV rush
      const px = this.player.getPosition().x;
      const py = this.player.getPosition().y;
      this.tmpCamPos.set(px * 0.56, 4.7 + py * 0.35, 8.2);
      this.tmpCamLook.set(px * 0.38, 1.4 + py * 0.2, -6.5);
      this.sceneMgr.setCameraTarget(this.tmpCamPos, this.tmpCamLook, false, -px * 0.014);
      this.sceneMgr.setFov(56 + (speed - 13.5) * 0.52, dt);
      this.sceneMgr.update(dt);
      return;
    }

    if (this.state === GameState.CAMP) {
      this.camp.update(dt);
      if (this.campFocusCam && this.campFocusTarget) {
        this.sceneMgr.setCameraTarget(this.campFocusCam, this.campFocusTarget);
      } else {
        this.campOrbitAngle += dt * 0.12;
        const r = 16.4;
        this.tmpCamPos.set(Math.sin(this.campOrbitAngle) * r * 0.62, 9.2, Math.cos(this.campOrbitAngle) * r);
        this.tmpCamLook.set(0, -1.05, 0.2);
        this.sceneMgr.setCameraTarget(this.tmpCamPos, this.tmpCamLook);
      }
      this.sceneMgr.setFov(52, dt);
      this.sceneMgr.update(dt);
      return;
    }

    // PAUSED / RESULTS keep world visible smoothly without advancing simulation
    this.sceneMgr.update(0);
  }

  persistProgress(): void {
    const data: SaveData = {
      version: 1,
      gold: this.camp.getGold(),
      campPoints: this.camp.getCampPoints(),
      bestDistance: this.score.getBestDistance(),
      totalRuns: this.camp.getTotalRuns(),
      totalDeliveries: this.camp.getTotalDeliveries(),
      backpackLevel: this.backpack.getLevel(),
      storage: this.backpack.getStorageItems(),
      buildingLevels: this.camp.getAllBuildingLevels(),
      unlockedCharacters: this.camp.getUnlockedCharacters(),
      selectedCharacter: this.camp.getSelectedCharacter(),
      unlockedEnvironments: this.camp.getUnlockedEnvironments(),
      selectedEnvironment: this.camp.getSelectedEnvironment(),
      activeOrders: this.deliveries.getAllOrders(),
      muted: this.audio.isMuted(),
    };
    this.saveSystem.save(data);
  }

  resetAllSaveData(): void {
    this.saveSystem.clear();
    const defaults = this.saveSystem.load();
    this.backpack.setLevel(defaults.backpackLevel);
    this.backpack.loadStorage(defaults.storage);
    this.score.setBestDistance(defaults.bestDistance);
    this.deliveries.loadOrders(defaults.activeOrders);
    this.camp.loadFromSave(defaults);
    this.applyActiveEnvironment(defaults.selectedEnvironment);
    this.player.setCharacter(defaults.selectedCharacter, this.sceneMgr.scene);
    this.camp.emitState();
    gameEvents.emit('toast', { message: 'Save data reset to fresh woodland camp.', tone: 'info' });
  }

  private recordFrameTime(ms: number): void {
    if (!Number.isFinite(ms) || ms <= 0 || ms > 1000) return;
    this.frameTimes.push(ms);
    if (this.frameTimes.length > 60) {
      this.frameTimes.shift();
    }
    const sum = this.frameTimes.reduce((a, b) => a + b, 0);
    this.avgFrameMs = sum / this.frameTimes.length;
    this.fpsEstimate = Math.min(240, 1000 / Math.max(1, this.avgFrameMs));
  }

  getPerformanceSnapshot(): PerformanceSnapshot {
    const r = this.sceneMgr.getRenderStats();
    const o = this.obstacles.getStats();
    const c = this.collectibles.getStats();
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    return {
      fps: Number(this.fpsEstimate.toFixed(1)),
      frameTimeMs: Number(this.avgFrameMs.toFixed(2)),
      drawCalls: r.drawCalls,
      triangles: r.triangles,
      geometries: r.geometries,
      textures: r.textures,
      activeObstacles: o.active,
      pooledObstacles: o.pooled,
      activeCollectibles: c.active,
      pooledCollectibles: c.pooled,
      poolReuseHits: o.reuseHits + c.reuseHits,
      poolAllocations: o.allocations + c.allocations,
      jsHeapMB: mem ? Number((mem.usedJSHeapSize / (1024 * 1024)).toFixed(2)) : null,
    };
  }

  dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.input.detach(window);
    this.audio.dispose();
    this.sceneMgr.dispose();
  }
}

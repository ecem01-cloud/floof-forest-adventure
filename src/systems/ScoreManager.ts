import { gameEvents } from '../core/EventBus';
import {
  ALL_RESOURCES,
  ENVIRONMENT_CONFIGS,
  RESOURCE_META,
  WORLD_CONSTANTS,
  type EnvironmentId,
  type ResourceInventory,
} from '../core/types';

/**
 * Manages distance tracking, running speed scaling, combos,
 * obstacle dodge counts, best distance, and run gold calculations.
 */
export class ScoreManager {
  private static instance: ScoreManager | null = null;

  public static getInstance(): ScoreManager {
    if (!ScoreManager.instance) {
      ScoreManager.instance = new ScoreManager();
    }
    return ScoreManager.instance;
  }

  private distance = 0;
  private bestDistance = 0;
  private elapsedSeconds = 0;
  private currentSpeed = WORLD_CONSTANTS.BASE_SPEED;
  private maxSpeedReached = WORLD_CONSTANTS.BASE_SPEED;
  private obstaclesDodged = 0;
  private collisionsCount = 0;
  private combo = 0;
  private comboTimer = 0;
  private emitTimer = 0;

  setBestDistance(best: number): void {
    this.bestDistance = Math.max(0, Math.floor(best));
  }

  getBestDistance(): number {
    return this.bestDistance;
  }

  getDistance(): number {
    return Math.floor(this.distance);
  }

  getRawDistance(): number {
    return this.distance;
  }

  getElapsedSeconds(): number {
    return this.elapsedSeconds;
  }

  getCurrentSpeed(): number {
    return this.currentSpeed;
  }

  getMaxSpeedReached(): number {
    return this.maxSpeedReached;
  }

  getObstaclesDodged(): number {
    return this.obstaclesDodged;
  }

  getCollisionsCount(): number {
    return this.collisionsCount;
  }

  getCombo(): number {
    return this.combo;
  }

  /**
   * Deterministic non-linear speed scaling curve:
   * rises smoothly from BASE_SPEED (13.5) toward MAX_SPEED (30.0)
   * using a saturating square-root ease so early gameplay stays accessible.
   */
  public static computeSpeed(distance: number): number {
    const progress = Math.min(1, Math.max(0, distance / WORLD_CONSTANTS.SPEED_RAMP_DISTANCE));
    const eased = Math.sqrt(progress);
    return WORLD_CONSTANTS.BASE_SPEED + (WORLD_CONSTANTS.MAX_SPEED - WORLD_CONSTANTS.BASE_SPEED) * eased;
  }

  /**
   * Difficulty scalar in [0, 1] used by LevelGenerator & ObstacleManager.
   */
  public static computeDifficulty(distance: number): number {
    return Math.min(1, Math.max(0, distance / 900));
  }

  resetRun(): void {
    this.distance = 0;
    this.elapsedSeconds = 0;
    this.currentSpeed = WORLD_CONSTANTS.BASE_SPEED;
    this.maxSpeedReached = WORLD_CONSTANTS.BASE_SPEED;
    this.obstaclesDodged = 0;
    this.collisionsCount = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.emitTimer = 0;
    this.emitScore();
  }

  update(dt: number): void {
    this.elapsedSeconds += dt;
    this.currentSpeed = ScoreManager.computeSpeed(this.distance);
    this.maxSpeedReached = Math.max(this.maxSpeedReached, this.currentSpeed);
    this.distance += this.currentSpeed * dt;

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
      }
    }

    this.emitTimer += dt;
    if (this.emitTimer >= 0.08) {
      this.emitTimer = 0;
      this.emitScore();
    }
  }

  registerCollect(): number {
    this.combo += 1;
    this.comboTimer = 2.6;
    return this.combo;
  }

  registerDodge(): void {
    this.obstaclesDodged += 1;
    gameEvents.emit('obstacle:dodged', { count: this.obstaclesDodged });
  }

  registerCollision(): void {
    this.collisionsCount += 1;
    this.combo = 0;
    this.comboTimer = 0;
  }

  /**
   * Calculates gold earned at the end of a run from distance, banked items,
   * dodged obstacles, and environment multiplier.
   */
  calculateRunGold(banked: ResourceInventory, envId: EnvironmentId): number {
    const envMult = ENVIRONMENT_CONFIGS[envId]?.goldMultiplier ?? 1.0;
    const distanceGold = Math.floor(this.getDistance() * 0.12);
    const dodgeGold = Math.floor(this.obstaclesDodged * 0.6);
    let rareGold = 0;
    for (const key of ALL_RESOURCES) {
      // Crystal & honey give bonus run gold immediately; all banked items remain deliverable!
      if (key === 'crystal') {
        rareGold += banked[key] * RESOURCE_META.crystal.goldValue;
      } else {
        rareGold += banked[key] * Math.max(1, Math.floor(RESOURCE_META[key].goldValue * 0.35));
      }
    }
    return Math.round((distanceGold + dodgeGold + rareGold) * envMult);
  }

  commitBestDistance(): boolean {
    const d = this.getDistance();
    if (d > this.bestDistance) {
      this.bestDistance = d;
      return true;
    }
    return false;
  }

  private emitScore(): void {
    gameEvents.emit('score:updated', {
      distance: this.getDistance(),
      bestDistance: Math.max(this.bestDistance, this.getDistance()),
      speed: this.currentSpeed,
      goldBonus: Math.floor(this.getDistance() * 0.12),
      combo: this.combo,
    });
  }
}

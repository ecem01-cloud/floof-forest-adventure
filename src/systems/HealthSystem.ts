import { gameEvents } from '../core/EventBus';
import { WORLD_CONSTANTS } from '../core/types';

/**
 * Manages player health points, invulnerability cooldown frames
 * (preventing repeated damage from one collision event), and death state.
 */
export class HealthSystem {
  private static instance: HealthSystem | null = null;

  public static getInstance(): HealthSystem {
    if (!HealthSystem.instance) {
      HealthSystem.instance = new HealthSystem();
    }
    return HealthSystem.instance;
  }

  private maxHp: number = WORLD_CONSTANTS.MAX_HEALTH;
  private currentHp: number = WORLD_CONSTANTS.MAX_HEALTH;
  private invulnerableTimer = 0;

  constructor(maxHp: number = WORLD_CONSTANTS.MAX_HEALTH) {
    this.maxHp = maxHp;
    this.currentHp = maxHp;
  }

  reset(): void {
    this.currentHp = this.maxHp;
    this.invulnerableTimer = 0;
    gameEvents.emit('health:changed', {
      current: this.currentHp,
      max: this.maxHp,
      delta: 0,
    });
  }

  update(dt: number): void {
    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt);
    }
  }

  get hp(): number {
    return this.currentHp;
  }

  get maxHealth(): number {
    return this.maxHp;
  }

  get isAlive(): boolean {
    return this.currentHp > 0;
  }

  get isInvulnerable(): boolean {
    return this.invulnerableTimer > 0;
  }

  get invulnerabilityRemaining(): number {
    return this.invulnerableTimer;
  }

  /**
   * Apply damage if not currently invulnerable.
   * Returns actual HP lost.
   */
  applyDamage(amount: number, invulnDuration: number = WORLD_CONSTANTS.INVULN_DURATION): number {
    if (amount <= 0 || !this.isAlive || this.isInvulnerable) {
      return 0;
    }

    const prev = this.currentHp;
    this.currentHp = Math.max(0, this.currentHp - amount);
    const lost = prev - this.currentHp;
    this.invulnerableTimer = invulnDuration;

    gameEvents.emit('health:changed', {
      current: this.currentHp,
      max: this.maxHp,
      delta: -lost,
    });

    if (this.currentHp === 0) {
      gameEvents.emit('health:depleted');
    }

    return lost;
  }

  /** Trigger brief protection even after a LIGHT obstacle hit that removes items only. */
  triggerGraceWindow(duration = 0.55): void {
    this.invulnerableTimer = Math.max(this.invulnerableTimer, duration);
  }
}

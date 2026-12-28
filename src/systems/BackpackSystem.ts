import { gameEvents } from '../core/EventBus';
import {
  ALL_RESOURCES,
  BACKPACK_LEVELS,
  createEmptyInventory,
  sumInventory,
  type ResourceInventory,
  type ResourceKind,
} from '../core/types';

/**
 * Manages the player's run backpack capacity (Lv1: 30, Lv2: 50, Lv3: 75, Lv4: 110),
 * strict collection cap enforcement, collision resource-loss calculations,
 * and camp storage inventory banking.
 */
export class BackpackSystem {
  private static instance: BackpackSystem | null = null;

  public static getInstance(): BackpackSystem {
    if (!BackpackSystem.instance) {
      BackpackSystem.instance = new BackpackSystem();
    }
    return BackpackSystem.instance;
  }

  private level = 1;
  private runItems: ResourceInventory = createEmptyInventory();
  private storageItems: ResourceInventory = createEmptyInventory();
  private totalCollectedThisRun = 0;
  private totalLostThisRun = 0;
  private lastFullNoticeTime = 0;

  setLevel(level: number): void {
    const clamped = Math.max(1, Math.min(BACKPACK_LEVELS.length, Math.floor(level)));
    this.level = clamped;
    this.emitChange();
  }

  getLevel(): number {
    return this.level;
  }

  getCapacity(): number {
    const config = BACKPACK_LEVELS[this.level - 1] ?? BACKPACK_LEVELS[0];
    return config.capacity;
  }

  getTotalCount(): number {
    return sumInventory(this.runItems);
  }

  getFillRatio(): number {
    const cap = this.getCapacity();
    if (cap <= 0) return 0;
    return Math.min(1, this.getTotalCount() / cap);
  }

  isFull(): boolean {
    return this.getTotalCount() >= this.getCapacity();
  }

  getRunItems(): ResourceInventory {
    return { ...this.runItems };
  }

  getStorageItems(): ResourceInventory {
    return { ...this.storageItems };
  }

  getCollectedBeforeLoss(): number {
    return this.totalCollectedThisRun;
  }

  getLostThisRun(): number {
    return this.totalLostThisRun;
  }

  loadStorage(storage: ResourceInventory): void {
    this.storageItems = createEmptyInventory();
    for (const key of ALL_RESOURCES) {
      this.storageItems[key] = Math.max(0, Math.floor(storage[key] ?? 0));
    }
  }

  resetRun(): void {
    this.runItems = createEmptyInventory();
    this.totalCollectedThisRun = 0;
    this.totalLostThisRun = 0;
    this.emitChange();
  }

  /**
   * Attempts to add resources to the run backpack.
   * Respects the hard capacity cap and returns how many units were actually added.
   */
  addItem(kind: ResourceKind, amount = 1): number {
    if (amount <= 0) return 0;
    const remainingSpace = this.getCapacity() - this.getTotalCount();
    if (remainingSpace <= 0) {
      const now = Date.now();
      if (now - this.lastFullNoticeTime > 1200) {
        this.lastFullNoticeTime = now;
        gameEvents.emit('backpack:full');
      }
      return 0;
    }

    const added = Math.min(amount, remainingSpace);
    this.runItems[kind] += added;
    this.totalCollectedThisRun += added;
    this.emitChange();
    return added;
  }

  /**
   * Removes an exact target count of collected items uniformly at random
   * (weighted by quantity currently held) — used for LIGHT (3–5) and MEDIUM (10–15) hits.
   */
  removeCount(targetCount: number, rng: () => number = Math.random): number {
    const currentTotal = this.getTotalCount();
    const toRemove = Math.min(currentTotal, Math.max(0, Math.floor(targetCount)));
    if (toRemove <= 0) return 0;

    let removed = 0;
    while (removed < toRemove) {
      const pool: ResourceKind[] = [];
      for (const key of ALL_RESOURCES) {
        for (let i = 0; i < this.runItems[key]; i++) {
          pool.push(key);
        }
      }
      if (pool.length === 0) break;
      const pickIndex = Math.floor(rng() * pool.length);
      const picked = pool[pickIndex];
      this.runItems[picked] -= 1;
      removed += 1;
    }

    this.totalLostThisRun += removed;
    this.emitChange();
    return removed;
  }

  /**
   * Removes a random integer count in [min, max] inclusive.
   */
  removeRandomRange(min: number, max: number, rng: () => number = Math.random): number {
    const count = min + Math.floor(rng() * (max - min + 1));
    return this.removeCount(count, rng);
  }

  /**
   * Removes a fraction (e.g., 0.30 for HEAVY obstacles) of current backpack contents.
   * Uses Math.ceil when items exist so a heavy hit always carries a meaningful penalty.
   */
  removePercentage(fraction: number, rng: () => number = Math.random): number {
    const currentTotal = this.getTotalCount();
    if (currentTotal <= 0 || fraction <= 0) return 0;
    const count = Math.min(currentTotal, Math.max(1, Math.ceil(currentTotal * fraction)));
    return this.removeCount(count, rng);
  }

  /**
   * Transfers all remaining run backpack items into persistent camp storage.
   * Returns a snapshot of what was banked.
   */
  bankRunItems(): ResourceInventory {
    const snapshot = { ...this.runItems };
    for (const key of ALL_RESOURCES) {
      this.storageItems[key] += this.runItems[key];
      this.runItems[key] = 0;
    }
    this.emitChange();
    return snapshot;
  }

  /** Check if camp storage contains at least the required resources. */
  hasStorageItems(requirements: Partial<ResourceInventory>): boolean {
    for (const key of ALL_RESOURCES) {
      const needed = requirements[key] ?? 0;
      if (needed > 0 && this.storageItems[key] < needed) {
        return false;
      }
    }
    return true;
  }

  /** Consume required items from camp storage (returns false if insufficient). */
  consumeStorageItems(requirements: Partial<ResourceInventory>): boolean {
    if (!this.hasStorageItems(requirements)) {
      return false;
    }
    for (const key of ALL_RESOURCES) {
      const needed = requirements[key] ?? 0;
      if (needed > 0) {
        this.storageItems[key] -= needed;
      }
    }
    return true;
  }

  /** Add items directly to camp storage (e.g., reward crates or tests). */
  addStorageItem(kind: ResourceKind, amount: number): void {
    if (amount <= 0) return;
    this.storageItems[kind] += Math.floor(amount);
  }

  private emitChange(): void {
    gameEvents.emit('backpack:changed', {
      items: { ...this.runItems },
      total: this.getTotalCount(),
      capacity: this.getCapacity(),
      ratio: this.getFillRatio(),
    });
  }
}

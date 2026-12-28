/**
 * Generic Object Pool for frequently spawned gameplay entities
 * (obstacles, collectibles, scenery segments, particles).
 * Tracks real reuse vs allocation counts for profiling & optimization verification.
 */
export class ObjectPool<T> {
  private pool: T[] = [];
  private active = new Set<T>();
  private readonly factory: () => T;
  private readonly resetFn?: (item: T) => void;

  public reuseHits = 0;
  public totalAllocations = 0;

  constructor(factory: () => T, initialSize = 0, resetFn?: (item: T) => void) {
    this.factory = factory;
    this.resetFn = resetFn;
    for (let i = 0; i < initialSize; i++) {
      const item = this.factory();
      this.totalAllocations++;
      this.pool.push(item);
    }
  }

  acquire(): T {
    let item: T;
    if (this.pool.length > 0) {
      item = this.pool.pop() as T;
      this.reuseHits++;
    } else {
      item = this.factory();
      this.totalAllocations++;
    }
    this.active.add(item);
    return item;
  }

  release(item: T): void {
    if (!this.active.has(item)) return;
    this.active.delete(item);
    if (this.resetFn) {
      this.resetFn(item);
    }
    this.pool.push(item);
  }

  releaseAll(): void {
    for (const item of Array.from(this.active)) {
      this.release(item);
    }
  }

  get activeCount(): number {
    return this.active.size;
  }

  get pooledCount(): number {
    return this.pool.length;
  }

  getActiveItems(): IterableIterator<T> {
    return this.active.values();
  }

  get reuseRate(): number {
    const total = this.reuseHits + this.totalAllocations;
    if (total === 0) return 0;
    return this.reuseHits / total;
  }
}

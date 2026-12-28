import * as THREE from 'three';
import { ObjectPool } from '../core/ObjectPool';
import {
  ALL_RESOURCES,
  RESOURCE_META,
  WORLD_CONSTANTS,
  type ResourceKind,
} from '../core/types';
import { AssetFactory } from '../entities/AssetFactory';
import type { PlayerAABB } from './PlayerController';

export interface ActiveCollectible {
  kind: ResourceKind;
  mesh: THREE.Group;
  lane: number;
  baseY: number;
  z: number;
  bobPhase: number;
  collected: boolean;
}

/**
 * Manages object-pooled collectible resources (berries, acorns, mushrooms,
 * honey jars, rare crystals, plus camp delivery items: carrots, flowers, fruit).
 */
export class CollectibleManager {
  private static instance: CollectibleManager | null = null;

  public static getInstance(): CollectibleManager {
    if (!CollectibleManager.instance) {
      CollectibleManager.instance = new CollectibleManager();
    }
    return CollectibleManager.instance;
  }

  private group = new THREE.Group();
  private pools = new Map<ResourceKind, ObjectPool<ActiveCollectible>>();
  private active: ActiveCollectible[] = [];
  private animTime = 0;
  private initialized = false;
  private totalWeight = 0;

  init(scene: THREE.Scene): void {
    if (this.initialized) return;
    this.initialized = true;
    scene.add(this.group);

    this.totalWeight = ALL_RESOURCES.reduce((sum, k) => sum + RESOURCE_META[k].spawnWeight, 0);

    for (const kind of ALL_RESOURCES) {
      const pool = new ObjectPool<ActiveCollectible>(
        () => {
          const mesh = AssetFactory.createCollectibleMesh(kind);
          mesh.visible = false;
          this.group.add(mesh);
          return {
            kind,
            mesh,
            lane: 1,
            baseY: 0.72,
            z: -200,
            bobPhase: Math.random() * Math.PI * 2,
            collected: false,
          };
        },
        kind === 'crystal' ? 4 : 8,
        (c) => {
          c.mesh.visible = false;
          c.collected = false;
        }
      );
      this.pools.set(kind, pool);
    }
  }

  pickRandomResource(): ResourceKind {
    let r = Math.random() * this.totalWeight;
    for (const kind of ALL_RESOURCES) {
      r -= RESOURCE_META[kind].spawnWeight;
      if (r <= 0) return kind;
    }
    return 'berry';
  }

  spawn(kind: ResourceKind, lane: number, z: number, heightY = 0.72): ActiveCollectible | null {
    const pool = this.pools.get(kind);
    if (!pool) return null;

    const item = pool.acquire();
    item.lane = lane;
    item.baseY = heightY;
    item.z = z;
    item.collected = false;
    item.bobPhase = z * 0.25 + lane;

    item.mesh.position.set(WORLD_CONSTANTS.LANE_POSITIONS[lane], heightY, z);
    item.mesh.visible = true;
    this.active.push(item);
    return item;
  }

  /**
   * Spawns a cozy trailing line of collectibles along a lane.
   */
  spawnLine(lane: number, startZ: number, count: number, spacing = 2.6, heightY = 0.72, kind?: ResourceKind): void {
    const chosen = kind ?? this.pickRandomResource();
    for (let i = 0; i < count; i++) {
      this.spawn(chosen, lane, startZ - i * spacing, heightY);
    }
  }

  /**
   * Spawns a graceful jump arc of items guiding the player over a jumpable obstacle!
   */
  spawnJumpArc(lane: number, centerZ: number, kind?: ResourceKind): void {
    const chosen = kind ?? this.pickRandomResource();
    const offsets = [-3.0, -1.5, 0, 1.5, 3.0];
    const heights = [0.75, 1.55, 2.05, 1.55, 0.75];
    for (let i = 0; i < offsets.length; i++) {
      this.spawn(chosen, lane, centerZ + offsets[i], heights[i]);
    }
  }

  update(dt: number, runSpeed: number): void {
    this.animTime += dt;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const c = this.active[i];
      c.z += runSpeed * dt;
      c.mesh.position.z = c.z;
      c.mesh.position.y = c.baseY + Math.sin(this.animTime * 3.8 + c.bobPhase) * 0.14;
      c.mesh.rotation.y += dt * (c.kind === 'crystal' ? 2.6 : 1.7);

      if (c.z > 10) {
        this.pools.get(c.kind)?.release(c);
        this.active.splice(i, 1);
      }
    }
  }

  checkCollection(
    playerBox: PlayerAABB,
    onCollect: (kind: ResourceKind, pos: THREE.Vector3) => boolean
  ): void {
    const margin = 0.42; // Generous magnet-like pickup feel
    for (let i = this.active.length - 1; i >= 0; i--) {
      const c = this.active[i];
      if (c.collected) continue;
      const cx = WORLD_CONSTANTS.LANE_POSITIONS[c.lane];
      const cy = c.mesh.position.y;
      const cz = c.z;

      const hitX = playerBox.maxX + margin > cx - 0.35 && playerBox.minX - margin < cx + 0.35;
      const hitZ = playerBox.maxZ + margin > cz - 0.35 && playerBox.minZ - margin < cz + 0.35;
      const hitY = playerBox.maxY + 0.3 > cy - 0.38 && playerBox.minY - 0.2 < cy + 0.38;

      if (hitX && hitZ && hitY) {
        const worldPos = c.mesh.position.clone();
        const accepted = onCollect(c.kind, worldPos);
        if (accepted) {
          c.collected = true;
          this.pools.get(c.kind)?.release(c);
          this.active.splice(i, 1);
        }
      }
    }
  }

  releaseAll(): void {
    for (const c of this.active) {
      this.pools.get(c.kind)?.release(c);
    }
    this.active = [];
  }

  getStats(): { active: number; pooled: number; reuseHits: number; allocations: number } {
    let pooled = 0;
    let reuseHits = 0;
    let allocations = 0;
    for (const p of this.pools.values()) {
      pooled += p.pooledCount;
      reuseHits += p.reuseHits;
      allocations += p.totalAllocations;
    }
    return { active: this.active.length, pooled, reuseHits, allocations };
  }
}

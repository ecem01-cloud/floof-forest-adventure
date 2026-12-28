import * as THREE from 'three';
import { ObjectPool } from '../core/ObjectPool';
import {
  OBSTACLE_META,
  WORLD_CONSTANTS,
  type ObstacleKind,
} from '../core/types';
import { AssetFactory } from '../entities/AssetFactory';
import type { PlayerAABB } from './PlayerController';

export interface ActiveObstacle {
  instanceId: number;
  kind: ObstacleKind;
  mesh: THREE.Group;
  lane: number;
  z: number;
  hitProcessed: boolean;
  dodgedCounted: boolean;
  extraRollSpeed: number;
}

const ALL_OBSTACLE_KINDS: ObstacleKind[] = [
  'mushroom_sm',
  'bush',
  'rock_sm',
  'log_fallen',
  'rock_lg',
  'branch_thorn',
  'boulder_rolling',
  'pit_hole',
  'thorn_trap',
];

/**
 * Manages object-pooled obstacles across all 3 categories (LIGHT, MEDIUM, HEAVY),
 * including active rolling boulder motion, single-processing collision flags,
 * and dodge counting.
 */
export class ObstacleManager {
  private static instance: ObstacleManager | null = null;

  public static getInstance(): ObstacleManager {
    if (!ObstacleManager.instance) {
      ObstacleManager.instance = new ObstacleManager();
    }
    return ObstacleManager.instance;
  }

  private group = new THREE.Group();
  private pools = new Map<ObstacleKind, ObjectPool<ActiveObstacle>>();
  private active: ActiveObstacle[] = [];
  private nextInstanceId = 1;
  private initialized = false;

  init(scene: THREE.Scene): void {
    if (this.initialized) return;
    this.initialized = true;
    scene.add(this.group);

    for (const kind of ALL_OBSTACLE_KINDS) {
      const pool = new ObjectPool<ActiveObstacle>(
        () => {
          const mesh = AssetFactory.createObstacleMesh(kind);
          mesh.visible = false;
          this.group.add(mesh);
          return {
            instanceId: 0,
            kind,
            mesh,
            lane: 1,
            z: -200,
            hitProcessed: false,
            dodgedCounted: false,
            extraRollSpeed: 0,
          };
        },
        kind === 'boulder_rolling' || kind === 'branch_thorn' ? 3 : 4,
        (obj) => {
          obj.mesh.visible = false;
          obj.hitProcessed = false;
          obj.dodgedCounted = false;
        }
      );
      this.pools.set(kind, pool);
    }
  }

  spawn(kind: ObstacleKind, lane: number, z: number): ActiveObstacle | null {
    const pool = this.pools.get(kind);
    if (!pool) return null;

    const item = pool.acquire();
    item.instanceId = this.nextInstanceId++;
    item.lane = lane;
    item.z = z;
    item.hitProcessed = false;
    item.dodgedCounted = false;
    item.extraRollSpeed = OBSTACLE_META[kind].isRolling ? 4.8 : 0;

    item.mesh.position.set(WORLD_CONSTANTS.LANE_POSITIONS[lane], 0, z);
    item.mesh.visible = true;
    this.active.push(item);
    return item;
  }

  update(dt: number, runSpeed: number, onDodge: () => void): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const obs = this.active[i];
      obs.z += (runSpeed + obs.extraRollSpeed) * dt;
      obs.mesh.position.z = obs.z;

      if (OBSTACLE_META[obs.kind].isRolling) {
        const spinner = obs.mesh.getObjectByName('boulderSpinner');
        if (spinner) {
          spinner.rotation.x += (runSpeed + obs.extraRollSpeed) * 0.9 * dt;
        }
      }

      if (!obs.dodgedCounted && !obs.hitProcessed && obs.z > 1.8) {
        obs.dodgedCounted = true;
        onDodge();
      }

      if (obs.z > 12) {
        this.pools.get(obs.kind)?.release(obs);
        this.active.splice(i, 1);
      }
    }
  }

  /**
   * Checks AABB intersection between player and obstacles.
   * Marks `hitProcessed = true` immediately so a single collision event
   * can NEVER apply damage repeatedly across consecutive frames.
   */
  checkCollision(playerBox: PlayerAABB): ActiveObstacle | null {
    for (const obs of this.active) {
      if (obs.hitProcessed) continue;
      const meta = OBSTACLE_META[obs.kind];
      const cx = WORLD_CONSTANTS.LANE_POSITIONS[obs.lane];
      const cz = obs.z;

      // Slight forgiving margin (0.88x) for great casual arcade feel
      const hw = meta.halfWidth * 0.86;
      const hd = meta.halfDepth * 0.86;

      const overlapX = playerBox.maxX > cx - hw && playerBox.minX < cx + hw;
      const overlapZ = playerBox.maxZ > cz - hd && playerBox.minZ < cz + hd;
      const overlapY = playerBox.maxY > meta.minY && playerBox.minY < meta.maxY;

      if (overlapX && overlapZ && overlapY) {
        obs.hitProcessed = true;
        return obs;
      }
    }
    return null;
  }

  releaseAll(): void {
    for (const obs of this.active) {
      this.pools.get(obs.kind)?.release(obs);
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

import * as THREE from 'three';
import {
  ENVIRONMENT_CONFIGS,
  WORLD_CONSTANTS,
  type EnvironmentId,
  type ObstacleKind,
} from '../core/types';
import { AssetFactory } from '../entities/AssetFactory';
import { CollectibleManager } from '../systems/CollectibleManager';
import { ObstacleManager } from '../systems/ObstacleManager';
import { ScoreManager } from '../systems/ScoreManager';

const LIGHT_KINDS: ObstacleKind[] = ['mushroom_sm', 'bush', 'rock_sm'];
const MEDIUM_KINDS: ObstacleKind[] = ['log_fallen', 'rock_lg', 'branch_thorn'];
const HEAVY_KINDS: ObstacleKind[] = ['boulder_rolling', 'pit_hole', 'thorn_trap'];

function pickOne<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Generates and recycles continuous forest track segments (zero runtime destruction!)
 * and spawns balanced, guaranteed-solvable waves of obstacles and collectibles
 * scaled dynamically with running distance.
 */
export class LevelGenerator {
  private static instance: LevelGenerator | null = null;

  public static getInstance(): LevelGenerator {
    if (!LevelGenerator.instance) {
      LevelGenerator.instance = new LevelGenerator();
    }
    return LevelGenerator.instance;
  }

  public readonly group = new THREE.Group();
  private segments: THREE.Group[] = [];
  private currentEnv: EnvironmentId = 'whispering_woods';
  private initialized = false;
  private spawnCooldown = 16;

  init(scene: THREE.Scene, envId: EnvironmentId): void {
    this.currentEnv = envId;
    if (!this.initialized) {
      this.initialized = true;
      scene.add(this.group);
    }
    this.rebuildSegments(envId);
  }

  setEnvironment(envId: EnvironmentId): void {
    if (this.currentEnv === envId && this.segments.length > 0) return;
    this.currentEnv = envId;
    this.rebuildSegments(envId);
  }

  private rebuildSegments(envId: EnvironmentId): void {
    for (const seg of this.segments) {
      this.group.remove(seg);
    }
    this.segments = [];

    const env = ENVIRONMENT_CONFIGS[envId];
    const pathTex = AssetFactory.getDirtPathTexture(
      '#' + env.pathColor.toString(16).padStart(6, '0'),
      '#' + env.pathBorderColor.toString(16).padStart(6, '0')
    );
    const grassTex = AssetFactory.getGrassTexture(
      '#' + env.groundColor.toString(16).padStart(6, '0'),
      '#' + env.foliageColors[0].toString(16).padStart(6, '0')
    );

    const pathMat = new THREE.MeshStandardMaterial({ map: pathTex, roughness: 0.92 });
    const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95 });
    const curbMat = new THREE.MeshStandardMaterial({ color: env.pathBorderColor, roughness: 0.9 });

    const segLen = WORLD_CONSTANTS.SEGMENT_LENGTH;
    const pathWidth = WORLD_CONSTANTS.LANE_WIDTH * 3 + 1.5;

    for (let i = 0; i < WORLD_CONSTANTS.VISIBLE_SEGMENTS; i++) {
      const seg = new THREE.Group();

      // Main 3-lane dirt road
      const road = new THREE.Mesh(new THREE.PlaneGeometry(pathWidth, segLen), pathMat);
      road.rotation.x = -Math.PI / 2;
      road.receiveShadow = true;
      seg.add(road);

      // Wide grassy shoulders stretching into soft fog
      for (const side of [-1, 1]) {
        const shoulder = new THREE.Mesh(new THREE.PlaneGeometry(38, segLen), grassMat);
        shoulder.rotation.x = -Math.PI / 2;
        shoulder.position.set(side * (pathWidth / 2 + 19), -0.02, 0);
        shoulder.receiveShadow = true;
        seg.add(shoulder);

        // Wooden low border logs marking track edges clearly
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, segLen), curbMat);
        curb.position.set(side * (pathWidth / 2 + 0.15), 0.14, 0);
        curb.receiveShadow = true;
        seg.add(curb);

        // Decorative trees along both sides (staggered density)
        const treeCount = 4;
        for (let t = 0; t < treeCount; t++) {
          const tz = -segLen / 2 + t * (segLen / treeCount) + (Math.random() - 0.5) * 2.4;
          const tx = side * (pathWidth / 2 + 2.8 + Math.random() * 8.5);
          const color = pickOne(env.foliageColors);
          const isPine = Math.random() > 0.35;
          const tree = AssetFactory.createStylizedTree(color, isPine, 0.85 + Math.random() * 0.55);
          tree.position.set(tx, 0, tz);
          seg.add(tree);
        }

        // Occasional cozy lantern post
        if (i % 2 === 0) {
          const lantern = AssetFactory.createLanternPost();
          lantern.position.set(side * (pathWidth / 2 + 1.0), 0, -segLen * 0.2);
          lantern.rotation.y = side > 0 ? Math.PI : 0;
          seg.add(lantern);
        }

        // Moonlit glade glowing crystals along edge!
        if (envId === 'crystal_glade') {
          const glowCrystal = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.45, 0),
            new THREE.MeshStandardMaterial({
              color: 0x5be3ff,
              emissive: 0x1aa2c7,
              emissiveIntensity: 0.9,
              roughness: 0.18,
            })
          );
          glowCrystal.position.set(side * (pathWidth / 2 + 2.0), 0.48, Math.random() * segLen - segLen / 2);
          glowCrystal.scale.set(0.8, 1.5, 0.8);
          seg.add(glowCrystal);
        }
      }

      seg.position.z = 10 - i * segLen;
      this.group.add(seg);
      this.segments.push(seg);
    }
  }

  resetForRun(obstacles: ObstacleManager, collectibles: CollectibleManager): void {
    obstacles.releaseAll();
    collectibles.releaseAll();
    this.spawnCooldown = 14;
    // Seed an inviting immediate trail of red berries + a single gentle obstacle ahead!
    collectibles.spawnLine(1, -18, 4, 2.4, 0.72, 'berry');
    collectibles.spawnLine(0, -30, 3, 2.5, 0.72, 'acorn');
    obstacles.spawn('bush', 1, -38);
    obstacles.spawn('log_fallen', 2, -52);
    collectibles.spawnJumpArc(2, -52, 'carrot');
    collectibles.spawnLine(0, -56, 3, 2.5, 0.72, 'mushroom');
  }

  update(
    dt: number,
    runSpeed: number,
    obstacles: ObstacleManager,
    collectibles: CollectibleManager,
    spawnEntities: boolean
  ): void {
    const segLen = WORLD_CONSTANTS.SEGMENT_LENGTH;
    const totalLen = segLen * this.segments.length;

    for (const seg of this.segments) {
      seg.position.z += runSpeed * dt;
      if (seg.position.z > segLen + 8) {
        seg.position.z -= totalLen;
      }
    }

    if (!spawnEntities) return;

    this.spawnCooldown -= runSpeed * dt;
    if (this.spawnCooldown <= 0) {
      const distance = ScoreManager.getInstance().getDistance();
      const difficulty = ScoreManager.computeDifficulty(distance);
      this.spawnWave(difficulty, obstacles, collectibles);
      // Spacing tightens gradually with difficulty while remaining fair at high speed
      this.spawnCooldown = THREE.MathUtils.lerp(22, 13.5, difficulty) + Math.random() * 4;
    }
  }

  /**
   * Spawns one fair wave across 3 lanes.
   * Guarantee: at least 1 lane is ALWAYS open or cleanly jumpable/slideable!
   */
  private spawnWave(
    difficulty: number,
    obstacles: ObstacleManager,
    collectibles: CollectibleManager
  ): void {
    const spawnZ = -112;
    const lanes = [0, 1, 2];
    const safeLane = lanes.splice(Math.floor(Math.random() * lanes.length), 1)[0];

    // Pick how many lanes get hazards (max 2, never all 3!)
    const doubleChance = 0.25 + difficulty * 0.55;
    const obstacleCount = Math.random() < doubleChance ? 2 : 1;

    for (let i = 0; i < obstacleCount; i++) {
      const lane = lanes.splice(Math.floor(Math.random() * lanes.length), 1)[0];
      const kind = this.chooseObstacleKind(difficulty);
      const zOffset = i * (Math.random() < 0.5 ? 0 : -4.2);
      obstacles.spawn(kind, lane, spawnZ + zOffset);

      // Put guiding collectible arc over jumpable obstacles occasionally!
      if (Math.random() < 0.35 && kind !== 'branch_thorn' && kind !== 'boulder_rolling') {
        collectibles.spawnJumpArc(lane, spawnZ + zOffset);
      }
    }

    // Populate the guaranteed safe lane with inviting collectible resources!
    const lineKind = Math.random() < 0.14 ? 'crystal' : collectibles.pickRandomResource();
    if (lineKind === 'crystal') {
      collectibles.spawn('crystal', safeLane, spawnZ, 0.92);
      collectibles.spawnLine(safeLane, spawnZ + 5, 2, 2.4, 0.72, 'berry');
    } else {
      collectibles.spawnLine(safeLane, spawnZ + 2, 3 + Math.floor(Math.random() * 2), 2.5, 0.72, lineKind);
    }
  }

  private chooseObstacleKind(difficulty: number): ObstacleKind {
    const r = Math.random();
    const heavyProb = 0.08 + difficulty * 0.24;
    const mediumProb = 0.32 + difficulty * 0.20;

    if (r < heavyProb) {
      return pickOne(HEAVY_KINDS);
    }
    if (r < heavyProb + mediumProb) {
      return pickOne(MEDIUM_KINDS);
    }
    return pickOne(LIGHT_KINDS);
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }
}

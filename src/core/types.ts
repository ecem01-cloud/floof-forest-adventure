/**
 * Shared types, enums, interfaces, and game balance constants
 * for FLOOF: Forest Adventure.
 */

export enum GameState {
  MENU = 'MENU',
  PLAYING = 'PLAYING',
  PAUSED = 'PAUSED',
  RESULTS = 'RESULTS',
  CAMP = 'CAMP',
}

export enum PlayerState {
  IDLE = 'IDLE',
  RUNNING = 'RUNNING',
  JUMPING = 'JUMPING',
  SLIDING = 'SLIDING',
  HURT = 'HURT',
  DEAD = 'DEAD',
  CAMP_IDLE = 'CAMP_IDLE',
}

export enum ObstacleCategory {
  LIGHT = 'LIGHT',
  MEDIUM = 'MEDIUM',
  HEAVY = 'HEAVY',
}

export type ObstacleKind =
  | 'mushroom_sm'
  | 'bush'
  | 'rock_sm'
  | 'log_fallen'
  | 'rock_lg'
  | 'branch_thorn'
  | 'boulder_rolling'
  | 'pit_hole'
  | 'thorn_trap';

export type ResourceKind =
  | 'berry'
  | 'acorn'
  | 'mushroom'
  | 'honey'
  | 'crystal'
  | 'carrot'
  | 'flower'
  | 'fruit';

export type AnimalId = 'bunny' | 'nutty' | 'prickle' | 'honey_bear';

export type CharacterId = 'floof' | AnimalId;

export type BuildingId = 'bakery' | 'squirrel_house' | 'garden' | 'picnic_area';

export type EnvironmentId = 'whispering_woods' | 'autumn_grove' | 'crystal_glade';

export type ResourceInventory = Record<ResourceKind, number>;

export const ALL_RESOURCES: ResourceKind[] = [
  'berry',
  'acorn',
  'mushroom',
  'honey',
  'crystal',
  'carrot',
  'flower',
  'fruit',
];

export const PRIMARY_RESOURCES: ResourceKind[] = [
  'berry',
  'acorn',
  'mushroom',
  'honey',
  'crystal',
];

export interface ResourceMeta {
  id: ResourceKind;
  name: string;
  shortName: string;
  color: string;
  emissive: string;
  goldValue: number;
  spawnWeight: number;
  isPrimary: boolean;
  icon: string;
}

export const RESOURCE_META: Record<ResourceKind, ResourceMeta> = {
  berry: {
    id: 'berry',
    name: 'Red Berries',
    shortName: 'Berries',
    color: '#e03e4d',
    emissive: '#6e141c',
    goldValue: 2,
    spawnWeight: 26,
    isPrimary: true,
    icon: '🍒',
  },
  acorn: {
    id: 'acorn',
    name: 'Acorns',
    shortName: 'Acorns',
    color: '#b07234',
    emissive: '#472a10',
    goldValue: 3,
    spawnWeight: 22,
    isPrimary: true,
    icon: '🌰',
  },
  mushroom: {
    id: 'mushroom',
    name: 'Mushrooms',
    shortName: 'Mush.',
    color: '#d9534f',
    emissive: '#591a19',
    goldValue: 4,
    spawnWeight: 18,
    isPrimary: true,
    icon: '🍄',
  },
  honey: {
    id: 'honey',
    name: 'Honey Jars',
    shortName: 'Honey',
    color: '#f2a922',
    emissive: '#754b06',
    goldValue: 6,
    spawnWeight: 12,
    isPrimary: true,
    icon: '🍯',
  },
  crystal: {
    id: 'crystal',
    name: 'Rare Crystals',
    shortName: 'Crystals',
    color: '#46c2e8',
    emissive: '#0e5873',
    goldValue: 18,
    spawnWeight: 5,
    isPrimary: true,
    icon: '💎',
  },
  carrot: {
    id: 'carrot',
    name: 'Carrots',
    shortName: 'Carrots',
    color: '#f27824',
    emissive: '#632805',
    goldValue: 3,
    spawnWeight: 12,
    isPrimary: false,
    icon: '🥕',
  },
  flower: {
    id: 'flower',
    name: 'Wild Flowers',
    shortName: 'Flowers',
    color: '#f08db4',
    emissive: '#692241',
    goldValue: 4,
    spawnWeight: 11,
    isPrimary: false,
    icon: '🌸',
  },
  fruit: {
    id: 'fruit',
    name: 'Forest Fruit',
    shortName: 'Fruit',
    color: '#ff9642',
    emissive: '#6b310a',
    goldValue: 5,
    spawnWeight: 11,
    isPrimary: false,
    icon: '🍑',
  },
};

export interface ObstacleMeta {
  kind: ObstacleKind;
  name: string;
  category: ObstacleCategory;
  hpDamage: number;
  itemLossMin: number;
  itemLossMax: number;
  itemLossPercent: number;
  /** Half-width in world units */
  halfWidth: number;
  /** Half-depth in world units */
  halfDepth: number;
  /** Minimum Y clearance (0 = ground level, >0 = overhead arch) */
  minY: number;
  /** Maximum Y height of hitbox */
  maxY: number;
  /** Whether the obstacle moves toward the player */
  isRolling: boolean;
  /** Whether the player can slide underneath */
  slideable: boolean;
  /** Whether the player can jump over */
  jumpable: boolean;
}

export const OBSTACLE_META: Record<ObstacleKind, ObstacleMeta> = {
  mushroom_sm: {
    kind: 'mushroom_sm',
    name: 'Small Mushroom',
    category: ObstacleCategory.LIGHT,
    hpDamage: 0,
    itemLossMin: 3,
    itemLossMax: 5,
    itemLossPercent: 0,
    halfWidth: 0.62,
    halfDepth: 0.55,
    minY: 0,
    maxY: 0.9,
    isRolling: false,
    slideable: false,
    jumpable: true,
  },
  bush: {
    kind: 'bush',
    name: 'Forest Bush',
    category: ObstacleCategory.LIGHT,
    hpDamage: 0,
    itemLossMin: 3,
    itemLossMax: 5,
    itemLossPercent: 0,
    halfWidth: 0.85,
    halfDepth: 0.62,
    minY: 0,
    maxY: 0.95,
    isRolling: false,
    slideable: false,
    jumpable: true,
  },
  rock_sm: {
    kind: 'rock_sm',
    name: 'Small Rock',
    category: ObstacleCategory.LIGHT,
    hpDamage: 0,
    itemLossMin: 3,
    itemLossMax: 5,
    itemLossPercent: 0,
    halfWidth: 0.72,
    halfDepth: 0.58,
    minY: 0,
    maxY: 0.82,
    isRolling: false,
    slideable: false,
    jumpable: true,
  },
  log_fallen: {
    kind: 'log_fallen',
    name: 'Fallen Log',
    category: ObstacleCategory.MEDIUM,
    hpDamage: 1,
    itemLossMin: 10,
    itemLossMax: 15,
    itemLossPercent: 0,
    halfWidth: 1.05,
    halfDepth: 0.52,
    minY: 0,
    maxY: 1.05,
    isRolling: false,
    slideable: false,
    jumpable: true,
  },
  rock_lg: {
    kind: 'rock_lg',
    name: 'Large Rock',
    category: ObstacleCategory.MEDIUM,
    hpDamage: 1,
    itemLossMin: 10,
    itemLossMax: 15,
    itemLossPercent: 0,
    halfWidth: 0.95,
    halfDepth: 0.78,
    minY: 0,
    maxY: 1.55,
    isRolling: false,
    slideable: false,
    jumpable: true,
  },
  branch_thorn: {
    kind: 'branch_thorn',
    name: 'Thorny Branch',
    category: ObstacleCategory.MEDIUM,
    hpDamage: 1,
    itemLossMin: 10,
    itemLossMax: 15,
    itemLossPercent: 0,
    halfWidth: 1.15,
    halfDepth: 0.45,
    minY: 0.92, // Player slides underneath (slide height = 0.72 < 0.92)
    maxY: 2.35,
    isRolling: false,
    slideable: true,
    jumpable: false,
  },
  boulder_rolling: {
    kind: 'boulder_rolling',
    name: 'Rolling Boulder',
    category: ObstacleCategory.HEAVY,
    hpDamage: 2,
    itemLossMin: 0,
    itemLossMax: 0,
    itemLossPercent: 0.3,
    halfWidth: 0.92,
    halfDepth: 0.92,
    minY: 0,
    maxY: 1.75,
    isRolling: true,
    slideable: false,
    jumpable: true,
  },
  pit_hole: {
    kind: 'pit_hole',
    name: 'Deep Hole',
    category: ObstacleCategory.HEAVY,
    hpDamage: 2,
    itemLossMin: 0,
    itemLossMax: 0,
    itemLossPercent: 0.3,
    halfWidth: 1.0,
    halfDepth: 0.95,
    minY: 0,
    maxY: 0.45,
    isRolling: false,
    slideable: false,
    jumpable: true,
  },
  thorn_trap: {
    kind: 'thorn_trap',
    name: 'Thorn Trap',
    category: ObstacleCategory.HEAVY,
    hpDamage: 2,
    itemLossMin: 0,
    itemLossMax: 0,
    itemLossPercent: 0.3,
    halfWidth: 0.92,
    halfDepth: 0.72,
    minY: 0,
    maxY: 0.88,
    isRolling: false,
    slideable: false,
    jumpable: true,
  },
};

export interface BackpackLevelConfig {
  level: number;
  capacity: number;
  goldCost: number;
  campPointCost: number;
  label: string;
}

export const BACKPACK_LEVELS: BackpackLevelConfig[] = [
  { level: 1, capacity: 30, goldCost: 0, campPointCost: 0, label: 'Leaf Satchel' },
  { level: 2, capacity: 50, goldCost: 110, campPointCost: 25, label: 'Explorer Pack' },
  { level: 3, capacity: 75, goldCost: 260, campPointCost: 70, label: 'Ranger Rucksack' },
  { level: 4, capacity: 110, goldCost: 500, campPointCost: 150, label: 'Master Woodland Pack' },
];

export interface AnimalConfig {
  id: AnimalId;
  name: string;
  species: string;
  buildingId: BuildingId;
  locationLabel: string;
  requestedResources: ResourceKind[];
  description: string;
  accentColor: string;
  campPosition: [number, number, number];
  campRotationY: number;
}

export const ANIMAL_CONFIGS: Record<AnimalId, AnimalConfig> = {
  bunny: {
    id: 'bunny',
    name: 'Bunny',
    species: 'Rabbit',
    buildingId: 'bakery',
    locationLabel: 'Bakery',
    requestedResources: ['berry', 'carrot'],
    description: 'Bakes warm berry tarts and carrot loaves for the forest camp.',
    accentColor: '#f28b9a',
    campPosition: [-5.6, 0, -3.2],
    campRotationY: 0.85,
  },
  nutty: {
    id: 'nutty',
    name: 'Nutty',
    species: 'Squirrel',
    buildingId: 'squirrel_house',
    locationLabel: 'Squirrel House',
    requestedResources: ['acorn'],
    description: 'Stores toasted acorns high inside the cozy cedar treehouse.',
    accentColor: '#d98a42',
    campPosition: [5.4, 0, -3.6],
    campRotationY: -0.78,
  },
  prickle: {
    id: 'prickle',
    name: 'Prickle',
    species: 'Hedgehog',
    buildingId: 'garden',
    locationLabel: 'Garden',
    requestedResources: ['mushroom', 'flower'],
    description: 'Tends glowing mushroom beds and wildflower borders.',
    accentColor: '#8d75b8',
    campPosition: [-5.4, 0, 3.3],
    campRotationY: 2.25,
  },
  honey_bear: {
    id: 'honey_bear',
    name: 'Honey',
    species: 'Bear',
    buildingId: 'picnic_area',
    locationLabel: 'Picnic Area',
    requestedResources: ['honey', 'fruit'],
    description: 'Hosts sunny woodland picnics with sweet honey jars and fresh fruit.',
    accentColor: '#e6a82e',
    campPosition: [5.2, 0, 3.1],
    campRotationY: -2.2,
  },
};

export interface BuildingConfig {
  id: BuildingId;
  name: string;
  ownerId: AnimalId;
  maxLevel: number;
  baseUnlocked: boolean;
  /** Cost to reach level 1, 2, 3 (index = targetLevel - 1) */
  goldCosts: number[];
  campPointCosts: number[];
  perks: string[];
  campPosition: [number, number, number];
}

export const BUILDING_CONFIGS: Record<BuildingId, BuildingConfig> = {
  bakery: {
    id: 'bakery',
    name: 'Woodland Bakery',
    ownerId: 'bunny',
    maxLevel: 3,
    baseUnlocked: true,
    goldCosts: [0, 90, 210],
    campPointCosts: [0, 20, 55],
    perks: ['Warm Hearth Unlocked', '+25% Bunny Order Rewards', 'Golden Oven (+50% Rewards & Chimney Smoke)'],
    campPosition: [-7.8, 0, -5.2],
  },
  squirrel_house: {
    id: 'squirrel_house',
    name: 'Squirrel House',
    ownerId: 'nutty',
    maxLevel: 3,
    baseUnlocked: true,
    goldCosts: [0, 95, 220],
    campPointCosts: [0, 22, 60],
    perks: ['Treehouse Loft Unlocked', '+25% Nutty Order Rewards', 'Acorn Belfry (+50% Rewards & Lanterns)'],
    campPosition: [7.6, 0, -5.5],
  },
  garden: {
    id: 'garden',
    name: 'Mushroom Garden',
    ownerId: 'prickle',
    maxLevel: 3,
    baseUnlocked: false,
    goldCosts: [75, 160, 300],
    campPointCosts: [15, 40, 85],
    perks: ['Restores Flower Beds (+15% Rewards)', 'Glowing Lantern Trellis (+35% Rewards)', 'Botanical Sanctuary (+60% Rewards)'],
    campPosition: [-7.6, 0, 5.2],
  },
  picnic_area: {
    id: 'picnic_area',
    name: 'Sunny Picnic Area',
    ownerId: 'honey_bear',
    maxLevel: 3,
    baseUnlocked: false,
    goldCosts: [90, 190, 340],
    campPointCosts: [20, 48, 95],
    perks: ['Checkered Blanket & Basket (+15% Rewards)', 'Timber Pergola & Bunting (+35% Rewards)', 'Feast Pavilion (+60% Rewards)'],
    campPosition: [7.4, 0, 5.0],
  },
};

export interface CharacterConfig {
  id: CharacterId;
  name: string;
  species: string;
  goldCost: number;
  campPointCost: number;
  trait: string;
  color: string;
}

export const CHARACTER_CONFIGS: Record<CharacterId, CharacterConfig> = {
  floof: {
    id: 'floof',
    name: 'Floof',
    species: 'Red Panda',
    goldCost: 0,
    campPointCost: 0,
    trait: 'Balanced explorer with fluffy striped tail.',
    color: '#d9632b',
  },
  bunny: {
    id: 'bunny',
    name: 'Bunny',
    species: 'Rabbit',
    goldCost: 140,
    campPointCost: 35,
    trait: 'Nimble ears & cheerful springy jump arc.',
    color: '#f2e8df',
  },
  nutty: {
    id: 'nutty',
    name: 'Nutty',
    species: 'Squirrel',
    goldCost: 220,
    campPointCost: 60,
    trait: 'Quick paw steps and bushy curved tail.',
    color: '#b86c32',
  },
  prickle: {
    id: 'prickle',
    name: 'Prickle',
    species: 'Hedgehog',
    goldCost: 310,
    campPointCost: 90,
    trait: 'Sturdy woodland scout with soft spines.',
    color: '#7a5c4b',
  },
  honey_bear: {
    id: 'honey_bear',
    name: 'Honey',
    species: 'Bear',
    goldCost: 420,
    campPointCost: 125,
    trait: 'Cozy powerhouse who loves forest honey.',
    color: '#9c6228',
  },
};

export interface EnvironmentConfig {
  id: EnvironmentId;
  name: string;
  subtitle: string;
  goldCost: number;
  campPointCost: number;
  skyTop: number;
  skyBottom: number;
  fogColor: number;
  fogDensity: number;
  groundColor: number;
  pathColor: number;
  pathBorderColor: number;
  foliageColors: number[];
  ambientColor: number;
  ambientIntensity: number;
  sunColor: number;
  sunIntensity: number;
  accentParticleColor: number;
  goldMultiplier: number;
}

export const ENVIRONMENT_CONFIGS: Record<EnvironmentId, EnvironmentConfig> = {
  whispering_woods: {
    id: 'whispering_woods',
    name: 'Whispering Woods',
    subtitle: 'Sunlit emerald pines & berry trails',
    goldCost: 0,
    campPointCost: 0,
    skyTop: 0x6ec6e8,
    skyBottom: 0xdff5df,
    fogColor: 0xcce8cf,
    fogDensity: 0.0115,
    groundColor: 0x5da14c,
    pathColor: 0xc89d6c,
    pathBorderColor: 0x8d6c45,
    foliageColors: [0x3c8f40, 0x54a848, 0x2f7539, 0x73b84f],
    ambientColor: 0xfff5e0,
    ambientIntensity: 0.78,
    sunColor: 0xfff0c2,
    sunIntensity: 1.55,
    accentParticleColor: 0xfff3a1,
    goldMultiplier: 1.0,
  },
  autumn_grove: {
    id: 'autumn_grove',
    name: 'Amber Autumn Grove',
    subtitle: 'Golden maples & crisp harvest air (+25% Gold)',
    goldCost: 180,
    campPointCost: 45,
    skyTop: 0xe39e68,
    skyBottom: 0xfce6bd,
    fogColor: 0xf2cfa0,
    fogDensity: 0.012,
    groundColor: 0xa1833a,
    pathColor: 0xb88454,
    pathBorderColor: 0x7a4f2c,
    foliageColors: [0xd96b27, 0xe89b2d, 0xb8422a, 0xc7a338],
    ambientColor: 0xffe4c4,
    ambientIntensity: 0.78,
    sunColor: 0xffc885,
    sunIntensity: 1.6,
    accentParticleColor: 0xffa64d,
    goldMultiplier: 1.25,
  },
  crystal_glade: {
    id: 'crystal_glade',
    name: 'Moonlit Crystal Glade',
    subtitle: 'Glowing mushrooms & twilight fireflies (+50% Gold)',
    goldCost: 340,
    campPointCost: 95,
    skyTop: 0x1a3454,
    skyBottom: 0x457c8a,
    fogColor: 0x285164,
    fogDensity: 0.0125,
    groundColor: 0x2d6b66,
    pathColor: 0x6f7f8c,
    pathBorderColor: 0x415666,
    foliageColors: [0x2f8c8a, 0x3b6ea5, 0x42b3a5, 0x2a5f6b],
    ambientColor: 0x99d8f0,
    ambientIntensity: 0.68,
    sunColor: 0xbceeff,
    sunIntensity: 1.35,
    accentParticleColor: 0x7cf0ff,
    goldMultiplier: 1.5,
  },
};

export interface DeliveryOrder {
  id: string;
  animalId: AnimalId;
  requirements: Partial<ResourceInventory>;
  goldReward: number;
  campPointReward: number;
  completedCount: number;
}

export interface RunSummary {
  distance: number;
  bestDistance: number;
  isNewBest: boolean;
  elapsedSeconds: number;
  collectedBeforeLoss: number;
  itemsLost: number;
  itemsBanked: number;
  bankedBreakdown: ResourceInventory;
  goldFromRun: number;
  obstaclesDodged: number;
  collisionsCount: number;
  environmentId: EnvironmentId;
  endedByDeath: boolean;
  maxSpeedReached: number;
}

export interface SaveData {
  version: number;
  gold: number;
  campPoints: number;
  bestDistance: number;
  totalRuns: number;
  totalDeliveries: number;
  backpackLevel: number;
  storage: ResourceInventory;
  buildingLevels: Record<BuildingId, number>;
  unlockedCharacters: CharacterId[];
  selectedCharacter: CharacterId;
  unlockedEnvironments: EnvironmentId[];
  selectedEnvironment: EnvironmentId;
  activeOrders: Record<AnimalId, DeliveryOrder>;
  muted: boolean;
}

export const WORLD_CONSTANTS = {
  LANE_WIDTH: 2.8,
  LANE_POSITIONS: [-2.8, 0, 2.8] as readonly number[],
  BASE_SPEED: 13.5,
  MAX_SPEED: 30.0,
  SPEED_RAMP_DISTANCE: 850,
  SEGMENT_LENGTH: 20,
  VISIBLE_SEGMENTS: 9,
  JUMP_VELOCITY: 12.6,
  GRAVITY: 32.0,
  SLIDE_DURATION: 0.68,
  LANE_SWITCH_SPEED: 14.5,
  PLAYER_HALF_WIDTH: 0.42,
  PLAYER_HALF_DEPTH: 0.42,
  PLAYER_HEIGHT_STAND: 1.5,
  PLAYER_HEIGHT_SLIDE: 0.72,
  MAX_HEALTH: 3,
  INVULN_DURATION: 1.15,
};

export function createEmptyInventory(): ResourceInventory {
  return {
    berry: 0,
    acorn: 0,
    mushroom: 0,
    honey: 0,
    crystal: 0,
    carrot: 0,
    flower: 0,
    fruit: 0,
  };
}

export function sumInventory(inv: ResourceInventory): number {
  let total = 0;
  for (const key of ALL_RESOURCES) {
    total += inv[key] || 0;
  }
  return total;
}

export interface CollisionEventPayload {
  kind: ObstacleKind;
  name: string;
  category: ObstacleCategory;
  hpLost: number;
  itemsLost: number;
  lane: number;
  worldZ: number;
}

export interface CollectEventPayload {
  kind: ResourceKind;
  amount: number;
  totalItems: number;
  capacity: number;
  combo: number;
}

export interface PerformanceSnapshot {
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  activeObstacles: number;
  pooledObstacles: number;
  activeCollectibles: number;
  pooledCollectibles: number;
  poolReuseHits: number;
  poolAllocations: number;
  jsHeapMB: number | null;
}

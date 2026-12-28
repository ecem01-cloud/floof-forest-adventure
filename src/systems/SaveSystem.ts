import {
  ALL_RESOURCES,
  ANIMAL_CONFIGS,
  BUILDING_CONFIGS,
  createEmptyInventory,
  type AnimalId,
  type BuildingId,
  type DeliveryOrder,
  type SaveData,
} from '../core/types';

export const SAVE_STORAGE_KEY = 'floof_forest_adventure_v1';
const CURRENT_SAVE_VERSION = 1;

/**
 * Generates an initial fair delivery order for the given animal.
 */
export function createDefaultOrder(animalId: AnimalId, completedCount = 0): DeliveryOrder {
  const tier = Math.min(5, Math.floor(completedCount / 2));
  const scale = 1 + tier * 0.45;
  const cfg = ANIMAL_CONFIGS[animalId];
  const requirements: DeliveryOrder['requirements'] = {};

  if (animalId === 'bunny') {
    requirements.berry = Math.round(5 * scale);
    requirements.carrot = Math.round(3 * scale);
  } else if (animalId === 'nutty') {
    requirements.acorn = Math.round(6 * scale);
  } else if (animalId === 'prickle') {
    requirements.mushroom = Math.round(4 * scale);
    requirements.flower = Math.round(3 * scale);
  } else {
    requirements.honey = Math.round(3 * scale);
    requirements.fruit = Math.round(3 * scale);
  }

  let totalReq = 0;
  for (const k of ALL_RESOURCES) {
    totalReq += requirements[k] ?? 0;
  }

  return {
    id: `${animalId}_order_${completedCount + 1}`,
    animalId,
    requirements,
    goldReward: Math.round((32 + totalReq * 7) * (cfg ? 1 : 1)),
    campPointReward: Math.round(14 + totalReq * 2.2),
    completedCount,
  };
}

export function createDefaultSaveData(): SaveData {
  return {
    version: CURRENT_SAVE_VERSION,
    gold: 60, // Small starter coin pouch so players feel welcomed in camp
    campPoints: 10,
    bestDistance: 0,
    totalRuns: 0,
    totalDeliveries: 0,
    backpackLevel: 1,
    storage: {
      ...createEmptyInventory(),
      berry: 3,
      acorn: 2,
      carrot: 1,
    },
    buildingLevels: {
      bakery: BUILDING_CONFIGS.bakery.baseUnlocked ? 1 : 0,
      squirrel_house: BUILDING_CONFIGS.squirrel_house.baseUnlocked ? 1 : 0,
      garden: BUILDING_CONFIGS.garden.baseUnlocked ? 1 : 0,
      picnic_area: BUILDING_CONFIGS.picnic_area.baseUnlocked ? 1 : 0,
    },
    unlockedCharacters: ['floof'],
    selectedCharacter: 'floof',
    unlockedEnvironments: ['whispering_woods'],
    selectedEnvironment: 'whispering_woods',
    activeOrders: {
      bunny: createDefaultOrder('bunny', 0),
      nutty: createDefaultOrder('nutty', 0),
      prickle: createDefaultOrder('prickle', 0),
      honey_bear: createDefaultOrder('honey_bear', 0),
    },
    muted: false,
  };
}

/**
 * Versioned localStorage persistence manager with corruption recovery
 * and storage adapter injection for headless unit testing.
 */
export class SaveSystem {
  private static instance: SaveSystem | null = null;

  public static getInstance(): SaveSystem {
    if (!SaveSystem.instance) {
      SaveSystem.instance = new SaveSystem();
    }
    return SaveSystem.instance;
  }

  private storageBackend: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null = null;

  constructor(backend?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {
    if (backend) {
      this.storageBackend = backend;
    } else if (typeof window !== 'undefined' && window.localStorage) {
      this.storageBackend = window.localStorage;
    }
  }

  load(): SaveData {
    const defaults = createDefaultSaveData();
    if (!this.storageBackend) return defaults;

    try {
      const raw = this.storageBackend.getItem(SAVE_STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      if (!parsed || typeof parsed !== 'object') return defaults;

      const mergedStorage = createEmptyInventory();
      for (const key of ALL_RESOURCES) {
        const val = parsed.storage?.[key];
        mergedStorage[key] = typeof val === 'number' && Number.isFinite(val) && val >= 0
          ? Math.floor(val)
          : defaults.storage[key];
      }

      const buildingIds: BuildingId[] = ['bakery', 'squirrel_house', 'garden', 'picnic_area'];
      const mergedBuildings = { ...defaults.buildingLevels };
      for (const bid of buildingIds) {
        const val = parsed.buildingLevels?.[bid];
        if (typeof val === 'number' && Number.isFinite(val)) {
          mergedBuildings[bid] = Math.max(0, Math.min(BUILDING_CONFIGS[bid].maxLevel, Math.floor(val)));
        }
      }

      const animalIds: AnimalId[] = ['bunny', 'nutty', 'prickle', 'honey_bear'];
      const mergedOrders = { ...defaults.activeOrders };
      for (const aid of animalIds) {
        const ord = parsed.activeOrders?.[aid];
        if (ord && ord.requirements && typeof ord.goldReward === 'number') {
          mergedOrders[aid] = ord;
        }
      }

      const unlockedChars = Array.isArray(parsed.unlockedCharacters) && parsed.unlockedCharacters.length > 0
        ? Array.from(new Set(['floof', ...parsed.unlockedCharacters]))
        : defaults.unlockedCharacters;

      const unlockedEnvs = Array.isArray(parsed.unlockedEnvironments) && parsed.unlockedEnvironments.length > 0
        ? Array.from(new Set(['whispering_woods', ...parsed.unlockedEnvironments]))
        : defaults.unlockedEnvironments;

      return {
        version: CURRENT_SAVE_VERSION,
        gold: typeof parsed.gold === 'number' && Number.isFinite(parsed.gold) ? Math.max(0, Math.floor(parsed.gold)) : defaults.gold,
        campPoints: typeof parsed.campPoints === 'number' && Number.isFinite(parsed.campPoints) ? Math.max(0, Math.floor(parsed.campPoints)) : defaults.campPoints,
        bestDistance: typeof parsed.bestDistance === 'number' && Number.isFinite(parsed.bestDistance) ? Math.max(0, Math.floor(parsed.bestDistance)) : 0,
        totalRuns: typeof parsed.totalRuns === 'number' && Number.isFinite(parsed.totalRuns) ? Math.max(0, Math.floor(parsed.totalRuns)) : 0,
        totalDeliveries: typeof parsed.totalDeliveries === 'number' && Number.isFinite(parsed.totalDeliveries) ? Math.max(0, Math.floor(parsed.totalDeliveries)) : 0,
        backpackLevel: typeof parsed.backpackLevel === 'number' ? Math.max(1, Math.min(4, Math.floor(parsed.backpackLevel))) : 1,
        storage: mergedStorage,
        buildingLevels: mergedBuildings,
        unlockedCharacters: unlockedChars as SaveData['unlockedCharacters'],
        selectedCharacter: parsed.selectedCharacter && unlockedChars.includes(parsed.selectedCharacter)
          ? parsed.selectedCharacter
          : 'floof',
        unlockedEnvironments: unlockedEnvs as SaveData['unlockedEnvironments'],
        selectedEnvironment: parsed.selectedEnvironment && unlockedEnvs.includes(parsed.selectedEnvironment)
          ? parsed.selectedEnvironment
          : 'whispering_woods',
        activeOrders: mergedOrders,
        muted: Boolean(parsed.muted),
      };
    } catch {
      return defaults;
    }
  }

  save(data: SaveData): boolean {
    if (!this.storageBackend) return false;
    try {
      const payload: SaveData = { ...data, version: CURRENT_SAVE_VERSION };
      this.storageBackend.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  clear(): void {
    if (!this.storageBackend) return;
    try {
      this.storageBackend.removeItem(SAVE_STORAGE_KEY);
    } catch {
      // Ignore storage access errors in restricted modes
    }
  }
}

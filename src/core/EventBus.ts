import type {
  AnimalId,
  BuildingId,
  CharacterId,
  CollectEventPayload,
  CollisionEventPayload,
  DeliveryOrder,
  EnvironmentId,
  GameState,
  PlayerState,
  ResourceInventory,
  RunSummary,
} from './types';

export interface GameEventMap {
  'game:stateChanged': { prev: GameState; next: GameState };
  'player:stateChanged': { prev: PlayerState; next: PlayerState };
  'player:laneChanged': { lane: number };
  'player:jumped': void;
  'player:slid': void;
  'health:changed': { current: number; max: number; delta: number };
  'health:depleted': void;
  'backpack:changed': {
    items: ResourceInventory;
    total: number;
    capacity: number;
    ratio: number;
  };
  'backpack:full': void;
  'collectible:collected': CollectEventPayload;
  'obstacle:hit': CollisionEventPayload;
  'obstacle:dodged': { count: number };
  'score:updated': {
    distance: number;
    bestDistance: number;
    speed: number;
    goldBonus: number;
    combo: number;
  };
  'run:ended': RunSummary;
  'camp:updated': {
    gold: number;
    campPoints: number;
    storage: ResourceInventory;
    buildingLevels: Record<BuildingId, number>;
    backpackLevel: number;
    unlockedCharacters: CharacterId[];
    selectedCharacter: CharacterId;
    unlockedEnvironments: EnvironmentId[];
    selectedEnvironment: EnvironmentId;
    activeOrders: Record<AnimalId, DeliveryOrder>;
  };
  'delivery:completed': {
    animalId: AnimalId;
    goldEarned: number;
    campPointsEarned: number;
    newOrder: DeliveryOrder;
  };
  'camp:distributionStarted': { totalItems: number };
  'camp:distributionFinished': { deliveriesCompleted: number; goldEarned: number; cpEarned: number };
  'toast': { message: string; tone: 'info' | 'success' | 'warn' | 'danger' };
  'audio:muteChanged': { muted: boolean };
  'input:action': { action: 'left' | 'right' | 'jump' | 'slide' | 'pause' };
}

type Listener<T> = (payload: T) => void;

/**
 * Strongly-typed Observer / Publish-Subscribe event bus
 * used to decouple simulation systems from UI, audio, and visuals.
 */
export class EventBus {
  private listeners = new Map<keyof GameEventMap, Set<Listener<unknown>>>();

  on<K extends keyof GameEventMap>(event: K, listener: Listener<GameEventMap[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as Listener<unknown>);
    return () => this.off(event, listener);
  }

  off<K extends keyof GameEventMap>(event: K, listener: Listener<GameEventMap[K]>): void {
    const set = this.listeners.get(event);
    if (set) {
      set.delete(listener as Listener<unknown>);
    }
  }

  emit<K extends keyof GameEventMap>(
    event: K,
    ...args: GameEventMap[K] extends void ? [] : [GameEventMap[K]]
  ): void {
    const set = this.listeners.get(event);
    if (!set) return;
    const payload = args[0];
    for (const listener of Array.from(set)) {
      listener(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}

export const gameEvents = new EventBus();

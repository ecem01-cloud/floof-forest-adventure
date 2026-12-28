import { gameEvents } from '../core/EventBus';
import {
  ALL_RESOURCES,
  ANIMAL_CONFIGS,
  type AnimalId,
  type DeliveryOrder,
} from '../core/types';
import { BackpackSystem } from '../systems/BackpackSystem';
import { createDefaultOrder } from '../systems/SaveSystem';

export interface DeliveryResult {
  success: boolean;
  reason?: string;
  goldEarned: number;
  campPointsEarned: number;
  newOrder?: DeliveryOrder;
}

/**
 * Manages the four forest camp animals (Bunny, Nutty, Prickle, Honey),
 * validates their delivery requests against camp storage, computes
 * building-boosted rewards, and issues progressive follow-up orders.
 */
export class AnimalDeliverySystem {
  private static instance: AnimalDeliverySystem | null = null;

  public static getInstance(): AnimalDeliverySystem {
    if (!AnimalDeliverySystem.instance) {
      AnimalDeliverySystem.instance = new AnimalDeliverySystem();
    }
    return AnimalDeliverySystem.instance;
  }

  private orders: Record<AnimalId, DeliveryOrder> = {
    bunny: createDefaultOrder('bunny', 0),
    nutty: createDefaultOrder('nutty', 0),
    prickle: createDefaultOrder('prickle', 0),
    honey_bear: createDefaultOrder('honey_bear', 0),
  };

  loadOrders(orders: Record<AnimalId, DeliveryOrder>): void {
    this.orders = {
      bunny: { ...orders.bunny, requirements: { ...orders.bunny.requirements } },
      nutty: { ...orders.nutty, requirements: { ...orders.nutty.requirements } },
      prickle: { ...orders.prickle, requirements: { ...orders.prickle.requirements } },
      honey_bear: { ...orders.honey_bear, requirements: { ...orders.honey_bear.requirements } },
    };
  }

  getAllOrders(): Record<AnimalId, DeliveryOrder> {
    return {
      bunny: { ...this.orders.bunny, requirements: { ...this.orders.bunny.requirements } },
      nutty: { ...this.orders.nutty, requirements: { ...this.orders.nutty.requirements } },
      prickle: { ...this.orders.prickle, requirements: { ...this.orders.prickle.requirements } },
      honey_bear: { ...this.orders.honey_bear, requirements: { ...this.orders.honey_bear.requirements } },
    };
  }

  getOrder(animalId: AnimalId): DeliveryOrder {
    const o = this.orders[animalId];
    return { ...o, requirements: { ...o.requirements } };
  }

  /**
   * Reward multiplier based on the animal's associated building level.
   * Lv0 (unbuilt foundation): 1.0x
   * Lv1: 1.15x
   * Lv2: 1.35x
   * Lv3: 1.60x
   */
  public static computeBuildingMultiplier(buildingLevel: number): number {
    if (buildingLevel >= 3) return 1.6;
    if (buildingLevel === 2) return 1.35;
    if (buildingLevel === 1) return 1.15;
    return 1.0;
  }

  canFulfill(animalId: AnimalId, backpack: BackpackSystem): boolean {
    const order = this.orders[animalId];
    return backpack.hasStorageItems(order.requirements);
  }

  getOrderProgress(animalId: AnimalId, backpack: BackpackSystem): {
    have: number;
    need: number;
    ratio: number;
  } {
    const storage = backpack.getStorageItems();
    const order = this.orders[animalId];
    let have = 0;
    let need = 0;
    for (const k of ALL_RESOURCES) {
      const req = order.requirements[k] ?? 0;
      if (req > 0) {
        need += req;
        have += Math.min(req, storage[k] ?? 0);
      }
    }
    return {
      have,
      need,
      ratio: need > 0 ? have / need : 1,
    };
  }

  completeDelivery(
    animalId: AnimalId,
    backpack: BackpackSystem,
    buildingLevel: number
  ): DeliveryResult {
    const order = this.orders[animalId];
    if (!backpack.hasStorageItems(order.requirements)) {
      return {
        success: false,
        reason: `Not enough items for ${ANIMAL_CONFIGS[animalId].name}'s order yet.`,
        goldEarned: 0,
        campPointsEarned: 0,
      };
    }

    const consumed = backpack.consumeStorageItems(order.requirements);
    if (!consumed) {
      return {
        success: false,
        reason: 'Could not consume required items from storage.',
        goldEarned: 0,
        campPointsEarned: 0,
      };
    }

    const mult = AnimalDeliverySystem.computeBuildingMultiplier(buildingLevel);
    const goldEarned = Math.round(order.goldReward * mult);
    const campPointsEarned = Math.round(order.campPointReward * mult);
    const newOrder = createDefaultOrder(animalId, order.completedCount + 1);
    this.orders[animalId] = newOrder;

    gameEvents.emit('delivery:completed', {
      animalId,
      goldEarned,
      campPointsEarned,
      newOrder,
    });

    return {
      success: true,
      goldEarned,
      campPointsEarned,
      newOrder,
    };
  }
}

import assert from 'node:assert/strict';
import { EventBus, gameEvents } from '../src/core/EventBus.ts';
import { ObjectPool } from '../src/core/ObjectPool.ts';
import {
  ANIMAL_CONFIGS,
  BACKPACK_LEVELS,
  OBSTACLE_META,
  ObstacleCategory,
  PRIMARY_RESOURCES,
  WORLD_CONSTANTS,
} from '../src/core/types.ts';
import { HealthSystem } from '../src/systems/HealthSystem.ts';
import { BackpackSystem } from '../src/systems/BackpackSystem.ts';
import { ScoreManager } from '../src/systems/ScoreManager.ts';
import { SaveSystem, createDefaultSaveData, SAVE_STORAGE_KEY } from '../src/systems/SaveSystem.ts';
import { AnimalDeliverySystem } from '../src/camp/AnimalDeliverySystem.ts';

interface TestResult {
  id: string;
  name: string;
  passed: boolean;
  detail: string;
}

const results: TestResult[] = [];

function test(id: string, name: string, fn: () => string | void): void {
  gameEvents.clear();
  try {
    const detail = fn() || 'OK';
    results.push({ id, name, passed: true, detail });
    console.log(`PASS [${id}] ${name} — ${detail}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    results.push({ id, name, passed: false, detail: msg });
    console.error(`FAIL [${id}] ${name} — ${msg}`);
    process.exitCode = 1;
  }
}

// 1. HealthSystem
test('TC-01', 'HealthSystem starts at 3 HP and blocks double-damage during i-frames', () => {
  const hs = new HealthSystem();
  hs.reset();
  assert.equal(hs.hp, 3);
  assert.equal(hs.isAlive, true);
  let depletedFired = false;
  gameEvents.on('health:depleted', () => {
    depletedFired = true;
  });

  const lost1 = hs.applyDamage(1);
  assert.equal(lost1, 1);
  assert.equal(hs.hp, 2);
  // Second hit inside invulnerability window MUST do 0 damage
  const lostDuringIframe = hs.applyDamage(2);
  assert.equal(lostDuringIframe, 0);
  assert.equal(hs.hp, 2);

  // Advance past invulnerability window and deplete HP
  hs.update(WORLD_CONSTANTS.INVULN_DURATION + 0.05);
  const lost2 = hs.applyDamage(2);
  assert.equal(lost2, 2);
  assert.equal(hs.hp, 0);
  assert.equal(hs.isAlive, false);
  assert.equal(depletedFired, true);
  return '3→2 (iframe blocked)→0 HP, health:depleted emitted';
});

// 2. BackpackSystem capacities
test('TC-02', 'BackpackSystem enforces exact upgrade capacities (30/50/75/110)', () => {
  const bp = new BackpackSystem();
  const expected = [30, 50, 75, 110];
  for (let lv = 1; lv <= 4; lv++) {
    bp.setLevel(lv);
    bp.resetRun();
    assert.equal(bp.getCapacity(), expected[lv - 1]);
    assert.equal(BACKPACK_LEVELS[lv - 1].capacity, expected[lv - 1]);

    // Try adding more than capacity
    const added = bp.addItem('berry', expected[lv - 1] + 17);
    assert.equal(added, expected[lv - 1]);
    assert.equal(bp.getTotalCount(), expected[lv - 1]);
    assert.equal(bp.isFull(), true);

    // Extra collection must be rejected
    assert.equal(bp.addItem('crystal', 1), 0);
  }
  return 'All 4 tiers enforced: 30, 50, 75, 110';
});

// 3. Resource loss calculations
test('TC-03', 'Obstacle resource loss ranges match LIGHT (3-5), MEDIUM (10-15), HEAVY (30%)', () => {
  const bp = new BackpackSystem();
  bp.setLevel(2); // 50 capacity
  bp.resetRun();
  bp.addItem('berry', 20);
  bp.addItem('acorn', 20);
  bp.addItem('mushroom', 10);
  assert.equal(bp.getTotalCount(), 50);

  // LIGHT: rng=0 -> min (3), rng=0.999 -> max (5)
  const lightMin = bp.removeRandomRange(
    OBSTACLE_META.bush.itemLossMin,
    OBSTACLE_META.bush.itemLossMax,
    () => 0
  );
  assert.equal(lightMin, 3);
  const lightMax = bp.removeRandomRange(
    OBSTACLE_META.rock_sm.itemLossMin,
    OBSTACLE_META.rock_sm.itemLossMax,
    () => 0.999
  );
  assert.equal(lightMax, 5);
  assert.equal(bp.getTotalCount(), 42);

  // MEDIUM: 10-15 items
  const medLoss = bp.removeRandomRange(
    OBSTACLE_META.log_fallen.itemLossMin,
    OBSTACLE_META.log_fallen.itemLossMax,
    () => 0.5
  );
  assert.ok(medLoss >= 10 && medLoss <= 15);
  const afterMed = bp.getTotalCount();

  // HEAVY: 30% rounded up
  const expectedHeavy = Math.ceil(afterMed * OBSTACLE_META.boulder_rolling.itemLossPercent);
  const heavyLoss = bp.removePercentage(OBSTACLE_META.boulder_rolling.itemLossPercent, () => 0.2);
  assert.equal(heavyLoss, expectedHeavy);
  assert.equal(bp.getTotalCount(), afterMed - expectedHeavy);

  // Verify category damage metadata
  assert.equal(OBSTACLE_META.mushroom_sm.category, ObstacleCategory.LIGHT);
  assert.equal(OBSTACLE_META.mushroom_sm.hpDamage, 0);
  assert.equal(OBSTACLE_META.branch_thorn.category, ObstacleCategory.MEDIUM);
  assert.equal(OBSTACLE_META.branch_thorn.hpDamage, 1);
  assert.equal(OBSTACLE_META.branch_thorn.slideable, true);
  assert.equal(OBSTACLE_META.pit_hole.category, ObstacleCategory.HEAVY);
  assert.equal(OBSTACLE_META.pit_hole.hpDamage, 2);
  return `LIGHT=${lightMin}/${lightMax}, MEDIUM=${medLoss}, HEAVY=${heavyLoss} (30% of ${afterMed})`;
});

// 4. ScoreManager speed & difficulty scaling
test('TC-04', 'ScoreManager speed scales monotonically and applies biome gold multipliers', () => {
  const s0 = ScoreManager.computeSpeed(0);
  const s250 = ScoreManager.computeSpeed(250);
  const s600 = ScoreManager.computeSpeed(600);
  const s1200 = ScoreManager.computeSpeed(1200);
  assert.equal(s0, WORLD_CONSTANTS.BASE_SPEED);
  assert.ok(s0 < s250 && s250 < s600 && s600 <= s1200);
  assert.equal(s1200, WORLD_CONSTANTS.MAX_SPEED);

  const sm = new ScoreManager();
  sm.resetRun();
  sm.update(5); // advance distance
  const banked = { berry: 5, acorn: 4, mushroom: 0, honey: 0, crystal: 2, carrot: 0, flower: 0, fruit: 0 };
  const gWoods = sm.calculateRunGold(banked, 'whispering_woods');
  const gAutumn = sm.calculateRunGold(banked, 'autumn_grove');
  const gGlade = sm.calculateRunGold(banked, 'crystal_glade');
  assert.ok(gAutumn > gWoods && gGlade > gAutumn);
  return `Speed: ${s0.toFixed(1)}→${s250.toFixed(1)}→${s600.toFixed(1)}→${s1200.toFixed(1)} m/s; Gold: ${gWoods}/${gAutumn}/${gGlade}`;
});

// 5. AnimalDeliverySystem
test('TC-05', 'AnimalDeliverySystem validates orders, consumes resources, and scales rewards', () => {
  assert.deepEqual(ANIMAL_CONFIGS.bunny.requestedResources, ['berry', 'carrot']);
  assert.deepEqual(ANIMAL_CONFIGS.nutty.requestedResources, ['acorn']);
  assert.deepEqual(ANIMAL_CONFIGS.prickle.requestedResources, ['mushroom', 'flower']);
  assert.deepEqual(ANIMAL_CONFIGS.honey_bear.requestedResources, ['honey', 'fruit']);

  const bp = new BackpackSystem();
  const ds = new AnimalDeliverySystem();

  // Insufficient items rejected
  assert.equal(ds.canFulfill('bunny', bp), false);
  const failRes = ds.completeDelivery('bunny', bp, 1);
  assert.equal(failRes.success, false);

  // Supply exact items and deliver at building Lv3 (1.6x)
  const order = ds.getOrder('bunny');
  bp.addStorageItem('berry', order.requirements.berry || 0);
  bp.addStorageItem('carrot', order.requirements.carrot || 0);
  assert.equal(ds.canFulfill('bunny', bp), true);

  const okRes = ds.completeDelivery('bunny', bp, 3);
  assert.equal(okRes.success, true);
  assert.equal(okRes.goldEarned, Math.round(order.goldReward * 1.6));
  assert.equal(okRes.campPointsEarned, Math.round(order.campPointReward * 1.6));
  assert.equal(bp.getStorageItems().berry, 0);
  assert.equal(bp.getStorageItems().carrot, 0);
  assert.equal(ds.getOrder('bunny').completedCount, 1);
  return `Lv3 delivery awarded ${okRes.goldEarned}g & ${okRes.campPointsEarned} CP; order scaled to #2`;
});

// 6. SaveSystem persistence & corruption recovery
test('TC-06', 'SaveSystem persists JSON accurately and recovers from corrupted data', () => {
  const map = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
  const ss = new SaveSystem(mockStorage);
  const data = createDefaultSaveData();
  data.gold = 425;
  data.bestDistance = 312;
  data.backpackLevel = 3;
  data.unlockedCharacters.push('bunny');
  assert.equal(ss.save(data), true);

  const loaded = ss.load();
  assert.equal(loaded.gold, 425);
  assert.equal(loaded.bestDistance, 312);
  assert.equal(loaded.backpackLevel, 3);
  assert.ok(loaded.unlockedCharacters.includes('bunny'));

  // Corrupt JSON recovery
  mockStorage.setItem(SAVE_STORAGE_KEY, '{not-valid-json');
  const recovered = ss.load();
  assert.equal(recovered.gold, 60);
  assert.equal(recovered.backpackLevel, 1);
  return 'Round-trip verified + corrupted JSON safely reset to defaults';
});

// 7. ObjectPool reuse efficiency
test('TC-07', 'ObjectPool recycles released objects with zero extra allocations', () => {
  let created = 0;
  const pool = new ObjectPool(
    () => ({ id: ++created, dirty: false }),
    5,
    (obj) => {
      obj.dirty = false;
    }
  );
  assert.equal(pool.pooledCount, 5);
  assert.equal(pool.totalAllocations, 5);

  const acquired = [];
  for (let i = 0; i < 5; i++) {
    const obj = pool.acquire();
    obj.dirty = true;
    acquired.push(obj);
  }
  assert.equal(pool.activeCount, 5);
  assert.equal(pool.reuseHits, 5);
  for (const obj of acquired) pool.release(obj);
  assert.equal(pool.activeCount, 0);
  assert.equal(pool.pooledCount, 5);
  for (let i = 0; i < 5; i++) {
    const obj = pool.acquire();
    assert.equal(obj.dirty, false);
  }
  assert.equal(pool.totalAllocations, 5);
  assert.equal(pool.reuseHits, 10);
  return `10 acquires, 5 total allocations, ${(pool.reuseRate * 100).toFixed(1)}% reuse ratio`;
});

// 8. EventBus & Core resource completeness
test('TC-08', 'EventBus unsubscribes cleanly and all 5 primary resources exist', () => {
  const bus = new EventBus();
  let calls = 0;
  const unsub = bus.on('player:jumped', () => {
    calls++;
  });
  bus.emit('player:jumped');
  unsub();
  bus.emit('player:jumped');
  assert.equal(calls, 1);
  assert.deepEqual(PRIMARY_RESOURCES, ['berry', 'acorn', 'mushroom', 'honey', 'crystal']);
  return 'EventBus unsub verified; 5 primary resources confirmed';
});

console.log(`\nSummary: ${results.filter((r) => r.passed).length}/${results.length} tests passed.`);

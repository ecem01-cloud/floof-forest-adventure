import * as THREE from 'three';
import { gameEvents } from '../core/EventBus';
import {
  ANIMAL_CONFIGS,
  BACKPACK_LEVELS,
  BUILDING_CONFIGS,
  CHARACTER_CONFIGS,
  ENVIRONMENT_CONFIGS,
  type AnimalId,
  type BuildingId,
  type CharacterId,
  type EnvironmentId,
  type SaveData,
} from '../core/types';
import { AssetFactory } from '../entities/AssetFactory';
import { createCharacterRig, type CharacterRig } from '../entities/CharacterFactory';
import { AudioManager } from '../systems/AudioManager';
import { BackpackSystem } from '../systems/BackpackSystem';
import { AnimalDeliverySystem } from './AnimalDeliverySystem';

export interface UpgradeResult {
  success: boolean;
  reason?: string;
}

/**
 * Manages the interactive 3D Forest Camp scene and progression economy:
 * buildings, animal NPCs, campfire hub, backpack upgrades,
 * playable character unlocks, and environment biome unlocks.
 */
export class CampManager {
  private static instance: CampManager | null = null;

  public static getInstance(): CampManager {
    if (!CampManager.instance) {
      CampManager.instance = new CampManager();
    }
    return CampManager.instance;
  }

  public readonly group = new THREE.Group();
  private buildingSlots = new Map<BuildingId, THREE.Group>();
  private npcRigs: { id: AnimalId | 'floof'; rig: CharacterRig; basePhase: number }[] = [];
  private fireFlames: THREE.Mesh[] = [];
  private fireLight: THREE.PointLight | null = null;
  private initialized = false;
  private animTime = 0;

  // Progression economy state
  private gold = 60;
  private campPoints = 10;
  private totalRuns = 0;
  private totalDeliveries = 0;
  private buildingLevels: Record<BuildingId, number> = {
    bakery: 1,
    squirrel_house: 1,
    garden: 0,
    picnic_area: 0,
  };
  private unlockedCharacters: CharacterId[] = ['floof'];
  private selectedCharacter: CharacterId = 'floof';
  private unlockedEnvironments: EnvironmentId[] = ['whispering_woods'];
  private selectedEnvironment: EnvironmentId = 'whispering_woods';

  private onBurst?: (pos: THREE.Vector3, color: number, count: number) => void;
  private onSave?: () => void;

  setCallbacks(
    onBurst: (pos: THREE.Vector3, color: number, count: number) => void,
    onSave: () => void
  ): void {
    this.onBurst = onBurst;
    this.onSave = onSave;
  }

  loadFromSave(save: SaveData): void {
    this.gold = save.gold;
    this.campPoints = save.campPoints;
    this.totalRuns = save.totalRuns;
    this.totalDeliveries = save.totalDeliveries;
    this.buildingLevels = { ...save.buildingLevels };
    this.unlockedCharacters = [...save.unlockedCharacters];
    this.selectedCharacter = save.selectedCharacter;
    this.unlockedEnvironments = [...save.unlockedEnvironments];
    this.selectedEnvironment = save.selectedEnvironment;

    if (this.initialized) {
      this.rebuildAllBuildings();
      this.rebuildFloofAvatar();
    }
  }

  initScene(scene: THREE.Scene): void {
    if (this.initialized) return;
    this.initialized = true;
    this.group.visible = false;
    scene.add(this.group);

    const grassTex = AssetFactory.getGrassTexture('#5fa64d', '#3e7f3a');
    const meadow = new THREE.Mesh(
      new THREE.CircleGeometry(38, 36),
      new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94 })
    );
    meadow.rotation.x = -Math.PI / 2;
    meadow.receiveShadow = true;
    this.group.add(meadow);

    // Central sandy clearing plaza
    const plaza = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 24),
      new THREE.MeshStandardMaterial({ color: 0xc9a579, roughness: 0.92 })
    );
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.y = 0.02;
    plaza.receiveShadow = true;
    this.group.add(plaza);

    // Radiating cozy dirt paths to each of the 4 stations
    const pathMat = new THREE.MeshStandardMaterial({ color: 0xc19b6c, roughness: 0.92 });
    for (const id of ['bakery', 'squirrel_house', 'garden', 'picnic_area'] as BuildingId[]) {
      const [bx, , bz] = BUILDING_CONFIGS[id].campPosition;
      const dist = Math.hypot(bx, bz);
      const path = new THREE.Mesh(new THREE.PlaneGeometry(1.5, dist), pathMat);
      path.rotation.x = -Math.PI / 2;
      path.rotation.z = -Math.atan2(bx, bz);
      path.position.set(bx * 0.5, 0.025, bz * 0.5);
      path.receiveShadow = true;
      this.group.add(path);
    }

    // Campfire centerpiece
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x737980, roughness: 0.88 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), stoneMat);
      stone.position.set(Math.cos(a) * 0.85, 0.16, Math.sin(a) * 0.85);
      stone.castShadow = true;
      this.group.add(stone);
    }
    const logMat = new THREE.MeshStandardMaterial({ color: 0x5c381e, roughness: 0.9 });
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 1.05, 6), logMat);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (i * Math.PI) / 3;
      log.position.y = 0.16;
      this.group.add(log);
    }
    const flameColors = [0xff5b24, 0xffa429, 0xffe066];
    for (let i = 0; i < 3; i++) {
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.32 - i * 0.08, 0.95 - i * 0.16, 7),
        new THREE.MeshBasicMaterial({ color: flameColors[i] })
      );
      flame.position.set((i - 1) * 0.09, 0.52 + i * 0.05, (i - 1) * 0.04);
      this.group.add(flame);
      this.fireFlames.push(flame);
    }
    this.fireLight = new THREE.PointLight(0xffb552, 3.2, 16);
    this.fireLight.position.set(0, 1.6, 0);
    this.group.add(this.fireLight);

    // Surrounding woodland ring of trees & lanterns
    const treeColors = [0x3d8f40, 0x54a848, 0x2f7539, 0x73b84f];
    for (let i = 0; i < 20; i++) {
      const angle = (i / 20) * Math.PI * 2;
      const radius = 13.5 + (i % 3) * 2.2;
      const tree = AssetFactory.createStylizedTree(
        treeColors[i % treeColors.length],
        i % 3 !== 0,
        1.0 + (i % 3) * 0.22
      );
      tree.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      this.group.add(tree);
    }

    // Lantern posts framing the camp clearing
    for (const [lx, lz] of [[-3.1, -1.8], [3.1, -1.8], [-3.0, 2.2], [3.0, 2.2]]) {
      const lantern = AssetFactory.createLanternPost();
      lantern.position.set(lx, 0, lz);
      lantern.lookAt(0, 0, 0);
      this.group.add(lantern);
    }

    // Building slots
    for (const id of ['bakery', 'squirrel_house', 'garden', 'picnic_area'] as BuildingId[]) {
      const slot = new THREE.Group();
      const [x, y, z] = BUILDING_CONFIGS[id].campPosition;
      slot.position.set(x, y, z);
      slot.lookAt(0, 0, 0);
      this.group.add(slot);
      this.buildingSlots.set(id, slot);
    }

    this.rebuildAllBuildings();
    this.spawnNPCs();
  }

  private rebuildAllBuildings(): void {
    for (const id of ['bakery', 'squirrel_house', 'garden', 'picnic_area'] as BuildingId[]) {
      this.rebuildBuilding(id);
    }
  }

  private rebuildBuilding(id: BuildingId): void {
    const slot = this.buildingSlots.get(id);
    if (!slot) return;
    while (slot.children.length > 0) {
      slot.remove(slot.children[0]);
    }
    const mesh = AssetFactory.createCampBuilding(id, this.buildingLevels[id]);
    slot.add(mesh);
  }

  private spawnNPCs(): void {
    // Clear existing
    for (const n of this.npcRigs) {
      this.group.remove(n.rig.root);
    }
    this.npcRigs = [];

    // 4 Camp Animals standing beside their zones
    const animalIds: AnimalId[] = ['bunny', 'nutty', 'prickle', 'honey_bear'];
    animalIds.forEach((id, idx) => {
      const cfg = ANIMAL_CONFIGS[id];
      const rig = createCharacterRig(id, false);
      rig.root.position.set(...cfg.campPosition);
      // Face toward campfire center (remember rigs face -Z)
      rig.root.lookAt(0, 0, 0);
      rig.root.rotateY(Math.PI);
      this.group.add(rig.root);
      this.npcRigs.push({ id, rig, basePhase: idx * 1.4 });
    });

    this.rebuildFloofAvatar();
  }

  private rebuildFloofAvatar(): void {
    const idx = this.npcRigs.findIndex((n) => n.id === 'floof');
    if (idx !== -1) {
      this.group.remove(this.npcRigs[idx].rig.root);
      this.npcRigs.splice(idx, 1);
    }
    const heroRig = createCharacterRig(this.selectedCharacter, true);
    heroRig.setBackpackFullness(0.35, BackpackSystem.getInstance().getLevel());
    heroRig.root.position.set(0, 0, 2.35);
    // Face toward camera slightly angled toward the fire
    heroRig.root.rotation.y = Math.PI + 0.2;
    this.group.add(heroRig.root);
    this.npcRigs.push({ id: 'floof', rig: heroRig, basePhase: 0.4 });
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
    if (visible) {
      this.emitState();
    }
  }

  update(dt: number): void {
    if (!this.group.visible) return;
    this.animTime += dt;
    const t = this.animTime;

    // Flicker campfire flames
    for (let i = 0; i < this.fireFlames.length; i++) {
      const f = this.fireFlames[i];
      const flicker = 0.88 + Math.sin(t * (9 + i * 3)) * 0.14;
      f.scale.set(1, flicker, 1);
      f.rotation.y = t * (i % 2 === 0 ? 1.5 : -1.2);
    }
    if (this.fireLight) {
      this.fireLight.intensity = 2.8 + Math.sin(t * 11) * 0.45;
    }

    // Lively idle animations for Floof and all 4 animal friends
    for (const n of this.npcRigs) {
      const p = n.basePhase;
      n.rig.bodyPivot.position.y = Math.abs(Math.sin(t * 2.6 + p)) * 0.08;
      n.rig.headPivot.rotation.y = Math.sin(t * 1.1 + p) * 0.22;
      n.rig.tailPivot.rotation.y = Math.sin(t * 3.1 + p) * 0.45;
      n.rig.leftArm.rotation.x = Math.sin(t * 2.0 + p) * 0.12;
      n.rig.rightArm.rotation.x = -Math.sin(t * 2.0 + p) * 0.18 - 0.1;
    }
  }

  // ===== Economy & Progression API =====

  getGold(): number {
    return this.gold;
  }

  getCampPoints(): number {
    return this.campPoints;
  }

  getTotalRuns(): number {
    return this.totalRuns;
  }

  getTotalDeliveries(): number {
    return this.totalDeliveries;
  }

  getBuildingLevel(id: BuildingId): number {
    return this.buildingLevels[id];
  }

  getAllBuildingLevels(): Record<BuildingId, number> {
    return { ...this.buildingLevels };
  }

  getUnlockedCharacters(): CharacterId[] {
    return [...this.unlockedCharacters];
  }

  getSelectedCharacter(): CharacterId {
    return this.selectedCharacter;
  }

  getUnlockedEnvironments(): EnvironmentId[] {
    return [...this.unlockedEnvironments];
  }

  getSelectedEnvironment(): EnvironmentId {
    return this.selectedEnvironment;
  }

  recordRunCompleted(goldEarned: number): void {
    this.totalRuns += 1;
    this.gold += Math.max(0, Math.round(goldEarned));
    this.emitState();
    this.onSave?.();
  }

  deliverToAnimal(animalId: AnimalId): UpgradeResult {
    const deliveries = AnimalDeliverySystem.getInstance();
    const backpack = BackpackSystem.getInstance();
    const bLevel = this.buildingLevels[ANIMAL_CONFIGS[animalId].buildingId];
    const res = deliveries.completeDelivery(animalId, backpack, bLevel);
    if (!res.success) {
      return { success: false, reason: res.reason };
    }
    this.gold += res.goldEarned;
    this.campPoints += res.campPointsEarned;
    this.totalDeliveries += 1;
    AudioManager.getInstance().playDelivery();
    const pos = new THREE.Vector3(...ANIMAL_CONFIGS[animalId].campPosition);
    pos.y = 1.4;
    this.onBurst?.(pos, 0xffd147, 18);
    gameEvents.emit('toast', {
      message: `Delivered to ${ANIMAL_CONFIGS[animalId].name}! +${res.goldEarned}g, +${res.campPointsEarned} CP`,
      tone: 'success',
    });
    this.emitState();
    this.onSave?.();
    return { success: true };
  }

  upgradeBackpack(): UpgradeResult {
    const backpack = BackpackSystem.getInstance();
    const nextLevel = backpack.getLevel() + 1;
    if (nextLevel > BACKPACK_LEVELS.length) {
      return { success: false, reason: 'Backpack is already at max level!' };
    }
    const cfg = BACKPACK_LEVELS[nextLevel - 1];
    if (this.gold < cfg.goldCost || this.campPoints < cfg.campPointCost) {
      return { success: false, reason: `Need ${cfg.goldCost}g and ${cfg.campPointCost} CP.` };
    }
    this.gold -= cfg.goldCost;
    this.campPoints -= cfg.campPointCost;
    backpack.setLevel(nextLevel);
    this.rebuildFloofAvatar();
    AudioManager.getInstance().playUpgrade();
    this.onBurst?.(new THREE.Vector3(0, 1.5, 2.3), 0x62e88a, 18);
    gameEvents.emit('toast', {
      message: `Backpack upgraded to Level ${nextLevel} (${cfg.capacity} items)!`,
      tone: 'success',
    });
    this.emitState();
    this.onSave?.();
    return { success: true };
  }

  upgradeBuilding(id: BuildingId): UpgradeResult {
    const cfg = BUILDING_CONFIGS[id];
    const current = this.buildingLevels[id];
    if (current >= cfg.maxLevel) {
      return { success: false, reason: `${cfg.name} is already maxed!` };
    }
    const goldCost = cfg.goldCosts[current];
    const cpCost = cfg.campPointCosts[current];
    if (this.gold < goldCost || this.campPoints < cpCost) {
      return { success: false, reason: `Need ${goldCost}g and ${cpCost} CP.` };
    }
    this.gold -= goldCost;
    this.campPoints -= cpCost;
    this.buildingLevels[id] = current + 1;
    this.rebuildBuilding(id);
    AudioManager.getInstance().playUpgrade();
    const pos = new THREE.Vector3(...cfg.campPosition);
    pos.y = 2.0;
    this.onBurst?.(pos, 0xffd147, 22);
    gameEvents.emit('toast', {
      message: `${cfg.name} ${current === 0 ? 'unlocked' : `upgraded to Lv${current + 1}`}!`,
      tone: 'success',
    });
    this.emitState();
    this.onSave?.();
    return { success: true };
  }

  unlockOrSelectCharacter(id: CharacterId): UpgradeResult {
    if (this.unlockedCharacters.includes(id)) {
      this.selectedCharacter = id;
      this.rebuildFloofAvatar();
      AudioManager.getInstance().playClick();
      this.emitState();
      this.onSave?.();
      return { success: true };
    }
    const cfg = CHARACTER_CONFIGS[id];
    if (this.gold < cfg.goldCost || this.campPoints < cfg.campPointCost) {
      return { success: false, reason: `Need ${cfg.goldCost}g and ${cfg.campPointCost} CP.` };
    }
    this.gold -= cfg.goldCost;
    this.campPoints -= cfg.campPointCost;
    this.unlockedCharacters.push(id);
    this.selectedCharacter = id;
    this.rebuildFloofAvatar();
    AudioManager.getInstance().playUpgrade();
    this.onBurst?.(new THREE.Vector3(0, 1.5, 2.3), 0xf78db8, 18);
    gameEvents.emit('toast', {
      message: `Unlocked ${cfg.name} (${cfg.species})!`,
      tone: 'success',
    });
    this.emitState();
    this.onSave?.();
    return { success: true };
  }

  unlockOrSelectEnvironment(id: EnvironmentId): UpgradeResult {
    if (this.unlockedEnvironments.includes(id)) {
      this.selectedEnvironment = id;
      AudioManager.getInstance().playClick();
      this.emitState();
      this.onSave?.();
      return { success: true };
    }
    const cfg = ENVIRONMENT_CONFIGS[id];
    if (this.gold < cfg.goldCost || this.campPoints < cfg.campPointCost) {
      return { success: false, reason: `Need ${cfg.goldCost}g and ${cfg.campPointCost} CP.` };
    }
    this.gold -= cfg.goldCost;
    this.campPoints -= cfg.campPointCost;
    this.unlockedEnvironments.push(id);
    this.selectedEnvironment = id;
    AudioManager.getInstance().playUpgrade();
    this.onBurst?.(new THREE.Vector3(0, 2.0, 0), 0x56d8f5, 22);
    gameEvents.emit('toast', {
      message: `Unlocked ${cfg.name}!`,
      tone: 'success',
    });
    this.emitState();
    this.onSave?.();
    return { success: true };
  }

  emitState(): void {
    gameEvents.emit('camp:updated', {
      gold: this.gold,
      campPoints: this.campPoints,
      storage: BackpackSystem.getInstance().getStorageItems(),
      buildingLevels: { ...this.buildingLevels },
      backpackLevel: BackpackSystem.getInstance().getLevel(),
      unlockedCharacters: [...this.unlockedCharacters],
      selectedCharacter: this.selectedCharacter,
      unlockedEnvironments: [...this.unlockedEnvironments],
      selectedEnvironment: this.selectedEnvironment,
      activeOrders: AnimalDeliverySystem.getInstance().getAllOrders(),
    });
  }
}

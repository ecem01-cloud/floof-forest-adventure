import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { CharacterId } from '../core/types';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  tailPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  backpackGroup: THREE.Group;
  backpackBody: THREE.Mesh;
  backpackFillMeter: THREE.Mesh;
  backpackLootGroup: THREE.Group;
  backpackLootItems: THREE.Mesh[];
  shadowBlob: THREE.Mesh;
  setBackpackFullness: (ratio: number, level: number) => void;
  setInvulnerableFlash: (active: boolean, time: number) => void;
}

function makeMat(color: number, roughness = 0.72, metalness = 0.04, emissive = 0x000000): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive });
}

function addCuteEyes(head: THREE.Group, zOffset: number, xSpread = 0.21, yOffset = 0.05, size = 0.095): void {
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x1b1412, roughness: 0.14, metalness: 0.2 });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyeGeo = new THREE.SphereGeometry(size, 12, 10);
  const shineGeo = new THREE.SphereGeometry(size * 0.36, 8, 8);
  const miniShineGeo = new THREE.SphereGeometry(size * 0.19, 6, 6);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, irisMat);
    eye.position.set(side * xSpread, yOffset, zOffset);
    eye.scale.set(0.95, 1.08, 0.7);
    head.add(eye);

    const shine = new THREE.Mesh(shineGeo, shineMat);
    shine.position.set(side * xSpread + side * 0.02, yOffset + size * 0.32, zOffset + size * 0.56);
    head.add(shine);

    const mini = new THREE.Mesh(miniShineGeo, shineMat);
    mini.position.set(side * xSpread - side * 0.028, yOffset - size * 0.22, zOffset + size * 0.54);
    head.add(mini);
  }
}

function createExplorerBackpack(): {
  group: THREE.Group;
  body: THREE.Mesh;
  meter: THREE.Mesh;
  lootGroup: THREE.Group;
  lootItems: THREE.Mesh[];
} {
  const group = new THREE.Group();
  group.position.set(0, 0.78, 0.44);

  const canvasMat = makeMat(0x4b8768, 0.78);
  const leatherMat = makeMat(0x7c4827, 0.55);
  const brassMat = makeMat(0xe5b949, 0.28, 0.72);
  const blanketMat = makeMat(0xe69f3a, 0.85);

  const bodyGeo = new RoundedBoxGeometry(0.64, 0.6, 0.36, 3, 0.08);
  const body = new THREE.Mesh(bodyGeo, canvasMat);
  body.castShadow = true;
  group.add(body);

  // Rounded leather flap
  const flap = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.22, 0.4, 3, 0.06), leatherMat);
  flap.position.set(0, 0.22, 0.01);
  flap.castShadow = true;
  group.add(flap);

  // Rolled explorer sleeping bag strapped on top
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.58, 12), blanketMat);
  roll.rotation.z = Math.PI / 2;
  roll.position.set(0, 0.36, -0.02);
  roll.castShadow = true;
  group.add(roll);

  // Straps
  for (const s of [-1, 1]) {
    const strap = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.54, 0.06, 2, 0.02), leatherMat);
    strap.position.set(s * 0.19, 0.02, 0.18);
    group.add(strap);
  }

  // Brass buckle
  const buckle = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.12, 0.06, 2, 0.02), brassMat);
  buckle.position.set(0, 0.11, 0.21);
  group.add(buckle);

  // Visible rounded side pockets
  for (const s of [-1, 1]) {
    const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.3, 0.22, 2, 0.04), makeMat(0x3a6e53, 0.8));
    pocket.position.set(s * 0.35, -0.06, 0.02);
    group.add(pocket);
  }

  // Glowing fullness gauge bar on rear of pack (instantly readable in chase cam!)
  const gaugeBg = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.09, 0.04),
    new THREE.MeshBasicMaterial({ color: 0x1e2c24 })
  );
  gaugeBg.position.set(0, -0.14, 0.18);
  group.add(gaugeBg);

  const meterMat = new THREE.MeshBasicMaterial({ color: 0x72e07c });
  const meter = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.055, 0.05), meterMat);
  meter.position.set(0, -0.14, 0.185);
  group.add(meter);

  // Peeking collected loot sitting on top of the backpack as it fills up
  const lootGroup = new THREE.Group();
  lootGroup.position.set(0, 0.36, 0.0);
  const lootColors = [0xe03e4d, 0xf2a922, 0xb07234, 0x46c2e8, 0xf27824, 0xf08db4];
  const lootItems: THREE.Mesh[] = [];
  const offsets: [number, number, number][] = [
    [-0.18, 0.03, 0.02],
    [0.18, 0.04, -0.02],
    [0.0, 0.07, 0.03],
    [-0.11, 0.14, -0.05],
    [0.12, 0.13, 0.05],
    [0.0, 0.21, -0.01],
  ];
  for (let i = 0; i < offsets.length; i++) {
    const item = new THREE.Mesh(
      i === 3 ? new THREE.OctahedronGeometry(0.11, 0) : new THREE.SphereGeometry(0.105, 8, 8),
      makeMat(lootColors[i % lootColors.length], 0.38, 0.12, i === 3 ? 0x0d5870 : 0x000000)
    );
    item.position.set(...offsets[i]);
    item.visible = false;
    lootGroup.add(item);
    lootItems.push(item);
  }
  group.add(lootGroup);

  return { group, body, meter, lootGroup, lootItems };
}

/**
 * Builds stylized, expressive 3D character rigs for Floof (Red Panda)
 * and the four woodland camp animals (Bunny, Nutty, Prickle, Honey).
 * Character faces -Z (away from chase camera down the forest trail).
 */
export function createCharacterRig(characterId: CharacterId, includeBackpack = true): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const headPivot = new THREE.Group();
  const tailPivot = new THREE.Group();
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();

  // Palette per species
  let primary = 0xd45b28; // Floof russet red panda
  let belly = 0xfaebd5;
  let dark = 0x3b2316;
  let accent = 0xe84a43; // scarf

  if (characterId === 'bunny') {
    primary = 0xf4ebe1;
    belly = 0xffffff;
    dark = 0xe8a0ae;
    accent = 0x62b6cb;
  } else if (characterId === 'nutty') {
    primary = 0xb8682f;
    belly = 0xf5dfbe;
    dark = 0x693416;
    accent = 0x5ca14c;
  } else if (characterId === 'prickle') {
    primary = 0xe6cbb1;
    belly = 0xf5e8da;
    dark = 0x5e4335;
    accent = 0x8f6fc4;
  } else if (characterId === 'honey_bear') {
    primary = 0x99602a;
    belly = 0xdba96b;
    dark = 0x4a2c12;
    accent = 0xf0ad2e;
  }

  const furMat = makeMat(primary, 0.8);
  const bellyMat = makeMat(belly, 0.86);
  const darkMat = makeMat(dark, 0.78);
  const scarfMat = makeMat(accent, 0.72);
  const noseMat = makeMat(0x221714, 0.28);

  // Soft contact shadow disc on ground
  const shadowBlob = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 18),
    new THREE.MeshBasicMaterial({ color: 0x1b2b18, transparent: true, opacity: 0.34, depthWrite: false })
  );
  shadowBlob.rotation.x = -Math.PI / 2;
  shadowBlob.position.y = 0.03;
  root.add(shadowBlob);

  // Torso (fluffy rounded capsule look)
  const torsoScale = characterId === 'honey_bear' ? 1.16 : characterId === 'prickle' ? 1.02 : 1.0;
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 14), furMat);
  torso.scale.set(0.95 * torsoScale, 1.08 * torsoScale, 0.88 * torsoScale);
  torso.position.set(0, 0.72, 0);
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Soft belly patch (faces forward -Z)
  const tummy = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 12), bellyMat);
  tummy.scale.set(0.84 * torsoScale, 0.96 * torsoScale, 0.56);
  tummy.position.set(0, 0.68, -0.22 * torsoScale);
  bodyPivot.add(tummy);

  // Fluffy neck ruff / fur collar under scarf
  const ruff = new THREE.Mesh(new THREE.SphereGeometry(0.41 * torsoScale, 14, 10), characterId === 'floof' ? furMat : bellyMat);
  ruff.scale.set(1.06, 0.45, 0.92);
  ruff.position.set(0, 1.03, -0.04);
  bodyPivot.add(ruff);

  // Explorer scarf / collar
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.33 * torsoScale, 0.085, 10, 20), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.set(0, 1.08, 0);
  scarf.castShadow = true;
  bodyPivot.add(scarf);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.05), scarfMat);
  scarfTail.position.set(0.24, 0.96, 0.28);
  scarfTail.rotation.z = -0.3;
  scarfTail.rotation.x = 0.45;
  bodyPivot.add(scarfTail);

  // Head pivot
  headPivot.position.set(0, 1.32, -0.04);
  bodyPivot.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 15), furMat);
  head.scale.set(1.08, 0.94, 0.98);
  head.castShadow = true;
  headPivot.add(head);

  // Fluffy cheek puffs & snout
  if (characterId === 'floof') {
    // Classic adorable red panda cream mask!
    for (const s of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), bellyMat);
      cheek.position.set(s * 0.24, -0.09, -0.28);
      cheek.scale.set(1.1, 0.72, 0.62);
      headPivot.add(cheek);

      // Cute eyebrow spots
      const brow = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), bellyMat);
      brow.position.set(s * 0.16, 0.19, -0.34);
      brow.scale.set(1.25, 0.65, 0.45);
      headPivot.add(brow);
    }

    // Dark mask under-muzzle stripe
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), bellyMat);
    muzzle.position.set(0, -0.1, -0.34);
    muzzle.scale.set(1.15, 0.85, 0.78);
    headPivot.add(muzzle);
  } else {
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), bellyMat);
    muzzle.position.set(0, -0.1, -0.35);
    muzzle.scale.set(1.15, 0.82, 0.78);
    headPivot.add(muzzle);
  }

  // Cute button nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), noseMat);
  nose.position.set(0, -0.055, -0.455);
  nose.scale.set(1.2, 0.85, 0.9);
  headPivot.add(nose);

  // Expressive eyes facing forward (-Z) — we rotate eye group by PI so catchlights face front AND we can preview in camp
  const frontEyes = new THREE.Group();
  frontEyes.rotation.y = Math.PI;
  addCuteEyes(frontEyes, 0.36, 0.19, 0.04, 0.088);
  headPivot.add(frontEyes);

  // Ears per species
  if (characterId === 'bunny') {
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.44, 6, 10), furMat);
      ear.position.set(s * 0.19, 0.56, 0.02);
      ear.rotation.z = s * -0.12;
      ear.castShadow = true;
      headPivot.add(ear);

      const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.33, 6, 8), darkMat);
      inner.position.set(s * 0.19, 0.55, -0.06);
      inner.rotation.z = s * -0.12;
      headPivot.add(inner);
    }
  } else if (characterId === 'honey_bear') {
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), furMat);
      ear.position.set(s * 0.33, 0.31, 0.02);
      ear.castShadow = true;
      headPivot.add(ear);
      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), bellyMat);
      inner.position.set(s * 0.33, 0.31, -0.06);
      headPivot.add(inner);
    }
  } else if (characterId === 'prickle') {
    // Cozy round ears + soft spiky quill mantle
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), furMat);
      ear.position.set(s * 0.32, 0.24, -0.04);
      headPivot.add(ear);
    }
    const quillCap = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), darkMat);
    quillCap.position.set(0, 0.05, 0.16);
    quillCap.scale.set(1.06, 0.96, 0.92);
    headPivot.add(quillCap);
    for (let i = 0; i < 9; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 6), darkMat);
      const ang = (i / 9) * Math.PI - Math.PI / 2;
      cone.position.set(Math.sin(ang) * 0.34, 0.18 + Math.cos(ang) * 0.22, 0.34);
      cone.rotation.x = 1.1;
      cone.rotation.z = -ang * 0.6;
      headPivot.add(cone);
    }
  } else {
    // Red panda (Floof) & Squirrel triangular fluffy ears
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.28, 10), characterId === 'floof' ? bellyMat : furMat);
      ear.position.set(s * 0.3, 0.35, 0.0);
      ear.rotation.z = s * -0.45;
      ear.castShadow = true;
      headPivot.add(ear);

      const earBack = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.22, 8), darkMat);
      earBack.position.set(s * 0.3, 0.34, 0.05);
      earBack.rotation.z = s * -0.45;
      headPivot.add(earBack);
    }
  }

  // Arms
  const pawMat = characterId === 'floof' ? darkMat : furMat;
  for (const [side, pivot] of [[-1, leftArm], [1, rightArm]] as const) {
    pivot.position.set(side * 0.42 * torsoScale, 0.92, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.26, 6, 8), pawMat);
    arm.position.set(0, -0.18, 0);
    arm.castShadow = true;
    pivot.add(arm);
    bodyPivot.add(pivot);
  }

  // Legs
  for (const [side, pivot] of [[-1, leftLeg], [1, rightLeg]] as const) {
    pivot.position.set(side * 0.21 * torsoScale, 0.42, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.24, 6, 8), pawMat);
    leg.position.set(0, -0.2, 0);
    leg.castShadow = true;
    pivot.add(leg);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), pawMat);
    foot.position.set(0, -0.34, -0.08);
    foot.scale.set(0.95, 0.65, 1.35);
    pivot.add(foot);
    bodyPivot.add(pivot);
  }

  // Tail (Floof gets the iconic large striped red-panda tail!)
  tailPivot.position.set(0, 0.56, 0.38);
  bodyPivot.add(tailPivot);

  if (characterId === 'floof') {
    const segCount = 7;
    const bandColors = [0xd45b28, 0x3b2316, 0xd45b28, 0x3b2316, 0xd45b28, 0x3b2316, 0x2a1810];
    for (let i = 0; i < segCount; i++) {
      const t = i / (segCount - 1);
      const r = 0.21 + Math.sin(t * Math.PI) * 0.065 - t * 0.04;
      const seg = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.11, r), 12, 10), makeMat(bandColors[i], 0.85));
      seg.position.set(0, i * 0.048 + 0.04, 0.14 + i * 0.165);
      seg.scale.set(1.08, 0.96, 1.15);
      seg.castShadow = true;
      tailPivot.add(seg);
    }
  } else if (characterId === 'nutty') {
    // Big fluffy curved squirrel tail
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Mesh(new THREE.SphereGeometry(0.2 + i * 0.025, 12, 10), furMat);
      seg.position.set(0, 0.16 + i * 0.2, 0.18 + Math.sin(i * 0.7) * 0.14);
      seg.castShadow = true;
      tailPivot.add(seg);
    }
  } else if (characterId === 'bunny') {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), bellyMat);
    puff.position.set(0, 0.0, 0.12);
    tailPivot.add(puff);
  } else if (characterId === 'honey_bear') {
    const nub = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), furMat);
    nub.position.set(0, 0.0, 0.1);
    tailPivot.add(nub);
  }

  // Explorer Backpack
  const bp = createExplorerBackpack();
  bp.group.visible = includeBackpack;
  bodyPivot.add(bp.group);

  // Track flashable materials
  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  bodyPivot.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
      flashMaterials.push(obj.material);
    }
  });

  const setBackpackFullness = (ratio: number, level: number) => {
    const clamped = Math.max(0, Math.min(1, ratio));
    const levelBoost = 1 + (level - 1) * 0.09;
    // Backpack visibly bulges larger as items are collected!
    bp.body.scale.set(
      levelBoost * (1 + clamped * 0.26),
      levelBoost * (1 + clamped * 0.16),
      levelBoost * (1 + clamped * 0.44)
    );
    // Gauge bar width & color shift (emerald -> golden amber -> coral red when full)
    bp.meter.scale.x = Math.max(0.03, clamped);
    bp.meter.position.x = -0.21 * (1 - clamped);
    const mat = bp.meter.material as THREE.MeshBasicMaterial;
    if (clamped >= 0.99) {
      mat.color.setHex(0xff5b57);
    } else if (clamped >= 0.72) {
      mat.color.setHex(0xffc947);
    } else {
      mat.color.setHex(0x6fe07c);
    }
    // Show peeking loot items proportionally
    const visibleItems = Math.round(clamped * bp.lootItems.length);
    for (let i = 0; i < bp.lootItems.length; i++) {
      bp.lootItems[i].visible = i < visibleItems;
    }
  };

  let lastFlashOn = false;
  const setInvulnerableFlash = (active: boolean, time: number) => {
    const on = active && Math.floor(time * 14) % 2 === 0;
    if (on === lastFlashOn) return;
    lastFlashOn = on;
    for (const m of flashMaterials) {
      if (on) {
        m.emissive.setHex(0x552218);
        m.opacity = 0.72;
        m.transparent = true;
      } else {
        m.emissive.setHex(0x000000);
        m.opacity = 1;
        m.transparent = false;
      }
    }
  };

  setBackpackFullness(0, 1);

  return {
    root,
    bodyPivot,
    headPivot,
    tailPivot,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    backpackGroup: bp.group,
    backpackBody: bp.body,
    backpackFillMeter: bp.meter,
    backpackLootGroup: bp.lootGroup,
    backpackLootItems: bp.lootItems,
    shadowBlob,
    setBackpackFullness,
    setInvulnerableFlash,
  };
}

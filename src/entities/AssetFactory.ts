import * as THREE from 'three';
import type {
  BuildingId,
  ObstacleKind,
  ResourceKind,
} from '../core/types';

/**
 * Procedural texture generator & shared geometry/material factory
 * for collectibles, obstacles, forest scenery, and upgradable camp buildings.
 * Sharing geometry/material instances drastically lowers memory and GPU state changes.
 */
export class AssetFactory {
  private static textures = new Map<string, THREE.CanvasTexture>();
  private static materials = new Map<string, THREE.Material>();
  private static geometries = new Map<string, THREE.BufferGeometry>();

  private static getGeo<T extends THREE.BufferGeometry>(key: string, factory: () => T): T {
    const cached = this.geometries.get(key);
    if (cached) return cached as T;
    const g = factory();
    this.geometries.set(key, g);
    return g;
  }

  static getNoiseBumpTexture(keyName = 'noise_bump', contrast = 42): THREE.CanvasTexture {
    const key = `bump_${keyName}_${contrast}`;
    const cached = this.textures.get(key);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const img = ctx.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 128 + Math.floor((Math.random() - 0.5) * contrast * 2);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    this.textures.set(key, tex);
    return tex;
  }

  static getDirtPathTexture(baseHex: string, laneHex: string): THREE.CanvasTexture {
    const key = `dirt_v2_${baseHex}_${laneHex}`;
    const cached = this.textures.get(key);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle organic earth grain
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(42,26,12,0.08)' : 'rgba(255,238,210,0.06)';
      ctx.beginPath();
      ctx.ellipse(Math.random() * 512, Math.random() * 512, 6 + Math.random() * 18, 3 + Math.random() * 9, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Worn footpath tracks for the 3 runner lanes
    const laneXs = [100, 256, 412];
    for (const lx of laneXs) {
      const grad = ctx.createLinearGradient(lx - 48, 0, lx + 48, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, laneHex);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = grad;
      ctx.fillRect(lx - 48, 0, 96, 512);
    }
    ctx.globalAlpha = 1;

    // Mossy stone & root edge shading along both borders
    const edgeL = ctx.createLinearGradient(0, 0, 38, 0);
    edgeL.addColorStop(0, 'rgba(44,74,34,0.45)');
    edgeL.addColorStop(1, 'rgba(44,74,34,0)');
    ctx.fillStyle = edgeL;
    ctx.fillRect(0, 0, 38, 512);

    const edgeR = ctx.createLinearGradient(474, 0, 512, 0);
    edgeR.addColorStop(0, 'rgba(44,74,34,0)');
    edgeR.addColorStop(1, 'rgba(44,74,34,0.45)');
    ctx.fillStyle = edgeR;
    ctx.fillRect(474, 0, 38, 512);

    // Occasional flat stepping flagstones & pebbles
    for (let i = 0; i < 160; i++) {
      const px = Math.random() * 512;
      const py = Math.random() * 512;
      const pr = 2 + Math.random() * 6;
      ctx.fillStyle = i % 4 === 0 ? 'rgba(255,244,218,0.18)' : 'rgba(54,34,18,0.2)';
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.25, pr * 0.85, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.set(key, tex);
    return tex;
  }

  static getGrassTexture(baseHex: string, tintHex: string): THREE.CanvasTexture {
    const key = `grass_${baseHex}_${tintHex}`;
    const cached = this.textures.get(key);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = i % 2 === 0 ? tintHex : 'rgba(255,255,220,0.08)';
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.arc(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Tiny clover/blossom specks
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#fff7d6' : i % 3 === 1 ? '#ffd0e0' : '#ffe278';
      ctx.beginPath();
      ctx.arc(Math.random() * 256, Math.random() * 256, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.set(key, tex);
    return tex;
  }

  static getCheckeredTexture(): THREE.CanvasTexture {
    const key = 'picnic_check';
    const cached = this.textures.get(key);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const size = 16;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#e04f4f' : '#fff4e0';
        ctx.fillRect(x * size, y * size, size, size);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.set(key, tex);
    return tex;
  }

  private static getStdMat(
    key: string,
    params: THREE.MeshStandardMaterialParameters
  ): THREE.MeshStandardMaterial {
    const cached = this.materials.get(key);
    if (cached) return cached as THREE.MeshStandardMaterial;
    const m = new THREE.MeshStandardMaterial(params);
    this.materials.set(key, m);
    return m;
  }

  static createCollectibleMesh(kind: ResourceKind): THREE.Group {
    const group = new THREE.Group();

    // Soft bright ground halo disc so collectibles read sharply on any biome
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.48, 16),
      new THREE.MeshBasicMaterial({
        color: kind === 'crystal' ? 0x62ecff : 0xfff3a8,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -0.45;
    group.add(halo);

    switch (kind) {
      case 'berry': {
        const red = this.getStdMat('col_berry', { color: 0xe6394c, roughness: 0.25, emissive: 0x450b12 });
        const leaf = this.getStdMat('col_leaf', { color: 0x4ea843, roughness: 0.7 });
        const pos: [number, number, number][] = [
          [-0.14, 0, 0],
          [0.14, 0.02, 0.04],
          [0, 0.16, -0.05],
        ];
        for (const p of pos) {
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), red);
          b.position.set(...p);
          b.castShadow = true;
          group.add(b);
        }
        const crown = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 6), leaf);
        crown.position.set(0, 0.34, 0);
        group.add(crown);
        break;
      }
      case 'acorn': {
        const nut = this.getStdMat('col_acorn_nut', { color: 0xc2803e, roughness: 0.42, emissive: 0x381e06 });
        const cap = this.getStdMat('col_acorn_cap', { color: 0x633c1b, roughness: 0.85 });
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), nut);
        body.scale.set(1, 1.18, 1);
        body.castShadow = true;
        group.add(body);
        const top = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), cap);
        top.position.y = 0.08;
        group.add(top);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.18, 6), cap);
        stem.position.y = 0.38;
        group.add(stem);
        break;
      }
      case 'mushroom': {
        const stem = this.getStdMat('col_mush_stem', { color: 0xf7ecd8, roughness: 0.7 });
        const cap = this.getStdMat('col_mush_cap', { color: 0xd94841, roughness: 0.45, emissive: 0x360d0a });
        const dot = this.getStdMat('col_mush_dot', { color: 0xffffff, roughness: 0.5 });
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.34, 10), stem);
        s.position.y = -0.1;
        s.castShadow = true;
        group.add(s);
        const c = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), cap);
        c.position.y = 0.04;
        c.castShadow = true;
        group.add(c);
        for (const [dx, dy, dz] of [[0.14, 0.24, 0.14], [-0.15, 0.22, 0.12], [0.02, 0.32, -0.14]]) {
          const sp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), dot);
          sp.position.set(dx, dy, dz);
          group.add(sp);
        }
        break;
      }
      case 'honey': {
        const glass = this.getStdMat('col_honey', { color: 0xf5ab1f, roughness: 0.22, metalness: 0.12, emissive: 0x5c3600 });
        const lid = this.getStdMat('col_honey_lid', { color: 0x8f562b, roughness: 0.65 });
        const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.44, 12), glass);
        jar.castShadow = true;
        group.add(jar);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.12, 12), lid);
        rim.position.y = 0.26;
        group.add(rim);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.27, 0.12, 12), this.getStdMat('col_label', { color: 0xfff3d1 }));
        band.position.y = -0.02;
        group.add(band);
        break;
      }
      case 'crystal': {
        const gem = this.getStdMat('col_crystal', {
          color: 0x50d4f7,
          roughness: 0.12,
          metalness: 0.35,
          emissive: 0x1686a8,
          emissiveIntensity: 0.9,
        });
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), gem);
        core.scale.set(0.85, 1.4, 0.85);
        core.castShadow = true;
        group.add(core);
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), gem);
        shard.position.set(0.24, -0.1, 0.08);
        shard.rotation.z = -0.45;
        group.add(shard);
        break;
      }
      case 'carrot': {
        const body = this.getStdMat('col_carrot', { color: 0xf27b22, roughness: 0.5, emissive: 0x4a1d02 });
        const leaf = this.getStdMat('col_leaf', { color: 0x4ea843, roughness: 0.7 });
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.56, 10), body);
        cone.rotation.z = Math.PI;
        cone.rotation.x = 0.22;
        cone.castShadow = true;
        group.add(cone);
        for (let i = 0; i < 3; i++) {
          const g = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 6), leaf);
          g.position.set((i - 1) * 0.09, 0.34, 0);
          g.rotation.z = (i - 1) * -0.35;
          group.add(g);
        }
        break;
      }
      case 'flower': {
        const petal = this.getStdMat('col_flower_petal', { color: 0xf78db8, roughness: 0.5, emissive: 0x4a152c });
        const center = this.getStdMat('col_flower_center', { color: 0xffd645, roughness: 0.4, emissive: 0x5c4200 });
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const p = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), petal);
          p.position.set(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0);
          p.scale.set(1, 1, 0.55);
          group.add(p);
        }
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), center);
        core.scale.set(1, 1, 0.7);
        group.add(core);
        break;
      }
      case 'fruit': {
        const fruitMat = this.getStdMat('col_fruit', { color: 0xff9248, roughness: 0.32, emissive: 0x522104 });
        const leaf = this.getStdMat('col_leaf', { color: 0x4ea843, roughness: 0.7 });
        const apple = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), fruitMat);
        apple.castShadow = true;
        group.add(apple);
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), leaf);
        l.position.set(0.12, 0.3, 0);
        l.scale.set(1.5, 0.45, 0.8);
        l.rotation.z = 0.4;
        group.add(l);
        break;
      }
    }

    return group;
  }

  static createObstacleMesh(kind: ObstacleKind): THREE.Group {
    const group = new THREE.Group();
    const barkMat = this.getStdMat('obs_bark', { color: 0x6b4528, roughness: 0.92 });
    const stoneMat = this.getStdMat('obs_stone', { color: 0x7d848a, roughness: 0.88 });
    const darkStoneMat = this.getStdMat('obs_dark_stone', { color: 0x565c61, roughness: 0.85 });
    const bushMat = this.getStdMat('obs_bush', { color: 0x3f8c3e, roughness: 0.85 });
    const mossMat = this.getStdMat('obs_moss', { color: 0x6aad4b, roughness: 0.9 });
    const thornMat = this.getStdMat('obs_thorn', { color: 0x4a243d, roughness: 0.75, emissive: 0x1c0814 });

    switch (kind) {
      case 'mushroom_sm': {
        // Light hazard: bouncy cluster of small spotted toadstools
        const capMat = this.getStdMat('obs_mush_sm_cap', { color: 0xc9423a, roughness: 0.55 });
        const stemMat = this.getStdMat('obs_mush_sm_stem', { color: 0xf0e3cc, roughness: 0.8 });
        const specs = [
          [0, 0, 1.0],
          [-0.42, 0.14, 0.68],
          [0.4, -0.1, 0.62],
        ];
        for (const [x, z, sc] of specs) {
          const s = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * sc, 0.19 * sc, 0.42 * sc, 8), stemMat);
          s.position.set(x, 0.21 * sc, z);
          s.castShadow = true;
          group.add(s);
          const c = new THREE.Mesh(new THREE.SphereGeometry(0.42 * sc, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), capMat);
          c.position.set(x, 0.36 * sc, z);
          c.castShadow = true;
          group.add(c);
        }
        break;
      }
      case 'bush': {
        const positions: [number, number, number, number][] = [
          [0, 0.42, 0, 0.55],
          [-0.48, 0.32, 0.1, 0.42],
          [0.48, 0.32, -0.06, 0.42],
        ];
        for (const [x, y, z, r] of positions) {
          const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), bushMat);
          puff.position.set(x, y, z);
          puff.scale.set(1.08, 0.9, 0.95);
          puff.castShadow = true;
          group.add(puff);
        }
        break;
      }
      case 'rock_sm': {
        const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), stoneMat);
        r1.position.set(0, 0.34, 0);
        r1.scale.set(1.25, 0.78, 1.0);
        r1.castShadow = true;
        group.add(r1);
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), mossMat);
        m.position.set(0.18, 0.56, 0.05);
        m.scale.set(1.1, 0.32, 0.9);
        group.add(m);
        break;
      }
      case 'log_fallen': {
        // Medium jumpable log with warm wood end rings & moss
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 2.25, 12), barkMat);
        log.rotation.z = Math.PI / 2;
        log.position.y = 0.46;
        log.castShadow = true;
        log.receiveShadow = true;
        group.add(log);
        const innerMat = this.getStdMat('obs_wood_ring', { color: 0xcfa06e, roughness: 0.75 });
        for (const s of [-1, 1]) {
          const end = new THREE.Mesh(new THREE.CircleGeometry(0.43, 12), innerMat);
          end.position.set(s * 1.13, 0.46, 0);
          end.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
          group.add(end);
        }
        const moss = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, 0.5), mossMat);
        moss.position.set(-0.25, 0.88, 0);
        group.add(moss);
        break;
      }
      case 'rock_lg': {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), darkStoneMat);
        rock.position.set(0, 0.78, 0);
        rock.scale.set(1.06, 0.96, 0.85);
        rock.castShadow = true;
        group.add(rock);
        const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58, 0), stoneMat);
        cap.position.set(0.32, 0.52, 0.25);
        cap.castShadow = true;
        group.add(cap);
        break;
      }
      case 'branch_thorn': {
        // Overhead arch suspended between two wooden posts — CLEAR cue to SLIDE UNDER!
        for (const s of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 2.55, 8), barkMat);
          post.position.set(s * 1.28, 1.27, 0);
          post.castShadow = true;
          group.add(post);
        }
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 2.85, 10), barkMat);
        beam.rotation.z = Math.PI / 2;
        beam.position.set(0, 1.56, 0);
        beam.castShadow = true;
        group.add(beam);

        // Hanging thorny vines & bright warning berries/ribbon down to ~0.95m
        const ribbonMat = this.getStdMat('obs_slide_warn', { color: 0xffc83b, roughness: 0.4, emissive: 0x5c3f00 });
        const vine = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.36, 0.46), thornMat);
        vine.position.set(0, 1.26, 0);
        vine.castShadow = true;
        group.add(vine);
        for (let i = -3; i <= 3; i++) {
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.32, 5), i % 2 === 0 ? thornMat : ribbonMat);
          spike.rotation.z = Math.PI;
          spike.position.set(i * 0.32, 1.06, 0.18);
          group.add(spike);
        }
        // Subtle glowing downward arrow badge painted on top beam
        const sign = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.1), ribbonMat);
        sign.position.set(0, 2.02, 0.18);
        group.add(sign);
        break;
      }
      case 'boulder_rolling': {
        // Rolling boulder spinner child group so ObstacleManager rotates it smoothly!
        const spinner = new THREE.Group();
        spinner.name = 'boulderSpinner';
        spinner.position.y = 0.92;
        const sphere = new THREE.Mesh(new THREE.DodecahedronGeometry(0.92, 1), darkStoneMat);
        sphere.castShadow = true;
        spinner.add(sphere);
        const stripe = new THREE.Mesh(
          new THREE.TorusGeometry(0.84, 0.11, 6, 14),
          this.getStdMat('obs_boulder_warn', { color: 0xd9483b, roughness: 0.6, emissive: 0x450b07 })
        );
        spinner.add(stripe);
        group.add(spinner);
        break;
      }
      case 'pit_hole': {
        // Deep dark forest sinkhole with earthen collar and warning stakes
        const hole = new THREE.Mesh(
          new THREE.CircleGeometry(1.02, 20),
          new THREE.MeshBasicMaterial({ color: 0x0b0e12 })
        );
        hole.rotation.x = -Math.PI / 2;
        hole.position.y = 0.04;
        group.add(hole);
        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(1.02, 0.16, 8, 22),
          barkMat
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.08;
        group.add(rim);
        const stakeMat = this.getStdMat('obs_stake', { color: 0xe64c3c, roughness: 0.55 });
        for (const [sx, sz] of [[-1.08, 0.35], [1.08, 0.35], [-1.08, -0.35], [1.08, -0.35]]) {
          const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.45, 6), stakeMat);
          stake.position.set(sx, 0.22, sz);
          group.add(stake);
        }
        break;
      }
      case 'thorn_trap': {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.17, 7, 16), thornMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.16;
        ring.castShadow = true;
        group.add(ring);
        const spikeMat = this.getStdMat('obs_spike', { color: 0xe84863, roughness: 0.3, emissive: 0x520b1b });
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.72, 6), spikeMat);
          sp.position.set(Math.cos(a) * 0.65, 0.38, Math.sin(a) * 0.58);
          sp.rotation.z = Math.cos(a) * -0.25;
          sp.rotation.x = Math.sin(a) * 0.25;
          sp.castShadow = true;
          group.add(sp);
        }
        break;
      }
    }

    return group;
  }

  static createStylizedTree(foliageColor: number, isPine = true, scale = 1): THREE.Group {
    const tree = new THREE.Group();
    const barkBump = this.getNoiseBumpTexture('bark', 55);
    const trunkMat = this.getStdMat('env_trunk_v2', {
      color: 0x593720,
      roughness: 0.92,
      bumpMap: barkBump,
      bumpScale: 0.09,
    });
    const leafMat = this.getStdMat(`env_leaf_v2_${foliageColor}`, {
      color: foliageColor,
      roughness: 0.78,
      bumpMap: barkBump,
      bumpScale: 0.03,
    });
    const highlightColor = new THREE.Color(foliageColor).offsetHSL(0.02, 0.05, 0.08).getHex();
    const leafHiMat = this.getStdMat(`env_leaf_hi_${highlightColor}`, {
      color: highlightColor,
      roughness: 0.75,
    });

    const trunk = new THREE.Mesh(
      this.getGeo('tree_trunk_v2', () => new THREE.CylinderGeometry(0.22, 0.44, 2.7, 8)),
      trunkMat
    );
    trunk.position.y = 1.35;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    const rootFlare = new THREE.Mesh(
      this.getGeo('tree_roots', () => new THREE.ConeGeometry(0.68, 0.65, 7)),
      trunkMat
    );
    rootFlare.position.y = 0.32;
    tree.add(rootFlare);

    if (isPine) {
      // Soft multi-tiered stylized cypress/cedar boughs (no rigid traffic cones!)
      const boughs: [string, number, number, number, number, number, boolean][] = [
        ['bough_1', 0, 2.75, 0, 1.55, 0.78, false],
        ['bough_2', -0.45, 3.35, 0.25, 1.15, 0.75, true],
        ['bough_3', 0.45, 3.45, -0.2, 1.18, 0.75, false],
        ['bough_4', 0, 4.15, 0, 1.25, 0.85, true],
        ['bough_5', 0, 5.15, 0, 0.82, 0.92, true],
      ];
      for (const [key, x, y, z, r, sy, hi] of boughs) {
        const puff = new THREE.Mesh(
          this.getGeo(key, () => new THREE.IcosahedronGeometry(r, 1)),
          hi ? leafHiMat : leafMat
        );
        puff.position.set(x, y, z);
        puff.scale.set(1.08, sy, 1.05);
        puff.castShadow = true;
        tree.add(puff);
      }
    } else {
      const crowns: [string, number, number, number, number, boolean][] = [
        ['leaf_c1_v3', 0, 3.5, 0, 1.52, false],
        ['leaf_c2_v3', -0.92, 3.0, 0.35, 1.04, true],
        ['leaf_c3_v3', 0.92, 3.05, -0.28, 1.08, false],
        ['leaf_c4_v3', 0.15, 4.4, 0.15, 0.96, true],
      ];
      for (const [key, x, y, z, r, hi] of crowns) {
        const puff = new THREE.Mesh(
          this.getGeo(key, () => new THREE.IcosahedronGeometry(r, 1)),
          hi ? leafHiMat : leafMat
        );
        puff.position.set(x, y, z);
        puff.castShadow = true;
        tree.add(puff);
      }
    }

    tree.scale.setScalar(scale);
    return tree;
  }

  static createForestFern(color = 0x4ca344, scale = 1): THREE.Group {
    const g = new THREE.Group();
    const mat = this.getStdMat(`fern_${color}`, { color, roughness: 0.8 });
    const frondGeo = this.getGeo('fern_frond', () => new THREE.ConeGeometry(0.18, 0.95, 5));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(frondGeo, mat);
      frond.position.set(Math.cos(a) * 0.28, 0.24, Math.sin(a) * 0.28);
      frond.rotation.z = -Math.cos(a) * 0.95;
      frond.rotation.x = Math.sin(a) * 0.95;
      g.add(frond);
    }
    g.scale.setScalar(scale);
    return g;
  }

  static createWoodArchway(): THREE.Group {
    const g = new THREE.Group();
    const barkMat = this.getStdMat('env_trunk_v2', { color: 0x593720, roughness: 0.92 });
    const stoneMat = this.getStdMat('obs_stone', { color: 0x7d848a, roughness: 0.88 });
    const mossMat = this.getStdMat('obs_moss', { color: 0x6aad4b, roughness: 0.9 });
    const glowMat = this.getStdMat('env_lantern_glow', { color: 0xffe48f, emissive: 0xffb32b, emissiveIntensity: 1.25 });

    for (const s of [-1, 1]) {
      // Carved mossy stone plinth base (Temple Run ruin feel)
      const plinth = new THREE.Mesh(
        this.getGeo('arch_plinth', () => new THREE.BoxGeometry(1.05, 0.9, 1.05)),
        stoneMat
      );
      plinth.position.set(s * 5.2, 0.45, 0);
      plinth.castShadow = true;
      g.add(plinth);

      const pillar = new THREE.Mesh(
        this.getGeo('arch_pillar', () => new THREE.CylinderGeometry(0.28, 0.38, 4.6, 8)),
        barkMat
      );
      pillar.position.set(s * 5.2, 2.3, 0);
      pillar.castShadow = true;
      g.add(pillar);

      const lantern = new THREE.Mesh(
        this.getGeo('lantern_bulb', () => new THREE.BoxGeometry(0.26, 0.32, 0.26)),
        glowMat
      );
      lantern.position.set(s * 4.65, 3.25, 0.22);
      g.add(lantern);
    }

    const beam = new THREE.Mesh(
      this.getGeo('arch_beam', () => new THREE.CylinderGeometry(0.26, 0.28, 11.4, 8)),
      barkMat
    );
    beam.rotation.z = Math.PI / 2;
    beam.position.set(0, 4.45, 0);
    beam.castShadow = true;
    g.add(beam);

    const vine = new THREE.Mesh(
      this.getGeo('arch_vine', () => new THREE.BoxGeometry(6.5, 0.25, 0.4)),
      mossMat
    );
    vine.position.set(0, 4.35, 0.15);
    g.add(vine);

    // Translucent golden sunbeam shaft slanting down across the trail
    const beamMat = this.getStdMat('sunbeam_mat', {
      color: 0xfff0b8,
      emissive: 0xffdf85,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const sunbeam = new THREE.Mesh(
      this.getGeo('sunbeam_plane', () => new THREE.PlaneGeometry(4.2, 9.5)),
      beamMat
    );
    sunbeam.position.set(0.8, 3.6, -1.5);
    sunbeam.rotation.z = -0.35;
    sunbeam.rotation.y = 0.22;
    g.add(sunbeam);

    return g;
  }

  static createCampReturnGate(): THREE.Group {
    const g = new THREE.Group();
    const wood = this.getStdMat('camp_wood', { color: 0x9c673b, roughness: 0.85 });
    const gold = this.getStdMat('camp_gold', { color: 0xf2bf41, roughness: 0.35, metalness: 0.45 });
    const portalMat = new THREE.MeshBasicMaterial({
      color: 0x6ef29e,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    });

    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 3.8, 8), wood);
      post.position.set(s * 4.35, 1.9, 0);
      post.castShadow = true;
      g.add(post);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), gold);
      orb.position.set(s * 4.35, 3.95, 0);
      g.add(orb);
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.55, 0.42), wood);
    header.position.set(0, 3.65, 0);
    header.castShadow = true;
    g.add(header);

    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.72, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x3d7d44, emissive: 0x1a4720, roughness: 0.5 })
    );
    banner.position.set(0, 3.65, 0.2);
    g.add(banner);

    const shimmer = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 3.3), portalMat);
    shimmer.position.set(0, 1.65, 0);
    g.add(shimmer);

    return g;
  }

  static createLanternPost(): THREE.Group {
    const g = new THREE.Group();
    const wood = this.getStdMat('env_lantern_wood', { color: 0x5c3b21, roughness: 0.85 });
    const glow = this.getStdMat('env_lantern_glow', { color: 0xffe48f, emissive: 0xffb32b, emissiveIntensity: 1.1 });
    const post = new THREE.Mesh(
      this.getGeo('lantern_post', () => new THREE.CylinderGeometry(0.08, 0.11, 2.6, 6)),
      wood
    );
    post.position.y = 1.3;
    post.castShadow = true;
    g.add(post);
    const arm = new THREE.Mesh(
      this.getGeo('lantern_arm', () => new THREE.BoxGeometry(0.65, 0.09, 0.09)),
      wood
    );
    arm.position.set(0.28, 2.45, 0);
    g.add(arm);
    const bulb = new THREE.Mesh(
      this.getGeo('lantern_bulb', () => new THREE.BoxGeometry(0.24, 0.3, 0.24)),
      glow
    );
    bulb.position.set(0.55, 2.22, 0);
    g.add(bulb);
    return g;
  }

  /**
   * Builds one of the 4 camp buildings with visible tier progression (Lv0 -> Lv3).
   */
  static createCampBuilding(id: BuildingId, level: number): THREE.Group {
    const root = new THREE.Group();
    const wood = this.getStdMat('camp_wood', { color: 0x9c673b, roughness: 0.85 });
    const darkWood = this.getStdMat('camp_dark_wood', { color: 0x5c391e, roughness: 0.88 });
    const cream = this.getStdMat('camp_cream', { color: 0xfaebd2, roughness: 0.82 });
    const gold = this.getStdMat('camp_gold', { color: 0xf2bf41, roughness: 0.35, metalness: 0.45 });
    const glow = this.getStdMat('camp_glow', { color: 0xffea99, emissive: 0xffaa29, emissiveIntensity: 0.9 });

    // Lv0 blueprint plot stakes
    if (level === 0) {
      const plot = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 0.12, 3.0),
        this.getStdMat('camp_plot', { color: 0x9c8669, roughness: 0.95 })
      );
      plot.position.y = 0.06;
      root.add(plot);
      for (const [sx, sz] of [[-1.5, -1.3], [1.5, -1.3], [-1.5, 1.3], [1.5, 1.3]]) {
        const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.95, 6), wood);
        stake.position.set(sx, 0.48, sz);
        root.add(stake);
      }
      const sign = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.12), cream);
      sign.position.set(0, 0.95, 1.4);
      root.add(sign);
      return root;
    }

    if (id === 'bakery') {
      const walls = new THREE.Mesh(new THREE.BoxGeometry(3.3, 2.2, 2.6), cream);
      walls.position.y = 1.1;
      walls.castShadow = true;
      walls.receiveShadow = true;
      root.add(walls);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.75, 4), this.getStdMat('bakery_roof', { color: 0xcf4d44, roughness: 0.72 }));
      roof.position.y = 3.05;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      root.add(roof);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.3, 0.12), darkWood);
      door.position.set(0, 0.65, 1.32);
      root.add(door);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 0.1), glow);
      win.position.set(1.02, 1.25, 1.32);
      root.add(win);
      if (level >= 2) {
        // Cozy awning & display counter
        const awning = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.95), this.getStdMat('bakery_awning', { color: 0xf29f38, roughness: 0.65 }));
        awning.position.set(0, 1.65, 1.75);
        awning.rotation.x = 0.25;
        root.add(awning);
        const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.35, 0.55), this.getStdMat('bakery_stone', { color: 0x827f7b, roughness: 0.9 }));
        chimney.position.set(-1.1, 3.25, -0.4);
        root.add(chimney);
      }
      if (level >= 3) {
        // Golden weather vane / berry sign + lanterns
        const sign = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), gold);
        sign.position.set(0, 4.15, 0);
        root.add(sign);
        const l1 = this.createLanternPost();
        l1.position.set(-2.2, 0, 1.6);
        l1.scale.setScalar(0.75);
        root.add(l1);
      }
    } else if (id === 'squirrel_house') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.32, 2.75, 10), darkWood);
      trunk.position.y = 1.375;
      trunk.castShadow = true;
      root.add(trunk);
      const house = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.85, 2.2), wood);
      house.position.y = 3.55;
      house.castShadow = true;
      root.add(house);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.6, 8), this.getStdMat('sq_roof', { color: 0x4b8f44, roughness: 0.78 }));
      roof.position.y = 5.15;
      roof.castShadow = true;
      root.add(roof);
      const door = new THREE.Mesh(new THREE.CircleGeometry(0.45, 14), glow);
      door.position.set(0, 3.45, 1.12);
      root.add(door);
      if (level >= 2) {
        const deck = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.15, 0.2, 12), wood);
        deck.position.y = 2.65;
        root.add(deck);
        const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.6, 0.1), darkWood);
        ladder.position.set(0.85, 1.35, 1.45);
        ladder.rotation.x = -0.3;
        root.add(ladder);
      }
      if (level >= 3) {
        const acornTop = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), gold);
        acornTop.scale.set(1, 1.25, 1);
        acornTop.position.set(0, 6.1, 0);
        root.add(acornTop);
        const l1 = this.createLanternPost();
        l1.position.set(2.1, 0, 1.6);
        l1.scale.setScalar(0.75);
        root.add(l1);
      }
    } else if (id === 'garden') {
      const soil = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.22, 3.0), this.getStdMat('gar_soil', { color: 0x6b4b32, roughness: 0.95 }));
      soil.position.y = 0.11;
      soil.receiveShadow = true;
      root.add(soil);
      // Fence border
      for (let x = -1.7; x <= 1.7; x += 0.85) {
        const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.12), cream);
        f1.position.set(x, 0.35, -1.5);
        root.add(f1);
      }
      // Giant cozy mushroom planters & flowers
      const flowerColors = [0xf28db4, 0xffd147, 0x9b80e6, 0xe85a4f];
      for (let i = 0; i < (level >= 2 ? 10 : 5); i++) {
        const fx = -1.4 + (i % 5) * 0.7;
        const fz = i < 5 ? -0.65 : 0.65;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.35, 6), this.getStdMat('gar_stem', { color: 0x4b9940 }));
        stem.position.set(fx, 0.35, fz);
        root.add(stem);
        const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), this.getStdMat(`gar_fl_${i % 4}`, { color: flowerColors[i % 4], emissive: level >= 3 ? 0x221822 : 0x000000 }));
        bloom.position.set(fx, 0.55, fz);
        root.add(bloom);
      }
      if (level >= 2) {
        const arch = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.12, 8, 18, Math.PI), wood);
        arch.position.set(0, 0.85, 0);
        root.add(arch);
      }
      if (level >= 3) {
        const crystalLamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), this.getStdMat('gar_crystal', { color: 0x56d8f5, emissive: 0x1688a8, emissiveIntensity: 1.0 }));
        crystalLamp.position.set(0, 2.55, 0);
        root.add(crystalLamp);
      }
    } else {
      // Picnic Area
      const blanket = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 0.08, 2.6),
        new THREE.MeshStandardMaterial({ map: this.getCheckeredTexture(), roughness: 0.9 })
      );
      blanket.position.y = 0.05;
      blanket.receiveShadow = true;
      root.add(blanket);
      const basket = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.55, 0.62), wood);
      basket.position.set(-0.7, 0.36, -0.35);
      basket.castShadow = true;
      root.add(basket);
      const honeyPot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.38, 10), this.getStdMat('pic_honey', { color: 0xf2a922, roughness: 0.28, emissive: 0x422600 }));
      honeyPot.position.set(0.65, 0.26, 0.3);
      root.add(honeyPot);
      if (level >= 2) {
        // Timber pergola posts + canopy
        for (const [px, pz] of [[-1.65, -1.25], [1.65, -1.25], [-1.65, 1.25], [1.65, 1.25]]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.65, 6), darkWood);
          post.position.set(px, 1.32, pz);
          post.castShadow = true;
          root.add(post);
        }
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, 3.0), this.getStdMat('pic_canopy', { color: 0xe69f35, roughness: 0.72 }));
        canopy.position.y = 2.7;
        canopy.castShadow = true;
        root.add(canopy);
      }
      if (level >= 3) {
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), gold);
        finial.position.set(0, 3.1, 0);
        root.add(finial);
        const l1 = this.createLanternPost();
        l1.position.set(-2.1, 0, -1.5);
        l1.scale.setScalar(0.75);
        root.add(l1);
      }
    }

    return root;
  }
}

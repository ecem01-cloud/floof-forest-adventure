import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ENVIRONMENT_CONFIGS,
  type EnvironmentId,
} from './types';

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  active: boolean;
}

/**
 * Manages the Three.js WebGLRenderer, scene graph, lighting rig,
 * procedural sky gradient dome, camera smoothing/shake, ambient fireflies,
 * and pooled burst particles.
 */
export class SceneManager {
  private static instance: SceneManager | null = null;

  public static getInstance(canvas?: HTMLCanvasElement): SceneManager {
    if (!SceneManager.instance) {
      if (!canvas) {
        throw new Error('SceneManager must be initialized with a canvas first.');
      }
      SceneManager.instance = new SceneManager(canvas);
    }
    return SceneManager.instance;
  }

  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;

  private ambientLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private skyMat: THREE.ShaderMaterial;
  private skyDome: THREE.Mesh;
  private fog: THREE.FogExp2;

  private particlePool: Particle[] = [];
  private particleGroup = new THREE.Group();
  private sharedParticleGeo = new THREE.SphereGeometry(0.11, 6, 6);

  private ambientMotes: THREE.Points;
  private ambientMoteBasePositions: Float32Array;
  private moteTime = 0;

  private targetCamPos = new THREE.Vector3(0, 4.9, 8.2);
  private targetCamLook = new THREE.Vector3(0, 1.5, -5.0);
  private currentCamLook = new THREE.Vector3(0, 1.5, -5.0);
  private targetCamRoll = 0;
  private currentCamRoll = 0;
  private shakeIntensity = 0;
  private currentEnv: EnvironmentId = 'whispering_woods';
  private sunDisc: THREE.Sprite;
  private skyClouds = new THREE.Group();
  private mountainRing = new THREE.Group();

  private boundResize = () => this.handleResize();

  constructor(canvas: HTMLCanvasElement) {
    this.scene = new THREE.Scene();

    const env = ENVIRONMENT_CONFIGS.whispering_woods;
    this.fog = new THREE.FogExp2(env.fogColor, env.fogDensity);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(env.skyBottom);

    this.camera = new THREE.PerspectiveCamera(
      58,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      240
    );
    this.camera.position.copy(this.targetCamPos);
    this.camera.lookAt(this.targetCamLook);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Image-Based Lighting (IBL) via PMREM + RoomEnvironment for rich PBR depth
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.45;
    pmrem.dispose();

    // Sky Gradient Dome with warm atmospheric horizon
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        topColor: { value: new THREE.Color(env.skyTop) },
        bottomColor: { value: new THREE.Color(env.skyBottom) },
        offset: { value: 20 },
        exponent: { value: 0.55 },
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform float offset;
        uniform float exponent;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;
          gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 16), this.skyMat);
    this.scene.add(this.skyDome);

    // Soft radial-glow Sun Halo Sprite (replaces flat white circle)
    const sunCanvas = document.createElement('canvas');
    sunCanvas.width = 128;
    sunCanvas.height = 128;
    const sctx = sunCanvas.getContext('2d')!;
    const sgrad = sctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    sgrad.addColorStop(0, 'rgba(255,252,232,1)');
    sgrad.addColorStop(0.22, 'rgba(255,240,185,0.92)');
    sgrad.addColorStop(0.55, 'rgba(255,220,140,0.32)');
    sgrad.addColorStop(1, 'rgba(255,210,120,0)');
    sctx.fillStyle = sgrad;
    sctx.fillRect(0, 0, 128, 128);
    const sunTex = new THREE.CanvasTexture(sunCanvas);
    this.sunDisc = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sunTex,
        color: 0xfff5d6,
        transparent: true,
        opacity: 0.95,
        fog: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.sunDisc.scale.set(42, 42, 1);
    this.sunDisc.position.set(28, 36, -145);
    this.scene.add(this.sunDisc);

    // Soft stylized sky clouds
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0,
      transparent: true,
      opacity: 0.86,
      fog: false,
    });
    for (let i = 0; i < 14; i++) {
      const cluster = new THREE.Group();
      const angle = (i / 14) * Math.PI * 2;
      const rad = 85 + (i % 3) * 22;
      cluster.position.set(Math.cos(angle) * rad, 28 + (i % 4) * 5.5, Math.sin(angle) * rad - 30);
      for (let p = 0; p < 4; p++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(3.2 + (p % 2) * 1.4, 10, 8), cloudMat);
        puff.position.set((p - 1.5) * 3.0, Math.sin(p) * 1.0, (p % 2) * 1.5);
        puff.scale.set(1.35, 0.72, 0.95);
        cluster.add(puff);
      }
      this.skyClouds.add(cluster);
    }
    this.scene.add(this.skyClouds);

    // Distant layered mountain / forest ridge silhouettes around the horizon
    const mtnMat = new THREE.MeshStandardMaterial({
      color: 0x4b7d5b,
      roughness: 1.0,
      flatShading: true,
    });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const dist = 128 + (i % 2) * 18;
      const h = 24 + (i % 4) * 10;
      const mtn = new THREE.Mesh(new THREE.ConeGeometry(26 + (i % 3) * 8, h, 7), mtnMat);
      mtn.position.set(Math.cos(a) * dist, h * 0.42 - 4, Math.sin(a) * dist);
      mtn.rotation.y = i * 0.7;
      this.mountainRing.add(mtn);
    }
    this.scene.add(this.mountainRing);

    // Three-point natural daylight rig
    this.ambientLight = new THREE.HemisphereLight(env.skyTop, env.groundColor, env.ambientIntensity);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(env.sunColor, env.sunIntensity);
    this.sunLight.position.set(18, 28, 12);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 95;
    const d = 26;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0xbbe8ff, 0.52);
    this.fillLight.position.set(-16, 12, -18);
    this.scene.add(this.fillLight);

    // Floating pollen / fireflies
    const moteCount = 90;
    const positions = new Float32Array(moteCount * 3);
    this.ambientMoteBasePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const x = (Math.random() - 0.5) * 26;
      const y = 0.8 + Math.random() * 8;
      const z = -Math.random() * 55 + 10;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      this.ambientMoteBasePositions[i * 3] = x;
      this.ambientMoteBasePositions[i * 3 + 1] = y;
      this.ambientMoteBasePositions[i * 3 + 2] = z;
    }
    // Soft circular glow texture for fireflies / pollen (no square pixels!)
    const moteCanvas = document.createElement('canvas');
    moteCanvas.width = 64;
    moteCanvas.height = 64;
    const mctx = moteCanvas.getContext('2d')!;
    const grad = mctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,230,0.78)');
    grad.addColorStop(1, 'rgba(255,255,220,0)');
    mctx.fillStyle = grad;
    mctx.fillRect(0, 0, 64, 64);
    const moteTex = new THREE.CanvasTexture(moteCanvas);

    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: env.accentParticleColor,
      map: moteTex,
      size: 0.42,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.ambientMotes = new THREE.Points(moteGeo, moteMat);
    this.scene.add(this.ambientMotes);

    // Pre-allocate burst particle pool
    this.scene.add(this.particleGroup);
    for (let i = 0; i < 64; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.sharedParticleGeo, mat);
      mesh.visible = false;
      this.particleGroup.add(mesh);
      this.particlePool.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.5,
        gravity: 9.8,
        active: false,
      });
    }

    window.addEventListener('resize', this.boundResize);
  }

  applyEnvironment(envId: EnvironmentId): void {
    this.currentEnv = envId;
    const env = ENVIRONMENT_CONFIGS[envId];
    this.skyMat.uniforms.topColor.value.setHex(env.skyTop);
    this.skyMat.uniforms.bottomColor.value.setHex(env.skyBottom);
    this.fog.color.setHex(env.fogColor);
    this.fog.density = env.fogDensity;
    (this.scene.background as THREE.Color).setHex(env.skyBottom);
    this.ambientLight.color.setHex(env.skyTop);
    this.ambientLight.groundColor.setHex(env.groundColor);
    this.ambientLight.intensity = env.ambientIntensity;
    this.sunLight.color.setHex(env.sunColor);
    this.sunLight.intensity = env.sunIntensity;
    (this.sunDisc.material as THREE.SpriteMaterial).color.setHex(env.sunColor);
    (this.ambientMotes.material as THREE.PointsMaterial).color.setHex(env.accentParticleColor);
  }

  getEnvironment(): EnvironmentId {
    return this.currentEnv;
  }

  setCameraTarget(pos: THREE.Vector3, lookAt: THREE.Vector3, instant = false, roll = 0): void {
    this.targetCamPos.copy(pos);
    this.targetCamLook.copy(lookAt);
    this.targetCamRoll = roll;
    if (instant) {
      this.camera.position.copy(pos);
      this.currentCamLook.copy(lookAt);
      this.currentCamRoll = roll;
      this.camera.lookAt(this.currentCamLook);
    }
  }

  setFov(targetFov: number, dt: number): void {
    const next = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 6));
    if (Math.abs(next - this.camera.fov) > 0.01) {
      this.camera.fov = next;
      this.camera.updateProjectionMatrix();
    }
  }

  addShake(intensity: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  spawnBurst(
    origin: THREE.Vector3,
    colorHex: number | string,
    count = 10,
    speed = 5.2,
    gravity = 12,
    life = 0.55
  ): void {
    let spawned = 0;
    for (const p of this.particlePool) {
      if (p.active) continue;
      p.active = true;
      p.life = life * (0.75 + Math.random() * 0.45);
      p.maxLife = p.life;
      p.gravity = gravity;
      p.mesh.position.copy(origin);
      const scale = 0.65 + Math.random() * 0.75;
      p.mesh.scale.setScalar(scale);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.set(colorHex);
      mat.opacity = 1;
      p.mesh.visible = true;

      const angle = Math.random() * Math.PI * 2;
      const elev = 0.25 + Math.random() * 0.9;
      const mag = speed * (0.45 + Math.random() * 0.75);
      p.vel.set(Math.cos(angle) * mag, elev * mag, Math.sin(angle) * mag);

      spawned++;
      if (spawned >= count) break;
    }
  }

  update(dt: number): void {
    // Camera smoothing
    const smooth = Math.min(1, dt * 7.5);
    this.camera.position.lerp(this.targetCamPos, smooth);
    this.currentCamLook.lerp(this.targetCamLook, smooth);
    this.currentCamRoll = THREE.MathUtils.lerp(this.currentCamRoll, this.targetCamRoll, smooth);

    if (this.shakeIntensity > 0.005) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity;
      const sy = (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.x += sx;
      this.camera.position.y += sy;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.8);
    }

    this.camera.lookAt(this.currentCamLook);
    this.camera.rotation.z += this.currentCamRoll;

    // Keep sky dome, clouds, mountains & sun centered relative to camera
    this.skyDome.position.copy(this.camera.position);
    this.mountainRing.position.set(this.camera.position.x, 0, this.camera.position.z);
    this.skyClouds.position.set(this.camera.position.x, 0, this.camera.position.z);
    this.skyClouds.rotation.y += dt * 0.008;
    this.sunDisc.position.set(
      this.camera.position.x + 32,
      this.camera.position.y + 38,
      this.camera.position.z - 145
    );

    // Animate ambient fireflies / pollen
    this.moteTime += dt;
    const posAttr = this.ambientMotes.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const phase = i * 0.17;
      arr[i] = this.ambientMoteBasePositions[i] + Math.sin(this.moteTime * 0.8 + phase) * 0.55;
      arr[i + 1] = this.ambientMoteBasePositions[i + 1] + Math.cos(this.moteTime * 1.15 + phase) * 0.35;
    }
    posAttr.needsUpdate = true;

    // Update burst particles
    for (const p of this.particlePool) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const t = p.life / p.maxLife;
      p.mesh.scale.setScalar(Math.max(0.05, t));
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = t;
    }
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  getRenderStats(): {
    drawCalls: number;
    triangles: number;
    geometries: number;
    textures: number;
  } {
    const info = this.renderer.info;
    return {
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
    };
  }

  private handleResize(): void {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  dispose(): void {
    window.removeEventListener('resize', this.boundResize);
    this.renderer.dispose();
  }
}

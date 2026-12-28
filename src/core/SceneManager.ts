import * as THREE from 'three';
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
  private sunDisc: THREE.Mesh;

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
      210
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
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Sky Gradient Dome with warm horizon glow
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        topColor: { value: new THREE.Color(env.skyTop) },
        bottomColor: { value: new THREE.Color(env.skyBottom) },
        offset: { value: 18 },
        exponent: { value: 0.58 },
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
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(175, 24, 16), this.skyMat);
    this.scene.add(this.skyDome);

    // Glowing Sun/Moon Disc in distant sky
    this.sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(11, 24),
      new THREE.MeshBasicMaterial({ color: 0xfff5d6, transparent: true, opacity: 0.85, fog: false, depthWrite: false })
    );
    this.sunDisc.position.set(28, 36, -125);
    this.scene.add(this.sunDisc);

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

    this.fillLight = new THREE.DirectionalLight(0xbbe8ff, 0.5);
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
    (this.sunDisc.material as THREE.MeshBasicMaterial).color.setHex(env.sunColor);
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

    // Keep sky dome & sun centered relative to camera
    this.skyDome.position.copy(this.camera.position);
    this.sunDisc.position.set(
      this.camera.position.x + 28,
      this.camera.position.y + 34,
      this.camera.position.z - 132
    );
    this.sunDisc.lookAt(this.camera.position);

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

import * as THREE from 'three';
import { gameEvents } from '../core/EventBus';
import {
  PlayerState,
  WORLD_CONSTANTS,
  type CharacterId,
} from '../core/types';
import { createCharacterRig, type CharacterRig } from '../entities/CharacterFactory';

export interface PlayerAABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

/**
 * Controls the playable character (Floof by default, or any unlocked forest animal).
 * Uses a clean State Machine for IDLE / RUNNING / JUMPING / SLIDING / HURT / DEAD / CAMP_IDLE.
 */
export class PlayerController {
  private static instance: PlayerController | null = null;

  public static getInstance(): PlayerController {
    if (!PlayerController.instance) {
      PlayerController.instance = new PlayerController();
    }
    return PlayerController.instance;
  }

  public readonly container = new THREE.Group();
  private rig: CharacterRig | null = null;
  private currentCharacterId: CharacterId = 'floof';

  private state: PlayerState = PlayerState.IDLE;
  private lane = 1; // 0 = left, 1 = center, 2 = right
  private posX = 0;
  private posY = 0;
  private velY = 0;
  private slideTimer = 0;
  private hurtTimer = 0;
  private animTime = 0;
  private backpackRatio = 0;
  private backpackLevel = 1;
  private jumpBuffered = false;
  private jumpBufferTimer = 0;

  setCharacter(characterId: CharacterId, scene: THREE.Scene): void {
    if (!this.container.parent) {
      scene.add(this.container);
    }
    if (this.rig && this.currentCharacterId === characterId) {
      return;
    }
    if (this.rig) {
      this.container.remove(this.rig.root);
    }
    this.currentCharacterId = characterId;
    this.rig = createCharacterRig(characterId, true);
    this.rig.setBackpackFullness(this.backpackRatio, this.backpackLevel);
    this.container.add(this.rig.root);
  }

  getCharacterId(): CharacterId {
    return this.currentCharacterId;
  }

  getState(): PlayerState {
    return this.state;
  }

  getLane(): number {
    return this.lane;
  }

  getPosition(): THREE.Vector3 {
    return this.container.position;
  }

  getColliderAABB(): PlayerAABB {
    const isSliding = this.state === PlayerState.SLIDING;
    const height = isSliding
      ? WORLD_CONSTANTS.PLAYER_HEIGHT_SLIDE
      : WORLD_CONSTANTS.PLAYER_HEIGHT_STAND;
    return {
      minX: this.posX - WORLD_CONSTANTS.PLAYER_HALF_WIDTH,
      maxX: this.posX + WORLD_CONSTANTS.PLAYER_HALF_WIDTH,
      minY: this.posY,
      maxY: this.posY + height,
      minZ: -WORLD_CONSTANTS.PLAYER_HALF_DEPTH,
      maxZ: WORLD_CONSTANTS.PLAYER_HALF_DEPTH,
    };
  }

  setState(next: PlayerState): void {
    if (this.state === next) return;
    const prev = this.state;
    this.state = next;
    gameEvents.emit('player:stateChanged', { prev, next });
  }

  resetForMenu(): void {
    this.lane = 1;
    this.posX = 0;
    this.posY = 0;
    this.velY = 0;
    this.slideTimer = 0;
    this.hurtTimer = 0;
    this.jumpBuffered = false;
    this.container.position.set(0, 0, 0);
    this.container.rotation.set(0, 0, 0);
    this.container.visible = true;
    this.setState(PlayerState.IDLE);
  }

  resetForRun(): void {
    this.lane = 1;
    this.posX = 0;
    this.posY = 0;
    this.velY = 0;
    this.slideTimer = 0;
    this.hurtTimer = 0;
    this.jumpBuffered = false;
    this.container.position.set(0, 0, 0);
    this.container.rotation.set(0, 0, 0);
    this.container.visible = true;
    this.setState(PlayerState.RUNNING);
  }

  setCampMode(active: boolean): void {
    this.container.visible = !active;
    if (active) {
      this.setState(PlayerState.CAMP_IDLE);
    }
  }

  moveLeft(): boolean {
    if (this.state === PlayerState.DEAD || this.state === PlayerState.CAMP_IDLE) return false;
    if (this.lane > 0) {
      this.lane -= 1;
      gameEvents.emit('player:laneChanged', { lane: this.lane });
      return true;
    }
    return false;
  }

  moveRight(): boolean {
    if (this.state === PlayerState.DEAD || this.state === PlayerState.CAMP_IDLE) return false;
    if (this.lane < 2) {
      this.lane += 1;
      gameEvents.emit('player:laneChanged', { lane: this.lane });
      return true;
    }
    return false;
  }

  jump(): boolean {
    if (this.state === PlayerState.DEAD || this.state === PlayerState.CAMP_IDLE) return false;
    if (this.posY <= 0.04) {
      this.executeJump();
      return true;
    }
    // Coyote-style input buffer if pressing jump just before landing
    this.jumpBuffered = true;
    this.jumpBufferTimer = 0.16;
    return false;
  }

  private executeJump(): void {
    const bunnyBonus = this.currentCharacterId === 'bunny' ? 1.06 : 1.0;
    this.velY = WORLD_CONSTANTS.JUMP_VELOCITY * bunnyBonus;
    this.slideTimer = 0;
    this.jumpBuffered = false;
    this.setState(PlayerState.JUMPING);
    gameEvents.emit('player:jumped');
  }

  slide(): boolean {
    if (this.state === PlayerState.DEAD || this.state === PlayerState.CAMP_IDLE) return false;
    if (this.posY > 0.08) {
      // Fast-fall slam into slide for crisp endless runner feel!
      this.velY = Math.min(this.velY, -16);
      this.slideTimer = WORLD_CONSTANTS.SLIDE_DURATION;
      this.setState(PlayerState.SLIDING);
      gameEvents.emit('player:slid');
      return true;
    }
    this.slideTimer = WORLD_CONSTANTS.SLIDE_DURATION;
    this.setState(PlayerState.SLIDING);
    gameEvents.emit('player:slid');
    return true;
  }

  triggerHurt(): void {
    if (this.state === PlayerState.DEAD) return;
    this.hurtTimer = 0.34;
    this.setState(PlayerState.HURT);
  }

  triggerDeath(): void {
    this.velY = 0;
    this.slideTimer = 0;
    this.setState(PlayerState.DEAD);
  }

  updateBackpackVisual(ratio: number, level: number): void {
    this.backpackRatio = ratio;
    this.backpackLevel = level;
    this.rig?.setBackpackFullness(ratio, level);
  }

  update(dt: number, runSpeed: number, isInvulnerable: boolean): void {
    this.animTime += dt;

    // Horizontal lane interpolation
    const targetX = WORLD_CONSTANTS.LANE_POSITIONS[this.lane];
    const dx = targetX - this.posX;
    this.posX += dx * Math.min(1, dt * WORLD_CONSTANTS.LANE_SWITCH_SPEED);
    this.container.position.x = this.posX;

    // Jump buffer countdown
    if (this.jumpBuffered) {
      this.jumpBufferTimer -= dt;
      if (this.jumpBufferTimer <= 0) this.jumpBuffered = false;
    }

    // Vertical physics
    if (this.posY > 0 || this.velY > 0) {
      this.velY -= WORLD_CONSTANTS.GRAVITY * dt;
      this.posY += this.velY * dt;
      if (this.posY <= 0) {
        this.posY = 0;
        this.velY = 0;
        if (this.jumpBuffered && this.state !== PlayerState.DEAD) {
          this.executeJump();
        } else if (this.slideTimer > 0 && this.state !== PlayerState.DEAD) {
          this.setState(PlayerState.SLIDING);
        } else if (this.state === PlayerState.JUMPING) {
          this.setState(PlayerState.RUNNING);
        }
      }
    }
    this.container.position.y = this.posY;

    // Slide timer
    if (this.slideTimer > 0) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0 && this.state === PlayerState.SLIDING) {
        this.setState(this.posY > 0.04 ? PlayerState.JUMPING : PlayerState.RUNNING);
      }
    }

    // Hurt timer
    if (this.hurtTimer > 0) {
      this.hurtTimer -= dt;
      if (this.hurtTimer <= 0 && this.state === PlayerState.HURT) {
        this.setState(this.posY > 0.04 ? PlayerState.JUMPING : PlayerState.RUNNING);
      }
    }

    this.animateRig(dt, runSpeed, dx, isInvulnerable);
  }

  private animateRig(dt: number, runSpeed: number, laneDeltaX: number, isInvulnerable: boolean): void {
    const rig = this.rig;
    if (!rig) return;

    rig.setInvulnerableFlash(isInvulnerable, this.animTime);

    // Keep shadow disc glued to ground beneath Floof and shrinking with height
    rig.shadowBlob.position.y = -this.posY + 0.03;
    const shadowScale = Math.max(0.45, 1 - this.posY * 0.16);
    rig.shadowBlob.scale.setScalar(shadowScale);

    const t = this.animTime;
    const freq = Math.max(6, runSpeed * 0.85);
    const lerpK = Math.min(1, dt * 14);

    if (this.state === PlayerState.RUNNING) {
      const cycle = Math.sin(t * freq);
      const bob = Math.abs(Math.cos(t * freq)) * 0.14;
      rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, bob, lerpK);
      rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 0.16, lerpK);
      rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, -laneDeltaX * 0.14, lerpK);
      rig.bodyPivot.scale.set(1, 1, 1);

      rig.leftLeg.rotation.x = cycle * 0.78;
      rig.rightLeg.rotation.x = -cycle * 0.78;
      rig.leftArm.rotation.x = -cycle * 0.65;
      rig.rightArm.rotation.x = cycle * 0.65;
      rig.tailPivot.rotation.y = Math.sin(t * freq * 0.5) * 0.34;
      rig.tailPivot.rotation.x = 0.12 + Math.cos(t * freq) * 0.12;
      rig.headPivot.rotation.x = -0.1;
    } else if (this.state === PlayerState.JUMPING) {
      rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, 0.05, lerpK);
      rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, -0.22, lerpK);
      rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, -laneDeltaX * 0.18, lerpK);
      rig.bodyPivot.scale.set(0.95, 1.07, 0.95);
      rig.leftLeg.rotation.x = -0.45;
      rig.rightLeg.rotation.x = 0.4;
      rig.leftArm.rotation.x = -0.85;
      rig.rightArm.rotation.x = -0.85;
      rig.tailPivot.rotation.x = -0.35;
    } else if (this.state === PlayerState.SLIDING) {
      rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, -0.18, lerpK);
      rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, -1.02, lerpK);
      rig.bodyPivot.scale.set(1.06, 0.72, 1.12);
      rig.leftLeg.rotation.x = 0.5;
      rig.rightLeg.rotation.x = 0.35;
      rig.leftArm.rotation.x = -0.45;
      rig.rightArm.rotation.x = -0.45;
      rig.headPivot.rotation.x = 0.75;
    } else if (this.state === PlayerState.HURT) {
      rig.bodyPivot.rotation.x = -0.35;
      rig.bodyPivot.rotation.z = Math.sin(t * 36) * 0.18;
      rig.bodyPivot.scale.set(1.08, 0.92, 1.08);
    } else if (this.state === PlayerState.DEAD) {
      rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, -0.15, lerpK);
      rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, -1.35, lerpK * 0.6);
      rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, 0.3, lerpK * 0.6);
      rig.bodyPivot.scale.set(1, 1, 1);
    } else {
      // Cozy IDLE breathe & tail wag on main menu!
      rig.bodyPivot.position.y = Math.sin(t * 3.0) * 0.04;
      rig.bodyPivot.rotation.x = 0;
      rig.bodyPivot.rotation.z = Math.sin(t * 1.4) * 0.03;
      rig.bodyPivot.scale.set(1, 1, 1);
      rig.leftLeg.rotation.x = 0;
      rig.rightLeg.rotation.x = 0;
      rig.leftArm.rotation.x = Math.sin(t * 2.1) * 0.08;
      rig.rightArm.rotation.x = -Math.sin(t * 2.1) * 0.08;
      rig.tailPivot.rotation.y = Math.sin(t * 2.8) * 0.42;
      rig.tailPivot.rotation.x = 0.18;
      rig.headPivot.rotation.y = Math.sin(t * 1.2) * 0.14;
      rig.headPivot.rotation.x = 0;
    }
  }
}

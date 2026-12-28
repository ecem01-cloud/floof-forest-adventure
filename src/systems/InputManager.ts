import { gameEvents } from '../core/EventBus';

export type InputAction = 'left' | 'right' | 'jump' | 'slide' | 'pause';

/**
 * Handles keyboard input (desktop testing) and pointer/touch swipe gestures
 * (mobile compatibility), dispatching actions via the EventBus.
 */
export class InputManager {
  private static instance: InputManager | null = null;

  public static getInstance(): InputManager {
    if (!InputManager.instance) {
      InputManager.instance = new InputManager();
    }
    return InputManager.instance;
  }

  private attached = false;
  private touchStartX = 0;
  private touchStartY = 0;
  private touchStartTime = 0;
  private swipeHandled = false;
  private readonly swipeThresholdPx = 28;
  private enabled = true;

  private boundKeyDown = (e: KeyboardEvent) => this.handleKeyDown(e);
  private boundTouchStart = (e: TouchEvent) => this.handleTouchStart(e);
  private boundTouchMove = (e: TouchEvent) => this.handleTouchMove(e);
  private boundTouchEnd = () => this.handleTouchEnd();

  attach(target: HTMLElement | Window = window): void {
    if (this.attached) return;
    this.attached = true;
    window.addEventListener('keydown', this.boundKeyDown, { passive: false });
    target.addEventListener('touchstart', this.boundTouchStart as EventListener, { passive: true });
    target.addEventListener('touchmove', this.boundTouchMove as EventListener, { passive: false });
    target.addEventListener('touchend', this.boundTouchEnd as EventListener, { passive: true });
    target.addEventListener('touchcancel', this.boundTouchEnd as EventListener, { passive: true });
  }

  detach(target: HTMLElement | Window = window): void {
    if (!this.attached) return;
    this.attached = false;
    window.removeEventListener('keydown', this.boundKeyDown);
    target.removeEventListener('touchstart', this.boundTouchStart as EventListener);
    target.removeEventListener('touchmove', this.boundTouchMove as EventListener);
    target.removeEventListener('touchend', this.boundTouchEnd as EventListener);
    target.removeEventListener('touchcancel', this.boundTouchEnd as EventListener);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  triggerAction(action: InputAction): void {
    gameEvents.emit('input:action', { action });
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (!this.enabled) return;
    // Do not hijack keys if typing in an input element
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.repeat) return;

    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        e.preventDefault();
        this.triggerAction('left');
        break;
      case 'ArrowRight':
      case 'KeyD':
        e.preventDefault();
        this.triggerAction('right');
        break;
      case 'Space':
      case 'ArrowUp':
      case 'KeyW':
        e.preventDefault();
        this.triggerAction('jump');
        break;
      case 'ArrowDown':
      case 'KeyS':
      case 'ShiftLeft':
      case 'ShiftRight':
        e.preventDefault();
        this.triggerAction('slide');
        break;
      case 'Escape':
      case 'KeyP':
        e.preventDefault();
        this.triggerAction('pause');
        break;
      default:
        break;
    }
  }

  private handleTouchStart(e: TouchEvent): void {
    if (!this.enabled || e.touches.length === 0) return;
    const t = e.touches[0];
    this.touchStartX = t.clientX;
    this.touchStartY = t.clientY;
    this.touchStartTime = performance.now();
    this.swipeHandled = false;
  }

  private handleTouchMove(e: TouchEvent): void {
    if (!this.enabled || this.swipeHandled || e.touches.length === 0) return;
    const t = e.touches[0];
    const dx = t.clientX - this.touchStartX;
    const dy = t.clientY - this.touchStartY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (Math.max(absX, absY) >= this.swipeThresholdPx && performance.now() - this.touchStartTime < 500) {
      // Only prevent scrolling when a real swipe happens on canvas area
      if (e.target instanceof HTMLCanvasElement) {
        e.preventDefault();
      }
      this.swipeHandled = true;
      if (absX > absY) {
        this.triggerAction(dx > 0 ? 'right' : 'left');
      } else {
        this.triggerAction(dy > 0 ? 'slide' : 'jump');
      }
    }
  }

  private handleTouchEnd(): void {
    this.swipeHandled = false;
  }
}

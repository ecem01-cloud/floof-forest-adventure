import { gameEvents } from '../core/EventBus';
import { ObstacleCategory } from '../core/types';

/**
 * Procedural Web Audio API sound synthesizer providing cozy forest BGM
 * and responsive gameplay SFX with zero external audio asset dependencies.
 */
export class AudioManager {
  private static instance: AudioManager | null = null;

  public static getInstance(): AudioManager {
    if (!AudioManager.instance) {
      AudioManager.instance = new AudioManager();
    }
    return AudioManager.instance;
  }

  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private muted = false;
  private bgmInterval: number | null = null;
  private bgmStep = 0;
  private currentMode: 'menu' | 'run' | 'camp' = 'menu';

  // Cozy C major pentatonic notes across octaves
  private readonly runMelody = [523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 880.0, 783.99];
  private readonly campMelody = [392.0, 440.0, 523.25, 440.0, 329.63, 392.0, 440.0, 523.25];
  private readonly bassLine = [130.81, 130.81, 146.83, 164.81, 196.0, 196.0, 174.61, 146.83];

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.bgmGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.masterGain.gain.value = this.muted ? 0 : 0.65;
      this.bgmGain.gain.value = 0.16;
      this.sfxGain.gain.value = 0.45;

      this.bgmGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.startBgmLoop();
    } catch {
      this.ctx = null;
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.65, this.ctx.currentTime, 0.04);
    }
    gameEvents.emit('audio:muteChanged', { muted });
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setMode(mode: 'menu' | 'run' | 'camp'): void {
    this.currentMode = mode;
    if (this.bgmGain && this.ctx) {
      const target = mode === 'run' ? 0.18 : 0.12;
      this.bgmGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
    }
  }

  private startBgmLoop(): void {
    if (this.bgmInterval !== null) return;
    this.bgmInterval = window.setInterval(() => {
      if (!this.ctx || !this.bgmGain || this.muted || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const melody = this.currentMode === 'run' ? this.runMelody : this.campMelody;
      const note = melody[this.bgmStep % melody.length];
      const bass = this.bassLine[this.bgmStep % this.bassLine.length];

      // Soft marimba pluck
      this.playTone(note, this.currentMode === 'run' ? 0.18 : 0.34, 'triangle', 0.22, this.bgmGain, now);
      if (this.bgmStep % 2 === 0) {
        this.playTone(bass, 0.42, 'sine', 0.24, this.bgmGain, now);
      }
      if (this.currentMode === 'run' && this.bgmStep % 4 === 3) {
        this.playTone(note * 1.25, 0.12, 'sine', 0.1, this.bgmGain, now + 0.12);
      }

      this.bgmStep++;
    }, 340);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    destination: AudioNode | null,
    startTime?: number,
    freqEnd?: number
  ): void {
    if (!this.ctx || !destination || this.muted || this.ctx.state !== 'running') return;
    const t = startTime ?? this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + duration);
    }

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(gain);
    gain.connect(destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  playClick(): void {
    this.unlock();
    this.playTone(620, 0.06, 'sine', 0.22, this.sfxGain, undefined, 780);
  }

  playLaneSwitch(): void {
    this.playTone(300, 0.08, 'sine', 0.18, this.sfxGain, undefined, 420);
  }

  playJump(): void {
    this.playTone(260, 0.19, 'triangle', 0.28, this.sfxGain, undefined, 620);
  }

  playSlide(): void {
    this.playTone(220, 0.22, 'sawtooth', 0.08, this.sfxGain, undefined, 110);
  }

  playCollect(combo = 1, isRare = false): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const boost = Math.min(8, combo - 1) * 35;
    if (isRare) {
      this.playTone(659.25 + boost, 0.18, 'triangle', 0.3, this.sfxGain, now);
      this.playTone(880.0 + boost, 0.2, 'triangle', 0.28, this.sfxGain, now + 0.06);
      this.playTone(1174.66 + boost, 0.28, 'sine', 0.32, this.sfxGain, now + 0.12);
    } else {
      this.playTone(587.33 + boost, 0.11, 'triangle', 0.24, this.sfxGain, now, 783.99 + boost);
    }
  }

  playBackpackFull(): void {
    this.playTone(240, 0.12, 'square', 0.09, this.sfxGain, undefined, 180);
  }

  playHit(category: ObstacleCategory): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (category === ObstacleCategory.LIGHT) {
      this.playTone(220, 0.15, 'triangle', 0.28, this.sfxGain, now, 110);
    } else if (category === ObstacleCategory.MEDIUM) {
      this.playTone(165, 0.25, 'sawtooth', 0.24, this.sfxGain, now, 65);
      this.playTone(300, 0.18, 'triangle', 0.16, this.sfxGain, now + 0.04, 140);
    } else {
      this.playTone(130, 0.36, 'sawtooth', 0.32, this.sfxGain, now, 42);
      this.playTone(95, 0.42, 'square', 0.16, this.sfxGain, now + 0.03, 38);
    }
  }

  playDelivery(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, i) => {
      this.playTone(f, 0.26, 'triangle', 0.24, this.sfxGain, now + i * 0.065);
    });
  }

  playUpgrade(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const arp = [440, 554.37, 659.25, 880];
    arp.forEach((f, i) => {
      this.playTone(f, 0.28, 'sine', 0.28, this.sfxGain, now + i * 0.075);
    });
  }

  playGameOver(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [392, 349.23, 329.63, 261.63];
    notes.forEach((f, i) => {
      this.playTone(f, 0.32, 'triangle', 0.22, this.sfxGain, now + i * 0.14);
    });
  }

  dispose(): void {
    if (this.bgmInterval !== null) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

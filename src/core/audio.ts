/**
 * Procedural Web Audio synthesizer for FreshCart Mart.
 * Zero external audio files required — ultra-fast load, zero copyright risk!
 * Generates warm toy-box marimba background music + juicy tactile SFX.
 */
export class AudioService {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  public musicEnabled = true;
  public sfxEnabled = true;
  private feverMode = false;
  private paused = false;
  private unlocked = false;

  public isPaused(): boolean {
    return this.paused;
  }

  public isMusicLoopRunning(): boolean {
    return this.musicTimer !== null;
  }

  private isDocumentHidden(): boolean {
    return typeof document !== 'undefined' && document.hidden;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.paused || this.isDocumentHidden()) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock(): void {
    this.unlocked = true;
    if (this.paused || this.isDocumentHidden()) return;
    this.ensureContext();
    if (this.musicEnabled && !this.musicTimer) {
      this.startMusicLoop();
    }
  }

  pause(): void {
    this.paused = true;
    this.stopMusicLoop();
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  resume(): void {
    this.paused = false;
    if (this.isDocumentHidden()) return;
    if (this.unlocked && this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.unlocked && this.musicEnabled && !this.musicTimer) {
      this.startMusicLoop();
    }
  }

  setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (enabled && this.unlocked && !this.paused && !this.isDocumentHidden()) {
      this.startMusicLoop();
    } else if (!enabled) {
      this.stopMusicLoop();
    }
  }

  setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
  }

  setFeverMode(active: boolean): void {
    if (this.feverMode === active) return;
    this.feverMode = active;
    if (this.musicEnabled && this.unlocked && !this.paused && !this.isDocumentHidden()) {
      this.stopMusicLoop();
      this.startMusicLoop();
    }
  }

  private startMusicLoop(): void {
    this.stopMusicLoop();
    if (!this.musicEnabled || !this.unlocked || this.paused || this.isDocumentHidden() || typeof window === 'undefined') return;
    // Cheerful major pentatonic marimba progression (C - F - G - Am)
    const melody = [
      523.25, 659.25, 783.99, 659.25,
      698.46, 880.0, 783.99, 659.25,
      587.33, 698.46, 880.0, 783.99,
      659.25, 587.33, 523.25, 392.0,
    ];
    const bass = [261.63, 261.63, 174.61, 174.61, 196.0, 196.0, 220.0, 196.0];
    const interval = this.feverMode ? 175 : 270;

    this.musicTimer = window.setInterval(() => {
      if (this.paused || this.isDocumentHidden() || !this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const note = melody[this.musicStep % melody.length];
      this.playTone(note * (this.feverMode ? 1.122 : 1.0), 0.14, 'triangle', 0.032, now);
      if (this.musicStep % 2 === 0) {
        const b = bass[Math.floor(this.musicStep / 2) % bass.length];
        this.playTone(b, 0.24, 'sine', 0.03, now);
      }
      if (this.feverMode && this.musicStep % 4 === 0) {
        this.playTone(note * 1.5, 0.09, 'sine', 0.02, now + 0.06);
      }
      this.musicStep += 1;
    }, interval);
  }

  private stopMusicLoop(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    startTime?: number,
    endFreq?: number
  ): void {
    if (this.paused || this.isDocumentHidden()) return;
    const ctx = this.ctx;
    if (!ctx) return;
    const t = startTime ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + duration);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  playHarvest(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(420, 0.09, 'sine', 0.11, ctx.currentTime, 740);
  }

  playStock(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(300, 0.07, 'triangle', 0.1, ctx.currentTime, 480);
  }

  playCash(combo = 1): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const pitch = Math.min(1.5, 1 + (combo - 1) * 0.04);
    const t = ctx.currentTime;
    this.playTone(880 * pitch, 0.12, 'triangle', 0.09, t);
    this.playTone(1174.66 * pitch, 0.18, 'sine', 0.08, t + 0.055);
  }

  playCoinPickup(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.playTone(987.77, 0.08, 'sine', 0.07, t);
    this.playTone(1318.5, 0.12, 'sine', 0.06, t + 0.04);
  }

  playUpgrade(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone(f, 0.18, 'triangle', 0.09, t + i * 0.065);
    });
  }

  playUnlock(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone(f, 0.24, 'triangle', 0.11, t + i * 0.075);
    });
  }

  playFeverStart(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this.playTone(f, 0.22, 'sawtooth', 0.045, t + i * 0.055);
    });
  }

  playVipChime(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [1046.5, 1318.5, 1567.98].forEach((f, i) => {
      this.playTone(f, 0.2, 'sine', 0.08, t + i * 0.07);
    });
  }

  playClick(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(620, 0.05, 'sine', 0.06, ctx.currentTime, 480);
  }
}

export const audio = new AudioService();

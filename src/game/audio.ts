class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.65;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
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

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
  }

  public getVolume(): number {
    return this.volume;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainScale = 0.25,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    const jitter = 0.94 + Math.random() * 0.12;
    osc.frequency.setValueAtTime(freq * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(35, endFreq * jitter), now + duration);
    gain.gain.setValueAtTime(Math.max(0.001, this.volume * gainScale), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playStrike(): void {
    this.playTone(320, 120, 0.11, 'sawtooth', 0.18);
  }

  public playKick(): void {
    this.playTone(180, 62, 0.18, 'square', 0.26);
  }

  public playHit(heavy = false): void {
    if (heavy) {
      this.playTone(150, 42, 0.24, 'sawtooth', 0.36);
      this.playTone(540, 190, 0.12, 'triangle', 0.22);
    } else {
      this.playTone(230, 88, 0.12, 'triangle', 0.24);
    }
  }

  public playParry(): void {
    this.playTone(980, 1460, 0.16, 'sine', 0.28);
    this.playTone(620, 880, 0.2, 'triangle', 0.22);
  }

  public playJump(): void {
    this.playTone(220, 460, 0.13, 'sine', 0.16);
  }

  public playDash(): void {
    this.playTone(460, 140, 0.14, 'sawtooth', 0.18);
  }

  public playPortal(): void {
    this.playTone(380, 920, 0.26, 'sine', 0.22);
  }

  public playHeal(): void {
    this.playTone(520, 880, 0.24, 'sine', 0.22);
  }

  public playCountdown(go = false): void {
    if (go) {
      this.playTone(660, 990, 0.28, 'triangle', 0.28);
    } else {
      this.playTone(440, 420, 0.14, 'sine', 0.2);
    }
  }

  public playArmorBreak(): void {
    this.playTone(420, 75, 0.35, 'sawtooth', 0.32);
  }

  public playVictory(): void {
    this.playTone(440, 660, 0.18, 'triangle', 0.24);
    setTimeout(() => this.playTone(660, 880, 0.28, 'triangle', 0.24), 120);
  }

  public playClick(): void {
    this.playTone(580, 390, 0.05, 'sine', 0.12);
  }
}

export const soundEngine = new SoundEngine();

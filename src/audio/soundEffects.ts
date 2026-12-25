const MUTE_STORAGE_KEY = 'classic-3d-chess.muted.v1';

/**
 * Lightweight zero-asset Web Audio API synthesizer for classic wooden chess sounds.
 */
export class SoundEffects {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor() {
    let saved = false;
    try {
      saved = window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
    } catch {
      saved = false;
    }
    this.muted = saved;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.playSelect();
    }
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private woodKnock(
    ctx: AudioContext,
    when: number,
    freq: number,
    gainPeak: number,
    duration: number,
  ): void {
    // Resonant wooden body thump
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.45, when);
    osc.frequency.exponentialRampToValueAtTime(freq, when + 0.025);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, when + duration);

    oscGain.gain.setValueAtTime(0.0001, when);
    oscGain.gain.linearRampToValueAtTime(gainPeak, when + 0.005);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(when);
    osc.stop(when + duration + 0.01);

    // Short filtered noise transient for tactile wood contact
    const sampleCount = Math.floor(ctx.sampleRate * 0.03);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      channel[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.28));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq * 3.4, when);
    filter.Q.setValueAtTime(2.0, when);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(gainPeak * 0.65, when);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.028);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(when);
  }

  public playSelect(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.woodKnock(ctx, ctx.currentTime, 310, 0.11, 0.055);
  }

  public playMove(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.woodKnock(ctx, ctx.currentTime, 175, 0.24, 0.095);
  }

  public playCapture(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.woodKnock(ctx, t, 240, 0.24, 0.075);
    this.woodKnock(ctx, t + 0.045, 145, 0.28, 0.11);
  }

  public playCastle(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.woodKnock(ctx, t, 185, 0.22, 0.085);
    this.woodKnock(ctx, t + 0.095, 160, 0.22, 0.09);
  }

  public playCheck(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.woodKnock(ctx, t, 180, 0.22, 0.09);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, t + 0.03);
    osc.frequency.exponentialRampToValueAtTime(523.25, t + 0.26);

    gain.gain.setValueAtTime(0.0001, t + 0.03);
    gain.gain.linearRampToValueAtTime(0.11, t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t + 0.03);
    osc.stop(t + 0.3);
  }

  public playGameOver(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = [392.0, 493.88, 587.33]; // Warm G major triad
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const start = t + i * 0.09;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.58);
    });
  }
}

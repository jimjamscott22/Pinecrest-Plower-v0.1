import { HornStyle } from './types';

// Pentatonic winter sleigh-bell / glockenspiel frequencies (C5 -> E6)
const COMBO_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  // Continuous engine loop
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  // Continuous snow-scraping & drift noise loop
  private scrapeGain: GainNode | null = null;
  private scrapeFilter: BiquadFilterNode | null = null;

  private muted = false;
  private initialized = false;
  private lastComboChimeTime = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);
      this.setupContinuousLoops();
      this.initialized = true;
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private setupContinuousLoops(): void {
    if (!this.ctx || !this.masterGain) return;

    // 1. Cozy chugging V8 truck engine synth (sawtooth + sub triangle through warm lowpass)
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 180;
    this.engineFilter.Q.value = 2.0;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.value = 46;

    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 92;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineOsc1.start();
    this.engineOsc2.start();

    // 2. Snow-scraping / drift swoosh noise loop (filtered white noise)
    const bufferLen = this.ctx.sampleRate * 2;
    const noiseBuf = this.ctx.createBuffer(1, bufferLen, this.ctx.sampleRate);
    const channel = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufferLen; i++) {
      channel[i] = Math.random() * 2 - 1;
    }

    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    this.scrapeFilter = this.ctx.createBiquadFilter();
    this.scrapeFilter.type = 'bandpass';
    this.scrapeFilter.frequency.value = 850;
    this.scrapeFilter.Q.value = 1.1;

    this.scrapeGain = this.ctx.createGain();
    this.scrapeGain.gain.value = 0;

    noiseSrc.connect(this.scrapeFilter);
    this.scrapeFilter.connect(this.scrapeGain);
    this.scrapeGain.connect(this.masterGain);
    noiseSrc.start();
  }

  public updateDrivingAudio(
    active: boolean,
    speedNorm: number,
    snowRate: number,
    isDrifting: boolean,
    turboActive: boolean
  ): void {
    if (!this.initialized || !this.ctx || !this.engineGain || !this.engineOsc1 || !this.engineOsc2 || !this.engineFilter || !this.scrapeGain || !this.scrapeFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.scrapeGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const baseFreq = 44 + speedNorm * 62 + (turboActive ? 26 : 0);
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(
      170 + speedNorm * 340 + (turboActive ? 320 : 0),
      now,
      0.06
    );
    this.engineGain.gain.setTargetAtTime(
      0.09 + speedNorm * 0.08 + (turboActive ? 0.06 : 0),
      now,
      0.06
    );

    const scrapeLevel = Math.min(0.28, snowRate * 0.22 + (isDrifting ? 0.12 : 0));
    this.scrapeFilter.frequency.setTargetAtTime(
      isDrifting ? 1350 : 760 + snowRate * 480,
      now,
      0.05
    );
    this.scrapeGain.gain.setTargetAtTime(scrapeLevel, now, 0.04);
  }

  public playComboTick(multiplier: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastComboChimeTime < 0.14) return;
    this.lastComboChimeTime = now;

    const noteIdx = Math.min(COMBO_NOTES.length - 1, Math.max(0, multiplier - 1));
    const freq = COMBO_NOTES[noteIdx];
    this.playBellNote(freq, now, 0.24, 0.18);
  }

  public playComboBank(multiplier: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const root = Math.min(COMBO_NOTES.length - 3, Math.max(0, multiplier - 1));
    this.playBellNote(COMBO_NOTES[root], now, 0.28, 0.22);
    this.playBellNote(COMBO_NOTES[root + 2], now + 0.075, 0.36, 0.24);
  }

  public playDriftSmash(heated: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Punchy cozy snow thump
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);

    // Sparkling reward ping (or warm steam hiss if heated blade)
    this.playBellNote(heated ? 880 : 783.99, now + 0.03, 0.28, 0.22);
    this.playBellNote(heated ? 1318.5 : 1046.5, now + 0.09, 0.34, 0.2);
  }

  public playBump(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playHorn(style: HornStyle): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    if (style === 'classic') {
      // Classic brass two-tone municipal truck honk (F4 + A4)
      for (const freq of [349.23, 440.0]) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        filter.type = 'lowpass';
        filter.frequency.value = 1100;
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.18, now + 0.025);
        g.gain.setValueAtTime(0.16, now + 0.26);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        osc.connect(filter);
        filter.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.4);
      }
    } else if (style === 'alpine') {
      // Playful alpine mountain horn arpeggio (C5 - E5 - G5 - C6)
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        this.playBrassNote(f, now + idx * 0.085, 0.16, 0.16);
      });
    } else {
      // Festive sleigh-bell fanfare (G5 - G5 - G5 - E5 - C6)
      const notes: [number, number, number][] = [
        [783.99, 0.0, 0.14],
        [783.99, 0.11, 0.14],
        [783.99, 0.22, 0.2],
        [659.25, 0.34, 0.14],
        [1046.5, 0.44, 0.34],
      ];
      for (const [f, offset, dur] of notes) {
        this.playBellNote(f, now + offset, dur, 0.26);
      }
    }
  }

  public playShopPurchase(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.playBellNote(659.25, now, 0.18, 0.24);
    this.playBellNote(880.0, now + 0.08, 0.22, 0.25);
    this.playBellNote(1318.51, now + 0.16, 0.35, 0.28);
  }

  public playShiftWarningTick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.playBellNote(987.77, now, 0.12, 0.12);
  }

  public playShiftEnd(passed: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (passed) {
      const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      fanfare.forEach((f, i) => {
        this.playBellNote(f, now + i * 0.09, 0.42, 0.26);
      });
    } else {
      const gentleDown = [440.0, 392.0, 329.63];
      gentleDown.forEach((f, i) => {
        this.playBrassNote(f, now + i * 0.16, 0.26, 0.15);
      });
    }
  }

  private playBellNote(freq: number, startTime: number, dur: number, vol: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2.0, startTime);

    const overGain = this.ctx.createGain();
    overGain.gain.value = 0.28;

    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(vol, startTime + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, startTime + dur);

    osc.connect(g);
    overtone.connect(overGain);
    overGain.connect(g);
    g.connect(this.masterGain);

    osc.start(startTime);
    overtone.start(startTime);
    osc.stop(startTime + dur + 0.02);
    overtone.stop(startTime + dur + 0.02);
  }

  private playBrassNote(freq: number, startTime: number, dur: number, vol: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, startTime);
    filter.type = 'lowpass';
    filter.frequency.value = 1400;

    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(vol, startTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);

    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

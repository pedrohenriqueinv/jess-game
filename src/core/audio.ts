import { MusicSource, RestaurantId } from './types';

type MusicTheme = 'cozy_cafe' | 'jazz_bistro' | 'izakaya' | 'upbeat_diner';
type MusicIntensity = 'normal' | 'rush' | 'overtime';

interface ThemePattern {
  stepMs: number;
  melody: readonly number[];
  bass: readonly number[];
  chords: readonly (readonly number[])[];
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  cutoff: number;
}

const THEME_PATTERNS: Record<MusicTheme, ThemePattern> = {
  // Cafe & Bakery: gentle warm acoustic waltz/piano chords
  cozy_cafe: {
    stepMs: 500,
    melody: [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 698.46, 659.25, 783.99, 1046.5, 783.99, 587.33, 659.25, 523.25, 392.0],
    bass: [130.81, 0, 196.0, 0, 146.83, 0, 220.0, 0, 164.81, 0, 196.0, 0, 196.0, 0, 130.81, 0],
    chords: [
      [261.63, 329.63, 392.0],
      [293.66, 349.23, 440.0],
      [261.63, 329.63, 493.88],
      [293.66, 392.0, 493.88]
    ],
    leadWave: 'triangle',
    bassWave: 'sine',
    cutoff: 1750
  },
  // Michelin & Steakhouse: light bossa nova / smooth jazz maj7-m7
  jazz_bistro: {
    stepMs: 460,
    melody: [587.33, 739.99, 880.0, 659.25, 587.33, 0, 659.25, 783.99, 739.99, 659.25, 554.37, 659.25, 587.33, 493.88, 440.0, 0],
    bass: [146.83, 0, 0, 220.0, 164.81, 0, 246.94, 0, 138.59, 0, 0, 220.0, 146.83, 0, 110.0, 0],
    chords: [
      [293.66, 369.99, 440.0, 523.25],
      [261.63, 329.63, 392.0, 493.88],
      [246.94, 293.66, 369.99, 440.0],
      [220.0, 277.18, 329.63, 392.0]
    ],
    leadWave: 'sine',
    bassWave: 'triangle',
    cutoff: 1650
  },
  // Izakaya Neon: Japanese pentatonic pluck & nocturnal groove
  izakaya: {
    stepMs: 430,
    melody: [523.25, 587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 523.25, 587.33, 659.25, 880.0, 1046.5, 880.0, 783.99, 659.25, 587.33],
    bass: [130.81, 0, 130.81, 196.0, 146.83, 0, 146.83, 220.0, 164.81, 0, 196.0, 0, 146.83, 0, 130.81, 0],
    chords: [
      [261.63, 329.63, 392.0],
      [293.66, 392.0, 440.0],
      [329.63, 392.0, 523.25],
      [293.66, 349.23, 440.0]
    ],
    leadWave: 'triangle',
    bassWave: 'sine',
    cutoff: 2050
  },
  // Diner, Pizzeria, Beach: cheerful bouncy bistro groove
  upbeat_diner: {
    stepMs: 440,
    melody: [523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 880.0, 783.99, 659.25, 523.25],
    bass: [130.81, 196.0, 164.81, 196.0, 174.61, 220.0, 196.0, 146.83, 130.81, 196.0, 164.81, 196.0, 196.0, 146.83, 130.81, 0],
    chords: [
      [261.63, 329.63, 392.0],
      [349.23, 440.0, 523.25],
      [392.0, 493.88, 587.33],
      [261.63, 329.63, 392.0]
    ],
    leadWave: 'triangle',
    bassWave: 'triangle',
    cutoff: 1950
  }
};

function restaurantToTheme(restaurantId: RestaurantId): MusicTheme {
  if (restaurantId === 'cafe' || restaurantId === 'bakery') return 'cozy_cafe';
  if (restaurantId === 'michelin' || restaurantId === 'steakhouse') return 'jazz_bistro';
  if (restaurantId === 'sushi_bar') return 'izakaya';
  return 'upbeat_diner';
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private soundEnabled = true;
  private musicEnabled = true;
  private vibrationEnabled = true;
  private paused = false;
  private inBackground = false;
  private musicSource: MusicSource = 'game';
  private musicVolume = 0.28;
  private musicTimer: number | null = null;
  private musicWanted = false;
  private noteIndex = 0;
  private currentTheme: MusicTheme = 'upbeat_diner';
  private currentIntensity: MusicIntensity = 'normal';
  private activeIntervalMs = 0;
  private unlockedSilent = false;
  private lastSfxTime: Record<string, number> = {};

  private isRunning(): boolean {
    return this.ctx !== null && (this.ctx.state as string) === 'running';
  }

  private ensureContext(): AudioContext | null {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        try {
          this.ctx = new AC();
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.value = 0.72;
          this.masterGain.connect(this.ctx.destination);

          this.musicGain = this.ctx.createGain();
          this.musicGain.gain.value = this.musicVolume * 0.42;
          this.musicFilter = this.ctx.createBiquadFilter();
          this.musicFilter.type = 'lowpass';
          this.musicFilter.frequency.value = THEME_PATTERNS[this.currentTheme].cutoff;
          this.musicFilter.Q.value = 0.7;
          this.musicFilter.connect(this.musicGain);
          this.musicGain.connect(this.masterGain);
          this.updateMusicFilterCutoff();
        } catch {
          this.ctx = null;
          this.masterGain = null;
          this.musicGain = null;
          this.musicFilter = null;
        }
      }
    }
    return this.ctx;
  }

  public configure(sound: boolean, music: boolean, vibration: boolean): void {
    this.soundEnabled = sound;
    this.musicEnabled = music;
    this.vibrationEnabled = vibration;
    if (!music) {
      this.musicWanted = false;
      this.clearMusicInterval();
    }
  }

  public setMusicVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.28));
    this.musicVolume = clamped;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(clamped * 0.42, this.ctx.currentTime, 0.03);
    }
  }

  public setMusicSource(source: MusicSource): void {
    if (this.musicSource === source) return;
    this.musicSource = source;
    if (source === 'spotify') {
      this.clearMusicInterval();
      return;
    }
    if (this.musicWanted && this.musicEnabled && !this.paused && !this.inBackground) {
      this.ensureMusicInterval();
    }
  }

  public setMusicTheme(restaurantId: RestaurantId): void {
    const next = restaurantToTheme(restaurantId);
    if (this.currentTheme === next) return;
    this.currentTheme = next;
    this.updateMusicFilterCutoff();
    if (this.musicTimer !== null) {
      this.clearMusicInterval();
      this.ensureMusicInterval();
    }
  }

  public setMusicIntensity(intensity: MusicIntensity): void {
    if (this.currentIntensity === intensity) return;
    this.currentIntensity = intensity;
    this.updateMusicFilterCutoff();
    if (this.musicTimer !== null) {
      const targetMs = this.computeStepMs();
      if (Math.abs(targetMs - this.activeIntervalMs) > 12) {
        this.clearMusicInterval();
        this.ensureMusicInterval();
      }
    }
  }

  private updateMusicFilterCutoff(): void {
    if (!this.musicFilter || !this.ctx) return;
    const base = THEME_PATTERNS[this.currentTheme].cutoff;
    const mult =
      this.currentIntensity === 'overtime' ? 1.25 : this.currentIntensity === 'rush' ? 1.15 : 1.0;
    this.musicFilter.frequency.setValueAtTime(Math.min(2600, base * mult), this.ctx.currentTime);
  }

  private computeStepMs(): number {
    const base = THEME_PATTERNS[this.currentTheme].stepMs;
    if (this.currentIntensity === 'overtime') return Math.round(base / 1.2);
    if (this.currentIntensity === 'rush') return Math.round(base / 1.14);
    return base;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.clearMusicInterval();
    } else if (this.musicWanted && this.musicEnabled && !this.inBackground && this.musicSource === 'game') {
      this.ensureMusicInterval();
    }
  }

  public suspendForBackground(): void {
    this.inBackground = true;
    this.clearMusicInterval();
    if (this.ctx && (this.ctx.state as string) === 'running') {
      void this.ctx.suspend().catch(() => {});
    }
  }

  public resumeFromForeground(): void {
    this.inBackground = false;
    if (this.ctx && (this.ctx.state as string) !== 'running') {
      void this.ctx.resume().catch(() => {});
    }
    if (this.musicWanted && this.musicEnabled && !this.paused && this.musicSource === 'game') {
      this.ensureMusicInterval();
    }
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Handle both standard 'suspended' and iOS WebKit 'interrupted' states
    if ((ctx.state as string) !== 'running') {
      void ctx.resume().catch(() => {});
    }

    // Play a 1-sample silent buffer once inside a user gesture to unlock iOS Safari audio output
    if (!this.unlockedSilent) {
      try {
        const buffer = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(this.masterGain || ctx.destination);
        src.onended = () => {
          try {
            src.disconnect();
          } catch {
            // ignore
          }
        };
        src.start(0);
        this.unlockedSilent = true;
      } catch {
        // ignore if context refused buffer playback before gesture
      }
    }
  }

  public startMusic(): void {
    this.musicWanted = true;
    if (!this.musicEnabled || this.paused || this.inBackground || this.musicSource !== 'game') return;
    this.ensureMusicInterval();
  }

  public stopMusic(): void {
    this.musicWanted = false;
    this.clearMusicInterval();
  }

  private ensureMusicInterval(): void {
    if (this.musicTimer !== null || this.musicSource !== 'game') return;
    const stepMs = this.computeStepMs();
    this.activeIntervalMs = stepMs;
    this.updateMusicFilterCutoff();

    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled || this.paused || this.inBackground || document.hidden) return;
      if (!this.isRunning()) return;

      const pat = THEME_PATTERNS[this.currentTheme];
      const idx = this.noteIndex++;
      const step = idx % pat.melody.length;
      const melFreq = pat.melody[step];
      const bassFreq = pat.bass[step];
      const stepSec = this.activeIntervalMs / 1000;

      // 1. Warm lead melody through lowpass musicFilter
      if (melFreq > 0) {
        this.scheduleMusicTone(melFreq, pat.leadWave, Math.min(0.36, stepSec * 0.78), 0.028);
      }

      // 2. Soft supportive bassline
      if (bassFreq > 0) {
        this.scheduleMusicTone(bassFreq, pat.bassWave, Math.min(0.45, stepSec * 0.95), 0.024);
      }

      // 3. Soft chord pad on bar boundaries (every 4 steps)
      if (step % 4 === 0) {
        const chord = pat.chords[Math.floor(step / 4) % pat.chords.length];
        for (let i = 0; i < chord.length; i++) {
          this.scheduleMusicTone(
            chord[i],
            'sine',
            stepSec * 3.4,
            this.currentIntensity === 'overtime' ? 0.013 : 0.01,
            i * 0.015
          );
        }
      }

      // 4. Subtle percussive groove pulse during rush hour or overtime
      if (this.currentIntensity !== 'normal' && step % 2 === 1) {
        const tickFreq = this.currentIntensity === 'overtime' ? 1480 : 1180;
        this.scheduleMusicTone(tickFreq, 'triangle', 0.045, 0.012);
      }
    }, stepMs);
  }

  private clearMusicInterval(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public vibrate(ms: number | number[]): void {
    if (!this.vibrationEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(ms);
      } catch {
        // ignore unsupported (e.g., iOS Safari)
      }
    }
  }

  private canPlay(tag: string, minGapMs: number): boolean {
    const now = performance.now();
    const prev = this.lastSfxTime[tag] || 0;
    if (now - prev < minGapMs) return false;
    this.lastSfxTime[tag] = now;
    return true;
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    endFreq?: number,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.isRunning()) {
      this.scheduleTone(freq, type, duration, volume, endFreq, delay);
      return;
    }

    // First-gesture race on iOS Safari: schedule tone right when resume() finishes
    const reqAt = performance.now();
    void ctx
      .resume()
      .then(() => {
        if (this.isRunning() && performance.now() - reqAt < 180) {
          this.scheduleTone(freq, type, duration, volume, endFreq, delay);
        }
      })
      .catch(() => {});
  }

  private scheduleMusicTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    delay = 0
  ): void {
    if (!this.ctx || !this.isRunning()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(this.musicFilter || this.masterGain || this.ctx.destination);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private scheduleTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    endFreq?: number,
    delay = 0
  ): void {
    if (!this.ctx || !this.isRunning()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain || this.ctx.destination);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // ignore already disconnected
      }
    };
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public tap(): void {
    if (!this.soundEnabled || !this.canPlay('tap', 35)) return;
    this.unlock();
    this.playTone(540, 'triangle', 0.07, 0.08, 680);
  }

  public pick(): void {
    if (!this.soundEnabled || !this.canPlay('pick', 40)) return;
    this.unlock();
    this.playTone(440, 'sine', 0.09, 0.1, 620);
  }

  public chop(): void {
    if (!this.soundEnabled || !this.canPlay('chop', 50)) return;
    this.unlock();
    this.playTone(220, 'square', 0.045, 0.06, 120);
    this.vibrate(12);
  }

  public sizzle(): void {
    if (!this.soundEnabled || !this.canPlay('sizzle', 80)) return;
    this.unlock();
    this.playTone(300, 'sawtooth', 0.12, 0.04, 480);
  }

  public readyBell(enhanced = false): void {
    if (!this.soundEnabled || !this.canPlay('readyBell', 120)) return;
    this.unlock();
    this.playTone(880, 'sine', 0.18, enhanced ? 0.14 : 0.12);
    this.playTone(1318.5, 'sine', 0.25, enhanced ? 0.12 : 0.1, undefined, 0.07);
    if (enhanced) {
      this.playTone(1760, 'triangle', 0.22, 0.1, undefined, 0.14);
    }
    this.vibrate(enhanced ? [18, 30, 18] : 18);
  }

  public burnWarn(enhanced = false): void {
    if (!this.soundEnabled || !this.canPlay('burnWarn', 380)) return;
    this.unlock();
    this.playTone(310, 'sawtooth', 0.12, enhanced ? 0.1 : 0.08, 250);
    if (enhanced) {
      this.playTone(440, 'triangle', 0.11, 0.1, 310, 0.12);
      this.vibrate([22, 25, 22]);
    }
  }

  public coin(combo = 1): void {
    if (!this.soundEnabled || !this.canPlay('coin', 60)) return;
    this.unlock();
    const scale = [1, 1.06, 1.12, 1.2, 1.26, 1.34, 1.42, 1.5] as const;
    const idx = Math.max(0, Math.min(scale.length - 1, Math.floor(combo) - 1));
    const mult = scale[idx];
    this.playTone(987.77 * mult, 'triangle', 0.09, 0.12);
    this.playTone(1318.51 * mult, 'triangle', 0.18, 0.12, undefined, 0.06);
    this.vibrate(20);
  }

  public perfectHit(): void {
    if (!this.soundEnabled || !this.canPlay('perfectHit', 90)) return;
    this.unlock();
    this.playTone(1174.66, 'sine', 0.14, 0.095);
    this.playTone(1760.0, 'sine', 0.22, 0.085, undefined, 0.05);
    this.vibrate(14);
  }

  public feverStart(): void {
    if (!this.soundEnabled || !this.canPlay('feverStart', 400)) return;
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.playTone(n, 'sine', 0.26, 0.075, undefined, i * 0.055));
    this.playTone(1318.51, 'triangle', 0.3, 0.06, undefined, 0.22);
    this.vibrate([16, 24, 24]);
  }

  public teleport(): void {
    if (!this.soundEnabled || !this.canPlay('teleport', 45)) return;
    this.unlock();
    this.playTone(420, 'sine', 0.12, 0.1, 960);
  }

  public trash(): void {
    if (!this.soundEnabled || !this.canPlay('trash', 60)) return;
    this.unlock();
    this.playTone(180, 'triangle', 0.14, 0.1, 90);
  }

  public sad(): void {
    if (!this.soundEnabled || !this.canPlay('sad', 150)) return;
    this.unlock();
    this.playTone(340, 'triangle', 0.16, 0.09, 210);
  }

  public victory(): void {
    if (!this.soundEnabled || !this.canPlay('victory', 300)) return;
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.playTone(n, 'triangle', 0.22, 0.12, undefined, i * 0.09));
    this.vibrate([30, 40, 60]);
  }

  public aromaWave(): void {
    if (!this.soundEnabled || !this.canPlay('aromaWave', 260)) return;
    this.unlock();
    this.playTone(587.33, 'sine', 0.22, 0.09, 880);
    this.playTone(783.99, 'triangle', 0.26, 0.08, 1174.66, 0.08);
  }

  public vipArrive(): void {
    if (!this.soundEnabled || !this.canPlay('vipArrive', 300)) return;
    this.unlock();
    this.playTone(783.99, 'triangle', 0.12, 0.11);
    this.playTone(987.77, 'triangle', 0.14, 0.11, undefined, 0.08);
    this.playTone(1174.66, 'sine', 0.24, 0.13, undefined, 0.16);
    this.vibrate([20, 25, 30]);
  }

  public comboMilestone(): void {
    if (!this.soundEnabled || !this.canPlay('comboMilestone', 220)) return;
    this.unlock();
    this.playTone(659.25, 'triangle', 0.12, 0.1);
    this.playTone(880, 'triangle', 0.14, 0.11, undefined, 0.06);
    this.playTone(1318.51, 'sine', 0.2, 0.12, undefined, 0.12);
  }

  public flambe(): void {
    if (!this.soundEnabled || !this.canPlay('flambe', 180)) return;
    this.unlock();
    this.playTone(260, 'sawtooth', 0.16, 0.08, 620);
    this.playTone(520, 'triangle', 0.2, 0.07, 220, 0.07);
    this.vibrate(22);
  }
}

export const audio = new SoundEngine();

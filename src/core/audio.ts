import { MusicSource, RestaurantId } from './types';

type MusicTheme = RestaurantId;
type MusicIntensity = 'normal' | 'rush' | 'overtime';

type LeadTimbre =
  | 'marimba_piano'
  | 'acoustic_guitar'
  | 'mandolin'
  | 'celesta'
  | 'tropical_marimba'
  | 'koto_bell'
  | 'mellow_rhodes'
  | 'bistro_chanson';

type AccompStyle =
  | 'bounce_piano'
  | 'waltz_strum'
  | 'tarantella_mandolin'
  | 'musicbox_arp'
  | 'bossa_clave'
  | 'izakaya_koto'
  | 'rhodes_groove'
  | 'jazz_waltz';

interface ThemePattern {
  stepMs: number;
  melody: readonly number[]; // 32 steps: 16 steps Section A + 16 steps Section B
  bass: readonly number[]; // 32 steps: 16 steps Section A + 16 steps Section B
  chords: readonly (readonly number[])[]; // 8 bars (4 steps per bar: 4 A + 4 B)
  leadTimbre: LeadTimbre;
  accomp: AccompStyle;
  bassWave: OscillatorType;
  cutoff: number;
  normalBrush: boolean;
}

// Equal-temperament note frequencies (A4 = 440 Hz), kept >= G2 (98 Hz) for warm iPhone speaker playback
const N = {
  G2: 98.0,
  Ab2: 103.83,
  A2: 110.0,
  Bb2: 116.54,
  B2: 123.47,
  C3: 130.81,
  Cs3: 138.59,
  D3: 146.83,
  Eb3: 155.56,
  E3: 164.81,
  F3: 174.61,
  Fs3: 185.0,
  G3: 196.0,
  Ab3: 207.65,
  A3: 220.0,
  Bb3: 233.08,
  B3: 246.94,
  C4: 261.63,
  Cs4: 277.18,
  D4: 293.66,
  Eb4: 311.13,
  E4: 329.63,
  F4: 349.23,
  Fs4: 369.99,
  G4: 392.0,
  Ab4: 415.3,
  A4: 440.0,
  Bb4: 466.16,
  B4: 493.88,
  C5: 523.25,
  Cs5: 554.37,
  D5: 587.33,
  Eb5: 622.25,
  E5: 659.25,
  F5: 698.46,
  Fs5: 739.99,
  G5: 783.99,
  Ab5: 830.61,
  A5: 880.0,
  Bb5: 932.33,
  B5: 987.77,
  C6: 1046.5
} as const;

const THEME_PATTERNS: Record<MusicTheme, ThemePattern> = {
  // 1. Diner (C Major): cheerful upbeat Americana / light marimba-piano bounce
  diner: {
    stepMs: 365,
    melody: [
      // Section A (C - F - G7 - C)
      N.E5, N.G5, N.A5, N.G5,
      N.A5, 0, N.F5, N.A5,
      N.G5, N.F5, N.E5, N.D5,
      N.E5, N.G5, N.C5, 0,
      // Section B (Am7 - Dm7 - G7 - C)
      N.A5, N.G5, N.E5, N.G5,
      N.F5, N.A5, N.G5, N.F5,
      N.G5, N.B5, N.A5, N.G5,
      N.E5, N.D5, N.C5, 0
    ],
    bass: [
      N.C3, 0, N.G3, 0,
      N.F3, 0, N.C3, 0,
      N.G3, 0, N.D3, 0,
      N.C3, N.G3, N.C3, 0,
      N.A2, 0, N.E3, 0,
      N.D3, 0, N.A3, 0,
      N.G2, 0, N.D3, N.G3,
      N.C3, N.G3, N.C3, 0
    ],
    chords: [
      [N.C4, N.E4, N.G4],
      [N.C4, N.F4, N.A4],
      [N.B3, N.D4, N.F4, N.G4],
      [N.C4, N.E4, N.G4],
      [N.A3, N.C4, N.E4, N.G4],
      [N.D4, N.F4, N.A4],
      [N.B3, N.D4, N.F4, N.G4],
      [N.C4, N.E4, N.G4]
    ],
    leadTimbre: 'marimba_piano',
    accomp: 'bounce_piano',
    bassWave: 'triangle',
    cutoff: 1920,
    normalBrush: true
  },

  // 2. Cafe (G Major): cozy acoustic café waltz / plucked guitar & warm electric piano
  cafe: {
    stepMs: 600,
    melody: [
      // Section A (Gmaj7 - Em7 - Am7 - D7)
      N.B4, N.D5, N.G5, N.Fs5,
      N.E5, 0, N.B4, N.D5,
      N.C5, N.E5, N.G5, N.E5,
      N.D5, 0, N.A4, 0,
      // Section B (Cmaj7 - Bm7 - Am7 - D9)
      N.E5, N.G5, N.B5, N.G5,
      N.Fs5, N.D5, N.B4, N.D5,
      N.E5, N.C5, N.B4, N.A4,
      N.C5, N.B4, N.A4, 0
    ],
    bass: [
      N.G2, 0, N.D3, 0,
      N.E3, 0, N.B2, 0,
      N.A2, 0, N.E3, 0,
      N.D3, 0, N.A2, 0,
      N.C3, 0, N.G3, 0,
      N.B2, 0, N.Fs3, 0,
      N.A2, 0, N.E3, 0,
      N.D3, 0, N.A2, N.D3
    ],
    chords: [
      [N.B3, N.D4, N.Fs4],
      [N.B3, N.E4, N.G4],
      [N.C4, N.E4, N.G4],
      [N.C4, N.D4, N.Fs4],
      [N.C4, N.E4, N.B4],
      [N.B3, N.D4, N.Fs4],
      [N.C4, N.E4, N.G4],
      [N.C4, N.E4, N.Fs4]
    ],
    leadTimbre: 'acoustic_guitar',
    accomp: 'waltz_strum',
    bassWave: 'sine',
    cutoff: 1680,
    normalBrush: false
  },

  // 3. Pizzeria (D Major): sunny Mediterranean / gentle tarantella mandolin groove
  pizzeria: {
    stepMs: 480,
    melody: [
      // Section A (D - A7 - Bm - G)
      N.Fs5, N.A5, N.Fs5, N.D5,
      N.E5, N.G5, N.E5, N.Cs5,
      N.D5, N.Fs5, N.B5, N.Fs5,
      N.G5, N.D5, N.B4, 0,
      // Section B (Em - A7 - D - A7)
      N.E5, N.G5, N.B5, N.G5,
      N.A5, N.G5, N.E5, N.Cs5,
      N.D5, N.Fs5, N.A5, N.Fs5,
      N.E5, N.Fs5, N.E5, 0
    ],
    bass: [
      N.D3, N.A2, N.D3, N.A2,
      N.A2, N.E3, N.A2, N.E3,
      N.B2, N.Fs3, N.B2, N.Fs3,
      N.G2, N.D3, N.G2, 0,
      N.E3, N.B2, N.E3, N.B2,
      N.A2, N.E3, N.A2, N.E3,
      N.D3, N.A2, N.D3, N.Fs3,
      N.A2, N.E3, N.A2, 0
    ],
    chords: [
      [N.D4, N.Fs4, N.A4],
      [N.Cs4, N.E4, N.G4],
      [N.B3, N.D4, N.Fs4],
      [N.B3, N.D4, N.G4],
      [N.B3, N.E4, N.G4],
      [N.Cs4, N.E4, N.G4],
      [N.D4, N.Fs4, N.A4],
      [N.Cs4, N.E4, N.A4]
    ],
    leadTimbre: 'mandolin',
    accomp: 'tarantella_mandolin',
    bassWave: 'triangle',
    cutoff: 2020,
    normalBrush: true
  },

  // 4. Bakery (F Major): sweet delicate celesta / music-box sparkle
  bakery: {
    stepMs: 455,
    melody: [
      // Section A (F - Am7 - Bbmaj7 - C)
      N.A5, N.C6, N.A5, N.F5,
      N.G5, N.E5, N.C5, 0,
      N.F5, N.A5, N.Bb5, N.A5,
      N.G5, 0, N.E5, 0,
      // Section B (Dm7 - Gm7 - C9 - F)
      N.A5, N.F5, N.D5, N.F5,
      N.G5, N.Bb5, N.A5, N.G5,
      N.E5, N.G5, N.C6, N.Bb5,
      N.A5, N.G5, N.F5, 0
    ],
    bass: [
      N.F3, 0, N.C3, 0,
      N.A2, 0, N.E3, 0,
      N.Bb2, 0, N.F3, 0,
      N.C3, 0, N.G3, 0,
      N.D3, 0, N.A2, 0,
      N.G2, 0, N.D3, 0,
      N.C3, 0, N.G3, 0,
      N.F3, 0, N.C3, 0
    ],
    chords: [
      [N.C4, N.F4, N.A4],
      [N.C4, N.E4, N.G4],
      [N.D4, N.F4, N.A4],
      [N.C4, N.E4, N.G4],
      [N.D4, N.F4, N.A4],
      [N.D4, N.G4, N.Bb4],
      [N.C4, N.E4, N.Bb4],
      [N.C4, N.F4, N.A4]
    ],
    leadTimbre: 'celesta',
    accomp: 'musicbox_arp',
    bassWave: 'sine',
    cutoff: 2150,
    normalBrush: false
  },

  // 5. Beach (Eb Major): relaxed tropical bossa nova / warm marimba sway
  beach: {
    stepMs: 385,
    melody: [
      // Section A (Ebmaj7 - Cm7 - Fm7 - Bb9)
      N.G5, 0, N.Bb5, N.G5,
      0, N.Eb5, N.G5, N.F5,
      N.Eb5, N.C5, N.Ab4, N.C5,
      N.D5, 0, N.F5, 0,
      // Section B (Abmaj7 - Gm7 - Fm7 - Bb13)
      N.G5, N.Eb5, N.C5, N.Eb5,
      N.F5, N.D5, N.Bb4, N.D5,
      N.Eb5, N.F5, N.G5, N.Eb5,
      N.D5, N.C5, N.Bb4, 0
    ],
    bass: [
      N.Eb3, 0, 0, N.Bb2,
      N.C3, 0, 0, N.G2,
      N.F3, 0, 0, N.C3,
      N.Bb2, 0, 0, N.F3,
      N.Ab2, 0, 0, N.Eb3,
      N.G2, 0, 0, N.D3,
      N.F3, 0, 0, N.C3,
      N.Bb2, 0, N.F3, 0
    ],
    chords: [
      [N.G3, N.Bb3, N.D4],
      [N.G3, N.Bb3, N.Eb4],
      [N.Ab3, N.C4, N.Eb4],
      [N.Ab3, N.C4, N.D4],
      [N.G3, N.C4, N.Eb4],
      [N.G3, N.Bb3, N.F4],
      [N.Ab3, N.C4, N.Eb4],
      [N.Ab3, N.D4, N.G4]
    ],
    leadTimbre: 'tropical_marimba',
    accomp: 'bossa_clave',
    bassWave: 'sine',
    cutoff: 1780,
    normalBrush: true
  },

  // 6. Sushi Bar (Nocturnal Yo Pentatonic): atmospheric night izakaya koto/bell pluck
  sushi_bar: {
    stepMs: 455,
    melody: [
      // Section A (Em - Dsus2 - Gadd9 - Asus4)
      N.E5, N.G5, N.A5, N.B5,
      N.A5, 0, N.G5, N.E5,
      N.D5, N.E5, N.G5, N.A5,
      N.E5, 0, N.D5, 0,
      // Section B (Bm7 - G6 - Asus4 - Em9)
      N.B5, N.A5, N.G5, N.A5,
      N.G5, N.E5, N.D5, N.E5,
      N.A5, N.G5, N.E5, N.D5,
      N.E5, 0, N.B4, 0
    ],
    bass: [
      N.E3, 0, N.B2, 0,
      N.D3, 0, N.A2, 0,
      N.G2, 0, N.D3, 0,
      N.A2, 0, N.E3, 0,
      N.B2, 0, N.E3, 0,
      N.G2, 0, N.D3, 0,
      N.A2, 0, N.D3, 0,
      N.E3, 0, N.B2, 0
    ],
    chords: [
      [N.B3, N.E4, N.G4],
      [N.A3, N.D4, N.E4],
      [N.B3, N.D4, N.A4],
      [N.A3, N.D4, N.E4],
      [N.B3, N.D4, N.A4],
      [N.B3, N.D4, N.E4],
      [N.A3, N.D4, N.E4],
      [N.B3, N.D4, N.G4]
    ],
    leadTimbre: 'koto_bell',
    accomp: 'izakaya_koto',
    bassWave: 'sine',
    cutoff: 1960,
    normalBrush: true
  },

  // 7. Steakhouse (Bb Major / Gm7): warm smokehouse jazz-folk walking bass + mellow Rhodes chords
  steakhouse: {
    stepMs: 415,
    melody: [
      // Section A (Bbmaj7 - Gm7 - Cm9 - F9)
      N.D5, N.F5, N.A5, N.G5,
      N.F5, 0, N.D5, N.Bb4,
      N.C5, N.Eb5, N.G5, N.F5,
      N.Eb5, 0, N.C5, 0,
      // Section B (Ebmaj7 - Dm7 - Cm7 - F9)
      N.G5, N.F5, N.D5, N.Bb4,
      N.F5, N.A5, N.G5, N.F5,
      N.Eb5, N.G5, N.F5, N.Eb5,
      N.D5, N.C5, N.A4, 0
    ],
    bass: [
      N.Bb2, N.D3, N.F3, N.A2,
      N.G2, N.Bb2, N.D3, N.F3,
      N.C3, N.Eb3, N.G3, N.D3,
      N.F3, N.C3, N.A2, N.C3,
      N.Eb3, N.G3, N.Bb2, N.D3,
      N.D3, N.F3, N.A2, N.C3,
      N.C3, N.Eb3, N.G2, N.Bb2,
      N.F3, N.Eb3, N.D3, N.C3
    ],
    chords: [
      [N.Bb3, N.D4, N.F4, N.A4],
      [N.G3, N.Bb3, N.D4, N.F4],
      [N.C4, N.Eb4, N.G4, N.Bb4],
      [N.A3, N.C4, N.Eb4, N.G4],
      [N.Bb3, N.D4, N.G4],
      [N.A3, N.C4, N.F4],
      [N.Bb3, N.Eb4, N.G4],
      [N.A3, N.C4, N.Eb4]
    ],
    leadTimbre: 'mellow_rhodes',
    accomp: 'rhodes_groove',
    bassWave: 'triangle',
    cutoff: 1620,
    normalBrush: true
  },

  // 8. Michelin (A Major / F#m9): elegant French bistro jazz waltz with lush chords
  michelin: {
    stepMs: 650,
    melody: [
      // Section A (Amaj9 - F#m9 - Bm7 - E9)
      N.E5, N.Ab5, N.A5, N.E5,
      N.Fs5, 0, N.E5, N.Cs5,
      N.D5, N.Fs5, N.A5, N.Fs5,
      N.E5, 0, N.B4, 0,
      // Section B (Dmaj7 - C#m7 - Bm7 - E9)
      N.Fs5, N.A5, N.B5, N.A5,
      N.Ab5, N.E5, N.Cs5, N.E5,
      N.Fs5, N.D5, N.B4, N.D5,
      N.E5, N.Fs5, N.Ab5, 0
    ],
    bass: [
      N.A2, 0, N.E3, 0,
      N.Fs3, 0, N.Cs3, 0,
      N.B2, 0, N.Fs3, 0,
      N.E3, 0, N.B2, 0,
      N.D3, 0, N.A2, 0,
      N.Cs3, 0, N.Ab2, 0,
      N.B2, 0, N.Fs3, 0,
      N.E3, 0, N.B2, N.E3
    ],
    chords: [
      [N.Cs4, N.E4, N.Ab4, N.B4],
      [N.A3, N.Cs4, N.E4, N.Ab4],
      [N.B3, N.D4, N.Fs4, N.A4],
      [N.Ab3, N.B3, N.D4, N.Fs4],
      [N.Cs4, N.Fs4, N.A4],
      [N.B3, N.E4, N.Ab4],
      [N.A3, N.D4, N.Fs4],
      [N.Ab3, N.B3, N.D4, N.Fs4]
    ],
    leadTimbre: 'bistro_chanson',
    accomp: 'jazz_waltz',
    bassWave: 'sine',
    cutoff: 1720,
    normalBrush: false
  }
};

function restaurantToTheme(restaurantId: RestaurantId): MusicTheme {
  return Object.prototype.hasOwnProperty.call(THEME_PATTERNS, restaurantId)
    ? restaurantId
    : 'diner';
}

export const DEFAULT_MUSIC_VOLUME = 0.4;
const MUSIC_BUS_MAX_GAIN = 0.92;
const MUSIC_VOICE_SCALE = 5.0;
const BRUSH_VOICE_SCALE = 4.0;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private brushSoftFilter: BiquadFilterNode | null = null;
  private brushAccentFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private soundEnabled = true;
  private musicEnabled = true;
  private vibrationEnabled = true;
  private paused = false;
  private inBackground = false;
  private musicSource: MusicSource = 'game';
  private musicVolume = DEFAULT_MUSIC_VOLUME;
  private musicTimer: number | null = null;
  private musicWanted = false;
  private noteIndex = 0;
  private currentTheme: MusicTheme = 'diner';
  private currentIntensity: MusicIntensity = 'normal';
  private activeIntervalMs = 0;
  private lastMusicStepMs = -Infinity;
  private unlockedSilent = false;
  private lastSfxTime: Record<string, number> = {};

  private isRunning(): boolean {
    return this.ctx !== null && (this.ctx.state as string) === 'running';
  }

  private ensureContext(): AudioContext | null {
    if (!this.ctx && typeof window !== 'undefined') {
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
          this.musicGain.gain.value = this.musicVolume * MUSIC_BUS_MAX_GAIN;

          this.musicFilter = this.ctx.createBiquadFilter();
          this.musicFilter.type = 'lowpass';
          this.musicFilter.frequency.value = THEME_PATTERNS[this.currentTheme].cutoff;
          this.musicFilter.Q.value = 0.7;
          this.musicFilter.connect(this.musicGain);
          this.musicGain.connect(this.masterGain);

          // Create cached brush/shaker noise buffer & shared bandpass filters ONCE per AudioContext
          this.initBrushPipeline(this.ctx);
          this.updateMusicFilterCutoff(true);
        } catch {
          this.ctx = null;
          this.masterGain = null;
          this.musicGain = null;
          this.musicFilter = null;
          this.brushSoftFilter = null;
          this.brushAccentFilter = null;
          this.noiseBuffer = null;
        }
      }
    }
    return this.ctx;
  }

  private initBrushPipeline(ctx: AudioContext): void {
    try {
      const soft = ctx.createBiquadFilter();
      soft.type = 'bandpass';
      soft.frequency.value = 2850;
      soft.Q.value = 2.4;
      soft.connect(this.musicGain || this.masterGain || ctx.destination);
      this.brushSoftFilter = soft;

      const accent = ctx.createBiquadFilter();
      accent.type = 'bandpass';
      accent.frequency.value = 1850;
      accent.Q.value = 2.1;
      accent.connect(this.musicGain || this.masterGain || ctx.destination);
      this.brushAccentFilter = accent;

      const sampleRate = ctx.sampleRate || 44100;
      const length = Math.max(128, Math.floor(sampleRate * 0.12));
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        prev = prev * 0.42 + white * 0.58;
        data[i] = prev;
      }
      this.noiseBuffer = buffer;
    } catch {
      this.brushSoftFilter = null;
      this.brushAccentFilter = null;
      this.noiseBuffer = null;
    }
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
    const clamped = Math.max(
      0,
      Math.min(1, Number.isFinite(volume) ? volume : DEFAULT_MUSIC_VOLUME)
    );
    this.musicVolume = clamped;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        clamped * MUSIC_BUS_MAX_GAIN,
        this.ctx.currentTime,
        0.03
      );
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
    this.noteIndex = 0;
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

  private updateMusicFilterCutoff(immediate = false): void {
    if (!this.musicFilter || !this.ctx) return;
    const base = THEME_PATTERNS[this.currentTheme].cutoff;
    const mult =
      this.currentIntensity === 'overtime' ? 1.2 : this.currentIntensity === 'rush' ? 1.12 : 1.0;
    const target = Math.min(2650, base * mult);
    if (immediate) {
      this.musicFilter.frequency.setValueAtTime(target, this.ctx.currentTime);
    } else {
      this.musicFilter.frequency.setTargetAtTime(target, this.ctx.currentTime, 0.06);
    }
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
      void ctx
        .resume()
        .then(() => {
          if (
            this.musicWanted &&
            this.musicEnabled &&
            !this.paused &&
            !this.inBackground &&
            this.musicSource === 'game'
          ) {
            this.ensureMusicInterval(true);
            const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
            const stepMs = this.activeIntervalMs || this.computeStepMs();
            if (this.isRunning() && nowMs - this.lastMusicStepMs >= stepMs * 0.6) {
              this.playNextMusicStep();
            }
          }
        })
        .catch(() => {});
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
    this.ensureMusicInterval(true);
  }

  public stopMusic(): void {
    this.musicWanted = false;
    this.clearMusicInterval();
  }

  private playNextMusicStep(): void {
    const docHidden = typeof document !== 'undefined' && document.hidden;
    if (!this.musicEnabled || this.paused || this.inBackground || docHidden) return;
    if (!this.isRunning()) return;

    this.lastMusicStepMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const pat = THEME_PATTERNS[this.currentTheme];
    const idx = this.noteIndex++;
    const step = idx % pat.melody.length;
    const melFreq = pat.melody[step];
    const bassFreq = pat.bass[step];
    const stepSec = (this.activeIntervalMs || pat.stepMs) / 1000;
    const barIdx = Math.floor(step / 4) % pat.chords.length;
    const chord = pat.chords[barIdx];

    // 1. Warm expressive lead melody with restaurant-specific timbre
    if (melFreq > 0) {
      this.scheduleLeadNote(melFreq, pat.leadTimbre, stepSec, step);
    }

    // 2. Warm supportive bassline (fundamental + soft 2nd harmonic for iPhone speaker presence)
    if (bassFreq > 0) {
      this.scheduleBassNote(bassFreq, pat.bassWave, stepSec);
    }

    // 3. Genre-tailored harmonic accompaniment & chord voicings
    this.scheduleAccompaniment(chord, pat.accomp, step, stepSec);

    // 4. Ultra-soft bandpass noise brush / shaker pulse
    this.schedulePercussion(pat, step, stepSec);
  }

  private ensureMusicInterval(playImmediate = false): void {
    if (this.musicTimer !== null || this.musicSource !== 'game') return;
    if (typeof window === 'undefined') return;
    const stepMs = this.computeStepMs();
    this.activeIntervalMs = stepMs;
    this.updateMusicFilterCutoff();

    if (playImmediate && this.isRunning()) {
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (nowMs - this.lastMusicStepMs >= stepMs * 0.6) {
        this.playNextMusicStep();
      }
    }

    this.musicTimer = window.setInterval(() => {
      this.playNextMusicStep();
    }, stepMs);
  }

  private clearMusicInterval(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleLeadNote(
    freq: number,
    timbre: LeadTimbre,
    stepSec: number,
    step: number
  ): void {
    const intensityBoost = this.currentIntensity === 'overtime' ? 1.08 : 1.0;

    switch (timbre) {
      case 'marimba_piano': {
        const dur = Math.min(0.36, stepSec * 0.84);
        this.scheduleMusicVoice(freq, 'triangle', dur, 0.024 * intensityBoost, 0, 0.008);
        this.scheduleMusicVoice(freq * 2, 'sine', dur * 0.45, 0.006 * intensityBoost, 0, 0.006);
        break;
      }
      case 'acoustic_guitar': {
        const dur = Math.min(0.54, stepSec * 0.88);
        this.scheduleMusicVoice(freq, 'triangle', dur, 0.023 * intensityBoost, 0, 0.01);
        this.scheduleMusicVoice(freq * 2, 'sine', dur * 0.36, 0.0055 * intensityBoost, 0, 0.007);
        break;
      }
      case 'mandolin': {
        const dur = Math.min(0.32, stepSec * 0.62);
        this.scheduleMusicVoice(freq, 'triangle', dur, 0.022 * intensityBoost, 0, 0.006);
        this.scheduleMusicVoice(freq * 2, 'sine', dur * 0.42, 0.0065 * intensityBoost, 0, 0.005);
        // Gentle sunny mandolin double-pluck shimmer on accented bar beats
        if (step % 4 === 0 || step % 4 === 2) {
          this.scheduleMusicVoice(
            freq,
            'triangle',
            dur * 0.72,
            0.011 * intensityBoost,
            stepSec * 0.33,
            0.006,
            3
          );
        }
        break;
      }
      case 'celesta': {
        const dur = Math.min(0.58, stepSec * 1.15);
        this.scheduleMusicVoice(freq, 'sine', dur, 0.022 * intensityBoost, 0, 0.006);
        this.scheduleMusicVoice(freq * 2, 'sine', dur * 0.55, 0.006 * intensityBoost, 0, 0.005);
        // Whisper-soft music-box bell shimmer
        this.scheduleMusicVoice(freq * 3, 'sine', Math.min(0.14, dur * 0.28), 0.0018, 0, 0.004);
        break;
      }
      case 'tropical_marimba': {
        const dur = Math.min(0.42, stepSec * 0.92);
        this.scheduleMusicVoice(freq, 'sine', dur, 0.023 * intensityBoost, 0, 0.008);
        this.scheduleMusicVoice(freq, 'triangle', dur * 0.52, 0.008 * intensityBoost, 0, 0.007, 3);
        this.scheduleMusicVoice(freq * 2, 'sine', 0.075, 0.0045, 0, 0.005);
        break;
      }
      case 'koto_bell': {
        const dur = Math.min(0.54, stepSec * 1.05);
        this.scheduleMusicVoice(freq, 'triangle', dur, 0.021 * intensityBoost, 0, 0.007);
        this.scheduleMusicVoice(freq * 2, 'sine', dur * 0.48, 0.0058 * intensityBoost, 0, 0.005, 4);
        break;
      }
      case 'mellow_rhodes': {
        const dur = Math.min(0.56, stepSec * 1.18);
        this.scheduleMusicVoice(freq, 'sine', dur, 0.016 * intensityBoost, 0, 0.016, -3.5);
        this.scheduleMusicVoice(freq, 'sine', dur, 0.014 * intensityBoost, 0, 0.018, 3.5);
        this.scheduleMusicVoice(freq * 2, 'sine', 0.1, 0.0038, 0, 0.006);
        break;
      }
      case 'bistro_chanson': {
        const dur = Math.min(0.62, stepSec * 0.92);
        this.scheduleMusicVoice(freq, 'triangle', dur, 0.017 * intensityBoost, 0, 0.026);
        this.scheduleMusicVoice(freq, 'sine', dur, 0.013 * intensityBoost, 0, 0.03, 5);
        break;
      }
    }
  }

  private scheduleBassNote(freq: number, wave: OscillatorType, stepSec: number): void {
    const dur = Math.min(0.52, stepSec * 0.94);
    this.scheduleMusicVoice(freq, wave, dur, 0.022, 0, 0.014);
    // Gentle 2nd harmonic gives bass clear warmth on small iPhone speakers without muddying mix
    this.scheduleMusicVoice(freq * 2, 'sine', dur * 0.68, 0.005, 0, 0.012);
  }

  private scheduleAccompaniment(
    chord: readonly number[],
    style: AccompStyle,
    step: number,
    stepSec: number
  ): void {
    const padGain = this.currentIntensity === 'overtime' ? 0.011 : 0.009;

    switch (style) {
      case 'bounce_piano': {
        if (step % 4 === 0) {
          for (let i = 0; i < chord.length; i++) {
            this.scheduleMusicVoice(chord[i], 'sine', stepSec * 2.1, padGain, i * 0.014, 0.018);
          }
        } else if (step % 4 === 2) {
          for (let i = 0; i < chord.length; i++) {
            this.scheduleMusicVoice(chord[i], 'triangle', stepSec * 0.65, padGain * 0.62, i * 0.01, 0.012);
          }
        }
        break;
      }

      case 'waltz_strum': {
        // Authentic cozy café waltz: warm strummed guitar/e-piano on triplet beats 2 & 3
        if (step % 4 === 0) {
          for (let i = 0; i < chord.length; i++) {
            this.scheduleMusicVoice(chord[i], 'sine', stepSec * 3.1, padGain * 0.85, i * 0.016, 0.024);
          }
        }
        const beat2 = stepSec * 0.34;
        const beat3 = stepSec * 0.68;
        for (let i = 0; i < chord.length; i++) {
          this.scheduleMusicVoice(chord[i], 'triangle', stepSec * 0.28, padGain * 0.52, beat2 + i * 0.008, 0.01);
          this.scheduleMusicVoice(chord[i], 'sine', stepSec * 0.26, padGain * 0.44, beat3 + i * 0.008, 0.01);
        }
        break;
      }

      case 'tarantella_mandolin': {
        // Sunny Mediterranean 6/8 mandolin chord lilt on triplet beats 2 & 3
        if (step % 4 === 0) {
          for (let i = 0; i < chord.length; i++) {
            this.scheduleMusicVoice(chord[i], 'sine', stepSec * 1.9, padGain * 0.8, i * 0.012, 0.016);
          }
        }
        const off1 = stepSec * 0.34;
        const off2 = stepSec * 0.67;
        for (let i = 0; i < chord.length; i++) {
          this.scheduleMusicVoice(chord[i], 'triangle', stepSec * 0.22, padGain * 0.45, off1 + i * 0.006, 0.008);
          this.scheduleMusicVoice(chord[i], 'triangle', stepSec * 0.24, padGain * 0.56, off2 + i * 0.006, 0.008);
        }
        break;
      }

      case 'musicbox_arp': {
        // Delicate rolling harp/celesta arpeggio on bar start + sweet twinkle echo mid-bar
        if (step % 4 === 0) {
          for (let i = 0; i < chord.length; i++) {
            this.scheduleMusicVoice(chord[i], 'sine', stepSec * 2.9, padGain * 0.9, i * 0.065, 0.014);
          }
        } else if (step % 4 === 2 && chord.length > 0) {
          const sparkleNote = chord[chord.length - 1] * 2;
          this.scheduleMusicVoice(sparkleNote, 'sine', stepSec * 1.1, padGain * 0.55, 0.02, 0.008);
        }
        break;
      }

      case 'bossa_clave': {
        // Classic Brazilian bossa nova syncopated clave comping (0, 3, 6, 10, 13 of each 16-step phrase)
        const m = step % 16;
        if (m === 0 || m === 3 || m === 6 || m === 10 || m === 13) {
          const dur = m === 0 || m === 6 ? stepSec * 1.55 : stepSec * 0.85;
          const v = m === 0 || m === 10 ? padGain * 0.95 : padGain * 0.72;
          for (let i = 0; i < chord.length; i++) {
            this.scheduleMusicVoice(chord[i], 'sine', dur, v, i * 0.011, 0.014);
          }
        }
        break;
      }

      case 'izakaya_koto': {
        // Open nocturnal koto sweep on bar boundaries + delicate bell resonance
        if (step % 4 === 0) {
          for (let i = 0; i < chord.length; i++) {
            this.scheduleMusicVoice(chord[i], 'triangle', stepSec * 2.6, padGain * 0.78, i * 0.032, 0.01);
          }
        } else if (step % 8 === 6 && chord.length > 0) {
          const bellFreq = chord[chord.length - 1] * 2;
          this.scheduleMusicVoice(bellFreq, 'sine', stepSec * 1.6, padGain * 0.52, 0.01, 0.008);
        }
        break;
      }

      case 'rhodes_groove': {
        // Velvety smokehouse Rhodes chords with warm gentle detune on bar starts + relaxed mid-bar comp
        if (step % 4 === 0) {
          for (let i = 0; i < chord.length; i++) {
            this.scheduleMusicVoice(chord[i], 'sine', stepSec * 3.1, padGain * 0.85, i * 0.016, 0.026, i % 2 === 0 ? -2.5 : 2.5);
          }
        } else if (step % 4 === 2) {
          for (let i = 0; i < chord.length; i++) {
            this.scheduleMusicVoice(chord[i], 'sine', stepSec * 1.15, padGain * 0.56, i * 0.012, 0.018);
          }
        }
        break;
      }

      case 'jazz_waltz': {
        // Lush Parisian bistro jazz waltz: velvety sustained chords + soft beats 2 & 3 breath
        if (step % 4 === 0) {
          for (let i = 0; i < chord.length; i++) {
            this.scheduleMusicVoice(chord[i], 'sine', stepSec * 3.5, padGain * 0.82, i * 0.02, 0.032, i % 2 === 0 ? -3 : 3);
          }
        }
        const beat2 = stepSec * 0.34;
        const beat3 = stepSec * 0.68;
        for (let i = 0; i < chord.length; i++) {
          this.scheduleMusicVoice(chord[i], 'sine', stepSec * 0.32, padGain * 0.44, beat2 + i * 0.01, 0.018);
          this.scheduleMusicVoice(chord[i], 'sine', stepSec * 0.28, padGain * 0.36, beat3 + i * 0.01, 0.018);
        }
        break;
      }
    }
  }

  private schedulePercussion(pat: ThemePattern, step: number, stepSec: number): void {
    const isNormal = this.currentIntensity === 'normal';
    const isOvertime = this.currentIntensity === 'overtime';

    if (isNormal && !pat.normalBrush) return;

    const baseVol = isOvertime ? 0.021 : this.currentIntensity === 'rush' ? 0.016 : 0.01;

    if (pat.accomp === 'bossa_clave') {
      // Silky bossa cabasa shaker on every step with soft accents
      this.scheduleBrushTick(0.048, step % 2 === 0 ? baseVol : baseVol * 0.62, step % 4 === 2);
      if (!isNormal) {
        this.scheduleBrushTick(0.038, baseVol * 0.55, false, stepSec * 0.5);
      }
      return;
    }

    if (pat.accomp === 'waltz_strum' || pat.accomp === 'jazz_waltz' || pat.accomp === 'tarantella_mandolin') {
      // Gentle triple-feel brush sweep on beats 2 & 3
      const mult = isNormal ? 0.72 : 1.0;
      this.scheduleBrushTick(0.055, baseVol * mult, true, stepSec * 0.34);
      this.scheduleBrushTick(0.042, baseVol * 0.68 * mult, false, stepSec * 0.68);
      return;
    }

    if (pat.accomp === 'izakaya_koto') {
      // Restrained nocturnal brush tap
      if (step % 4 === 2) {
        this.scheduleBrushTick(0.045, baseVol * 0.9, true);
      } else if (!isNormal && step % 2 === 1) {
        this.scheduleBrushTick(0.036, baseVol * 0.68, false);
      }
      return;
    }

    // Diner / Steakhouse / Bakery (in rush/overtime): warm backbeat brush
    if (step % 2 === 1) {
      this.scheduleBrushTick(0.058, baseVol, true);
    } else if (isOvertime) {
      this.scheduleBrushTick(0.036, baseVol * 0.52, false);
    }
  }

  private scheduleBrushTick(
    duration: number,
    volume: number,
    accent = false,
    delay = 0
  ): void {
    if (!this.ctx || !this.isRunning() || !this.noiseBuffer || volume <= 0) return;
    const targetFilter = accent ? this.brushAccentFilter : this.brushSoftFilter;
    const dest = targetFilter || this.musicGain || this.masterGain || this.ctx.destination;
    if (!dest) return;

    try {
      const now = this.ctx.currentTime + Math.max(0, delay);
      const dur = Math.min(0.1, Math.max(0.025, duration));
      const floor = 0.0004;
      const peak = Math.max(floor * 2, volume * BRUSH_VOICE_SCALE);

      const src = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      src.buffer = this.noiseBuffer;

      gain.gain.setValueAtTime(floor, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(floor, now + dur);

      src.connect(gain);
      gain.connect(dest);
      src.onended = () => {
        try {
          src.disconnect();
          gain.disconnect();
        } catch {
          // ignore
        }
      };
      src.start(now);
      src.stop(now + dur + 0.015);
    } catch {
      // ignore audio scheduling edge cases in constrained runtimes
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
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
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
    const reqAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
    void ctx
      .resume()
      .then(() => {
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (this.isRunning() && now - reqAt < 180) {
          this.scheduleTone(freq, type, duration, volume, endFreq, delay);
        }
      })
      .catch(() => {});
  }

  private scheduleMusicVoice(
    freq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    delay = 0,
    attack = 0.018,
    detuneCents = 0
  ): void {
    if (!this.ctx || !this.isRunning() || freq <= 0 || volume <= 0) return;
    try {
      const now = this.ctx.currentTime + Math.max(0, delay);
      const dur = Math.max(0.05, duration);
      const atk = Math.min(Math.max(0.005, attack), dur * 0.4);
      const floor = 0.0005;
      const peak = Math.max(floor * 2, volume * MUSIC_VOICE_SCALE);

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (detuneCents !== 0 && osc.detune) {
        osc.detune.setValueAtTime(detuneCents, now);
      }

      gain.gain.setValueAtTime(floor, now);
      gain.gain.linearRampToValueAtTime(peak, now + atk);
      if (dur > 0.24) {
        const decayPoint = now + atk + (dur - atk) * 0.36;
        gain.gain.exponentialRampToValueAtTime(Math.max(floor * 2, peak * 0.56), decayPoint);
      }
      gain.gain.exponentialRampToValueAtTime(floor, now + dur);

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
      osc.stop(now + dur + 0.025);
    } catch {
      // ignore audio scheduling edge cases
    }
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

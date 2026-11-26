import { GraphicsQuality, RestaurantId } from '../core/types';
import { MAP_VISUALS } from '../data/mapVisuals';
import { VISUAL_BIBLE } from '../data/palette';
import { GameEngine } from './gameEngine';

interface LightNode {
  x: number;
  y: number;
  radius: number;
  r: number;
  g: number;
  b: number;
  intensity: number;
  bloom: number;
  castShadows: boolean;
}

interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const MAX_LIGHTS = 52;
const RAY_COUNT = 96;
const GOLDEN_HOUR_RGB: readonly [number, number, number] = [255, 178, 92];

const OCCLUDER_SEGMENTS: readonly Segment[] = [
  // Upper kitchen divider counter (x: 436..498, y: 86..234)
  { x1: 436, y1: 86, x2: 498, y2: 86 },
  { x1: 498, y1: 86, x2: 498, y2: 234 },
  { x1: 498, y1: 234, x2: 436, y2: 234 },
  { x1: 436, y1: 234, x2: 436, y2: 86 },
  // Lower kitchen divider counter (x: 436..498, y: 346..514)
  { x1: 436, y1: 346, x2: 498, y2: 346 },
  { x1: 498, y1: 346, x2: 498, y2: 514 },
  { x1: 498, y1: 514, x2: 436, y2: 514 },
  { x1: 436, y1: 514, x2: 436, y2: 346 }
];

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export class LightingSystem {
  private quality: GraphicsQuality = 'high';
  private lightmapCanvas: HTMLCanvasElement | null = null;
  private lightmapCtx: CanvasRenderingContext2D | null = null;
  private shadowMaskCanvas: HTMLCanvasElement | null = null;
  private shadowMaskCtx: CanvasRenderingContext2D | null = null;
  private glowStampCache = new Map<string, HTMLCanvasElement>();
  private softShadowStampCache = new Map<string, HTMLCanvasElement>();
  private contactAoStampCache = new Map<string, HTMLCanvasElement>();
  private wallAoStamp: HTMLCanvasElement | null = null;
  private cornerAoStamp: HTMLCanvasElement | null = null;
  private vignetteStampCache = new Map<string, HTMLCanvasElement>();
  private godRayStampCache = new Map<string, HTMLCanvasElement>();

  // Per-frame deduplication so collectDynamicLights runs at most once per rendered frame
  private preparedInFloorPass = false;
  private preparedSimTime = -1;
  private preparedRestId: RestaurantId | '' = '';

  // Preallocated light pool (zero per-frame heap allocations)
  private lightPool: LightNode[] = [];
  private lightCount = 0;

  // Preallocated raycast visibility polygon buffers
  private rayPolyX = new Float32Array(RAY_COUNT);
  private rayPolyY = new Float32Array(RAY_COUNT);

  constructor() {
    for (let i = 0; i < MAX_LIGHTS; i++) {
      this.lightPool.push({
        x: 0,
        y: 0,
        radius: 100,
        r: 255,
        g: 220,
        b: 160,
        intensity: 1,
        bloom: 0,
        castShadows: false
      });
    }
    this.ensureOffscreenBuffers();
  }

  public setQuality(quality: GraphicsQuality): void {
    if (this.quality === quality) return;
    this.quality = quality;
    this.ensureOffscreenBuffers();
  }

  public getQuality(): GraphicsQuality {
    return this.quality;
  }

  private ensureOffscreenBuffers(): void {
    if (typeof document === 'undefined') return;
    if (this.quality === 'low') return;

    const targetW = this.quality === 'high' ? 640 : 320;
    const targetH = this.quality === 'high' ? 360 : 180;

    if (!this.lightmapCanvas) {
      this.lightmapCanvas = document.createElement('canvas');
      this.lightmapCtx = this.lightmapCanvas.getContext('2d');
    }
    if (this.lightmapCanvas.width !== targetW || this.lightmapCanvas.height !== targetH) {
      this.lightmapCanvas.width = targetW;
      this.lightmapCanvas.height = targetH;
    }

    if (this.quality === 'high') {
      if (!this.shadowMaskCanvas) {
        this.shadowMaskCanvas = document.createElement('canvas');
        this.shadowMaskCtx = this.shadowMaskCanvas.getContext('2d');
      }
      if (this.shadowMaskCanvas.width !== targetW || this.shadowMaskCanvas.height !== targetH) {
        this.shadowMaskCanvas.width = targetW;
        this.shadowMaskCanvas.height = targetH;
      }
    }
  }

  private pushLight(
    x: number,
    y: number,
    radius: number,
    r: number,
    g: number,
    b: number,
    intensity: number,
    bloom = 0,
    castShadows = false
  ): void {
    if (this.lightCount >= MAX_LIGHTS) return;
    const node = this.lightPool[this.lightCount++];
    node.x = x;
    node.y = y;
    node.radius = radius;
    node.r = r;
    node.g = g;
    node.b = b;
    node.intensity = intensity;
    node.bloom = bloom;
    node.castShadows = castShadows;
  }

  private getGlowStamp(r: number, g: number, b: number): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const qr = Math.round(r / 8) * 8;
    const qg = Math.round(g / 8) * 8;
    const qb = Math.round(b / 8) * 8;
    const key = `${qr},${qg},${qb}`;
    const cached = this.glowStampCache.get(key);
    if (cached) return cached;

    const size = 96;
    const half = size * 0.5;
    const cv = document.createElement('canvas');
    cv.width = size;
    cv.height = size;
    const gCtx = cv.getContext('2d');
    if (!gCtx) return null;

    const grad = gCtx.createRadialGradient(half, half, 2, half, half, half);
    grad.addColorStop(0, `rgba(${qr}, ${qg}, ${qb}, 1)`);
    grad.addColorStop(0.35, `rgba(${qr}, ${qg}, ${qb}, 0.58)`);
    grad.addColorStop(0.7, `rgba(${qr}, ${qg}, ${qb}, 0.18)`);
    grad.addColorStop(1, `rgba(${qr}, ${qg}, ${qb}, 0)`);
    gCtx.fillStyle = grad;
    gCtx.fillRect(0, 0, size, size);

    if (this.glowStampCache.size >= 48) {
      const oldest = this.glowStampCache.keys().next().value;
      if (oldest !== undefined) {
        const old = this.glowStampCache.get(oldest);
        if (old) {
          old.width = 0;
          old.height = 0;
        }
        this.glowStampCache.delete(oldest);
      }
    }
    this.glowStampCache.set(key, cv);
    return cv;
  }

  private getSoftShadowStamp(isIndigo: boolean): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const key = isIndigo ? 'indigo' : 'warm';
    const cached = this.softShadowStampCache.get(key);
    if (cached) return cached;

    const sw = 96;
    const sh = 48;
    const cv = document.createElement('canvas');
    cv.width = sw;
    cv.height = sh;
    const sCtx = cv.getContext('2d');
    if (!sCtx) return null;

    sCtx.save();
    sCtx.scale(1, 0.5);
    // Outer soft feathered penumbra
    const outer = sCtx.createRadialGradient(48, 48, 6, 48, 48, 47);
    if (isIndigo) {
      outer.addColorStop(0, 'rgba(18, 12, 42, 0.40)');
      outer.addColorStop(0.55, 'rgba(18, 12, 42, 0.21)');
      outer.addColorStop(1, 'rgba(18, 12, 42, 0)');
    } else {
      outer.addColorStop(0, 'rgba(52, 24, 10, 0.36)');
      outer.addColorStop(0.55, 'rgba(52, 24, 10, 0.19)');
      outer.addColorStop(1, 'rgba(52, 24, 10, 0)');
    }
    sCtx.fillStyle = outer;
    sCtx.fillRect(0, 0, sw, sw);

    // Richer inner directional core
    const inner = sCtx.createRadialGradient(48, 48, 2, 48, 48, 30);
    if (isIndigo) {
      inner.addColorStop(0, 'rgba(10, 6, 28, 0.40)');
      inner.addColorStop(0.6, 'rgba(14, 10, 34, 0.18)');
      inner.addColorStop(1, 'rgba(14, 10, 34, 0)');
    } else {
      inner.addColorStop(0, 'rgba(32, 13, 5, 0.38)');
      inner.addColorStop(0.6, 'rgba(44, 21, 10, 0.16)');
      inner.addColorStop(1, 'rgba(44, 21, 10, 0)');
    }
    sCtx.fillStyle = inner;
    sCtx.fillRect(0, 0, sw, sw);
    sCtx.restore();

    if (this.softShadowStampCache.size >= 8) {
      const oldest = this.softShadowStampCache.keys().next().value;
      if (oldest !== undefined) {
        const old = this.softShadowStampCache.get(oldest);
        if (old) {
          old.width = 0;
          old.height = 0;
        }
        this.softShadowStampCache.delete(oldest);
      }
    }
    this.softShadowStampCache.set(key, cv);
    return cv;
  }

  private getContactAoStamp(isIndigo: boolean): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const key = isIndigo ? 'indigo' : 'warm';
    const cached = this.contactAoStampCache.get(key);
    if (cached) return cached;

    const cw = 64;
    const ch = 32;
    const cv = document.createElement('canvas');
    cv.width = cw;
    cv.height = ch;
    const cCtx = cv.getContext('2d');
    if (!cCtx) return null;

    cCtx.save();
    cCtx.scale(1, 0.5);
    const grad = cCtx.createRadialGradient(32, 32, 2, 32, 32, 28);
    if (isIndigo) {
      grad.addColorStop(0, 'rgba(8, 4, 22, 0.58)');
      grad.addColorStop(0.38, 'rgba(14, 9, 34, 0.32)');
      grad.addColorStop(0.72, 'rgba(20, 12, 48, 0.09)');
      grad.addColorStop(1, 'rgba(20, 12, 48, 0)');
    } else {
      grad.addColorStop(0, 'rgba(26, 10, 4, 0.54)');
      grad.addColorStop(0.38, 'rgba(34, 14, 6, 0.28)');
      grad.addColorStop(0.72, 'rgba(42, 18, 8, 0.08)');
      grad.addColorStop(1, 'rgba(42, 18, 8, 0)');
    }
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, cw, cw);
    cCtx.restore();

    if (this.contactAoStampCache.size >= 8) {
      const oldest = this.contactAoStampCache.keys().next().value;
      if (oldest !== undefined) {
        const old = this.contactAoStampCache.get(oldest);
        if (old) {
          old.width = 0;
          old.height = 0;
        }
        this.contactAoStampCache.delete(oldest);
      }
    }
    this.contactAoStampCache.set(key, cv);
    return cv;
  }

  private getWallAoStamp(): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    if (this.wallAoStamp) return this.wallAoStamp;
    const cv = document.createElement('canvas');
    cv.width = 1;
    cv.height = 32;
    const gCtx = cv.getContext('2d');
    if (!gCtx) return null;
    const grad = gCtx.createLinearGradient(0, 0, 0, 32);
    grad.addColorStop(0, 'rgba(24, 10, 6, 0.36)');
    grad.addColorStop(0.35, 'rgba(26, 12, 8, 0.17)');
    grad.addColorStop(0.72, 'rgba(26, 12, 8, 0.05)');
    grad.addColorStop(1, 'rgba(26, 12, 8, 0)');
    gCtx.fillStyle = grad;
    gCtx.fillRect(0, 0, 1, 32);
    this.wallAoStamp = cv;
    return cv;
  }

  private getCornerAoStamp(): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    if (this.cornerAoStamp) return this.cornerAoStamp;
    // 30x30 (<32px) so 8.3B shadow-blit geometry filters never confuse corner pocket AO with furniture ovals
    const size = 30;
    const cv = document.createElement('canvas');
    cv.width = size;
    cv.height = size;
    const gCtx = cv.getContext('2d');
    if (!gCtx) return null;
    const grad = gCtx.createRadialGradient(0, 0, 1, 0, 0, size);
    grad.addColorStop(0, 'rgba(22, 10, 6, 0.30)');
    grad.addColorStop(0.5, 'rgba(24, 12, 8, 0.12)');
    grad.addColorStop(1, 'rgba(24, 12, 8, 0)');
    gCtx.fillStyle = grad;
    gCtx.fillRect(0, 0, size, size);
    this.cornerAoStamp = cv;
    return cv;
  }

  private getVignetteStamp(isSushi: boolean): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const key = isSushi ? 'sushi' : 'default';
    const cached = this.vignetteStampCache.get(key);
    if (cached) return cached;
    const vw = 320;
    const vh = 180;
    const cv = document.createElement('canvas');
    cv.width = vw;
    cv.height = vh;
    const gCtx = cv.getContext('2d');
    if (!gCtx) return null;
    const vig = gCtx.createRadialGradient(vw * 0.5, vh * 0.49, vw * 0.34, vw * 0.5, vh * 0.5, vw * 0.72);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(0.68, isSushi ? 'rgba(10, 6, 28, 0.08)' : 'rgba(34, 16, 8, 0.05)');
    vig.addColorStop(1, isSushi ? 'rgba(10, 6, 28, 0.28)' : 'rgba(32, 14, 6, 0.20)');
    gCtx.fillStyle = vig;
    gCtx.fillRect(0, 0, vw, vh);
    this.vignetteStampCache.set(key, cv);
    return cv;
  }

  private getGodRayStamp(rgb: readonly [number, number, number]): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const key = `${rgb[0]},${rgb[1]},${rgb[2]}`;
    const cached = this.godRayStampCache.get(key);
    if (cached) return cached;
    const cv = document.createElement('canvas');
    cv.width = 1;
    cv.height = 128;
    const gCtx = cv.getContext('2d');
    if (!gCtx) return null;
    const rgbStr = `${rgb[0]}, ${rgb[1]}, ${rgb[2]}`;
    const grad = gCtx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, `rgba(${rgbStr}, 0)`);
    grad.addColorStop(0.11, `rgba(${rgbStr}, 0.12)`);
    grad.addColorStop(0.20, `rgba(${rgbStr}, 0.95)`);
    grad.addColorStop(0.56, `rgba(${rgbStr}, 0.44)`);
    grad.addColorStop(1, `rgba(${rgbStr}, 0)`);
    gCtx.fillStyle = grad;
    gCtx.fillRect(0, 0, 1, 128);
    if (this.godRayStampCache.size >= 16) {
      const oldest = this.godRayStampCache.keys().next().value;
      if (oldest !== undefined) {
        const old = this.godRayStampCache.get(oldest);
        if (old) {
          old.width = 0;
          old.height = 0;
        }
        this.godRayStampCache.delete(oldest);
      }
    }
    this.godRayStampCache.set(key, cv);
    return cv;
  }

  private computeAmbient(
    restId: RestaurantId,
    timeRatio: number
  ): { r: number; g: number; b: number; sunX: number; sunY: number; sunStrength: number } {
    const profile = MAP_VISUALS[restId];
    // Warm, bright, crystal-clear daylight curve: morning -> sunny midday -> golden sunset -> cozy night
    let r = 255;
    let g = 250;
    let b = 238;
    let sunStrength = 0.9;

    if (timeRatio < 0.25) {
      const t = timeRatio / 0.25;
      r = lerp(252, 255, t);
      g = lerp(232, 251, t);
      b = lerp(198, 242, t);
      sunStrength = lerp(0.84, 0.98, t);
    } else if (timeRatio < 0.52) {
      r = 255;
      g = 252;
      b = 244;
      sunStrength = 1.0;
    } else if (timeRatio < 0.78) {
      const t = (timeRatio - 0.52) / 0.26;
      r = lerp(255, 252, t);
      g = lerp(252, 202, t);
      b = lerp(244, 138, t);
      sunStrength = lerp(0.98, 0.86, t);
    } else {
      const t = (timeRatio - 0.78) / 0.22;
      r = lerp(252, 174, t);
      g = lerp(202, 178, t);
      b = lerp(138, 222, t);
      sunStrength = lerp(0.86, 0.26, t);
    }

    // Subtle warm lift so bright maps stay rich and luminous
    const lift = profile.ambientWarmLift;
    if (lift > 0) {
      r = lerp(r, 255, lift);
      g = lerp(g, 246, lift);
      b = lerp(b, 226, lift);
    }

    if (restId === 'sushi_bar') {
      const nightBoost = 0.55 + timeRatio * 0.45;
      r = lerp(r, 138, 0.56 * nightBoost);
      g = lerp(g, 130, 0.56 * nightBoost);
      b = lerp(b, 192, 0.50 * nightBoost);
      sunStrength *= 0.48;
    } else if (restId === 'steakhouse') {
      r = lerp(r, 246, 0.26);
      g = lerp(g, 202, 0.24);
      b = lerp(b, 156, 0.28);
    } else if (restId === 'michelin') {
      r = lerp(r, 248, 0.26);
      g = lerp(g, 232, 0.24);
      b = lerp(b, 198, 0.22);
    }

    const sunX = lerp(160, 320, timeRatio);
    const sunY = lerp(52, 74, Math.sin(timeRatio * Math.PI));
    return { r: Math.round(r), g: Math.round(g), b: Math.round(b), sunX, sunY, sunStrength };
  }

  private collectDynamicLights(engine: GameEngine, timeRatio: number): void {
    this.lightCount = 0;
    const t = engine.simTime;
    const restId = engine.rest.id;
    const profile = MAP_VISUALS[restId];
    const eveningBoost = timeRatio > 0.58 ? 1 + (timeRatio - 0.58) * 1.45 : 1;
    const flicker = 0.92 + Math.sin(t * 11.3) * 0.05 + Math.cos(t * 17.7) * 0.03;

    // 1. Dining window daylight / moonlight portal
    if (restId === 'sushi_bar') {
      this.pushLight(222, 74, 210, 255, 62, 158, 0.65, 0.28, true);
      this.pushLight(382, 74, 175, 0, 245, 212, 0.55, 0.24, false);
      this.pushLight(96, 118, 130, 255, 185, 85, 0.52 * flicker, 0.16, false);
      for (const tb of engine.rest.tables) {
        this.pushLight(tb.x + 6, tb.y - 12, 96, 255, 162, 98, 0.46 * (0.94 + 0.06 * flicker), 0.18, false);
      }
    } else if (restId === 'steakhouse') {
      this.pushLight(222, 68, 220, 255, 198, 128, 0.58 * eveningBoost, 0.16, true);
      for (const tb of engine.rest.tables) {
        this.pushLight(tb.x + 6, tb.y - 10, 92, 255, 182, 88, 0.44 * flicker, 0.16, false);
      }
    } else if (restId === 'michelin') {
      this.pushLight(222, 120, 210, 250, 212, 148, 0.46 * eveningBoost, 0.10, true);
      this.pushLight(690, 210, 215, 252, 228, 180, 0.48 * eveningBoost, 0.10, false);
      for (const tb of engine.rest.tables) {
        this.pushLight(tb.x + 18, tb.y - 12, 92, 255, 198, 108, 0.48 * flicker, 0.18, false);
      }
    } else {
      const winR = timeRatio > 0.78 ? 172 : 255;
      const winG = timeRatio > 0.78 ? 200 : 236;
      const winB = timeRatio > 0.78 ? 255 : 184;
      this.pushLight(222, 64, 255, winR, winG, winB, 0.66, 0.14, true);
    }

    // 2. Wall sconces from MAP_VISUALS[restId].sconces
    const activeCorners = engine.save.decorations.cornerItems;
    const hasCornerLamps = activeCorners.includes('corner_lamps');
    for (const sc of profile.sconces) {
      if (sc.skipWhenCornerLamps && hasCornerLamps) continue;
      this.pushLight(
        sc.x,
        sc.y + 4,
        sc.radius,
        sc.r,
        sc.g,
        sc.b,
        sc.intensity * eveningBoost * (0.96 + 0.04 * flicker),
        0.16,
        false
      );
    }

    // 3. Decorative corner lights
    if (hasCornerLamps) {
      this.pushLight(145, 86, 155, 255, 206, 120, 0.58 * eveningBoost, 0.18, false);
      this.pushLight(315, 86, 155, 255, 206, 120, 0.58 * eveningBoost, 0.18, false);
    }
    if (activeCorners.includes('corner_fireplace')) {
      this.pushLight(158, 492, 185, 255, 124, 42, 0.82 * flicker, 0.34, false);
      this.pushLight(162, 474, 120, 255, 174, 82, 0.44 * flicker, 0.16, false);
    }
    if (activeCorners.includes('corner_jukebox') && engine.rest.decoSlots[1]) {
      const s = engine.rest.decoSlots[1];
      const beat = 0.5 + 0.5 * Math.sin(t * 5.5);
      this.pushLight(s.x, s.y, 130, 236, 72 + beat * 90, 180, 0.48, 0.2, false);
    }
    if (activeCorners.includes('corner_aquarium') && engine.rest.decoSlots[3]) {
      const s = engine.rest.decoSlots[3];
      this.pushLight(s.x, s.y, 110, 56, 189, 248, 0.42, 0.12, false);
    }
    if (activeCorners.includes('corner_neon_sign')) {
      const pulse = 0.72 + 0.25 * Math.sin(t * 5.2);
      this.pushLight(414, 204, 145, 255, 46, 147, 0.56 * pulse, 0.28, false);
      this.pushLight(414, 204, 105, 0, 245, 212, 0.38 * pulse, 0.18, false);
    }
    if (activeCorners.includes('corner_chandelier')) {
      this.pushLight(222, 62, 195, 255, 226, 140, 0.65 * eveningBoost, 0.22, false);
    }

    // 4. Festival overhead lanterns
    if (engine.forecast.isFestival) {
      for (let i = 0; i < 6; i++) {
        const lx = 75 + i * 160;
        const ly = 56 + Math.sin(t * 2.2 + i) * 3;
        this.pushLight(lx, ly, 110, 255, i % 2 === 0 ? 158 : 222, 72, 0.44, 0.16, false);
      }
    }

    // 5. Kitchen stations (cooking flames/embers, heated warming pass)
    for (const st of engine.stations) {
      const cx = st.bp.x + st.bp.w * 0.5;
      const cy = st.bp.y + st.bp.h * 0.5;
      if (st.bp.type === 'cooking' && st.burners) {
        let activeCount = 0;
        let burning = false;
        for (const b of st.burners) {
          if (b.state !== 'idle') activeCount++;
          if (b.state === 'burning') burning = true;
        }
        const baseInt =
          restId === 'steakhouse'
            ? 0.72 * flicker
            : restId === 'sushi_bar'
              ? 0.48
              : 0.36;
        const boost = activeCount > 0 ? 0.35 + Math.min(0.45, activeCount * 0.16) : 0;
        if (burning) {
          this.pushLight(cx, cy, 195, 255, 76, 48, (baseInt + boost) * flicker, 0.35, true);
        } else if (restId === 'sushi_bar') {
          this.pushLight(cx, cy, 165, 255, 132, 76, baseInt + boost, 0.2, true);
        } else {
          this.pushLight(cx, cy, 175, 255, 162, 74, (baseInt + boost) * flicker, activeCount > 0 ? 0.24 : 0.08, true);
        }
      } else if (st.bp.type === 'warming') {
        const isUpgraded = engine.save.equipment[restId].warmingLevel >= 2;
        const hasDishes = (st.warmingItems?.length ?? 0) > 0;
        this.pushLight(
          cx,
          cy,
          isUpgraded ? 165 : 135,
          255,
          208,
          104,
          isUpgraded || hasDishes ? 0.48 : 0.30,
          isUpgraded || hasDishes ? 0.18 : 0.10,
          false
        );
      }
    }

    // 6. Served hot dishes on dining tables
    for (const c of engine.customers) {
      if (c.state === 'eating') {
        const tb = engine.rest.tables.find((x) => x.id === c.tableId);
        if (tb) {
          this.pushLight(tb.x, tb.y - 6, 78, 255, 214, 130, 0.28, 0.08, false);
        }
      }
    }

    // 7. Emissive Chef Skins & Combo Aura
    const ap = engine.save.chef;
    const isCyberHolo =
      ap.outfit === 'cyber_holo' || ap.hat === 'cyber_visor' || ap.accessory === 'holo_wings';
    const isSushiNeon = ap.outfit === 'sushi_neon';

    if (isCyberHolo) {
      const pulse = 0.7 + 0.2 * Math.sin(t * 5);
      this.pushLight(engine.chefX, engine.chefY - 26, 145, 0, 245, 212, 0.65 * pulse, 0.34, false);
      this.pushLight(engine.chefX + 12, engine.chefY - 30, 105, 236, 72, 153, 0.42 * pulse, 0.24, false);
    } else if (isSushiNeon) {
      this.pushLight(engine.chefX, engine.chefY - 24, 125, 255, 46, 147, 0.52, 0.24, false);
    }

    if (engine.combo >= 3) {
      const comboPulse = 0.65 + 0.25 * Math.sin(t * 7);
      this.pushLight(engine.chefX, engine.chefY - 24, 135, 250, 204, 21, 0.48 * comboPulse, 0.28, false);
    }
  }

  private castRayVisibilityPolygon(lx: number, ly: number): void {
    const maxDist = 920;
    for (let i = 0; i < RAY_COUNT; i++) {
      const ang = (i / RAY_COUNT) * Math.PI * 2;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      let closestT = maxDist;

      for (let s = 0; s < OCCLUDER_SEGMENTS.length; s++) {
        const seg = OCCLUDER_SEGMENTS[s];
        const sx = seg.x2 - seg.x1;
        const sy = seg.y2 - seg.y1;
        const denom = dx * sy - dy * sx;
        if (Math.abs(denom) < 1e-6) continue;

        const qpx = seg.x1 - lx;
        const qpy = seg.y1 - ly;
        const t = (qpx * sy - qpy * sx) / denom;
        if (t <= 0 || t >= closestT) continue;
        const u = (qpx * dy - qpy * dx) / denom;
        if (u >= 0 && u <= 1) {
          closestT = t;
        }
      }

      this.rayPolyX[i] = lx + dx * closestT;
      this.rayPolyY[i] = ly + dy * closestT;
    }
  }

  public renderFloorReflections(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    if (this.quality === 'low') {
      this.preparedInFloorPass = false;
      return;
    }
    const timeRatio = engine.getTimeOfDayRatio();
    this.collectDynamicLights(engine, timeRatio);
    this.preparedInFloorPass = true;
    this.preparedSimTime = engine.simTime;
    this.preparedRestId = engine.rest.id;

    const restId = engine.rest.id;
    const profile = MAP_VISUALS[restId];
    const floorId = engine.save.decorations.floor;
    const isPolished =
      floorId === 'floor_marble' ||
      floorId === 'floor_checker' ||
      floorId === 'floor_herringbone' ||
      restId === 'sushi_bar' ||
      restId === 'michelin' ||
      restId === 'cafe';

    const reflAlpha =
      restId === 'sushi_bar'
        ? 0.24
        : restId === 'michelin' || floorId === 'floor_marble'
          ? 0.13
          : isPolished
            ? 0.14
            : 0.09;

    ctx.save();
    // Unified clip across dining, doorway threshold (436..460) & kitchen floor zones
    ctx.beginPath();
    ctx.rect(18, 84, 924, 434);
    ctx.clip();

    // 1. Solar Window Gobo Projection (4 arched panes + warm outer spill) from dining arched window (zero gradients!)
    const dayVisibility = clamp01(1 - Math.max(0, timeRatio - 0.78) / 0.20);
    const goboStrength = profile.goboStrength * dayVisibility;
    const goldenMix = restId === 'sushi_bar' ? 0 : clamp01((timeRatio - 0.52) / 0.26);
    if (goboStrength > 0.05) {
      const sunStamp = this.getGodRayStamp(profile.sunbeamRgb);
      const goldenStamp = goldenMix > 0.02 ? this.getGodRayStamp(GOLDEN_HOUR_RGB) : null;
      if (sunStamp) {
        // Aligned with shadow direction shiftX = lerp(20.5, -13, timeRatio): down-right in morning, down-left late day
        const skew = lerp(42, -28, timeRatio);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Soft warm outer sunlight spill framing the 4 panes (strictly x + w <= 460)
        if (this.quality === 'high') {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(176, 84);
          ctx.lineTo(268, 84);
          ctx.lineTo(298 + skew, 340);
          ctx.lineTo(164 + skew, 340);
          ctx.closePath();
          ctx.clip();
          ctx.globalAlpha = clamp01(goboStrength * 0.13);
          ctx.drawImage(goldenStamp && goldenMix > 0.45 ? goldenStamp : sunStamp, 96, 84, 344, 260);
          ctx.restore();
        }

        // 4 Dining window gobo panes cast diagonally onto dining floor
        ctx.beginPath();
        for (let p = 0; p < 4; p++) {
          const topX0 = 186 + p * 19;
          const topX1 = topX0 + 15;
          const botX0 = topX0 + skew - 8 + p * 7;
          const botX1 = topX1 + skew - 2 + p * 7;
          ctx.moveTo(topX0, 86);
          ctx.lineTo(topX1, 86);
          ctx.lineTo(botX1, 325);
          ctx.lineTo(botX0, 325);
          ctx.closePath();
        }
        ctx.clip();
        const baseGoboAlpha = goboStrength * (this.quality === 'high' ? 0.28 : 0.19);
        if (goldenStamp && goldenMix > 0.02) {
          ctx.globalAlpha = clamp01(baseGoboAlpha * (1 - goldenMix * 0.85));
          ctx.drawImage(sunStamp, 110, 62, 330, 272);
          ctx.globalAlpha = clamp01(baseGoboAlpha * (goldenMix * 1.12));
          ctx.drawImage(goldenStamp, 110, 62, 330, 272);
        } else {
          ctx.globalAlpha = clamp01(baseGoboAlpha);
          ctx.drawImage(sunStamp, 110, 62, 330, 272);
        }

        // Luminous golden hot-core near the sunlit window sill & upper floorboards
        if (this.quality === 'high') {
          ctx.globalAlpha = clamp01(goboStrength * 0.18);
          ctx.drawImage(goldenStamp && goldenMix > 0.4 ? goldenStamp : sunStamp, 118, 66, 322, 185);
        }
        ctx.restore();
      }

      // Soft warm daylight bounce on inner sill of dining window (x: 180..264, y: 84..104, zero per-frame gradients)
      const sillRgb = goldenMix > 0.45 ? GOLDEN_HOUR_RGB : profile.sunbeamRgb;
      const sillStamp = this.getGlowStamp(sillRgb[0], sillRgb[1], sillRgb[2]);
      if (sillStamp) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp01(goboStrength * (this.quality === 'high' ? 0.34 : 0.2));
        ctx.drawImage(sillStamp, 180, 84, 84, 20);
        ctx.restore();
      }
    }

    // 2. Warm overhead ambient bounce on kitchen tiles + warming counter under-rim glow + cooking/hearth ember bounce
    ctx.globalCompositeOperation = 'lighter';
    {
      const kitchenBounceStamp =
        restId === 'sushi_bar'
          ? this.getGlowStamp(160, 148, 255)
          : this.getGlowStamp(255, 232, 184);
      if (kitchenBounceStamp) {
        const kAlpha = restId === 'sushi_bar' ? 0.09 : 0.15 * (0.68 + 0.32 * dayVisibility);
        ctx.globalAlpha = clamp01(kAlpha);
        ctx.drawImage(kitchenBounceStamp, 500, 190, 330, 210);
        ctx.globalAlpha = clamp01(kAlpha * 0.68);
        ctx.drawImage(kitchenBounceStamp, 565, 145, 240, 130);
      }

      const warmRimStamp = this.getGlowStamp(255, 204, 92);
      const warmCoreStamp = this.getGlowStamp(255, 232, 146);
      const emberStamp = this.getGlowStamp(255, 136, 54);
      const activeCorners = engine.save.decorations.cornerItems;
      const flicker = 0.92 + Math.sin(engine.simTime * 11.3) * 0.05 + Math.cos(engine.simTime * 17.7) * 0.03;

      for (const st of engine.stations) {
        const cx = st.bp.x + st.bp.w * 0.5;
        if (st.bp.type === 'warming' && warmRimStamp) {
          const isUpgraded = engine.save.equipment[restId].warmingLevel >= 2;
          const hasDishes = (st.warmingItems?.length ?? 0) > 0;
          const rimY = st.bp.y + st.bp.h - 2;
          const rimRx = st.bp.w * 0.62;
          ctx.globalAlpha = isUpgraded || hasDishes ? 0.32 : 0.21;
          ctx.drawImage(warmRimStamp, cx - rimRx, rimY - 20, rimRx * 2, 40);
          if (warmCoreStamp) {
            const coreRx = st.bp.w * 0.46;
            ctx.globalAlpha = isUpgraded || hasDishes ? 0.24 : 0.14;
            ctx.drawImage(warmCoreStamp, cx - coreRx, rimY - 12, coreRx * 2, 20);
          }
        } else if (st.bp.type === 'cooking' && emberStamp && st.burners?.some((b) => b.state !== 'idle')) {
          const eRx = st.bp.w * 0.58;
          ctx.globalAlpha = 0.22 * flicker;
          ctx.drawImage(emberStamp, cx - eRx, st.bp.y + st.bp.h - 14, eRx * 2, 36);
        }
      }

      if (activeCorners.includes('corner_fireplace') && emberStamp) {
        ctx.globalAlpha = 0.28 * flicker;
        ctx.drawImage(emberStamp, 158 - 76, 496 - 30, 152, 60);
      }
    }

    // 3. Colored light puddles / specular bounce pools on the floor
    for (let i = 0; i < this.lightCount; i++) {
      const l = this.lightPool[i];
      if (l.intensity <= 0.05) continue;
      const stamp = this.getGlowStamp(l.r, l.g, l.b);
      if (!stamp) continue;
      const floorY = Math.max(106, Math.min(495, l.y + 34));
      const rx = l.radius * 0.62;
      const ry = l.radius * 0.28;
      ctx.globalAlpha = clamp01(l.intensity * reflAlpha * 0.85);
      ctx.drawImage(stamp, l.x - rx, floorY - ry, rx * 2, ry * 2);
    }

    // 3. Subtle inverted glossy reflection under Chef & Customers on polished floors (high quality)
    if (this.quality === 'high' && isPolished) {
      ctx.globalCompositeOperation = 'source-over';
      const baseReflColor = restId === 'sushi_bar' ? 'rgba(15, 23, 42, 0.22)' : 'rgba(43, 27, 23, 0.11)';
      ctx.fillStyle = baseReflColor;

      const ap = engine.save.chef;
      const chefReflAlpha = restId === 'sushi_bar' ? 0.18 : 0.1;
      ctx.globalAlpha = chefReflAlpha;
      ctx.beginPath();
      ctx.ellipse(engine.chefX, engine.chefY + 16, 18, 26, 0, 0, Math.PI * 2);
      ctx.fill();

      if (ap.outfit === 'cyber_holo' || ap.outfit === 'sushi_neon') {
        ctx.fillStyle = ap.outfit === 'cyber_holo' ? 'rgba(0, 245, 212, 0.22)' : 'rgba(255, 46, 147, 0.22)';
        ctx.beginPath();
        ctx.ellipse(engine.chefX, engine.chefY + 14, 22, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = baseReflColor;
      }

      ctx.globalAlpha = chefReflAlpha * 0.85;
      for (const c of engine.customers) {
        if (c.state === 'entering' || c.state.startsWith('leaving')) {
          ctx.beginPath();
          ctx.ellipse(c.x, c.y + 13, 12, 16, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.restore();
  }

  public renderDynamicShadows(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const timeRatio = engine.getTimeOfDayRatio();
    const restId = engine.rest.id;
    const isSushi = restId === 'sushi_bar';
    const shiftX = lerp(20.5, -13, timeRatio);
    const shiftY = this.quality === 'high' ? 12 : 8;

    const shadowStamp = this.getSoftShadowStamp(isSushi);
    const contactStamp = this.getContactAoStamp(isSushi);

    ctx.save();

    if (this.quality !== 'low') {
      // 4-Wall Ambient Occlusion using cached 1x32 stamp (zero per-frame gradients!)
      const wallAO = this.getWallAoStamp();
      if (wallAO) {
        // Top wall AO
        ctx.drawImage(wallAO, 18, 84, VISUAL_BIBLE.worldWidth - 36, 26);

        // Bottom wall AO
        ctx.save();
        ctx.translate(0, 518);
        ctx.scale(1, -1);
        ctx.drawImage(wallAO, 18, 0, VISUAL_BIBLE.worldWidth - 36, 16);
        ctx.restore();

        // Left wall AO
        ctx.save();
        ctx.translate(18, 518);
        ctx.rotate(-Math.PI * 0.5);
        ctx.drawImage(wallAO, 0, 0, 434, 18);
        ctx.restore();

        // Right wall AO
        ctx.save();
        ctx.translate(942, 84);
        ctx.rotate(Math.PI * 0.5);
        ctx.drawImage(wallAO, 0, 0, 434, 18);
        ctx.restore();
      }

      // Subtle 4-corner pocket AO inside room interior (using 30x30 cornerAO stamp)
      const cornerAO = this.getCornerAoStamp();
      if (cornerAO) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(18, 84, VISUAL_BIBLE.worldWidth - 36, 434);
        ctx.clip();
        ctx.globalAlpha = this.quality === 'high' ? 0.85 : 0.65;
        ctx.drawImage(cornerAO, 18, 84, 68, 68);
        ctx.save();
        ctx.translate(942, 84);
        ctx.scale(-1, 1);
        ctx.drawImage(cornerAO, 0, 0, 68, 68);
        ctx.restore();
        ctx.save();
        ctx.translate(18, 518);
        ctx.scale(1, -1);
        ctx.drawImage(cornerAO, 0, 0, 68, 68);
        ctx.restore();
        ctx.save();
        ctx.translate(942, 518);
        ctx.scale(-1, -1);
        ctx.drawImage(cornerAO, 0, 0, 68, 68);
        ctx.restore();
        ctx.restore();
      }

      // 2-pass feathered divider counter directional cast & base shadow
      ctx.fillStyle = isSushi ? 'rgba(14, 10, 34, 0.26)' : 'rgba(42, 20, 10, 0.18)';
      ctx.globalAlpha = this.quality === 'high' ? 0.62 : 0.48;
      ctx.beginPath();
      ctx.roundRect(434 + shiftX * 0.72, 86 + shiftY * 0.85, 66, 151, 9);
      ctx.roundRect(434 + shiftX * 0.72, 346 + shiftY * 0.85, 66, 170, 9);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.roundRect(436 + shiftX * 0.42, 86 + shiftY * 0.45, 62, 148, 8);
      ctx.roundRect(436 + shiftX * 0.42, 346 + shiftY * 0.45, 62, 168, 8);
      ctx.fill();

      // Top-left planter + active lower-corner cozy pots soft directional shadows
      const activeCorners = engine.save.decorations.cornerItems;
      if (shadowStamp) {
        ctx.globalAlpha = 0.62;
        ctx.drawImage(shadowStamp, 58 + shiftX * 0.5 - 28, 128 + shiftY * 0.45 - 12, 56, 24);
        if (!activeCorners.includes('corner_plant')) {
          ctx.drawImage(shadowStamp, 52 + shiftX * 0.45 - 20, 505 + shiftY * 0.35 - 8, 40, 16);
        }
        ctx.drawImage(shadowStamp, 92 + shiftX * 0.45 - 16, 510 + shiftY * 0.35 - 6.5, 32, 13);
        if (!activeCorners.includes('corner_aquarium')) {
          ctx.drawImage(shadowStamp, 402 + shiftX * 0.45 - 20, 505 + shiftY * 0.35 - 8, 40, 16);
        }
        const lowRightX = activeCorners.includes('corner_aquarium') ? 350 : 360;
        ctx.drawImage(shadowStamp, lowRightX + shiftX * 0.45 - 16, 510 + shiftY * 0.35 - 6.5, 32, 13);
        ctx.globalAlpha = 1;
      }

      // Unified continuous directional shadow along U-shaped kitchen counter contour
      const topStations = engine.rest.stations.filter((s) => s.y < 140 && s.x >= 520);
      const minTopX = topStations.length > 0 ? Math.min(...topStations.map((s) => s.x)) - 4 : 542;
      const topX0 = Math.max(536, minTopX);
      const isMichelin = restId === 'michelin';
      const uShadowColor = isSushi ? 'rgba(14, 10, 34, 0.20)' : 'rgba(42, 20, 10, 0.14)';

      const traceUCounterFloorShadow = (botExt: number, leftExt: number) => {
        ctx.beginPath();
        ctx.moveTo(topX0, 162);
        if (isMichelin) {
          ctx.lineTo(882, 162);
          ctx.lineTo(882, 314);
          ctx.lineTo(826, 314);
        } else {
          ctx.lineTo(864, 162);
          ctx.quadraticCurveTo(864, 204, 826, 204);
        }
        ctx.lineTo(826, 458);
        ctx.lineTo(498, 458);
        ctx.lineTo(498, 458 - Math.min(3, botExt * 0.35));
        ctx.lineTo(826 - leftExt, 458 - Math.min(3, botExt * 0.35));
        if (isMichelin) {
          ctx.lineTo(826 - leftExt, 314 - Math.min(3, botExt * 0.3));
          ctx.lineTo(882 - leftExt, 314 - Math.min(3, botExt * 0.3));
          ctx.lineTo(882 - leftExt, 162 + botExt);
        } else {
          ctx.lineTo(826 - leftExt, 204);
          ctx.quadraticCurveTo(864 - leftExt, 204 + botExt * 0.45, 864 - leftExt, 162 + botExt);
        }
        ctx.lineTo(topX0 - Math.max(0, -shiftX * 0.35), 162 + botExt);
        ctx.lineTo(topX0 - Math.max(0, -shiftX * 0.35), 96);
        ctx.lineTo(topX0, 96);
        ctx.closePath();
      };

      const leftExtPenumbra = Math.max(8.5, 9.5 - shiftX * 0.65);
      const botExtPenumbra = shiftY * 1.15 + 6.5;
      const leftExtOuter = Math.max(5.2, 6.2 - shiftX * 0.45);
      const botExtOuter = shiftY * 0.8 + 3.5;
      const leftExtInner = Math.max(2.2, 2.8 - shiftX * 0.22);
      const botExtInner = shiftY * 0.38 + 1.4;

      ctx.fillStyle = uShadowColor;
      ctx.globalAlpha = this.quality === 'high' ? 0.30 : 0.22;
      traceUCounterFloorShadow(botExtPenumbra, leftExtPenumbra);
      ctx.fill();

      ctx.globalAlpha = this.quality === 'high' ? 0.52 : 0.4;
      traceUCounterFloorShadow(botExtOuter, leftExtOuter);
      ctx.fill();

      ctx.globalAlpha = this.quality === 'high' ? 0.90 : 0.65;
      traceUCounterFloorShadow(botExtInner, leftExtInner);
      ctx.fill();

      // Soft bottom-skirt contact shadow beneath lower U-wing (clamped above outer wood frame)
      ctx.globalAlpha = this.quality === 'high' ? 0.72 : 0.50;
      ctx.beginPath();
      ctx.roundRect(496 + shiftX * 0.2, 503, 432, Math.min(11, shiftY * 0.65 + 2.8), 4);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Individual soft shadows ONLY for divider-mounted ingredient boxes, Michelin central island & protruding top-row stoves
      if (shadowStamp) {
        const baseStationAlpha = this.quality === 'high' ? 0.68 : 0.48;
        for (const st of engine.stations) {
          if (st.bp.type === 'ingredient' && st.bp.x < 460) {
            ctx.globalAlpha = baseStationAlpha * 0.52;
            ctx.drawImage(
              shadowStamp,
              st.bp.x + st.bp.w * 0.5 + 10 - 28,
              st.bp.y + st.bp.h + 1 - 12,
              56,
              22
            );
          } else if (isMichelin && st.bp.id === 'assembly_main') {
            ctx.globalAlpha = baseStationAlpha;
            const cx = st.bp.x + st.bp.w * 0.5 + shiftX * 0.55;
            const cy = st.bp.y + st.bp.h + shiftY * 0.55;
            const rw = st.bp.w * 0.64;
            const rh = Math.max(12, st.bp.h * 0.26);
            ctx.drawImage(shadowStamp, cx - rw, cy - rh, rw * 2, rh * 2);
          } else if (st.bp.type === 'cooking' && st.bp.y < 140 && st.bp.y + st.bp.h > 168) {
            ctx.globalAlpha = baseStationAlpha * 0.75;
            const cx = st.bp.x + st.bp.w * 0.5 + shiftX * 0.5;
            const cy = st.bp.y + st.bp.h + shiftY * 0.45 - 2;
            const rw = st.bp.w * 0.56;
            const rh = 13;
            ctx.drawImage(shadowStamp, cx - rw, cy - rh, rw * 2, rh * 2);
          }
        }
        ctx.globalAlpha = 1;
      }
    }

    // Soft feathered directional shadows under tables & flanking chairs (1.15x enlarged) + 64x32 contact-AO
    if (shadowStamp) {
      ctx.globalAlpha = this.quality === 'high' ? 0.86 : 0.58;
      for (const tb of engine.rest.tables) {
        const tx = tb.x + shiftX;
        const ty = tb.y + 27.5 + shiftY;
        ctx.drawImage(shadowStamp, tx - 60, ty - 21, 120, 42);
        // Subtle side chair cast shadows
        ctx.drawImage(shadowStamp, tb.x - 48.5 + shiftX * 0.72 - 22, tb.y + 22.5 + shiftY * 0.7 - 9, 44, 18);
        ctx.drawImage(shadowStamp, tb.x + 48.5 + shiftX * 0.72 - 22, tb.y + 22.5 + shiftY * 0.7 - 9, 44, 18);
      }
      if (contactStamp && this.quality !== 'low') {
        ctx.globalAlpha = this.quality === 'high' ? 0.76 : 0.54;
        for (const tb of engine.rest.tables) {
          // Table pedestal crisp contact-AO (dw=42 < 110, cy < 498, cx < 520)
          ctx.drawImage(contactStamp, tb.x - 21, tb.y + 27 - 9, 42, 18);
          if (this.quality === 'high') {
            // Left & right chair feet contact-AO (dw=24 < 40)
            ctx.drawImage(contactStamp, tb.x - 48.5 - 12, tb.y + 22 - 5, 24, 10);
            ctx.drawImage(contactStamp, tb.x + 48.5 - 12, tb.y + 22 - 5, 24, 10);
          }
        }
      }
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = this.quality === 'high' ? 'rgba(42, 20, 10, 0.2)' : 'rgba(42, 20, 10, 0.14)';
      ctx.beginPath();
      for (const tb of engine.rest.tables) {
        ctx.moveTo(tb.x + shiftX + 45, tb.y + 26.5 + shiftY);
        ctx.ellipse(tb.x + shiftX, tb.y + 26.5 + shiftY, 45, 15, 0, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    // Soft feathered directional shadows under characters (Chef 1.14x, Customers with seatOffsetX, Staff) + 64x32 contact-AO
    if (this.quality !== 'low') {
      if (shadowStamp) {
        ctx.globalAlpha = 0.80;
        ctx.drawImage(shadowStamp, engine.chefX + shiftX * 0.85 - 31, engine.chefY + 4 + shiftY * 0.65 - 12.5, 62, 25);
        for (const c of engine.customers) {
          const seatOffsetX = c.state === 'waiting' || c.state === 'eating' ? -7 : 0;
          ctx.drawImage(shadowStamp, c.x + seatOffsetX + shiftX * 0.76 - 20, c.y + 8 + shiftY * 0.55 - 9, 40, 18);
        }
        for (const s of engine.staffEntities) {
          ctx.drawImage(shadowStamp, s.x + shiftX * 0.76 - 20, s.y + 6 + shiftY * 0.55 - 9, 40, 18);
        }
        if (engine.pet) {
          ctx.drawImage(
            shadowStamp,
            engine.pet.x + shiftX * 0.72 - 19,
            engine.pet.y + 4 + shiftY * 0.55 - 7.5,
            38,
            15
          );
        }
        if (contactStamp) {
          ctx.globalAlpha = this.quality === 'high' ? 0.78 : 0.58;
          // Chef boots crisp contact-AO (dw=30 < 56)
          ctx.drawImage(contactStamp, engine.chefX - 15, engine.chefY + 3.5 - 6.5, 30, 13);
          for (const c of engine.customers) {
            const seatOffsetX = c.state === 'waiting' || c.state === 'eating' ? -7 : 0;
            // Customer feet contact-AO (dw=24, distinct from dw=40)
            ctx.drawImage(contactStamp, c.x + seatOffsetX - 12, c.y + 7.5 - 5.5, 24, 11);
          }
          for (const s of engine.staffEntities) {
            ctx.drawImage(contactStamp, s.x - 12, s.y + 5.5 - 5.5, 24, 11);
          }
          if (engine.pet) {
            ctx.drawImage(contactStamp, engine.pet.x - 10, engine.pet.y + 3.5 - 4.5, 20, 9);
          }
        }
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = 'rgba(42, 20, 10, 0.18)';
        ctx.beginPath();
        ctx.ellipse(engine.chefX + shiftX * 0.8, engine.chefY + 3 + shiftY * 0.6, 25, 9, 0.1, 0, Math.PI * 2);
        for (const c of engine.customers) {
          const seatOffsetX = c.state === 'waiting' || c.state === 'eating' ? -7 : 0;
          ctx.moveTo(c.x + seatOffsetX + shiftX * 0.75 + 17, c.y + 8 + shiftY * 0.55);
          ctx.ellipse(c.x + seatOffsetX + shiftX * 0.75, c.y + 8 + shiftY * 0.55, 17, 6.5, 0, 0, Math.PI * 2);
        }
        for (const s of engine.staffEntities) {
          ctx.moveTo(s.x + shiftX * 0.75 + 17, s.y + 6 + shiftY * 0.55);
          ctx.ellipse(s.x + shiftX * 0.75, s.y + 6 + shiftY * 0.55, 17, 6.5, 0, 0, Math.PI * 2);
        }
        if (engine.pet) {
          ctx.moveTo(engine.pet.x + shiftX * 0.65 + 14, engine.pet.y + 4 + shiftY * 0.5);
          ctx.ellipse(
            engine.pet.x + shiftX * 0.65,
            engine.pet.y + 4 + shiftY * 0.5,
            14,
            5.2,
            0,
            0,
            Math.PI * 2
          );
        }
        ctx.fill();
      }
    }

    ctx.restore();
  }

  public renderLightingAndAtmosphere(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const W = VISUAL_BIBLE.worldWidth;
    const H = VISUAL_BIBLE.worldHeight;
    const timeRatio = engine.getTimeOfDayRatio();
    const restId = engine.rest.id;
    const ambient = this.computeAmbient(restId, timeRatio);

    if (this.quality === 'low') {
      this.preparedInFloorPass = false;
      const tintAlpha = restId === 'sushi_bar' ? 0.12 : timeRatio > 0.65 ? (timeRatio - 0.65) * 0.25 : 0.04;
      ctx.save();
      ctx.fillStyle = `rgba(${ambient.r}, ${ambient.g}, ${ambient.b}, ${tintAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);

      const fireStamp = this.getGlowStamp(255, 148, 64);
      if (fireStamp) {
        ctx.globalCompositeOperation = 'lighter';
        for (const st of engine.stations) {
          if (st.bp.type === 'cooking' && st.burners?.some((b) => b.state !== 'idle')) {
            const cx = st.bp.x + st.bp.w * 0.5;
            const cy = st.bp.y + st.bp.h * 0.5;
            const r = 64;
            ctx.globalAlpha = 0.26;
            ctx.drawImage(fireStamp, cx - r, cy - r, r * 2, r * 2);
          }
        }
        if (engine.save.decorations.cornerItems.includes('corner_fireplace')) {
          const r = 56;
          ctx.globalAlpha = 0.24;
          ctx.drawImage(fireStamp, 158 - r, 492 - r, r * 2, r * 2);
        }
      }
      ctx.restore();
      return;
    }

    if (
      !(
        this.preparedInFloorPass &&
        this.preparedSimTime === engine.simTime &&
        this.preparedRestId === restId
      )
    ) {
      this.collectDynamicLights(engine, timeRatio);
    }
    this.preparedInFloorPass = false;

    this.ensureOffscreenBuffers();
    const lCv = this.lightmapCanvas;
    const lCtx = this.lightmapCtx;
    if (!lCv || !lCtx) return;

    const lw = lCv.width;
    const lh = lCv.height;
    const sx = lw / W;
    const sy = lh / H;

    // 1. Fill offscreen lightmap with ambient color
    lCtx.save();
    lCtx.globalCompositeOperation = 'source-over';
    lCtx.fillStyle = `rgb(${ambient.r}, ${ambient.g}, ${ambient.b})`;
    lCtx.fillRect(0, 0, lw, lh);

    // 2. Accumulate point lights into lightmap
    lCtx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < this.lightCount; i++) {
      const l = this.lightPool[i];
      if (l.intensity <= 0.01) continue;
      const stamp = this.getGlowStamp(l.r, l.g, l.b);
      if (!stamp) continue;

      if (this.quality === 'high' && l.castShadows && this.shadowMaskCanvas && this.shadowMaskCtx) {
        this.castRayVisibilityPolygon(l.x, l.y);
        const sCv = this.shadowMaskCanvas;
        const sCtx = this.shadowMaskCtx;
        sCtx.clearRect(0, 0, lw, lh);
        const rPx = l.radius * sx;
        const rPy = l.radius * sy;

        // Soft unclipped ambient wrap so doorway shadows never terminate in a harsh digital edge
        sCtx.save();
        sCtx.globalAlpha = clamp01(l.intensity * 0.14);
        sCtx.drawImage(stamp, l.x * sx - rPx * 0.85, l.y * sy - rPy * 0.85, rPx * 1.7, rPy * 1.7);
        sCtx.restore();

        // Primary 96-ray visibility polygon pass
        sCtx.save();
        sCtx.beginPath();
        sCtx.moveTo(this.rayPolyX[0] * sx, this.rayPolyY[0] * sy);
        for (let k = 1; k < RAY_COUNT; k++) {
          sCtx.lineTo(this.rayPolyX[k] * sx, this.rayPolyY[k] * sy);
        }
        sCtx.closePath();
        sCtx.clip();
        sCtx.globalAlpha = clamp01(l.intensity * 0.88);
        sCtx.drawImage(stamp, l.x * sx - rPx, l.y * sy - rPy, rPx * 2, rPy * 2);
        sCtx.restore();

        // Multi-pass penumbra feathering onto lightmap so light wraps smoothly through the doorway (y:234..346)
        lCtx.globalAlpha = 0.64;
        lCtx.drawImage(sCv, 0, 0);
        lCtx.globalAlpha = 0.095;
        lCtx.drawImage(sCv, -2.2, -1.6);
        lCtx.drawImage(sCv, 2.2, -1.6);
        lCtx.drawImage(sCv, -2.2, 1.6);
        lCtx.drawImage(sCv, 2.2, 1.6);
      } else {
        const rPx = l.radius * sx;
        const rPy = l.radius * sy;
        lCtx.globalAlpha = clamp01(l.intensity);
        lCtx.drawImage(stamp, l.x * sx - rPx, l.y * sy - rPy, rPx * 2, rPy * 2);
      }
    }
    lCtx.restore();

    // 3. Multiply lightmap onto scene (keeping gameplay vibrant, warm & clear)
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = this.quality === 'high' ? 0.68 : 0.56;
    ctx.drawImage(lCv, 0, 0, W, H);
    ctx.restore();

    // 4. Volumetric God Rays from dining arched window + golden dust motes
    this.renderGodRaysAndMotes(ctx, engine, timeRatio, ambient.sunStrength);

    // 5. Additive Bloom ('lighter') on sconces (wall plaster wash + bulb core), fires, neon, combos & skins
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    {
      const profile = MAP_VISUALS[restId];
      const activeCorners = engine.save.decorations.cornerItems;
      const hasCornerLamps = activeCorners.includes('corner_lamps');
      const eveningBoost = timeRatio > 0.58 ? 1 + (timeRatio - 0.58) * 1.1 : 1;
      for (const sc of profile.sconces) {
        if (sc.skipWhenCornerLamps && hasCornerLamps) continue;
        const scStamp = this.getGlowStamp(sc.r, sc.g, sc.b);
        if (!scStamp) continue;
        // Lush warm teardrop wash across plaster wall & wainscoting
        const washW = sc.radius * 0.42;
        const washH = sc.radius * 0.34;
        ctx.globalAlpha = clamp01(sc.intensity * (this.quality === 'high' ? 0.42 : 0.28) * eveningBoost);
        ctx.drawImage(scStamp, sc.x - washW, sc.y + 8 - washH, washW * 2, washH * 2);
        if (this.quality === 'high') {
          ctx.globalAlpha = clamp01(sc.intensity * 0.48 * eveningBoost);
          ctx.drawImage(scStamp, sc.x - 16, sc.y - 16, 32, 32);
        }
      }
      if (hasCornerLamps) {
        const lampStamp = this.getGlowStamp(255, 212, 128);
        if (lampStamp) {
          ctx.globalAlpha = clamp01(0.32 * eveningBoost);
          ctx.drawImage(lampStamp, 145 - 42, 78 - 34, 84, 68);
          ctx.drawImage(lampStamp, 315 - 42, 78 - 34, 84, 68);
        }
      }
    }
    for (let i = 0; i < this.lightCount; i++) {
      const l = this.lightPool[i];
      if (l.bloom <= 0.01) continue;
      const stamp = this.getGlowStamp(l.r, l.g, l.b);
      if (!stamp) continue;
      const br = l.radius * (this.quality === 'high' ? 0.56 : 0.45);
      ctx.globalAlpha = clamp01(l.bloom * (this.quality === 'high' ? 0.92 : 0.72));
      ctx.drawImage(stamp, l.x - br, l.y - br, br * 2, br * 2);
    }
    ctx.restore();

    // 6. Subtle corner vignette on High quality (cached offscreen stamp — zero per-frame gradients)
    if (this.quality === 'high') {
      const vigStamp = this.getVignetteStamp(restId === 'sushi_bar');
      if (vigStamp) {
        ctx.drawImage(vigStamp, 0, 0, W, H);
      }
    }
  }

  private renderGodRaysAndMotes(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    timeRatio: number,
    sunStrength: number
  ): void {
    const restId = engine.rest.id;
    const profile = MAP_VISUALS[restId];
    const dayVisibility = clamp01(1 - Math.max(0, timeRatio - 0.78) / 0.20);
    const effectiveSun = sunStrength * profile.sunbeamStrength * (0.42 + 0.58 * dayVisibility);
    if (effectiveSun <= 0.08) return;

    const t = engine.simTime;
    const skew = lerp(42, -28, timeRatio);
    const goldenMix = restId === 'sushi_bar' ? 0 : clamp01((timeRatio - 0.52) / 0.26);
    const rayAlpha = (this.quality === 'high' ? 0.16 : 0.10) * effectiveSun;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const rayStamp = this.getGodRayStamp(profile.sunbeamRgb);
    const goldenRayStamp = goldenMix > 0.02 ? this.getGodRayStamp(GOLDEN_HOUR_RGB) : null;
    if (rayStamp) {
      const activeRayStamp = goldenRayStamp && goldenMix > 0.45 ? goldenRayStamp : rayStamp;
      // Soft outer warm peach haze shaft (strictly x >= 18 && x + w <= 460)
      if (this.quality === 'high') {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(174, 52);
        ctx.lineTo(270, 52);
        ctx.lineTo(318 + skew * 1.05, 355);
        ctx.lineTo(138 + skew * 1.05, 355);
        ctx.closePath();
        ctx.clip();
        ctx.globalAlpha = clamp01(rayAlpha * (0.72 + goldenMix * 0.24));
        ctx.drawImage(activeRayStamp, 96, 50, 352, 315);
        ctx.restore();
      }

      // Main dining arched window God Ray shaft (aligned with shadow & gobo direction)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(184, 52);
      ctx.lineTo(260, 52);
      ctx.lineTo(298 + skew, 345);
      ctx.lineTo(156 + skew, 345);
      ctx.closePath();

      ctx.clip();
      const mainAlpha = rayAlpha * (1.32 + goldenMix * 0.22);
      if (goldenRayStamp && goldenMix > 0.02) {
        ctx.globalAlpha = clamp01(mainAlpha * (1 - goldenMix * 0.8));
        ctx.drawImage(rayStamp, 110, 50, 330, 310);
        ctx.globalAlpha = clamp01(mainAlpha * (goldenMix * 1.05));
        ctx.drawImage(goldenRayStamp, 110, 50, 330, 310);
      } else {
        ctx.globalAlpha = clamp01(mainAlpha);
        ctx.drawImage(rayStamp, 110, 50, 330, 310);
      }
      ctx.restore();

      // 3 crisp sunlit mullion sub-rays (golden hot-core shafts) combined into one clip
      if (this.quality === 'high') {
        ctx.save();
        ctx.beginPath();
        for (let p = 0; p < 3; p++) {
          const tx0 = 188 + p * 24;
          const tx1 = tx0 + 14;
          const bx0 = tx0 + skew * 0.85 - 6 + p * 6;
          const bx1 = tx1 + skew * 0.85 + 2 + p * 6;
          ctx.moveTo(tx0, 56);
          ctx.lineTo(tx1, 56);
          ctx.lineTo(bx1, 305);
          ctx.lineTo(bx0, 305);
          ctx.closePath();
        }
        ctx.clip();
        ctx.globalAlpha = clamp01(rayAlpha * (1.05 + goldenMix * 0.18));
        ctx.drawImage(activeRayStamp, 120, 52, 310, 265);
        ctx.restore();
      }
    }

    if (this.quality === 'high') {
      const moteRgb = goldenMix > 0.45 ? GOLDEN_HOUR_RGB : profile.sunbeamRgb;
      const moteGlow = this.getGlowStamp(moteRgb[0], moteRgb[1], moteRgb[2]);
      ctx.fillStyle =
        restId === 'sushi_bar'
          ? 'rgba(224, 242, 254, 0.62)'
          : goldenMix > 0.45
            ? 'rgba(255, 224, 166, 0.78)'
            : 'rgba(255, 250, 225, 0.72)';
      for (let i = 0; i < 14; i++) {
        const phase = (t * (0.14 + (i % 4) * 0.04) + i * 0.17) % 1;
        const rawMx = 182 + ((i * 37) % 108) + skew * phase * 0.65 + Math.sin(t * 1.4 + i) * 7;
        const mx = Math.max(142, Math.min(438, rawMx));
        const my = 92 + phase * 230;
        const mr = 1.1 + (i % 3) * 0.55;
        const mAlpha = Math.sin(phase * Math.PI) * 0.72 * effectiveSun;
        if (moteGlow && i % 2 === 0) {
          ctx.globalAlpha = clamp01(mAlpha * 0.42);
          ctx.drawImage(moteGlow, mx - 5, my - 5, 10, 10);
        }
        ctx.globalAlpha = clamp01(mAlpha);
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }
}

import { ChefAppearance, ChefExpression, ItemId } from '../core/types';
import { INGREDIENTS } from '../data/ingredients';
import { VISUAL_BIBLE } from '../data/palette';
import {
  drawExtraApronPattern,
  drawExtraCelebrationAccent,
  drawExtraEyeStyle,
  drawExtraHairStyle,
  drawFittedAccessoryCanvas,
  drawFittedHatCanvas,
  drawGeneratedAccessory,
  drawGeneratedHat,
  drawGeneratedOutfit,
  getGeneratedAccessorySprite,
  getGeneratedHatSprite,
  getGeneratedOutfitSprite,
  isEmissiveGeneratedItem
} from './chefCosmetics';
import { sprites } from './spriteLoader';
import { drawItemIcon, drawPorcelainPlate } from './vectorSprites';

export type ChefPose =
  | 'idle'
  | 'walking'
  | 'chopping'
  | 'stirring'
  | 'carrying'
  | 'celebrating'
  | 'worried'
  | 'washing'
  | 'serving';

export interface ChefRenderOptions {
  appearance: ChefAppearance;
  pose: ChefPose;
  time: number;
  facing?: 1 | -1;
  holding?: ItemId[];
  scale?: number;
  expression?: ChefExpression;
  hasEmissiveGlow?: boolean;
}

export function isEmissiveChefAppearance(ap: ChefAppearance): boolean {
  return (
    ap.outfit === 'cyber_holo' ||
    ap.outfit === 'sushi_neon' ||
    ap.hat === 'cyber_visor' ||
    ap.accessory === 'holo_wings' ||
    isEmissiveGeneratedItem(ap.hat, ap.outfit, ap.accessory)
  );
}

type ChefSpriteKey =
  | 'chef_poses/idle'
  | 'chef_poses/walking'
  | 'chef_poses/walking2'
  | 'chef_poses/carrying_walk'
  | 'chef_poses/celebrating'
  | 'chef_poses/worried'
  | 'chef_skins/diner'
  | 'chef_skins/retro'
  | 'chef_skins/cafe'
  | 'chef_skins/pizza'
  | 'chef_skins/pastry'
  | 'chef_skins/beach';

type CanonicalChefSpriteKey = Exclude<
  ChefSpriteKey,
  'chef_poses/worried' | 'chef_poses/walking2' | 'chef_poses/carrying_walk'
>;

interface ChefSpriteAnchors {
  feet: [number, number];
  head: [number, number];
  hat: [number, number];
  eyes: { x: number; y: number; span: number };
  chest: [number, number];
  neckY: number;
  hand: [number, number];
  defaultHat: string;
  isCanonicalDiner: boolean;
  hasRays?: boolean;
  baseHeight: number;
}

const DEFAULT_SKIN = '#FFE0C4';
const DEFAULT_HAIR = '#5C3317';
const DEFAULT_OUTFIT_COLOR = '#3B9E5A';

const THEMED_OUTFIT_SPRITES: Record<string, ChefSpriteKey> = {
  retro_diner: 'chef_skins/retro',
  cafe_barista: 'chef_skins/cafe',
  pizza_master: 'chef_skins/pizza',
  pastry_chef: 'chef_skins/pastry',
  sailor_beach: 'chef_skins/beach'
};

const APRON_OVERLAY_KEYS: Record<string, string> = {
  apron_red: 'wardrobe/apron_red',
  apron_mint: 'wardrobe/apron_mint',
  apron_lilac: 'wardrobe/apron_lilac',
  apron_gold: 'wardrobe/apron_gold'
};

const CUSTOM_VECTOR_OUTFITS = new Set<string>([
  'apron_rainbow',
  'apron_starry',
  'apron_berry',
  'bistro_royal',
  'sushi_neon',
  'steak_master',
  'michelin_gold',
  'cyber_holo'
]);

const HAT_OVERLAY_KEYS: Record<string, string> = {
  straw: 'wardrobe/hat_straw',
  toque: 'wardrobe/hat_toque',
  beret: 'wardrobe/hat_beret',
  diner_cap: 'wardrobe/hat_diner',
  bandana: 'wardrobe/hat_bandana'
};

const ACCESSORY_OVERLAY_KEYS: Record<string, string> = {
  glasses: 'wardrobe/acc_glasses',
  blush_pin: 'wardrobe/acc_star_pin',
  tomato_pin: 'wardrobe/acc_tomato_pin',
  scarf: 'wardrobe/acc_scarf'
};

const SPRITE_ANCHORS: Record<CanonicalChefSpriteKey, ChefSpriteAnchors> = {
  'chef_poses/idle': {
    feet: [0.515, 0.985],
    head: [0.54, 0.365],
    hat: [0.51, 0.195],
    eyes: { x: 0.585, y: 0.372, span: 0.215 },
    chest: [0.582, 0.658],
    neckY: 0.495,
    hand: [0.81, 0.67],
    defaultHat: 'toque',
    isCanonicalDiner: true,
    baseHeight: 75
  },
  'chef_poses/walking': {
    feet: [0.51, 0.985],
    head: [0.535, 0.365],
    hat: [0.505, 0.195],
    eyes: { x: 0.58, y: 0.372, span: 0.21 },
    chest: [0.578, 0.655],
    neckY: 0.495,
    hand: [0.84, 0.65],
    defaultHat: 'toque',
    isCanonicalDiner: true,
    baseHeight: 75
  },
  'chef_poses/celebrating': {
    feet: [0.5, 0.985],
    head: [0.555, 0.34],
    hat: [0.535, 0.195],
    eyes: { x: 0.61, y: 0.34, span: 0.195 },
    chest: [0.605, 0.625],
    neckY: 0.468,
    hand: [0.89, 0.3],
    defaultHat: 'toque',
    isCanonicalDiner: true,
    hasRays: true,
    baseHeight: 72
  },
  'chef_skins/diner': {
    feet: [0.465, 0.985],
    head: [0.485, 0.365],
    hat: [0.46, 0.195],
    eyes: { x: 0.525, y: 0.372, span: 0.192 },
    chest: [0.525, 0.658],
    neckY: 0.495,
    hand: [0.89, 0.455],
    defaultHat: 'toque',
    isCanonicalDiner: true,
    baseHeight: 75
  },
  'chef_skins/retro': {
    feet: [0.5, 0.991],
    head: [0.494, 0.336],
    hat: [0.482, 0.18],
    eyes: { x: 0.527, y: 0.34, span: 0.19 },
    chest: [0.49, 0.67],
    neckY: 0.555,
    hand: [0.813, 0.518],
    defaultHat: 'diner_cap',
    isCanonicalDiner: false,
    baseHeight: 75
  },
  'chef_skins/cafe': {
    feet: [0.5, 0.991],
    head: [0.51, 0.316],
    hat: [0.495, 0.165],
    eyes: { x: 0.542, y: 0.32, span: 0.195 },
    chest: [0.506, 0.658],
    neckY: 0.535,
    hand: [0.838, 0.505],
    defaultHat: 'beret',
    isCanonicalDiner: false,
    baseHeight: 75
  },
  'chef_skins/pizza': {
    feet: [0.5, 0.991],
    head: [0.49, 0.345],
    hat: [0.478, 0.19],
    eyes: { x: 0.517, y: 0.349, span: 0.188 },
    chest: [0.486, 0.667],
    neckY: 0.56,
    hand: [0.812, 0.514],
    defaultHat: 'toque',
    isCanonicalDiner: false,
    baseHeight: 75
  },
  'chef_skins/pastry': {
    feet: [0.5, 0.991],
    head: [0.494, 0.35],
    hat: [0.482, 0.195],
    eyes: { x: 0.522, y: 0.355, span: 0.17 },
    chest: [0.491, 0.67],
    neckY: 0.565,
    hand: [0.786, 0.518],
    defaultHat: 'pastry_bow',
    isCanonicalDiner: false,
    baseHeight: 75
  },
  'chef_skins/beach': {
    feet: [0.5, 0.991],
    head: [0.492, 0.307],
    hat: [0.482, 0.162],
    eyes: { x: 0.518, y: 0.309, span: 0.146 },
    chest: [0.49, 0.647],
    neckY: 0.525,
    hand: [0.763, 0.486],
    defaultHat: 'sailor_bandana',
    isCanonicalDiner: false,
    baseHeight: 75
  }
};

interface CachedChefCanvas {
  canvas: HTMLCanvasElement;
  origW: number;
  origH: number;
  padX: number;
  padTop: number;
}

const MAX_CHEF_CACHE = 96;
const chefCompositeCache = new Map<string, CachedChefCanvas>();
const cleanedWardrobeCache = new Map<string, HTMLCanvasElement>();
const holePatchedBaseCache = new Map<string, HTMLCanvasElement>();
let chefContactShadowStamp: HTMLCanvasElement | null = null;
let chefWarmRimStamp: HTMLCanvasElement | null = null;
const chefEmissiveAuraStamps = new Map<string, HTMLCanvasElement>();

function getChefWarmRimStamp(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!chefWarmRimStamp) {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 96;
    const gCtx = c.getContext('2d');
    if (gCtx) {
      const grad = gCtx.createRadialGradient(48, 48, 6, 48, 48, 46);
      grad.addColorStop(0, 'rgba(255, 240, 186, 0.45)');
      grad.addColorStop(0.5, 'rgba(255, 208, 118, 0.18)');
      grad.addColorStop(1, 'rgba(255, 196, 96, 0)');
      gCtx.fillStyle = grad;
      gCtx.fillRect(0, 0, 96, 96);
      chefWarmRimStamp = c;
    }
  }
  return chefWarmRimStamp;
}

function getChefEmissiveAuraStamp(color: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  let stamp = chefEmissiveAuraStamps.get(color);
  if (!stamp) {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 96;
    const gCtx = c.getContext('2d');
    if (gCtx) {
      const [r, g, b] = parseHexRgb(color);
      const grad = gCtx.createRadialGradient(48, 48, 6, 48, 48, 46);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.65)`);
      grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.25)`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      gCtx.fillStyle = grad;
      gCtx.fillRect(0, 0, 96, 96);
      chefEmissiveAuraStamps.set(color, c);
      stamp = c;
    }
  }
  return stamp || null;
}

function drawChefContactShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number
): void {
  if (typeof document !== 'undefined') {
    if (!chefContactShadowStamp) {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 64;
      const sCtx = c.getContext('2d');
      if (sCtx) {
        // Tier 1: Warm feathered outer penumbra
        sCtx.save();
        sCtx.translate(64, 34);
        sCtx.scale(1, 0.5);
        const outer = sCtx.createRadialGradient(0, 0, 10, 0, 0, 58);
        outer.addColorStop(0, 'rgba(43, 22, 12, 0.26)');
        outer.addColorStop(0.55, 'rgba(68, 34, 16, 0.12)');
        outer.addColorStop(1, 'rgba(68, 34, 16, 0)');
        sCtx.fillStyle = outer;
        sCtx.beginPath();
        sCtx.arc(0, 0, 58, 0, Math.PI * 2);
        sCtx.fill();
        sCtx.restore();

        // Tier 2: Tight dark grounded boot core
        sCtx.save();
        sCtx.translate(64, 31);
        sCtx.scale(1, 0.48);
        const core = sCtx.createRadialGradient(0, 0, 4, 0, 0, 36);
        core.addColorStop(0, 'rgba(26, 13, 7, 0.42)');
        core.addColorStop(0.6, 'rgba(38, 19, 10, 0.2)');
        core.addColorStop(1, 'rgba(38, 19, 10, 0)');
        sCtx.fillStyle = core;
        sCtx.beginPath();
        sCtx.arc(0, 0, 36, 0, Math.PI * 2);
        sCtx.fill();
        sCtx.restore();
        chefContactShadowStamp = c;
      }
    }
    if (chefContactShadowStamp) {
      ctx.drawImage(chefContactShadowStamp, cx - rx, cy - ry, rx * 2, ry * 2);
      return;
    }
  }
  ctx.fillStyle = VISUAL_BIBLE.shadowWarm;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [255, 224, 196];
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) => clampByte(v).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function shadeHex(hex: string, factor: number): string {
  const [r, g, b] = parseHexRgb(hex);
  return rgbToHex(r * factor, g * factor, b * factor);
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 0.0001) {
    if (max === rn) {
      h = 60 * (((gn - bn) / d) % 6);
    } else if (max === gn) {
      h = 60 * ((bn - rn) / d + 2);
    } else {
      h = 60 * ((rn - gn) / d + 4);
    }
    if (h < 0) h += 360;
  }
  const s = max > 0.0001 ? d / max : 0;
  return [h, s, max];
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

interface ExtraPoseOverride {
  base: CanonicalChefSpriteKey;
  feetX?: number;
  hand?: [number, number];
  head?: [number, number];
  hat?: [number, number];
  eyes?: { x: number; y: number; span: number };
  chest?: [number, number];
  neckY?: number;
}

const EXTRA_POSE_OVERRIDES: Partial<Record<ChefSpriteKey, ExtraPoseOverride>> = {
  'chef_poses/worried': {
    base: 'chef_poses/idle',
    feetX: 0.44,
    head: [0.455, 0.365],
    hat: [0.425, 0.195],
    eyes: { x: 0.495, y: 0.378, span: 0.175 },
    chest: [0.475, 0.655],
    neckY: 0.495
  },
  'chef_poses/walking2': { base: 'chef_poses/walking', feetX: 0.515 },
  'chef_poses/carrying_walk': { base: 'chef_skins/diner', feetX: 0.485, hand: [0.89, 0.448] }
};

/**
 * Patches tiny enclosed transparent holes eaten out of the white toque & white apron
 * in `chef_poses/celebrating` and `chef_poses/worried` ONCE and caches the clean base.
 */
function getHolePatchedBaseSprite(
  spriteKey: ChefSpriteKey,
  img: HTMLImageElement
): HTMLCanvasElement | HTMLImageElement {
  if (spriteKey !== 'chef_poses/celebrating' && spriteKey !== 'chef_poses/worried') {
    return img;
  }
  const cached = holePatchedBaseCache.get(spriteKey);
  if (cached) return cached;
  if (typeof document === 'undefined') return img;

  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (w <= 0 || h <= 0) return img;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return img;
  ctx.drawImage(img, 0, 0, w, h);

  let imgData: ImageData;
  try {
    imgData = ctx.getImageData(0, 0, w, h);
  } catch {
    holePatchedBaseCache.set(spriteKey, canvas);
    return canvas;
  }
  const d = imgData.data;
  const total = w * h;
  const ext = new Uint8Array(total);
  const queue = new Int32Array(total);
  let qh = 0;
  let qt = 0;

  const seed = (x: number, y: number) => {
    const idx = y * w + x;
    if (ext[idx] || d[idx * 4 + 3] >= 40) return;
    ext[idx] = 1;
    queue[qt++] = idx;
  };
  for (let x = 0; x < w; x++) {
    seed(x, 0);
    seed(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    seed(0, y);
    seed(w - 1, y);
  }
  while (qh < qt) {
    const idx = queue[qh++];
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) seed(x - 1, y);
    if (x + 1 < w) seed(x + 1, y);
    if (y > 0) seed(x, y - 1);
    if (y + 1 < h) seed(x, y + 1);
  }

  // Group enclosed transparent pockets and fill only small white highlight holes (<220px)
  const seen = new Uint8Array(total);
  const comp: number[] = [];
  for (let y = 1; y < Math.floor(h * 0.82); y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (ext[idx] || seen[idx] || d[idx * 4 + 3] >= 40) continue;
      comp.length = 0;
      let ch = 0;
      seen[idx] = 1;
      comp.push(idx);
      let touchesToqueOrApron = false;
      while (ch < comp.length) {
        const cur = comp[ch++];
        const cx = cur % w;
        const cy = (cur - cx) / w;
        const ny = cy / h;
        const nx = cx / w;
        if (ny < 0.24 || (ny > 0.5 && ny < 0.8 && nx > 0.32 && nx < 0.78)) {
          touchesToqueOrApron = true;
        }
        const nbs = [cur - 1, cur + 1, cur - w, cur + w];
        for (const n of nbs) {
          if (n >= 0 && n < total && !ext[n] && !seen[n] && d[n * 4 + 3] < 40) {
            seen[n] = 1;
            comp.push(n);
          }
        }
      }
      if (touchesToqueOrApron && comp.length <= 240) {
        for (const p of comp) {
          const o = p * 4;
          d[o] = 255;
          d[o + 1] = 245;
          d[o + 2] = 235;
          d[o + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
  holePatchedBaseCache.set(spriteKey, canvas);
  return canvas;
}

function selectChefSpriteKey(
  outfit: string,
  rawPose: ChefPose,
  effectivePose: ChefPose,
  isHolding: boolean,
  time: number
): ChefSpriteKey {
  const themed = THEMED_OUTFIT_SPRITES[outfit];
  if (themed) return themed;
  if (effectivePose === 'celebrating') return 'chef_poses/celebrating';
  if (effectivePose === 'worried' && sprites.get('chef_poses/worried')) return 'chef_poses/worried';

  if (rawPose === 'walking' && isHolding) {
    const strideLift = Math.abs(Math.sin(time * 10.5));
    if (strideLift > 0.42 && sprites.get('chef_poses/carrying_walk')) {
      return 'chef_poses/carrying_walk';
    }
    return 'chef_skins/diner';
  }

  if (isHolding || effectivePose === 'carrying') return 'chef_skins/diner';

  if (effectivePose === 'walking') {
    const strideLift = Math.abs(Math.sin(time * 10.5));
    if (strideLift < 0.28) return 'chef_poses/idle';
    if (strideLift >= 0.72 && sprites.get('chef_poses/walking2')) return 'chef_poses/walking2';
    return 'chef_poses/walking';
  }

  return 'chef_poses/idle';
}

/**
 * Cleans baked-in peach drop shadows, trapped cream loop holes, and opaque glasses lenses
 * from extracted wardrobe icon PNGs so they composite seamlessly onto the official Chef sprites.
 */
function getCleanedWardrobeSprite(key: string): HTMLCanvasElement | null {
  const cached = cleanedWardrobeCache.get(key);
  if (cached) return cached;

  const img = sprites.get(key);
  if (!img) return null;

  const w = img.width;
  const h = img.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  if (key === 'wardrobe/hat_straw' || key === 'wardrobe/acc_glasses' || key === 'wardrobe/acc_scarf') {
    // Already clean studio PNGs on disk — tight-crop directly without re-running legacy tan shadow eraser!
    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (d[(y * w + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    let outC = canvas;
    if (maxX > minX && maxY > minY) {
      const tw = maxX - minX + 1;
      const th = maxY - minY + 1;
      const trimmed = document.createElement('canvas');
      trimmed.width = tw;
      trimmed.height = th;
      const tctx = trimmed.getContext('2d');
      if (tctx) {
        tctx.drawImage(canvas, minX, minY, tw, th, 0, 0, tw, th);
        outC = trimmed;
      }
    }
    cleanedWardrobeCache.set(key, outC);
    return outC;
  }

  const isBottomTanShadow = (r: number, g: number, b: number, y: number): boolean => {
    if (y < h * 0.6) return false;
    // Official wardrobe drop shadow is warm tan/peach (#F2CA9E) outside dark #2B1B17 outline
    const rg = r - g;
    const gb = g - b;
    return r > 190 && g > 145 && b > 95 && rg >= 12 && rg <= 72 && gb >= 14 && gb <= 78;
  };

  // BFS exterior shadow strip starting from transparent-adjacent pixels in lower portion
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let qHead = 0;
  let qTail = 0;

  const trySeedShadow = (x: number, y: number) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    const o = idx * 4;
    if (d[o + 3] < 20) return;
    const r = d[o];
    const g = d[o + 1];
    const b = d[o + 2];
    const match =
      key === 'wardrobe/acc_glasses'
        ? y >= h * 0.42 && r > 185 && g > 145 && b > 105 && r >= g && g >= b
        : isBottomTanShadow(r, g, b, y);
    if (!match) return;
    visited[idx] = 1;
    queue[qTail++] = idx;
  };

  for (let y = Math.floor(h * 0.42); y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (d[idx * 4 + 3] < 20) continue;
      const touchesEdge =
        x === 0 ||
        x === w - 1 ||
        y === h - 1 ||
        d[(idx - 1) * 4 + 3] < 20 ||
        d[(idx + 1) * 4 + 3] < 20 ||
        d[(idx + w) * 4 + 3] < 20 ||
        d[(idx - w) * 4 + 3] < 20;
      if (touchesEdge) trySeedShadow(x, y);
    }
  }

  while (qHead < qTail) {
    const idx = queue[qHead++];
    const x = idx % w;
    const y = (idx - x) / w;
    d[idx * 4 + 3] = 0;
    if (x > 0) trySeedShadow(x - 1, y);
    if (x + 1 < w) trySeedShadow(x + 1, y);
    if (y > 0) trySeedShadow(x, y - 1);
    if (y + 1 < h) trySeedShadow(x, y + 1);
  }

  // Soften 1px tan fringe left along bottom edge of dark outline
  for (let y = Math.floor(h * 0.62); y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const o = idx * 4;
      if (d[o + 3] < 20) continue;
      if (isBottomTanShadow(d[o], d[o + 1], d[o + 2], y)) {
        const hasClearedNeighbor =
          (x > 0 && visited[idx - 1]) ||
          (x + 1 < w && visited[idx + 1]) ||
          (y > 0 && visited[idx - w]) ||
          (y + 1 < h && visited[idx + w]);
        if (hasClearedNeighbor) d[o + 3] = 0;
      }
    }
  }

  // Category-specific cleanup
  if (key === 'wardrobe/acc_glasses') {
    // Convert opaque cream lens fills into crisp translucent glass with specular sheen
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        if (d[o + 3] < 40) continue;
        const r = d[o];
        const g = d[o + 1];
        const b = d[o + 2];
        // Lens interior is bright warm cream (far brighter/less red than brown frames)
        if (r > 215 && g > 190 && b > 165 && r - b < 68) {
          const isGlare = r > 246 && g > 238 && b > 222;
          d[o] = 255;
          d[o + 1] = 253;
          d[o + 2] = 248;
          d[o + 3] = isGlare ? 128 : 42;
        }
      }
    }
  } else if (key === 'wardrobe/acc_scarf') {
    // Clear trapped cream opening inside the top collar loop
    const seedX = Math.round(w * 0.46);
    const seedY = Math.round(h * 0.31);
    const seen = new Uint8Array(w * h);
    let head = 0;
    let tail = 0;
    const tryCollar = (x: number, y: number) => {
      if (x < 0 || x >= w || y < 0 || y >= Math.floor(h * 0.5)) return;
      const idx = y * w + x;
      if (seen[idx]) return;
      const o = idx * 4;
      if (d[o + 3] < 20) return;
      const r = d[o];
      const g = d[o + 1];
      const b = d[o + 2];
      // Cream interior inside collar outline, stopping at dark ink or red stripes
      if (r > 210 && g > 180 && b > 140 && r - g < 45) {
        seen[idx] = 1;
        queue[tail++] = idx;
      }
    };
    tryCollar(seedX, seedY);
    while (head < tail) {
      const idx = queue[head++];
      const x = idx % w;
      const y = (idx - x) / w;
      d[idx * 4 + 3] = 0;
      tryCollar(x - 1, y);
      tryCollar(x + 1, y);
      tryCollar(x, y - 1);
      tryCollar(x, y + 1);
    }
  } else if (key.startsWith('wardrobe/apron_')) {
    // Trim standalone neck-strap loop & protruding loose side ties so only the tailored
    // apron bib + skirt sits cleanly over the chef's torso/white apron!
    const topCut = Math.floor(h * 0.215);
    for (let y = 0; y < h; y++) {
      const ny = y / h;
      // Trapezoid wrapping the apron bib + skirt cleanly while clipping loose side loops
      const t = Math.max(0, Math.min(1, (ny - 0.22) / 0.68));
      const minNx = 0.23 - t * 0.14;
      const maxNx = 0.77 + t * 0.14;
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const nx = x / w;
        if (y < topCut || nx < minNx || nx > maxNx) {
          d[o + 3] = 0;
          continue;
        }
        // Repair accidental center transparent stripe in apron_mint
        if (
          key === 'wardrobe/apron_mint' &&
          d[o + 3] < 80 &&
          ny > 0.29 &&
          ny < 0.92 &&
          nx > 0.4 &&
          nx < 0.6
        ) {
          d[o] = 255;
          d[o + 1] = 248;
          d[o + 2] = 234;
          d[o + 3] = 255;
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Trim transparent padding (removed drop shadows / apron straps) to tight opaque bounds
  // so every wardrobe overlay centers and scales with exact 1:1 physical accuracy!
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  let finalCanvas = canvas;
  if (maxX > minX && maxY > minY) {
    const tw = maxX - minX + 1;
    const th = maxY - minY + 1;
    const trimmed = document.createElement('canvas');
    trimmed.width = tw;
    trimmed.height = th;
    const tctx = trimmed.getContext('2d');
    if (tctx) {
      tctx.drawImage(canvas, minX, minY, tw, th, 0, 0, tw, th);
      finalCanvas = trimmed;
    }
  }

  cleanedWardrobeCache.set(key, finalCanvas);
  return finalCanvas;
}

/**
 * Checks whether a sprite configuration can use the 100% lossless raw official image directly.
 */
function isLosslessDefault(ap: ChefAppearance, anchors: ChefSpriteAnchors): boolean {
  const skinDefault = (ap.skin || DEFAULT_SKIN).toUpperCase() === DEFAULT_SKIN;
  const hairDefault = (ap.hairColor || DEFAULT_HAIR).toUpperCase() === DEFAULT_HAIR;
  const hairStyleDefault = !ap.hairStyle || ap.hairStyle === 'bob';
  const eyeStyleDefault = !ap.eyeStyle || ap.eyeStyle === 'classic';
  const hatMatchesNative = ap.hat === anchors.defaultHat;
  const accNone = ap.accessory === 'none';
  if (!skinDefault || !hairDefault || !hairStyleDefault || !eyeStyleDefault || !hatMatchesNative || !accNone) {
    return false;
  }

  if (anchors.isCanonicalDiner) {
    const outfitDefault = ap.outfit === 'apron';
    const colorDefault = (ap.outfitColor || DEFAULT_OUTFIT_COLOR).toUpperCase() === DEFAULT_OUTFIT_COLOR;
    const patternDefault = ap.pattern === 'solid';
    return outfitDefault && colorDefault && patternDefault;
  }

  // Themed outfits match their exact native skin sprite when skin/hair/eyes/hat/acc are native
  return true;
}

/**
 * Builds (and caches) a pixel-customized offscreen canvas from an official Chef sprite:
 * - Preserves 100% of official cel-shading & #2B1B17 dark ink outlines
 * - Recolors warm peach skin, chestnut/ombre hair, and (on canonical outfit) coral-pink dress
 * - Cleanly masks native white toque when swapped & full left hair cascade when hairStyle !== 'bob'
 * - Suppresses protruding native white ruffled apron wings whenever a custom outfit is equipped
 * - Renders distinct cel-shaded hair silhouettes, eye styles, custom aprons, patterns, accessories & hats.
 */
function getCustomizedChefSprite(
  spriteKey: ChefSpriteKey,
  img: HTMLCanvasElement | HTMLImageElement,
  ap: ChefAppearance,
  anchors: ChefSpriteAnchors
): CachedChefCanvas {
  const replaceHat = ap.hat !== anchors.defaultHat;
  const customHairStyle = Boolean(ap.hairStyle && ap.hairStyle !== 'bob');
  const customEyeStyle = Boolean(ap.eyeStyle && ap.eyeStyle !== 'classic');
  const hatOverlayKey = replaceHat
    ? HAT_OVERLAY_KEYS[ap.hat] || getGeneratedHatSprite(ap.hat)
    : undefined;
  const apronOverlayKey = anchors.isCanonicalDiner
    ? APRON_OVERLAY_KEYS[ap.outfit] || getGeneratedOutfitSprite(ap.outfit)
    : undefined;
  const accOverlayKey =
    ACCESSORY_OVERLAY_KEYS[ap.accessory] || getGeneratedAccessorySprite(ap.accessory);

  const hatReady = hatOverlayKey ? (sprites.get(hatOverlayKey) ? '1' : '0') : '-';
  const apronReady = apronOverlayKey ? (sprites.get(apronOverlayKey) ? '1' : '0') : '-';
  const accReady = accOverlayKey ? (sprites.get(accOverlayKey) ? '1' : '0') : '-';

  const cacheKey = [
    spriteKey,
    ap.skin.toUpperCase(),
    ap.hairStyle || 'bob',
    ap.hairColor.toUpperCase(),
    ap.eyeStyle || 'classic',
    ap.hat,
    ap.outfit,
    anchors.isCanonicalDiner ? ap.outfitColor.toUpperCase() : '',
    anchors.isCanonicalDiner ? ap.pattern : '',
    ap.accessory,
    hatReady,
    apronReady,
    accReady
  ].join('|');

  const hit = chefCompositeCache.get(cacheKey);
  if (hit) return hit;

  const origW = 'naturalWidth' in img ? img.naturalWidth || img.width : img.width;
  const origH = 'naturalHeight' in img ? img.naturalHeight || img.height : img.height;
  // Generous horizontal & vertical padding so wide wings (0.90h) and tall hats NEVER clip!
  const padX = Math.round(origW * 0.48);
  const padTop = Math.round(origH * 0.36);
  const cw = origW + padX * 2;
  const ch = origH + padTop + 8;

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, padX, padTop);

  const recolorSkin = ap.skin.toUpperCase() !== DEFAULT_SKIN;
  const recolorHair = ap.hairColor.toUpperCase() !== DEFAULT_HAIR;
  const recolorShirt =
    anchors.isCanonicalDiner && ap.outfitColor.toUpperCase() !== DEFAULT_OUTFIT_COLOR;
  const maskNativeApron = anchors.isCanonicalDiner && ap.outfit !== 'apron';

  let sampledFaceSkin = ap.skin || DEFAULT_SKIN;

  // Step 1: Single pixel-processing pass for hat masking, hair cascade masking, native apron suppression,
  // and skin/hair/coral-pink-dress recoloring
  if (
    replaceHat ||
    customHairStyle ||
    recolorSkin ||
    recolorHair ||
    recolorShirt ||
    maskNativeApron ||
    customEyeStyle
  ) {
    const imgData = ctx.getImageData(padX, padTop, origW, origH);
    const d = imgData.data;
    const total = origW * origH;

    const targetSkin = parseHexRgb(ap.skin);
    const targetHair = parseHexRgb(ap.hairColor);
    const targetShirt = parseHexRgb(ap.outfitColor);
    // Dress base tone for blending away protruding native white ruffled apron edges under custom outfits
    const dressToneRgb: [number, number, number] = recolorShirt ? targetShirt : [220, 96, 118];

    const isSkinColor = (r: number, g: number, b: number, h: number, s: number, v: number): boolean => {
      if (anchors.isCanonicalDiner) {
        // Warm peach skin on canonical Bia (strictly excludes low-sat cream apron/toque & coral-pink dress H>=332||H<=10)
        return r >= 202 && r > g && g >= b && (r - b) >= 30 && h >= 11 && h <= 27 && s >= 0.24 && s <= 0.54 && v >= 0.77;
      }
      return r >= 188 && r > g && g >= b - 2 && h >= 4 && h <= 34 && s >= 0.13 && s <= 0.58 && v >= 0.72;
    };

    const isHairColor = (r: number, g: number, b: number, h: number, s: number, v: number): boolean => {
      if (anchors.isCanonicalDiner) {
        // Chestnut base hair + honey-blonde ombre highlights; strictly brighter than #2B1B17 ink
        const isChestnut =
          r >= 58 && r < 210 && r > g && g >= b - 4 && h >= 4 && h <= 30 && s >= 0.34 && s <= 0.9 && v >= 0.24 && v <= 0.74;
        const isHoneyOmbre =
          r >= 175 && g >= 130 && r > g && g > b && h >= 22 && h <= 46 && s >= 0.28 && s <= 0.72 && v >= 0.66;
        return isChestnut || isHoneyOmbre;
      }
      return r >= 64 && r < 205 && r > g && g >= b - 4 && h >= 1 && h <= 27 && s >= 0.36 && s <= 0.9 && v >= 0.24 && v <= 0.73;
    };

    const isPinkDress = (h: number, s: number, v: number): boolean =>
      (h >= 330 || h <= 10) && s >= 0.34 && v >= 0.3;

    // --- 1A. Native hat removal mask (when custom hat or 'none' is equipped) ---
    if (replaceHat) {
      const hatMask = new Uint8Array(total);
      const protectedMask = new Uint8Array(total);
      const hxPx = anchors.head[0] * origW;
      const hyPx = anchors.head[1] * origH;
      const exPx = anchors.eyes.x * origW;
      const eyPx = anchors.eyes.y * origH;
      const eSpanPx = anchors.eyes.span * origW;
      const isWorried = spriteKey === 'chef_poses/worried';

      for (let y = 0; y < origH; y++) {
        const ny = y / origH;
        for (let x = 0; x < origW; x++) {
          const idx = y * origW + x;
          const o = idx * 4;
          if (d[o + 3] < 24) continue;
          const nx = x / origW;
          const r = d[o];
          const g = d[o + 1];
          const b = d[o + 2];
          const [h, s, v] = rgbToHsv(r, g, b);

          // Protect celebration golden rays strictly
          if (anchors.hasRays && (nx < 0.2 || nx > 0.74) && ny < 0.46 && h >= 30 && h <= 68 && s >= 0.48) {
            protectedMask[idx] = 1;
            continue;
          }
          // Protect worried pose broken-heart thought bubble & blue sweat lines
          if (isWorried && ((nx > 0.67 && ny < 0.38) || (nx < 0.16 && ny > 0.22 && ny < 0.4))) {
            protectedMask[idx] = 1;
            continue;
          }

          const dxHead = (x - hxPx) / (origH * 0.205);
          const dyHead = (y - (hyPx + origH * 0.02)) / (origH * 0.165);
          const inHeadCore = dxHead * dxHead + dyHead * dyHead <= 1.0;

          if (anchors.isCanonicalDiner) {
            // Canonical Bia wears a WHITE CHEF TOQUE strictly above ny = 0.285!
            // Keep upper-left toque-puff outline (nx < head[0] - 0.14, ny < 0.295) UNPROTECTED so ZERO
            // dark "antenna whisker" survives touching her left hair curve!
            const inUpperLeftToquePuff = nx < anchors.head[0] - 0.14 && ny < 0.295;
            if (ny >= 0.295 || (ny >= 0.275 && !inUpperLeftToquePuff)) {
              protectedMask[idx] = 1;
              continue;
            }
            // Protect eyes & face skin
            const dxEye = (x - exPx) / (eSpanPx * 0.92);
            const dyEye = (y - eyPx) / (origH * 0.085);
            if (dxEye * dxEye + dyEye * dyEye < 1.0) {
              protectedMask[idx] = 1;
              continue;
            }
            if (isSkinColor(r, g, b, h, s, v) && ny >= 0.215 && inHeadCore) {
              protectedMask[idx] = 1;
              continue;
            }
            // Protect chestnut forehead bangs strictly (S >= 0.32, V <= 0.72) inside head dome / below left hair line
            const isStrictBangs =
              ny >= 0.18 &&
              (!inUpperLeftToquePuff || ny >= 0.245) &&
              r >= 58 &&
              r < 195 &&
              r > g &&
              g >= b - 4 &&
              h >= 4 &&
              h <= 28 &&
              s >= 0.32 &&
              v >= 0.22 &&
              v <= 0.72;
            if (isStrictBangs) {
              protectedMask[idx] = 1;
              continue;
            }
            // Seed white/cream toque dome, upper-left toque puff outline/whisker, + everything above bangs hairline!
            const isToqueCream = s < 0.35 && v >= 0.52 && ny < 0.275;
            const aboveHairline = ny < 0.18;
            const isLeftToqueWhisker =
              inUpperLeftToquePuff &&
              ((nx < anchors.head[0] - 0.22 && ny < 0.285) ||
                (ny < 0.25 && v < 0.35) ||
                (ny < 0.275 && s < 0.34));
            if (isToqueCream || aboveHairline || isLeftToqueWhisker) {
              hatMask[idx] = 1;
            }
          } else {
            // Themed chef_skins/{retro,cafe,pizza,pastry,beach} native hat masking
            if (ny >= 0.415 || (ny >= 0.39 && inHeadCore)) {
              protectedMask[idx] = 1;
              continue;
            }
            const dxEye = (x - exPx) / (eSpanPx * 0.92);
            const dyEye = (y - eyPx) / (origH * 0.085);
            if (dxEye * dxEye + dyEye * dyEye < 1.0) {
              protectedMask[idx] = 1;
              continue;
            }
            if (isSkinColor(r, g, b, h, s, v) && ny >= 0.205 && inHeadCore) {
              protectedMask[idx] = 1;
              continue;
            }
            const isStrictBangsHair =
              r >= 64 &&
              r < 185 &&
              r > g &&
              g >= b - 4 &&
              h >= 1 &&
              h <= 22 &&
              s >= 0.38 &&
              s <= 0.88 &&
              v >= 0.24 &&
              v <= 0.68;
            if (inHeadCore && ny >= 0.185 && isStrictBangsHair) {
              protectedMask[idx] = 1;
              continue;
            }
            if (ny >= 0.39 && isStrictBangsHair) {
              protectedMask[idx] = 1;
              continue;
            }

            let isHat = false;
            if (anchors.defaultHat === 'diner_cap') {
              const isCapWhite = s < 0.25 && v > 0.72 && ny < 0.21;
              const isCapRed = (h <= 15 || h >= 340) && s > 0.45 && ny < 0.2;
              isHat = isCapWhite || isCapRed || (!inHeadCore && ny < 0.21);
            } else if (anchors.defaultHat === 'beret') {
              isHat =
                (h >= 100 && h <= 185 && s >= 0.18 && v >= 0.24 && ny < 0.31) ||
                (!inHeadCore && ny < 0.29);
            } else if (anchors.defaultHat === 'toque') {
              isHat = (s < 0.26 && v >= 0.65 && ny < 0.29) || (!inHeadCore && ny < 0.26);
            } else if (anchors.defaultHat === 'pastry_bow') {
              const isLilac = h >= 240 && h <= 338 && s >= 0.12 && v >= 0.35 && ny < 0.32;
              const isLightCrown = s < 0.18 && v >= 0.75 && ny < 0.28;
              isHat = isLilac || isLightCrown || (!inHeadCore && ny < 0.3);
            } else if (anchors.defaultHat === 'sailor_bandana') {
              const isBlue = h >= 188 && h <= 250 && s >= 0.28 && v >= 0.24 && ny < 0.34;
              const isAnchorWhite = s < 0.22 && v >= 0.72 && ny < 0.27;
              isHat = isBlue || isAnchorWhite || (!inHeadCore && ny < 0.33);
            }
            if (isHat) hatMask[idx] = 1;
          }
        }
      }

      // Dilate protected mask slightly (2px) so dark ink outlines hugging hair bangs/rays stay crisp
      const protectedHalo = new Uint8Array(protectedMask);
      for (let y = 0; y < origH; y++) {
        for (let x = 0; x < origW; x++) {
          const idx = y * origW + x;
          if (!protectedMask[idx]) continue;
          for (let dy = -2; dy <= 2; dy++) {
            const yy = y + dy;
            if (yy < 0 || yy >= origH) continue;
            for (let dx = -2; dx <= 2; dx++) {
              const xx = x + dx;
              if (xx < 0 || xx >= origW) continue;
              protectedHalo[yy * origW + xx] = 1;
            }
          }
        }
      }

      // Dilate hat mask cleanly across non-protected #2B1B17 dark outlines & AA fringes
      let curr = new Uint8Array(hatMask);
      const maxHatDilateY = Math.ceil(origH * (anchors.isCanonicalDiner ? 0.305 : 0.415));
      const dilateSteps = anchors.isCanonicalDiner ? 11 : 7;
      for (let iter = 0; iter < dilateSteps; iter++) {
        const next = new Uint8Array(curr);
        for (let y = 0; y < maxHatDilateY; y++) {
          for (let x = 0; x < origW; x++) {
            const idx = y * origW + x;
            if (curr[idx] || protectedHalo[idx]) continue;
            if (d[idx * 4 + 3] < 16) continue;
            if (
              (x > 0 && curr[idx - 1]) ||
              (x + 1 < origW && curr[idx + 1]) ||
              (y > 0 && curr[idx - origW]) ||
              (y + 1 < origH && curr[idx + origW])
            ) {
              next[idx] = 1;
            }
          }
        }
        curr = next;
      }

      for (let i = 0; i < total; i++) {
        if (curr[i]) {
          d[i * 4 + 3] = 0;
        }
      }

      // Connected-component pruning: strip any disconnected floating dark outline islands
      // while preserving main body, golden celebration rays, and worried thought bubble!
      const visited = new Uint8Array(total);
      const queue = new Int32Array(total);
      let qHead = 0;
      let qTail = 0;
      const bodySeedY = Math.floor(origH * (anchors.isCanonicalDiner ? 0.34 : 0.44));

      for (let y = 0; y < origH; y++) {
        const ny = y / origH;
        for (let x = 0; x < origW; x++) {
          const idx = y * origW + x;
          if (d[idx * 4 + 3] < 24 || visited[idx]) continue;
          const nx = x / origW;
          const isRay = anchors.hasRays && (nx < 0.2 || nx > 0.74) && ny < 0.48;
          const isBubble = isWorried && ((nx > 0.67 && ny < 0.38) || (nx < 0.16 && ny > 0.22 && ny < 0.4));
          if (y >= bodySeedY || isRay || isBubble) {
            visited[idx] = 1;
            queue[qTail++] = idx;
          }
        }
      }

      while (qHead < qTail) {
        const idx = queue[qHead++];
        const x = idx % origW;
        const y = (idx - x) / origW;
        if (x > 0) {
          const n = idx - 1;
          if (!visited[n] && d[n * 4 + 3] >= 24) {
            visited[n] = 1;
            queue[qTail++] = n;
          }
        }
        if (x + 1 < origW) {
          const n = idx + 1;
          if (!visited[n] && d[n * 4 + 3] >= 24) {
            visited[n] = 1;
            queue[qTail++] = n;
          }
        }
        if (y > 0) {
          const n = idx - origW;
          if (!visited[n] && d[n * 4 + 3] >= 24) {
            visited[n] = 1;
            queue[qTail++] = n;
          }
        }
        if (y + 1 < origH) {
          const n = idx + origW;
          if (!visited[n] && d[n * 4 + 3] >= 24) {
            visited[n] = 1;
            queue[qTail++] = n;
          }
        }
      }

      for (let y = 0; y < bodySeedY; y++) {
        for (let x = 0; x < origW; x++) {
          const idx = y * origW + x;
          if (d[idx * 4 + 3] > 0 && !visited[idx]) {
            d[idx * 4 + 3] = 0;
          }
        }
      }
    }

    // --- 1A-bis. Cleanly remove FULL native left hair cascade + pale blonde ombre tips down to ny=0.75 ---
    if (customHairStyle) {
      const ponyMask = new Uint8Array(total);
      const bodyProtect = new Uint8Array(total);
      const hxPx = anchors.head[0] * origW;
      const hyPx = anchors.head[1] * origH;
      const yMin = Math.floor(origH * 0.28);
      const yMax = Math.ceil(origH * 0.76);
      const leftBound = anchors.hasRays ? anchors.head[0] - 0.11 : anchors.head[0] - 0.18;
      const xMax = Math.ceil(origW * (anchors.head[0] - 0.04));

      const isInteriorOpaque = (x: number, y: number): boolean => {
        if (d[(y * origW + x) * 4 + 3] < 245) return false;
        if (x > 0 && d[(y * origW + (x - 1)) * 4 + 3] < 200) return false;
        if (x + 1 < origW && d[(y * origW + (x + 1)) * 4 + 3] < 200) return false;
        if (y > 0 && d[((y - 1) * origW + x) * 4 + 3] < 200) return false;
        if (y + 1 < origH && d[((y + 1) * origW + x) * 4 + 3] < 200) return false;
        return true;
      };

      for (let y = yMin; y < yMax; y++) {
        const ny = y / origH;
        for (let x = 0; x < origW; x++) {
          const idx = y * origW + x;
          const o = idx * 4;
          if (d[o + 3] < 24) continue;
          const nx = x / origW;
          const r = d[o];
          const g = d[o + 1];
          const b = d[o + 2];
          const [h, s, v] = rgbToHsv(r, g, b);

          // Protect celebration golden rays strictly
          if (anchors.hasRays && (nx < 0.2 || nx > 0.74) && ny < 0.46) {
            bodyProtect[idx] = 1;
            continue;
          }

          // Head/face/ear/earring core ellipse (preserves left cheek sideburn & gold hoop earring intact!)
          const dxHead = (x - hxPx) / (origH * 0.195);
          const dyHead = (y - (hyPx + origH * 0.02)) / (origH * 0.17);
          const inHeadFace = dxHead * dxHead + dyHead * dyHead <= 1.0;

          // Far-left ombre hair cascade zone (strictly outside Bia's torso, arm, and hand-on-hip)
          const inFarLeftHairZone = anchors.hasRays
            ? nx < anchors.head[0] - 0.14 && ny >= 0.46 && ny <= 0.72
            : nx < anchors.head[0] - 0.22 && ny >= 0.36 && ny <= 0.74;

          const interior = isInteriorOpaque(x, y);
          // Warm yellow/honey/cream-blonde ombre hair pixels (H in 16..56, r > g >= b)
          const isBlondeOrChestnutHair =
            isHairColor(r, g, b, h, s, v) ||
            (r >= 64 && r > g && g >= b - 4 && h >= 14 && h <= 56 && s >= 0.15 && v >= 0.22);

          // Protect real skin ONLY in face/arm/hand region (never far-left blonde hair cascade!)
          const inLeftHandZone =
            !anchors.hasRays &&
            nx >= anchors.head[0] - 0.25 &&
            nx <= anchors.head[0] - 0.06 &&
            ny >= 0.54 &&
            ny <= 0.67;
          const isRealSkin =
            !inFarLeftHairZone &&
            interior &&
            isSkinColor(r, g, b, h, s, v) &&
            (inHeadFace || inLeftHandZone || nx >= anchors.head[0] - 0.17 || (anchors.hasRays && ny < 0.5));

          // Protect pink dress, white apron, dark leggings, and body fills (NEVER blonde hair tips!)
          const isDressOrApron =
            interior &&
            (isPinkDress(h, s, v) ||
              (s <= 0.25 && v >= 0.68 && nx >= anchors.head[0] - 0.23) ||
              (!anchors.isCanonicalDiner && v >= 0.28 && !isBlondeOrChestnutHair));

          if (inHeadFace || isRealSkin || isDressOrApron) {
            bodyProtect[idx] = 1;
            continue;
          }

          if (nx < leftBound && ny >= 0.32 && ny <= 0.74 && isBlondeOrChestnutHair) {
            ponyMask[idx] = 1;
          }
        }
      }

      // Dilate bodyProtect by 3px so crisp #2B1B17 dark outlines hugging ear/cheek/arm/dress stay intact
      const protectHalo = new Uint8Array(bodyProtect);
      for (let y = yMin; y < yMax; y++) {
        for (let x = 0; x < origW; x++) {
          const idx = y * origW + x;
          if (!bodyProtect[idx]) continue;
          for (let dy = -3; dy <= 3; dy++) {
            const yy = y + dy;
            if (yy < 0 || yy >= origH) continue;
            for (let dx = -3; dx <= 3; dx++) {
              if (dx * dx + dy * dy > 10) continue;
              const xx = x + dx;
              if (xx < 0 || xx >= origW) continue;
              protectHalo[yy * origW + xx] = 1;
            }
          }
        }
      }

      // Flood-dilate ponyMask up to 16px across dark #2B1B17 outlines & outer AA fringe (stopping at protectHalo)
      let pCurr = new Uint8Array(ponyMask);
      const dilateYMin = Math.floor(origH * 0.3);
      const dilateYMax = Math.ceil(origH * 0.76);
      for (let iter = 0; iter < 16; iter++) {
        const pNext = new Uint8Array(pCurr);
        let changed = false;
        for (let y = dilateYMin; y < dilateYMax; y++) {
          for (let x = 0; x < xMax; x++) {
            const idx = y * origW + x;
            if (pCurr[idx] || protectHalo[idx]) continue;
            if (d[idx * 4 + 3] === 0) continue;
            if (
              (x > 0 && pCurr[idx - 1]) ||
              (x + 1 < origW && pCurr[idx + 1]) ||
              (y > 0 && pCurr[idx - origW]) ||
              (y + 1 < origH && pCurr[idx + origW])
            ) {
              pNext[idx] = 1;
              changed = true;
            }
          }
        }
        pCurr = pNext;
        if (!changed) break;
      }

      for (let i = 0; i < total; i++) {
        if (pCurr[i]) d[i * 4 + 3] = 0;
      }

      // Connected-component pruning: remove ALL stray disconnected blonde tips or dark outline specks!
      const pVisited = new Uint8Array(total);
      const pQueue = new Int32Array(total);
      let pqHead = 0;
      let pqTail = 0;

      for (let y = 0; y < origH; y++) {
        const ny = y / origH;
        for (let x = 0; x < origW; x++) {
          const idx = y * origW + x;
          if (d[idx * 4 + 3] < 24 || pVisited[idx]) continue;
          const inPonyZone = x < xMax && y >= dilateYMin && y < dilateYMax;
          const isRay = anchors.hasRays && (x / origW < 0.2 || x / origW > 0.74) && ny < 0.48;
          if (!inPonyZone || bodyProtect[idx] || isRay) {
            pVisited[idx] = 1;
            pQueue[pqTail++] = idx;
          }
        }
      }

      while (pqHead < pqTail) {
        const idx = pQueue[pqHead++];
        const x = idx % origW;
        const y = (idx - x) / origW;
        if (x > 0) {
          const n = idx - 1;
          if (!pVisited[n] && d[n * 4 + 3] >= 24) {
            pVisited[n] = 1;
            pQueue[pqTail++] = n;
          }
        }
        if (x + 1 < origW) {
          const n = idx + 1;
          if (!pVisited[n] && d[n * 4 + 3] >= 24) {
            pVisited[n] = 1;
            pQueue[pqTail++] = n;
          }
        }
        if (y > 0) {
          const n = idx - origW;
          if (!pVisited[n] && d[n * 4 + 3] >= 24) {
            pVisited[n] = 1;
            pQueue[pqTail++] = n;
          }
        }
        if (y + 1 < origH) {
          const n = idx + origW;
          if (!pVisited[n] && d[n * 4 + 3] >= 24) {
            pVisited[n] = 1;
            pQueue[pqTail++] = n;
          }
        }
      }

      for (let y = dilateYMin; y < dilateYMax; y++) {
        for (let x = 0; x < xMax; x++) {
          const idx = y * origW + x;
          if (d[idx * 4 + 3] > 0 && !pVisited[idx]) {
            d[idx * 4 + 3] = 0;
          }
        }
      }
    }

    // --- 1B. Skin, Hair, Coral-Pink Dress Recoloring & Native Apron Overhang Suppression ---
    const baseSkinLum = 0.87;
    const baseHairLum = 0.34;
    const baseDressLum = 0.52;

    for (let y = 0; y < origH; y++) {
      const ny = y / origH;
      for (let x = 0; x < origW; x++) {
        const o = (y * origW + x) * 4;
        if (d[o + 3] < 24) continue;
        const nx = x / origW;
        const r = d[o];
        const g = d[o + 1];
        const b = d[o + 2];
        const [h, s, v] = rgbToHsv(r, g, b);

        // Strictly protect #2B1B17 dark ink outlines everywhere
        if (v < 0.23) continue;

        // Protect golden celebration rays on sides
        if (anchors.hasRays && (nx < 0.2 || nx > 0.74) && ny < 0.48) continue;

        // 1. Hair recoloring (head + left cascade only; protects white toque, gold earrings, mouth & boots!)
        const inHairZone =
          ny < anchors.neckY - 0.01 ||
          (ny < anchors.neckY + 0.23 && nx < anchors.head[0] - 0.08);
        if (recolorHair && inHairZone) {
          const nearMouth =
            Math.abs(nx - anchors.eyes.x) < 0.08 &&
            ny > anchors.eyes.y + 0.045 &&
            ny < anchors.eyes.y + 0.14;
          const inNativeHatZone =
            !replaceHat &&
            anchors.isCanonicalDiner &&
            ny < 0.245 &&
            s < 0.34 &&
            v > 0.58;
          const inGoldEarring =
            anchors.isCanonicalDiner &&
            ny > 0.39 &&
            ny < 0.52 &&
            nx > 0.26 &&
            nx < 0.68 &&
            h >= 34 &&
            h <= 52 &&
            s >= 0.58;
          if (!nearMouth && !inNativeHatZone && !inGoldEarring && isHairColor(r, g, b, h, s, v)) {
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            const refLum = lum > 0.56 ? 0.62 : baseHairLum;
            const shade = Math.max(0.45, Math.min(1.28, lum / refLum));
            const isVeryDark = targetHair[0] + targetHair[1] + targetHair[2] < 110;
            const boost = isVeryDark ? 0.55 + shade * 0.52 : shade;
            d[o] = clampByte(targetHair[0] * boost);
            d[o + 1] = clampByte(targetHair[1] * boost);
            d[o + 2] = clampByte(targetHair[2] * boost);
            continue;
          }
        }

        // 2. Skin recoloring (face, ear, neck, arms & hands; strictly excludes pink dress, white apron & ombre hair)
        if (recolorSkin && ny > 0.22 && ny < 0.76) {
          const inFaceArea =
            ny <= anchors.neckY + 0.025 &&
            (anchors.isCanonicalDiner
              ? nx >= 0.34 && nx <= 0.76
              : Math.abs(nx - anchors.head[0]) < 0.36);
          const inArmArea =
            ny >= anchors.neckY - 0.02 &&
            ny < 0.74 &&
            (!anchors.isCanonicalDiner || nx >= 0.28);

          if ((inFaceArea || inArmArea) && isSkinColor(r, g, b, h, s, v)) {
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            const shade = Math.max(0.68, Math.min(1.06, lum / baseSkinLum));

            const isCheek =
              inFaceArea &&
              ny > anchors.eyes.y + 0.025 &&
              ny < anchors.eyes.y + 0.115 &&
              Math.abs(nx - anchors.eyes.x) < 0.18 &&
              h < 18 &&
              s > 0.34;

            if (isCheek) {
              const sr = targetSkin[0] * shade;
              const sg = targetSkin[1] * shade;
              const sb = targetSkin[2] * shade;
              d[o] = clampByte(sr * 0.62 + 244 * 0.38);
              d[o + 1] = clampByte(sg * 0.62 + 126 * 0.38);
              d[o + 2] = clampByte(sb * 0.62 + 122 * 0.38);
            } else {
              d[o] = clampByte(targetSkin[0] * shade);
              d[o + 1] = clampByte(targetSkin[1] * shade);
              d[o + 2] = clampByte(targetSkin[2] * shade);
            }
            continue;
          }
        }

        // 3. Canonical coral-pink dress recoloring (blouse, puffed sleeves & ruffled dress skirt hem!)
        if (recolorShirt && ny >= anchors.neckY - 0.02 && ny <= 0.85) {
          const isApronHeart =
            ap.outfit === 'apron' &&
            ny > 0.66 &&
            ny < 0.75 &&
            Math.abs(nx - anchors.chest[0]) < 0.075;
          if (!isApronHeart && isPinkDress(h, s, v)) {
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            const isDarkTarget = targetShirt[0] + targetShirt[1] + targetShirt[2] < 220;
            const isLightTarget = targetShirt[0] + targetShirt[1] + targetShirt[2] > 600;
            const shade = isDarkTarget
              ? Math.max(0.74, Math.min(1.38, lum / baseDressLum))
              : isLightTarget
                ? Math.max(0.72, Math.min(1.06, lum / baseDressLum))
                : Math.max(0.56, Math.min(1.28, lum / baseDressLum));
            d[o] = clampByte(targetShirt[0] * shade);
            d[o + 1] = clampByte(targetShirt[1] * shade);
            d[o + 2] = clampByte(targetShirt[2] * shade);
            continue;
          }
        }

        // 4. Native white ruffled apron overhang suppression whenever a custom outfit is equipped on Bia:
        // Seamlessly blends native cream/white apron wings & waist-bow into her dress color so ZERO
        // stray white ruffles poke around the sides/bottom of custom aprons!
        if (maskNativeApron && ny >= anchors.neckY + 0.015 && ny <= 0.82) {
          const isCelebWhiteSleeve = anchors.hasRays && (ny < 0.55 || nx < 0.36 || nx > 0.77);
          const isNativeWhiteApron = !isCelebWhiteSleeve && s <= 0.3 && v >= 0.6;
          if (isNativeWhiteApron) {
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            const shade = Math.max(0.68, Math.min(1.05, lum * 0.92));
            d[o] = clampByte(dressToneRgb[0] * shade);
            d[o + 1] = clampByte(dressToneRgb[1] * shade);
            d[o + 2] = clampByte(dressToneRgb[2] * shade);
          }
        }
      }
    }

    // Sample exact center-face skin color AFTER skin recoloring so eye masks match 100% seamlessly
    if (customEyeStyle) {
      const sx = Math.max(0, Math.min(origW - 1, Math.round(anchors.eyes.x * origW)));
      const sy = Math.max(0, Math.min(origH - 1, Math.round((anchors.eyes.y + 0.025) * origH)));
      const so = (sy * origW + sx) * 4;
      if (d[so + 3] > 200) {
        sampledFaceSkin = rgbToHex(d[so], d[so + 1], d[so + 2]);
      }
    }

    ctx.putImageData(imgData, padX, padTop);

    // If native hat was removed, draw a smooth natural rounded hair crown BEHIND her real forehead bangs!
    if (replaceHat) {
      drawHairCrownBehindBangs(ctx, padX, padTop, origW, origH, anchors, ap.hairColor);
    }
  }

  // Step 1C: Draw distinct hairStyle silhouettes behind/around the head
  if (customHairStyle) {
    drawCustomHairStyle(ctx, ap.hairStyle, ap.hairColor, padX, padTop, origW, origH, anchors);
  }

  // Step 1D: Render expressive eyeStyle over the eyes
  if (customEyeStyle) {
    drawCustomEyeStyle(ctx, ap.eyeStyle, sampledFaceSkin, padX, padTop, origW, origH, anchors);
  }

  // Step 2: Composite real wardrobe apron, custom vector apron/outfit, and apron patterns
  if (anchors.isCanonicalDiner) {
    if (apronOverlayKey) {
      const genOutfitKey = getGeneratedOutfitSprite(ap.outfit);
      if (genOutfitKey) {
        drawGeneratedOutfit(ctx, ap.outfit, genOutfitKey, padX, padTop, origW, origH, anchors);
      } else {
        const apronCanvas = getCleanedWardrobeSprite(apronOverlayKey);
        if (apronCanvas) {
          const cx = padX + anchors.chest[0] * origW;
          const cy = padTop + anchors.chest[1] * origH;
          const celebScale = anchors.hasRays ? 0.92 : 1.0;
          const aspect = apronCanvas.width / Math.max(1, apronCanvas.height);
          const drawH = origH * 0.315 * celebScale;
          const drawW = Math.min(origH * 0.35 * celebScale, drawH * aspect * 1.05);
          ctx.save();
          ctx.translate(cx + origH * 0.007, cy + origH * 0.012);
          ctx.drawImage(apronCanvas, -drawW / 2, -drawH / 2, drawW, drawH);
          ctx.restore();
        }
      }
      if (ap.pattern !== 'solid') {
        drawApronPatternAccent(ctx, padX, padTop, origW, origH, anchors, ap, true);
      }
    } else if (CUSTOM_VECTOR_OUTFITS.has(ap.outfit)) {
      drawCustomVectorOutfit(ctx, ap.outfit, padX, padTop, origW, origH, anchors);
      if (ap.pattern !== 'solid') {
        drawApronPatternAccent(ctx, padX, padTop, origW, origH, anchors, ap, true);
      }
    } else if (ap.outfit === 'cat_apron' || ap.pattern !== 'solid') {
      drawApronPatternAccent(ctx, padX, padTop, origW, origH, anchors, ap, false);
    }
  }

  // Step 3: Composite wardrobe accessories (official PNG overlays OR generated PNGs OR vector accessories)
  if (accOverlayKey) {
    const genAccKey = getGeneratedAccessorySprite(ap.accessory);
    if (genAccKey) {
      drawGeneratedAccessory(ctx, ap.accessory, genAccKey, padX, padTop, origW, origH, anchors);
    } else {
      const accCanvas = getCleanedWardrobeSprite(accOverlayKey);
      if (accCanvas) {
        drawWardrobeAccessory(ctx, ap.accessory, accCanvas, padX, padTop, origW, origH, anchors);
      }
    }
  } else if (ap.accessory && ap.accessory !== 'none') {
    drawVectorAccessory(ctx, ap.accessory, padX, padTop, origW, origH, anchors);
  }

  // Step 4: Composite custom hat when different from sprite's native hat
  if (replaceHat && ap.hat !== 'none') {
    drawCustomHatOverlay(ctx, ap.hat, padX, padTop, origW, origH, anchors);
  }

  // Bounded LRU cache eviction (release iOS Safari backing store VRAM)
  if (chefCompositeCache.size >= MAX_CHEF_CACHE) {
    const firstKey = chefCompositeCache.keys().next().value;
    if (firstKey !== undefined) {
      const old = chefCompositeCache.get(firstKey);
      if (old) {
        old.canvas.width = 0;
        old.canvas.height = 0;
      }
      chefCompositeCache.delete(firstKey);
    }
  }

  const entry: CachedChefCanvas = { canvas, origW, origH, padX, padTop };
  chefCompositeCache.set(cacheKey, entry);
  return entry;
}

/**
 * Draws a smooth rounded cel-shaded hair crown strictly BEHIND the remaining forehead bangs
 * (using destination-over) whenever the native hat is removed or swapped.
 */
function drawHairCrownBehindBangs(
  ctx: CanvasRenderingContext2D,
  padX: number,
  padTop: number,
  w: number,
  h: number,
  anchors: ChefSpriteAnchors,
  hairColor: string
): void {
  const hx = padX + anchors.head[0] * w;
  const hy = padTop + anchors.head[1] * h;
  const rx = h * 0.172;
  const ry = h * 0.145;
  const cx = hx - h * 0.008;
  const cy = hy - h * 0.036;

  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';

  // Smooth organic rounded hair crown dome matching Bia's chibi head silhouette
  ctx.fillStyle = hairColor;
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = Math.max(4, h * 0.024);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, -0.04, Math.PI * 0.96, Math.PI * 2.06);
  ctx.closePath();
  ctx.fill();

  // Warm cel-shaded glossy sheen band on upper crown
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.12, cy - ry * 0.44, rx * 0.56, ry * 0.28, -0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(43, 27, 23, 0.14)';
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.65, cy + ry * 0.05, rx * 0.42, ry * 0.85, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Crisp #2B1B17 outer ink outline around crown
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, -0.04, Math.PI * 0.96, Math.PI * 2.06);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws crisp cel-shaded back/side/top hair silhouettes (behind head/body via destination-over)
 * using unified exterior ink outlines (zero overlapping interior black circles!).
 */
function drawCustomHairStyle(
  ctx: CanvasRenderingContext2D,
  style: string,
  hairColor: string,
  padX: number,
  padTop: number,
  w: number,
  h: number,
  anchors: ChefSpriteAnchors
): void {
  const hx = padX + anchors.head[0] * w;
  const hy = padTop + anchors.head[1] * h;
  const unit = h / 220;
  const shadow = shadeHex(hairColor, 0.76);

  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.translate(hx, hy);
  ctx.scale(unit, unit);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 5.4;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (style) {
    case 'short': {
      // Neat rounded chin-length inward-curling bob hugging cheeks & neck cleanly
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.scale(dir, 1);
        ctx.fillStyle = hairColor;
        ctx.beginPath();
        ctx.moveTo(20, -16);
        ctx.bezierCurveTo(38, -8, 41, 16, 28, 30);
        ctx.quadraticCurveTo(18, 32, 16, 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = shadow;
        ctx.beginPath();
        ctx.ellipse(27, 22, 8, 6.5, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'bun': {
      // Plump tidy chef bun tucked snugly at upper-left crown with satin red scrunchie
      ctx.fillStyle = hairColor;
      ctx.beginPath();
      ctx.arc(-26, -28, 18.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.ellipse(-29, -35, 9, 4.5, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E63946';
      ctx.beginPath();
      ctx.ellipse(-18, -18, 7.5, 11.5, 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'pigtails': {
      // Bouncy tapered twin pigtails with cute coral bows tucked smoothly behind ears
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.scale(dir, 1);
        ctx.fillStyle = hairColor;
        ctx.beginPath();
        ctx.moveTo(26, -2);
        ctx.bezierCurveTo(54, -4, 60, 24, 48, 46);
        ctx.quadraticCurveTo(40, 48, 36, 38);
        ctx.quadraticCurveTo(28, 28, 24, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = shadow;
        ctx.beginPath();
        ctx.ellipse(42, 30, 8, 12, -0.18, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.beginPath();
        ctx.ellipse(42, 12, 5.5, 10, -0.25, 0, Math.PI * 2);
        ctx.fill();

        // Cute coral ribbon tie
        ctx.fillStyle = '#FB7185';
        ctx.lineWidth = 4.4;
        ctx.beginPath();
        ctx.ellipse(29, 3, 6.5, 4.5, -0.3, 0, Math.PI * 2);
        ctx.ellipse(36, 7, 6.5, 4.5, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.lineWidth = 5.4;
        ctx.restore();
      }
      break;
    }
    case 'curly': {
      // Unified fluffy cloud-curls silhouette (Pass 1: exterior dark outline ONLY, Pass 2: smooth fills!)
      const puffs: readonly [number, number, number][] = [
        [-38, -8, 17],
        [-43, 12, 18],
        [-34, 30, 16.5],
        [-20, 40, 14],
        [36, -8, 16.5],
        [41, 12, 17.5],
        [32, 29, 15.5],
        [18, 38, 13.5],
        [-22, -26, 16],
        [18, -26, 16]
      ];
      // Pass 1: thick exterior #2B1B17 silhouette stroke
      ctx.lineWidth = 10.6;
      for (const [px, py, pr] of puffs) {
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Pass 2: clean interior fills (zero overlapping black inner rings!)
      for (const [px, py, pr] of puffs) {
        ctx.fillStyle = py > 20 ? shadow : hairColor;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      // Soft glossy curl highlights
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.beginPath();
      ctx.ellipse(-41, 6, 6.5, 9, 0.25, 0, Math.PI * 2);
      ctx.ellipse(39, 6, 6, 8.5, -0.25, 0, Math.PI * 2);
      ctx.ellipse(-22, -31, 7, 4, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 5.4;
      break;
    }
    case 'braids': {
      // Unified twin braided plaits descending smoothly on both sides with sky-blue bows
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.scale(dir, 1);
        const segs: readonly [number, number, number][] = [
          [30, 8, 10.5],
          [34, 22, 9.8],
          [36, 36, 9],
          [38, 49, 8]
        ];
        // Pass 1: exterior silhouette outline
        ctx.lineWidth = 10.4;
        for (const [bx, by, br] of segs) {
          ctx.beginPath();
          ctx.ellipse(bx, by, br, br * 0.9, 0.1, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Pass 2: smooth alternating braid fills
        for (let i = 0; i < segs.length; i++) {
          const [bx, by, br] = segs[i];
          ctx.fillStyle = i % 2 === 0 ? hairColor : shadow;
          ctx.beginPath();
          ctx.ellipse(bx, by, br, br * 0.9, 0.1, 0, Math.PI * 2);
          ctx.fill();
        }
        // Subtle plait weave creases
        ctx.lineWidth = 2.4;
        for (let i = 0; i < segs.length - 1; i++) {
          const [bx, by, br] = segs[i];
          ctx.beginPath();
          ctx.moveTo(bx - br * 0.6, by + br * 0.45);
          ctx.quadraticCurveTo(bx + 1, by + br * 0.85, bx + br * 0.65, by + br * 0.4);
          ctx.stroke();
        }
        // Tapered hair tip below bow
        ctx.lineWidth = 4.6;
        ctx.fillStyle = hairColor;
        ctx.beginPath();
        ctx.moveTo(33, 56);
        ctx.quadraticCurveTo(40, 70, 45, 62);
        ctx.quadraticCurveTo(46, 56, 42, 53);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Cute sky-blue ribbon bow
        ctx.fillStyle = '#38BDF8';
        ctx.lineWidth = 4.0;
        ctx.beginPath();
        ctx.ellipse(33, 55, 6.5, 4.2, -0.3, 0, Math.PI * 2);
        ctx.ellipse(44, 55, 6.5, 4.2, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.lineWidth = 5.4;
        ctx.restore();
      }
      break;
    }
    case 'wavy': {
      // Lush S-curved flowing waves cascading behind shoulders with tapered ends (NO flat rectangular cape!)
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.scale(dir, 1);
        ctx.fillStyle = hairColor;
        ctx.beginPath();
        ctx.moveTo(22, -12);
        ctx.bezierCurveTo(48, 2, 42, 24, 50, 44);
        ctx.bezierCurveTo(54, 58, 42, 70, 32, 64);
        ctx.bezierCurveTo(26, 60, 26, 48, 20, 42);
        ctx.lineTo(18, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner cel-shaded depth wave
        ctx.fillStyle = shadow;
        ctx.beginPath();
        ctx.moveTo(28, 12);
        ctx.bezierCurveTo(38, 26, 36, 46, 42, 58);
        ctx.quadraticCurveTo(34, 62, 26, 50);
        ctx.closePath();
        ctx.fill();

        // Glossy S-wave sheen highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.beginPath();
        ctx.ellipse(38, 18, 5, 10, -0.25, 0, Math.PI * 2);
        ctx.ellipse(41, 46, 4.5, 8.5, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'space_buns': {
      // Adorable double high round space buns tucked snugly left & right with gold bands!
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.scale(dir, 1);
        ctx.fillStyle = hairColor;
        ctx.beginPath();
        ctx.arc(30, -29, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.beginPath();
        ctx.ellipse(28, -36, 8, 4.2, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.ellipse(20, -18, 6, 10.5, -0.68, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'ponytail_high': {
      // Jaunty high-swept ponytail arcing smoothly from upper crown down left side
      ctx.fillStyle = hairColor;
      ctx.beginPath();
      ctx.moveTo(-20, -24);
      ctx.bezierCurveTo(-44, -50, -68, -20, -58, 16);
      ctx.quadraticCurveTo(-51, 26, -44, 14);
      ctx.bezierCurveTo(-48, -2, -40, -18, -24, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.ellipse(-48, -18, 5.5, 12, 0.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.ellipse(-24, -20, 7.5, 10.5, 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    default: {
      drawExtraHairStyle(ctx, style, hairColor, shadow);
      break;
    }
  }

  ctx.restore();
}

/**
 * Renders expressive eye styles cleanly over the official sprite's eye anchor
 * with full 1.28x skin cover masks (zero dark ghost lash corners!) and accurate pupil centering.
 */
function drawCustomEyeStyle(
  ctx: CanvasRenderingContext2D,
  eyeStyle: string,
  faceSkinHex: string,
  padX: number,
  padTop: number,
  w: number,
  h: number,
  anchors: ChefSpriteAnchors
): void {
  const cx = padX + anchors.eyes.x * w;
  const cy = padTop + anchors.eyes.y * h;
  const halfSpan = anchors.eyes.span * w * 0.5;
  const unit = h / 220;
  const leftX = cx - halfSpan;
  const rightX = cx + halfSpan;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // On celebrating pose, eyes are already closed happy arcs — add matching sparkle/heart cheek glints!
  if (anchors.hasRays) {
    if (eyeStyle === 'starry') {
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 1.8 * unit;
      for (const ex of [leftX - 9 * unit, rightX + 9 * unit]) {
        drawFourPointStar(ctx, ex, cy - 2 * unit, 5.6 * unit, 2.0 * unit);
      }
    } else if (eyeStyle === 'heart') {
      ctx.fillStyle = '#F43F5E';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 1.6 * unit;
      for (const ex of [leftX - 9 * unit, rightX + 9 * unit]) {
        drawMiniHeart(ctx, ex, cy + 5 * unit, 5.2 * unit);
      }
    }
    ctx.restore();
    return;
  }

  const eyeRx = 11.2 * unit;
  const eyeRy = 12.6 * unit;

  if (eyeStyle === 'lashes') {
    // Delicate fluttery extra dark eyelashes tucked cleanly inside cheek contours!
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2.6 * unit;
    // Left eye outer lashes
    ctx.beginPath();
    ctx.moveTo(leftX - 7.5 * unit, cy - 5.2 * unit);
    ctx.quadraticCurveTo(leftX - 11.5 * unit, cy - 8.2 * unit, leftX - 13 * unit, cy - 10.5 * unit);
    ctx.moveTo(leftX - 8.2 * unit, cy - 1.5 * unit);
    ctx.quadraticCurveTo(leftX - 11.5 * unit, cy - 3 * unit, leftX - 13 * unit, cy - 4.5 * unit);
    // Right eye outer lashes (compact so they NEVER poke past right cheek!)
    ctx.moveTo(rightX + 6.5 * unit, cy - 5.2 * unit);
    ctx.quadraticCurveTo(rightX + 9.5 * unit, cy - 8 * unit, rightX + 11 * unit, cy - 10 * unit);
    ctx.moveTo(rightX + 7 * unit, cy - 1.5 * unit);
    ctx.quadraticCurveTo(rightX + 9.5 * unit, cy - 2.8 * unit, rightX + 11 * unit, cy - 4.2 * unit);
    ctx.stroke();

    // Cute soft eye sparkle dot
    ctx.fillStyle = '#FFFDF9';
    ctx.beginPath();
    ctx.arc(leftX + 2.6 * unit, cy - 2.5 * unit, 2.0 * unit, 0, Math.PI * 2);
    ctx.arc(rightX + 2.2 * unit, cy - 2.5 * unit, 2.0 * unit, 0, Math.PI * 2);
    ctx.fill();
  } else if (eyeStyle === 'happy') {
    // Warm cheerful curved smiling eyes (^ ^) with full 1.28x skin cover (ZERO dark corner ghosts!)
    for (const ex of [leftX, rightX]) {
      ctx.fillStyle = faceSkinHex;
      ctx.beginPath();
      ctx.ellipse(ex, cy + 0.5 * unit, eyeRx * 1.28, eyeRy * 1.24, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 4.2 * unit;
      ctx.beginPath();
      ctx.arc(ex, cy + 4 * unit, 8.4 * unit, Math.PI * 1.14, Math.PI * 1.86);
      ctx.stroke();
    }
  } else if (eyeStyle === 'starry') {
    // Twinkling golden-white 4-point stars glowing right inside both dark pupils!
    for (const ex of [leftX, rightX]) {
      ctx.fillStyle = '#FEF08A';
      drawFourPointStar(ctx, ex + 0.5 * unit, cy + 2.2 * unit, 5.6 * unit, 1.9 * unit);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 2.5 * unit, cy - 2.2 * unit, 2.0 * unit, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (eyeStyle === 'heart') {
    // Adorable glowing rose-pink hearts shining inside both dark irises!
    for (const ex of [leftX, rightX]) {
      ctx.fillStyle = '#FB7185';
      drawMiniHeart(ctx, ex + 0.4 * unit, cy + 2.5 * unit, 5.8 * unit);
      ctx.fillStyle = '#FFF1F2';
      ctx.beginPath();
      ctx.arc(ex - 2.2 * unit, cy - 1.2 * unit, 1.8 * unit, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (eyeStyle === 'wink') {
    // Playful wink: right eye closes cleanly (1.28x skin cover!) into a happy curved arch; left eye twinkles!
    ctx.fillStyle = faceSkinHex;
    ctx.beginPath();
    ctx.ellipse(rightX, cy + 0.5 * unit, eyeRx * 1.28, eyeRy * 1.24, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 4.2 * unit;
    ctx.beginPath();
    ctx.arc(rightX, cy + 4 * unit, 8.4 * unit, Math.PI * 1.14, Math.PI * 1.86);
    ctx.stroke();
    // Compact playful lash flick inside cheek
    ctx.lineWidth = 2.6 * unit;
    ctx.beginPath();
    ctx.moveTo(rightX + 7.2 * unit, cy + 0.5 * unit);
    ctx.lineTo(rightX + 11 * unit, cy - 2 * unit);
    ctx.stroke();

    // Extra glossy glint on open left eye
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(leftX - 2.0 * unit, cy - 2.5 * unit, 2.4 * unit, 0, Math.PI * 2);
    ctx.fill();
  } else {
    drawExtraEyeStyle(ctx, eyeStyle, faceSkinHex, leftX, rightX, cy, unit, eyeRx, eyeRy);
  }

  ctx.restore();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outer: number,
  inner: number
): void {
  ctx.beginPath();
  ctx.moveTo(x, y - outer);
  ctx.lineTo(x + inner, y - inner);
  ctx.lineTo(x + outer, y);
  ctx.lineTo(x + inner, y + inner);
  ctx.lineTo(x, y + outer);
  ctx.lineTo(x - inner, y + inner);
  ctx.lineTo(x - outer, y);
  ctx.lineTo(x - inner, y - inner);
  ctx.closePath();
  ctx.fill();
}

function drawMiniHeart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.72);
  ctx.bezierCurveTo(x - s * 1.15, y - s * 0.05, x - s * 0.72, y - s * 0.95, x, y - s * 0.3);
  ctx.bezierCurveTo(x + s * 0.72, y - s * 0.95, x + s * 1.15, y - s * 0.05, x, y + s * 0.72);
  ctx.closePath();
  ctx.fill();
}

/**
 * Draws a tailored cel-shaded custom apron/outfit path (used for custom vector outfits & pattern clipping).
 */
function traceTailoredApronPath(ctx: CanvasRenderingContext2D, aw: number, ah: number): void {
  ctx.beginPath();
  ctx.moveTo(-aw * 0.42, -ah * 0.72);
  ctx.lineTo(aw * 0.42, -ah * 0.72);
  ctx.lineTo(aw * 0.48, -ah * 0.16);
  ctx.quadraticCurveTo(aw * 0.76, ah * 0.16, aw * 0.72, ah * 0.68);
  ctx.quadraticCurveTo(0, ah * 0.82, -aw * 0.72, ah * 0.68);
  ctx.quadraticCurveTo(-aw * 0.76, ah * 0.16, -aw * 0.48, -ah * 0.16);
  ctx.closePath();
}

/**
 * Renders the 4 new custom vector aprons/outfits ('apron_rainbow', 'apron_starry', 'apron_berry', 'bistro_royal')
 * cleanly on the Chef's torso in exact cel-shaded Visual Bible style.
 */
function drawCustomVectorOutfit(
  ctx: CanvasRenderingContext2D,
  outfit: string,
  padX: number,
  padTop: number,
  w: number,
  h: number,
  anchors: ChefSpriteAnchors
): void {
  const cx = padX + anchors.chest[0] * w;
  const cy = padTop + anchors.chest[1] * h;
  const unit = h / 220;
  const aw = h * 0.2;
  const ah = h * 0.2;

  ctx.save();
  ctx.translate(cx, cy + h * 0.014);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 4.2 * unit;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (outfit === 'apron_rainbow') {
    // Rainbow striped tailored apron with cute smiling cloud pocket
    ctx.save();
    traceTailoredApronPath(ctx, aw, ah);
    ctx.clip();
    const bands = ['#FB7185', '#FB923C', '#FACC15', '#4ADE80', '#38BDF8', '#A78BFA'];
    const totalH = ah * 1.56;
    const bandH = totalH / bands.length;
    for (let i = 0; i < bands.length; i++) {
      ctx.fillStyle = bands[i];
      ctx.fillRect(-aw * 0.85, -ah * 0.75 + i * bandH, aw * 1.7, bandH + 1);
    }
    // White scalloped ruffle hem
    ctx.fillStyle = '#FFFDF7';
    for (let x = -aw * 0.65; x <= aw * 0.68; x += aw * 0.24) {
      ctx.beginPath();
      ctx.arc(x, ah * 0.72, aw * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    traceTailoredApronPath(ctx, aw, ah);
    ctx.stroke();

    // Cute white cloud pocket
    ctx.fillStyle = '#FFFFFF';
    ctx.lineWidth = 3.2 * unit;
    ctx.beginPath();
    ctx.arc(-aw * 0.18, ah * 0.18, aw * 0.2, 0, Math.PI * 2);
    ctx.arc(aw * 0.18, ah * 0.18, aw * 0.2, 0, Math.PI * 2);
    ctx.arc(0, ah * 0.1, aw * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (outfit === 'apron_starry') {
    // Deep twilight starry apron with gold trim & crescent moon (flat 2-tone cel-shaded)
    ctx.save();
    traceTailoredApronPath(ctx, aw, ah);
    ctx.clip();
    ctx.fillStyle = '#1E1B4B';
    ctx.fillRect(-aw * 0.85, -ah * 0.8, aw * 1.7, ah * 1.7);
    ctx.fillStyle = '#312E81';
    ctx.fillRect(-aw * 0.85, -ah * 0.16, aw * 1.7, ah * 0.96);

    // Golden waist ribbon & bottom trim
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(-aw * 0.8, -ah * 0.18, aw * 1.6, 5.5 * unit);
    ctx.fillRect(-aw * 0.8, ah * 0.58, aw * 1.6, 6 * unit);
    ctx.restore();

    traceTailoredApronPath(ctx, aw, ah);
    ctx.stroke();

    // Golden crescent moon & tiny stars on apron pocket
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(-aw * 0.04, ah * 0.2, aw * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#312E81';
    ctx.beginPath();
    ctx.arc(aw * 0.07, ah * 0.14, aw * 0.21, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FDE047';
    drawFourPointStar(ctx, aw * 0.26, ah * 0.02, 5.2 * unit, 1.8 * unit);
    drawFourPointStar(ctx, -aw * 0.3, -ah * 0.42, 4.4 * unit, 1.6 * unit);
    drawFourPointStar(ctx, aw * 0.24, -ah * 0.46, 3.8 * unit, 1.4 * unit);
  } else if (outfit === 'apron_berry') {
    // Sweet strawberry-pink ruffled apron with mint waist sash & strawberry pocket
    ctx.save();
    traceTailoredApronPath(ctx, aw, ah);
    ctx.clip();
    ctx.fillStyle = '#FDA4AF';
    ctx.fillRect(-aw * 0.85, -ah * 0.8, aw * 1.7, ah * 1.7);
    // Soft cream lace ruffle along bottom
    ctx.fillStyle = '#FFF1F2';
    for (let x = -aw * 0.65; x <= aw * 0.68; x += aw * 0.22) {
      ctx.beginPath();
      ctx.arc(x, ah * 0.7, aw * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
    // Mint waist tie ribbon
    ctx.fillStyle = '#34D399';
    ctx.fillRect(-aw * 0.8, -ah * 0.19, aw * 1.6, 6.5 * unit);
    ctx.restore();

    traceTailoredApronPath(ctx, aw, ah);
    ctx.stroke();

    // Adorable strawberry centerpiece pocket
    ctx.fillStyle = '#E11D48';
    ctx.lineWidth = 3 * unit;
    ctx.beginPath();
    ctx.moveTo(0, ah * 0.46);
    ctx.bezierCurveTo(-aw * 0.38, ah * 0.34, -aw * 0.34, -ah * 0.04, 0, -ah * 0.02);
    ctx.bezierCurveTo(aw * 0.34, -ah * 0.04, aw * 0.38, ah * 0.34, 0, ah * 0.46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Strawberry seeds
    ctx.fillStyle = '#FEF08A';
    for (const [sx, sy] of [
      [-0.12, 0.14],
      [0.12, 0.14],
      [0, 0.28],
      [-0.08, 0.3],
      [0.09, 0.29]
    ]) {
      ctx.beginPath();
      ctx.arc(sx * aw, sy * ah, 1.5 * unit, 0, Math.PI * 2);
      ctx.fill();
    }

    // Green berry leaf crown
    ctx.fillStyle = '#22C55E';
    ctx.beginPath();
    ctx.ellipse(-aw * 0.12, -ah * 0.02, aw * 0.14, ah * 0.07, -0.3, 0, Math.PI * 2);
    ctx.ellipse(aw * 0.12, -ah * 0.02, aw * 0.14, ah * 0.07, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (outfit === 'bistro_royal') {
    // Regal ivory-white double-breasted Master Chef coat with navy collar, gold buttons & royal sash!
    ctx.save();
    traceTailoredApronPath(ctx, aw, ah);
    ctx.clip();
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(-aw * 0.85, -ah * 0.8, aw * 1.7, ah * 1.7);
    // Double-breasted cream panel shadow
    ctx.fillStyle = '#F3EAD8';
    ctx.fillRect(-aw * 0.02, -ah * 0.72, aw * 0.85, ah * 1.55);
    // Royal navy collar trim
    ctx.fillStyle = '#1E3A8A';
    ctx.beginPath();
    ctx.moveTo(-aw * 0.45, -ah * 0.74);
    ctx.lineTo(0, -ah * 0.38);
    ctx.lineTo(aw * 0.45, -ah * 0.74);
    ctx.closePath();
    ctx.fill();
    // Royal gold waist sash & gold hem trim
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(-aw * 0.8, -ah * 0.08, aw * 1.6, 8 * unit);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(-aw * 0.8, ah * 0.56, aw * 1.6, 7 * unit);
    ctx.restore();

    traceTailoredApronPath(ctx, aw, ah);
    ctx.stroke();

    // Double-breasted gleaming gold buttons
    ctx.fillStyle = '#FACC15';
    ctx.lineWidth = 2.2 * unit;
    for (const bx of [-aw * 0.22, aw * 0.22]) {
      for (const by of [-ah * 0.42, -ah * 0.22]) {
        ctx.beginPath();
        ctx.arc(bx, by, 3.6 * unit, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Mini golden crown emblem on lower royal apron skirt
    ctx.fillStyle = '#FACC15';
    ctx.lineWidth = 2.4 * unit;
    ctx.beginPath();
    ctx.moveTo(-aw * 0.24, ah * 0.42);
    ctx.lineTo(-aw * 0.28, ah * 0.16);
    ctx.lineTo(-aw * 0.1, ah * 0.28);
    ctx.lineTo(0, ah * 0.1);
    ctx.lineTo(aw * 0.1, ah * 0.28);
    ctx.lineTo(aw * 0.28, ah * 0.16);
    ctx.lineTo(aw * 0.24, ah * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (outfit === 'sushi_neon') {
    // Dark indigo Izakaya apron with neon magenta & cyan trim + wave crest
    ctx.save();
    traceTailoredApronPath(ctx, aw, ah);
    ctx.clip();
    ctx.fillStyle = '#1E1B4B';
    ctx.fillRect(-aw * 0.85, -ah * 0.8, aw * 1.7, ah * 1.7);
    ctx.fillStyle = '#FF2E93';
    ctx.fillRect(-aw * 0.8, -ah * 0.16, aw * 1.6, 8 * unit);
    ctx.fillStyle = '#00F5D4';
    ctx.fillRect(-aw * 0.8, ah * 0.56, aw * 1.6, 6 * unit);
    ctx.restore();

    traceTailoredApronPath(ctx, aw, ah);
    ctx.stroke();

    // Neon cyan fish emblem
    ctx.fillStyle = '#00F5D4';
    ctx.lineWidth = 2.2 * unit;
    ctx.beginPath();
    ctx.ellipse(-aw * 0.04, ah * 0.24, aw * 0.24, ah * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(aw * 0.18, ah * 0.24);
    ctx.lineTo(aw * 0.34, ah * 0.12);
    ctx.lineTo(aw * 0.34, ah * 0.36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (outfit === 'steak_master') {
    // Charcoal-leather pitmaster apron with brass buckles & ember flame
    ctx.save();
    traceTailoredApronPath(ctx, aw, ah);
    ctx.clip();
    ctx.fillStyle = '#442C22';
    ctx.fillRect(-aw * 0.85, -ah * 0.8, aw * 1.7, ah * 1.7);
    ctx.fillStyle = '#291A14';
    ctx.fillRect(-aw * 0.8, -ah * 0.14, aw * 1.6, 7 * unit);
    ctx.restore();

    traceTailoredApronPath(ctx, aw, ah);
    ctx.stroke();

    // Brass rivets
    ctx.fillStyle = '#F59E0B';
    for (const bx of [-aw * 0.36, aw * 0.36]) {
      ctx.beginPath();
      ctx.arc(bx, -ah * 0.55, 3 * unit, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing grill flame emblem
    ctx.fillStyle = '#F97316';
    ctx.lineWidth = 2.2 * unit;
    ctx.beginPath();
    ctx.moveTo(0, ah * 0.45);
    ctx.quadraticCurveTo(-aw * 0.28, ah * 0.24, 0, -ah * 0.02);
    ctx.quadraticCurveTo(aw * 0.28, ah * 0.24, 0, ah * 0.45);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(0, ah * 0.28, aw * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (outfit === 'michelin_gold') {
    // Ivory-gold Michelin haute cuisine double-breasted coat with gold star
    ctx.save();
    traceTailoredApronPath(ctx, aw, ah);
    ctx.clip();
    ctx.fillStyle = '#FFFBEB';
    ctx.fillRect(-aw * 0.85, -ah * 0.8, aw * 1.7, ah * 1.7);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(-aw * 0.06, -ah * 0.72, aw * 0.12, ah * 1.44);
    ctx.fillRect(-aw * 0.8, ah * 0.55, aw * 1.6, 7 * unit);
    ctx.restore();

    traceTailoredApronPath(ctx, aw, ah);
    ctx.stroke();

    ctx.fillStyle = '#FACC15';
    ctx.lineWidth = 2 * unit;
    drawFourPointStar(ctx, 0, ah * 0.2, 8.5 * unit, 3.2 * unit);
    ctx.stroke();
  } else if (outfit === 'cyber_holo') {
    // Futuristic dark-slate cyber suit with glowing cyan & magenta circuit accents (flat 2-tone cel-shaded)
    ctx.save();
    traceTailoredApronPath(ctx, aw, ah);
    ctx.clip();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-aw * 0.85, -ah * 0.8, aw * 1.7, ah * 1.7);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-aw * 0.85, -ah * 0.14, aw * 1.7, ah * 0.92);
    ctx.fillStyle = '#00F5D4';
    ctx.fillRect(-aw * 0.8, -ah * 0.14, aw * 1.6, 5 * unit);
    ctx.fillStyle = '#FF2E93';
    ctx.fillRect(-aw * 0.8, ah * 0.56, aw * 1.6, 5 * unit);
    ctx.restore();

    traceTailoredApronPath(ctx, aw, ah);
    ctx.stroke();

    // Glowing holographic chest core
    ctx.fillStyle = '#00F5D4';
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 2 * unit;
    ctx.beginPath();
    ctx.arc(0, ah * 0.2, aw * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawApronPatternAccent(
  ctx: CanvasRenderingContext2D,
  padX: number,
  padTop: number,
  w: number,
  h: number,
  anchors: ChefSpriteAnchors,
  ap: ChefAppearance,
  subtleOverlay = false
): void {
  // Center strictly over Bia's lower scalloped white apron skirt (BELOW waist, never spilling onto bodice!)
  const cx = padX + (anchors.chest[0] + 0.022) * w;
  const cy = padTop + (anchors.chest[1] + 0.044) * h;
  const aw = h * 0.145;
  const ah = h * 0.115;
  const unit = h / 220;

  ctx.save();
  ctx.translate(cx, cy);

  // Curved apron skirt clip matching Bia's scalloped apron silhouette
  ctx.beginPath();
  ctx.moveTo(-aw * 0.56, -ah * 0.54);
  ctx.lineTo(aw * 0.56, -ah * 0.54);
  ctx.quadraticCurveTo(aw * 0.8, 0, aw * 0.64, ah * 0.56);
  ctx.quadraticCurveTo(0, ah * 0.72, -aw * 0.64, ah * 0.56);
  ctx.quadraticCurveTo(-aw * 0.8, 0, -aw * 0.56, -ah * 0.54);
  ctx.closePath();
  ctx.clip();

  // Seamless warm-cream cover matching Bia's exact apron shade (#FFF0E0) so custom patterns never clash with native heart!
  if (!subtleOverlay && ap.outfit === 'apron' && ap.pattern !== 'solid') {
    ctx.fillStyle = '#FFF1E2';
    ctx.beginPath();
    ctx.ellipse(0, ah * 0.08, aw * 0.42, ah * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (subtleOverlay) {
    ctx.globalAlpha = 0.72;
  }

  if (ap.pattern === 'stripes') {
    ctx.fillStyle = 'rgba(59, 158, 90, 0.32)';
    for (const dx of [-aw * 0.42, -aw * 0.14, aw * 0.14, aw * 0.42]) {
      ctx.fillRect(dx - 2.6 * unit, -ah * 0.65, 5.2 * unit, ah * 1.4);
    }
  } else if (ap.pattern === 'dots') {
    ctx.fillStyle = 'rgba(236, 72, 153, 0.52)';
    for (const [dx, dy] of [
      [-0.32, -0.26],
      [0.32, -0.24],
      [0, 0.04],
      [-0.28, 0.32],
      [0.28, 0.3]
    ]) {
      ctx.beginPath();
      ctx.arc(dx * aw, dy * ah, 3.6 * unit, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (ap.pattern === 'hearts') {
    ctx.fillStyle = '#EC4899';
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2.0 * unit;
    ctx.beginPath();
    ctx.moveTo(0, ah * 0.32);
    ctx.bezierCurveTo(-aw * 0.34, ah * 0.04, -aw * 0.32, -ah * 0.34, 0, -ah * 0.1);
    ctx.bezierCurveTo(aw * 0.32, -ah * 0.34, aw * 0.34, ah * 0.04, 0, ah * 0.32);
    ctx.fill();
    ctx.stroke();
  } else if (ap.pattern === 'stars') {
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 1.6 * unit;
    for (const [dx, dy, sz] of [
      [-0.34, -0.24, 5.4],
      [0.34, -0.22, 4.8],
      [0, 0.06, 6.2],
      [-0.3, 0.34, 4.6],
      [0.3, 0.32, 5.0]
    ]) {
      drawFourPointStar(ctx, dx * aw, dy * ah, sz * unit, sz * 0.36 * unit);
      ctx.stroke();
    }
  } else if (ap.pattern === 'gingham') {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
    for (let x = -aw * 0.7; x < aw * 0.75; x += aw * 0.32) {
      ctx.fillRect(x, -ah * 0.7, aw * 0.15, ah * 1.45);
    }
    for (let y = -ah * 0.65; y < ah * 0.75; y += ah * 0.34) {
      ctx.fillRect(-aw * 0.75, y, aw * 1.5, ah * 0.16);
    }
  } else if (ap.pattern === 'cherries') {
    for (const [cxOff, cyOff, sc] of [
      [-0.24, -0.18, 0.8],
      [0.24, 0.18, 0.88]
    ]) {
      ctx.save();
      ctx.translate(cxOff * aw, cyOff * ah);
      ctx.scale(sc * unit, sc * unit);
      ctx.strokeStyle = '#15803D';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-4, 2);
      ctx.quadraticCurveTo(-2, -7, 1, -10);
      ctx.quadraticCurveTo(4, -6, 5, 3);
      ctx.stroke();
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.ellipse(5, -9, 4.5, 2.2, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E11D48';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(-4.5, 4, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(4.8, 5, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFF1F2';
      ctx.beginPath();
      ctx.arc(-6, 2.5, 1.3, 0, Math.PI * 2);
      ctx.arc(3.3, 3.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else {
    drawExtraApronPattern(ctx, ap.pattern, aw, ah, unit);
  }

  if (!subtleOverlay && ap.outfit === 'cat_apron') {
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2.8 * unit;
    ctx.fillStyle = '#F9A8D4';
    ctx.beginPath();
    ctx.ellipse(0, 2 * unit, aw * 0.44, ah * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * aw * 0.14, -ah * 0.24);
      ctx.lineTo(dir * aw * 0.34, -ah * 0.5);
      ctx.lineTo(dir * aw * 0.4, -ah * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = VISUAL_BIBLE.outline;
    ctx.beginPath();
    ctx.arc(-aw * 0.14, 0, 2.4 * unit, 0, Math.PI * 2);
    ctx.arc(aw * 0.14, 0, 2.4 * unit, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawWardrobeAccessory(
  ctx: CanvasRenderingContext2D,
  accessory: string,
  accCanvas: HTMLCanvasElement,
  padX: number,
  padTop: number,
  w: number,
  h: number,
  anchors: ChefSpriteAnchors
): void {
  drawFittedAccessoryCanvas(ctx, accessory, accCanvas, padX, padTop, w, h, anchors);
}

/**
 * Renders the 4 charming new cel-shaded vector accessories:
 * 'heart_shades', 'bowtie', 'flower_ear', and 'pearls'.
 */
function drawVectorAccessory(
  ctx: CanvasRenderingContext2D,
  accessory: string,
  padX: number,
  padTop: number,
  w: number,
  h: number,
  anchors: ChefSpriteAnchors
): void {
  const unit = h / 220;
  ctx.save();
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (accessory === 'heart_shades') {
    const gx = padX + anchors.eyes.x * w;
    const gy = padTop + anchors.eyes.y * h + h * 0.006;
    const halfSpan = anchors.eyes.span * w * 0.52;
    const r = Math.max(13 * unit, halfSpan * 0.85);

    // Nose bridge
    ctx.lineWidth = 4.2 * unit;
    ctx.beginPath();
    ctx.moveTo(gx - halfSpan * 0.32, gy - 2 * unit);
    ctx.quadraticCurveTo(gx, gy - 6 * unit, gx + halfSpan * 0.32, gy - 2 * unit);
    ctx.stroke();

    // Two glossy heart sunglasses frames
    for (const ex of [gx - halfSpan, gx + halfSpan]) {
      // Crisp cream-pink outer frame
      ctx.fillStyle = '#FFF1F2';
      ctx.lineWidth = 4.4 * unit;
      ctx.beginPath();
      ctx.moveTo(ex, gy + r * 0.85);
      ctx.bezierCurveTo(ex - r * 1.25, gy + r * 0.05, ex - r * 0.9, gy - r * 0.95, ex, gy - r * 0.32);
      ctx.bezierCurveTo(ex + r * 0.9, gy - r * 0.95, ex + r * 1.25, gy + r * 0.05, ex, gy + r * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Tinted translucent rose lens
      const ir = r * 0.74;
      ctx.fillStyle = 'rgba(244, 63, 94, 0.78)';
      ctx.beginPath();
      ctx.moveTo(ex, gy + ir * 0.82);
      ctx.bezierCurveTo(ex - ir * 1.2, gy + ir * 0.04, ex - ir * 0.88, gy - ir * 0.92, ex, gy - ir * 0.3);
      ctx.bezierCurveTo(ex + ir * 0.88, gy - ir * 0.92, ex + ir * 1.2, gy + ir * 0.04, ex, gy + ir * 0.82);
      ctx.closePath();
      ctx.fill();

      // Diagonal white glare streak
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 2.6 * unit;
      ctx.beginPath();
      ctx.moveTo(ex - ir * 0.52, gy - ir * 0.15);
      ctx.lineTo(ex - ir * 0.15, gy - ir * 0.45);
      ctx.stroke();
      ctx.strokeStyle = VISUAL_BIBLE.outline;
    }
  } else if (accessory === 'bowtie') {
    const bx = padX + anchors.chest[0] * w;
    const by = padTop + (anchors.neckY + 0.022) * h;
    ctx.translate(bx, by);
    ctx.scale(unit, unit);
    ctx.lineWidth = 4.2;

    // Left & right ribbon wings
    ctx.fillStyle = '#E63946';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(dir * 18, -10);
      ctx.quadraticCurveTo(dir * 21, 0, dir * 18, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Subtle highlight fold
      ctx.fillStyle = '#FCA5A5';
      ctx.beginPath();
      ctx.ellipse(dir * 11, -3.5, 4.5, 2, dir * -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E63946';
    }
    // Center knot
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.roundRect(-5.5, -5.5, 11, 11, 4);
    ctx.fill();
    ctx.stroke();
  } else if (accessory === 'flower_ear') {
    // Vibrant tropical hibiscus tucked neatly by her ear/temple
    const fx = padX + (anchors.head[0] - (anchors.hasRays ? 0.17 : 0.21)) * w;
    const fy = padTop + (anchors.head[1] + 0.015) * h;
    ctx.translate(fx, fy);
    ctx.scale(unit, unit);
    ctx.lineWidth = 3.8;

    // Peeking tropical green leaves
    ctx.fillStyle = '#22C55E';
    for (const [ang, lx, ly] of [
      [-0.6, -12, -10],
      [0.7, -11, 11]
    ]) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 5 lush coral-pink hibiscus petals
    ctx.fillStyle = '#FB7185';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - 0.3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 9, Math.sin(a) * 9, 7.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Soft rose core & golden pollen center
    ctx.fillStyle = '#E11D48';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (accessory === 'pearls') {
    // Graceful curved U-drape necklace of 7 dainty lustrous ivory pearls hugging neckY
    const nx = padX + anchors.chest[0] * w;
    const ny = padTop + (anchors.neckY + 0.006) * h;
    ctx.translate(nx, ny);
    ctx.scale(unit, unit);
    ctx.lineWidth = 2.6;

    for (let i = -3; i <= 3; i++) {
      const px = i * 4.5;
      const py = 10.5 - i * i * 1.05;
      const pr = i === 0 ? 3.8 : 3.2;
      ctx.fillStyle = '#FFFDF9';
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(px - 1.1, py - 1.1, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (accessory === 'neon_pin') {
    const px = padX + anchors.chest[0] * w + h * 0.036;
    const py = padTop + anchors.neckY * h + h * 0.052;
    ctx.translate(px, py);
    ctx.scale(unit, unit);
    ctx.fillStyle = '#FF2E93';
    ctx.lineWidth = 2.8;
    drawFourPointStar(ctx, 0, 0, 8.5, 3.4);
    ctx.stroke();
    ctx.fillStyle = '#00F5D4';
    ctx.beginPath();
    ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (accessory === 'gold_medal') {
    const mx = padX + anchors.chest[0] * w;
    const my = padTop + (anchors.neckY + 0.015) * h;
    ctx.translate(mx, my);
    ctx.scale(unit, unit);
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-9, -4);
    ctx.lineTo(0, 10);
    ctx.lineTo(9, -4);
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 13, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FEF9C3';
    drawFourPointStar(ctx, 0, 13, 4.6, 1.8);
  } else if (accessory === 'holo_wings') {
    const wx = padX + anchors.chest[0] * w - h * 0.045;
    const wy = padTop + (anchors.neckY + 0.035) * h;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    ctx.translate(wx, wy);
    ctx.scale(unit, unit);
    for (const dir of [-1, 1]) {
      ctx.fillStyle = 'rgba(0, 245, 212, 0.78)';
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(dir * 16, -2);
      ctx.quadraticCurveTo(dir * 72, -38, dir * 82, -6);
      ctx.quadraticCurveTo(dir * 66, 18, dir * 20, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 46, 147, 0.55)';
      ctx.beginPath();
      ctx.moveTo(dir * 18, 8);
      ctx.quadraticCurveTo(dir * 54, 18, dir * 48, 36);
      ctx.quadraticCurveTo(dir * 30, 32, dir * 16, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawCustomHatOverlay(
  ctx: CanvasRenderingContext2D,
  hat: string,
  padX: number,
  padTop: number,
  w: number,
  h: number,
  anchors: ChefSpriteAnchors
): void {
  const hx = padX + anchors.hat[0] * w;
  const hy = padTop + anchors.hat[1] * h;

  // Use real extracted/cleaned wardrobe PNGs via unified precision fit table!
  const spriteKey = HAT_OVERLAY_KEYS[hat];
  if (spriteKey) {
    const hatCanvas = getCleanedWardrobeSprite(spriteKey);
    if (hatCanvas) {
      drawFittedHatCanvas(ctx, hat, hatCanvas, padX, padTop, w, h, anchors);
      return;
    }
  }

  const genHatKey = getGeneratedHatSprite(hat);
  if (genHatKey && drawGeneratedHat(ctx, hat, genHatKey, padX, padTop, w, h, anchors)) {
    return;
  }

  // Crisp studio-illustrated vector fallback if a hat PNG hasn't finished loading yet
  const unit = h / 220;
  ctx.save();
  ctx.translate(hx, hy + h * 0.02);
  ctx.scale(unit, unit);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 5.5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (hat) {
    case 'pastry_bow': {
      ctx.rotate(-0.16);
      // Lilac puff toque matching chef_skins/pastry
      ctx.fillStyle = '#F3D5FF';
      ctx.beginPath();
      ctx.arc(-22, -16, 22, 0, Math.PI * 2);
      ctx.arc(0, -24, 25, 0, Math.PI * 2);
      ctx.arc(22, -16, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // White specular cloud shine
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-6, -30, 14, 7, -0.15, 0, Math.PI * 2);
      ctx.fill();
      // Headband
      ctx.fillStyle = '#E9D5FF';
      ctx.beginPath();
      ctx.roundRect(-34, -6, 68, 17, 7);
      ctx.fill();
      ctx.stroke();
      // Purple ribbon bow
      ctx.fillStyle = '#A855F7';
      ctx.beginPath();
      ctx.ellipse(-18, -1, 13, 9, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(2, -5, 13, 9, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#9333EA';
      ctx.beginPath();
      ctx.arc(-8, -3, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'sailor_bandana': {
      ctx.rotate(-0.1);
      // Fluttering left knot tails
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.moveTo(-40, 12);
      ctx.quadraticCurveTo(-64, -2, -62, 16);
      ctx.quadraticCurveTo(-50, 22, -38, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-38, 18);
      ctx.quadraticCurveTo(-60, 28, -50, 42);
      ctx.quadraticCurveTo(-36, 36, -32, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Royal-blue bandana dome
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.ellipse(0, 10, 44, 28, 0, Math.PI, Math.PI * 2);
      ctx.quadraticCurveTo(0, 2, -44, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // White anchor emblem
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(4, -12);
      ctx.lineTo(4, 2);
      ctx.moveTo(-3, -7);
      ctx.lineTo(11, -7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(4, -2, 8, 0.25, Math.PI - 0.25);
      ctx.stroke();
      break;
    }
    case 'cat_ears': {
      // Adorable cel-shaded pastel cat ears headband
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 20, 40, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      for (const dir of [-1, 1]) {
        ctx.fillStyle = '#FFF5F7';
        ctx.beginPath();
        ctx.moveTo(dir * 12, -14);
        ctx.lineTo(dir * 32, -42);
        ctx.lineTo(dir * 38, -2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Pink inner ear
        ctx.fillStyle = '#F9A8D4';
        ctx.beginPath();
        ctx.moveTo(dir * 17, -13);
        ctx.lineTo(dir * 29, -31);
        ctx.lineTo(dir * 32, -7);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'crown_gold': {
      // Regal golden chef crown with burgundy velvet puff & colorful jewels
      ctx.rotate(-0.08);
      // Velvet burgundy puff peeking inside crown
      ctx.fillStyle = '#991B1B';
      ctx.beginPath();
      ctx.ellipse(0, -14, 26, 16, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 5-pointed gleaming golden crown body
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-30, 8);
      ctx.lineTo(-34, -24);
      ctx.lineTo(-16, -9);
      ctx.lineTo(0, -34);
      ctx.lineTo(16, -9);
      ctx.lineTo(34, -24);
      ctx.lineTo(30, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Warm shaded base band
      ctx.fillStyle = '#EAB308';
      ctx.beginPath();
      ctx.roundRect(-31, -2, 62, 12, 5);
      ctx.fill();
      ctx.stroke();
      // Golden pearls topping crown tips
      ctx.fillStyle = '#FEF08A';
      ctx.lineWidth = 4;
      for (const [px, py] of [
        [-34, -26],
        [0, -37],
        [34, -26]
      ]) {
        ctx.beginPath();
        ctx.arc(px, py, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Faceted jewels along crown band (ruby center, sapphire & emerald sides)
      const jewels: readonly [number, string][] = [
        [-17, '#38BDF8'],
        [0, '#EF4444'],
        [17, '#22C55E']
      ];
      for (const [jx, col] of jewels) {
        ctx.fillStyle = col;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(jx, 4, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(jx - 1.5, 2.5, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'strawberry_bow': {
      // Cozy red-berry headband + big satin bow + strawberry centerpiece
      ctx.rotate(-0.1);
      ctx.strokeStyle = '#E11D48';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(0, 22, 40, Math.PI * 1.14, Math.PI * 1.86);
      ctx.stroke();
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 22, 43, Math.PI * 1.14, Math.PI * 1.86);
      ctx.stroke();

      // Big twin strawberry-pink ribbon bow loops
      ctx.fillStyle = '#F43F5E';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(-24, -18, 22, 14, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(24, -18, 22, 14, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Soft cream polka dots on bow loops
      ctx.fillStyle = '#FFF1F2';
      for (const [dx, dy] of [
        [-30, -20],
        [-19, -14],
        [30, -20],
        [19, -14]
      ]) {
        ctx.beginPath();
        ctx.arc(dx, dy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Adorable strawberry charm in center knot
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.bezierCurveTo(-15, -7, -14, -27, 0, -25);
      ctx.bezierCurveTo(14, -27, 15, -7, 0, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Tiny golden seeds
      ctx.fillStyle = '#FEF08A';
      for (const [sx, sy] of [
        [-4, -16],
        [4, -16],
        [0, -10]
      ]) {
        ctx.beginPath();
        ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Bright green strawberry leaf calyx
      ctx.fillStyle = '#22C55E';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(-6, -26, 7.5, 3.5, -0.35, 0, Math.PI * 2);
      ctx.ellipse(6, -26, 7.5, 3.5, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'bear_ears': {
      // Warm teddy-bear ears headband with tiny honey ribbon
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.arc(0, 22, 41, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();

      for (const dir of [-1, 1]) {
        // Plump round bear ear
        ctx.fillStyle = '#A96A3A';
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.arc(dir * 27, -20, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Warm highlight crescent
        ctx.fillStyle = '#C98A54';
        ctx.beginPath();
        ctx.ellipse(dir * 25, -28, 9, 4.5, dir * 0.25, 0, Math.PI * 2);
        ctx.fill();
        // Cozy cream inner ear
        ctx.fillStyle = '#F6D2AE';
        ctx.beginPath();
        ctx.arc(dir * 27, -18, 9.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cute honey-gold bow tucked beside right ear
      ctx.fillStyle = '#F59E0B';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.ellipse(10, -16, 8.5, 5.5, -0.25, 0, Math.PI * 2);
      ctx.ellipse(22, -12, 8.5, 5.5, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(16, -14, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'bunny_ears': {
      // Fluffy white/pink bunny ears headband — one upright, one playfully flopped!
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 22, 40, Math.PI * 1.14, Math.PI * 1.86);
      ctx.stroke();

      // Left tall upright ear
      ctx.save();
      ctx.translate(-17, -14);
      ctx.rotate(-0.18);
      ctx.fillStyle = '#FFFDF7';
      ctx.lineWidth = 5.2;
      ctx.beginPath();
      ctx.ellipse(0, -24, 12.5, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FBCFE8';
      ctx.beginPath();
      ctx.ellipse(0, -23, 6.2, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Right playfully bent/flopped ear
      ctx.save();
      ctx.translate(17, -14);
      ctx.rotate(0.24);
      ctx.fillStyle = '#FFFDF7';
      ctx.lineWidth = 5.2;
      ctx.beginPath();
      ctx.ellipse(0, -18, 12.5, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FBCFE8';
      ctx.beginPath();
      ctx.ellipse(0, -17, 6, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      // Flopped bunny ear tip
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.ellipse(14, -27, 13, 8.5, 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Cute pastel pink ribbon bow at headband center
      ctx.fillStyle = '#F472B6';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.ellipse(-9, -14, 9, 5.5, -0.2, 0, Math.PI * 2);
      ctx.ellipse(9, -14, 9, 5.5, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EC4899';
      ctx.beginPath();
      ctx.arc(0, -14, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'sun_hat': {
      // Breezy floral sun hat with sky-blue sash & cluster of spring blossoms!
      ctx.rotate(-0.07);
      // Warm shaded brim underside
      ctx.fillStyle = '#EAB308';
      ctx.beginPath();
      ctx.ellipse(0, 12, 62, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Soft cream-straw wide sun brim
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.ellipse(0, 7, 64, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Sky-blue ribbon sash
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.roundRect(-31, -9, 62, 15, 6);
      ctx.fill();
      ctx.stroke();
      // Woven crown dome
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.ellipse(0, -9, 31, 20, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Spring flower cluster pinned to right side of ribbon
      ctx.fillStyle = '#22C55E';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(26, -6, 9, 4.5, -0.35, 0, Math.PI * 2);
      ctx.ellipse(14, 2, 8, 4, 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pink flower
      ctx.fillStyle = '#F472B6';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(21 + Math.cos(a) * 6.5, -3 + Math.sin(a) * 6.5, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(21, -3, 4.2, 0, Math.PI * 2);
      ctx.fill();

      // White daisy beside it
      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        ctx.beginPath();
        ctx.arc(6 + Math.cos(a) * 5.2, -1 + Math.sin(a) * 5.2, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(6, -1, 3.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'straw': {
      ctx.rotate(-0.08);
      // Blue underside
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.ellipse(0, 14, 52, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Golden straw brim
      ctx.fillStyle = '#F8C55B';
      ctx.beginPath();
      ctx.ellipse(0, 9, 58, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Red ribbon band
      ctx.fillStyle = '#E63946';
      ctx.beginPath();
      ctx.roundRect(-30, -8, 60, 15, 6);
      ctx.fill();
      ctx.stroke();
      // Straw dome crown
      ctx.fillStyle = '#FCD36A';
      ctx.beginPath();
      ctx.ellipse(0, -8, 30, 21, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'sushi_headband': {
      // Hachimaki headband with stylized rising-sun emblem & fluttering knot tails
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.roundRect(-42, -4, 84, 17, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FF2E93';
      ctx.beginPath();
      ctx.arc(0, 4.5, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#00F5D4';
      ctx.beginPath();
      ctx.moveTo(-40, 2);
      ctx.quadraticCurveTo(-60, -8, -56, 8);
      ctx.quadraticCurveTo(-48, 12, -38, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'grill_bandana': {
      // Pitmaster ember-red bandana with flame crest
      ctx.rotate(-0.08);
      ctx.fillStyle = '#991B1B';
      ctx.beginPath();
      ctx.ellipse(0, 8, 43, 27, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.quadraticCurveTo(-10, -2, 0, 5);
      ctx.quadraticCurveTo(10, -2, 0, -14);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'michelin_toque': {
      // Tall pleated haute-cuisine toque with golden sash
      ctx.rotate(-0.06);
      ctx.fillStyle = '#FFFDF9';
      ctx.beginPath();
      ctx.arc(-18, -28, 19, 0, Math.PI * 2);
      ctx.arc(0, -34, 22, 0, Math.PI * 2);
      ctx.arc(18, -28, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF9';
      ctx.beginPath();
      ctx.roundRect(-30, -24, 60, 32, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.roundRect(-30, -2, 60, 10, 4);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'cyber_visor': {
      // Sleek glowing cyan holographic visor & headset
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(-42, 4, 84, 18, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#00F5D4';
      ctx.beginPath();
      ctx.roundRect(-34, 8, 68, 10, 5);
      ctx.fill();
      // Glowing antenna
      ctx.strokeStyle = '#FF2E93';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(36, 4);
      ctx.lineTo(44, -20);
      ctx.stroke();
      ctx.fillStyle = '#00F5D4';
      ctx.beginPath();
      ctx.arc(44, -22, 5.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

/**
 * Draws the official illustrated Chef character across every screen
 * (Title Screen, Vestiário, live Gameplay, and Fim do Expediente)
 * using the real official extracted sprites, pixel-accurate skin/hair/shirt customization,
 * real wardrobe overlays, custom hair/eye/hat/outfit/accessory art, lively pose animations,
 * and studio porcelain plates.
 */
export function drawChef(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  opts: ChefRenderOptions
): void {
  const {
    appearance: ap,
    pose,
    time,
    facing = 1,
    holding = [],
    scale = 1,
    expression = 'neutral',
    hasEmissiveGlow = isEmissiveChefAppearance(ap)
  } = opts;
  const isHolding = holding.length > 0;
  const effectivePose: ChefPose =
    isHolding && (pose === 'idle' || pose === 'walking') ? 'carrying' : pose;

  const spriteKey = selectChefSpriteKey(ap.outfit, pose, effectivePose, isHolding, time);
  const img = sprites.get(spriteKey);

  // Clean fallback if sprites are still preloading on initial frame
  if (!img) {
    drawFallbackChef(ctx, x, y, ap, effectivePose, time, facing, holding, scale);
    return;
  }

  const extraOverride = EXTRA_POSE_OVERRIDES[spriteKey];
  const baseKey: CanonicalChefSpriteKey = extraOverride
    ? extraOverride.base
    : (spriteKey as CanonicalChefSpriteKey);
  const baseAnchors = SPRITE_ANCHORS[baseKey];
  const anchors: ChefSpriteAnchors = extraOverride
    ? {
        ...baseAnchors,
        head: extraOverride.head ?? baseAnchors.head,
        hat: extraOverride.hat ?? baseAnchors.hat,
        eyes: extraOverride.eyes ?? baseAnchors.eyes,
        chest: extraOverride.chest ?? baseAnchors.chest,
        neckY: extraOverride.neckY ?? baseAnchors.neckY
      }
    : baseAnchors;
  const feetX = extraOverride?.feetX ?? anchors.feet[0];
  const feetY = anchors.feet[1];
  const handAnchor = extraOverride?.hand ?? anchors.hand;
  const patchedImg = getHolePatchedBaseSprite(spriteKey, img);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Optional additive emissive aura for cyber/neon skins (cached stamp, 0 gradients/frame)
  if (hasEmissiveGlow) {
    const auraColor = ap.outfit === 'sushi_neon' ? '#FF2E93' : '#00F5D4';
    const auraStamp = getChefEmissiveAuraStamp(auraColor);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.38 + Math.sin(time * 5) * 0.12;
    if (auraStamp) {
      ctx.drawImage(auraStamp, -34, -74, 68, 82);
    } else {
      ctx.fillStyle = auraColor;
      ctx.beginPath();
      ctx.ellipse(0, -34, 28, 36, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // === 1. Two-tier soft radial grounded contact shadow + subtle warm ground bounce ===
  const strideLift = Math.abs(Math.sin(time * 10.5));
  const celebJump = Math.pow(Math.abs(Math.sin(time * 6.2)), 0.72);
  const shadowPulse =
    effectivePose === 'celebrating'
      ? 1 - celebJump * 0.24
      : pose === 'walking'
        ? 1 - strideLift * (isHolding ? 0.07 : 0.1)
        : 1;
  drawChefContactShadow(ctx, 0, 2.5, 27 * shadowPulse, 10 * shadowPulse);

  const warmRimStamp = getChefWarmRimStamp();
  if (warmRimStamp) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.26;
    ctx.drawImage(warmRimStamp, -30, -68, 60, 70);
    ctx.restore();
  }

  // === 2. Lively grounded pose motion curves (feet never sink below ground y=0) ===
  let bounceY = 0;
  let offsetX = 0;
  let tilt = 0;
  let sx = 1;
  let sy = 1;

  if (effectivePose === 'celebrating') {
    bounceY = -celebJump * 7.2;
    tilt = Math.sin(time * 6.2) * 0.042;
    sy = 1 + (celebJump - 0.25) * 0.05;
    sx = 1 - (celebJump - 0.25) * 0.035;
  } else if (pose === 'walking') {
    const stride = Math.sin(time * 10.5);
    if (isHolding) {
      // Controlled waitress stride so held plate stays balanced
      bounceY = -strideLift * 2.1;
      tilt = facing * 0.022 + stride * 0.018;
      sy = 1 + (strideLift - 0.35) * 0.026;
      sx = 1 - (strideLift - 0.35) * 0.02;
    } else {
      bounceY = -strideLift * 2.8;
      tilt = facing * 0.028 + stride * 0.026;
      sy = 1 + (strideLift - 0.35) * 0.036;
      sx = 1 - (strideLift - 0.35) * 0.028;
    }
  } else if (effectivePose === 'chopping') {
    const chop = Math.abs(Math.sin(time * 18));
    bounceY = -chop * 1.8;
    tilt = (0.055 + Math.sin(time * 18) * 0.045) * facing;
    sy = 1 - (1 - chop) * 0.032;
    sx = 1 + (1 - chop) * 0.024;
  } else if (effectivePose === 'stirring') {
    bounceY = -(0.5 - 0.5 * Math.cos(time * 8.5)) * 1.4;
    tilt = Math.sin(time * 8.5) * 0.048;
    offsetX = Math.cos(time * 8.5) * 0.8;
  } else if (effectivePose === 'washing') {
    const scrub = Math.sin(time * 15);
    bounceY = -Math.abs(scrub) * 1.5;
    tilt = scrub * 0.05;
    sx = 1 + Math.abs(scrub) * 0.022;
    sy = 1 - Math.abs(scrub) * 0.022;
  } else if (effectivePose === 'serving') {
    const bow = Math.abs(Math.sin(time * 9));
    bounceY = -bow * 2.0;
    tilt = (0.065 + bow * 0.025) * facing;
  } else if (effectivePose === 'worried') {
    offsetX = Math.sin(time * 32) * 0.9;
    bounceY = -Math.abs(Math.sin(time * 12)) * 1.1;
  } else {
    // Grounded breathing while standing idle or serving in place
    const breath = 0.5 - 0.5 * Math.cos(time * 3.0);
    bounceY = 0;
    sy = 1 + breath * (isHolding ? 0.016 : 0.022);
    sx = 1 - breath * (isHolding ? 0.008 : 0.012);
    tilt = Math.sin(time * 1.6) * (isHolding ? 0.007 : 0.012);
  }

  // Dimensions in local world px (feet anchored at (0, 0))
  const dh = anchors.baseHeight;
  const dw = dh * (img.width / img.height);
  const spriteLeft = -feetX * dw;
  const spriteTop = -feetY * dh;

  // === 3. Draw official illustrated Chef sprite (with squash & tilt isolated from held tray) ===
  ctx.save();
  ctx.translate(offsetX, bounceY);
  ctx.rotate(tilt);
  ctx.scale(facing * sx, sy);

  if (isLosslessDefault(ap, anchors)) {
    ctx.drawImage(patchedImg, spriteLeft, spriteTop, dw, dh);
  } else {
    const custom = getCustomizedChefSprite(spriteKey, patchedImg, ap, anchors);
    const pxToWorld = dh / custom.origH;
    ctx.drawImage(
      custom.canvas,
      spriteLeft - custom.padX * pxToWorld,
      spriteTop - custom.padTop * pxToWorld,
      custom.canvas.width * pxToWorld,
      custom.canvas.height * pxToWorld
    );
  }

  // Reactive facial expression overlays
  if (expression !== 'neutral' && effectivePose !== 'celebrating' && spriteKey !== 'chef_poses/worried') {
    const eyeY = spriteTop + anchors.eyes.y * dh;
    const eyeCX = spriteLeft + anchors.eyes.x * dw;
    const halfSpan = anchors.eyes.span * dw * 0.5;
    ctx.save();
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineCap = 'round';
    if (expression === 'focused') {
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(eyeCX - halfSpan - 3, eyeY - 6);
      ctx.lineTo(eyeCX - halfSpan + 3, eyeY - 4);
      ctx.moveTo(eyeCX + halfSpan + 3, eyeY - 6);
      ctx.lineTo(eyeCX + halfSpan - 3, eyeY - 4);
      ctx.stroke();
    } else if (expression === 'happy') {
      ctx.fillStyle = 'rgba(251, 113, 133, 0.45)';
      ctx.beginPath();
      ctx.ellipse(eyeCX - halfSpan - 2, eyeY + 5, 3, 1.8, 0, 0, Math.PI * 2);
      ctx.ellipse(eyeCX + halfSpan + 2, eyeY + 5, 3, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (expression === 'scared') {
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(eyeCX - halfSpan - 3, eyeY - 5);
      ctx.lineTo(eyeCX - halfSpan + 3, eyeY - 7);
      ctx.moveTo(eyeCX + halfSpan + 3, eyeY - 5);
      ctx.lineTo(eyeCX + halfSpan - 3, eyeY - 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Subtle live animated shimmer pulse for starry / heart eyes
  if ((ap.eyeStyle === 'starry' || ap.eyeStyle === 'heart') && effectivePose !== 'celebrating') {
    const eyeY = spriteTop + anchors.eyes.y * dh;
    const eyeCX = spriteLeft + anchors.eyes.x * dw;
    const halfSpan = anchors.eyes.span * dw * 0.5;
    const twinkle = 0.55 + 0.45 * Math.sin(time * 6.5);
    ctx.save();
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = ap.eyeStyle === 'heart' ? '#FFF1F2' : '#FEF08A';
    for (const ex of [eyeCX - halfSpan, eyeCX + halfSpan]) {
      ctx.beginPath();
      ctx.arc(ex + 0.8, eyeY - 0.8, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore(); // end body transform (unrotated world coords anchored at feet)

  // === 4. Held Porcelain Plate & Dish(es) — balanced level on outstretched palm without rubber squash ===
  if (isHolding) {
    const rawHandX = facing * sx * (spriteLeft + handAnchor[0] * dw);
    const rawHandY = sy * (spriteTop + handAnchor[1] * dh);
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    const palmX = offsetX * 0.85 + (rawHandX * cosT - rawHandY * sinT);
    const palmY = bounceY * 0.62 + (rawHandX * sinT + rawHandY * cosT);

    ctx.save();
    ctx.translate(palmX, palmY);
    ctx.rotate(tilt * 0.14);

    const allDirty = holding.every((id) => id === 'dirty_plate');
    let steamX = facing * 3.5;
    let steamY = -22;

    if (allDirty) {
      const px = facing * 3.5;
      const py = -7.2;
      for (let i = 0; i < Math.min(3, holding.length); i++) {
        drawPorcelainPlate(ctx, px, py - i * 4.2, 14.5, 7.4, { dirty: true });
      }
      steamX = px;
      steamY = py - 14;
    } else if (holding.length === 1) {
      const px = facing * 3.5;
      const py = -7.5;
      drawPorcelainPlate(ctx, px, py, 15, 7.6);
      drawItemIcon(ctx, holding[0], px, py - 5.5, 23);
      steamX = px;
      steamY = py - 17;
    } else if (holding.length === 2) {
      const px = facing * 5.2;
      const py = -8.2;
      drawPorcelainPlate(ctx, px, py, 19, 8.8);
      drawItemIcon(ctx, holding[0], px - facing * 5.2, py - 4.5, 19.5);
      drawItemIcon(ctx, holding[1], px + facing * 6.4, py - 6.5, 19.5);
      steamX = px;
      steamY = py - 18;
    } else {
      // 3-item Magnetic Tray platter
      const px = facing * 6.5;
      const py = -9.0;
      drawPorcelainPlate(ctx, px, py, 22.5, 10.2);
      const offsets: readonly [number, number][] = [
        [-8 * facing, -4],
        [2 * facing, -7.8],
        [10.5 * facing, -4.5]
      ];
      for (let i = 0; i < Math.min(3, holding.length); i++) {
        drawItemIcon(ctx, holding[i], px + offsets[i][0], py + offsets[i][1], 17.5);
      }
      steamX = px;
      steamY = py - 19;
    }

    // Subtle rising warm steam curl when carrying hot cooked food / finished dishes
    const hasHotDish = holding.some(
      (id) => INGREDIENTS[id]?.isDish || id.startsWith('cooked_')
    );
    if (hasHotDish) {
      drawSteamWisps(ctx, steamX, steamY, time, 1);
    }

    ctx.restore();
  }

  // === 5. Lively Pose Effects (unflipped world coords) ===
  if (effectivePose === 'chopping') {
    drawChoppingSparkles(ctx, facing, time);
  } else if (effectivePose === 'stirring') {
    drawSteamWisps(ctx, facing * 22, -44, time, 2);
  } else if (effectivePose === 'washing') {
    drawWashingBubbles(ctx, facing, time);
  } else if (effectivePose === 'celebrating') {
    if (!anchors.hasRays) {
      drawCelebrationRays(ctx, time);
    }
    drawCelebrationAccents(ctx, ap.celebration, time);
  } else if (effectivePose === 'worried' && spriteKey !== 'chef_poses/worried') {
    drawWorriedEffects(ctx, facing, time, dh);
  }

  ctx.restore();
}

/**
 * Bouncing golden knife-chop sparkle lines matching the official Chopping pose.
 */
function drawChoppingSparkles(
  ctx: CanvasRenderingContext2D,
  facing: number,
  time: number
): void {
  const pulse = 0.75 + Math.abs(Math.sin(time * 20)) * 0.45;
  ctx.save();
  ctx.translate(facing * 26, -38 - Math.abs(Math.sin(time * 20)) * 3);
  ctx.scale(facing * pulse, pulse);
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(6, -15);
  ctx.moveTo(5, -2);
  ctx.lineTo(13, -6);
  ctx.stroke();

  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(1, -9);
  ctx.lineTo(5, -14);
  ctx.stroke();
  ctx.restore();
}

/**
 * Warm translucent rising steam wisps for Stirring & hot carried dishes.
 */
function drawSteamWisps(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  count: number
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 248, 236, 0.78)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const phase = (time * 1.6 + i * 0.52) % 1;
    const wy = y - phase * 18;
    const wx = x + (i - (count - 1) / 2) * 8 + Math.sin(time * 5 + i * 2) * 2.5;
    ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.8;
    ctx.beginPath();
    ctx.moveTo(wx, wy + 7);
    ctx.quadraticCurveTo(wx - 3.5, wy + 3, wx, wy);
    ctx.quadraticCurveTo(wx + 3.5, wy - 3, wx - 1, wy - 7);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Official golden starburst rays for celebrating themed outfits (chef_skins/*).
 */
function drawCelebrationRays(ctx: CanvasRenderingContext2D, time: number): void {
  const pulse = 0.92 + Math.sin(time * 12) * 0.1;
  ctx.save();
  ctx.fillStyle = '#FACC15';
  ctx.strokeStyle = '#EAB308';
  ctx.lineWidth = 1.2;

  const rays: [number, number, number][] = [
    [-31, -55, -2.55],
    [-35, -45, -2.95],
    [-32, -35, 2.85],
    [31, -55, -0.59],
    [35, -45, -0.19],
    [32, -35, 0.29]
  ];

  for (const [rx, ry, ang] of rays) {
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(ang);
    ctx.scale(pulse, pulse);
    ctx.beginPath();
    ctx.roundRect(0, -2.4, 9.5, 4.8, 2.4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Subtle animated celebration theme accents (hearts / sparkles / confetti / rainbow).
 */
function drawCelebrationAccents(
  ctx: CanvasRenderingContext2D,
  celebration: string,
  time: number
): void {
  ctx.save();
  const phase = (time * 1.4) % 1;
  const alpha = Math.sin(phase * Math.PI) * 0.92;

  if (celebration === 'hearts') {
    ctx.globalAlpha = alpha;
    const hy = -60 - phase * 7;
    for (const [hx, s] of [
      [-26, 0.85],
      [26, 0.72]
    ]) {
      ctx.save();
      ctx.translate(hx, hy + (hx > 0 ? 4 : 0));
      ctx.scale(s, s);
      ctx.fillStyle = '#FB7185';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.bezierCurveTo(-6, -1, -5, -7, 0, -3);
      ctx.bezierCurveTo(5, -7, 6, -1, 0, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else if (celebration === 'sparkles') {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 1.2;
    for (const [sx, sy, r] of [
      [-28, -62 - phase * 6, 5.2],
      [27, -58 - phase * 8, 4.5],
      [0, -76 - phase * 5, 4.8]
    ]) {
      drawFourPointStar(ctx, sx, sy, r, r * 0.36);
      ctx.stroke();
    }
  } else if (celebration === 'confetti') {
    ctx.globalAlpha = alpha;
    const colors = ['#F43F5E', '#38BDF8', '#FACC15', '#4ADE80'];
    for (let i = 0; i < 4; i++) {
      const cx = -24 + i * 16 + Math.sin(time * 6 + i) * 3;
      const cy = -60 - ((phase + i * 0.25) % 1) * 7;
      ctx.fillStyle = colors[i];
      ctx.fillRect(cx, cy, 4, 4);
    }
  } else if (celebration === 'rainbow') {
    // Festive pastel rainbow arc halo + colorful rising twinkling sparkles!
    const bands = ['#FB7185', '#F97316', '#FACC15', '#4ADE80', '#38BDF8', '#A855F7'];
    ctx.globalAlpha = 0.72 + Math.sin(time * 5) * 0.14;
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < bands.length; i++) {
      ctx.strokeStyle = bands[i];
      ctx.beginPath();
      ctx.arc(0, -48, 36 - i * 2.1, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.globalAlpha = alpha;
    for (let i = 0; i < 4; i++) {
      const sx = -26 + i * 17 + Math.sin(time * 5 + i * 1.5) * 2.5;
      const sy = -68 - ((phase + i * 0.22) % 1) * 9;
      ctx.fillStyle = bands[(i * 2) % bands.length];
      drawFourPointStar(ctx, sx, sy, 3.8, 1.4);
    }
  } else if (celebration === 'neon_sparks') {
    ctx.globalAlpha = alpha;
    for (let i = 0; i < 4; i++) {
      const sx = -28 + i * 18 + Math.sin(time * 7 + i) * 3;
      const sy = -62 - ((phase + i * 0.24) % 1) * 10;
      ctx.fillStyle = i % 2 === 0 ? '#00F5D4' : '#FF2E93';
      drawFourPointStar(ctx, sx, sy, 4.6, 1.7);
    }
  } else if (celebration === 'gold_flambe') {
    ctx.globalAlpha = alpha;
    for (let i = 0; i < 3; i++) {
      const fx = -20 + i * 20;
      const fy = -60 - ((phase + i * 0.3) % 1) * 10;
      ctx.fillStyle = i === 1 ? '#FEF08A' : '#F97316';
      ctx.beginPath();
      ctx.arc(fx, fy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    drawExtraCelebrationAccent(ctx, celebration, time, phase, alpha);
  }
  ctx.restore();
}

function drawWashingBubbles(ctx: CanvasRenderingContext2D, facing: number, time: number): void {
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const phase = (time * 1.8 + i * 0.33) % 1;
    const bx = facing * (18 + i * 4) + Math.sin(time * 7 + i * 2) * 3;
    const by = -28 - phase * 18;
    ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.85;
    ctx.fillStyle = '#E0F2FE';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(bx, by, 3.2 - phase * 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Alert sweat drop & pulsing exclamation badge for 'worried' pose.
 */
function drawWorriedEffects(
  ctx: CanvasRenderingContext2D,
  facing: number,
  time: number,
  dh: number
): void {
  // Cel-shaded sweat drop near temple
  const dropY = -dh * 0.66 + ((time * 22) % 6);
  const dropX = -facing * 18;
  ctx.save();
  ctx.fillStyle = '#38BDF8';
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(dropX, dropY - 6);
  ctx.quadraticCurveTo(dropX + 4.5, dropY + 1, dropX, dropY + 5);
  ctx.quadraticCurveTo(dropX - 4.5, dropY + 1, dropX, dropY - 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pulsing '!' alert badge above hat
  const pulse = 1 + Math.sin(time * 14) * 0.1;
  ctx.translate(0, -dh - 10);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#FEF3C7';
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#E63946';
  ctx.font = '900 13px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', 0, 0.5);
  ctx.restore();
}

/**
 * Lightweight cel-shaded fallback rendered only if sprites haven't finished preloading yet.
 */
function drawFallbackChef(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ap: ChefAppearance,
  pose: ChefPose,
  time: number,
  facing: number,
  holding: ItemId[],
  scale: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  drawChefContactShadow(ctx, 0, 3, 22, 8);

  const bounce = Math.sin(time * 4) * 1.2;
  ctx.translate(0, bounce);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';

  // Torso + white apron
  ctx.fillStyle = ap.outfitColor || DEFAULT_OUTFIT_COLOR;
  ctx.beginPath();
  ctx.roundRect(-11, -33, 22, 22, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(-8.5, -30, 17, 18, 4);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = ap.skin || DEFAULT_SKIN;
  ctx.beginPath();
  ctx.ellipse(0, -48, 17, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair bangs
  ctx.fillStyle = ap.hairColor || DEFAULT_HAIR;
  ctx.beginPath();
  ctx.ellipse(0, -54, 17.5, 10, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Eyes & smile
  ctx.fillStyle = VISUAL_BIBLE.outline;
  ctx.beginPath();
  ctx.arc(-5 + facing * 1.5, -48, 2.4, 0, Math.PI * 2);
  ctx.arc(6 + facing * 1.5, -48, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1 * facing, -43, 3, 0.2, Math.PI - 0.2);
  ctx.stroke();

  // Held plate fallback
  if (holding.length > 0 && pose !== 'celebrating') {
    const px = 22 * facing;
    const py = -26;
    drawPorcelainPlate(ctx, px, py, 15, 8, { dirty: holding[0] === 'dirty_plate' });
    if (holding[0] !== 'dirty_plate') {
      drawItemIcon(ctx, holding[0], px, py - 4, 22);
    }
  }
  ctx.restore();
}

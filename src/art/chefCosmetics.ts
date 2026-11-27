import { ACCESSORY_COSMETICS, HAT_OPTIONS, OUTFIT_OPTIONS } from '../data/customization';
import { VISUAL_BIBLE } from '../data/palette';
import { sprites } from './spriteLoader';

export interface ChefCosmeticAnchors {
  head: [number, number];
  hat: [number, number];
  eyes: { x: number; y: number; span: number };
  chest: [number, number];
  neckY: number;
  hasRays?: boolean;
  isCanonicalDiner?: boolean;
}

const HAT_GEN_MAP = new Map<string, string>();
for (const h of HAT_OPTIONS) {
  if (h.spritePath && h.spritePath.startsWith('wardrobe_gen/')) {
    HAT_GEN_MAP.set(h.id, h.spritePath);
  }
}

const OUTFIT_GEN_MAP = new Map<string, string>();
for (const o of OUTFIT_OPTIONS) {
  if (o.spritePath && o.spritePath.startsWith('wardrobe_gen/')) {
    OUTFIT_GEN_MAP.set(o.id, o.spritePath);
  }
}

const ACC_GEN_MAP = new Map<string, string>();
for (const a of ACCESSORY_COSMETICS) {
  if (a.spritePath && a.spritePath.startsWith('wardrobe_gen/')) {
    ACC_GEN_MAP.set(a.id, a.spritePath);
  }
}

const tightSpriteCache = new Map<string, HTMLCanvasElement>();
const trimmedOutfitCache = new Map<string, HTMLCanvasElement>();

export function getGeneratedHatSprite(hatId: string): string | undefined {
  return HAT_GEN_MAP.get(hatId);
}

export function getGeneratedOutfitSprite(outfitId: string): string | undefined {
  return OUTFIT_GEN_MAP.get(outfitId);
}

export function getGeneratedAccessorySprite(accId: string): string | undefined {
  return ACC_GEN_MAP.get(accId);
}

export function isEmissiveGeneratedItem(hatId: string, outfitId: string, accId: string): boolean {
  return (
    outfitId === 'galaxy_chef' ||
    hatId === 'wizard_chef' ||
    hatId === 'star_headband' ||
    accId === 'fairy_wings'
  );
}

/**
 * Tight-crops any wardrobe PNG to its exact opaque bounding box (alpha > 18) and caches it.
 * Eliminates invisible square padding so every hat, outfit, and accessory uses exact
 * physical aspect ratio and bottom/center pivots.
 */
export function getTightSpriteCanvas(spriteKey: string): HTMLCanvasElement | null {
  const cached = tightSpriteCache.get(spriteKey);
  if (cached) return cached;

  const img = sprites.get(spriteKey);
  if (!img) return null;

  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (w <= 0 || h <= 0) return null;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, w, h);

  let imgData: ImageData;
  try {
    imgData = ctx.getImageData(0, 0, w, h);
  } catch {
    tightSpriteCache.set(spriteKey, canvas);
    return canvas;
  }
  const d = imgData.data;

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 18) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  let out = canvas;
  if (maxX > minX && maxY > minY && (minX > 1 || minY > 1 || maxX < w - 2 || maxY < h - 2)) {
    const tw = maxX - minX + 1;
    const th = maxY - minY + 1;
    const cropped = document.createElement('canvas');
    cropped.width = tw;
    cropped.height = th;
    const cctx = cropped.getContext('2d');
    if (cctx) {
      cctx.drawImage(canvas, minX, minY, tw, th, 0, 0, tw, th);
      out = cropped;
    }
  }

  tightSpriteCache.set(spriteKey, out);
  return out;
}

/**
 * Prepares generated apron/outfit sprites cleanly for layering onto Chef Bia's torso.
 * Only trims the protruding upper halter neck-loop on classic strap aprons (02/05/06/08/10/11/12)
 * so clean sleeveless aprons keep 100% of their crisp #2B1B17 dark ink outlines intact!
 */
const HALTER_STRAP_OUTFITS = new Set([
  'bee_apron',
  'matcha_barista',
  'honey_bear',
  'denim_bistro',
  'autumn_plaid',
  'ocean_breeze',
  'chocolate_truffle'
]);

function getPreparedOutfitCanvas(outfitId: string, spriteKey: string): HTMLCanvasElement | null {
  const cacheId = `${outfitId}|${spriteKey}`;
  const cached = trimmedOutfitCache.get(cacheId);
  if (cached) return cached;

  const tight = getTightSpriteCanvas(spriteKey);
  if (!tight) return null;

  if (!HALTER_STRAP_OUTFITS.has(outfitId)) {
    trimmedOutfitCache.set(cacheId, tight);
    return tight;
  }

  const w = tight.width;
  const h = tight.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return tight;
  ctx.drawImage(tight, 0, 0);

  let imgData: ImageData;
  try {
    imgData = ctx.getImageData(0, 0, w, h);
  } catch {
    trimmedOutfitCache.set(cacheId, canvas);
    return canvas;
  }
  const d = imgData.data;
  const cutY = Math.floor(h * 0.145);
  for (let y = 0; y < cutY; y++) {
    for (let x = 0; x < w; x++) {
      d[(y * w + x) * 4 + 3] = 0;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  // Re-tight-crop after halter trim
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = cutY; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 18) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  let out = canvas;
  if (maxX > minX && maxY > minY) {
    const tw = maxX - minX + 1;
    const th = maxY - minY + 1;
    const cropped = document.createElement('canvas');
    cropped.width = tw;
    cropped.height = th;
    const cctx = cropped.getContext('2d');
    if (cctx) {
      cctx.drawImage(canvas, minX, minY, tw, th, 0, 0, tw, th);
      out = cropped;
    }
  }

  trimmedOutfitCache.set(cacheId, out);
  return out;
}

export interface OutfitFitConfig {
  dx?: number; // fraction of h
  dy?: number; // fraction of h
  widthH?: number; // max width as fraction of h
  heightH?: number; // target height as fraction of h
}

const OUTFIT_FIT_TABLE: Record<string, OutfitFitConfig> = {
  apron_red: { dx: 0.002, dy: 0.012, widthH: 0.32, heightH: 0.305 },
  apron_mint: { dx: 0.002, dy: 0.012, widthH: 0.32, heightH: 0.305 },
  apron_lilac: { dx: 0.002, dy: 0.012, widthH: 0.33, heightH: 0.31 },
  apron_gold: { dx: 0.002, dy: 0.012, widthH: 0.32, heightH: 0.305 },
  cat_apron: { dx: 0.002, dy: 0.012, widthH: 0.34, heightH: 0.315 },
  apron_rainbow: { dx: 0.002, dy: 0.012, widthH: 0.34, heightH: 0.315 },
  apron_starry: { dx: 0.002, dy: 0.012, widthH: 0.34, heightH: 0.315 },
  apron_berry: { dx: 0.002, dy: 0.012, widthH: 0.34, heightH: 0.315 },
  bistro_royal: { dx: 0.002, dy: 0.01, widthH: 0.335, heightH: 0.315 },
  sushi_neon: { dx: 0.002, dy: 0.012, widthH: 0.335, heightH: 0.315 },
  steak_master: { dx: 0.002, dy: 0.012, widthH: 0.335, heightH: 0.315 },
  michelin_gold: { dx: 0.002, dy: 0.01, widthH: 0.335, heightH: 0.315 },
  cyber_holo: { dx: 0.002, dy: 0.012, widthH: 0.335, heightH: 0.315 },
  sakura_kimono: { dx: 0.002, dy: 0.012, widthH: 0.35, heightH: 0.32 },
  bee_apron: { dx: 0.002, dy: 0.014, widthH: 0.325, heightH: 0.31 },
  strawberry_dress: { dx: 0.002, dy: 0.012, widthH: 0.355, heightH: 0.32 },
  galaxy_chef: { dx: 0.002, dy: 0.012, widthH: 0.345, heightH: 0.315 },
  matcha_barista: { dx: 0.002, dy: 0.014, widthH: 0.325, heightH: 0.31 },
  honey_bear: { dx: 0.002, dy: 0.014, widthH: 0.325, heightH: 0.31 },
  mint_patisserie: { dx: 0.002, dy: 0.012, widthH: 0.355, heightH: 0.315 },
  denim_bistro: { dx: 0.002, dy: 0.014, widthH: 0.325, heightH: 0.31 },
  lavender_maid: { dx: 0.002, dy: 0.012, widthH: 0.355, heightH: 0.32 },
  autumn_plaid: { dx: 0.002, dy: 0.014, widthH: 0.325, heightH: 0.31 },
  ocean_breeze: { dx: 0.002, dy: 0.014, widthH: 0.33, heightH: 0.31 },
  chocolate_truffle: { dx: 0.002, dy: 0.014, widthH: 0.33, heightH: 0.31 },
  peach_blossom: { dx: 0.002, dy: 0.012, widthH: 0.34, heightH: 0.315 },
  emerald_velvet: { dx: 0.002, dy: 0.012, widthH: 0.34, heightH: 0.315 },
  sunny_sunflower: { dx: 0.002, dy: 0.012, widthH: 0.34, heightH: 0.315 },
  panda_apron: { dx: 0.002, dy: 0.012, widthH: 0.345, heightH: 0.315 },
  froggy_overalls: { dx: 0.002, dy: 0.012, widthH: 0.34, heightH: 0.315 },
  rose_gala: { dx: 0.002, dy: 0.012, widthH: 0.34, heightH: 0.315 },
  caramel_cafe: { dx: 0.002, dy: 0.012, widthH: 0.34, heightH: 0.315 },
  pastel_cloud: { dx: 0.002, dy: 0.012, widthH: 0.345, heightH: 0.315 }
};

export function drawGeneratedOutfit(
  ctx: CanvasRenderingContext2D,
  outfitId: string,
  spriteKey: string,
  padX: number,
  padTop: number,
  w: number,
  h: number,
  anchors: ChefCosmeticAnchors
): boolean {
  const apronCanvas = getPreparedOutfitCanvas(outfitId, spriteKey);
  if (!apronCanvas) return false;

  const fit = OUTFIT_FIT_TABLE[outfitId] || {};
  const cx = padX + anchors.chest[0] * w + (fit.dx ?? 0.002) * h;
  const cy = padTop + anchors.chest[1] * h + (fit.dy ?? 0.012) * h;
  const aspect = apronCanvas.width / Math.max(1, apronCanvas.height);

  const celebScale = anchors.hasRays ? 0.92 : 1.0;
  const targetH = (fit.heightH ?? 0.31) * h * celebScale;
  const maxW = (fit.widthH ?? 0.34) * h * celebScale;
  let drawH = targetH;
  let drawW = drawH * aspect;
  if (drawW > maxW) {
    drawW = maxW;
    drawH = drawW / aspect;
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.drawImage(apronCanvas, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
  return true;
}

export interface HatFitConfig {
  dx: number; // fraction of h relative to anchors.hat[0]
  dy: number; // fraction of h relative to anchors.hat[1] (anchor sits at bottom/crown line)
  widthH: number; // target width as fraction of h
  maxHeightH?: number; // cap height as fraction of h so tall hats never clip
  pivotY: number; // fraction of hh from top (1.0 = bottom edge of hat rests on dy)
  rot: number; // radians
  themedDy?: number; // extra dy adjustment for older chef_skins/*
}

/**
 * Per-hat precision fit table using tight-cropped PNG bounds.
 * Anchored to anchors.hat (which sits directly on Bia's upper bangs/crown hairline).
 * pivotY = 0.85..0.95 places the hat brim snugly hugging her bangs with ZERO floating gap!
 */
const HAT_FIT_TABLE: Record<string, HatFitConfig> = {
  // Original / classic hats
  straw: { dx: 0.008, dy: 0.042, widthH: 0.49, maxHeightH: 0.25, pivotY: 0.84, rot: -0.05 },
  toque: { dx: 0.0, dy: 0.025, widthH: 0.42, maxHeightH: 0.28, pivotY: 0.88, rot: -0.07 },
  beret: { dx: -0.005, dy: 0.032, widthH: 0.44, maxHeightH: 0.24, pivotY: 0.86, rot: -0.1 },
  diner_cap: { dx: 0.005, dy: 0.022, widthH: 0.36, maxHeightH: 0.22, pivotY: 0.9, rot: -0.08 },
  bandana: { dx: -0.005, dy: 0.052, widthH: 0.46, maxHeightH: 0.26, pivotY: 0.78, rot: -0.08 },
  pastry_bow: { dx: 0.0, dy: 0.03, widthH: 0.44, maxHeightH: 0.27, pivotY: 0.88, rot: -0.07 },
  sailor_bandana: { dx: -0.015, dy: 0.048, widthH: 0.47, maxHeightH: 0.25, pivotY: 0.82, rot: -0.06 },
  cat_ears: { dx: 0.01, dy: 0.062, widthH: 0.38, maxHeightH: 0.25, pivotY: 0.72, rot: -0.02 },
  crown_gold: { dx: 0.01, dy: 0.028, widthH: 0.34, maxHeightH: 0.23, pivotY: 0.9, rot: -0.04 },
  strawberry_bow: { dx: 0.008, dy: 0.042, widthH: 0.41, maxHeightH: 0.23, pivotY: 0.82, rot: -0.04 },
  bear_ears: { dx: 0.01, dy: 0.058, widthH: 0.4, maxHeightH: 0.25, pivotY: 0.72, rot: -0.02 },
  bunny_ears: { dx: 0.01, dy: 0.058, widthH: 0.39, maxHeightH: 0.29, pivotY: 0.78, rot: -0.02 },
  sun_hat: { dx: 0.008, dy: 0.04, widthH: 0.535, maxHeightH: 0.25, pivotY: 0.84, rot: -0.05 },
  sushi_headband: { dx: -0.008, dy: 0.082, widthH: 0.405, maxHeightH: 0.15, pivotY: 0.82, rot: -0.03 },
  grill_bandana: { dx: -0.012, dy: 0.046, widthH: 0.46, maxHeightH: 0.24, pivotY: 0.82, rot: -0.06 },
  michelin_toque: { dx: 0.006, dy: 0.024, widthH: 0.37, maxHeightH: 0.28, pivotY: 0.9, rot: -0.04 },
  cyber_visor: { dx: 0.012, dy: 0.095, widthH: 0.388, maxHeightH: 0.19, pivotY: 0.78, rot: -0.02 },

  // Generated wardrobe_gen hats (hat_gen_01..20)
  frog_beanie: { dx: 0.008, dy: 0.044, widthH: 0.42, maxHeightH: 0.28, pivotY: 0.86, rot: -0.04 },
  panda_hood: { dx: 0.008, dy: 0.044, widthH: 0.42, maxHeightH: 0.28, pivotY: 0.86, rot: -0.04 },
  wizard_chef: { dx: 0.006, dy: 0.032, widthH: 0.38, maxHeightH: 0.3, pivotY: 0.88, rot: -0.05 },
  cherry_beret: { dx: 0.008, dy: 0.036, widthH: 0.43, maxHeightH: 0.25, pivotY: 0.86, rot: -0.06 },
  sakura_crown: { dx: 0.012, dy: 0.072, widthH: 0.41, maxHeightH: 0.22, pivotY: 0.74, rot: -0.02 },
  sailor_cap: { dx: 0.008, dy: 0.03, widthH: 0.42, maxHeightH: 0.21, pivotY: 0.88, rot: -0.05 },
  fox_ears: { dx: 0.012, dy: 0.088, widthH: 0.41, maxHeightH: 0.25, pivotY: 0.72, rot: -0.02 },
  bee_antenna: { dx: 0.012, dy: 0.078, widthH: 0.4, maxHeightH: 0.28, pivotY: 0.74, rot: -0.02 },
  mushroom_cap: { dx: 0.008, dy: 0.042, widthH: 0.45, maxHeightH: 0.26, pivotY: 0.84, rot: -0.05 },
  cupcake_hat: { dx: 0.008, dy: 0.044, widthH: 0.34, maxHeightH: 0.27, pivotY: 0.9, rot: -0.04 },
  pirate_bandana: { dx: -0.005, dy: 0.052, widthH: 0.45, maxHeightH: 0.24, pivotY: 0.82, rot: -0.05 },
  flower_crown: { dx: 0.012, dy: 0.074, widthH: 0.41, maxHeightH: 0.22, pivotY: 0.74, rot: -0.02 },
  donut_halo: { dx: 0.012, dy: 0.086, widthH: 0.38, maxHeightH: 0.27, pivotY: 0.72, rot: -0.02 },
  cowboy_chef: { dx: 0.008, dy: 0.038, widthH: 0.495, maxHeightH: 0.26, pivotY: 0.84, rot: -0.04 },
  witch_pastry: { dx: 0.006, dy: 0.038, widthH: 0.47, maxHeightH: 0.28, pivotY: 0.84, rot: -0.04 },
  royal_tiara: { dx: 0.014, dy: 0.034, widthH: 0.37, maxHeightH: 0.19, pivotY: 0.88, rot: -0.02 },
  shiba_hood: { dx: 0.008, dy: 0.044, widthH: 0.42, maxHeightH: 0.28, pivotY: 0.86, rot: -0.04 },
  matcha_beret: { dx: 0.008, dy: 0.036, widthH: 0.44, maxHeightH: 0.24, pivotY: 0.86, rot: -0.05 },
  star_headband: { dx: 0.012, dy: 0.082, widthH: 0.4, maxHeightH: 0.27, pivotY: 0.74, rot: -0.02 },
  croissant_hat: { dx: 0.008, dy: 0.038, widthH: 0.43, maxHeightH: 0.22, pivotY: 0.86, rot: -0.04 }
};

export function drawFittedHatCanvas(
  ctx: CanvasRenderingContext2D,
  hatId: string,
  hatImg: HTMLCanvasElement | HTMLImageElement,
  padX: number,
  padTop: number,
  w: number,
  h: number,
  anchors: ChefCosmeticAnchors
): void {
  const iw = 'naturalWidth' in hatImg ? hatImg.naturalWidth || hatImg.width : hatImg.width;
  const ih = 'naturalHeight' in hatImg ? hatImg.naturalHeight || hatImg.height : hatImg.height;
  if (iw <= 0 || ih <= 0) return;

  const fit = HAT_FIT_TABLE[hatId] || {
    dx: 0.008,
    dy: 0.038,
    widthH: 0.42,
    maxHeightH: 0.27,
    pivotY: 0.85,
    rot: -0.04
  };
  const aspect = iw / ih;
  const scaleMod = anchors.isCanonicalDiner === false ? 0.96 : 1.0;

  let hw = fit.widthH * h * scaleMod;
  let hh = hw / aspect;
  if (fit.maxHeightH && hh > fit.maxHeightH * h * scaleMod) {
    hh = fit.maxHeightH * h * scaleMod;
    hw = hh * aspect;
  }

  const themedDy = anchors.isCanonicalDiner === false ? (fit.themedDy ?? 0.015) : 0;
  const hx = padX + anchors.hat[0] * w + fit.dx * h;
  const hy = padTop + anchors.hat[1] * h + (fit.dy + themedDy) * h;

  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(fit.rot);
  ctx.drawImage(hatImg, -hw / 2, -hh * fit.pivotY, hw, hh);
  ctx.restore();
}

export function drawGeneratedHat(
  ctx: CanvasRenderingContext2D,
  hatId: string,
  spriteKey: string,
  padX: number,
  padTop: number,
  w: number,
  h: number,
  anchors: ChefCosmeticAnchors
): boolean {
  const cropped = getTightSpriteCanvas(spriteKey);
  if (!cropped) return false;
  drawFittedHatCanvas(ctx, hatId, cropped, padX, padTop, w, h, anchors);
  return true;
}

export type AccessorySlot = 'eyes' | 'wings' | 'neck' | 'hair_clip' | 'ear_left' | 'pin' | 'bag';

export interface AccessoryFitConfig {
  slot: AccessorySlot;
  dx?: number; // fraction of h
  dy?: number; // fraction of h
  sizeH: number; // width (for eyes/wings/neck/bag) or max-dim (for pin/clip/ear) as fraction of h
  maxHeightH?: number;
  pivotY?: number;
  rot?: number;
  themedScale?: number;
}

const ACCESSORY_FIT_TABLE: Record<string, AccessoryFitConfig> = {
  // Eyewear
  glasses: { slot: 'eyes', dx: -0.006, dy: 0.002, sizeH: 0.255, themedScale: 0.94 },
  heart_shades: { slot: 'eyes', dx: -0.006, dy: 0.002, sizeH: 0.255, themedScale: 0.94 },
  cat_glasses: { slot: 'eyes', dx: -0.006, dy: 0.001, sizeH: 0.26, themedScale: 0.94 },
  star_shades: { slot: 'eyes', dx: -0.008, dy: 0.002, sizeH: 0.255, themedScale: 0.94 },

  // Wings (wide span, strictly behind body via destination-over!)
  angel_wings: { slot: 'wings', dx: -0.045, dy: 0.025, sizeH: 0.88, maxHeightH: 0.44, pivotY: 0.44 },
  fairy_wings: { slot: 'wings', dx: -0.045, dy: 0.025, sizeH: 0.9, maxHeightH: 0.48, pivotY: 0.46 },
  holo_wings: { slot: 'wings', dx: -0.045, dy: 0.025, sizeH: 0.9, maxHeightH: 0.48, pivotY: 0.46 },

  // Neckwear (compact, open-top, hugs neckY naturally without covering chin!)
  scarf: { slot: 'neck', dx: 0.002, dy: 0.006, sizeH: 0.205, maxHeightH: 0.16, pivotY: 0.18, themedScale: 0.84 },
  bowtie: { slot: 'neck', dx: 0.002, dy: -0.006, sizeH: 0.145, maxHeightH: 0.09, pivotY: 0.28, themedScale: 0.86 },
  pink_bow_collar: { slot: 'neck', dx: 0.002, dy: -0.008, sizeH: 0.175, maxHeightH: 0.125, pivotY: 0.26, themedScale: 0.86 },
  chef_kerchief_red: { slot: 'neck', dx: 0.002, dy: 0.006, sizeH: 0.195, maxHeightH: 0.15, pivotY: 0.18, themedScale: 0.84 },
  ribbon_choker: { slot: 'neck', dx: 0.002, dy: -0.008, sizeH: 0.165, maxHeightH: 0.115, pivotY: 0.26, themedScale: 0.86 },
  flower_lei: { slot: 'neck', dx: 0.002, dy: -0.014, sizeH: 0.205, maxHeightH: 0.15, pivotY: 0.18, themedScale: 0.84 },
  bell_ribbon: { slot: 'neck', dx: 0.002, dy: -0.008, sizeH: 0.175, maxHeightH: 0.125, pivotY: 0.26, themedScale: 0.86 },
  rainbow_scarf: { slot: 'neck', dx: 0.002, dy: 0.006, sizeH: 0.21, maxHeightH: 0.18, pivotY: 0.18, themedScale: 0.84 },
  gold_medal: { slot: 'neck', dx: 0.002, dy: -0.004, sizeH: 0.145, maxHeightH: 0.165, pivotY: 0.14, themedScale: 0.86 },

  // Hair clips / flowers (tucked neatly at left temple / bangs)
  flower_ear: { slot: 'hair_clip', dx: -0.098, dy: -0.02, sizeH: 0.118, rot: -0.18 },
  sakura_clip: { slot: 'hair_clip', dx: -0.09, dy: -0.072, sizeH: 0.118, rot: -0.2 },
  butterfly_clip: { slot: 'hair_clip', dx: -0.09, dy: -0.074, sizeH: 0.12, rot: -0.22 },

  // Single visible left earlobe (3/4 view — NEVER float a second earring over her mouth/cheek!)
  pearl_earrings: { slot: 'ear_left', dx: -0.088, dy: 0.078, sizeH: 0.068 },

  // Hip bag (hangs cleanly at her right hip/side off the apron front!)
  strawberry_bag: { slot: 'bag', dx: 0.142, dy: 0.052, sizeH: 0.142, maxHeightH: 0.155, rot: 0.08 },

  // Chest bodice pins / brooches (high on upper chest bodice, crisp +10% scale!)
  blush_pin: { slot: 'pin', dx: 0.036, dy: 0.05, sizeH: 0.095 },
  tomato_pin: { slot: 'pin', dx: 0.036, dy: 0.05, sizeH: 0.095 },
  neon_pin: { slot: 'pin', dx: 0.036, dy: 0.05, sizeH: 0.095 },
  golden_whisk_pin: { slot: 'pin', dx: 0.038, dy: 0.054, sizeH: 0.106 },
  croissant_brooch: { slot: 'pin', dx: 0.036, dy: 0.052, sizeH: 0.102 },
  donut_pin: { slot: 'pin', dx: 0.036, dy: 0.052, sizeH: 0.095 },
  coffee_badge: { slot: 'pin', dx: 0.036, dy: 0.052, sizeH: 0.097 },
  honey_jar_charm: { slot: 'pin', dx: 0.036, dy: 0.054, sizeH: 0.102 },
  crown_brooch: { slot: 'pin', dx: 0.036, dy: 0.052, sizeH: 0.097 }
};

export function drawFittedAccessoryCanvas(
  ctx: CanvasRenderingContext2D,
  accId: string,
  accImg: HTMLCanvasElement | HTMLImageElement,
  padX: number,
  padTop: number,
  w: number,
  h: number,
  anchors: ChefCosmeticAnchors
): void {
  const iw = 'naturalWidth' in accImg ? accImg.naturalWidth || accImg.width : accImg.width;
  const ih = 'naturalHeight' in accImg ? accImg.naturalHeight || accImg.height : accImg.height;
  if (iw <= 0 || ih <= 0) return;

  const fit = ACCESSORY_FIT_TABLE[accId] || { slot: 'pin', dx: 0.036, dy: 0.052, sizeH: 0.088 };
  const aspect = iw / ih;
  const themedMult = anchors.isCanonicalDiner === false ? (fit.themedScale ?? 0.92) : 1.0;

  ctx.save();
  if (fit.slot === 'eyes') {
    const gx = padX + anchors.eyes.x * w + (fit.dx ?? 0) * h;
    const gy = padTop + anchors.eyes.y * h + (fit.dy ?? 0) * h;
    const gw = Math.max(anchors.eyes.span * w * 1.84, fit.sizeH * h * 0.72) * themedMult;
    const gh = gw / aspect;
    ctx.drawImage(accImg, gx - gw / 2, gy - gh / 2, gw, gh);
  } else if (fit.slot === 'wings') {
    const wx = padX + anchors.chest[0] * w + (fit.dx ?? -0.045) * h;
    const wy = padTop + anchors.neckY * h + (fit.dy ?? 0.025) * h;
    let ww = fit.sizeH * h;
    let wh = ww / aspect;
    if (fit.maxHeightH && wh > fit.maxHeightH * h) {
      wh = fit.maxHeightH * h;
      ww = wh * aspect;
    }
    ctx.globalCompositeOperation = 'destination-over';
    ctx.drawImage(accImg, wx - ww / 2, wy - wh * (fit.pivotY ?? 0.45), ww, wh);
  } else if (fit.slot === 'neck') {
    const sx = padX + anchors.chest[0] * w + (fit.dx ?? 0) * h;
    const sy = padTop + anchors.neckY * h + (fit.dy ?? 0.008) * h;
    let sw = fit.sizeH * h * themedMult;
    let sh = sw / aspect;
    if (fit.maxHeightH && sh > fit.maxHeightH * h * themedMult) {
      sh = fit.maxHeightH * h * themedMult;
      sw = sh * aspect;
    }
    ctx.drawImage(accImg, sx - sw / 2, sy - sh * (fit.pivotY ?? 0.18), sw, sh);
  } else if (fit.slot === 'hair_clip') {
    const clipShift = anchors.hasRays ? 0.85 : 1.0;
    const fx = padX + anchors.head[0] * w + (fit.dx ?? -0.09) * h * clipShift;
    const fy = padTop + anchors.head[1] * h + (fit.dy ?? -0.07) * h;
    const maxDim = fit.sizeH * h;
    const fw = aspect >= 1 ? maxDim : maxDim * aspect;
    const fh = aspect >= 1 ? maxDim / aspect : maxDim;
    ctx.translate(fx, fy);
    ctx.rotate(fit.rot ?? -0.2);
    ctx.drawImage(accImg, -fw / 2, -fh / 2, fw, fh);
  } else if (fit.slot === 'ear_left') {
    // Draw ONLY the left pearl cleanly on her visible left earlobe (never float one over her cheek/mouth!)
    const ex = padX + anchors.head[0] * w + (fit.dx ?? -0.088) * h;
    const ey = padTop + anchors.head[1] * h + (fit.dy ?? 0.078) * h;
    const halfIw = Math.max(1, Math.floor(iw * 0.48));
    const singleAspect = halfIw / ih;
    const eh = fit.sizeH * h;
    const ew = eh * singleAspect;
    ctx.drawImage(accImg, 0, 0, halfIw, ih, ex - ew / 2, ey - eh / 2, ew, eh);
  } else if (fit.slot === 'bag') {
    const bx = padX + anchors.chest[0] * w + (fit.dx ?? 0.105) * h;
    const by = padTop + anchors.chest[1] * h + (fit.dy ?? 0.068) * h;
    let bw = fit.sizeH * h;
    let bh = bw / aspect;
    if (fit.maxHeightH && bh > fit.maxHeightH * h) {
      bh = fit.maxHeightH * h;
      bw = bh * aspect;
    }
    ctx.translate(bx, by);
    ctx.rotate(fit.rot ?? 0.08);
    ctx.drawImage(accImg, -bw / 2, -bh / 2, bw, bh);
  } else {
    // Upper chest bodice pins & brooches — constrained by max(w, h) so tall pins (whisk!) stay crisp!
    const px = padX + anchors.chest[0] * w + (fit.dx ?? 0.036) * h;
    const py = padTop + anchors.neckY * h + (fit.dy ?? 0.052) * h;
    const maxDim = fit.sizeH * h * themedMult;
    const pw = aspect >= 1 ? maxDim : maxDim * aspect;
    const ph = aspect >= 1 ? maxDim / aspect : maxDim;
    ctx.drawImage(accImg, px - pw / 2, py - ph / 2, pw, ph);
  }
  ctx.restore();
}

export function drawGeneratedAccessory(
  ctx: CanvasRenderingContext2D,
  accId: string,
  spriteKey: string,
  padX: number,
  padTop: number,
  w: number,
  h: number,
  anchors: ChefCosmeticAnchors
): boolean {
  const cropped = getTightSpriteCanvas(spriteKey);
  if (!cropped) return false;
  drawFittedAccessoryCanvas(ctx, accId, cropped, padX, padTop, w, h, anchors);
  return true;
}

/**
 * Draws the 4 bonus hair styles ('side_swept', 'twin_buns_braid', 'bob_waves', 'wolf_cut')
 * strictly behind head/body in unified cel-shaded Visual Bible style (0 gradients, no jagged triangles).
 */
export function drawExtraHairStyle(
  ctx: CanvasRenderingContext2D,
  style: string,
  hairColor: string,
  shadow: string
): boolean {
  switch (style) {
    case 'side_swept': {
      // Lush curved cascade sweeping over left shoulder + neat tucked curl on right
      ctx.fillStyle = hairColor;
      ctx.beginPath();
      ctx.moveTo(-26, -12);
      ctx.bezierCurveTo(-56, 2, -58, 38, -42, 62);
      ctx.quadraticCurveTo(-30, 68, -24, 52);
      ctx.bezierCurveTo(-30, 34, -22, 16, -20, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner shadow wave fold
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.moveTo(-36, 12);
      ctx.bezierCurveTo(-48, 28, -46, 48, -36, 58);
      ctx.quadraticCurveTo(-29, 54, -28, 34);
      ctx.closePath();
      ctx.fill();

      // Glossy highlight arc
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.ellipse(-44, 16, 5.5, 11, 0.25, 0, Math.PI * 2);
      ctx.fill();

      // Neat curved tuck behind right cheek
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.ellipse(30, 12, 12, 19, -0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      return true;
    }
    case 'twin_buns_braid': {
      // Adorable twin buns tucked cleanly at upper crown + smooth tapered mini-braids & pink ribbons
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.scale(dir, 1);

        // Unified outer outline for tapered braid first
        ctx.lineWidth = 10.5;
        ctx.beginPath();
        ctx.ellipse(33, 6, 8.5, 11, -0.1, 0, Math.PI * 2);
        ctx.ellipse(36, 21, 7.5, 10, -0.06, 0, Math.PI * 2);
        ctx.ellipse(37, 34, 6, 8.5, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Fill braid segments cleanly without overlapping dark interior rings
        ctx.fillStyle = shadow;
        ctx.beginPath();
        ctx.ellipse(33, 6, 8.5, 11, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = hairColor;
        ctx.beginPath();
        ctx.ellipse(36, 21, 7.5, 10, -0.06, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = shadow;
        ctx.beginPath();
        ctx.ellipse(37, 34, 6, 8.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Subtle chevron plait crease
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(29, 12);
        ctx.quadraticCurveTo(35, 15, 41, 11);
        ctx.moveTo(31, 25);
        ctx.quadraticCurveTo(36, 28, 41, 24);
        ctx.stroke();

        // Cute pink ribbon bow at braid end
        ctx.lineWidth = 4.2;
        ctx.fillStyle = '#F472B6';
        ctx.beginPath();
        ctx.ellipse(32, 39, 6, 3.8, -0.25, 0, Math.PI * 2);
        ctx.ellipse(42, 39, 6, 3.8, 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Tucked top bun
        ctx.lineWidth = 5.4;
        ctx.fillStyle = hairColor;
        ctx.beginPath();
        ctx.arc(28, -26, 15.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.beginPath();
        ctx.ellipse(26, -33, 7, 3.6, -0.25, 0, Math.PI * 2);
        ctx.fill();

        // Pink scrunchie
        ctx.fillStyle = '#F472B6';
        ctx.beginPath();
        ctx.ellipse(20, -17, 5.5, 9, -0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      return true;
    }
    case 'bob_waves': {
      // Soft shoulder-length French wavy bob curving gently inward then flicking softly outward
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.scale(dir, 1);
        ctx.fillStyle = hairColor;
        ctx.beginPath();
        ctx.moveTo(22, -16);
        ctx.bezierCurveTo(44, -8, 48, 12, 42, 26);
        ctx.bezierCurveTo(48, 36, 44, 46, 30, 44);
        ctx.quadraticCurveTo(22, 42, 20, 26);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Soft inner cel-shadow curl
        ctx.fillStyle = shadow;
        ctx.beginPath();
        ctx.ellipse(32, 34, 9, 6.5, 0.25, 0, Math.PI * 2);
        ctx.fill();

        // Glossy sheen curve
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.beginPath();
        ctx.ellipse(36, 12, 4.8, 9.5, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      return true;
    }
    case 'wolf_cut': {
      // Smooth curved feathered layered wolf-cut locks (NO jagged horizontal triangles!)
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.scale(dir, 1);

        // Outer feathered shoulder layers (curved tapered locks)
        ctx.fillStyle = shadow;
        ctx.beginPath();
        ctx.moveTo(20, -14);
        ctx.bezierCurveTo(44, -6, 50, 14, 42, 32);
        ctx.bezierCurveTo(49, 42, 46, 54, 34, 62);
        ctx.quadraticCurveTo(29, 54, 32, 44);
        ctx.quadraticCurveTo(22, 54, 16, 48);
        ctx.lineTo(18, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Upper shorter feathered layer curving softly around cheek
        ctx.fillStyle = hairColor;
        ctx.beginPath();
        ctx.moveTo(22, -12);
        ctx.bezierCurveTo(42, -4, 46, 14, 38, 28);
        ctx.quadraticCurveTo(30, 32, 26, 22);
        ctx.quadraticCurveTo(20, 26, 18, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glossy top-layer sheen
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.beginPath();
        ctx.ellipse(34, 6, 4.5, 9, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      return true;
    }
    default:
      return false;
  }
}

/**
 * Draws the 4 bonus eye styles ('sparkle_aqua', 'sleepy_cute', 'cat_eyes', 'blush_crescent')
 * with genuine anime-chibi polish (0 gradients, crisp catchlights, zero ghost eyelash pixels).
 */
export function drawExtraEyeStyle(
  ctx: CanvasRenderingContext2D,
  eyeStyle: string,
  faceSkinHex: string,
  leftX: number,
  rightX: number,
  cy: number,
  unit: number,
  eyeRx: number,
  eyeRy: number
): boolean {
  if (eyeStyle === 'sparkle_aqua') {
    // Keep natural dark upper pupil 100% intact; luminous aqua glow ONLY in lower ~45% crescent + crisp catchlight!
    for (const ex of [leftX, rightX]) {
      ctx.fillStyle = '#0891B2';
      ctx.beginPath();
      ctx.ellipse(ex, cy + 4.0 * unit, 4.6 * unit, 3.0 * unit, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#22D3EE';
      ctx.beginPath();
      ctx.ellipse(ex, cy + 4.6 * unit, 3.6 * unit, 2.0 * unit, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 2.3 * unit, cy - 2.2 * unit, 1.8 * unit, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#CFFAFE';
      ctx.beginPath();
      ctx.arc(ex + 2.0 * unit, cy + 4.4 * unit, 1.2 * unit, 0, Math.PI * 2);
      ctx.fill();
    }
    return true;
  }

  if (eyeStyle === 'sleepy_cute') {
    // Cozy gently-curved sleepy half-lids (warm sweet curve, NOT a stern flat bar!) + visible glossy dark lower eye!
    for (const [ex, dir] of [
      [leftX, -1],
      [rightX, 1]
    ] as const) {
      ctx.fillStyle = faceSkinHex;
      ctx.beginPath();
      ctx.ellipse(ex, cy - 4.4 * unit, eyeRx * 1.16, eyeRy * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glossy dark lower iris peeking warmly underneath
      ctx.fillStyle = VISUAL_BIBLE.outline;
      ctx.beginPath();
      ctx.ellipse(ex, cy + 3.4 * unit, 5.8 * unit, 4.2 * unit, 0, 0, Math.PI);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 1.7 * unit, cy + 4.1 * unit, 1.35 * unit, 0, Math.PI * 2);
      ctx.fill();

      // Soft gentle downward-curved eyelid arc
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 3.1 * unit;
      ctx.beginPath();
      ctx.moveTo(ex - 7.6 * unit, cy - 0.6 * unit);
      ctx.quadraticCurveTo(ex, cy + 3.6 * unit, ex + 7.6 * unit, cy - 0.6 * unit);
      ctx.stroke();

      ctx.lineWidth = 2.1 * unit;
      ctx.beginPath();
      ctx.moveTo(ex + dir * 7.2 * unit, cy - 0.5 * unit);
      ctx.lineTo(ex + dir * 9.8 * unit, cy - 1.8 * unit);
      ctx.stroke();
    }
    return true;
  }

  if (eyeStyle === 'cat_eyes') {
    // Sleek hug-the-eye winged feline liner + warm deep amber-gold iris (NOT neon yellow) + cute vertical dark slit!
    for (const [ex, dir] of [
      [leftX, -1],
      [rightX, 1]
    ] as const) {
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.ellipse(ex, cy + 1.4 * unit, 5.8 * unit, 6.2 * unit, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.ellipse(ex, cy + 2.6 * unit, 4.7 * unit, 4.2 * unit, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.ellipse(ex, cy + 3.8 * unit, 3.6 * unit, 2.2 * unit, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cute slightly wider vertical dark feline slit pupil
      ctx.fillStyle = VISUAL_BIBLE.outline;
      ctx.beginPath();
      ctx.ellipse(ex, cy + 1.0 * unit, 2.5 * unit, 5.4 * unit, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 2.3 * unit, cy - 2.2 * unit, 2.0 * unit, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 3.0 * unit;
      ctx.beginPath();
      ctx.moveTo(ex - dir * 5.2 * unit, cy - 6.2 * unit);
      ctx.quadraticCurveTo(ex + dir * 3.8 * unit, cy - 7.4 * unit, ex + dir * 9.8 * unit, cy - 7.8 * unit);
      ctx.stroke();
    }
    return true;
  }

  if (eyeStyle === 'blush_crescent') {
    // Clean full eye mask erasing 100% of native lashes + joyful crescent smiles + soft rosy cheek blush!
    for (const ex of [leftX, rightX]) {
      ctx.fillStyle = faceSkinHex;
      ctx.beginPath();
      ctx.ellipse(ex, cy + 0.5 * unit, eyeRx * 1.28, eyeRy * 1.24, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 4.2 * unit;
      ctx.beginPath();
      ctx.arc(ex, cy + 3.8 * unit, 8.2 * unit, Math.PI * 1.14, Math.PI * 1.86);
      ctx.stroke();

      // Soft lower rosy blush oval tucked naturally on cheek
      ctx.fillStyle = 'rgba(251, 113, 133, 0.52)';
      ctx.beginPath();
      ctx.ellipse(ex, cy + 10.5 * unit, 6.8 * unit, 3.1 * unit, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return true;
  }

  return false;
}

export function drawExtraApronPattern(
  ctx: CanvasRenderingContext2D,
  pattern: string,
  aw: number,
  ah: number,
  unit: number
): boolean {
  if (pattern === 'plaid_pastel') {
    ctx.fillStyle = 'rgba(167, 139, 250, 0.30)';
    for (let x = -aw * 0.65; x < aw * 0.72; x += aw * 0.32) {
      ctx.fillRect(x, -ah * 0.65, aw * 0.14, ah * 1.35);
    }
    ctx.fillStyle = 'rgba(244, 114, 182, 0.25)';
    for (let y = -ah * 0.58; y < ah * 0.68; y += ah * 0.32) {
      ctx.fillRect(-aw * 0.7, y, aw * 1.4, ah * 0.14);
    }
    return true;
  }

  if (pattern === 'polka_gold') {
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 1.4 * unit;
    for (const [dx, dy] of [
      [-0.32, -0.24],
      [0.32, -0.22],
      [0, 0.04],
      [-0.3, 0.3],
      [0.3, 0.28]
    ]) {
      ctx.beginPath();
      ctx.arc(dx * aw, dy * ah, 3.8 * unit, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    return true;
  }

  if (pattern === 'sakura_petals') {
    ctx.fillStyle = '#F9A8D4';
    ctx.strokeStyle = '#DB2777';
    ctx.lineWidth = 1.2 * unit;
    for (const [dx, dy, ang] of [
      [-0.3, -0.22, -0.4],
      [0.26, -0.14, 0.5],
      [-0.14, 0.16, 0.2],
      [0.28, 0.26, -0.3],
      [0.02, -0.02, -0.2]
    ]) {
      ctx.save();
      ctx.translate(dx * aw, dy * ah);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.2 * unit, 2.5 * unit, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    return true;
  }

  if (pattern === 'paw_prints') {
    ctx.fillStyle = '#9A3412';
    for (const [dx, dy] of [
      [-0.26, -0.16],
      [0.24, 0.18],
      [-0.02, 0.08]
    ]) {
      const px = dx * aw;
      const py = dy * ah;
      ctx.beginPath();
      ctx.ellipse(px, py + 1.8 * unit, 4.0 * unit, 3.2 * unit, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const [tx, ty] of [
        [-3.6, -2.6],
        [0, -4.0],
        [3.6, -2.6]
      ]) {
        ctx.beginPath();
        ctx.arc(px + tx * unit, py + ty * unit, 1.5 * unit, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return true;
  }

  return false;
}

export function drawExtraCelebrationAccent(
  ctx: CanvasRenderingContext2D,
  celebration: string,
  time: number,
  phase: number,
  alpha: number
): boolean {
  if (celebration === 'sakura_petals_fx') {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#F9A8D4';
    ctx.strokeStyle = '#BE185D';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) {
      const px = -26 + i * 17 + Math.sin(time * 4 + i * 1.4) * 4;
      const py = -58 - ((phase + i * 0.25) % 1) * 10;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(time * 3 + i);
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.2, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    return true;
  }

  if (celebration === 'paw_stamps') {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 1.4;
    for (const [px, py] of [
      [-26, -60 - phase * 6],
      [25, -56 - ((phase + 0.4) % 1) * 7]
    ]) {
      ctx.beginPath();
      ctx.arc(px, py, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (const [tx, ty] of [
        [-4, -5],
        [0, -6.5],
        [4, -5]
      ]) {
        ctx.beginPath();
        ctx.arc(px + tx, py + ty, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    return true;
  }

  if (celebration === 'bubble_pop') {
    ctx.globalAlpha = alpha;
    for (let i = 0; i < 4; i++) {
      const bx = -24 + i * 16 + Math.sin(time * 5 + i) * 3;
      const by = -58 - ((phase + i * 0.24) % 1) * 12;
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx, by, 4 - (i % 2), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    return true;
  }

  if (celebration === 'star_halo') {
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#FEF08A';
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 5; i++) {
      const ang = time * 2.4 + (i / 5) * Math.PI * 2;
      const sx = Math.cos(ang) * 28;
      const sy = -68 + Math.sin(ang) * 7;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    return true;
  }

  return false;
}

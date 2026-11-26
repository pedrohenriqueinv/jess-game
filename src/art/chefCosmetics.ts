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
 * Strips floating outer mannequin sleeves/neck stumps from generated outfit icons
 * so the dress/apron layers cleanly onto the official Chef's animated torso and arms.
 */
function getTrimmedOutfitCanvas(outfitId: string, spriteKey: string): HTMLCanvasElement | null {
  const cached = trimmedOutfitCache.get(spriteKey);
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

  // Outfits 13..20 (from outfits_b sheet) & kimono/coat have outer white sleeves/neck cone
  const hasMannequinSleeves =
    outfitId === 'sakura_kimono' ||
    outfitId === 'strawberry_dress' ||
    outfitId === 'galaxy_chef' ||
    outfitId === 'lavender_maid' ||
    outfitId === 'peach_blossom' ||
    outfitId === 'emerald_velvet' ||
    outfitId === 'sunny_sunflower' ||
    outfitId === 'panda_apron' ||
    outfitId === 'froggy_overalls' ||
    outfitId === 'rose_gala' ||
    outfitId === 'caramel_cafe' ||
    outfitId === 'pastel_cloud';

  let imgData: ImageData;
  try {
    imgData = ctx.getImageData(0, 0, w, h);
  } catch {
    trimmedOutfitCache.set(spriteKey, canvas);
    return canvas;
  }
  const d = imgData.data;

  // Trim top neck stump and protruding side sleeves cleanly to the chef torso silhouette
  for (let y = 0; y < h; y++) {
    const ny = y / h;
    for (let x = 0; x < w; x++) {
      const nx = x / w;
      const o = (y * w + x) * 4;
      if (d[o + 3] < 16) continue;

      if (hasMannequinSleeves) {
        // Tapered torso envelope keeping dress skirts while clipping floating mannequin arms/neck
        const skirtExpand = ny > 0.55 ? (ny - 0.55) * 0.45 : 0;
        const minX = 0.24 - skirtExpand;
        const maxX = 0.76 + skirtExpand;
        if (ny < 0.16 || nx < minX || nx > maxX) {
          d[o + 3] = 0;
        }
      } else if (ny < 0.14) {
        // Clip top halter strap loop above collar on bib aprons
        d[o + 3] = 0;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);

  // Tight crop to remaining opaque bounds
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

  trimmedOutfitCache.set(spriteKey, out);
  return out;
}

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
  const apronCanvas = getTrimmedOutfitCanvas(outfitId, spriteKey);
  if (!apronCanvas) return false;

  const cx = padX + anchors.chest[0] * w;
  const cy = padTop + anchors.chest[1] * h;
  const aspect = apronCanvas.width / Math.max(1, apronCanvas.height);
  const drawH = h * 0.305;
  const drawW = Math.min(h * 0.34, drawH * aspect);

  ctx.save();
  ctx.translate(cx, cy + h * 0.014);
  ctx.drawImage(apronCanvas, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
  return true;
}

const HEADBAND_HATS = new Set([
  'sakura_crown',
  'fox_ears',
  'bee_antenna',
  'flower_crown',
  'donut_halo',
  'royal_tiara',
  'star_headband'
]);

const TALL_HATS = new Set(['wizard_chef', 'cupcake_hat', 'witch_pastry', 'cowboy_chef']);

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
  const img = sprites.get(spriteKey);
  if (!img) return false;

  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (iw <= 0 || ih <= 0) return false;

  const hx = padX + anchors.hat[0] * w;
  const hy = padTop + anchors.hat[1] * h;
  const aspect = iw / ih;

  let hw = h * 0.44;
  let yOffset = h * 0.012;
  let pivotY = 0.56;
  let rot = -0.08;

  if (HEADBAND_HATS.has(hatId)) {
    hw = h * 0.46;
    yOffset = h * 0.045;
    pivotY = 0.62;
    rot = -0.05;
  } else if (TALL_HATS.has(hatId)) {
    hw = h * 0.43;
    yOffset = -h * 0.015;
    pivotY = 0.64;
    rot = -0.09;
  } else if (hatId === 'panda_hood' || hatId === 'shiba_hood') {
    hw = h * 0.47;
    yOffset = h * 0.04;
    pivotY = 0.55;
    rot = -0.04;
  }

  const hh = hw / aspect;
  ctx.save();
  ctx.translate(hx - h * 0.015, hy + yOffset);
  ctx.rotate(rot);
  ctx.drawImage(img, -hw / 2, -hh * pivotY, hw, hh);
  ctx.restore();
  return true;
}

const EYE_ACCESSORIES = new Set(['cat_glasses', 'star_shades']);
const WING_ACCESSORIES = new Set(['angel_wings', 'fairy_wings']);
const NECK_ACCESSORIES = new Set([
  'pink_bow_collar',
  'chef_kerchief_red',
  'ribbon_choker',
  'flower_lei',
  'bell_ribbon',
  'rainbow_scarf'
]);
const HAIR_CLIP_ACCESSORIES = new Set(['sakura_clip', 'butterfly_clip']);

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
  const img = sprites.get(spriteKey);
  if (!img) return false;

  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (iw <= 0 || ih <= 0) return false;
  const aspect = iw / ih;

  ctx.save();
  if (EYE_ACCESSORIES.has(accId)) {
    const gx = padX + anchors.eyes.x * w;
    const gy = padTop + anchors.eyes.y * h + h * 0.008;
    const gw = anchors.eyes.span * w * 2.08;
    const gh = gw / aspect;
    ctx.drawImage(img, gx - gw / 2, gy - gh / 2, gw, gh);
  } else if (WING_ACCESSORIES.has(accId)) {
    const wx = padX + anchors.chest[0] * w;
    const wy = padTop + (anchors.neckY + 0.06) * h;
    const ww = h * 0.56;
    const wh = ww / aspect;
    ctx.globalCompositeOperation = 'destination-over';
    ctx.drawImage(img, wx - ww / 2, wy - wh * 0.45, ww, wh);
  } else if (NECK_ACCESSORIES.has(accId)) {
    const sx = padX + anchors.chest[0] * w;
    const sy = padTop + (anchors.neckY + 0.032) * h;
    const sw = accId === 'flower_lei' || accId === 'rainbow_scarf' ? h * 0.29 : h * 0.23;
    const sh = sw / aspect;
    ctx.drawImage(img, sx - sw / 2, sy - sh * 0.35, sw, sh);
  } else if (HAIR_CLIP_ACCESSORIES.has(accId)) {
    const fx = padX + (anchors.head[0] - (anchors.hasRays ? 0.16 : 0.19)) * w;
    const fy = padTop + (anchors.head[1] - 0.08) * h;
    const fw = h * 0.145;
    const fh = fw / aspect;
    ctx.translate(fx, fy);
    ctx.rotate(-0.22);
    ctx.drawImage(img, -fw / 2, -fh / 2, fw, fh);
  } else if (accId === 'pearl_earrings') {
    const hy = padTop + (anchors.head[1] + 0.06) * h;
    const leftEx = padX + (anchors.head[0] - 0.18) * w;
    const rightEx = padX + (anchors.head[0] + 0.17) * w;
    const ew = h * 0.11;
    const eh = ew / aspect;
    // Draw half-sheet cropped per ear or centered pair
    ctx.drawImage(img, 0, 0, iw * 0.5, ih, leftEx - ew * 0.25, hy - eh / 2, ew * 0.5, eh);
    ctx.drawImage(img, iw * 0.5, 0, iw * 0.5, ih, rightEx - ew * 0.25, hy - eh / 2, ew * 0.5, eh);
  } else if (accId === 'strawberry_bag') {
    const bx = padX + (anchors.chest[0] - 0.14) * w;
    const by = padTop + (anchors.chest[1] + 0.06) * h;
    const bw = h * 0.175;
    const bh = bw / aspect;
    ctx.drawImage(img, bx - bw / 2, by - bh / 2, bw, bh);
  } else {
    // Lapel pins / brooches / charms
    const px = padX + (anchors.chest[0] + (anchors.hasRays ? 0.05 : 0.075)) * w;
    const py = padTop + (anchors.neckY + 0.09) * h;
    const pw = h * 0.12;
    const ph = pw / aspect;
    ctx.drawImage(img, px - pw / 2, py - ph / 2, pw, ph);
  }
  ctx.restore();
  return true;
}

/**
 * Draws the 4 bonus hair styles ('side_swept', 'twin_buns_braid', 'bob_waves', 'wolf_cut')
 * strictly behind head/body in cel-shaded Visual Bible style (0 gradients, separate paths).
 */
export function drawExtraHairStyle(
  ctx: CanvasRenderingContext2D,
  style: string,
  hairColor: string,
  shadow: string
): boolean {
  switch (style) {
    case 'side_swept': {
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.moveTo(28, -10);
      ctx.bezierCurveTo(54, 6, 52, 42, 36, 58);
      ctx.quadraticCurveTo(24, 52, 22, 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = hairColor;
      ctx.beginPath();
      ctx.ellipse(-34, 8, 12, 22, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      return true;
    }
    case 'twin_buns_braid': {
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.scale(dir, 1);
        ctx.fillStyle = hairColor;
        ctx.beginPath();
        ctx.arc(34, -30, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Hanging braid tail
        ctx.fillStyle = shadow;
        ctx.beginPath();
        ctx.ellipse(42, 4, 8, 13, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = hairColor;
        ctx.beginPath();
        ctx.ellipse(44, 22, 7.5, 11, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F472B6';
        ctx.beginPath();
        ctx.arc(24, -20, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      return true;
    }
    case 'bob_waves': {
      for (const dir of [-1, 1]) {
        ctx.fillStyle = hairColor;
        ctx.beginPath();
        ctx.ellipse(dir * 34, 14, 15, 22, dir * -0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.beginPath();
      ctx.ellipse(-36, 8, 5, 10, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(36, 8, 5, 10, -0.15, 0, Math.PI * 2);
      ctx.fill();
      return true;
    }
    case 'wolf_cut': {
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.scale(dir, 1);
        ctx.fillStyle = shadow;
        ctx.beginPath();
        ctx.moveTo(28, -4);
        ctx.lineTo(54, 14);
        ctx.lineTo(42, 24);
        ctx.lineTo(56, 42);
        ctx.lineTo(36, 48);
        ctx.lineTo(42, 62);
        ctx.lineTo(22, 46);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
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
 * cleanly without gradients or multi-curve strokes.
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
    for (const ex of [leftX, rightX]) {
      ctx.fillStyle = '#22D3EE';
      ctx.beginPath();
      ctx.arc(ex, cy + 1.5 * unit, 6.2 * unit, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 2 * unit, cy - 3 * unit, 2.4 * unit, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + 2.5 * unit, cy + 3 * unit, 1.4 * unit, 0, Math.PI * 2);
      ctx.fill();
    }
    return true;
  }

  if (eyeStyle === 'sleepy_cute') {
    for (const ex of [leftX, rightX]) {
      ctx.fillStyle = faceSkinHex;
      ctx.beginPath();
      ctx.ellipse(ex, cy - 2 * unit, eyeRx * 1.05, eyeRy * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 4 * unit;
      ctx.beginPath();
      ctx.moveTo(ex - 8.5 * unit, cy + 1 * unit);
      ctx.quadraticCurveTo(ex, cy + 4.5 * unit, ex + 8.5 * unit, cy + 1 * unit);
      ctx.stroke();
    }
    return true;
  }

  if (eyeStyle === 'cat_eyes') {
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 3.2 * unit;
    for (const [ex, dir] of [
      [leftX, -1],
      [rightX, 1]
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(ex + dir * 7 * unit, cy - 5 * unit);
      ctx.lineTo(ex + dir * 15 * unit, cy - 11 * unit);
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(ex, cy + 0.5 * unit, 2.5 * unit, 5.2 * unit, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return true;
  }

  if (eyeStyle === 'blush_crescent') {
    for (const ex of [leftX, rightX]) {
      ctx.fillStyle = faceSkinHex;
      ctx.beginPath();
      ctx.ellipse(ex, cy + 0.5 * unit, eyeRx * 1.06, eyeRy * 1.06, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 4.2 * unit;
      ctx.beginPath();
      ctx.arc(ex, cy + 3 * unit, 8.5 * unit, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
      ctx.beginPath();
      ctx.ellipse(ex, cy + 9 * unit, 6 * unit, 2.8 * unit, 0, 0, Math.PI * 2);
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
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-aw * 0.62, -ah * 0.56, aw * 1.24, ah * 1.15, 6 * unit);
    ctx.clip();
    ctx.fillStyle = 'rgba(167, 139, 250, 0.28)';
    for (let x = -aw * 0.6; x < aw * 0.65; x += aw * 0.34) {
      ctx.fillRect(x, -ah * 0.6, aw * 0.16, ah * 1.25);
    }
    ctx.fillStyle = 'rgba(244, 114, 182, 0.24)';
    for (let y = -ah * 0.54; y < ah * 0.62; y += ah * 0.34) {
      ctx.fillRect(-aw * 0.65, y, aw * 1.3, ah * 0.16);
    }
    ctx.restore();
    return true;
  }

  if (pattern === 'polka_gold') {
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 1.4 * unit;
    for (const [dx, dy] of [
      [-0.3, -0.28],
      [0.3, -0.24],
      [0, 0.06],
      [-0.28, 0.34],
      [0.28, 0.32]
    ]) {
      ctx.beginPath();
      ctx.arc(dx * aw, dy * ah, 4.2 * unit, 0, Math.PI * 2);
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
      [-0.28, -0.22, -0.4],
      [0.24, -0.1, 0.5],
      [-0.12, 0.22, 0.2],
      [0.26, 0.3, -0.3]
    ]) {
      ctx.save();
      ctx.translate(dx * aw, dy * ah);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.6 * unit, 2.8 * unit, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    return true;
  }

  if (pattern === 'paw_prints') {
    ctx.fillStyle = '#9A3412';
    for (const [dx, dy] of [
      [-0.24, -0.18],
      [0.22, 0.2]
    ]) {
      const px = dx * aw;
      const py = dy * ah;
      ctx.beginPath();
      ctx.ellipse(px, py + 2 * unit, 4.5 * unit, 3.6 * unit, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const [tx, ty] of [
        [-4, -3],
        [0, -4.5],
        [4, -3]
      ]) {
        ctx.beginPath();
        ctx.arc(px + tx * unit, py + ty * unit, 1.7 * unit, 0, Math.PI * 2);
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

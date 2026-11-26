import { ItemId } from '../core/types';
import { INGREDIENTS } from '../data/ingredients';
import { VISUAL_BIBLE } from '../data/palette';
import { sprites } from './spriteLoader';

export interface PorcelainPlateOptions {
  dirty?: boolean;
  warmGlow?: boolean;
}

interface PlateStamp {
  canvas: HTMLCanvasElement;
  logicalW: number;
  logicalH: number;
  anchorX: number;
  anchorY: number;
}

const PLATE_STAMP_SCALE = 2;
const MAX_PLATE_STAMPS = 48;
const plateStampCache = new Map<string, PlateStamp>();

const DIRTY_CRUMBS: readonly [number, number, number, string][] = [
  [-0.02, -0.22, 0.11, '#C7863B'],
  [0.14, 0.3, 0.095, '#8F5022'],
  [-0.48, -0.1, 0.085, '#D49A48'],
  [0.46, 0.18, 0.08, '#9A5B27'],
  [0.04, 0.05, 0.075, '#4A9C48'],
  [-0.14, -0.02, 0.065, '#3E8B3D']
];

const COFFEE_BEAN_OFFSETS: readonly [number, number, number][] = [
  [-0.35, 0, -0.3],
  [0.3, -0.1, 0.35],
  [0, 0.32, 0.1]
];

const PEPPERONI_OFFSETS: readonly [number, number][] = [
  [-0.35, -0.15],
  [0.32, -0.1],
  [0, 0.28]
];

const PIZZA_TOPPING_OFFSETS: readonly [number, number][] = [
  [-0.3, -0.08],
  [0.25, -0.1],
  [0, 0.14]
];

function renderPorcelainPlateVector(
  ctx: CanvasRenderingContext2D,
  safeRx: number,
  safeRy: number,
  dirty: boolean,
  warmGlow: boolean
): void {
  const outlineW = Math.max(1.5, Math.min(2.9, safeRx * 0.13));
  const rimDepth = Math.max(2.1, safeRy * 0.3);

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Optional warm amber heat-lamp halo underneath when placed on heated pass
  if (warmGlow) {
    ctx.save();
    ctx.scale(1, safeRy / safeRx);
    const halo = ctx.createRadialGradient(0, 0, safeRx * 0.3, 0, 0, safeRx * 1.5);
    halo.addColorStop(0, 'rgba(255, 210, 88, 0.52)');
    halo.addColorStop(0.55, 'rgba(251, 146, 60, 0.24)');
    halo.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, safeRx * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 1. Deeper 3-tier feathered grounded contact shadow
  ctx.fillStyle = 'rgba(43, 27, 23, 0.08)';
  ctx.beginPath();
  ctx.ellipse(0, rimDepth + safeRy * 0.24, safeRx * 1.18, safeRy * 1.04, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(43, 27, 23, 0.13)';
  ctx.beginPath();
  ctx.ellipse(0, rimDepth + safeRy * 0.2, safeRx * 1.08, safeRy * 0.94, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(32, 18, 14, 0.20)';
  ctx.beginPath();
  ctx.ellipse(0, rimDepth + safeRy * 0.14, safeRx * 0.94, safeRy * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Sculpted porcelain base / outer thickness rim (#D4CBC0)
  ctx.fillStyle = '#D8CFC4';
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = outlineW;
  ctx.beginPath();
  ctx.ellipse(0, rimDepth, safeRx * 0.96, safeRy * 0.94, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle underside porcelain shading along bottom-right curve
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, rimDepth, safeRx * 0.93, safeRy * 0.9, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#BFB4A6';
  ctx.beginPath();
  ctx.ellipse(safeRx * 0.18, rimDepth + safeRy * 0.45, safeRx * 0.92, safeRy * 0.68, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Re-stroke lower rim bottom arc so ink stays crisp over shading
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = outlineW;
  ctx.beginPath();
  ctx.ellipse(0, rimDepth, safeRx * 0.96, safeRy * 0.94, 0, 0.06, Math.PI - 0.06);
  ctx.stroke();

  // 3. Bright glossy cream-white top face (#FFFDF8)
  const faceGrad = ctx.createLinearGradient(-safeRx * 0.7, -safeRy, safeRx * 0.7, safeRy);
  faceGrad.addColorStop(0, '#FFFFFF');
  faceGrad.addColorStop(0.55, '#FFFDF8');
  faceGrad.addColorStop(1, '#F1E7DB');

  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, safeRx, safeRy, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm rim glow sheen on porcelain lip when heated
  if (warmGlow) {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.62)';
    ctx.lineWidth = Math.max(1.2, outlineW * 0.85);
    ctx.beginPath();
    ctx.ellipse(0, 0, safeRx * 0.9, safeRy * 0.87, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Thick #2B1B17 rounded outline around plate lip
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = outlineW;
  ctx.beginPath();
  ctx.ellipse(0, 0, safeRx, safeRy, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 4. Inner recessed dish well & ring (#E5DDD0)
  const innerRx = safeRx * 0.7;
  const innerRy = safeRy * 0.64;
  const wellOffsetY = safeRy * 0.03;

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, wellOffsetY, innerRx, innerRy, 0, 0, Math.PI * 2);
  ctx.fillStyle = dirty ? '#F3EAE0' : '#F8F2E8';
  ctx.fill();
  ctx.clip();

  // Soft interior rim shadow along upper concave edge + crisp inner well bevel highlight at bottom-right
  ctx.strokeStyle = '#DFD5C6';
  ctx.lineWidth = Math.max(1.5, safeRy * 0.26);
  ctx.beginPath();
  ctx.ellipse(0, wellOffsetY + safeRy * 0.14, innerRx * 0.98, innerRy * 0.96, 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = Math.max(1.0, safeRy * 0.14);
  ctx.beginPath();
  ctx.ellipse(0, wellOffsetY - safeRy * 0.08, innerRx * 0.94, innerRy * 0.9, 0, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();

  // 5. Dirty smudges & crumbs strictly inside recessed dish well
  if (dirty) {
    // Subtle dull residue wash
    ctx.fillStyle = 'rgba(168, 126, 82, 0.14)';
    ctx.fillRect(-innerRx, -innerRy, innerRx * 2, innerRy * 2);

    // Rich warm brown gravy/sauce smear (left-bottom)
    ctx.fillStyle = 'rgba(161, 92, 34, 0.74)';
    ctx.beginPath();
    ctx.ellipse(-innerRx * 0.26, wellOffsetY + innerRy * 0.16, innerRx * 0.34, innerRy * 0.26, -0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(130, 68, 22, 0.65)';
    ctx.beginPath();
    ctx.ellipse(-innerRx * 0.34, wellOffsetY + innerRy * 0.22, innerRx * 0.18, innerRy * 0.13, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Tomato / ketchup streak (upper-right)
    ctx.fillStyle = 'rgba(214, 62, 48, 0.72)';
    ctx.beginPath();
    ctx.ellipse(innerRx * 0.28, wellOffsetY - innerRy * 0.12, innerRx * 0.24, innerRy * 0.18, 0.32, 0, Math.PI * 2);
    ctx.fill();

    // Curved sauce swipe
    ctx.strokeStyle = 'rgba(180, 106, 44, 0.52)';
    ctx.lineWidth = Math.max(1.2, safeRy * 0.16);
    ctx.beginPath();
    ctx.arc(0, wellOffsetY, innerRx * 0.48, 0.25, 1.45);
    ctx.stroke();

    // Golden crumbs & tiny herb flecks
    for (let i = 0; i < DIRTY_CRUMBS.length; i++) {
      const [fx, fy, fr, col] = DIRTY_CRUMBS[i];
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(innerRx * fx, wellOffsetY + innerRy * fy, Math.max(1.0, safeRy * fr * 1.4), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Crisp inner recessed ring stroke (#E5DDD0 / slightly darker warm stone edge)
  ctx.strokeStyle = '#DDD3C5';
  ctx.lineWidth = Math.max(1.1, outlineW * 0.55);
  ctx.beginPath();
  ctx.ellipse(0, wellOffsetY, innerRx, innerRy, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 6. Crisp glossy white top-left specular crescent & rim glint
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.lineWidth = Math.max(1.4, outlineW * 0.72);
  ctx.beginPath();
  ctx.ellipse(0, 0, safeRx * 0.85, safeRy * 0.82, 0, Math.PI * 1.1, Math.PI * 1.62);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = Math.max(1.0, outlineW * 0.5);
  ctx.beginPath();
  ctx.ellipse(0, 0, safeRx * 0.85, safeRy * 0.82, 0, Math.PI * 0.12, Math.PI * 0.36);
  ctx.stroke();
}

function getOrCreatePlateStamp(
  safeRx: number,
  safeRy: number,
  dirty: boolean,
  warmGlow: boolean
): PlateStamp | null {
  if (typeof document === 'undefined') return null;

  const qRx = Math.round(safeRx * 2) * 0.5;
  const qRy = Math.round(safeRy * 2) * 0.5;
  const key = `${qRx}|${qRy}|${dirty ? 1 : 0}|${warmGlow ? 1 : 0}`;
  const cached = plateStampCache.get(key);
  if (cached) return cached;

  const outlineW = Math.max(1.5, Math.min(2.9, qRx * 0.13));
  const rimDepth = Math.max(2.1, qRy * 0.3);
  const anchorX = Math.ceil(Math.max(warmGlow ? qRx * 1.52 : 0, qRx * 1.08 + outlineW) + 2);
  const anchorY = Math.ceil(Math.max(warmGlow ? qRy * 1.52 : 0, qRy + outlineW) + 2);
  const bottomExt = Math.ceil(Math.max(warmGlow ? qRy * 1.52 : 0, rimDepth + qRy * 1.14 + outlineW) + 2);
  const logicalW = anchorX * 2;
  const logicalH = anchorY + bottomExt;

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(logicalW * PLATE_STAMP_SCALE);
  canvas.height = Math.ceil(logicalH * PLATE_STAMP_SCALE);
  const bCtx = canvas.getContext('2d');
  if (!bCtx) return null;

  bCtx.setTransform(PLATE_STAMP_SCALE, 0, 0, PLATE_STAMP_SCALE, anchorX * PLATE_STAMP_SCALE, anchorY * PLATE_STAMP_SCALE);
  renderPorcelainPlateVector(bCtx, qRx, qRy, dirty, warmGlow);

  if (plateStampCache.size >= MAX_PLATE_STAMPS) {
    const oldestKey = plateStampCache.keys().next().value;
    if (oldestKey !== undefined) {
      const old = plateStampCache.get(oldestKey);
      if (old) {
        old.canvas.width = 0;
        old.canvas.height = 0;
      }
      plateStampCache.delete(oldestKey);
    }
  }

  const stamp: PlateStamp = { canvas, logicalW, logicalH, anchorX, anchorY };
  plateStampCache.set(key, stamp);
  return stamp;
}

/**
 * Studio-grade 2.5D porcelain plate matching the official utensil/serving art style:
 * Warm contact shadow, thick #2B1B17 ink outline, sculpted porcelain base rim (#D4CBC0),
 * glossy cream-white face (#FFFDF8), recessed dish well (#E5DDD0), specular arc highlight,
 * optional heated-pass amber glow, and detailed sauce/crumb smudges when dirty.
 * Cached at 2x into offscreen stamps so hot-loop rendering avoids per-frame clips & gradients.
 */
export function drawPorcelainPlate(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  opts?: PorcelainPlateOptions
): void {
  const dirty = Boolean(opts?.dirty);
  const warmGlow = Boolean(opts?.warmGlow);
  const safeRx = Math.max(4, rx);
  const safeRy = Math.max(2.5, ry);

  const stamp = getOrCreatePlateStamp(safeRx, safeRy, dirty, warmGlow);
  if (stamp) {
    ctx.drawImage(stamp.canvas, cx - stamp.anchorX, cy - stamp.anchorY, stamp.logicalW, stamp.logicalH);
    return;
  }

  ctx.save();
  ctx.translate(cx, cy);
  renderPorcelainPlateVector(ctx, safeRx, safeRy, dirty, warmGlow);
  ctx.restore();
}

function drawIconShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number
): void {
  ctx.fillStyle = 'rgba(43, 27, 23, 0.16)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawIconSpecular(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rot = -0.3
): void {
  ctx.fillStyle = 'rgba(255, 253, 245, 0.8)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fill();
}

function drawTwoToneEllipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rot: number,
  shadowCol: string,
  litCol: string,
  withSpecular = true
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = shadowCol;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = litCol;
  ctx.beginPath();
  ctx.ellipse(-rx * 0.06, -ry * 0.1, rx * 0.86, ry * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();

  if (withSpecular) {
    drawIconSpecular(ctx, -rx * 0.28, -ry * 0.34, rx * 0.26, ry * 0.14, -0.2);
  }

  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws any food/ingredient item consistently:
 * Uses the extracted PNG whenever available, and draws the remaining intermediates
 * with the exact #2B1B17 outline and 2-tone cel-shading from the visual bible.
 */
export function drawItemIcon(
  ctx: CanvasRenderingContext2D,
  itemId: ItemId,
  cx: number,
  cy: number,
  size: number
): void {
  const def = INGREDIENTS[itemId];
  if (def?.spriteKey && sprites.drawContain(ctx, `foods/${def.spriteKey}`, cx, cy, size, size)) {
    return;
  }

  ctx.save();
  ctx.translate(cx, cy);
  const r = size * 0.36;
  const baseLw = Math.max(1.8, size * 0.058);
  ctx.lineWidth = baseLw;
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const drawPlateBase = (dirty = false) => {
    drawPorcelainPlate(ctx, 0, r * 0.24, r * 1.2, r * 0.68, { dirty });
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = baseLw;
  };

  switch (itemId) {
    case 'raw_dough': {
      drawIconShadow(ctx, 0, r * 0.68, r * 0.94, r * 0.28);
      drawTwoToneEllipse(ctx, 0, r * 0.1, r * 0.98, r * 0.72, 0, '#DEB26B', '#FBE4B4', false);
      // Kneaded dough spiral fold & inner 2-tone crease
      ctx.fillStyle = '#D19D52';
      ctx.beginPath();
      ctx.ellipse(-r * 0.08, r * 0.18, r * 0.56, r * 0.34, -0.1, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = '#B87E32';
      ctx.lineWidth = Math.max(1.2, size * 0.036);
      ctx.beginPath();
      ctx.moveTo(-r * 0.44, r * 0.04);
      ctx.quadraticCurveTo(0, r * 0.3, r * 0.38, -r * 0.08);
      ctx.stroke();
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = baseLw;
      // Soft flour dusting & top-left specular highlight
      ctx.fillStyle = 'rgba(255, 253, 245, 0.8)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, -r * 0.22, r * 0.34, r * 0.16, -0.25, 0, Math.PI * 2);
      ctx.arc(r * 0.24, -r * 0.06, r * 0.08, 0, Math.PI * 2);
      ctx.arc(-r * 0.02, r * 0.14, r * 0.06, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'prep_dough': {
      drawIconShadow(ctx, 0, r * 0.56, r * 1.04, r * 0.24);
      // 3D rolled dough disc with deeper underside rim & raised puffy crust edge
      ctx.fillStyle = '#DEB26B';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.18, r * 1.06, r * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F7D794';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.06, r * 1.04, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FEF1CE';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.04, r * 0.78, r * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#D9A75E';
      ctx.lineWidth = Math.max(1.2, size * 0.036);
      ctx.beginPath();
      ctx.ellipse(0, r * 0.06, r * 0.78, r * 0.36, 0, 0.2, Math.PI * 1.75);
      ctx.stroke();
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = baseLw;

      drawIconSpecular(ctx, -r * 0.32, -r * 0.14, r * 0.28, r * 0.1, -0.15);
      break;
    }
    case 'raw_coffee': {
      drawIconShadow(ctx, 0, r * 0.66, r * 0.86, r * 0.22);
      for (let i = 0; i < COFFEE_BEAN_OFFSETS.length; i++) {
        const [ox, oy, ang] = COFFEE_BEAN_OFFSETS[i];
        ctx.save();
        ctx.translate(r * ox, r * oy);
        ctx.rotate(ang);
        ctx.fillStyle = '#4B2410';
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.45, r * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7C4524';
        ctx.beginPath();
        ctx.ellipse(-r * 0.04, -r * 0.05, r * 0.37, r * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#B57348';
        ctx.beginPath();
        ctx.ellipse(-r * 0.14, -r * 0.13, r * 0.16, r * 0.07, -0.2, 0, Math.PI * 2);
        ctx.fill();
        drawIconSpecular(ctx, -r * 0.18, -r * 0.16, r * 0.07, r * 0.035, -0.2);
        ctx.strokeStyle = VISUAL_BIBLE.outline;
        ctx.lineWidth = baseLw * 0.9;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.45, r * 0.32, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Shaded roast crease + subtle inner rim gleam
        ctx.strokeStyle = '#C48358';
        ctx.lineWidth = Math.max(1, size * 0.028);
        ctx.beginPath();
        ctx.moveTo(-r * 0.25, 0.05 * r);
        ctx.quadraticCurveTo(0, r * 0.15, r * 0.25, 0.01 * r);
        ctx.stroke();
        ctx.strokeStyle = VISUAL_BIBLE.outline;
        ctx.lineWidth = baseLw * 0.9;
        ctx.beginPath();
        ctx.moveTo(-r * 0.27, 0.02 * r);
        ctx.quadraticCurveTo(0, r * 0.12, r * 0.27, -0.02 * r);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'raw_milk': {
      drawIconShadow(ctx, 0, r * 0.82, r * 0.56, r * 0.18);
      // Glass milk bottle with 2-tone creamy milk shading & sky-blue label
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.roundRect(-r * 0.48, -r * 0.46, r * 0.96, r * 1.24, [r * 0.32, r * 0.32, 6, 6]);
      ctx.fill();
      ctx.fillStyle = '#FFFDF8';
      ctx.beginPath();
      ctx.roundRect(-r * 0.46, -r * 0.46, r * 0.68, r * 1.18, [r * 0.28, 4, 4, 5]);
      ctx.fill();
      // Creamy milk meniscus inside bottle neck
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.42, r * 0.32, r * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-r * 0.48, -r * 0.46, r * 0.96, r * 1.24, [r * 0.32, r * 0.32, 6, 6]);
      ctx.stroke();

      // Bottle neck & fluted metallic foil cap
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.roundRect(-r * 0.24, -r * 0.72, r * 0.48, r * 0.3, 3);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-r * 0.22, -r * 0.7, r * 0.28, r * 0.24);
      ctx.beginPath();
      ctx.roundRect(-r * 0.24, -r * 0.72, r * 0.48, r * 0.3, 3);
      ctx.stroke();

      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.roundRect(-r * 0.3, -r * 0.82, r * 0.6, r * 0.15, 3);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.roundRect(-r * 0.28, -r * 0.82, r * 0.4, r * 0.1, 2);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-r * 0.3, -r * 0.82, r * 0.6, r * 0.15, 3);
      ctx.stroke();

      // 2-tone sky-blue label band with crisp cream milk-drop emblem
      ctx.fillStyle = '#0284C7';
      ctx.fillRect(-r * 0.46, -r * 0.08, r * 0.92, r * 0.44);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-r * 0.46, -r * 0.08, r * 0.64, r * 0.44);
      ctx.fillStyle = '#FFFDF5';
      ctx.fillRect(-r * 0.44, r * 0.08, r * 0.88, r * 0.11);
      ctx.strokeRect(-r * 0.46, -r * 0.08, r * 0.92, r * 0.44);

      ctx.fillStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(0.8, baseLw * 0.55);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.02);
      ctx.quadraticCurveTo(r * 0.15, r * 0.16, 0, r * 0.28);
      ctx.quadraticCurveTo(-r * 0.15, r * 0.16, 0, -r * 0.02);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = baseLw;

      // Glossy glass specular streak
      ctx.fillStyle = 'rgba(255, 253, 245, 0.88)';
      ctx.beginPath();
      ctx.roundRect(-r * 0.34, -r * 0.35, r * 0.14, r * 0.96, 2.5);
      ctx.fill();
      break;
    }
    case 'raw_strawberry':
    case 'prep_strawberry': {
      drawIconShadow(ctx, 0, r * 0.74, r * 0.7, r * 0.2);
      const count = itemId === 'prep_strawberry' ? 2 : 1;
      for (let i = 0; i < count; i++) {
        ctx.save();
        if (count === 2) ctx.translate(i === 0 ? -r * 0.36 : r * 0.36, i === 0 ? 2 : -2);
        // 2-tone ruby strawberry
        ctx.fillStyle = '#BE123C';
        ctx.beginPath();
        ctx.moveTo(0, r * 0.72);
        ctx.quadraticCurveTo(-r * 0.74, 0, -r * 0.5, -r * 0.48);
        ctx.quadraticCurveTo(0, -r * 0.65, r * 0.5, -r * 0.48);
        ctx.quadraticCurveTo(r * 0.74, 0, 0, r * 0.72);
        ctx.fill();

        if (itemId === 'prep_strawberry') {
          // Sliced heart cross-section
          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.moveTo(-r * 0.04, r * 0.56);
          ctx.quadraticCurveTo(-r * 0.56, -r * 0.02, -r * 0.38, -r * 0.38);
          ctx.quadraticCurveTo(0, -r * 0.52, r * 0.34, -r * 0.34);
          ctx.quadraticCurveTo(r * 0.48, -r * 0.02, -r * 0.04, r * 0.56);
          ctx.fill();
          ctx.fillStyle = '#FECDD3';
          ctx.beginPath();
          ctx.ellipse(0, r * 0.02, r * 0.2, r * 0.28, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#F43F5E';
          ctx.beginPath();
          ctx.moveTo(-r * 0.08, r * 0.6);
          ctx.quadraticCurveTo(-r * 0.68, -r * 0.04, -r * 0.46, -r * 0.46);
          ctx.quadraticCurveTo(0, -r * 0.6, r * 0.34, -r * 0.42);
          ctx.quadraticCurveTo(r * 0.42, 0, -r * 0.08, r * 0.6);
          ctx.fill();
        }

        ctx.strokeStyle = VISUAL_BIBLE.outline;
        ctx.beginPath();
        ctx.moveTo(0, r * 0.72);
        ctx.quadraticCurveTo(-r * 0.74, 0, -r * 0.5, -r * 0.48);
        ctx.quadraticCurveTo(0, -r * 0.65, r * 0.5, -r * 0.48);
        ctx.quadraticCurveTo(r * 0.74, 0, 0, r * 0.72);
        ctx.stroke();

        // Delicate golden seeds
        ctx.fillStyle = '#FDE047';
        for (const [sx, sy] of [
          [-0.22, -0.14],
          [0.18, -0.12],
          [-0.08, 0.14],
          [0.14, 0.22],
          [-0.24, 0.24]
        ]) {
          ctx.beginPath();
          ctx.arc(r * sx, r * sy, Math.max(1, r * 0.055), 0, Math.PI * 2);
          ctx.fill();
        }

        // 2-tone leafy green calyx
        ctx.fillStyle = '#15803D';
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.48, r * 0.42, r * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4ADE80';
        ctx.beginPath();
        ctx.ellipse(-r * 0.06, -r * 0.52, r * 0.32, r * 0.1, -0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.48, r * 0.42, r * 0.16, 0, 0, Math.PI * 2);
        ctx.stroke();

        drawIconSpecular(ctx, -r * 0.22, -r * 0.24, r * 0.12, r * 0.06, -0.45);
        ctx.restore();
      }
      break;
    }
    case 'raw_chocolate': {
      drawIconShadow(ctx, 0, r * 0.68, r * 0.88, r * 0.22);
      // 3D beveled chocolate bar with 6 sculpted cel-shaded squares + folded foil wrapper on right
      ctx.fillStyle = '#3E1B0A';
      ctx.beginPath();
      ctx.roundRect(-r * 0.86, -r * 0.56, r * 1.72, r * 1.14, 5);
      ctx.fill();
      ctx.fillStyle = '#6B371A';
      ctx.beginPath();
      ctx.roundRect(-r * 0.82, -r * 0.54, r * 1.6, r * 0.98, 4);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-r * 0.86, -r * 0.56, r * 1.72, r * 1.14, 5);
      ctx.stroke();

      // 3x2 recessed grid seams
      ctx.strokeStyle = '#361606';
      ctx.lineWidth = Math.max(1.4, size * 0.042);
      ctx.beginPath();
      ctx.moveTo(-r * 0.28, -r * 0.54);
      ctx.lineTo(-r * 0.28, r * 0.54);
      ctx.moveTo(r * 0.24, -r * 0.54);
      ctx.lineTo(r * 0.24, r * 0.54);
      ctx.moveTo(-r * 0.84, -r * 0.02);
      ctx.lineTo(r * 0.84, -r * 0.02);
      ctx.stroke();

      // 2-tone lit upper bevels on 6 squares + glossy specular dots
      ctx.fillStyle = '#8D502D';
      for (const sy of [-0.46, 0.06]) {
        for (const sx of [-0.76, -0.2, 0.32]) {
          ctx.beginPath();
          ctx.roundRect(r * sx, r * sy, r * 0.4, r * 0.34, 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = 'rgba(255, 245, 232, 0.52)';
      for (const sx of [-0.68, -0.13]) {
        ctx.fillRect(r * sx, -r * 0.42, r * 0.22, r * 0.09);
      }

      // Folded silver-gold foil corner wrapper on right flank
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = baseLw;
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.moveTo(r * 0.34, -r * 0.56);
      ctx.lineTo(r * 0.86, -r * 0.56);
      ctx.lineTo(r * 0.86, r * 0.58);
      ctx.lineTo(r * 0.16, r * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(r * 0.38, -r * 0.54);
      ctx.lineTo(r * 0.84, -r * 0.54);
      ctx.lineTo(r * 0.84, r * 0.44);
      ctx.lineTo(r * 0.2, r * 0.44);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.34, -r * 0.56);
      ctx.lineTo(r * 0.86, -r * 0.56);
      ctx.lineTo(r * 0.86, r * 0.58);
      ctx.lineTo(r * 0.16, r * 0.58);
      ctx.closePath();
      ctx.stroke();

      // Folded metallic foil peel-back flap
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.moveTo(r * 0.34, -r * 0.56);
      ctx.lineTo(r * 0.56, -r * 0.12);
      ctx.lineTo(r * 0.16, r * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(r * 0.34, -r * 0.52);
      ctx.lineTo(r * 0.48, -r * 0.12);
      ctx.lineTo(r * 0.2, r * 0.46);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.34, -r * 0.56);
      ctx.lineTo(r * 0.56, -r * 0.12);
      ctx.lineTo(r * 0.16, r * 0.58);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'raw_cheese': {
      drawIconShadow(ctx, 0, r * 0.62, r * 0.9, r * 0.22);
      // 3D Swiss cheese wedge: 2-tone cheddar side face + 2-tone golden top face
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.moveTo(-r * 0.88, r * 0.08);
      ctx.lineTo(r * 0.84, r * 0.14);
      ctx.lineTo(r * 0.84, r * 0.54);
      ctx.lineTo(-r * 0.88, r * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-r * 0.86, r * 0.09);
      ctx.lineTo(r * 0.46, r * 0.13);
      ctx.lineTo(r * 0.46, r * 0.49);
      ctx.lineTo(-r * 0.86, r * 0.44);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r * 0.88, r * 0.08);
      ctx.lineTo(r * 0.84, r * 0.14);
      ctx.lineTo(r * 0.84, r * 0.54);
      ctx.lineTo(-r * 0.88, r * 0.48);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.moveTo(-r * 0.88, r * 0.08);
      ctx.lineTo(r * 0.84, r * 0.14);
      ctx.lineTo(r * 0.18, -r * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.moveTo(-r * 0.82, r * 0.06);
      ctx.lineTo(r * 0.42, r * 0.04);
      ctx.lineTo(r * 0.15, -r * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r * 0.88, r * 0.08);
      ctx.lineTo(r * 0.84, r * 0.14);
      ctx.lineTo(r * 0.18, -r * 0.62);
      ctx.closePath();
      ctx.stroke();

      // 3D shaded cheese holes (deep rim + warm sunlit wall)
      for (const [hx, hy, hr] of [
        [-0.08, -0.14, 0.14],
        [0.32, -0.02, 0.11],
        [-0.36, 0.26, 0.11],
        [0.24, 0.32, 0.13]
      ]) {
        ctx.fillStyle = '#B45309';
        ctx.beginPath();
        ctx.arc(r * hx, r * hy, r * hr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#EAB308';
        ctx.beginPath();
        ctx.arc(r * hx + r * 0.025, r * hy + r * 0.025, r * hr * 0.68, 0, Math.PI * 2);
        ctx.fill();
      }
      drawIconSpecular(ctx, -r * 0.22, -r * 0.24, r * 0.24, r * 0.075, -0.58);
      break;
    }
    case 'raw_pepperoni': {
      drawIconShadow(ctx, 0, r * 0.62, r * 0.86, r * 0.24);
      for (let i = 0; i < PEPPERONI_OFFSETS.length; i++) {
        const dx = r * PEPPERONI_OFFSETS[i][0];
        const dy = r * PEPPERONI_OFFSETS[i][1];
        drawTwoToneEllipse(ctx, dx, dy, r * 0.46, r * 0.34, 0, '#992519', '#DC3E2B', false);
        ctx.fillStyle = '#FCA5A5';
        ctx.beginPath();
        ctx.arc(dx - r * 0.14, dy - r * 0.03, r * 0.075, 0, Math.PI * 2);
        ctx.arc(dx + r * 0.14, dy + r * 0.07, r * 0.065, 0, Math.PI * 2);
        ctx.arc(dx + r * 0.02, dy - r * 0.14, r * 0.055, 0, Math.PI * 2);
        ctx.fill();
        drawIconSpecular(ctx, dx - r * 0.15, dy - r * 0.15, r * 0.12, r * 0.05, -0.2);
      }
      break;
    }
    case 'raw_fruit': {
      drawIconShadow(ctx, 0, r * 0.68, r * 0.88, r * 0.22);
      // 2-tone lemon/mango & tangerine + blushing cheek & 2-tone mint leaf
      drawTwoToneEllipse(ctx, -r * 0.28, r * 0.08, r * 0.52, r * 0.48, -0.15, '#CA8A04', '#FDE047');
      drawTwoToneEllipse(ctx, r * 0.34, r * 0.15, r * 0.48, r * 0.46, 0.1, '#C2410C', '#FB923C');
      ctx.fillStyle = '#FDBA74';
      ctx.beginPath();
      ctx.arc(r * 0.24, r * 0.02, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      drawTwoToneEllipse(ctx, 0, -r * 0.48, r * 0.3, r * 0.15, 0.28, '#15803D', '#4ADE80', false);
      break;
    }
    case 'raw_fish':
    case 'prep_fish': {
      if (itemId === 'prep_fish') {
        drawPlateBase();
        // Two plump 2-tone cel-shaded coral fish fillets with marbling & lemon wedge
        drawTwoToneEllipse(ctx, -r * 0.2, r * 0.06, r * 0.54, r * 0.26, -0.2, '#EA580C', '#FDBA74');
        drawTwoToneEllipse(ctx, r * 0.22, -r * 0.08, r * 0.5, r * 0.24, 0.16, '#EA580C', '#FB923C');
        ctx.strokeStyle = '#FFF7ED';
        ctx.lineWidth = Math.max(1.2, size * 0.036);
        ctx.beginPath();
        ctx.moveTo(-r * 0.42, r * 0.04);
        ctx.lineTo(0, r * 0.12);
        ctx.moveTo(0, -r * 0.12);
        ctx.lineTo(r * 0.42, -r * 0.04);
        ctx.stroke();
        ctx.strokeStyle = VISUAL_BIBLE.outline;
        ctx.lineWidth = baseLw;
        drawTwoToneEllipse(ctx, r * 0.56, r * 0.2, r * 0.22, r * 0.13, 0.3, '#CA8A04', '#FEF08A', false);
      } else {
        drawIconShadow(ctx, 0, r * 0.58, r * 0.94, r * 0.22);
        // Forked tail fin in 2 tones
        ctx.fillStyle = '#1D4ED8';
        ctx.beginPath();
        ctx.moveTo(r * 0.62, 0);
        ctx.lineTo(r * 1.06, -r * 0.38);
        ctx.lineTo(r * 0.94, 0);
        ctx.lineTo(r * 1.06, r * 0.38);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#60A5FA';
        ctx.beginPath();
        ctx.moveTo(r * 0.65, -r * 0.02);
        ctx.lineTo(r * 1.0, -r * 0.31);
        ctx.lineTo(r * 0.9, -r * 0.02);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(r * 0.62, 0);
        ctx.lineTo(r * 1.06, -r * 0.38);
        ctx.lineTo(r * 0.94, 0);
        ctx.lineTo(r * 1.06, r * 0.38);
        ctx.closePath();
        ctx.stroke();

        // Dorsal fin in 2 tones
        ctx.fillStyle = '#2563EB';
        ctx.beginPath();
        ctx.moveTo(-r * 0.22, -r * 0.4);
        ctx.quadraticCurveTo(r * 0.05, -r * 0.72, r * 0.28, -r * 0.36);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 2-tone silver-blue body
        drawTwoToneEllipse(ctx, -r * 0.1, 0, r * 0.84, r * 0.44, 0, '#2563EB', '#93C5FD', false);
        // Bright silver-white belly highlight & dorsal glint
        ctx.fillStyle = '#EFF6FF';
        ctx.beginPath();
        ctx.ellipse(-r * 0.14, r * 0.16, r * 0.52, r * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
        drawIconSpecular(ctx, -r * 0.24, -r * 0.2, r * 0.32, r * 0.08, -0.08);

        // Subtle curved scale arcs
        ctx.strokeStyle = 'rgba(37, 99, 235, 0.45)';
        ctx.lineWidth = Math.max(1.1, size * 0.032);
        for (const sx of [-0.14, 0.08, 0.3]) {
          ctx.beginPath();
          ctx.arc(r * sx, -r * 0.02, r * 0.13, -0.7, 0.7);
          ctx.stroke();
        }

        // Pectoral fin + gill arc & crisp eye
        ctx.strokeStyle = VISUAL_BIBLE.outline;
        ctx.lineWidth = Math.max(1.3, size * 0.04);
        ctx.fillStyle = '#60A5FA';
        ctx.beginPath();
        ctx.ellipse(-r * 0.16, r * 0.16, r * 0.18, r * 0.09, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(-r * 0.36, 0, r * 0.22, -0.8, 0.8);
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-r * 0.56, -r * 0.08, r * 0.13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = VISUAL_BIBLE.outline;
        ctx.beginPath();
        ctx.arc(-r * 0.58, -r * 0.08, r * 0.065, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'raw_shrimp': {
      drawIconShadow(ctx, 0, r * 0.7, r * 0.72, r * 0.2);
      // 2-tone coral shrimp with segment lines & fanned tail
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0.38, Math.PI * 1.72);
      ctx.arc(0, 0, r * 0.34, Math.PI * 1.72, 0.38, true);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.arc(-r * 0.04, -r * 0.05, r * 0.64, 0.42, Math.PI * 1.68);
      ctx.arc(-r * 0.04, -r * 0.05, r * 0.36, Math.PI * 1.68, 0.42, true);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0.38, Math.PI * 1.72);
      ctx.arc(0, 0, r * 0.34, Math.PI * 1.72, 0.38, true);
      ctx.closePath();
      ctx.stroke();

      // Shell segment creases, fanned tailfin & specular
      ctx.strokeStyle = '#9F1239';
      ctx.lineWidth = Math.max(1.2, size * 0.036);
      for (const ang of [1.1, 2.2, 3.3, 4.3]) {
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * r * 0.36, Math.sin(ang) * r * 0.36);
        ctx.lineTo(Math.cos(ang) * r * 0.68, Math.sin(ang) * r * 0.68);
        ctx.stroke();
      }
      // Fanned tail fin
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = baseLw * 0.9;
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.moveTo(r * 0.38, -r * 0.44);
      ctx.lineTo(r * 0.68, -r * 0.68);
      ctx.lineTo(r * 0.72, -r * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Tiny eye dot
      ctx.fillStyle = VISUAL_BIBLE.outline;
      ctx.beginPath();
      ctx.arc(r * 0.52, r * 0.24, Math.max(1, r * 0.065), 0, Math.PI * 2);
      ctx.fill();
      drawIconSpecular(ctx, -r * 0.42, -r * 0.22, r * 0.14, r * 0.06, -0.9);
      break;
    }
    case 'baked_donut':
    case 'baked_cake': {
      drawIconShadow(ctx, 0, r * 0.64, r * 0.86, r * 0.22);
      drawTwoToneEllipse(ctx, 0, r * 0.08, r * 0.88, r * 0.62, 0, '#C27830', '#F4B86A', false);
      if (itemId === 'baked_donut') {
        // Glossy pink icing glaze + crisp specular + festive sprinkles
        drawTwoToneEllipse(ctx, 0, r * 0.02, r * 0.78, r * 0.5, 0, '#EC4899', '#F9A8D4', false);
        drawIconSpecular(ctx, -r * 0.34, -r * 0.18, r * 0.2, r * 0.07, -0.3);
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(-r * 0.44, r * 0.02, r * 0.14, r * 0.06);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(r * 0.28, -r * 0.1, r * 0.14, r * 0.06);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(r * 0.24, r * 0.16, r * 0.14, r * 0.06);
        ctx.fillStyle = '#FFFDF5';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.04, r * 0.26, r * 0.17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Cream frosting crown + dome line + strawberry garnish
        drawTwoToneEllipse(ctx, 0, -r * 0.1, r * 0.72, r * 0.34, 0, '#E2D6C3', '#FFFDF8', false);
        ctx.strokeStyle = '#B45309';
        ctx.lineWidth = Math.max(1.2, size * 0.036);
        ctx.beginPath();
        ctx.ellipse(0, r * 0.08, r * 0.66, r * 0.36, 0, 0.2, Math.PI - 0.2);
        ctx.stroke();
        ctx.strokeStyle = VISUAL_BIBLE.outline;
        ctx.lineWidth = baseLw;
        drawTwoToneEllipse(ctx, 0, -r * 0.22, r * 0.22, r * 0.18, 0, '#BE123C', '#FB7185');
      }
      break;
    }
    case 'raw_pizza_margherita':
    case 'raw_pizza_pepperoni':
    case 'raw_pizza_veggie':
    case 'raw_calzone': {
      drawIconShadow(ctx, 0, r * 0.66, r * 0.94, r * 0.24);
      if (itemId === 'raw_calzone') {
        ctx.fillStyle = '#DEB26B';
        ctx.beginPath();
        ctx.arc(0, r * 0.24, r * 0.94, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FAE3B4';
        ctx.beginPath();
        ctx.arc(-r * 0.05, r * 0.18, r * 0.82, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, r * 0.24, r * 0.94, Math.PI, 0);
        ctx.closePath();
        ctx.stroke();
        drawIconSpecular(ctx, -r * 0.28, -r * 0.28, r * 0.24, r * 0.08, -0.4);
      } else {
        drawTwoToneEllipse(ctx, 0, r * 0.08, r * 1.0, r * 0.68, 0, '#DEB26B', '#FAE3B4', false);
        drawTwoToneEllipse(ctx, 0, r * 0.08, r * 0.78, r * 0.5, 0, '#B91C1C', '#EF4444', false);
        const topCol = itemId === 'raw_pizza_veggie' ? '#22C55E' : itemId === 'raw_pizza_pepperoni' ? '#991B1B' : '#FEF08A';
        ctx.fillStyle = topCol;
        for (const [tx, ty] of [
          [-0.3, -0.04],
          [0.28, 0.04],
          [0, 0.22]
        ]) {
          ctx.beginPath();
          ctx.arc(r * tx, r * ty, r * 0.14, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        drawIconSpecular(ctx, -r * 0.26, -r * 0.14, r * 0.18, r * 0.06, -0.2);
      }
      break;
    }
    case 'dish_pizza_pepperoni':
    case 'dish_pizza_veggie':
    case 'dish_calzone': {
      drawPlateBase();
      if (itemId === 'dish_calzone') {
        ctx.fillStyle = '#C27428';
        ctx.beginPath();
        ctx.arc(0, r * 0.24, r * 0.9, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#F2AC57';
        ctx.beginPath();
        ctx.arc(-r * 0.04, r * 0.18, r * 0.78, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, r * 0.24, r * 0.9, Math.PI, 0);
        ctx.closePath();
        ctx.stroke();
        drawIconSpecular(ctx, -r * 0.26, -r * 0.26, r * 0.22, r * 0.08, -0.4);
      } else {
        drawTwoToneEllipse(ctx, 0, 0, r * 0.92, r * 0.6, 0, '#C27428', '#F2AC57', false);
        drawTwoToneEllipse(ctx, 0, 0, r * 0.78, r * 0.49, 0, '#B91C1C', '#EF4444', false);
        drawTwoToneEllipse(ctx, 0, 0, r * 0.7, r * 0.42, 0, '#EAB308', '#FEF08A', false);
        const isPep = itemId === 'dish_pizza_pepperoni';
        for (let i = 0; i < PIZZA_TOPPING_OFFSETS.length; i++) {
          const dx = r * PIZZA_TOPPING_OFFSETS[i][0];
          const dy = r * PIZZA_TOPPING_OFFSETS[i][1];
          drawTwoToneEllipse(
            ctx,
            dx,
            dy,
            r * 0.16,
            r * 0.12,
            0,
            isPep ? '#991B1B' : '#15803D',
            isPep ? '#EF4444' : '#4ADE80',
            false
          );
        }
        drawIconSpecular(ctx, -r * 0.28, -r * 0.2, r * 0.18, r * 0.06, -0.2);
      }
      break;
    }
    case 'dish_fish':
    case 'dish_shrimp':
    case 'dish_beach_platter': {
      drawPlateBase();
      drawTwoToneEllipse(
        ctx,
        -r * 0.12,
        0,
        r * 0.68,
        r * 0.36,
        -0.08,
        itemId === 'dish_shrimp' ? '#E11D48' : '#B45309',
        itemId === 'dish_shrimp' ? '#FB7185' : '#F59E0B'
      );
      drawTwoToneEllipse(ctx, r * 0.45, r * 0.1, r * 0.25, r * 0.2, 0.2, '#15803D', '#4ADE80', false);
      if (itemId === 'dish_beach_platter') {
        ctx.fillStyle = '#EAB308';
        ctx.beginPath();
        ctx.roundRect(r * 0.35, -r * 0.58, r * 0.34, r * 0.56, 4);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(r * 0.37, -r * 0.55, r * 0.2, r * 0.48);
        ctx.beginPath();
        ctx.roundRect(r * 0.35, -r * 0.58, r * 0.34, r * 0.56, 4);
        ctx.stroke();
      }
      break;
    }
    case 'dish_combo': {
      drawPlateBase();
      // Checkered diner wax paper liner
      ctx.fillStyle = '#FFFDF5';
      ctx.beginPath();
      ctx.roundRect(-r * 0.8, -r * 0.42, r * 1.6, r * 0.72, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      for (const [cx, cy] of [
        [-0.55, -0.26],
        [-0.18, -0.26],
        [0.18, -0.26],
        [0.55, -0.26],
        [-0.36, -0.02],
        [0.02, -0.02],
        [0.38, -0.02]
      ] as const) {
        ctx.fillRect(r * cx - r * 0.09, r * cy - r * 0.06, r * 0.18, r * 0.12);
      }

      // Crispy golden fries bundle on right
      const comboFries: readonly [number, number, number][] = [
        [0.24, -0.44, -0.14],
        [0.42, -0.48, 0.03],
        [0.58, -0.42, 0.18],
        [0.33, -0.28, -0.04],
        [0.5, -0.26, 0.1]
      ];
      for (let i = 0; i < comboFries.length; i++) {
        const [fx, fy, ang] = comboFries[i];
        ctx.save();
        ctx.translate(r * fx, r * fy);
        ctx.rotate(ang);
        ctx.fillStyle = i % 2 === 0 ? '#FACC15' : '#F59E0B';
        ctx.beginPath();
        ctx.roundRect(-r * 0.07, -r * 0.06, r * 0.14, r * 0.48, 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      // Red fry cup
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.roundRect(r * 0.18, -r * 0.14, r * 0.48, r * 0.36, 3);
      ctx.fill();
      ctx.stroke();

      // Cel-shaded cheeseburger on left
      ctx.fillStyle = '#C4792B';
      ctx.beginPath();
      ctx.roundRect(-r * 0.68, r * 0.06, r * 0.72, r * 0.18, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.roundRect(-r * 0.72, -r * 0.02, r * 0.8, r * 0.1, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6D3418';
      ctx.beginPath();
      ctx.roundRect(-r * 0.7, -r * 0.14, r * 0.76, r * 0.14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-r * 0.66, -r * 0.14);
      ctx.lineTo(r * 0.02, -r * 0.14);
      ctx.lineTo(-r * 0.12, -r * 0.02);
      ctx.lineTo(-r * 0.46, -r * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E59A42';
      ctx.beginPath();
      ctx.arc(-r * 0.32, -r * 0.14, r * 0.37, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FCE1A6';
      ctx.beginPath();
      ctx.ellipse(-r * 0.42, -r * 0.34, r * 0.14, r * 0.05, -0.25, 0, Math.PI * 2);
      ctx.fill();

      // Ketchup ramekin cup in front
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.ellipse(r * 0.08, r * 0.25, r * 0.2, r * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.ellipse(r * 0.08, r * 0.23, r * 0.14, r * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FCA5A5';
      ctx.beginPath();
      ctx.arc(r * 0.04, r * 0.21, r * 0.04, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'dish_double_burger': {
      drawPlateBase();
      // 2-tone bottom toasted bun
      ctx.fillStyle = '#C4792B';
      ctx.beginPath();
      ctx.roundRect(-r * 0.72, r * 0.16, r * 1.44, r * 0.3, r * 0.14);
      ctx.fill();
      ctx.fillStyle = '#E59A42';
      ctx.beginPath();
      ctx.roundRect(-r * 0.7, r * 0.16, r * 1.18, r * 0.2, r * 0.1);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-r * 0.72, r * 0.16, r * 1.44, r * 0.3, r * 0.14);
      ctx.stroke();
      // 2-tone crisp ruffled lettuce (isolated subpaths to avoid cross-lobe stroke lines)
      ctx.fillStyle = '#15803D';
      for (const [lx, ly, lrx, lry, lrot] of [
        [-r * 0.36, r * 0.12, r * 0.36, r * 0.15, -0.1],
        [r * 0.36, r * 0.12, r * 0.36, r * 0.15, 0.1],
        [0, r * 0.15, r * 0.42, r * 0.15, 0]
      ] as const) {
        ctx.beginPath();
        ctx.ellipse(lx, ly, lrx, lry, lrot, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#4ADE80';
      for (const [lx, ly, lrx, lry, lrot] of [
        [-r * 0.38, r * 0.1, r * 0.24, r * 0.08, -0.1],
        [-r * 0.04, r * 0.12, r * 0.28, r * 0.08, 0]
      ] as const) {
        ctx.beginPath();
        ctx.ellipse(lx, ly, lrx, lry, lrot, 0, Math.PI * 2);
        ctx.fill();
      }
      // 2-tone lower patty
      ctx.fillStyle = '#532610';
      ctx.beginPath();
      ctx.roundRect(-r * 0.74, -r * 0.04, r * 1.48, r * 0.22, r * 0.1);
      ctx.fill();
      ctx.fillStyle = '#7C3E1D';
      ctx.beginPath();
      ctx.roundRect(-r * 0.72, -r * 0.04, r * 1.24, r * 0.14, r * 0.07);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-r * 0.74, -r * 0.04, r * 1.48, r * 0.22, r * 0.1);
      ctx.stroke();
      // Melted cheddar slice #1
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, -r * 0.04);
      ctx.lineTo(r * 0.7, -r * 0.04);
      ctx.lineTo(r * 0.38, r * 0.12);
      ctx.lineTo(0, -r * 0.01);
      ctx.lineTo(-r * 0.4, r * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 2-tone fresh tomato layer
      ctx.fillStyle = '#B91C1C';
      ctx.beginPath();
      ctx.roundRect(-r * 0.68, -r * 0.16, r * 1.36, r * 0.14, r * 0.07);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.roundRect(-r * 0.66, -r * 0.16, r * 1.12, r * 0.09, r * 0.05);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-r * 0.68, -r * 0.16, r * 1.36, r * 0.14, r * 0.07);
      ctx.stroke();
      // 2-tone upper patty
      ctx.fillStyle = '#5B2A12';
      ctx.beginPath();
      ctx.roundRect(-r * 0.74, -r * 0.35, r * 1.48, r * 0.22, r * 0.1);
      ctx.fill();
      ctx.fillStyle = '#8F4822';
      ctx.beginPath();
      ctx.roundRect(-r * 0.72, -r * 0.35, r * 1.24, r * 0.13, r * 0.07);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-r * 0.74, -r * 0.35, r * 1.48, r * 0.22, r * 0.1);
      ctx.stroke();
      // Melted cheddar slice #2
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.moveTo(-r * 0.68, -r * 0.35);
      ctx.lineTo(r * 0.68, -r * 0.35);
      ctx.lineTo(r * 0.28, -r * 0.17);
      ctx.lineTo(-r * 0.18, -r * 0.3);
      ctx.lineTo(-r * 0.48, -r * 0.19);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 2-tone golden sesame top bun
      ctx.fillStyle = '#D6862D';
      ctx.beginPath();
      ctx.arc(0, -r * 0.35, r * 0.74, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#F6B458';
      ctx.beginPath();
      ctx.arc(-r * 0.06, -r * 0.35, r * 0.66, Math.PI * 1.04, Math.PI * 1.88);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -r * 0.35, r * 0.74, Math.PI, 0);
      ctx.closePath();
      ctx.stroke();
      // Warm cel-shaded bun highlight & sesame seeds
      ctx.fillStyle = '#FCE1A6';
      ctx.beginPath();
      ctx.ellipse(-r * 0.22, -r * 0.74, r * 0.28, r * 0.1, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF9E8';
      for (const [sx, sy, srot] of [
        [-r * 0.34, -r * 0.56, -0.3],
        [r * 0.04, -r * 0.68, 0.15],
        [r * 0.34, -r * 0.54, 0.35],
        [-r * 0.12, -r * 0.5, -0.1]
      ] as const) {
        ctx.beginPath();
        ctx.ellipse(sx, sy, r * 0.07, r * 0.04, srot, 0, Math.PI * 2);
        ctx.fill();
      }
      // Glossy pickle & BBQ glaze accent on side
      ctx.fillStyle = '#16A34A';
      ctx.beginPath();
      ctx.ellipse(-r * 0.52, r * 0.03, r * 0.16, r * 0.06, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'dish_roast_plate': {
      drawPlateBase();
      // Crispy golden fries cluster on right
      const fryOffsets: readonly [number, number, number][] = [
        [0.24, -0.34, -0.18],
        [0.42, -0.38, 0.04],
        [0.58, -0.32, 0.22],
        [0.34, -0.22, -0.06],
        [0.52, -0.2, 0.14]
      ];
      for (let i = 0; i < fryOffsets.length; i++) {
        const [fx, fy, ang] = fryOffsets[i];
        ctx.save();
        ctx.translate(r * fx, r * fy);
        ctx.rotate(ang);
        ctx.fillStyle = i % 2 === 0 ? '#FACC15' : '#F59E0B';
        ctx.beginPath();
        ctx.roundRect(-r * 0.08, -r * 0.08, r * 0.16, r * 0.56, 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      // Juicy grilled steak on left
      ctx.fillStyle = '#7C3A1D';
      ctx.beginPath();
      ctx.ellipse(-r * 0.26, r * 0.04, r * 0.62, r * 0.38, -0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Steak highlight & sear grill stripes
      ctx.fillStyle = '#9D4D28';
      ctx.beginPath();
      ctx.ellipse(-r * 0.32, -r * 0.04, r * 0.44, r * 0.2, -0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3E1B0C';
      ctx.lineWidth = Math.max(1.4, size * 0.04);
      ctx.beginPath();
      ctx.moveTo(-r * 0.56, -r * 0.08);
      ctx.lineTo(-r * 0.34, r * 0.22);
      ctx.moveTo(-r * 0.34, -r * 0.16);
      ctx.lineTo(-r * 0.12, r * 0.18);
      ctx.moveTo(-r * 0.12, -r * 0.18);
      ctx.lineTo(r * 0.08, r * 0.12);
      ctx.stroke();
      // Herb butter pat & parsley leaf
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = Math.max(1.6, size * 0.05);
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.roundRect(-r * 0.38, -r * 0.14, r * 0.26, r * 0.18, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.ellipse(-r * 0.14, -r * 0.16, r * 0.14, r * 0.09, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#86EFAC';
      ctx.beginPath();
      ctx.ellipse(-r * 0.16, -r * 0.18, r * 0.06, r * 0.03, -0.4, 0, Math.PI * 2);
      ctx.fill();
      // Rich demi-glace jus pool under steak
      ctx.fillStyle = '#451A03';
      ctx.beginPath();
      ctx.ellipse(-r * 0.36, r * 0.36, r * 0.34, r * 0.09, 0.05, 0, Math.PI * 2);
      ctx.fill();
      // Cherry tomato garnish
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(r * 0.12, r * 0.28, r * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FCA5A5';
      ctx.beginPath();
      ctx.arc(r * 0.09, r * 0.25, r * 0.035, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'raw_focaccia': {
      drawIconShadow(ctx, 0, r * 0.66, r * 0.9, r * 0.22);
      // 2-tone pillowy raw dough rectangle
      ctx.fillStyle = '#DDB169';
      ctx.beginPath();
      ctx.roundRect(-r * 0.92, -r * 0.56, r * 1.84, r * 1.16, r * 0.32);
      ctx.fill();
      ctx.fillStyle = '#FAE3B4';
      ctx.beginPath();
      ctx.roundRect(-r * 0.9, -r * 0.56, r * 1.74, r * 0.98, r * 0.28);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-r * 0.92, -r * 0.56, r * 1.84, r * 1.16, r * 0.32);
      ctx.stroke();
      // Soft dimples & 2-tone cheese cubes
      ctx.fillStyle = '#DEB26B';
      ctx.beginPath();
      ctx.arc(-r * 0.42, -r * 0.18, r * 0.11, 0, Math.PI * 2);
      ctx.arc(r * 0.4, r * 0.18, r * 0.11, 0, Math.PI * 2);
      ctx.fill();
      for (const [cx0, cy0, cw, ch] of [
        [-0.14, -0.3, 0.32, 0.24],
        [-0.48, 0.06, 0.28, 0.22],
        [0.2, -0.22, 0.26, 0.22]
      ]) {
        ctx.fillStyle = '#EAB308';
        ctx.beginPath();
        ctx.roundRect(r * cx0, r * cy0, r * cw, r * ch, 3);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(r * cx0 + 1, r * cy0 + 1, r * cw * 0.72, r * ch * 0.55);
        ctx.beginPath();
        ctx.roundRect(r * cx0, r * cy0, r * cw, r * ch, 3);
        ctx.stroke();
      }
      // Rosemary needles & highlight
      ctx.fillStyle = '#16A34A';
      ctx.beginPath();
      ctx.ellipse(-r * 0.12, r * 0.16, r * 0.14, r * 0.06, -0.4, 0, Math.PI * 2);
      ctx.ellipse(r * 0.32, -r * 0.3, r * 0.14, r * 0.06, 0.3, 0, Math.PI * 2);
      ctx.fill();
      drawIconSpecular(ctx, -r * 0.42, -r * 0.36, r * 0.22, r * 0.07, -0.1);
      break;
    }
    case 'dish_focaccia': {
      drawPlateBase();
      // Golden baked crusty focaccia loaf
      ctx.fillStyle = '#C27428';
      ctx.beginPath();
      ctx.roundRect(-r * 0.84, -r * 0.5, r * 1.68, r * 0.96, r * 0.26);
      ctx.fill();
      ctx.stroke();
      // Warm crust top highlight
      ctx.fillStyle = '#F5BA62';
      ctx.beginPath();
      ctx.roundRect(-r * 0.76, -r * 0.45, r * 1.48, r * 0.76, r * 0.2);
      ctx.fill();
      // Bubbly melted golden cheese pockets
      ctx.fillStyle = '#FDE047';
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = Math.max(1.1, size * 0.032);
      for (const [cx0, cy0, crx, cry, crot] of [
        [-r * 0.36, -r * 0.12, r * 0.22, r * 0.14, -0.15],
        [r * 0.16, -r * 0.16, r * 0.26, r * 0.16, 0.1],
        [r * 0.34, r * 0.14, r * 0.2, r * 0.12, -0.2],
        [-r * 0.14, r * 0.16, r * 0.2, r * 0.12, 0.15]
      ] as const) {
        ctx.beginPath();
        ctx.ellipse(cx0, cy0, crx, cry, crot, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = baseLw;
      // Fresh herb needles
      ctx.fillStyle = '#16A34A';
      ctx.beginPath();
      ctx.ellipse(-r * 0.36, -r * 0.12, r * 0.14, r * 0.05, 0.4, 0, Math.PI * 2);
      ctx.ellipse(r * 0.14, -r * 0.14, r * 0.15, r * 0.05, -0.35, 0, Math.PI * 2);
      ctx.ellipse(r * 0.04, r * 0.14, r * 0.13, r * 0.05, 0.25, 0, Math.PI * 2);
      ctx.fill();
      drawIconSpecular(ctx, -r * 0.44, -r * 0.32, r * 0.22, r * 0.07, -0.1);
      break;
    }
    case 'raw_pizza_supreme': {
      drawIconShadow(ctx, 0, r * 0.66, r * 0.94, r * 0.24);
      drawTwoToneEllipse(ctx, 0, r * 0.08, r * 1.0, r * 0.68, 0, '#DEB26B', '#FAE3B4', false);
      drawTwoToneEllipse(ctx, 0, r * 0.08, r * 0.8, r * 0.52, 0, '#B91C1C', '#EF4444', false);
      for (const [px, py] of [
        [-0.34, -0.04],
        [0.3, -0.02],
        [0, 0.22]
      ]) {
        drawTwoToneEllipse(ctx, r * px, r * py, r * 0.16, r * 0.12, 0, '#7F1D1D', '#DC2626', false);
      }
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(0, -r * 0.16, r * 0.13, 0, Math.PI * 2);
      ctx.arc(-r * 0.28, r * 0.2, r * 0.12, 0, Math.PI * 2);
      ctx.arc(r * 0.32, r * 0.2, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(-r * 0.1, r * 0.02, r * 0.08, 0, Math.PI * 2);
      ctx.arc(r * 0.16, r * 0.08, r * 0.08, 0, Math.PI * 2);
      ctx.fill();
      drawIconSpecular(ctx, -r * 0.26, -r * 0.14, r * 0.18, r * 0.06, -0.2);
      break;
    }
    case 'dish_pizza_supreme': {
      drawPlateBase();
      // 2-tone baked golden crust
      drawTwoToneEllipse(ctx, 0, 0, r * 0.96, r * 0.62, 0, '#C27428', '#F2AC57', false);
      // 2-tone melted mozzarella over tomato rim
      drawTwoToneEllipse(ctx, 0, 0, r * 0.78, r * 0.48, 0, '#DC2626', '#FACC15', false);
      drawTwoToneEllipse(ctx, -r * 0.03, -r * 0.02, r * 0.7, r * 0.41, 0, '#EAB308', '#FEF08A', false);
      // 2-tone pepperoni slices
      const supPep: readonly [number, number][] = [
        [-0.36, -0.1],
        [0.34, -0.08],
        [0.02, 0.18]
      ];
      for (let i = 0; i < supPep.length; i++) {
        drawTwoToneEllipse(ctx, r * supPep[i][0], r * supPep[i][1], r * 0.16, r * 0.12, 0, '#991B1B', '#EF4444', false);
      }
      // 2-tone fresh green bell pepper & olive rings
      drawTwoToneEllipse(ctx, 0, -r * 0.16, r * 0.15, r * 0.09, -0.2, '#15803D', '#4ADE80', false);
      drawTwoToneEllipse(ctx, -r * 0.28, r * 0.16, r * 0.14, r * 0.08, 0.3, '#15803D', '#4ADE80', false);
      drawTwoToneEllipse(ctx, r * 0.32, r * 0.14, r * 0.14, r * 0.08, -0.3, '#15803D', '#4ADE80', false);
      drawIconSpecular(ctx, -r * 0.28, -r * 0.2, r * 0.18, r * 0.06, -0.2);
      break;
    }
    case 'dish_choco_cake': {
      drawPlateBase();
      // 2-tone rich chocolate cake sponge body
      ctx.fillStyle = '#421E0B';
      ctx.beginPath();
      ctx.roundRect(-r * 0.72, -r * 0.34, r * 1.44, r * 0.72, r * 0.2);
      ctx.fill();
      ctx.fillStyle = '#6B3518';
      ctx.beginPath();
      ctx.roundRect(-r * 0.7, -r * 0.32, r * 1.12, r * 0.64, r * 0.16);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-r * 0.72, -r * 0.34, r * 1.44, r * 0.72, r * 0.2);
      ctx.stroke();
      // 2-tone creamy strawberry jam center band
      ctx.fillStyle = '#F43F5E';
      ctx.fillRect(-r * 0.7, 0, r * 1.4, r * 0.14);
      ctx.fillStyle = '#FDA4AF';
      ctx.fillRect(-r * 0.7, 0, r * 1.08, r * 0.1);
      ctx.strokeRect(-r * 0.7, 0, r * 1.4, r * 0.14);
      // Glossy 2-tone dark ganache top + drips
      ctx.fillStyle = '#2B1306';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.34, r * 0.74, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4E230E';
      ctx.beginPath();
      ctx.ellipse(-r * 0.06, -r * 0.36, r * 0.62, r * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.34, r * 0.74, r * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#3B1A09';
      ctx.beginPath();
      ctx.ellipse(-r * 0.44, -r * 0.14, r * 0.13, r * 0.18, 0, 0, Math.PI * 2);
      ctx.ellipse(r * 0.06, -r * 0.1, r * 0.14, r * 0.2, 0, 0, Math.PI * 2);
      ctx.ellipse(r * 0.48, -r * 0.16, r * 0.12, r * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      drawIconSpecular(ctx, -r * 0.32, -r * 0.42, r * 0.18, r * 0.05, -0.2);
      // 2-tone cream swirl dollops & ruby strawberry crown
      drawTwoToneEllipse(ctx, -r * 0.32, -r * 0.44, r * 0.14, r * 0.12, 0, '#E2D6C3', '#FFF8EC', false);
      drawTwoToneEllipse(ctx, r * 0.32, -r * 0.44, r * 0.14, r * 0.12, 0, '#E2D6C3', '#FFF8EC', false);
      ctx.fillStyle = '#BE123C';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.22);
      ctx.quadraticCurveTo(-r * 0.32, -r * 0.56, -r * 0.18, -r * 0.74);
      ctx.quadraticCurveTo(0, -r * 0.82, r * 0.18, -r * 0.74);
      ctx.quadraticCurveTo(r * 0.32, -r * 0.56, 0, -r * 0.22);
      ctx.fill();
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.moveTo(-r * 0.03, -r * 0.26);
      ctx.quadraticCurveTo(-r * 0.26, -r * 0.55, -r * 0.14, -r * 0.71);
      ctx.quadraticCurveTo(0, -r * 0.78, r * 0.08, -r * 0.68);
      ctx.quadraticCurveTo(r * 0.16, -r * 0.52, -r * 0.03, -r * 0.26);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.22);
      ctx.quadraticCurveTo(-r * 0.32, -r * 0.56, -r * 0.18, -r * 0.74);
      ctx.quadraticCurveTo(0, -r * 0.82, r * 0.18, -r * 0.74);
      ctx.quadraticCurveTo(r * 0.32, -r * 0.56, 0, -r * 0.22);
      ctx.stroke();
      drawTwoToneEllipse(ctx, 0, -r * 0.76, r * 0.18, r * 0.08, 0, '#15803D', '#4ADE80', false);
      break;
    }
    case 'dish_shrimp_salad': {
      drawPlateBase();
      // 2-tone crisp leafy lettuce bed
      drawTwoToneEllipse(ctx, -r * 0.36, r * 0.04, r * 0.46, r * 0.32, -0.25, '#15803D', '#4ADE80', false);
      drawTwoToneEllipse(ctx, r * 0.34, r * 0.06, r * 0.46, r * 0.3, 0.2, '#15803D', '#4ADE80', false);
      drawTwoToneEllipse(ctx, 0, -r * 0.12, r * 0.54, r * 0.32, 0, '#16A34A', '#86EFAC', false);
      // 2-tone cherry tomato halves
      drawTwoToneEllipse(ctx, -r * 0.46, r * 0.16, r * 0.17, r * 0.15, 0, '#B91C1C', '#EF4444');
      drawTwoToneEllipse(ctx, r * 0.46, -r * 0.08, r * 0.16, r * 0.14, 0, '#B91C1C', '#EF4444');
      // 2-tone plump coral grilled shrimp curls on top
      const drawShrimpCurl = (sx: number, sy: number, rot: number) => {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rot);
        ctx.fillStyle = '#E11D48';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.36, 0.35, Math.PI * 1.65);
        ctx.arc(0, 0, r * 0.15, Math.PI * 1.65, 0.35, true);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FDA4AF';
        ctx.beginPath();
        ctx.arc(-r * 0.03, -r * 0.03, r * 0.3, 0.45, Math.PI * 1.55);
        ctx.arc(-r * 0.03, -r * 0.03, r * 0.18, Math.PI * 1.55, 0.45, true);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.36, 0.35, Math.PI * 1.65);
        ctx.arc(0, 0, r * 0.15, Math.PI * 1.65, 0.35, true);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(-r * 0.16, -r * 0.16, r * 0.07, 0, Math.PI * 2);
        ctx.arc(r * 0.12, -r * 0.2, r * 0.07, 0, Math.PI * 2);
        ctx.fill();
        drawIconSpecular(ctx, -r * 0.2, -r * 0.08, r * 0.08, r * 0.035, -0.5);
        ctx.restore();
      };
      drawShrimpCurl(-r * 0.14, -r * 0.12, -0.35);
      drawShrimpCurl(r * 0.24, r * 0.08, 0.7);
      // 2-tone lemon wedge accent
      ctx.fillStyle = '#EAB308';
      ctx.beginPath();
      ctx.arc(r * 0.52, r * 0.22, r * 0.22, Math.PI * 0.9, Math.PI * 1.9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(r * 0.51, r * 0.2, r * 0.16, Math.PI * 0.95, Math.PI * 1.85);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(r * 0.52, r * 0.22, r * 0.22, Math.PI * 0.9, Math.PI * 1.9);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'dish_ceviche': {
      drawPlateBase();
      // 2-tone citrus coastal rim bowl fill
      drawTwoToneEllipse(ctx, 0, r * 0.06, r * 0.84, r * 0.48, 0, '#FDE047', '#FEF9C3', false);
      // 2-tone fresh citrus-cured fish cubes
      for (const [fx, fy, fw, fh] of [
        [-0.46, -0.22, 0.34, 0.28],
        [0.06, -0.24, 0.34, 0.26],
        [-0.18, 0.02, 0.36, 0.26]
      ]) {
        ctx.fillStyle = '#EA580C';
        ctx.beginPath();
        ctx.roundRect(r * fx, r * fy, r * fw, r * fh, 4);
        ctx.fill();
        ctx.fillStyle = '#FED7AA';
        ctx.beginPath();
        ctx.roundRect(r * fx + 1, r * fy + 1, r * fw * 0.78, r * fh * 0.68, 3);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(r * fx, r * fy, r * fw, r * fh, 4);
        ctx.stroke();
      }
      // 2-tone bright mango / tropical fruit chunks
      for (const [mx, my] of [
        [-0.56, 0.04],
        [0.26, 0.02]
      ]) {
        ctx.fillStyle = '#CA8A04';
        ctx.beginPath();
        ctx.roundRect(r * mx, r * my, r * 0.26, r * 0.22, 3);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.roundRect(r * mx + 1, r * my + 1, r * 0.2, r * 0.14, 2);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(r * mx, r * my, r * 0.26, r * 0.22, 3);
        ctx.stroke();
      }
      // 2-tone ruby diced tomato bits
      drawTwoToneEllipse(ctx, -r * 0.04, -r * 0.16, r * 0.13, r * 0.11, 0, '#B91C1C', '#F87171', false);
      drawTwoToneEllipse(ctx, r * 0.24, r * 0.2, r * 0.12, r * 0.1, 0, '#B91C1C', '#F87171', false);
      drawTwoToneEllipse(ctx, -r * 0.3, r * 0.22, r * 0.11, r * 0.09, 0, '#B91C1C', '#F87171', false);
      // 2-tone zesty lime slice on rim + fresh herbs
      ctx.fillStyle = '#4D7C0F';
      ctx.beginPath();
      ctx.arc(r * 0.62, -r * 0.18, r * 0.26, Math.PI * 0.85, Math.PI * 2.05);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#BEF264';
      ctx.beginPath();
      ctx.arc(r * 0.61, -r * 0.19, r * 0.19, Math.PI * 0.9, Math.PI * 2.0);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(r * 0.62, -r * 0.18, r * 0.26, Math.PI * 0.85, Math.PI * 2.05);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#16A34A';
      ctx.beginPath();
      ctx.ellipse(-r * 0.18, -r * 0.3, r * 0.14, r * 0.07, -0.3, 0, Math.PI * 2);
      ctx.ellipse(r * 0.16, -r * 0.04, r * 0.13, r * 0.06, 0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'dirty_plate': {
      drawPorcelainPlate(ctx, 0, r * 0.14, r * 1.22, r * 0.72, { dirty: true });
      break;
    }

    // === 6. IZAKAYA NEON (sushi_bar) ===
    case 'raw_salmon':
    case 'prep_salmon': {
      drawIconShadow(ctx, 0, r * 0.56, r * 0.88, r * 0.2);
      if (itemId === 'prep_salmon') {
        for (const [ox, oy, ang] of [
          [-0.32, 0.08, -0.2],
          [0.05, -0.08, -0.15],
          [0.36, 0.12, -0.1]
        ]) {
          ctx.save();
          ctx.translate(r * ox, r * oy);
          ctx.rotate(ang);
          ctx.fillStyle = '#E11D48';
          ctx.beginPath();
          ctx.roundRect(-r * 0.28, -r * 0.18, r * 0.56, r * 0.36, 4);
          ctx.fill();
          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.roundRect(-r * 0.26, -r * 0.17, r * 0.48, r * 0.26, 3);
          ctx.fill();
          ctx.beginPath();
          ctx.roundRect(-r * 0.28, -r * 0.18, r * 0.56, r * 0.36, 4);
          ctx.stroke();
          ctx.strokeStyle = '#FFE4E6';
          ctx.lineWidth = Math.max(1.2, size * 0.035);
          ctx.beginPath();
          ctx.moveTo(-r * 0.18, -r * 0.08);
          ctx.lineTo(r * 0.14, r * 0.08);
          ctx.stroke();
          drawIconSpecular(ctx, -r * 0.12, -r * 0.1, r * 0.09, r * 0.04, -0.2);
          ctx.restore();
        }
      } else {
        ctx.fillStyle = '#E11D48';
        ctx.beginPath();
        ctx.roundRect(-r * 0.85, -r * 0.42, r * 1.7, r * 0.84, r * 0.24);
        ctx.fill();
        ctx.fillStyle = '#FB7185';
        ctx.beginPath();
        ctx.roundRect(-r * 0.82, -r * 0.4, r * 1.58, r * 0.64, r * 0.2);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(-r * 0.85, -r * 0.42, r * 1.7, r * 0.84, r * 0.24);
        ctx.stroke();
        ctx.strokeStyle = '#FFF1F2';
        ctx.lineWidth = Math.max(1.5, size * 0.045);
        for (const sx of [-0.4, 0, 0.4]) {
          ctx.beginPath();
          ctx.moveTo(r * sx - r * 0.12, -r * 0.3);
          ctx.lineTo(r * sx + r * 0.12, r * 0.26);
          ctx.stroke();
        }
        drawIconSpecular(ctx, -r * 0.4, -r * 0.26, r * 0.24, r * 0.07, -0.1);
      }
      break;
    }
    case 'raw_rice':
    case 'cooked_rice': {
      drawIconShadow(ctx, 0, r * 0.78, r * 0.62, r * 0.18);
      // 2-tone ceramic / lacquer rice bowl
      ctx.fillStyle = itemId === 'cooked_rice' ? '#0F172A' : '#D6C7B2';
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r * 0.78, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = itemId === 'cooked_rice' ? '#334155' : '#F3E8D2';
      ctx.beginPath();
      ctx.arc(-r * 0.08, r * 0.1, r * 0.68, Math.PI * 0.15, Math.PI * 0.95);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r * 0.78, 0, Math.PI);
      ctx.closePath();
      ctx.stroke();

      // 2-tone steamed rice dome
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.06, r * 0.76, r * 0.44, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(-r * 0.08, r * 0.02, r * 0.62, r * 0.34, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, r * 0.06, r * 0.76, r * 0.44, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.arc(-r * 0.22, -r * 0.08, r * 0.055, 0, Math.PI * 2);
      ctx.arc(r * 0.18, -r * 0.12, r * 0.055, 0, Math.PI * 2);
      ctx.arc(0, -r * 0.22, r * 0.05, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'raw_nori': {
      drawIconShadow(ctx, 0, r * 0.64, r * 0.78, r * 0.2);
      // 2 overlapping toasted dark-emerald nori sheets with crisp sheen & grain
      ctx.save();
      ctx.rotate(-0.12);
      ctx.fillStyle = '#052E16';
      ctx.beginPath();
      ctx.roundRect(-r * 0.72, -r * 0.56, r * 1.32, r * 1.02, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.rotate(0.08);
      ctx.fillStyle = '#064E3B';
      ctx.beginPath();
      ctx.roundRect(-r * 0.62, -r * 0.44, r * 1.32, r * 1.02, 4);
      ctx.fill();
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.roundRect(-r * 0.58, -r * 0.42, r * 1.18, r * 0.84, 3);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-r * 0.62, -r * 0.44, r * 1.32, r * 1.02, 4);
      ctx.stroke();
      ctx.fillStyle = 'rgba(134, 239, 172, 0.34)';
      ctx.fillRect(-r * 0.42, -r * 0.28, r * 0.84, r * 0.12);
      ctx.restore();
      break;
    }
    case 'raw_noodle':
    case 'prep_noodle': {
      drawIconShadow(ctx, 0, r * 0.62, r * 0.82, r * 0.2);
      drawTwoToneEllipse(
        ctx,
        0,
        r * 0.08,
        r * 0.78,
        r * 0.52,
        0,
        itemId === 'prep_noodle' ? '#EAB308' : '#E6D29A',
        itemId === 'prep_noodle' ? '#FEF08A' : '#FEF9C3',
        false
      );
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = Math.max(1.4, size * 0.04);
      for (const wy of [-0.14, 0.06, 0.24]) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.5, r * wy);
        ctx.quadraticCurveTo(0, r * (wy - 0.18), r * 0.5, r * wy);
        ctx.stroke();
      }
      drawIconSpecular(ctx, -r * 0.24, -r * 0.14, r * 0.2, r * 0.07, -0.15);
      break;
    }
    case 'raw_matcha': {
      drawIconShadow(ctx, 0, r * 0.58, r * 0.72, r * 0.2);
      // 2-tone vibrant matcha powder mound
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, r * 0.48);
      ctx.quadraticCurveTo(0, -r * 0.66, r * 0.7, r * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.moveTo(-r * 0.64, r * 0.42);
      ctx.quadraticCurveTo(-r * 0.08, -r * 0.58, r * 0.42, r * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, r * 0.48);
      ctx.quadraticCurveTo(0, -r * 0.66, r * 0.7, r * 0.48);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#86EFAC';
      ctx.beginPath();
      ctx.arc(-r * 0.18, r * 0.04, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      drawIconSpecular(ctx, -r * 0.12, -r * 0.16, r * 0.12, r * 0.06, -0.35);
      break;
    }
    case 'raw_tempura_mix': {
      drawIconShadow(ctx, 0, r * 0.54, r * 0.78, r * 0.2);
      ctx.fillStyle = '#EA580C';
      ctx.beginPath();
      ctx.roundRect(-r * 0.72, -r * 0.4, r * 1.44, r * 0.8, 8);
      ctx.fill();
      ctx.fillStyle = '#FDBA74';
      ctx.beginPath();
      ctx.roundRect(-r * 0.7, -r * 0.38, r * 1.32, r * 0.62, 6);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-r * 0.72, -r * 0.4, r * 1.44, r * 0.8, 8);
      ctx.stroke();
      ctx.fillStyle = '#14532D';
      ctx.fillRect(-r * 0.2, -r * 0.4, r * 0.4, r * 0.8);
      ctx.fillStyle = '#166534';
      ctx.fillRect(-r * 0.18, -r * 0.38, r * 0.24, r * 0.72);
      ctx.strokeRect(-r * 0.2, -r * 0.4, r * 0.4, r * 0.8);
      drawIconSpecular(ctx, -r * 0.44, -r * 0.22, r * 0.14, r * 0.06, -0.1);
      break;
    }
    case 'dish_matcha_tea': {
      drawPlateBase();
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.roundRect(-r * 0.54, -r * 0.42, r * 1.08, r * 0.88, [4, 4, 10, 10]);
      ctx.fill();
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.roundRect(-r * 0.52, -r * 0.42, r * 0.78, r * 0.84, [4, 2, 4, 8]);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-r * 0.54, -r * 0.42, r * 1.08, r * 0.88, [4, 4, 10, 10]);
      ctx.stroke();
      drawTwoToneEllipse(ctx, 0, -r * 0.36, r * 0.48, r * 0.22, 0, '#15803D', '#4ADE80');
      break;
    }
    case 'dish_salmon_sushi': {
      drawPlateBase();
      for (const ox of [-0.36, 0.36]) {
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.roundRect(r * ox - r * 0.3, -r * 0.14, r * 0.6, r * 0.4, 5);
        ctx.fill();
        ctx.fillStyle = '#FFFDF9';
        ctx.beginPath();
        ctx.roundRect(r * ox - r * 0.28, -r * 0.14, r * 0.45, r * 0.36, 4);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(r * ox - r * 0.3, -r * 0.14, r * 0.6, r * 0.4, 5);
        ctx.stroke();
        drawTwoToneEllipse(ctx, r * ox, -r * 0.18, r * 0.34, r * 0.18, 0, '#E11D48', '#FB7185');
      }
      break;
    }
    case 'dish_ramen': {
      drawPlateBase();
      // 2-tone ceramic ramen bowl + red lacquer rim stripe
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0, -r * 0.04, r * 0.78, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(-r * 0.1, -r * 0.04, r * 0.64, Math.PI * 0.12, Math.PI * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -r * 0.04, r * 0.78, 0, Math.PI);
      ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = Math.max(1.3, size * 0.036);
      ctx.beginPath();
      ctx.arc(0, -r * 0.04, r * 0.72, Math.PI * 0.14, Math.PI * 0.86);
      ctx.stroke();
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = baseLw;

      // Rich 2-tone broth & wavy golden noodles
      drawTwoToneEllipse(ctx, 0, -r * 0.06, r * 0.76, r * 0.38, 0, '#B45309', '#F59E0B', false);
      drawTwoToneEllipse(ctx, -r * 0.15, -r * 0.04, r * 0.36, r * 0.2, 0, '#EAB308', '#FEF08A', false);
      // Nori corner + 2-tone ajitsuke egg + scallion
      ctx.fillStyle = '#14532D';
      ctx.beginPath();
      ctx.roundRect(-r * 0.56, -r * 0.42, r * 0.28, r * 0.28, 3);
      ctx.fill();
      ctx.stroke();
      drawTwoToneEllipse(ctx, r * 0.3, -r * 0.14, r * 0.2, r * 0.18, 0, '#E2E8F0', '#FFFDF9', false);
      drawTwoToneEllipse(ctx, r * 0.3, -r * 0.14, r * 0.09, r * 0.08, 0, '#EA580C', '#FACC15', false);
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(-r * 0.02, -r * 0.22, r * 0.07, 0, Math.PI * 2);
      ctx.arc(-r * 0.2, -r * 0.18, r * 0.06, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'dish_tempura': {
      drawPlateBase();
      for (const [tx, ty, ang] of [
        [-0.3, 0.04, -0.35],
        [0.08, -0.1, 0.1],
        [0.38, 0.08, 0.4]
      ]) {
        ctx.save();
        ctx.translate(r * tx, r * ty);
        ctx.rotate(ang);
        ctx.fillStyle = '#D97706';
        ctx.beginPath();
        ctx.roundRect(-r * 0.16, -r * 0.34, r * 0.32, r * 0.68, 5);
        ctx.fill();
        ctx.fillStyle = '#FBBF24';
        ctx.beginPath();
        ctx.roundRect(-r * 0.14, -r * 0.32, r * 0.2, r * 0.62, 4);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(-r * 0.16, -r * 0.34, r * 0.32, r * 0.68, 5);
        ctx.stroke();
        ctx.fillStyle = '#FB7185';
        ctx.beginPath();
        ctx.moveTo(0, r * 0.34);
        ctx.lineTo(-r * 0.14, r * 0.5);
        ctx.lineTo(r * 0.14, r * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'dish_sushi_boat': {
      drawIconShadow(ctx, 0, r * 0.6, r * 0.88, r * 0.18);
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.moveTo(-r * 1.05, 0);
      ctx.lineTo(r * 1.05, 0);
      ctx.quadraticCurveTo(r * 0.72, r * 0.56, 0, r * 0.56);
      ctx.quadraticCurveTo(-r * 0.72, r * 0.56, -r * 1.05, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.moveTo(-r * 0.92, 0.02 * r);
      ctx.lineTo(r * 0.78, 0.02 * r);
      ctx.quadraticCurveTo(r * 0.48, r * 0.44, -r * 0.1, r * 0.44);
      ctx.quadraticCurveTo(-r * 0.64, r * 0.44, -r * 0.92, 0.02 * r);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r * 1.05, 0);
      ctx.lineTo(r * 1.05, 0);
      ctx.quadraticCurveTo(r * 0.72, r * 0.56, 0, r * 0.56);
      ctx.quadraticCurveTo(-r * 0.72, r * 0.56, -r * 1.05, 0);
      ctx.closePath();
      ctx.stroke();
      for (const [sx, shCol, litCol] of [
        [-0.45, '#E11D48', '#FB7185'],
        [0, '#EA580C', '#FB923C'],
        [0.45, '#15803D', '#4ADE80']
      ] as const) {
        ctx.fillStyle = '#FFFDF9';
        ctx.beginPath();
        ctx.roundRect(r * sx - r * 0.2, -r * 0.24, r * 0.4, r * 0.28, 3);
        ctx.fill();
        ctx.stroke();
        drawTwoToneEllipse(ctx, r * sx, -r * 0.26, r * 0.22, r * 0.12, 0, shCol, litCol, false);
      }
      break;
    }
    case 'dish_izakaya_combo': {
      drawPlateBase();
      drawTwoToneEllipse(ctx, -r * 0.28, -r * 0.04, r * 0.46, r * 0.44, 0, '#0F172A', '#334155', false);
      drawTwoToneEllipse(ctx, -r * 0.28, -r * 0.06, r * 0.34, r * 0.32, 0, '#D97706', '#FBBF24', false);
      drawTwoToneEllipse(ctx, r * 0.42, -r * 0.24, r * 0.24, r * 0.22, 0, '#15803D', '#4ADE80');
      drawTwoToneEllipse(ctx, r * 0.36, r * 0.18, r * 0.32, r * 0.18, 0, '#E11D48', '#FB7185');
      break;
    }

    // === 7. BRASA NOBRE (steakhouse) ===
    case 'raw_ribeye':
    case 'prep_ribeye': {
      drawIconShadow(ctx, 0, r * 0.58, r * 0.88, r * 0.22);
      drawTwoToneEllipse(
        ctx,
        0,
        0,
        r * 0.88,
        r * 0.56,
        -0.12,
        itemId === 'prep_ribeye' ? '#991B1B' : '#B91C1C',
        itemId === 'prep_ribeye' ? '#DC2626' : '#EF4444'
      );
      // Fat marbling ribbon
      ctx.strokeStyle = '#FFE4E6';
      ctx.lineWidth = Math.max(1.5, size * 0.045);
      ctx.beginPath();
      ctx.moveTo(-r * 0.48, -r * 0.14);
      ctx.quadraticCurveTo(0, r * 0.08, r * 0.48, -r * 0.1);
      ctx.stroke();
      if (itemId === 'prep_ribeye') {
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.arc(-r * 0.22, -r * 0.1, r * 0.06, 0, Math.PI * 2);
        ctx.arc(r * 0.2, r * 0.12, r * 0.06, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.ellipse(0.05 * r, -0.02 * r, r * 0.11, r * 0.05, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'raw_garlic':
    case 'prep_garlic': {
      drawIconShadow(ctx, 0, r * 0.58, r * 0.64, r * 0.18);
      if (itemId === 'prep_garlic') {
        for (const [gx, gy] of [
          [-0.28, 0.08],
          [0.24, -0.08],
          [0.04, 0.22]
        ]) {
          drawTwoToneEllipse(ctx, r * gx, r * gy, r * 0.23, r * 0.2, 0.2, '#E5D599', '#FEFCE8');
        }
      } else {
        ctx.fillStyle = '#E5D599';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.68);
        ctx.quadraticCurveTo(r * 0.7, -r * 0.1, r * 0.56, r * 0.42);
        ctx.quadraticCurveTo(0, r * 0.62, -r * 0.56, r * 0.42);
        ctx.quadraticCurveTo(-r * 0.7, -r * 0.1, 0, -r * 0.68);
        ctx.fill();
        ctx.fillStyle = '#FEFCE8';
        ctx.beginPath();
        ctx.moveTo(-r * 0.04, -r * 0.62);
        ctx.quadraticCurveTo(r * 0.42, -r * 0.1, r * 0.3, r * 0.36);
        ctx.quadraticCurveTo(-r * 0.1, r * 0.5, -r * 0.48, r * 0.34);
        ctx.quadraticCurveTo(-r * 0.62, -r * 0.1, -r * 0.04, -r * 0.62);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.68);
        ctx.quadraticCurveTo(r * 0.7, -r * 0.1, r * 0.56, r * 0.42);
        ctx.quadraticCurveTo(0, r * 0.62, -r * 0.56, r * 0.42);
        ctx.quadraticCurveTo(-r * 0.7, -r * 0.1, 0, -r * 0.68);
        ctx.stroke();
        // Clove crease & purple stem tip
        ctx.strokeStyle = '#C4B582';
        ctx.lineWidth = Math.max(1.1, size * 0.032);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.44);
        ctx.quadraticCurveTo(-r * 0.14, r * 0.1, -r * 0.1, r * 0.48);
        ctx.moveTo(0, -r * 0.44);
        ctx.quadraticCurveTo(r * 0.18, r * 0.1, r * 0.14, r * 0.48);
        ctx.stroke();
        drawIconSpecular(ctx, -r * 0.22, -r * 0.08, r * 0.12, r * 0.06, -0.5);
      }
      break;
    }
    case 'raw_butter': {
      drawIconShadow(ctx, 0, r * 0.54, r * 0.78, r * 0.2);
      // Folded wax-paper wrapper underneath
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.roundRect(-r * 0.78, r * 0.16, r * 1.56, r * 0.38, 4);
      ctx.fill();
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.roundRect(-r * 0.74, r * 0.16, r * 1.36, r * 0.26, 3);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-r * 0.78, r * 0.16, r * 1.56, r * 0.38, 4);
      ctx.stroke();
      // 2-tone golden butter block + sliced pat in front
      ctx.fillStyle = '#EAB308';
      ctx.beginPath();
      ctx.roundRect(-r * 0.64, -r * 0.42, r * 1.06, r * 0.72, 5);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.roundRect(-r * 0.62, -r * 0.42, r * 0.96, r * 0.48, 4);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-r * 0.64, -r * 0.42, r * 1.06, r * 0.72, 5);
      ctx.stroke();
      // Fresh cut pat leaning right
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.roundRect(r * 0.26, -r * 0.22, r * 0.36, r * 0.52, 4);
      ctx.fill();
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.roundRect(r * 0.28, -r * 0.2, r * 0.26, r * 0.38, 3);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(r * 0.26, -r * 0.22, r * 0.36, r * 0.52, 4);
      ctx.stroke();
      drawIconSpecular(ctx, -r * 0.24, -r * 0.24, r * 0.24, r * 0.07, 0);
      break;
    }
    case 'herb_sauce': {
      drawIconShadow(ctx, 0, r * 0.72, r * 0.56, r * 0.16);
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.arc(0, r * 0.08, r * 0.62, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(-r * 0.08, r * 0.08, r * 0.52, Math.PI * 0.15, Math.PI * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, r * 0.08, r * 0.62, 0, Math.PI);
      ctx.closePath();
      ctx.stroke();
      drawTwoToneEllipse(ctx, 0, r * 0.04, r * 0.56, r * 0.24, 0, '#15803D', '#4ADE80');
      break;
    }
    case 'raw_corn':
    case 'prep_corn': {
      drawIconShadow(ctx, 0, r * 0.56, r * 0.84, r * 0.2);
      drawTwoToneEllipse(ctx, 0, 0, r * 0.86, r * 0.38, -0.25, '#D97706', '#FDE047');
      // Subtle corn kernel grid flecks
      ctx.fillStyle = '#CA8A04';
      for (const [kx, ky] of [
        [-0.32, 0.06],
        [0, 0.02],
        [0.3, -0.06],
        [-0.16, 0.16],
        [0.16, 0.12]
      ]) {
        ctx.beginPath();
        ctx.arc(r * kx, r * ky, r * 0.05, 0, Math.PI * 2);
        ctx.fill();
      }
      if (itemId === 'raw_corn') {
        drawTwoToneEllipse(ctx, -r * 0.35, r * 0.26, r * 0.48, r * 0.18, 0.2, '#15803D', '#4ADE80', false);
      }
      break;
    }
    case 'raw_rustic_potato': {
      drawIconShadow(ctx, 0, r * 0.52, r * 0.78, r * 0.2);
      for (const [px, py] of [
        [-0.34, 0.05],
        [0.14, -0.14],
        [0.32, 0.2]
      ]) {
        ctx.fillStyle = '#92400E';
        ctx.beginPath();
        ctx.roundRect(r * px - r * 0.24, r * py - r * 0.16, r * 0.48, r * 0.32, 5);
        ctx.fill();
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.roundRect(r * px - r * 0.21, r * py - r * 0.14, r * 0.42, r * 0.22, 4);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(r * px - r * 0.24, r * py - r * 0.16, r * 0.48, r * 0.32, 5);
        ctx.stroke();
        drawIconSpecular(ctx, r * px - r * 0.08, r * py - r * 0.08, r * 0.08, r * 0.035, -0.1);
      }
      break;
    }
    case 'dish_grilled_ribeye':
    case 'dish_herb_steak': {
      drawPlateBase();
      drawTwoToneEllipse(ctx, 0, 0, r * 0.82, r * 0.48, -0.1, '#5B1F0B', '#9A3412', false);
      ctx.strokeStyle = '#2B1B17';
      ctx.lineWidth = Math.max(1.4, size * 0.04);
      for (const gx of [-0.36, 0, 0.36]) {
        ctx.beginPath();
        ctx.moveTo(r * gx - r * 0.12, -r * 0.26);
        ctx.lineTo(r * gx + r * 0.12, r * 0.26);
        ctx.stroke();
      }
      drawIconSpecular(ctx, -r * 0.3, -r * 0.2, r * 0.2, r * 0.07, -0.2);
      if (itemId === 'dish_herb_steak') {
        ctx.strokeStyle = VISUAL_BIBLE.outline;
        ctx.lineWidth = baseLw;
        drawTwoToneEllipse(ctx, 0, -r * 0.04, r * 0.34, r * 0.18, 0, '#15803D', '#4ADE80');
      }
      break;
    }
    case 'dish_rustic_potato': {
      drawPlateBase();
      for (const [px, py, ang] of [
        [-0.34, 0.04, -0.2],
        [0.04, -0.14, 0.1],
        [0.34, 0.08, 0.25]
      ]) {
        ctx.save();
        ctx.translate(r * px, r * py);
        ctx.rotate(ang);
        ctx.fillStyle = '#B45309';
        ctx.beginPath();
        ctx.roundRect(-r * 0.24, -r * 0.16, r * 0.48, r * 0.32, 4);
        ctx.fill();
        ctx.fillStyle = '#FBBF24';
        ctx.beginPath();
        ctx.roundRect(-r * 0.22, -r * 0.14, r * 0.42, r * 0.22, 3);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(-r * 0.24, -r * 0.16, r * 0.48, r * 0.32, 4);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(0, -r * 0.22, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'dish_grilled_corn':
    case 'dish_butter_corn': {
      drawPlateBase();
      drawTwoToneEllipse(ctx, 0, 0, r * 0.8, r * 0.36, -0.15, '#D97706', '#FBBF24');
      if (itemId === 'dish_butter_corn') {
        ctx.fillStyle = '#EAB308';
        ctx.beginPath();
        ctx.roundRect(-r * 0.2, -r * 0.24, r * 0.4, r * 0.24, 3);
        ctx.fill();
        ctx.fillStyle = '#FEF9C3';
        ctx.fillRect(-r * 0.18, -r * 0.22, r * 0.32, r * 0.14);
        ctx.beginPath();
        ctx.roundRect(-r * 0.2, -r * 0.24, r * 0.4, r * 0.24, 3);
        ctx.stroke();
      }
      break;
    }
    case 'dish_mixed_grill':
    case 'dish_prime_feast': {
      drawPlateBase();
      drawTwoToneEllipse(ctx, -r * 0.24, 0, r * 0.54, r * 0.36, -0.1, '#5B1F0B', '#9A3412');
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.roundRect(r * 0.18, -r * 0.22, r * 0.46, r * 0.32, 5);
      ctx.fill();
      ctx.fillStyle = '#FBBF24';
      ctx.beginPath();
      ctx.roundRect(r * 0.2, -r * 0.2, r * 0.38, r * 0.2, 3);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(r * 0.18, -r * 0.22, r * 0.46, r * 0.32, 5);
      ctx.stroke();
      if (itemId === 'dish_prime_feast') {
        drawTwoToneEllipse(ctx, r * 0.26, r * 0.22, r * 0.36, r * 0.16, 0.2, '#EAB308', '#FEF08A', false);
      }
      break;
    }

    // === 8. ATELIER DOURADO (michelin) ===
    case 'raw_truffle':
    case 'prep_truffle': {
      drawIconShadow(ctx, 0, r * 0.56, r * 0.7, r * 0.2);
      if (itemId === 'prep_truffle') {
        for (const [tx, ty] of [
          [-0.28, 0.04],
          [0.24, -0.06],
          [0, 0.18]
        ]) {
          drawTwoToneEllipse(ctx, r * tx, r * ty, r * 0.28, r * 0.18, 0.2, '#1C1917', '#44403C', false);
          ctx.strokeStyle = '#A8A29E';
          ctx.lineWidth = Math.max(1, size * 0.028);
          ctx.beginPath();
          ctx.moveTo(r * tx - r * 0.12, r * ty);
          ctx.lineTo(r * tx + r * 0.12, r * ty - r * 0.04);
          ctx.stroke();
          ctx.strokeStyle = VISUAL_BIBLE.outline;
          ctx.lineWidth = baseLw;
        }
      } else {
        // Faceted Perigord black truffle with earthy polygonal facets & warm rim sheen
        drawTwoToneEllipse(ctx, 0, 0, r * 0.6, r * 0.54, -0.1, '#1C1917', '#3F3A36', false);
        ctx.fillStyle = '#57534E';
        ctx.beginPath();
        ctx.arc(-r * 0.18, -r * 0.16, r * 0.16, 0, Math.PI * 2);
        ctx.arc(r * 0.14, 0.06 * r, r * 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#292524';
        ctx.lineWidth = Math.max(1, size * 0.028);
        ctx.beginPath();
        ctx.moveTo(-r * 0.28, -r * 0.04);
        ctx.lineTo(0, -r * 0.24);
        ctx.lineTo(r * 0.24, -r * 0.02);
        ctx.lineTo(0, r * 0.22);
        ctx.closePath();
        ctx.stroke();
        drawIconSpecular(ctx, -r * 0.22, -r * 0.22, r * 0.11, r * 0.055, -0.4);
      }
      break;
    }
    case 'raw_lobster':
    case 'prep_lobster':
    case 'cooked_lobster': {
      drawIconShadow(ctx, 0, r * 0.56, r * 0.82, r * 0.2);
      const lobShadow = itemId === 'raw_lobster' ? '#7C2D12' : '#B91C1C';
      const lobLit = itemId === 'raw_lobster' ? '#C2410C' : '#F87171';
      // Lobster claws in 2 tones
      drawTwoToneEllipse(ctx, -r * 0.55, -r * 0.3, r * 0.23, r * 0.2, -0.3, lobShadow, lobLit, false);
      drawTwoToneEllipse(ctx, r * 0.55, -r * 0.3, r * 0.23, r * 0.2, 0.3, lobShadow, lobLit, false);
      // Lobster tail/body in 2 tones
      drawTwoToneEllipse(ctx, 0, r * 0.04, r * 0.72, r * 0.38, -0.15, lobShadow, lobLit);
      ctx.strokeStyle = lobShadow;
      ctx.lineWidth = Math.max(1.2, size * 0.036);
      for (const sx of [-0.26, 0, 0.26]) {
        ctx.beginPath();
        ctx.moveTo(r * sx - r * 0.06, -r * 0.2);
        ctx.lineTo(r * sx + r * 0.06, r * 0.24);
        ctx.stroke();
      }
      break;
    }
    case 'raw_duck':
    case 'prep_duck':
    case 'cooked_duck': {
      drawIconShadow(ctx, 0, r * 0.54, r * 0.78, r * 0.2);
      const duckShadow =
        itemId === 'cooked_duck' ? '#78350F' : itemId === 'prep_duck' ? '#E11D48' : '#DC2626';
      const duckLit =
        itemId === 'cooked_duck' ? '#D97706' : itemId === 'prep_duck' ? '#FDA4AF' : '#FB7185';
      drawTwoToneEllipse(ctx, -r * 0.08, 0, r * 0.66, r * 0.42, -0.15, duckShadow, duckLit);
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.roundRect(r * 0.46, -r * 0.12, r * 0.34, r * 0.2, 4);
      ctx.fill();
      ctx.fillStyle = '#FFFDF9';
      ctx.fillRect(r * 0.48, -r * 0.1, r * 0.26, r * 0.12);
      ctx.beginPath();
      ctx.roundRect(r * 0.46, -r * 0.12, r * 0.34, r * 0.2, 4);
      ctx.stroke();
      break;
    }
    case 'raw_cream': {
      drawIconShadow(ctx, 0, r * 0.72, r * 0.56, r * 0.16);
      // Gable-top dairy carton with triangular folded peak + whipped-cream swirl emblem
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.roundRect(-r * 0.46, -r * 0.46, r * 0.92, r * 1.08, [3, 3, 7, 7]);
      ctx.fill();
      ctx.fillStyle = '#FFFDF9';
      ctx.beginPath();
      ctx.roundRect(-r * 0.44, -r * 0.44, r * 0.66, r * 1.02, [2, 2, 5, 5]);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-r * 0.46, -r * 0.46, r * 0.92, r * 1.08, [3, 3, 7, 7]);
      ctx.stroke();
      // Gable-top folded peak
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(-r * 0.46, -r * 0.44);
      ctx.lineTo(-r * 0.24, -r * 0.76);
      ctx.lineTo(r * 0.24, -r * 0.76);
      ctx.lineTo(r * 0.46, -r * 0.44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.roundRect(-r * 0.24, -r * 0.84, r * 0.48, r * 0.12, 2);
      ctx.fill();
      ctx.stroke();

      // Golden label band + cream swirl icon
      ctx.fillStyle = '#D97706';
      ctx.fillRect(-r * 0.44, -r * 0.12, r * 0.88, r * 0.44);
      ctx.fillStyle = '#FDE68A';
      ctx.fillRect(-r * 0.44, -r * 0.12, r * 0.64, r * 0.44);
      ctx.strokeRect(-r * 0.44, -r * 0.12, r * 0.88, r * 0.44);
      ctx.fillStyle = '#FFFDF9';
      ctx.lineWidth = Math.max(0.85, baseLw * 0.65);
      ctx.beginPath();
      ctx.arc(0, r * 0.14, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, r * 0.02, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = baseLw;
      drawIconSpecular(ctx, -r * 0.24, -r * 0.28, r * 0.07, r * 0.12, 0);
      break;
    }
    case 'raw_berry':
    case 'prep_berry': {
      drawIconShadow(ctx, 0, r * 0.56, r * 0.68, r * 0.18);
      for (const [bx, by, shCol, litCol] of [
        [-0.28, 0.08, '#9F1239', '#F43F5E'],
        [0.24, 0.08, '#3730A3', '#6366F1'],
        [0, -0.22, '#BE123C', '#FB7185']
      ] as const) {
        drawTwoToneEllipse(ctx, r * bx, r * by, r * 0.28, r * 0.26, 0, shCol, litCol);
      }
      if (itemId === 'prep_berry') {
        drawIconSpecular(ctx, 0, r * 0.08, r * 0.26, r * 0.09, 0.2);
      }
      break;
    }
    case 'raw_risotto_base': {
      drawIconShadow(ctx, 0, r * 0.58, r * 0.82, r * 0.2);
      drawTwoToneEllipse(ctx, 0, r * 0.06, r * 0.78, r * 0.48, 0, '#D4B972', '#FEF9C3');
      // Arborio rice grains & shaved truffle/herb flecks
      ctx.fillStyle = '#FFFDF8';
      for (const [rx0, ry0] of [
        [-0.3, -0.06],
        [0.04, -0.14],
        [0.32, -0.04],
        [-0.08, 0.16]
      ]) {
        ctx.beginPath();
        ctx.ellipse(r * rx0, r * ry0, r * 0.08, r * 0.045, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.arc(-r * 0.2, 0.04 * r, r * 0.1, 0, Math.PI * 2);
      ctx.arc(r * 0.22, r * 0.08, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'raw_creme_base': {
      drawIconShadow(ctx, 0, r * 0.52, r * 0.72, r * 0.18);
      ctx.fillStyle = '#D9C28C';
      ctx.beginPath();
      ctx.roundRect(-r * 0.66, -r * 0.34, r * 1.32, r * 0.68, 8);
      ctx.fill();
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.roundRect(-r * 0.64, -r * 0.32, r * 1.18, r * 0.52, 6);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-r * 0.66, -r * 0.34, r * 1.32, r * 0.68, 8);
      ctx.stroke();
      // Vanilla bean specks & berry accent
      ctx.fillStyle = '#57534E';
      for (const [vx, vy] of [
        [-0.36, -0.04],
        [0.34, -0.02],
        [-0.22, 0.14],
        [0.24, 0.12]
      ]) {
        ctx.beginPath();
        ctx.arc(r * vx, r * vy, Math.max(0.8, r * 0.035), 0, Math.PI * 2);
        ctx.fill();
      }
      drawTwoToneEllipse(ctx, 0, -r * 0.18, r * 0.2, r * 0.16, 0, '#BE123C', '#FB7185', false);
      drawIconSpecular(ctx, -r * 0.36, -r * 0.18, r * 0.16, r * 0.06, -0.1);
      break;
    }
    case 'dish_truffle_risotto': {
      drawPlateBase();
      drawTwoToneEllipse(ctx, 0, 0, r * 0.78, r * 0.46, 0, '#EAB308', '#FEF08A');
      ctx.fillStyle = '#292524';
      for (const [tx, ty] of [
        [-0.24, -0.06],
        [0.16, -0.1],
        [0.02, 0.12]
      ]) {
        ctx.beginPath();
        ctx.ellipse(r * tx, r * ty, r * 0.14, r * 0.08, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'dish_creme_brulee': {
      drawPlateBase();
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.roundRect(-r * 0.66, -r * 0.26, r * 1.32, r * 0.56, 8);
      ctx.fill();
      ctx.fillStyle = '#FFFDF9';
      ctx.beginPath();
      ctx.roundRect(-r * 0.64, -r * 0.24, r * 1.12, r * 0.46, 6);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-r * 0.66, -r * 0.26, r * 1.32, r * 0.56, 8);
      ctx.stroke();
      drawTwoToneEllipse(ctx, 0, -r * 0.22, r * 0.6, r * 0.24, 0, '#92400E', '#F59E0B', false);
      drawIconSpecular(ctx, -r * 0.22, -r * 0.28, r * 0.18, r * 0.055, -0.1);
      drawTwoToneEllipse(ctx, r * 0.16, -r * 0.3, r * 0.14, r * 0.12, 0, '#BE123C', '#FB7185', false);
      break;
    }
    case 'dish_lobster_bisque': {
      drawPlateBase();
      drawTwoToneEllipse(ctx, 0, 0, r * 0.84, r * 0.48, 0, '#E2E8F0', '#FFFDF9', false);
      drawTwoToneEllipse(ctx, 0, 0, r * 0.64, r * 0.34, 0, '#C2410C', '#FB923C');
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = Math.max(1.5, size * 0.045);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0.2, Math.PI * 1.6);
      ctx.stroke();
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = baseLw;
      drawTwoToneEllipse(ctx, 0, -r * 0.06, r * 0.14, r * 0.08, 0.3, '#15803D', '#4ADE80', false);
      break;
    }
    case 'dish_duck_confit': {
      drawPlateBase();
      drawTwoToneEllipse(ctx, -r * 0.12, 0, r * 0.58, r * 0.36, -0.1, '#78350F', '#B45309');
      drawTwoToneEllipse(ctx, r * 0.26, r * 0.14, r * 0.32, r * 0.18, 0.2, '#9F1239', '#F43F5E');
      break;
    }
    case 'dish_flambe_dessert': {
      drawPlateBase();
      drawTwoToneEllipse(ctx, 0, r * 0.04, r * 0.64, r * 0.36, 0, '#EAB308', '#FEF3C7', false);
      ctx.fillStyle = '#EA580C';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.72);
      ctx.quadraticCurveTo(r * 0.34, -r * 0.2, 0, 0);
      ctx.quadraticCurveTo(-r * 0.34, -r * 0.2, 0, -r * 0.72);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(0, -r * 0.22, r * 0.15, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'dish_tasting_menu': {
      drawPlateBase();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = Math.max(1.5, size * 0.045);
      ctx.beginPath();
      ctx.ellipse(0, r * 0.1, r * 0.94, r * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = baseLw;
      for (const [mx, my, shCol, litCol] of [
        [-0.38, -0.06, '#EAB308', '#FEF08A'],
        [0.36, -0.08, '#C2410C', '#FB923C'],
        [0, 0.16, '#BE123C', '#FB7185']
      ] as const) {
        drawTwoToneEllipse(ctx, r * mx, r * my, r * 0.24, r * 0.22, 0, shCol, litCol);
      }
      break;
    }
    default: {
      drawTwoToneEllipse(ctx, 0, 0, r * 0.7, r * 0.7, 0, '#F59E0B', '#FDE68A');
    }
  }
  ctx.restore();
}

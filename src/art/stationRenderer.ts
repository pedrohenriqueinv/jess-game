import {
  BurnerSlot,
  EquipmentState,
  RestaurantId,
  RuntimeStation,
  StationBlueprint
} from '../core/types';
import { INGREDIENTS } from '../data/ingredients';
import { VISUAL_BIBLE } from '../data/palette';
import { sprites } from './spriteLoader';
import { drawItemIcon, drawPorcelainPlate } from './vectorSprites';
import {
  clearHintWidthCache,
  drawCounterPlinth,
  drawDialKnob,
  drawFeet,
  drawGlowRing,
  drawGroundShadow,
  drawHintPill,
  drawOutlinedLabel,
  drawVentSlots,
  makeHorizGrad,
  makeVertGrad
} from './drawHelpers';

export interface StationRenderOptions {
  isQueued?: boolean;
  targetBurnerIdx?: number | null;
  warmingCap?: number;
}

interface CachedStationStamp {
  canvas: HTMLCanvasElement;
  logicalW: number;
  logicalH: number;
}

const STATION_PAD = 8;
const MAX_STATION_CACHE = 36;
const stationCache = new Map<string, CachedStationStamp>();
type GlowStampKind = 'fire' | 'ember' | 'warm' | 'blue_flame' | 'steam';
const glowStampCache: Partial<Record<GlowStampKind, HTMLCanvasElement>> = {};

// Preallocated flame petal buffers (0 heap allocations per frame)
const FLAME_PETALS = 8;
const flameFx = new Float32Array(FLAME_PETALS);
const flameFy = new Float32Array(FLAME_PETALS);
const flameAng = new Float32Array(FLAME_PETALS);
const flameFlick = new Float32Array(FLAME_PETALS);

let fontsVersion = 0;

function clearStationCache(): void {
  stationCache.forEach((entry) => {
    entry.canvas.width = 0;
    entry.canvas.height = 0;
  });
  stationCache.clear();
}

if (typeof document !== 'undefined' && 'fonts' in document && document.fonts?.ready) {
  void document.fonts.ready.then(() => {
    fontsVersion++;
    clearStationCache();
    clearHintWidthCache();
  });
}

function resolveStationCacheScale(ctx: CanvasRenderingContext2D): number {
  let worldScale = 1;
  if (typeof ctx.getTransform === 'function') {
    const m = ctx.getTransform();
    worldScale = Math.hypot(m.a, m.b) || 1;
  } else if (typeof window !== 'undefined') {
    worldScale = Math.min(window.devicePixelRatio || 1, 2);
  }
  if (worldScale <= 1.05) return 1;
  if (worldScale <= 1.55) return 1.5;
  return 2;
}

function drawCachedStationBase(
  ctx: CanvasRenderingContext2D,
  bp: StationBlueprint,
  cacheKey: string,
  scale: number,
  bake: (bCtx: CanvasRenderingContext2D, localBp: StationBlueprint) => void
): void {
  if (typeof document === 'undefined') {
    bake(ctx, bp);
    return;
  }

  let entry = stationCache.get(cacheKey);
  if (!entry) {
    const logicalW = Math.ceil(bp.w + STATION_PAD * 2);
    const logicalH = Math.ceil(bp.h + STATION_PAD * 2);
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(logicalW * scale);
    canvas.height = Math.ceil(logicalH * scale);
    const bCtx = canvas.getContext('2d');
    if (!bCtx) {
      bake(ctx, bp);
      return;
    }

    bCtx.setTransform(scale, 0, 0, scale, 0, 0);
    bCtx.lineJoin = 'round';
    bCtx.lineCap = 'round';
    const localBp: StationBlueprint = { ...bp, x: STATION_PAD, y: STATION_PAD };
    bake(bCtx, localBp);

    if (stationCache.size >= MAX_STATION_CACHE) {
      const oldestKey = stationCache.keys().next().value;
      if (oldestKey !== undefined) {
        const old = stationCache.get(oldestKey);
        if (old) {
          old.canvas.width = 0;
          old.canvas.height = 0;
        }
        stationCache.delete(oldestKey);
      }
    }

    entry = { canvas, logicalW, logicalH };
    stationCache.set(cacheKey, entry);
  }

  ctx.drawImage(entry.canvas, bp.x - STATION_PAD, bp.y - STATION_PAD, entry.logicalW, entry.logicalH);
}

function getRadialGlowStamp(kind: GlowStampKind): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = glowStampCache[kind];
  if (cached) return cached;

  const size = 64;
  const half = size * 0.5;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const gCtx = canvas.getContext('2d');
  if (!gCtx) return null;

  const grad = gCtx.createRadialGradient(half, half, 2, half, half, half);
  if (kind === 'fire') {
    grad.addColorStop(0, 'rgba(254, 240, 138, 1)');
    grad.addColorStop(0.55, 'rgba(249, 115, 22, 0.85)');
    grad.addColorStop(1, 'rgba(154, 52, 18, 0)');
  } else if (kind === 'ember') {
    grad.addColorStop(0, 'rgba(234, 88, 12, 1)');
    grad.addColorStop(1, 'rgba(124, 45, 18, 0)');
  } else if (kind === 'blue_flame') {
    grad.addColorStop(0, 'rgba(224, 242, 254, 0.95)');
    grad.addColorStop(0.45, 'rgba(56, 189, 248, 0.72)');
    grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
  } else if (kind === 'steam') {
    grad.addColorStop(0, 'rgba(255, 253, 248, 0.75)');
    grad.addColorStop(0.55, 'rgba(241, 245, 249, 0.35)');
    grad.addColorStop(1, 'rgba(241, 245, 249, 0)');
  } else {
    grad.addColorStop(0, 'rgba(251, 191, 36, 1)');
    grad.addColorStop(0.55, 'rgba(245, 158, 11, 0.45)');
    grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  }
  gCtx.fillStyle = grad;
  gCtx.fillRect(0, 0, size, size);

  glowStampCache[kind] = canvas;
  return canvas;
}

function drawGlowStamp(
  ctx: CanvasRenderingContext2D,
  kind: GlowStampKind,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  alpha: number
): void {
  const stamp = getRadialGlowStamp(kind);
  if (!stamp || alpha <= 0.005) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.max(0, alpha));
  ctx.drawImage(stamp, cx - rx, cy - ry, rx * 2, ry * 2);
  ctx.restore();
}

type StoveStyle =
  | 'pizza_single'
  | 'pizza_double'
  | 'espresso'
  | 'griddle'
  | 'precision'
  | 'four_burner'
  | 'red_two'
  | 'vintage_one'
  | 'sushi_wok'
  | 'steak_hearth'
  | 'michelin_induction';

export function getStoveStyle(restaurantId: RestaurantId, eq: EquipmentState): StoveStyle {
  if (restaurantId === 'pizzeria') {
    return eq.cookingLevel === 1 ? 'pizza_single' : 'pizza_double';
  }
  if (restaurantId === 'cafe' && eq.cookingLevel === 1) return 'espresso';
  if (restaurantId === 'beach' && eq.cookingLevel === 1) return 'griddle';
  if (eq.cookingLevel === 3) {
    if (eq.cookingSpec === 'griddle') return 'griddle';
    if (eq.cookingSpec === 'precision') return 'precision';
    return 'four_burner';
  }
  if (restaurantId === 'sushi_bar') return 'sushi_wok';
  if (restaurantId === 'steakhouse') return 'steak_hearth';
  if (restaurantId === 'michelin') return 'michelin_induction';
  if (eq.cookingLevel === 2) return 'red_two';
  return 'vintage_one';
}

/**
 * Shared exact coordinates for every burner slot inside a cooking station.
 * Used by both rendering and per-burner tap targeting so clicks align 1:1.
 */
export function getBurnerPosition(
  bp: StationBlueprint,
  count: number,
  index: number,
  restaurantId: RestaurantId,
  eq: EquipmentState
): { x: number; y: number } {
  const style = getStoveStyle(restaurantId, eq);

  if (style === 'pizza_single') {
    return { x: bp.x + bp.w * 0.5, y: bp.y + bp.h * 0.57 };
  }
  if (style === 'pizza_double') {
    if (count <= 2) {
      return {
        x: bp.x + bp.w * 0.39,
        y: bp.y + (index === 0 ? bp.h * 0.33 : bp.h * 0.72)
      };
    }
    if (index === 0) return { x: bp.x + bp.w * 0.27, y: bp.y + bp.h * 0.33 };
    if (index === 1) return { x: bp.x + bp.w * 0.54, y: bp.y + bp.h * 0.33 };
    return { x: bp.x + bp.w * 0.4, y: bp.y + bp.h * 0.72 };
  }
  if (style === 'espresso') {
    return { x: bp.x + bp.w * 0.5, y: bp.y + bp.h * 0.73 };
  }
  if (style === 'griddle') {
    if (count <= 1) return { x: bp.x + bp.w * 0.5, y: bp.y + bp.h * 0.4 };
    if (count === 2) {
      return {
        x: bp.x + (index === 0 ? bp.w * 0.3 : bp.w * 0.7),
        y: bp.y + bp.h * 0.4
      };
    }
    if (index === 0) return { x: bp.x + bp.w * 0.29, y: bp.y + bp.h * 0.29 };
    if (index === 1) return { x: bp.x + bp.w * 0.71, y: bp.y + bp.h * 0.29 };
    return { x: bp.x + bp.w * 0.5, y: bp.y + bp.h * 0.52 };
  }

  // Standard gas & induction stoves (vintage_one, red_two, precision, four_burner)
  if (count <= 1) {
    return { x: bp.x + bp.w * 0.5, y: bp.y + bp.h * 0.38 };
  }
  if (count === 2) {
    return {
      x: bp.x + (index === 0 ? bp.w * 0.29 : bp.w * 0.71),
      y: bp.y + bp.h * 0.38
    };
  }
  if (count === 3) {
    if (index === 0) return { x: bp.x + bp.w * 0.29, y: bp.y + bp.h * 0.26 };
    if (index === 1) return { x: bp.x + bp.w * 0.71, y: bp.y + bp.h * 0.26 };
    return { x: bp.x + bp.w * 0.5, y: bp.y + bp.h * 0.52 };
  }
  const col = index % 2;
  const row = Math.floor(index / 2);
  return {
    x: bp.x + (col === 0 ? bp.w * 0.29 : bp.w * 0.71),
    y: bp.y + (row === 0 ? bp.h * 0.24 : bp.h * 0.51)
  };
}

export function drawStation(
  ctx: CanvasRenderingContext2D,
  st: RuntimeStation,
  restaurantId: RestaurantId,
  eq: EquipmentState,
  time: number,
  isTarget: boolean,
  opts: StationRenderOptions = {}
): void {
  const { bp } = st;
  const cx = bp.x + bp.w / 2;
  const isQueued = Boolean(opts.isQueued);
  const cacheScale = resolveStationCacheScale(ctx);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // High-contrast selection / target / queued highlight glow (readable on bright counters on iPhone)
  if (isTarget) {
    ctx.beginPath();
    ctx.roundRect(bp.x - 4, bp.y - 4, bp.w + 8, bp.h + 8, 13);
    ctx.strokeStyle = 'rgba(43, 27, 23, 0.72)';
    ctx.lineWidth = 6.6;
    ctx.stroke();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 3.8;
    ctx.stroke();
  } else if (isQueued) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(bp.x - 4, bp.y - 4, bp.w + 8, bp.h + 8, 13);
    ctx.strokeStyle = 'rgba(43, 27, 23, 0.5)';
    ctx.lineWidth = 5.2;
    ctx.stroke();
    ctx.strokeStyle = VISUAL_BIBLE.highlightCyan;
    ctx.lineWidth = 3.2;
    ctx.setLineDash([7, 5]);
    ctx.lineDashOffset = -time * 24;
    ctx.stroke();
    ctx.restore();
  } else if (st.highlightTimer > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, st.highlightTimer * 2);
    ctx.strokeStyle = VISUAL_BIBLE.highlightCyan;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.roundRect(bp.x - 3, bp.y - 3, bp.w + 6, bp.h + 6, 12);
    ctx.stroke();
    ctx.restore();
  }

  switch (bp.type) {
    case 'ingredient': {
      drawIngredientCrate(ctx, bp, cacheScale);
      break;
    }

    case 'prep': {
      drawPrepCounter(ctx, st, eq, time, cacheScale);
      break;
    }

    case 'assembly': {
      drawAssemblyCounter(ctx, st, restaurantId, time, cacheScale);
      break;
    }

    case 'cooking': {
      drawCookingStation(ctx, st, restaurantId, eq, time, opts.targetBurnerIdx ?? null, cacheScale);
      break;
    }

    case 'warming': {
      const cap = opts.warmingCap ?? (eq.warmingLevel === 1 ? 2 : eq.warmingLevel === 2 ? 3 : 4);
      drawWarmingCounter(ctx, st, restaurantId, eq, time, cap, cacheScale);
      break;
    }

    case 'sink': {
      drawSinkStation(ctx, st, eq, time, cacheScale);
      break;
    }

    case 'plate_stack': {
      drawPlateStackStation(ctx, st, cacheScale);
      break;
    }

    case 'trash': {
      drawTrashStation(ctx, bp, cacheScale);
      break;
    }
  }

  // Contextual action hint pill (always shown on targeted station, or on assembly when items sit on it)
  const showAssemblyBadge =
    bp.type === 'assembly' && (st.assemblyItems?.length || 0) > 0 && Boolean(st.actionHint);
  if ((isTarget && st.actionHint) || showAssemblyBadge) {
    drawHintPill(ctx, cx, bp.y - 10, st.actionHint, isTarget);
  }

  ctx.restore();
}

/* =========================================================================
 * SHARED 2.5D BUILDING BLOCKS (imported from ./drawHelpers)
 * ========================================================================= */

/* =========================================================================
 * 1. INGREDIENT CRATE
 * ========================================================================= */

function drawIngredientCrate(
  ctx: CanvasRenderingContext2D,
  bp: StationBlueprint,
  cacheScale: number
): void {
  const spriteKey = bp.itemId ? INGREDIENTS[bp.itemId]?.spriteKey : undefined;
  const spriteReady = spriteKey ? (sprites.get(`foods/${spriteKey}`) ? 1 : 0) : 1;
  const key = `ing|${bp.id}|${bp.w}x${bp.h}|${bp.itemId ?? ''}|${bp.label}|r${spriteReady}|f${fontsVersion}|s${cacheScale}`;

  drawCachedStationBase(ctx, bp, key, cacheScale, (bCtx, lbp) => {
    const cx = lbp.x + lbp.w / 2;
    const cy = lbp.y + lbp.h / 2;
    drawGroundShadow(bCtx, lbp.x, lbp.y, lbp.w, lbp.h);

    // Outer rich walnut cabinet body with 3D depth gradient
    bCtx.fillStyle = makeVertGrad(bCtx, lbp.y, lbp.y + lbp.h, [
      [0, '#B86A31'],
      [0.58, '#87451C'],
      [1, '#5B2B0F']
    ]);
    bCtx.strokeStyle = VISUAL_BIBLE.outline;
    bCtx.lineWidth = 2.6;
    bCtx.beginPath();
    bCtx.roundRect(lbp.x, lbp.y, lbp.w, lbp.h, 10);
    bCtx.fill();
    bCtx.stroke();

    // Sculpted dark walnut front fascia panel for crisp inlaid nameplate feel
    bCtx.fillStyle = makeVertGrad(bCtx, lbp.y + lbp.h - 15, lbp.y + lbp.h - 2, [
      [0, '#723817'],
      [1, '#52250D']
    ]);
    bCtx.beginPath();
    bCtx.roundRect(lbp.x + 2.5, lbp.y + lbp.h - 14.5, lbp.w - 5, 12.5, [3, 3, 7, 7]);
    bCtx.fill();
    bCtx.strokeStyle = 'rgba(43, 27, 23, 0.45)';
    bCtx.lineWidth = 1.1;
    bCtx.stroke();

    // Top wood frame bevel with warm honey-walnut gradient
    bCtx.fillStyle = makeVertGrad(bCtx, lbp.y + 1.5, lbp.y + lbp.h - 10, [
      [0, '#E29852'],
      [0.65, '#C47435'],
      [1, '#9E5320']
    ]);
    bCtx.beginPath();
    bCtx.roundRect(lbp.x + 1.5, lbp.y + 1.5, lbp.w - 3, lbp.h - 12.5, [8, 8, 5, 5]);
    bCtx.fill();

    // Subtle walnut wood-grain lines along top & side frame
    bCtx.strokeStyle = 'rgba(92, 40, 12, 0.24)';
    bCtx.lineWidth = 1;
    bCtx.beginPath();
    bCtx.moveTo(lbp.x + 6, lbp.y + 3.8);
    bCtx.lineTo(lbp.x + lbp.w - 8, lbp.y + 3.8);
    bCtx.moveTo(lbp.x + 5, lbp.y + lbp.h - 15.2);
    bCtx.lineTo(lbp.x + lbp.w - 6, lbp.y + lbp.h - 15.2);
    bCtx.stroke();

    // Warm top-left specular bevel highlight
    bCtx.fillStyle = 'rgba(255, 248, 228, 0.46)';
    bCtx.beginPath();
    bCtx.roundRect(lbp.x + 4, lbp.y + 2.1, lbp.w - 8, 2.2, 1.1);
    bCtx.fill();

    // Recessed cream bin tray with warm concave gradient
    const trayX = lbp.x + 5;
    const trayY = lbp.y + 5.5;
    const trayW = lbp.w - 10;
    const trayH = lbp.h - 19;
    bCtx.fillStyle = makeVertGrad(bCtx, trayY, trayY + trayH, [
      [0, '#EAD7B8'],
      [0.26, '#FFFDF7'],
      [0.82, '#F7EBDA'],
      [1, '#E6D4B7']
    ]);
    bCtx.strokeStyle = VISUAL_BIBLE.outline;
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.roundRect(trayX, trayY, trayW, trayH, 7);
    bCtx.fill();

    // Deep recessed inner tray shadow along top & left rim (top-left key light)
    bCtx.save();
    bCtx.beginPath();
    bCtx.roundRect(trayX + 0.5, trayY + 0.5, trayW - 1, trayH - 1, 6.5);
    bCtx.clip();
    bCtx.fillStyle = 'rgba(104, 54, 20, 0.20)';
    bCtx.fillRect(trayX, trayY, trayW, 5.2);
    bCtx.fillStyle = 'rgba(104, 54, 20, 0.12)';
    bCtx.fillRect(trayX, trayY, 4.2, trayH);
    bCtx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    bCtx.fillRect(trayX + 3, trayY + trayH - 2.2, trayW - 6, 1.6);
    bCtx.restore();

    bCtx.strokeStyle = VISUAL_BIBLE.outline;
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.roundRect(trayX, trayY, trayW, trayH, 7);
    bCtx.stroke();

    if (lbp.itemId) {
      drawItemIcon(bCtx, lbp.itemId, cx, cy - 5.5, 36);
    }

    drawOutlinedLabel(bCtx, lbp.label, cx, lbp.y + lbp.h - 3.2);
  });
}

/* =========================================================================
 * 2. PREP COUNTER (Empty cutting boards when idle — ZERO fake veggies!)
 * ========================================================================= */

function drawPrepCounter(
  ctx: CanvasRenderingContext2D,
  st: RuntimeStation,
  eq: EquipmentState,
  time: number,
  cacheScale: number
): void {
  const { bp } = st;
  const slots = st.prepSlots || [];
  const slotCount = Math.max(1, slots.length);
  const topH = bp.h * 0.62;
  const isBlue3 = eq.prepLevel === 3 && eq.prepSpec !== 'fast_cut';
  const padX = 8;
  const gap = slotCount === 3 ? 4 : 6;
  const boardW = (bp.w - padX * 2 - gap * (slotCount - 1)) / slotCount;
  const boardH = Math.min(31, topH - 9);
  const boardY = bp.y + (isBlue3 ? 11 : 8);
  const anyPrepping = slots.some((s) => s.state === 'prepping');

  const key = `prep|${bp.id}|${bp.w}x${bp.h}|l${eq.prepLevel}|sp${eq.prepSpec}|n${slotCount}|p${anyPrepping ? 1 : 0}|f${fontsVersion}|s${cacheScale}`;
  drawCachedStationBase(ctx, bp, key, cacheScale, (bCtx, lbp) => {
    drawPrepCounterStaticBase(bCtx, lbp, eq, slotCount, anyPrepping);
  });

  // Dynamic per-slot overlays (only when actively prepping or done!)
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    if (slot.state === 'idle') continue;
    const bx = bp.x + padX + i * (boardW + gap);
    const sx = bx + boardW / 2;
    const sy = boardY + boardH / 2;

    if (slot.state === 'prepping' && slot.inputItem) {
      drawItemIcon(ctx, slot.inputItem, sx, sy, Math.min(30, boardW * 0.8));
      const chopWave = Math.sin(time * 22);
      const chopY = chopWave * 4.5;
      const chopTilt = chopWave * 0.16;
      ctx.save();
      ctx.translate(sx + 10, sy - 11 + chopY);
      ctx.rotate(chopTilt);
      if (!sprites.drawContain(ctx, 'ui/ui_prep', 0, 0, 22, 22)) {
        // Fallback crisp chef knife
        ctx.fillStyle = '#E2E8F0';
        ctx.strokeStyle = VISUAL_BIBLE.outline;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-8, 4);
        ctx.lineTo(5, -6);
        ctx.lineTo(8, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Quick chop motion lines
      if (chopWave > 0.2) {
        ctx.strokeStyle = '#FFFDF5';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx - 12, sy - 12);
        ctx.lineTo(sx - 7, sy - 17);
        ctx.moveTo(sx - 7, sy - 10);
        ctx.lineTo(sx - 2, sy - 15);
        ctx.stroke();
      }

      drawProgressBar(ctx, sx, bp.y + bp.h - 11, Math.min(38, boardW + 4), slot.progress, '#38BDF8');
    } else if (slot.state === 'done' && slot.outputItem) {
      drawGlowRing(ctx, sx, sy, Math.min(18, boardW * 0.48), '#3BB54A', time);
      drawItemIcon(ctx, slot.outputItem, sx, sy - 1, Math.min(32, boardW * 0.85));
      const bob = Math.sin(time * 7 + i) * 2.1;
      sprites.drawContain(ctx, 'ui/ui_ready', sx + 11, sy - 14 + bob, 20, 20);
    }
  }
}

function drawPrepCounterStaticBase(
  ctx: CanvasRenderingContext2D,
  bp: StationBlueprint,
  eq: EquipmentState,
  slotCount: number,
  anyPrepping: boolean
): void {
  const cx = bp.x + bp.w / 2;
  const cy = bp.y + bp.h / 2;
  const topH = bp.h * 0.62;
  const frontY = bp.y + topH;
  const frontH = bp.h - topH - 4;

  drawGroundShadow(ctx, bp.x, bp.y, bp.w, bp.h);
  drawCounterPlinth(ctx, bp.x, bp.y, bp.w, bp.h);

  const isBlue3 = eq.prepLevel === 3 && eq.prepSpec !== 'fast_cut';
  const isMint3 = eq.prepLevel === 3 && eq.prepSpec === 'fast_cut';
  const isRed2 = eq.prepLevel === 2;

  if (isBlue3) {
    // Royal-blue & brushed stainless pro prep bar
    ctx.fillStyle = makeVertGrad(ctx, bp.y + 4, bp.y + bp.h - 4, [
      [0, '#3B82F6'],
      [0.5, '#256BC4'],
      [1, '#1A4B8F']
    ]);
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(bp.x, bp.y + 4, bp.w, bp.h - 8, 9);
    ctx.fill();
    ctx.stroke();

    // Brushed steel tabletop
    ctx.fillStyle = makeVertGrad(ctx, bp.y + 4, bp.y + topH + 2, [
      [0, '#F1F5F9'],
      [1, '#CBD5E1']
    ]);
    ctx.beginPath();
    ctx.roundRect(bp.x, bp.y + 4, bp.w, topH - 2, [9, 9, 4, 4]);
    ctx.fill();
    ctx.stroke();

    // Specular edge shine + brushed steel diagonal sheen
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.fillRect(bp.x + 4, bp.y + 6, bp.w - 8, 3);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.beginPath();
    ctx.moveTo(bp.x + 14, bp.y + 5);
    ctx.lineTo(bp.x + 34, bp.y + 5);
    ctx.lineTo(bp.x + 20, bp.y + topH + 1);
    ctx.lineTo(bp.x + 6, bp.y + topH + 1);
    ctx.closePath();
    ctx.fill();

    // Subtle glass top rail along back
    ctx.fillStyle = 'rgba(186, 230, 253, 0.62)';
    ctx.strokeStyle = '#0F4C5C';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(bp.x + 6, bp.y, bp.w - 12, 8, 3);
    ctx.fill();
    ctx.stroke();

    // Side pro knobs + slim stainless drawer handle (leaves center clear for Preparo label)
    const knobY = frontY + frontH * 0.44;
    drawDialKnob(ctx, bp.x + 19, knobY, 5, '#F8FAFC');
    drawDialKnob(ctx, bp.x + bp.w - 19, knobY, 5, '#F8FAFC');
    ctx.fillStyle = makeVertGrad(ctx, frontY + 2.5, frontY + 7, [
      [0, '#F8FAFC'],
      [1, '#94A3B8']
    ]);
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(cx - 15, frontY + 2.5, 30, 4.5, 2.2);
    ctx.fill();
    ctx.stroke();
  } else if (isMint3) {
    // Mint-green & stainless fast-cut prep station
    ctx.fillStyle = makeVertGrad(ctx, bp.y + 2, bp.y + bp.h - 4, [
      [0, '#86E2A5'],
      [0.55, '#5FB97F'],
      [1, '#3E8F5B']
    ]);
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(bp.x, bp.y + 2, bp.w, bp.h - 6, 9);
    ctx.fill();
    ctx.stroke();

    // Stainless top
    ctx.fillStyle = makeVertGrad(ctx, bp.y + 2, bp.y + topH + 2, [
      [0, '#F8FAFC'],
      [1, '#D5E0E6']
    ]);
    ctx.beginPath();
    ctx.roundRect(bp.x, bp.y + 2, bp.w, topH, [9, 9, 4, 4]);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillRect(bp.x + 5, bp.y + 4, bp.w - 10, 2.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.moveTo(bp.x + 12, bp.y + 3);
    ctx.lineTo(bp.x + 32, bp.y + 3);
    ctx.lineTo(bp.x + 18, bp.y + topH + 1);
    ctx.lineTo(bp.x + 6, bp.y + topH + 1);
    ctx.closePath();
    ctx.fill();

    // Compact upper recessed control bar with emerald LEDs (leaves crisp breathing room above 'Preparo')
    ctx.fillStyle = '#262932';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(bp.x + 11, frontY + 2, bp.w - 22, 5.2, 2.5);
    ctx.fill();
    ctx.stroke();

    const knobY = frontY + 4.6;
    drawDialKnob(ctx, bp.x + 21, knobY, 3.4, '#34D399', '#34D399');
    drawDialKnob(ctx, bp.x + bp.w - 21, knobY, 3.4, '#34D399', '#34D399');

    // Glowing emerald LED status bars inside upper control strip
    ctx.fillStyle = '#34D399';
    ctx.fillRect(cx - 10, knobY - 1.4, 12, 1.3);
    ctx.fillRect(cx - 10, knobY + 0.5, 8, 1.3);
    ctx.beginPath();
    ctx.arc(cx + 8, knobY, 1.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (isRed2) {
    // Cherry-red Lv2 prep counter
    ctx.fillStyle = makeVertGrad(ctx, bp.y + 2, bp.y + bp.h - 4, [
      [0, '#EE422D'],
      [0.6, '#C9281A'],
      [1, '#9A1D12']
    ]);
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(bp.x, bp.y + 2, bp.w, bp.h - 6, 9);
    ctx.fill();
    ctx.stroke();

    // Subtle cream edge trim tucked low so Preparo label reads clearly above
    ctx.fillStyle = '#F3E2C5';
    ctx.fillRect(bp.x + 5, bp.y + bp.h - 7, bp.w - 10, 2.2);

    // Red top face with glossy highlight
    ctx.fillStyle = makeVertGrad(ctx, bp.y + 2, bp.y + topH + 2, [
      [0, '#FF684D'],
      [1, '#DC3420']
    ]);
    ctx.beginPath();
    ctx.roundRect(bp.x, bp.y + 2, bp.w, topH, [9, 9, 4, 4]);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 224, 200, 0.42)';
    ctx.fillRect(bp.x + 6, bp.y + 4.5, bp.w - 12, 3);

    const knobY = frontY + frontH * 0.34;
    drawDialKnob(ctx, bp.x + 20, knobY, 4.8, '#F97316');
    drawDialKnob(ctx, bp.x + bp.w - 20, knobY, 4.8, '#F97316');
    drawVentSlots(ctx, cx, frontY + 6, 16);
  } else {
    // Lv1 Warm walnut-amber butcher-block prep table with clean centered drawer fascia (no bars behind Preparo)
    ctx.fillStyle = makeVertGrad(ctx, bp.y + 4, bp.y + bp.h - 4, [
      [0, '#8A5233'],
      [0.55, '#683B22'],
      [1, '#4C2916']
    ]);
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(bp.x + 2, bp.y + 4, bp.w - 4, bp.h - 8, 8);
    ctx.fill();
    ctx.stroke();

    // Clean centered front drawer panel (leaves lower center unobstructed for 'Preparo')
    ctx.fillStyle = makeVertGrad(ctx, frontY + 2, bp.y + bp.h - 5.5, [
      [0, '#78462A'],
      [1, '#58311C']
    ]);
    ctx.strokeStyle = 'rgba(43, 27, 23, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(bp.x + 8, frontY + 2, bp.w - 30, frontH - 3, 3);
    ctx.fill();
    ctx.stroke();

    // Compact folded cream & red-striped tea towel neatly tucked on right border
    const tx = bp.x + bp.w - 18;
    ctx.fillStyle = makeVertGrad(ctx, frontY + 2, frontY + frontH - 1.5, [
      [0, '#FFFDF7'],
      [1, '#EDE0C8']
    ]);
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(tx, frontY + 2, 10, frontH - 3.5, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(tx + 1.4, frontY + frontH - 7.5, 7.2, 1.8);
    ctx.fillRect(tx + 1.4, frontY + frontH - 4.5, 7.2, 1.6);

    // Rich honey-walnut beveled tabletop slab aligned with frontY + 2 so drawer pull sits cleanly below
    ctx.fillStyle = makeVertGrad(ctx, bp.y + 2, bp.y + topH + 2, [
      [0, '#CC7D32'],
      [0.7, '#AE6120'],
      [1, '#8C4813']
    ]);
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(bp.x, bp.y + 2, bp.w, topH, 8);
    ctx.fill();
    ctx.stroke();

    // Sculpted recessed inner warm wood surface
    ctx.fillStyle = makeVertGrad(ctx, bp.y + 3.5, bp.y + topH + 0.5, [
      [0, '#DDA155'],
      [1, '#C57B30']
    ]);
    ctx.beginPath();
    ctx.roundRect(bp.x + 2.5, bp.y + 3.5, bp.w - 5, topH - 3.5, [6, 6, 3, 3]);
    ctx.fill();

    // Top specular edge highlight
    ctx.fillStyle = 'rgba(255, 252, 236, 0.52)';
    ctx.fillRect(bp.x + 5, bp.y + 4.2, bp.w - 10, 2.2);

    // Subtle wood grain lines & butcher-block plank seams
    ctx.strokeStyle = 'rgba(110, 52, 12, 0.24)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(bp.x + 8, bp.y + 11);
    ctx.lineTo(bp.x + bp.w - 10, bp.y + 11);
    ctx.moveTo(bp.x + 12, bp.y + topH - 6);
    ctx.lineTo(bp.x + bp.w - 8, bp.y + topH - 6);
    ctx.moveTo(bp.x + 6, bp.y + topH * 0.52);
    ctx.lineTo(bp.x + bp.w - 14, bp.y + topH * 0.52);
    ctx.stroke();

    // Soft cast shadow under overhanging tabletop lip onto front fascia
    ctx.fillStyle = 'rgba(43, 27, 23, 0.26)';
    ctx.fillRect(bp.x + 4, frontY + 1, bp.w - 8, 3);

    // Slim steel drawer pull tucked strictly below tabletop (frontY + 4.2..7.0) with clear gap above 'Preparo'
    ctx.fillStyle = makeVertGrad(ctx, frontY + 4.2, frontY + 7, [
      [0, '#F8FAFC'],
      [1, '#94A3B8']
    ]);
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(cx - 11, frontY + 4.2, 22, 2.8, 1.4);
    ctx.fill();
    ctx.stroke();
  }

  // Draw crisp 3D maple/birch wooden cutting boards — 1, 2, or 3 matching slotCount
  const padX = 8;
  const gap = slotCount === 3 ? 4 : 6;
  const boardW = (bp.w - padX * 2 - gap * (slotCount - 1)) / slotCount;
  const boardH = Math.min(31, topH - 9);
  const boardY = bp.y + (isBlue3 ? 11 : 8);

  for (let i = 0; i < slotCount; i++) {
    const bx = bp.x + padX + i * (boardW + gap);
    const sx = bx + boardW / 2;

    // Grounded board shadow onto countertop (directional + contact AO)
    ctx.fillStyle = 'rgba(43, 27, 23, 0.24)';
    ctx.beginPath();
    ctx.roundRect(bx + 1.2, boardY + 3.4, boardW - 1, boardH - 0.3, 4.5);
    ctx.fill();

    // 3D beveled wooden side thickness (#9A5622)
    ctx.fillStyle = '#9A5622';
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.roundRect(bx, boardY + 2.4, boardW, boardH - 1.4, 4.5);
    ctx.fill();
    ctx.stroke();

    // High-contrast top maple board surface with butcher-block plank tones
    ctx.fillStyle = makeVertGrad(ctx, boardY, boardY + boardH - 3, [
      [0, '#FFF6DA'],
      [0.55, '#F5CE86'],
      [1, '#E3AC58']
    ]);
    ctx.beginPath();
    ctx.roundRect(bx + 0.6, boardY, boardW - 1.2, boardH - 3.2, 4);
    ctx.fill();

    // Subtle longitudinal wood planks & grain lines clipped inside board top
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(bx + 1.2, boardY + 0.6, boardW - 2.4, boardH - 4.4, 3.6);
    ctx.clip();

    const plankThird = (boardW - 2) / 3;
    ctx.fillStyle = 'rgba(255, 242, 206, 0.55)';
    ctx.fillRect(bx + 1, boardY, plankThird, boardH - 3);
    ctx.fillStyle = 'rgba(224, 163, 82, 0.28)';
    ctx.fillRect(bx + 1 + plankThird * 2, boardY, plankThird + 1, boardH - 3);

    ctx.strokeStyle = 'rgba(154, 86, 34, 0.25)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(bx + 1 + plankThird, boardY + 1);
    ctx.lineTo(bx + 1 + plankThird, boardY + boardH - 4);
    ctx.moveTo(bx + 1 + plankThird * 2, boardY + 1);
    ctx.lineTo(bx + 1 + plankThird * 2, boardY + boardH - 4);
    ctx.stroke();

    // Top-left specular wood highlight
    ctx.fillStyle = 'rgba(255, 253, 245, 0.72)';
    ctx.beginPath();
    ctx.roundRect(bx + 3, boardY + 1.4, boardW * 0.52, 2.1, 1);
    ctx.fill();
    ctx.restore();

    // Crisp outer #2B1B17 ink around board top face
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.roundRect(bx + 0.6, boardY, boardW - 1.2, boardH - 3.2, 4);
    ctx.stroke();

    // Perimeter juice groove
    ctx.strokeStyle = 'rgba(154, 86, 34, 0.45)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.roundRect(bx + 3.4, boardY + 2.8, boardW - 6.8, boardH - 8.6, 2.4);
    ctx.stroke();

    // Ergonomic handle / hanging hole cutout (utensils/cutting_board style)
    ctx.fillStyle = '#8F4D1B';
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(sx - 4.5, boardY + 2.2, 9, 2.6, 1.3);
    ctx.fill();
    ctx.stroke();
  }

  if (!anyPrepping) {
    // Crisp station label matching Montagem standard (hidden while prepping to avoid progress bar overlap)
    drawOutlinedLabel(ctx, 'Preparo', cx, cy + bp.h * 0.375, '800 10.5px Nunito, sans-serif');
  }
}

/* =========================================================================
 * 3. ASSEMBLY COUNTER (Clean empty themed plating counter!)
 * ========================================================================= */

function drawAssemblyCounter(
  ctx: CanvasRenderingContext2D,
  st: RuntimeStation,
  restaurantId: RestaurantId,
  time: number,
  cacheScale: number
): void {
  const { bp } = st;
  const cx = bp.x + bp.w / 2;
  const topH = bp.h * 0.62;
  const workY = bp.y + topH * 0.54;
  const items = st.assemblyItems || [];
  const isEmpty = items.length === 0;
  const isIsland = restaurantId === 'michelin' && bp.id === 'assembly_main';

  const key = `asm|${bp.id}|${bp.w}x${bp.h}|${restaurantId}|e${isEmpty ? 1 : 0}|is${isIsland ? 1 : 0}|f${fontsVersion}|s${cacheScale}`;
  drawCachedStationBase(ctx, bp, key, cacheScale, (bCtx, lbp) => {
    drawAssemblyCounterStaticBase(bCtx, lbp, restaurantId, isEmpty, isIsland);
  });

  // Draw porcelain plate & placed items ONLY when items are actually sitting on assembly!
  if (!isEmpty) {
    const isSingleDish = items.length === 1 && Boolean(INGREDIENTS[items[0]]?.isDish);
    if (isSingleDish) {
      drawGlowRing(ctx, cx, workY - 2, 24, '#FACC15', time);
    }
    drawPorcelainPlate(ctx, cx, workY + 1, 31, 15, { warmGlow: isSingleDish });

    if (isSingleDish) {
      drawItemIcon(ctx, items[0], cx, workY - 5, 34);
      const bob = Math.sin(time * 7) * 2.1;
      sprites.drawContain(ctx, 'ui/ui_ready', cx + 22, workY - 15 + bob, 20, 20);
    } else {
      for (let idx = 0; idx < items.length; idx++) {
        const ox = (idx - (items.length - 1) / 2) * 19;
        drawItemIcon(ctx, items[idx], cx + ox, workY - 5, 27);
      }
    }
  }
}

function drawAssemblyCounterStaticBase(
  ctx: CanvasRenderingContext2D,
  bp: StationBlueprint,
  restaurantId: RestaurantId,
  isEmpty: boolean,
  isIsland: boolean
): void {
  const cx = bp.x + bp.w / 2;
  const cy = bp.y + bp.h / 2;
  const topH = bp.h * 0.62;
  const frontY = bp.y + topH;
  const frontH = bp.h - topH - 4;

  drawGroundShadow(ctx, bp.x, bp.y, bp.w, bp.h);
  if (isIsland) {
    drawFeet(ctx, bp.x, bp.y, bp.w, bp.h);
  } else {
    drawCounterPlinth(ctx, bp.x, bp.y, bp.w, bp.h);
  }

  // Theme colors (top/bottom 3D gradient shades)
  const theme =
    restaurantId === 'pizzeria'
      ? { bodyTop: '#F47E28', bodyBot: '#BF4E0C', top: '#DCD4CB', topBot: '#C1B7AC', topHi: '#F3EEE8', trim: '#B8B0A6', accent: '#EF4444' }
      : restaurantId === 'bakery'
        ? { bodyTop: '#F083A2', bodyBot: '#C4496D', top: '#FFF8F0', topBot: '#F2DFCE', topHi: '#FFFFFF', trim: '#F4D8C6', accent: '#F43F5E' }
        : restaurantId === 'cafe'
          ? { bodyTop: '#6ED18E', bodyBot: '#40975F', top: '#FFFDF8', topBot: '#EDE2D0', topHi: '#FFFFFF', trim: '#D6CCBD', accent: '#34D399' }
          : restaurantId === 'beach'
            ? { bodyTop: '#2DD4BF', bodyBot: '#0F8E80', top: '#FFF9EC', topBot: '#E8DAC0', topHi: '#FFFFFF', trim: '#D9CBAE', accent: '#FACC15' }
            : restaurantId === 'sushi_bar'
              ? { bodyTop: '#312E81', bodyBot: '#18153E', top: '#4338CA', topBot: '#292363', topHi: '#00F5D4', trim: '#FF2E93', accent: '#00F5D4' }
              : restaurantId === 'steakhouse'
                ? { bodyTop: '#783B1E', bodyBot: '#461F0E', top: '#A86137', topBot: '#7B4221', topHi: '#FDBA74', trim: '#3B1B0E', accent: '#F97316' }
                : restaurantId === 'michelin'
                  ? { bodyTop: '#543F2E', bodyBot: '#2E2118', top: '#FFFDF7', topBot: '#EAE0CE', topHi: '#FFFFFF', trim: '#F59E0B', accent: '#FACC15' }
                  : { bodyTop: '#B96B35', bodyBot: '#7F3F1B', top: '#F5F7FA', topBot: '#DCE2E8', topHi: '#FFFFFF', trim: '#CBD5E1', accent: '#F59E0B' };

  // Front cabinet body with 3D vertical gradient
  ctx.fillStyle = makeVertGrad(ctx, frontY, bp.y + bp.h - 4, [
    [0, theme.bodyTop],
    [1, theme.bodyBot]
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(bp.x + 1, bp.y + 2, bp.w - 2, bp.h - 6, 9);
  ctx.fill();
  ctx.stroke();

  // Subtle recessed front fascia panel bevel
  ctx.strokeStyle = 'rgba(43, 27, 23, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(bp.x + 6, frontY + 4, bp.w - 12, Math.max(8, frontH - 10), 4);
  ctx.stroke();

  // Bottom trim bar
  ctx.fillStyle = theme.trim;
  ctx.fillRect(bp.x + 4, bp.y + bp.h - 10, bp.w - 8, 4.5);

  // Drop shadow cast by overhanging porcelain countertop onto cabinet face
  ctx.fillStyle = 'rgba(43, 27, 23, 0.28)';
  ctx.fillRect(bp.x + 3, frontY, bp.w - 6, 5);

  // Overhanging rounded porcelain countertop surface
  ctx.fillStyle = makeVertGrad(ctx, bp.y + 2, bp.y + topH + 2, [
    [0, theme.top],
    [1, theme.topBot]
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(bp.x, bp.y + 2, bp.w, topH, [9, 9, 5, 5]);
  ctx.fill();
  ctx.stroke();

  // Subtle countertop surface veining / brushed metallic sheen
  if (restaurantId === 'cafe' || restaurantId === 'michelin' || restaurantId === 'beach') {
    ctx.strokeStyle = 'rgba(180, 155, 125, 0.22)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(bp.x + 10, bp.y + 14);
    ctx.quadraticCurveTo(bp.x + 26, bp.y + 9, bp.x + 38, bp.y + 21);
    ctx.moveTo(bp.x + bp.w - 34, bp.y + 10);
    ctx.quadraticCurveTo(bp.x + bp.w - 18, bp.y + 22, bp.x + bp.w - 9, bp.y + 16);
    ctx.stroke();
  } else if (restaurantId === 'diner' || restaurantId === 'steakhouse') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.moveTo(bp.x + 12, bp.y + 4);
    ctx.lineTo(bp.x + 32, bp.y + 4);
    ctx.lineTo(bp.x + 18, bp.y + topH);
    ctx.lineTo(bp.x + 6, bp.y + topH);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = theme.topHi;
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.roundRect(bp.x + 5, bp.y + 4, bp.w - 10, 3, 1.5);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Front fascia details
  const fasciaMidY = frontY + frontH * 0.48;
  if (restaurantId === 'pizzeria' || restaurantId === 'bakery') {
    drawDialKnob(ctx, bp.x + 22, fasciaMidY, 5.5, theme.accent);
    drawDialKnob(ctx, bp.x + bp.w - 22, fasciaMidY, 5.5, theme.accent);
    drawVentSlots(ctx, cx, fasciaMidY, 16);
  } else {
    // Sleek stainless drawer handle & trim lines (sits cleanly behind Montagem label when empty)
    ctx.fillStyle = makeVertGrad(ctx, fasciaMidY - 3, fasciaMidY + 3, [
      [0, '#F1F5F9'],
      [1, '#94A3B8']
    ]);
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(cx - 18, fasciaMidY - 2.5, 36, 5, 2.5);
    ctx.fill();
    ctx.stroke();
  }

  // Theme-specific EMPTY center work zone
  const workY = bp.y + topH * 0.54;
  if (restaurantId === 'pizzeria') {
    // Clean round wooden pizza flour board + subtle flour speckles
    ctx.fillStyle = '#B87135';
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, workY + 1, 31, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#DCA25E';
    ctx.beginPath();
    ctx.ellipse(cx, workY - 0.5, 28, 12.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tiny flour dust speckles
    ctx.fillStyle = 'rgba(255, 253, 245, 0.72)';
    for (const [fx, fy, fr] of [
      [-12, -3, 2],
      [9, 3, 1.6],
      [15, -4, 1.4],
      [-5, 5, 1.8]
    ]) {
      ctx.beginPath();
      ctx.arc(cx + fx, workY + fy, fr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (restaurantId === 'bakery') {
    // Subtle pastel marble veins + clean empty chrome cake turntable
    ctx.strokeStyle = 'rgba(229, 107, 141, 0.16)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(bp.x + 10, bp.y + 16);
    ctx.quadraticCurveTo(bp.x + 28, bp.y + 10, bp.x + 36, bp.y + 24);
    ctx.moveTo(bp.x + bp.w - 34, bp.y + 11);
    ctx.quadraticCurveTo(bp.x + bp.w - 18, bp.y + 22, bp.x + bp.w - 8, bp.y + 15);
    ctx.stroke();

    ctx.fillStyle = '#CBD5E1';
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(cx, workY + 2, 26, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F1F5F9';
    ctx.beginPath();
    ctx.ellipse(cx, workY, 23, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Clean empty recessed plating coaster mat with subtle inner bevel & crisp plate-guide ring
    ctx.fillStyle = restaurantId === 'sushi_bar' ? 'rgba(0, 245, 212, 0.08)' : 'rgba(139, 90, 43, 0.06)';
    ctx.beginPath();
    ctx.ellipse(cx, workY + 0.5, 31.5, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = restaurantId === 'sushi_bar' ? 'rgba(0, 245, 212, 0.36)' : 'rgba(43, 27, 23, 0.26)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.ellipse(cx, workY, 30, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (isEmpty) {
    // Crisp subtle station label centered on the front fascia (baked into static cache!)
    const asmLabel = bp.id === 'assembly_lower' ? 'Montagem 2' : 'Montagem';
    drawOutlinedLabel(ctx, asmLabel, cx, cy + bp.h * 0.375, '800 10.5px Nunito, sans-serif');
  }
}

/* =========================================================================
 * 4. COOKING STATION (Empty stoves/ovens/griddle/espresso — NO baked food!)
 * ========================================================================= */

function drawCookingStation(
  ctx: CanvasRenderingContext2D,
  st: RuntimeStation,
  restaurantId: RestaurantId,
  eq: EquipmentState,
  time: number,
  targetBurnerIdx: number | null,
  cacheScale: number
): void {
  const { bp } = st;
  const style = getStoveStyle(restaurantId, eq);
  const burners = st.burners || [];
  const count = Math.max(1, burners.length);

  // 1. Cached static stove / oven / griddle / espresso chassis
  const key = `cook|${bp.id}|${bp.w}x${bp.h}|${style}|n${count}|s${cacheScale}`;
  drawCachedStationBase(ctx, bp, key, cacheScale, (bCtx, lbp) => {
    drawGroundShadow(bCtx, lbp.x, lbp.y, lbp.w, lbp.h);
    switch (style) {
      case 'pizza_single':
        drawPizzaOvenSingleBase(bCtx, lbp);
        break;
      case 'pizza_double':
        drawPizzaOvenDoubleBase(bCtx, lbp);
        break;
      case 'espresso':
        drawEspressoStationBase(bCtx, lbp);
        break;
      case 'griddle':
        drawOrangeGriddle(bCtx, lbp);
        break;
      case 'precision':
        drawMintInductionStoveBase(bCtx, lbp, count, restaurantId, eq);
        break;
      case 'four_burner':
        drawBlueFourBurnerStove(bCtx, lbp, count, restaurantId, eq);
        break;
      case 'red_two':
        drawRedTwoBurnerStove(bCtx, lbp, count, restaurantId, eq);
        break;
      case 'vintage_one':
        drawVintageOneBurnerStove(bCtx, lbp, count, restaurantId, eq);
        break;
      case 'sushi_wok':
        drawSushiWokStoveBase(bCtx, lbp, count, restaurantId, eq);
        break;
      case 'steak_hearth':
        drawSteakHearthBase(bCtx, lbp, count, restaurantId, eq);
        break;
      case 'michelin_induction':
        drawMichelinInductionBase(bCtx, lbp, count, restaurantId, eq);
        break;
    }
  });

  // 2. Dynamic stove-level animated glows/LEDs/streams (ZERO per-frame createRadialGradient!)
  if (style === 'precision' || style === 'michelin_induction') {
    const ringCount = Math.max(1, burners.length);
    for (let i = 0; i < ringCount; i++) {
      if (!burners[i] || burners[i].state === 'idle') continue;
      const pos = getBurnerPosition(bp, ringCount, i, restaurantId, eq);
      ctx.save();
      ctx.strokeStyle = style === 'michelin_induction' ? '#FACC15' : '#38BDF8';
      ctx.lineWidth = 2.6;
      ctx.globalAlpha = 0.72 + Math.sin(time * 9 + i) * 0.22;
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y, 16, 12, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y, 9, 6.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  } else if (style === 'steak_hearth') {
    // Pulsing glowing charcoal embers under grill grates
    const active = burners.some((b) => b.state !== 'idle');
    const pulse = (active ? 0.85 : 0.45) + Math.sin(time * 12) * 0.14;
    drawGlowStamp(ctx, active ? 'fire' : 'ember', bp.x + bp.w * 0.5, bp.y + bp.h * 0.4, 42, 24, pulse);
    if (active) {
      // Rising grill sparks
      ctx.save();
      ctx.fillStyle = '#FEF08A';
      for (let i = 0; i < 3; i++) {
        const phase = (time * 1.9 + i * 0.37) % 1;
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.9;
        ctx.beginPath();
        ctx.arc(bp.x + 26 + i * 24 + Math.sin(time * 8 + i) * 4, bp.y + 42 - phase * 22, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  } else if (style === 'sushi_wok') {
    // Subtle neon LED bar shimmer & ambient wok steam
    const pulse = 0.55 + 0.4 * Math.sin(time * 4.5);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#00F5D4';
    ctx.fillRect(bp.x + 14, bp.y + bp.h - 24, bp.w - 28, 2.5);
    ctx.restore();
    if (burners.some((b) => b.state === 'cooking')) {
      drawSteamWisps(ctx, bp.x + bp.w * 0.5, bp.y + 20, time, 'rgba(224, 242, 254, 0.55)');
    }
  } else if (style === 'pizza_single') {
    const cx = bp.x + bp.w / 2;
    const archBot = bp.y + bp.h - 24;
    const active = burners.some((b) => b.state !== 'idle');
    if (active) {
      const flicker = 0.88 + Math.sin(time * 16) * 0.12;
      drawGlowStamp(ctx, 'fire', cx, archBot - 14, 34, 26, flicker);
      // Dancing oven flame tongues inside vault (0 gradients!)
      ctx.fillStyle = '#FB923C';
      for (let fi = -1; fi <= 1; fi++) {
        const fx = cx + fi * 9 + Math.sin(time * 14 + fi) * 1.5;
        const fh = 9 + Math.sin(time * 18 + fi * 2.1) * 2.5;
        ctx.beginPath();
        ctx.moveTo(fx - 3.5, archBot - 6);
        ctx.quadraticCurveTo(fx, archBot - 6 - fh, fx + 3.5, archBot - 6);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      drawGlowStamp(ctx, 'ember', cx, archBot - 14, 22, 18, 0.42);
    }
  } else if (style === 'pizza_double') {
    const midY = bp.y + bp.h * 0.51;
    const ctrlX = bp.x + bp.w * 0.77;
    const chX = bp.x + 12;
    const chW = ctrlX - chX - 5;
    const chCx = chX + chW / 2;
    const kx = ctrlX + (bp.x + bp.w - 4 - ctrlX) / 2;

    const topY = bp.y + 13;
    const topH = midY - topY - 4;
    const botY = midY + 4;
    const botH = bp.y + bp.h - 12 - botY;

    const topActive = burners.some((b, i) => (burners.length <= 2 ? i === 0 : i < 2) && b.state !== 'idle');
    const botActive = burners.some((b, i) => (burners.length <= 2 ? i === 1 : i >= 2) && b.state !== 'idle');

    for (let idx = 0; idx < 2; idx++) {
      const dkY = idx === 0 ? topY : botY;
      const dkH = idx === 0 ? topH : botH;
      const dkActive = idx === 0 ? topActive : botActive;
      if (dkActive) {
        const fl = 0.88 + Math.sin(time * 15 + idx) * 0.12;
        drawGlowStamp(ctx, 'fire', chCx, dkY + dkH * 0.55, 30, dkH * 0.46, fl);
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(kx + 5, dkY + 7, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        drawGlowStamp(ctx, 'ember', chCx, dkY + dkH * 0.55, 18, dkH * 0.36, 0.32);
      }
    }
  } else if (style === 'espresso') {
    const cx = bp.x + bp.w / 2;
    const active = burners.some((b) => b.state !== 'idle');
    if (active) {
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(cx - 24, bp.y + 29, 2.5, 0, Math.PI * 2);
      ctx.arc(cx + 24, bp.y + 29, 2.5, 0, Math.PI * 2);
      ctx.fill();
      drawGlowStamp(ctx, 'warm', cx, bp.y + 52, 16, 10, 0.24 + Math.sin(time * 6) * 0.06);
    }
    const brewing = burners.some((b) => b.state === 'cooking');
    if (brewing) {
      const trayY = bp.y + bp.h - 24;
      const wobble = Math.sin(time * 24) * 0.7;
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx - 4, bp.y + 55);
      ctx.lineTo(cx - 4 + wobble, trayY - 2);
      ctx.moveTo(cx + 4, bp.y + 55);
      ctx.lineTo(cx + 4 - wobble, trayY - 2);
      ctx.stroke();
      drawGlowStamp(ctx, 'steam', cx + bp.w * 0.28, bp.y + 38, 12, 10, 0.42);
      drawSteamWisps(ctx, cx + bp.w * 0.28, bp.y + 42, time, 'rgba(255, 253, 245, 0.68)');
    }
    // Animated metallic specular glint across chrome group head
    const glintX = cx - 8 + ((time * 18) % 16);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fillRect(glintX, bp.y + 45, 3, 9);
  }

  // 3. Highlight specifically targeted burner slot on multi-burner cooking stations
  if (targetBurnerIdx !== null && targetBurnerIdx >= 0 && targetBurnerIdx < burners.length && count > 1) {
    const pos = getBurnerPosition(bp, count, targetBurnerIdx, restaurantId, eq);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y, 19, 13, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(43, 27, 23, 0.65)';
    ctx.lineWidth = 4.6;
    ctx.stroke();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  // 4. Draw active burner contents (flame, pan/cup/peel, steam, food sprite, progress, ready/fire)
  for (let idx = 0; idx < burners.length; idx++) {
    const b = burners[idx];
    if (b.state === 'idle') continue;
    const pos = getBurnerPosition(bp, count, idx, restaurantId, eq);
    drawActiveBurnerOverlay(ctx, b, pos.x, pos.y, style, count, time);
  }
}

function drawCastIronGrate(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number
): void {
  // Brushed chrome outer trim ring around burner well
  ctx.fillStyle = 'rgba(226, 232, 240, 0.35)';
  ctx.beginPath();
  ctx.roundRect(cx - rx - 1.5, cy - ry - 1.5, rx * 2 + 3, ry * 2 + 3, 7);
  ctx.fill();

  // Recessed dark burner well with inner AO gradient
  ctx.fillStyle = makeVertGrad(ctx, cy - ry, cy + ry, [
    [0, '#120E10'],
    [0.4, '#221C1F'],
    [1, '#362E32']
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx - rx, cy - ry, rx * 2, ry * 2, 6);
  ctx.fill();
  ctx.stroke();

  // Inner dark shadow well & recessed burner ring
  ctx.fillStyle = '#110D0F';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.6, ry * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.62, ry * 0.6, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 4 cast-iron grate cross arms
  ctx.strokeStyle = '#52494E';
  ctx.lineWidth = Math.max(3, rx * 0.16);
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.82, cy - ry * 0.78);
  ctx.lineTo(cx - rx * 0.25, cy - ry * 0.22);
  ctx.moveTo(cx + rx * 0.82, cy - ry * 0.78);
  ctx.lineTo(cx + rx * 0.25, cy - ry * 0.22);
  ctx.moveTo(cx - rx * 0.82, cy + ry * 0.78);
  ctx.lineTo(cx - rx * 0.25, cy + ry * 0.22);
  ctx.moveTo(cx + rx * 0.82, cy + ry * 0.78);
  ctx.lineTo(cx + rx * 0.25, cy + ry * 0.22);
  ctx.stroke();

  // Crisp subtle metallic specular edge on arms
  ctx.strokeStyle = '#9E9399';
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.78, cy - ry * 0.78);
  ctx.lineTo(cx - rx * 0.28, cy - ry * 0.26);
  ctx.moveTo(cx + rx * 0.78, cy - ry * 0.78);
  ctx.lineTo(cx + rx * 0.28, cy - ry * 0.26);
  ctx.stroke();

  // Center burner gas cap with metallic bevel
  ctx.fillStyle = makeVertGrad(ctx, cy - ry * 0.25, cy + ry * 0.25, [
    [0, '#6B6066'],
    [1, '#262023']
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.28, ry * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawVintageOneBurnerStove(
  ctx: CanvasRenderingContext2D,
  bp: StationBlueprint,
  burnerCount: number,
  restaurantId: RestaurantId,
  eq: EquipmentState
): void {
  const cx = bp.x + bp.w / 2;
  const topH = bp.h * 0.66;
  const frontY = bp.y + topH;
  const frontH = bp.h - topH - 6;

  drawFeet(ctx, bp.x, bp.y, bp.w, bp.h);

  // Cream-stone front body with vertical shading
  ctx.fillStyle = makeVertGrad(ctx, frontY, bp.y + bp.h - 6, [
    [0, '#CDBB9F'],
    [1, '#A6937B']
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(bp.x + 2, bp.y + 3, bp.w - 4, bp.h - 9, 10);
  ctx.fill();
  ctx.stroke();

  // Lighter stone cooktop surface
  ctx.fillStyle = makeVertGrad(ctx, bp.y + 3, bp.y + topH + 1, [
    [0, '#F1E6D4'],
    [1, '#D5C3AB']
  ]);
  ctx.beginPath();
  ctx.roundRect(bp.x + 2, bp.y + 3, bp.w - 4, topH - 2, [10, 10, 4, 4]);
  ctx.fill();
  ctx.stroke();

  // Soft cream bevel highlight along front lip + brushed chrome backsplash rim
  ctx.fillStyle = 'rgba(255, 252, 244, 0.72)';
  ctx.fillRect(bp.x + 6, frontY - 3, bp.w - 12, 3);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.fillRect(bp.x + 6, bp.y + 4.5, bp.w - 12, 2.2);

  // Subtle sculpted chrome side trim brackets
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(bp.x + 3.5, frontY + 3, 2.5, frontH - 6);
  ctx.fillRect(bp.x + bp.w - 6, frontY + 3, 2.5, frontH - 6);

  // Subtle tasteful vintage patina spots on lower corners
  ctx.fillStyle = 'rgba(139, 90, 52, 0.28)';
  ctx.beginPath();
  ctx.ellipse(bp.x + 14, frontY + frontH - 6, 8, 4, -0.2, 0, Math.PI * 2);
  ctx.ellipse(bp.x + bp.w - 15, frontY + 11, 7, 5, 0.3, 0, Math.PI * 2);
  ctx.fill();

  // Single empty dark cast-iron cross grate
  const pos = getBurnerPosition(bp, Math.max(1, burnerCount), 0, restaurantId, eq);
  drawCastIronGrate(ctx, pos.x, pos.y, 31, 24);

  // Centered vintage black knob with red vertical bar
  drawDialKnob(ctx, cx, frontY + frontH * 0.52, 10.5, '#EF4444', '#4B4446');
}

function drawRedTwoBurnerStove(
  ctx: CanvasRenderingContext2D,
  bp: StationBlueprint,
  burnerCount: number,
  restaurantId: RestaurantId,
  eq: EquipmentState
): void {
  const cx = bp.x + bp.w / 2;
  const topH = bp.h * 0.66;
  const frontY = bp.y + topH;
  const frontH = bp.h - topH - 6;

  drawFeet(ctx, bp.x, bp.y, bp.w, bp.h);

  // Cherry-red front panel with 3D vertical gradient
  ctx.fillStyle = makeVertGrad(ctx, frontY, bp.y + bp.h - 6, [
    [0, '#DD3522'],
    [1, '#A61D10']
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(bp.x + 2, bp.y + 3, bp.w - 4, bp.h - 9, 10);
  ctx.fill();
  ctx.stroke();

  // Cream bottom base strip
  ctx.fillStyle = '#F3E2C5';
  ctx.fillRect(bp.x + 4, bp.y + bp.h - 13, bp.w - 8, 5);

  // Glossy cherry-red cooktop
  ctx.fillStyle = makeVertGrad(ctx, bp.y + 3, bp.y + topH + 1, [
    [0, '#FF7257'],
    [0.55, '#EA3C26'],
    [1, '#C72716']
  ]);
  ctx.beginPath();
  ctx.roundRect(bp.x + 2, bp.y + 3, bp.w - 4, topH - 2, [10, 10, 4, 4]);
  ctx.fill();
  ctx.stroke();

  // Enameled glossy top-left specular gleam + sculpted chrome front lip trim
  ctx.fillStyle = 'rgba(255, 236, 224, 0.56)';
  ctx.fillRect(bp.x + 7, bp.y + 4.5, bp.w - 14, 2.2);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(bp.x + 6, frontY - 2.6, bp.w - 12, 2.4);

  // 2 empty dark cast-iron grates
  const count = Math.max(2, burnerCount);
  for (let i = 0; i < count; i++) {
    const pos = getBurnerPosition(bp, count, i, restaurantId, eq);
    drawCastIronGrate(ctx, pos.x, pos.y, 19, 22);
  }

  // 2 dials + center vents
  const knobY = frontY + frontH * 0.45;
  drawDialKnob(ctx, bp.x + 24, knobY, 8.5, '#F8FAFC');
  drawDialKnob(ctx, bp.x + bp.w - 24, knobY, 8.5, '#F8FAFC');
  drawVentSlots(ctx, cx, knobY, 18);
}

function drawBlueFourBurnerStove(
  ctx: CanvasRenderingContext2D,
  bp: StationBlueprint,
  burnerCount: number,
  restaurantId: RestaurantId,
  eq: EquipmentState
): void {
  const topH = bp.h * 0.67;
  const frontY = bp.y + topH;
  const frontH = bp.h - topH - 6;

  drawFeet(ctx, bp.x, bp.y, bp.w, bp.h);

  // Royal-blue pro front housing
  ctx.fillStyle = makeVertGrad(ctx, frontY, bp.y + bp.h - 6, [
    [0, '#3B82F6'],
    [1, '#1A4B8F']
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(bp.x + 2, bp.y + 3, bp.w - 4, bp.h - 9, 9);
  ctx.fill();
  ctx.stroke();

  // Brushed chrome lower trim
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(bp.x + 4, bp.y + bp.h - 12, bp.w - 8, 4.5);

  // Brushed stainless steel cooktop
  ctx.fillStyle = makeVertGrad(ctx, bp.y + 3, bp.y + topH + 1, [
    [0, '#F8FAFC'],
    [0.55, '#E2E8F0'],
    [1, '#CBD5E1']
  ]);
  ctx.beginPath();
  ctx.roundRect(bp.x + 2, bp.y + 3, bp.w - 4, topH - 2, [9, 9, 4, 4]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.fillRect(bp.x + 6, frontY - 3, bp.w - 12, 3);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.beginPath();
  ctx.moveTo(bp.x + 14, bp.y + 4);
  ctx.lineTo(bp.x + 36, bp.y + 4);
  ctx.lineTo(bp.x + 20, bp.y + topH);
  ctx.lineTo(bp.x + 6, bp.y + topH);
  ctx.closePath();
  ctx.fill();

  // 4 empty cast-iron grates in 2x2 grid
  const count = Math.max(4, burnerCount);
  for (let i = 0; i < count; i++) {
    const pos = getBurnerPosition(bp, count, i, restaurantId, eq);
    drawCastIronGrate(ctx, pos.x, pos.y, 18.5, 13);
  }

  // 4 silver-rimmed dials across the royal-blue panel
  const knobY = frontY + frontH * 0.45;
  for (let i = 0; i < 4; i++) {
    const kx = bp.x + 15 + i * ((bp.w - 30) / 3);
    drawDialKnob(ctx, kx, knobY, 6.2, '#F8FAFC');
  }
}

function drawOrangeGriddle(ctx: CanvasRenderingContext2D, bp: StationBlueprint): void {
  const cx = bp.x + bp.w / 2;
  const topH = bp.h * 0.65;
  const frontY = bp.y + topH;
  const frontH = bp.h - topH - 6;

  drawFeet(ctx, bp.x, bp.y, bp.w, bp.h);

  // Bright orange commercial housing with 3D gradient
  ctx.fillStyle = makeVertGrad(ctx, bp.y + 3, bp.y + bp.h - 6, [
    [0, '#F47621'],
    [1, '#B84208']
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(bp.x + 2, bp.y + 3, bp.w - 4, bp.h - 9, 9);
  ctx.fill();
  ctx.stroke();

  // Top orange backsplash trim
  ctx.fillStyle = makeVertGrad(ctx, bp.y + 3, bp.y + 13, [
    [0, '#FB923C'],
    [1, '#EA580C']
  ]);
  ctx.beginPath();
  ctx.roundRect(bp.x + 4, bp.y + 3, bp.w - 8, 10, [7, 7, 2, 2]);
  ctx.fill();
  ctx.stroke();

  // Side splash guards & dark brushed-steel flat-top cookplate
  ctx.fillStyle = '#4A4448';
  ctx.beginPath();
  ctx.roundRect(bp.x + 4, bp.y + 11, bp.w - 8, topH - 10, 4);
  ctx.fill();
  ctx.stroke();

  // Clean brushed steel cook surface with subtle vertical metallic sheen
  ctx.fillStyle = makeVertGrad(ctx, bp.y + 16, bp.y + topH - 6, [
    [0, '#7E767A'],
    [0.5, '#686064'],
    [1, '#524B4F']
  ]);
  ctx.beginPath();
  ctx.roundRect(bp.x + 8, bp.y + 16, bp.w - 16, topH - 22, 3);
  ctx.fill();
  ctx.stroke();

  // Subtle brushed metal sheen diagonal stripe
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.moveTo(bp.x + 14, bp.y + 17);
  ctx.lineTo(bp.x + 36, bp.y + 17);
  ctx.lineTo(bp.x + 22, bp.y + topH - 7);
  ctx.lineTo(bp.x + 10, bp.y + topH - 7);
  ctx.closePath();
  ctx.fill();

  // Front grease trough channel
  ctx.fillStyle = '#292427';
  ctx.fillRect(bp.x + 9, bp.y + topH - 9, bp.w - 18, 3);

  // Front glossy highlight
  ctx.fillStyle = 'rgba(255, 224, 190, 0.45)';
  ctx.fillRect(bp.x + 6, frontY + 1, bp.w - 12, 3);

  // 2 knobs + center vents
  const knobY = frontY + frontH * 0.4;
  drawDialKnob(ctx, bp.x + 23, knobY, 7.2, '#EF4444');
  drawDialKnob(ctx, bp.x + bp.w - 23, knobY, 7.2, '#EF4444');
  drawVentSlots(ctx, cx, knobY, 16);

  // Silver slide-out grease drawer at bottom
  ctx.fillStyle = makeVertGrad(ctx, bp.y + bp.h - 14, bp.y + bp.h - 6, [
    [0, '#D1D5DB'],
    [1, '#94A3B8']
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(bp.x + 16, bp.y + bp.h - 14, bp.w - 32, 8, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.roundRect(cx - 10, bp.y + bp.h - 12, 20, 4, 2);
  ctx.fill();
  ctx.stroke();
}

function drawMintInductionStoveBase(
  ctx: CanvasRenderingContext2D,
  bp: StationBlueprint,
  burnerCount: number,
  restaurantId: RestaurantId,
  eq: EquipmentState
): void {
  const cx = bp.x + bp.w / 2;
  const topH = bp.h * 0.66;
  const frontY = bp.y + topH;
  const frontH = bp.h - topH - 6;

  drawFeet(ctx, bp.x, bp.y, bp.w, bp.h);

  // Mint-green housing with 3D vertical gradient
  ctx.fillStyle = makeVertGrad(ctx, frontY, bp.y + bp.h - 6, [
    [0, '#7ED99E'],
    [1, '#469A64']
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(bp.x + 2, bp.y + 3, bp.w - 4, bp.h - 9, 9);
  ctx.fill();
  ctx.stroke();

  // Brushed chrome bezel top
  ctx.fillStyle = makeVertGrad(ctx, bp.y + 3, bp.y + topH + 1, [
    [0, '#F1F5F9'],
    [1, '#CBD5E1']
  ]);
  ctx.beginPath();
  ctx.roundRect(bp.x + 2, bp.y + 3, bp.w - 4, topH - 2, [9, 9, 4, 4]);
  ctx.fill();
  ctx.stroke();

  // Sleek dark glass-ceramic induction deck
  ctx.fillStyle = makeVertGrad(ctx, bp.y + 8, bp.y + topH - 5, [
    [0, '#2B2F3B'],
    [1, '#1A1D26']
  ]);
  ctx.beginPath();
  ctx.roundRect(bp.x + 7, bp.y + 8, bp.w - 14, topH - 13, 5);
  ctx.fill();
  ctx.stroke();

  // Subtle glass reflection streak
  ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
  ctx.beginPath();
  ctx.moveTo(bp.x + 12, bp.y + 9);
  ctx.lineTo(bp.x + 30, bp.y + 9);
  ctx.lineTo(bp.x + 15, bp.y + topH - 6);
  ctx.lineTo(bp.x + 8, bp.y + topH - 6);
  ctx.closePath();
  ctx.fill();

  // Clean static idle induction rings (active cyan pulsing rings render dynamically)
  const count = Math.max(2, burnerCount);
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.28)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < count; i++) {
    const pos = getBurnerPosition(bp, count, i, restaurantId, eq);
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y, 16, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y, 9, 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Recessed dark control panel with emerald LED indicator bars
  ctx.fillStyle = '#22252D';
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bp.x + 10, frontY + 4, bp.w - 20, frontH - 9, 5);
  ctx.fill();
  ctx.stroke();

  const knobY = frontY + frontH * 0.48;
  drawDialKnob(ctx, bp.x + 23, knobY, 6.8, '#34D399', '#34D399');
  drawDialKnob(ctx, bp.x + bp.w - 23, knobY, 6.8, '#34D399', '#34D399');

  // Glowing green LED status bars
  ctx.fillStyle = '#34D399';
  ctx.fillRect(cx - 12, knobY - 4, 13, 2.5);
  ctx.fillRect(cx - 12, knobY + 1.5, 9, 2.5);
  ctx.beginPath();
  ctx.arc(cx + 8, knobY, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawPizzaOvenSingleBase(ctx: CanvasRenderingContext2D, bp: StationBlueprint): void {
  const cx = bp.x + bp.w / 2;

  drawFeet(ctx, bp.x, bp.y, bp.w, bp.h);

  // Chimney stack on top with brushed metallic shading
  ctx.fillStyle = makeHorizGrad(ctx, cx - 11, cx + 11, [
    [0, '#5A5054'],
    [0.5, '#3E363A'],
    [1, '#262023']
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(cx - 11, bp.y - 2, 22, 13, [4, 4, 2, 2]);
  ctx.fill();
  ctx.stroke();

  // Warm terracotta brick wood-fired oven body with 3D gradient
  ctx.fillStyle = makeVertGrad(ctx, bp.y + 8, bp.y + bp.h - 6, [
    [0, '#E3784C'],
    [0.55, '#C4532E'],
    [1, '#923618']
  ]);
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(bp.x + 3, bp.y + 8, bp.w - 6, bp.h - 14, [24, 24, 9, 9]);
  ctx.fill();
  ctx.stroke();

  // Warm top-left dome highlight
  ctx.fillStyle = 'rgba(255, 232, 204, 0.28)';
  ctx.beginPath();
  ctx.ellipse(bp.x + bp.w * 0.34, bp.y + 18, bp.w * 0.22, 5, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Staggered brick courses with subtle mortar shadow
  ctx.strokeStyle = 'rgba(72, 27, 14, 0.38)';
  ctx.lineWidth = 1.4;
  for (let row = 0; row < 4; row++) {
    const ry = bp.y + 22 + row * 20;
    ctx.beginPath();
    ctx.moveTo(bp.x + 6, ry);
    ctx.lineTo(bp.x + bp.w - 6, ry);
    const offset = row % 2 === 0 ? 14 : 24;
    for (let bx = bp.x + offset; bx < bp.x + bp.w - 10; bx += 22) {
      ctx.moveTo(bx, ry - 10);
      ctx.lineTo(bx, ry);
    }
    ctx.stroke();
  }

  // Cream stone shelf base
  ctx.fillStyle = makeVertGrad(ctx, bp.y + bp.h - 24, bp.y + bp.h - 9, [
    [0, '#FAF0DA'],
    [0.55, '#EBD5B0'],
    [1, '#CCA97B']
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(bp.x + 2, bp.y + bp.h - 24, bp.w - 4, 15, 5);
  ctx.fill();
  ctx.stroke();

  // Arched brick oven mouth with deeper stone vault ring & soot-warmed depth
  const archX = bp.x + 15;
  const archW = bp.w - 30;
  const archTop = bp.y + 32;
  const archBot = bp.y + bp.h - 24;

  // Outer sculpted brick arch voussoir ring
  ctx.strokeStyle = '#7C2D12';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(archX - 2, archBot);
  ctx.lineTo(archX - 2, archTop + 20);
  ctx.quadraticCurveTo(cx, archTop - 12, archX + archW + 2, archTop + 20);
  ctx.lineTo(archX + archW + 2, archBot);
  ctx.stroke();

  ctx.fillStyle = makeVertGrad(ctx, archTop, archBot, [
    [0, '#120806'],
    [0.6, '#2A120C'],
    [1, '#4B2116']
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(archX, archBot);
  ctx.lineTo(archX, archTop + 20);
  ctx.quadraticCurveTo(cx, archTop - 10, archX + archW, archTop + 20);
  ctx.lineTo(archX + archW, archBot);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing hearth floor stone inside oven mouth
  ctx.fillStyle = 'rgba(217, 119, 6, 0.28)';
  ctx.fillRect(archX + 3, archBot - 5, archW - 6, 3.5);
}

function drawPizzaOvenDoubleBase(ctx: CanvasRenderingContext2D, bp: StationBlueprint): void {
  const cx = bp.x + bp.w / 2;
  drawFeet(ctx, bp.x, bp.y, bp.w, bp.h);

  // Dark top chimney cap
  ctx.fillStyle = makeHorizGrad(ctx, cx - 10, cx + 10, [
    [0, '#5A5054'],
    [1, '#2B2427']
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(cx - 10, bp.y - 2, 20, 11, [4, 4, 2, 2]);
  ctx.fill();
  ctx.stroke();

  // Cream double-deck oven casing with 3D vertical shading
  ctx.fillStyle = makeVertGrad(ctx, bp.y + 7, bp.y + bp.h - 6, [
    [0, '#FFF0D2'],
    [0.6, '#F2D6A8'],
    [1, '#D6B483']
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(bp.x + 2, bp.y + 7, bp.w - 4, bp.h - 13, 9);
  ctx.fill();
  ctx.stroke();

  // Deck divider horizontal line & right control column divider
  const midY = bp.y + bp.h * 0.51;
  const ctrlX = bp.x + bp.w * 0.77;
  ctx.strokeStyle = '#B89B72';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bp.x + 4, midY);
  ctx.lineTo(bp.x + bp.w - 4, midY);
  ctx.moveTo(ctrlX, bp.y + 9);
  ctx.lineTo(ctrlX, bp.y + bp.h - 8);
  ctx.stroke();

  // Draw 2 arched stone oven decks (static base; hearth glow & active LEDs render dynamically)
  const decks = [
    { y: bp.y + 13, h: midY - (bp.y + 13) - 4 },
    { y: midY + 4, h: bp.y + bp.h - 12 - (midY + 4) }
  ];

  for (let idx = 0; idx < decks.length; idx++) {
    const dk = decks[idx];
    const chX = bp.x + 12;
    const chW = ctrlX - chX - 5;

    // Left chrome door handle
    ctx.fillStyle = '#4B4549';
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(bp.x + 5, dk.y + 8, 4.5, dk.h - 16, 2);
    ctx.fill();
    ctx.stroke();

    // Recessed chamber mouth
    ctx.fillStyle = '#2B1712';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(chX, dk.y + 3, chW, dk.h - 5, [14, 14, 4, 4]);
    ctx.fill();
    ctx.stroke();

    // Right-side oven dials & idle pilot light
    const kx = ctrlX + (bp.x + bp.w - 4 - ctrlX) / 2;
    drawDialKnob(ctx, kx, dk.y + dk.h * 0.36, 5.2, '#F8FAFC', '#64748B');
    drawDialKnob(ctx, kx, dk.y + dk.h * 0.75, 5.2, '#F8FAFC', '#64748B');
    ctx.fillStyle = '#9A3412';
    ctx.beginPath();
    ctx.arc(kx + 5, dk.y + 7, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEspressoStationBase(ctx: CanvasRenderingContext2D, bp: StationBlueprint): void {
  const cx = bp.x + bp.w / 2;

  drawFeet(ctx, bp.x, bp.y, bp.w, bp.h);

  // Glass coffee bean hopper on top with translucent sky-cream reflection
  ctx.fillStyle = makeVertGrad(ctx, bp.y - 1, bp.y + 17, [
    [0, '#F0F9FF'],
    [0.5, '#BAE6FD'],
    [1, '#7DD3FC']
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(cx - 19, bp.y - 1, 38, 18, 7);
  ctx.fill();
  ctx.stroke();

  // Roasted coffee beans shaded inside hopper
  for (const [bx, by] of [
    [-9, 9],
    [0, 10],
    [9, 9],
    [-4, 5],
    [5, 5]
  ]) {
    ctx.fillStyle = '#4B2512';
    ctx.beginPath();
    ctx.ellipse(cx + bx, bp.y + by, 5, 3.2, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8B4D2B';
    ctx.beginPath();
    ctx.ellipse(cx + bx - 1, bp.y + by - 0.8, 2.8, 1.5, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Glass specular highlight streak on hopper
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.beginPath();
  ctx.roundRect(cx - 15, bp.y + 3, 4.5, 11, 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.roundRect(cx + 11, bp.y + 4, 2.5, 9, 1.2);
  ctx.fill();

  // Hopper dark lid with subtle metallic bevel
  ctx.fillStyle = makeVertGrad(ctx, bp.y - 3, bp.y + 3, [
    [0, '#62565B'],
    [1, '#2D2629']
  ]);
  ctx.beginPath();
  ctx.roundRect(cx - 16, bp.y - 3, 32, 6, 3);
  ctx.fill();
  ctx.stroke();

  // Retro emerald/mint espresso machine body with 3D vertical & warm shading
  ctx.fillStyle = makeVertGrad(ctx, bp.y + 15, bp.y + bp.h - 6, [
    [0, '#80D99C'],
    [0.45, '#59B87A'],
    [1, '#3B8E58']
  ]);
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(bp.x + 6, bp.y + 15, bp.w - 12, bp.h - 21, 9);
  ctx.fill();
  ctx.stroke();

  // Upper mint header hood with glossy highlight
  ctx.fillStyle = makeVertGrad(ctx, bp.y + 15, bp.y + 44, [
    [0, '#A8EEBD'],
    [1, '#6BC88A']
  ]);
  ctx.beginPath();
  ctx.roundRect(bp.x + 6, bp.y + 15, bp.w - 12, 29, [9, 9, 5, 5]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
  ctx.beginPath();
  ctx.roundRect(bp.x + 11, bp.y + 17.5, bp.w - 22, 3, 1.5);
  ctx.fill();

  // Recessed darker espresso brew alcove behind group head
  ctx.fillStyle = 'rgba(22, 72, 42, 0.34)';
  ctx.beginPath();
  ctx.roundRect(bp.x + 12, bp.y + 45, bp.w - 24, Math.max(10, bp.h - 69), 4);
  ctx.fill();

  // Center cream pressure gauge dial with sculpted brass bezel & needle
  ctx.fillStyle = makeVertGrad(ctx, bp.y + 18, bp.y + 40, [
    [0, '#FDE68A'],
    [0.5, '#D97706'],
    [1, '#92400E']
  ]);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(cx, bp.y + 29, 10.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFDF5';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(cx, bp.y + 29, 8.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#9A4E16';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx, bp.y + 29);
  ctx.lineTo(cx + 4.5, bp.y + 24.5);
  ctx.stroke();
  ctx.fillStyle = '#78350F';
  ctx.beginPath();
  ctx.arc(cx, bp.y + 29, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Twin dark power buttons with chrome rings & green LEDs
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 1.8;
  for (const dx of [-24, 24]) {
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.arc(cx + dx, bp.y + 29, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#262932';
    ctx.beginPath();
    ctx.arc(cx + dx, bp.y + 29, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#16A34A';
    ctx.beginPath();
    ctx.arc(cx + dx, bp.y + 29, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Chrome & brass group head with vertical metallic gradient & walnut portafilter handle
  ctx.fillStyle = makeVertGrad(ctx, bp.y + 44, bp.y + 55, [
    [0, '#FEF3C7'],
    [0.35, '#F8FAFC'],
    [0.7, '#CBD5E1'],
    [1, '#94A3B8']
  ]);
  ctx.beginPath();
  ctx.roundRect(cx - 11, bp.y + 44, 22, 11, 3);
  ctx.fill();
  ctx.stroke();

  // Brass portafilter basket collar sheen
  ctx.fillStyle = '#D97706';
  ctx.beginPath();
  ctx.roundRect(cx - 8, bp.y + 50, 16, 4.5, 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#4A2614';
  ctx.beginPath();
  ctx.moveTo(cx + 8, bp.y + 48);
  ctx.lineTo(cx + 27, bp.y + 52);
  ctx.lineTo(cx + 25, bp.y + 58);
  ctx.lineTo(cx + 7, bp.y + 54);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Side chrome steam wand
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(bp.x + bp.w - 9, bp.y + 44);
  ctx.lineTo(bp.x + bp.w - 3, bp.y + 62);
  ctx.stroke();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(bp.x + bp.w - 9, bp.y + 44);
  ctx.lineTo(bp.x + bp.w - 3, bp.y + 62);
  ctx.stroke();

  // EMPTY chrome slotted drip tray at bottom (cup & streams appear dynamically!)
  const trayY = bp.y + bp.h - 24;
  ctx.fillStyle = makeVertGrad(ctx, trayY, trayY + 12, [
    [0, '#F8FAFC'],
    [1, '#94A3B8']
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bp.x + 11, trayY, bp.w - 22, 12, 3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2D2629';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(bp.x + 17 + i * 16, trayY + 3, 10, 2);
    ctx.fillRect(bp.x + 17 + i * 16, trayY + 7, 10, 2);
  }
}

function drawActiveBurnerOverlay(
  ctx: CanvasRenderingContext2D,
  b: BurnerSlot,
  bx: number,
  by: number,
  style: StoveStyle,
  burnerCount: number,
  time: number
): void {
  if (b.state === 'idle') return;

  const isSmall = burnerCount >= 3;
  const panR = isSmall ? 13 : 16.5;
  const itemSize = isSmall ? 26 : 31;
  const shake = b.state === 'burning' ? Math.sin(time * 34) * 2.5 : 0;
  const x = bx + shake;
  const y = by;

  const isGasStove =
    style === 'vintage_one' || style === 'red_two' || style === 'four_burner' || style === 'sushi_wok';
  const isInduction = style === 'precision' || style === 'michelin_induction';
  const isGriddle = style === 'griddle' || style === 'steak_hearth';
  const isEspresso = style === 'espresso';
  const isPizza = style === 'pizza_single' || style === 'pizza_double';

  // 1. Underneath flame / heat shimmer (using pre-cached glow stamps, 0 per-frame gradients!)
  if (isGasStove && (b.state === 'cooking' || b.state === 'burning')) {
    drawGlowStamp(
      ctx,
      b.state === 'burning' ? 'fire' : 'blue_flame',
      bx,
      by + 4,
      panR * 1.18,
      panR * 0.78,
      b.state === 'burning' ? 0.65 : 0.48
    );
    drawGasFlame(ctx, bx, by + 4, panR * 0.92, time, b.state === 'burning');
  } else if (isGriddle && (b.state === 'cooking' || b.state === 'burning')) {
    drawGlowStamp(
      ctx,
      b.state === 'burning' ? 'fire' : 'warm',
      bx,
      by + 2,
      panR * 1.15,
      panR * 0.72,
      0.42 + Math.sin(time * 14) * 0.14
    );
  }

  // 2. Vessel (cast-iron skillet, espresso cup, or pizza stone glow)
  if (isGasStove || isInduction) {
    drawCastIronPan(ctx, x, y - 1, panR);
  } else if (isEspresso) {
    // Steaming cream cup on drip tray
    ctx.fillStyle = '#FFF7E8';
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - 11, y - 8, 22, 16, [2, 2, 9, 9]);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + 12, y, 4.5, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
  } else if (isPizza) {
    // Subtle warm baking peel rim under the pizza
    ctx.fillStyle = '#D9944A';
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y + 3, panR * 1.05, panR * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 3. Ready / burning glow halos
  if (b.state === 'ready') {
    drawGlowRing(ctx, x, y - 4, panR + 4, '#FACC15', time);
  } else if (b.state === 'burning') {
    drawGlowRing(ctx, x, y - 4, panR + 5, '#EF4444', time);
  }

  // 4. Actual ingredient / dish sprite
  const spriteItem = b.state === 'cooking' ? b.inputItem : b.outputItem;
  if (spriteItem) {
    drawItemIcon(ctx, spriteItem, x, y - 5, itemSize);
  }

  // 4a. Ponto Perfeito sweet-spot pulsing golden ring (solid/alpha stroke, ZERO per-frame gradients!)
  const isPerfectWindow =
    b.state === 'ready' &&
    Boolean((b as BurnerSlot & { perfectWindow?: boolean }).perfectWindow);
  if (isPerfectWindow) {
    const sweetPulse = 0.5 + 0.5 * Math.sin(time * 11 + b.index);
    const ringR = panR + 3.5 + sweetPulse * 2.0;
    ctx.save();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.4 + sweetPulse * 0.7;
    ctx.globalAlpha = 0.68 + sweetPulse * 0.28;
    ctx.beginPath();
    ctx.arc(x, y - 4.5, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#FEF9C3';
    ctx.lineWidth = 1.3;
    ctx.globalAlpha = 0.52 + sweetPulse * 0.36;
    ctx.beginPath();
    ctx.arc(x, y - 4.5, ringR - 2.1, Math.PI * 1.12, Math.PI * 1.78);
    ctx.stroke();
    ctx.restore();
  }

  // 4b. Simmering pot bubbles / sizzling griddle sparks when actively cooking
  if (b.state === 'cooking') {
    if (isGasStove || isInduction) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 253, 245, 0.85)';
      for (let bi = 0; bi < 3; bi++) {
        const bpPhase = (time * 3.2 + bi * 0.35 + b.index * 0.2) % 1;
        const bxOff = Math.sin(bi * 2.3 + b.index) * (panR * 0.42);
        const byOff = -6 - bpPhase * 7;
        ctx.globalAlpha = Math.sin(bpPhase * Math.PI) * 0.85;
        ctx.beginPath();
        ctx.arc(x + bxOff, y + byOff, 1.8 - bpPhase * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (isGriddle) {
      ctx.save();
      ctx.fillStyle = '#FEF08A';
      for (let si = 0; si < 2; si++) {
        const spPhase = (time * 4.5 + si * 0.5) % 1;
        ctx.globalAlpha = Math.sin(spPhase * Math.PI) * 0.9;
        ctx.beginPath();
        ctx.arc(x + (si === 0 ? -7 : 7) * spPhase, y - 5 - spPhase * 11, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // 5. Rising soft steam wisps + pre-cached steam puff glow (or dark smoke when burning)
  if (b.state === 'cooking' || b.state === 'ready') {
    drawGlowStamp(ctx, 'steam', x, y - 16, 13, 10, 0.35 + Math.sin(time * 4 + b.index) * 0.08);
    drawSteamWisps(ctx, x, y - 13, time + b.index * 1.3, 'rgba(255, 253, 245, 0.72)');
  } else if (b.state === 'burning') {
    drawSteamWisps(ctx, x, y - 13, time * 1.7 + b.index, 'rgba(55, 65, 81, 0.78)');
  }

  // 6. Status badges & crisp progress gauge (enhanced for iPhone screen clarity)
  const barW = isSmall ? 34 : 42;
  const barY = y + (isSmall ? 12 : 15);

  if (b.state === 'cooking') {
    drawProgressBar(ctx, bx, barY, barW, b.progress, '#FBBF24');
  } else if (b.state === 'ready') {
    const readyBob = Math.sin(time * 7 + b.index) * 2.1;
    sprites.drawContain(ctx, 'ui/ui_ready', x + panR * 0.85, y - panR * 0.85 + readyBob, 21, 21);
    if (b.burnProgress > 0.3) {
      drawProgressBar(ctx, bx, barY, barW, 1 - b.burnProgress, '#EF4444', time);
    }
  } else if (b.state === 'burning') {
    const firePulse = 23 + Math.sin(time * 18) * 2.2;
    sprites.drawContain(ctx, 'ui/ui_fire', x + panR * 0.85, y - panR * 0.85, firePulse, firePulse);
    drawProgressBar(ctx, bx, barY, barW, 1 - b.burnProgress, '#DC2626', time);
  }
}

function drawGasFlame(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  time: number,
  intense: boolean
): void {
  for (let i = 0; i < FLAME_PETALS; i++) {
    const ang = (i / FLAME_PETALS) * Math.PI * 2 + Math.sin(time * 8 + i) * 0.1;
    const flick = 1 + Math.sin(time * 22 + i * 1.9) * 0.24;
    flameAng[i] = ang;
    flameFlick[i] = flick;
    flameFx[i] = cx + Math.cos(ang) * r * 0.84;
    flameFy[i] = cy + Math.sin(ang) * r * 0.56;
  }

  // Pass 1: batched outer flame petals (1 fill instead of 8)
  ctx.fillStyle = intense ? '#EF4444' : '#0EA5E9';
  ctx.beginPath();
  for (let i = 0; i < FLAME_PETALS; i++) {
    const ang = flameAng[i];
    const rx = 4.8 * flameFlick[i];
    const ry = 3.4 * flameFlick[i];
    ctx.moveTo(flameFx[i] + Math.cos(ang) * rx, flameFy[i] + Math.sin(ang) * rx);
    ctx.ellipse(flameFx[i], flameFy[i], rx, ry, ang, 0, Math.PI * 2);
  }
  ctx.fill();

  // Pass 2: batched flickering warm orange / sky-blue mid tips
  if (intense) {
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    for (let i = 0; i < FLAME_PETALS; i++) {
      const ang = flameAng[i];
      const mx = flameFx[i] + Math.cos(ang) * 1.1;
      const my = flameFy[i] + Math.sin(ang) * 0.8;
      const rx = 2.9 * flameFlick[i];
      const ry = 2.0 * flameFlick[i];
      ctx.moveTo(mx + Math.cos(ang) * rx, my + Math.sin(ang) * rx);
      ctx.ellipse(mx, my, rx, ry, ang, 0, Math.PI * 2);
    }
    ctx.fill();
  } else {
    ctx.fillStyle = '#FB923C';
    ctx.beginPath();
    for (let i = 0; i < FLAME_PETALS; i += 2) {
      const ang = flameAng[i];
      const mx = flameFx[i] + Math.cos(ang) * 1.1;
      const my = flameFy[i] + Math.sin(ang) * 0.8;
      const rx = 2.9 * flameFlick[i];
      const ry = 2.0 * flameFlick[i];
      ctx.moveTo(mx + Math.cos(ang) * rx, my + Math.sin(ang) * rx);
      ctx.ellipse(mx, my, rx, ry, ang, 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    for (let i = 1; i < FLAME_PETALS; i += 2) {
      const ang = flameAng[i];
      const mx = flameFx[i] + Math.cos(ang) * 1.1;
      const my = flameFy[i] + Math.sin(ang) * 0.8;
      const rx = 2.9 * flameFlick[i];
      const ry = 2.0 * flameFlick[i];
      ctx.moveTo(mx + Math.cos(ang) * rx, my + Math.sin(ang) * rx);
      ctx.ellipse(mx, my, rx, ry, ang, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  // Pass 3: batched hot inner core (1 fill instead of 8)
  ctx.fillStyle = intense ? '#FEF08A' : '#E0F2FE';
  ctx.beginPath();
  for (let i = 0; i < FLAME_PETALS; i++) {
    const ang = flameAng[i];
    const rx = 1.7 * flameFlick[i];
    const ry = 1.2 * flameFlick[i];
    ctx.moveTo(flameFx[i] + Math.cos(ang) * rx, flameFy[i] + Math.sin(ang) * rx);
    ctx.ellipse(flameFx[i], flameFy[i], rx, ry, ang, 0, Math.PI * 2);
  }
  ctx.fill();
}

function drawCastIronPan(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number
): void {
  // Pan handle angled neatly to top-right
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.72, cy - r * 0.15);
  ctx.lineTo(cx + r * 1.38, cy - r * 0.52);
  ctx.stroke();

  ctx.strokeStyle = '#3F3A42';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.72, cy - r * 0.15);
  ctx.lineTo(cx + r * 1.38, cy - r * 0.52);
  ctx.stroke();

  // Pan outer rim
  ctx.fillStyle = '#3A363D';
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 1, r, r * 0.68, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Dark pan interior
  ctx.fillStyle = '#232026';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 0.5, r * 0.82, r * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();

  // Specular rim arc
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 0.5, r * 0.9, r * 0.59, 0, Math.PI * 1.1, Math.PI * 1.85);
  ctx.stroke();
}

function drawSteamWisps(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  t: number,
  color: string
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  for (let i = -1; i <= 1; i += 2) {
    const phase = (t * 1.6 + (i > 0 ? 0.5 : 0)) % 1;
    const wy = y - phase * 14;
    const wx = cx + i * 5 + Math.sin(t * 6 + i) * 2.5;
    ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.85;
    ctx.beginPath();
    ctx.moveTo(wx, wy + 5);
    ctx.quadraticCurveTo(wx + 3 * i, wy, wx - i, wy - 5);
    ctx.stroke();
  }
  ctx.restore();
}

/* =========================================================================
 * 5. WARMING COUNTER (Balcão de Retirada / Balcão Aquecido)
 * ========================================================================= */

function drawWarmingCounter(
  ctx: CanvasRenderingContext2D,
  st: RuntimeStation,
  restaurantId: RestaurantId,
  eq: EquipmentState,
  time: number,
  cap: number,
  cacheScale: number
): void {
  const { bp } = st;
  const topH = bp.h * 0.62;
  const heated = eq.warmingLevel >= 2;
  const spotY = bp.y + topH * 0.56;

  const key = `warm|${bp.id}|${bp.w}x${bp.h}|${restaurantId}|l${eq.warmingLevel}|c${cap}|f${fontsVersion}|s${cacheScale}`;
  drawCachedStationBase(ctx, bp, key, cacheScale, (bCtx, lbp) => {
    const lcx = lbp.x + lbp.w / 2;
    const lSpotY = lbp.y + topH * 0.56;
    drawGroundShadow(bCtx, lbp.x, lbp.y, lbp.w, lbp.h);
    drawCounterPlinth(bCtx, lbp.x, lbp.y, lbp.w, lbp.h);

    const [bodyTop, bodyBot] =
      restaurantId === 'bakery'
        ? ['#D28DE2', '#9D57AF']
        : restaurantId === 'beach'
          ? ['#14B8A6', '#0B746A']
          : restaurantId === 'cafe'
            ? ['#B96E34', '#7B3F1B']
            : restaurantId === 'sushi_bar'
              ? ['#312E81', '#18153E']
              : restaurantId === 'steakhouse'
                ? ['#783B1E', '#461F0E']
                : restaurantId === 'michelin'
                  ? ['#543F2E', '#2E2118']
                  : ['#B96B35', '#7B3F1B'];

    bCtx.fillStyle = makeVertGrad(bCtx, lbp.y + topH, lbp.y + lbp.h - 4, [
      [0, bodyTop],
      [0.6, bodyTop],
      [1, bodyBot]
    ]);
    bCtx.strokeStyle = VISUAL_BIBLE.outline;
    bCtx.lineWidth = 2.6;
    bCtx.beginPath();
    bCtx.roundRect(lbp.x + 2, lbp.y + 2, lbp.w - 4, lbp.h - 6, 9);
    bCtx.fill();
    bCtx.stroke();

    // Sculpted walnut fascia panel border & subtle wood grain
    bCtx.strokeStyle = 'rgba(43, 27, 23, 0.28)';
    bCtx.lineWidth = 1.2;
    bCtx.beginPath();
    bCtx.roundRect(lbp.x + 6, lbp.y + topH + 5, lbp.w - 12, Math.max(8, lbp.h - topH - 13), 4);
    bCtx.stroke();

    bCtx.strokeStyle = 'rgba(43, 27, 23, 0.16)';
    bCtx.lineWidth = 1.1;
    bCtx.beginPath();
    bCtx.moveTo(lbp.x + 10, lbp.y + topH + 10);
    bCtx.lineTo(lbp.x + lbp.w - 10, lbp.y + topH + 10);
    bCtx.stroke();

    // Thick rounded polished cream-ivory marble countertop overhang
    bCtx.fillStyle = makeVertGrad(bCtx, lbp.y + 2, lbp.y + topH + 2, [
      [0, heated ? '#FFF9EA' : '#FFFDF8'],
      [0.68, heated ? '#FDE6B8' : '#F3E5CE'],
      [1, heated ? '#EBC68B' : '#DECAA8']
    ]);
    bCtx.strokeStyle = VISUAL_BIBLE.outline;
    bCtx.lineWidth = 2.6;
    bCtx.beginPath();
    bCtx.roundRect(lbp.x, lbp.y + 2, lbp.w, topH, [10, 10, 5, 5]);
    bCtx.fill();
    bCtx.stroke();

    // Subtle warm marble veining on top slab
    bCtx.strokeStyle = 'rgba(180, 148, 112, 0.20)';
    bCtx.lineWidth = 1.1;
    bCtx.beginPath();
    bCtx.moveTo(lbp.x + 12, lbp.y + 12);
    bCtx.quadraticCurveTo(lbp.x + 30, lbp.y + 7, lbp.x + 44, lbp.y + 18);
    bCtx.moveTo(lbp.x + lbp.w - 42, lbp.y + 9);
    bCtx.quadraticCurveTo(lbp.x + lbp.w - 22, lbp.y + 19, lbp.x + lbp.w - 10, lbp.y + 13);
    bCtx.stroke();

    bCtx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    bCtx.beginPath();
    bCtx.roundRect(lbp.x + 6, lbp.y + 4, lbp.w - 12, 2.8, 1.4);
    bCtx.fill();

    // Iconic warm golden under-rim luminescence directly below overhanging marble lip
    const stripY = lbp.y + topH + 2.0;
    bCtx.fillStyle = makeVertGrad(bCtx, stripY, stripY + 12, [
      [0, heated ? 'rgba(255, 248, 178, 0.98)' : 'rgba(254, 236, 152, 0.94)'],
      [0.32, heated ? 'rgba(251, 191, 36, 0.80)' : 'rgba(245, 158, 11, 0.54)'],
      [0.72, heated ? 'rgba(245, 158, 11, 0.28)' : 'rgba(217, 119, 6, 0.16)'],
      [1, 'rgba(245, 158, 11, 0)']
    ]);
    bCtx.fillRect(lbp.x + 3.5, stripY, lbp.w - 7, 12);

    bCtx.fillStyle = heated ? '#FEF08A' : '#FDE68A';
    bCtx.fillRect(lbp.x + 5, stripY, lbp.w - 10, 2.6);

    // Recessed dish wells with concave inner rim shading
    const coasterRx = Math.min(17, Math.max(11, lbp.w / (cap * 2) - 2));
    const coasterRy = Math.max(6.5, coasterRx * 0.54);
    for (let i = 0; i < cap; i++) {
      const px = lbp.x + ((i + 0.5) * lbp.w) / cap;
      bCtx.fillStyle = heated ? 'rgba(217, 119, 6, 0.10)' : 'rgba(139, 90, 43, 0.08)';
      bCtx.strokeStyle = heated ? 'rgba(180, 83, 9, 0.40)' : 'rgba(106, 53, 22, 0.26)';
      bCtx.lineWidth = 1.5;
      bCtx.beginPath();
      bCtx.ellipse(px, lSpotY, coasterRx, coasterRy, 0, 0, Math.PI * 2);
      bCtx.fill();
      bCtx.stroke();

      // Subtle upper concave inner rim shadow inside dish well
      bCtx.strokeStyle = 'rgba(106, 53, 22, 0.18)';
      bCtx.lineWidth = 1.2;
      bCtx.beginPath();
      bCtx.ellipse(px, lSpotY + 0.8, coasterRx * 0.88, coasterRy * 0.84, 0, Math.PI * 1.08, Math.PI * 1.92);
      bCtx.stroke();
    }

    const label = heated ? 'Balcão Aquecido' : lbp.label;
    drawOutlinedLabel(bCtx, label, lcx, lbp.y + lbp.h - 3.5, lbp.w < 150 ? '800 10.5px Nunito, sans-serif' : '800 11.5px Nunito, sans-serif');
  });

  // Animated warm golden heat-lamp glow cones across coaster spots at Lv2/Lv3
  if (heated) {
    const pulse = (0.18 + Math.sin(time * 4) * 0.04) * (eq.warmingLevel >= 3 ? 1.5 : 1);
    for (let i = 0; i < cap; i++) {
      const px = bp.x + ((i + 0.5) * bp.w) / cap;
      drawGlowStamp(ctx, 'warm', px, spotY, 20, 12, pulse);
    }
  }

  // Placed dishes / items on gorgeous porcelain plates with sliding counter shine
  const items = st.warmingItems || [];
  const slotCount = Math.max(cap, items.length);
  const plateRx = Math.min(17, Math.max(11.5, bp.w / (slotCount * 2) - 1.5));
  const plateRy = Math.max(6.8, plateRx * 0.58);
  const iconSize = Math.min(29, Math.max(21, plateRx * 1.7));
  for (let idx = 0; idx < items.length; idx++) {
    const px = bp.x + ((idx + 0.5) * bp.w) / slotCount;
    drawPorcelainPlate(ctx, px, spotY, plateRx, plateRy, { warmGlow: heated });
    drawItemIcon(ctx, items[idx], px, spotY - 6, iconSize);

    // Sliding subtle gleam across plated dish
    const shinePhase = (time * 0.9 + idx * 0.35) % 1.4;
    if (shinePhase < 1) {
      ctx.save();
      ctx.globalAlpha = Math.sin(shinePhase * Math.PI) * 0.55;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(px - 8 + shinePhase * 16, spotY - 10, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Overhead heat-lamp arch bar drawn OVER dishes at Lv2 / Lv3
  if (heated) {
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(bp.x + 8, bp.y + 8);
    ctx.lineTo(bp.x + 8, bp.y - 3);
    ctx.lineTo(bp.x + bp.w - 8, bp.y - 3);
    ctx.lineTo(bp.x + bp.w - 8, bp.y + 8);
    ctx.stroke();

    ctx.strokeStyle = eq.warmingLevel >= 3 ? '#F59E0B' : '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bp.x + 8, bp.y + 8);
    ctx.lineTo(bp.x + 8, bp.y - 3);
    ctx.lineTo(bp.x + bp.w - 8, bp.y - 3);
    ctx.lineTo(bp.x + bp.w - 8, bp.y + 8);
    ctx.stroke();

    const lampCount = eq.warmingLevel >= 3 ? 3 : 2;
    for (let i = 0; i < lampCount; i++) {
      const lx = bp.x + ((i + 0.5) * (bp.w - 24)) / lampCount + 12;
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(lx, bp.y - 2, 4.5, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.ellipse(lx, bp.y - 1, 3.2, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/* =========================================================================
 * 6. PLATE STACK (Stacked drawPorcelainPlate!)
 * ========================================================================= */

function drawPlateStackStation(
  ctx: CanvasRenderingContext2D,
  st: RuntimeStation,
  cacheScale: number
): void {
  const { bp } = st;
  const count = st.cleanPlates ?? 4;
  const key = `plates|${bp.id}|${bp.w}x${bp.h}|n${count}|f${fontsVersion}|s${cacheScale}`;

  drawCachedStationBase(ctx, bp, key, cacheScale, (bCtx, lbp) => {
    const cx = lbp.x + lbp.w / 2;
    const topH = lbp.h * 0.62;

    drawGroundShadow(bCtx, lbp.x, lbp.y, lbp.w, lbp.h);
    drawCounterPlinth(bCtx, lbp.x, lbp.y, lbp.w, lbp.h);

    // Warm honey-wood cabinet with 3D vertical gradient
    bCtx.fillStyle = makeVertGrad(bCtx, lbp.y + 2, lbp.y + lbp.h - 4, [
      [0, '#C27437'],
      [0.55, '#9E5427'],
      [1, '#753917']
    ]);
    bCtx.strokeStyle = VISUAL_BIBLE.outline;
    bCtx.lineWidth = 2.6;
    bCtx.beginPath();
    bCtx.roundRect(lbp.x, lbp.y + 2, lbp.w, lbp.h - 6, 9);
    bCtx.fill();
    bCtx.stroke();

    // Golden-amber beveled top deck
    bCtx.fillStyle = makeVertGrad(bCtx, lbp.y + 2, lbp.y + topH + 2, [
      [0, '#FAD688'],
      [1, '#DF9441']
    ]);
    bCtx.beginPath();
    bCtx.roundRect(lbp.x, lbp.y + 2, lbp.w, topH, [9, 9, 4, 4]);
    bCtx.fill();
    bCtx.stroke();

    bCtx.fillStyle = 'rgba(255, 252, 232, 0.56)';
    bCtx.fillRect(lbp.x + 5, lbp.y + 3.8, lbp.w - 10, 2.2);

    // Deep shadowed recessed plate well cavity
    const wellX = lbp.x + 9;
    const wellY = lbp.y + 8;
    const wellW = lbp.w - 18;
    const wellH = topH - 12;
    bCtx.fillStyle = makeVertGrad(bCtx, wellY, wellY + wellH, [
      [0, '#8A4815'],
      [0.35, '#BA6E27'],
      [1, '#E6A753']
    ]);
    bCtx.beginPath();
    bCtx.roundRect(wellX, wellY, wellW, wellH, 8);
    bCtx.fill();

    // Inner AO shadow rim along top & left of plate well
    bCtx.strokeStyle = 'rgba(68, 30, 8, 0.42)';
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.roundRect(wellX + 0.5, wellY + 0.5, wellW - 1, wellH - 1, 7.5);
    bCtx.stroke();

    const stackBaseY = lbp.y + topH * 0.76;

    if (count > 0) {
      const visible = Math.min(5, count);
      const rx = 21;
      const ry = 8.6;
      const step = 4.4;

      if (visible === 1) {
        drawPorcelainPlate(bCtx, cx, stackBaseY - 2, rx, ry);
      } else {
        const topY = stackBaseY - (visible - 1) * step;

        // Single warm grounded contact shadow beneath the whole stack
        bCtx.fillStyle = 'rgba(43, 27, 23, 0.22)';
        bCtx.beginPath();
        bCtx.ellipse(cx, stackBaseY + 3.2, rx * 1.05, ry * 0.9, 0, 0, Math.PI * 2);
        bCtx.fill();

        // Single continuous bright porcelain stack silhouette (ONE #2B1B17 outer outline, zero black stripes!)
        const wallGrad = bCtx.createLinearGradient(cx - rx, 0, cx + rx, 0);
        wallGrad.addColorStop(0, '#FFFDF8');
        wallGrad.addColorStop(0.65, '#FFF8EE');
        wallGrad.addColorStop(1, '#E7DDD0');

        bCtx.fillStyle = wallGrad;
        bCtx.strokeStyle = VISUAL_BIBLE.outline;
        bCtx.lineWidth = 2.4;
        bCtx.beginPath();
        bCtx.ellipse(cx, topY, rx, ry, 0, Math.PI, Math.PI * 2);
        bCtx.lineTo(cx + rx, stackBaseY);
        bCtx.ellipse(cx, stackBaseY, rx, ry, 0, 0, Math.PI);
        bCtx.closePath();
        bCtx.fill();
        bCtx.stroke();

        // Delicate light ceramic rim seams between stacked plates (keeps stack bright cream-white!)
        for (let i = 0; i < visible - 1; i++) {
          const py = stackBaseY - i * step;
          bCtx.strokeStyle = '#B5A695';
          bCtx.lineWidth = 1.25;
          bCtx.beginPath();
          bCtx.ellipse(cx, py - step * 0.15, rx - 1.2, ry * 0.94, 0, 0.06 * Math.PI, 0.94 * Math.PI);
          bCtx.stroke();

          bCtx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
          bCtx.lineWidth = 1.1;
          bCtx.beginPath();
          bCtx.ellipse(cx, py + 0.9, rx - 1.8, ry * 0.88, 0, 0.14 * Math.PI, 0.82 * Math.PI);
          bCtx.stroke();
        }

        // Bright top porcelain plate face
        bCtx.fillStyle = '#FFFDF8';
        bCtx.beginPath();
        bCtx.ellipse(cx, topY, rx - 1.1, ry - 0.8, 0, 0, Math.PI * 2);
        bCtx.fill();

        bCtx.strokeStyle = '#C7BAA9';
        bCtx.lineWidth = 1.3;
        bCtx.beginPath();
        bCtx.ellipse(cx, topY, rx - 1.2, ry - 0.8, 0, 0.05 * Math.PI, 0.95 * Math.PI);
        bCtx.stroke();

        // Recessed inner porcelain dish well
        bCtx.fillStyle = '#F5EFE5';
        bCtx.strokeStyle = '#DCD2C3';
        bCtx.lineWidth = 1.2;
        bCtx.beginPath();
        bCtx.ellipse(cx, topY, rx * 0.68, ry * 0.6, 0, 0, Math.PI * 2);
        bCtx.fill();
        bCtx.stroke();

        // Crisp specular white arc highlight on top rim
        bCtx.strokeStyle = '#FFFFFF';
        bCtx.lineWidth = 1.7;
        bCtx.beginPath();
        bCtx.ellipse(cx, topY - 0.5, rx * 0.83, ry * 0.72, 0, Math.PI * 1.12, Math.PI * 1.72);
        bCtx.stroke();
      }
    } else {
      bCtx.strokeStyle = 'rgba(106, 53, 22, 0.35)';
      bCtx.lineWidth = 1.6;
      bCtx.setLineDash([4, 3]);
      bCtx.beginPath();
      bCtx.ellipse(cx, stackBaseY - 2, 19, 9, 0, 0, Math.PI * 2);
      bCtx.stroke();
      bCtx.setLineDash([]);
    }

    drawOutlinedLabel(bCtx, `Pratos: ${count}`, cx, lbp.y + lbp.h - 3.5, '700 11.5px Fredoka, sans-serif');
  });
}

/* =========================================================================
 * 7. SINK & DISHWASHER
 * ========================================================================= */

function drawSinkStation(
  ctx: CanvasRenderingContext2D,
  st: RuntimeStation,
  eq: EquipmentState,
  time: number,
  cacheScale: number
): void {
  const { bp } = st;
  const cx = bp.x + bp.w / 2;

  if (eq.sinkLevel >= 3) {
    const key = `dw|${bp.id}|${bp.w}x${bp.h}|f${fontsVersion}|s${cacheScale}`;
    const winX = bp.x + 11;
    const winY = bp.y + 24;
    const winW = bp.w - 22;
    const winH = bp.h - 33;

    drawCachedStationBase(ctx, bp, key, cacheScale, (bCtx, lbp) => {
      const lcx = lbp.x + lbp.w / 2;
      const lWinX = lbp.x + 11;
      const lWinY = lbp.y + 24;
      const lWinW = lbp.w - 22;
      const lWinH = lbp.h - 33;

      drawGroundShadow(bCtx, lbp.x, lbp.y, lbp.w, lbp.h);
      drawCounterPlinth(bCtx, lbp.x, lbp.y, lbp.w, lbp.h);

      // Brushed cream-stainless dishwasher housing
      bCtx.fillStyle = makeVertGrad(bCtx, lbp.y + 2, lbp.y + lbp.h - 4, [
        [0, '#F8FAFC'],
        [0.45, '#E2E8F0'],
        [1, '#94A3B8']
      ]);
      bCtx.strokeStyle = VISUAL_BIBLE.outline;
      bCtx.lineWidth = 2.6;
      bCtx.beginPath();
      bCtx.roundRect(lbp.x + 2, lbp.y + 2, lbp.w - 4, lbp.h - 6, 10);
      bCtx.fill();
      bCtx.stroke();

      // Top glossy rim highlight
      bCtx.fillStyle = 'rgba(255, 255, 255, 0.76)';
      bCtx.beginPath();
      bCtx.roundRect(lbp.x + 7, lbp.y + 4.2, lbp.w - 14, 2.5, 1.2);
      bCtx.fill();

      // Top control console strip with red, blue & chrome dials
      bCtx.fillStyle = makeVertGrad(bCtx, lbp.y + 7, lbp.y + 19, [
        [0, '#F1F5F9'],
        [1, '#CBD5E1']
      ]);
      bCtx.strokeStyle = VISUAL_BIBLE.outline;
      bCtx.lineWidth = 1.6;
      bCtx.beginPath();
      bCtx.roundRect(lbp.x + 7, lbp.y + 7.5, lbp.w - 14, 12, 4);
      bCtx.fill();
      bCtx.stroke();

      drawDialKnob(bCtx, lcx - 12, lbp.y + 13.5, 4.2, '#38BDF8', '#F8FAFC');
      drawDialKnob(bCtx, lcx + 2, lbp.y + 13.5, 3.6, '#EF4444', '#F8FAFC');
      drawDialKnob(bCtx, lcx + 15, lbp.y + 13.5, 3.6, '#3B82F6', '#F8FAFC');

      // Dark outer window bezel with inner shadow
      bCtx.fillStyle = '#334155';
      bCtx.strokeStyle = VISUAL_BIBLE.outline;
      bCtx.lineWidth = 2.2;
      bCtx.beginPath();
      bCtx.roundRect(lWinX - 2.5, lWinY - 2.5, lWinW + 5, lWinH + 5, 7.5);
      bCtx.fill();
      bCtx.stroke();

      // Vibrant aqua dishwasher glass window
      bCtx.fillStyle = makeVertGrad(bCtx, lWinY, lWinY + lWinH, [
        [0, '#67E8F9'],
        [0.45, '#06B6D4'],
        [1, '#0E7490']
      ]);
      bCtx.beginPath();
      bCtx.roundRect(lWinX, lWinY, lWinW, lWinH, 5.5);
      bCtx.fill();

      // Silhouetted sparkling clean plates stacked inside the aqua window
      bCtx.save();
      bCtx.beginPath();
      bCtx.roundRect(lWinX, lWinY, lWinW, lWinH, 5.5);
      bCtx.clip();

      bCtx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
      bCtx.lineWidth = 2;
      for (let pi = 0; pi < 3; pi++) {
        bCtx.beginPath();
        bCtx.arc(lcx - 10 + pi * 10, lWinY + lWinH * 0.72, 11, Math.PI * 1.15, Math.PI * 1.85);
        bCtx.stroke();
      }

      // Crisp diagonal glass reflections across aqua window
      bCtx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      bCtx.beginPath();
      bCtx.moveTo(lWinX + 8, lWinY);
      bCtx.lineTo(lWinX + 24, lWinY);
      bCtx.lineTo(lWinX + 9, lWinY + lWinH);
      bCtx.lineTo(lWinX - 4, lWinY + lWinH);
      bCtx.closePath();
      bCtx.fill();

      bCtx.fillStyle = 'rgba(255, 255, 255, 0.20)';
      bCtx.beginPath();
      bCtx.moveTo(lWinX + 29, lWinY);
      bCtx.lineTo(lWinX + 36, lWinY);
      bCtx.lineTo(lWinX + 21, lWinY + lWinH);
      bCtx.lineTo(lWinX + 14, lWinY + lWinH);
      bCtx.closePath();
      bCtx.fill();
      bCtx.restore();

      bCtx.strokeStyle = VISUAL_BIBLE.outline;
      bCtx.lineWidth = 1.8;
      bCtx.beginPath();
      bCtx.roundRect(lWinX, lWinY, lWinW, lWinH, 5.5);
      bCtx.stroke();
    });

    // Animated bubbly spray & sparkling water jets inside dishwasher window (0 per-frame gradients!)
    const activeWash = (st.washProgress || 0) > 0 || (st.dirtyCount || 0) > 0;
    const spraySpeed = activeWash ? 3.8 : 1.6;
    const dwCx = winX + winW * 0.5;
    const dwCy = winY + winH * 0.54;

    if (activeWash) {
      // Sweeping diagonal water spray jet inside aqua window
      const jetPhase = Math.sin(time * 9);
      ctx.save();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(winX + 8, winY + winH - 6);
      ctx.lineTo(winX + winW - 9, winY + 7 + jetPhase * 4);
      ctx.stroke();
      ctx.restore();
    }

    for (let bi = 0; bi < 5; bi++) {
      const bPhase = (time * spraySpeed + bi * 0.21) % 1;
      const bx = winX + 9 + ((bi * 15) % Math.max(12, winW - 18)) + Math.sin(time * 5 + bi) * 2.5;
      const by = winY + winH - 5 - bPhase * (winH - 10);
      const br = 1.7 + (bi % 3) * 0.7;
      ctx.save();
      ctx.globalAlpha = Math.sin(bPhase * Math.PI) * (activeWash ? 0.92 : 0.6);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Gentle center aqua sparkle
    drawGlowStamp(ctx, 'steam', dwCx, dwCy, 14, 10, activeWash ? 0.34 : 0.16);
  } else {
    const isLv2 = eq.sinkLevel >= 2;
    const key = `sink|${bp.id}|${bp.w}x${bp.h}|l${eq.sinkLevel}|f${fontsVersion}|s${cacheScale}`;

    const topH = bp.h * 0.66;
    const basinX = bp.x + 15;
    const basinY = bp.y + 16;
    const basinW = bp.w - 30;
    const basinH = topH - 18;
    const waterY = basinY + 6.5;
    const waterH = basinH - 8.5;
    const basinCx = basinX + basinW / 2;
    const waterCy = waterY + waterH * 0.54;
    const spoutTipX = basinCx + 4;
    const spoutTipY = basinY + 6.5;

    drawCachedStationBase(ctx, bp, key, cacheScale, (bCtx, lbp) => {
      const lcx = lbp.x + lbp.w / 2;
      const lTopH = lbp.h * 0.66;
      const lFrontY = lbp.y + lTopH;
      const lFrontH = lbp.h - lTopH - 4;
      const lBasinX = lbp.x + 15;
      const lBasinY = lbp.y + 16;
      const lBasinW = lbp.w - 30;
      const lBasinH = lTopH - 18;
      const lBasinCx = lBasinX + lBasinW / 2;

      drawGroundShadow(bCtx, lbp.x, lbp.y, lbp.w, lbp.h);
      drawCounterPlinth(bCtx, lbp.x, lbp.y, lbp.w, lbp.h);

      // 1. 2.5D Cabinet base (brushed steel / slate bistro cabinet)
      bCtx.fillStyle = makeVertGrad(bCtx, lbp.y + 5, lbp.y + lbp.h - 4, [
        [0, isLv2 ? '#D5E3EC' : '#CBD5E1'],
        [0.55, isLv2 ? '#93AEBF' : '#94A3B8'],
        [1, isLv2 ? '#5A7385' : '#64748B']
      ]);
      bCtx.strokeStyle = VISUAL_BIBLE.outline;
      bCtx.lineWidth = 2.6;
      bCtx.beginPath();
      bCtx.roundRect(lbp.x + 2, lbp.y + 5, lbp.w - 4, lbp.h - 9, 9);
      bCtx.fill();
      bCtx.stroke();

      // Recessed double cabinet doors on front fascia with inner bevel
      const doorY = lFrontY + 3;
      const doorH = Math.max(10, lFrontH - 5);
      const halfDoorW = (lbp.w - 20) / 2;
      for (const dx of [lbp.x + 8, lcx + 2]) {
        bCtx.fillStyle = isLv2 ? '#7C97A8' : '#7E8F9F';
        bCtx.strokeStyle = VISUAL_BIBLE.outline;
        bCtx.lineWidth = 1.6;
        bCtx.beginPath();
        bCtx.roundRect(dx, doorY, halfDoorW, doorH, 3);
        bCtx.fill();
        bCtx.stroke();

        bCtx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        bCtx.fillRect(dx + 2, doorY + 1.5, halfDoorW - 4, 1.5);
      }
      // Chrome cabinet handles flanking center seam
      bCtx.fillStyle = '#F8FAFC';
      bCtx.strokeStyle = VISUAL_BIBLE.outline;
      bCtx.lineWidth = 1.3;
      for (const hx of [lcx - 6.5, lcx + 4]) {
        bCtx.beginPath();
        bCtx.roundRect(hx, doorY + 3, 2.5, Math.max(5, doorH - 6), 1.2);
        bCtx.fill();
        bCtx.stroke();
      }

      // Drop shadow cast under overhanging stainless countertop
      bCtx.fillStyle = 'rgba(43, 27, 23, 0.24)';
      bCtx.fillRect(lbp.x + 4, lFrontY, lbp.w - 8, 3.5);

      // 2. Brushed stainless steel backsplash & countertop slab
      bCtx.fillStyle = makeVertGrad(bCtx, lbp.y + 1, lbp.y + 11, [
        [0, '#F8FAFC'],
        [1, '#CBD5E1']
      ]);
      bCtx.strokeStyle = VISUAL_BIBLE.outline;
      bCtx.lineWidth = 2.2;
      bCtx.beginPath();
      bCtx.roundRect(lbp.x + 4, lbp.y + 1, lbp.w - 8, 9, [5, 5, 2, 2]);
      bCtx.fill();
      bCtx.stroke();

      bCtx.fillStyle = makeVertGrad(bCtx, lbp.y + 6, lbp.y + lTopH + 2, [
        [0, '#F8FAFC'],
        [0.55, '#E2E8F0'],
        [1, '#CBD5E1']
      ]);
      bCtx.strokeStyle = VISUAL_BIBLE.outline;
      bCtx.lineWidth = 2.6;
      bCtx.beginPath();
      bCtx.roundRect(lbp.x + 2, lbp.y + 6, lbp.w - 4, lTopH - 4, [8, 8, 4, 4]);
      bCtx.fill();
      bCtx.stroke();

      // Subtle metallic rim gleam on stainless deck
      bCtx.fillStyle = 'rgba(255, 255, 255, 0.62)';
      bCtx.fillRect(lbp.x + 6, lbp.y + 7.5, lbp.w - 12, 2.4);

      // Left deck: mini liquid soap dispenser + pump spout + two-tone kitchen sponge
      const soapX = lbp.x + 6.2;
      const soapY = lbp.y + 13;
      bCtx.fillStyle = isLv2 ? '#F59E0B' : '#2DD4BF';
      bCtx.strokeStyle = VISUAL_BIBLE.outline;
      bCtx.lineWidth = 1.5;
      bCtx.beginPath();
      bCtx.roundRect(soapX, soapY + 3, 7, 9, 2.5);
      bCtx.fill();
      bCtx.stroke();
      bCtx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      bCtx.fillRect(soapX + 1.2, soapY + 4.2, 2, 6);
      bCtx.fillStyle = '#F8FAFC';
      bCtx.beginPath();
      bCtx.roundRect(soapX + 1.5, soapY + 0.5, 4, 3, 1);
      bCtx.fill();
      bCtx.stroke();
      bCtx.beginPath();
      bCtx.moveTo(soapX + 5.5, soapY + 1.5);
      bCtx.lineTo(soapX + 8.5, soapY + 2.5);
      bCtx.stroke();

      // Yellow/green sponge on lower-left ledge
      const spX = lbp.x + 5.5;
      const spY = lbp.y + 32;
      bCtx.fillStyle = '#16A34A';
      bCtx.beginPath();
      bCtx.roundRect(spX, spY + 4, 8, 4, 1.5);
      bCtx.fill();
      bCtx.stroke();
      bCtx.fillStyle = '#FDE047';
      bCtx.beginPath();
      bCtx.roundRect(spX, spY, 8, 5, 1.5);
      bCtx.fill();
      bCtx.stroke();

      // Right deck: ribbed stainless drainboard grooves (low-profile, clear of dirty badge)
      bCtx.strokeStyle = '#94A3B8';
      bCtx.lineWidth = 1.6;
      for (let g = 0; g < 4; g++) {
        const gy = lBasinY + 7 + g * 6.5;
        bCtx.beginPath();
        bCtx.moveTo(lBasinX + lBasinW + 4, gy);
        bCtx.lineTo(lbp.x + lbp.w - 6, gy);
        bCtx.stroke();
      }

      // 3. Deep metallic sink basin with beveled outer rim & 4 perspective 2.5D inner walls
      bCtx.fillStyle = '#E2E8F0';
      bCtx.strokeStyle = VISUAL_BIBLE.outline;
      bCtx.lineWidth = 2.1;
      bCtx.beginPath();
      bCtx.roundRect(lBasinX - 2, lBasinY - 2, lBasinW + 4, lBasinH + 4, 7);
      bCtx.fill();
      bCtx.stroke();
      bCtx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      bCtx.fillRect(lBasinX + 2, lBasinY - 1.4, lBasinW - 4, 1.4);

      // Inner basin walls showing real 2.5D depth above waterline
      bCtx.fillStyle = makeVertGrad(bCtx, lBasinY, lBasinY + lBasinH, [
        [0, '#334155'],
        [0.24, '#64748B'],
        [1, '#94A3B8']
      ]);
      bCtx.strokeStyle = VISUAL_BIBLE.outline;
      bCtx.lineWidth = 2;
      bCtx.beginPath();
      bCtx.roundRect(lBasinX, lBasinY, lBasinW, lBasinH, 5.5);
      bCtx.fill();
      bCtx.stroke();

      // Perspective inner left, right & back sloped steel walls
      bCtx.fillStyle = 'rgba(226, 232, 240, 0.28)';
      bCtx.beginPath();
      bCtx.moveTo(lBasinX + 1, lBasinY + 1);
      bCtx.lineTo(lBasinX + 6, lBasinY + 7);
      bCtx.lineTo(lBasinX + 6, lBasinY + lBasinH - 2);
      bCtx.lineTo(lBasinX + 1, lBasinY + lBasinH - 1);
      bCtx.closePath();
      bCtx.fill();

      bCtx.fillStyle = 'rgba(15, 23, 42, 0.20)';
      bCtx.beginPath();
      bCtx.moveTo(lBasinX + lBasinW - 1, lBasinY + 1);
      bCtx.lineTo(lBasinX + lBasinW - 6, lBasinY + 7);
      bCtx.lineTo(lBasinX + lBasinW - 6, lBasinY + lBasinH - 2);
      bCtx.lineTo(lBasinX + lBasinW - 1, lBasinY + lBasinH - 1);
      bCtx.closePath();
      bCtx.fill();

      bCtx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
      bCtx.lineWidth = 1;
      bCtx.beginPath();
      bCtx.moveTo(lBasinX + 2, lBasinY + 1.5);
      bCtx.lineTo(lBasinX + 5.5, lBasinY + 6.5);
      bCtx.moveTo(lBasinX + lBasinW - 2, lBasinY + 1.5);
      bCtx.lineTo(lBasinX + lBasinW - 5.5, lBasinY + 6.5);
      bCtx.stroke();

      // Crystalline blue water surface inside recessed basin
      const lWaterY = lBasinY + 6.5;
      const lWaterH = lBasinH - 8.5;
      bCtx.fillStyle = makeVertGrad(bCtx, lWaterY, lWaterY + lWaterH, [
        [0, '#7DD3FC'],
        [0.45, '#0EA5E9'],
        [1, '#0284C7']
      ]);
      bCtx.beginPath();
      bCtx.roundRect(lBasinX + 2.5, lWaterY, lBasinW - 5, lWaterH, 4);
      bCtx.fill();

      // Detailed chrome drain strainer with radial slots visible under water
      const drainCy = lWaterY + lWaterH * 0.56;
      bCtx.fillStyle = 'rgba(15, 23, 42, 0.38)';
      bCtx.beginPath();
      bCtx.ellipse(lBasinCx, drainCy, 6.2, 3.6, 0, 0, Math.PI * 2);
      bCtx.fill();
      bCtx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
      bCtx.lineWidth = 1.2;
      bCtx.beginPath();
      bCtx.ellipse(lBasinCx, drainCy, 4.6, 2.5, 0, 0, Math.PI * 2);
      bCtx.stroke();
      bCtx.strokeStyle = 'rgba(15, 23, 42, 0.48)';
      bCtx.lineWidth = 0.9;
      bCtx.beginPath();
      bCtx.moveTo(lBasinCx - 3.2, drainCy);
      bCtx.lineTo(lBasinCx + 3.2, drainCy);
      bCtx.moveTo(lBasinCx, drainCy - 1.8);
      bCtx.lineTo(lBasinCx, drainCy + 1.8);
      bCtx.stroke();

      // Crisp waterline rim & diagonal water reflections
      bCtx.strokeStyle = 'rgba(224, 242, 254, 0.78)';
      bCtx.lineWidth = 1.2;
      bCtx.beginPath();
      bCtx.moveTo(lBasinX + 5, lWaterY + 0.8);
      bCtx.lineTo(lBasinX + lBasinW - 5, lWaterY + 0.8);
      bCtx.stroke();

      bCtx.fillStyle = 'rgba(255, 255, 255, 0.26)';
      bCtx.beginPath();
      bCtx.moveTo(lBasinX + 8, lWaterY + 2);
      bCtx.lineTo(lBasinX + 22, lWaterY + 2);
      bCtx.lineTo(lBasinX + 11, lWaterY + lWaterH - 2);
      bCtx.lineTo(lBasinX + 5, lWaterY + lWaterH - 2);
      bCtx.closePath();
      bCtx.fill();

      // 4. Detailed chrome gooseneck faucet + cylindrical pedestal + hot/cold mixer levers + cast shadow
      const baseEscX = lBasinCx - 4;
      const baseEscY = lbp.y + 4.5;
      bCtx.fillStyle = makeVertGrad(bCtx, baseEscY, baseEscY + 6, [
        [0, isLv2 ? '#FEF3C7' : '#F8FAFC'],
        [1, isLv2 ? '#D97706' : '#94A3B8']
      ]);
      bCtx.strokeStyle = VISUAL_BIBLE.outline;
      bCtx.lineWidth = 1.8;
      bCtx.beginPath();
      bCtx.roundRect(lBasinCx - 15, baseEscY, 30, 6, 3);
      bCtx.fill();
      bCtx.stroke();

      // Central cylindrical faucet collar
      bCtx.fillStyle = isLv2 ? '#FDE68A' : '#E2E8F0';
      bCtx.beginPath();
      bCtx.roundRect(baseEscX - 3.6, baseEscY - 1.5, 7.2, 5.5, 2.2);
      bCtx.fill();
      bCtx.stroke();

      // Twin mixer knobs with angled lever arms (hot red left, cold blue right)
      for (const [hx, dotCol, dir] of [
        [lBasinCx - 11, '#EF4444', -1],
        [lBasinCx + 11, '#3B82F6', 1]
      ] as const) {
        bCtx.strokeStyle = VISUAL_BIBLE.outline;
        bCtx.lineWidth = 2.6;
        bCtx.beginPath();
        bCtx.moveTo(hx, baseEscY + 3);
        bCtx.lineTo(hx + dir * 4.5, baseEscY + 4.6);
        bCtx.stroke();
        bCtx.strokeStyle = isLv2 ? '#FDE68A' : '#F1F5F9';
        bCtx.lineWidth = 1.2;
        bCtx.beginPath();
        bCtx.moveTo(hx, baseEscY + 3);
        bCtx.lineTo(hx + dir * 4.5, baseEscY + 4.6);
        bCtx.stroke();

        bCtx.fillStyle = '#E2E8F0';
        bCtx.strokeStyle = VISUAL_BIBLE.outline;
        bCtx.lineWidth = 1.5;
        bCtx.beginPath();
        bCtx.arc(hx, baseEscY + 3, 3.3, 0, Math.PI * 2);
        bCtx.fill();
        bCtx.stroke();
        bCtx.fillStyle = dotCol;
        bCtx.beginPath();
        bCtx.arc(hx, baseEscY + 2.8, 1.4, 0, Math.PI * 2);
        bCtx.fill();
      }

      // Gooseneck spout curve (stays within STATION_PAD = 8 -> apex >= lbp.y - 4)
      const tipX = lBasinCx + 4;
      const tipY = lBasinY + 6.5;
      const cp1x = baseEscX;
      const cp1y = lbp.y - 4;
      const cp2x = tipX + 2;
      const cp2y = lbp.y - 4;

      // Soft projected shadow of gooseneck faucet onto deck & water
      bCtx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
      bCtx.lineWidth = 4.2;
      bCtx.beginPath();
      bCtx.moveTo(baseEscX + 2.5, baseEscY + 5);
      bCtx.bezierCurveTo(cp1x + 4, cp1y + 9, cp2x + 4, cp2y + 10, tipX + 3.5, tipY + 6);
      bCtx.stroke();

      bCtx.strokeStyle = VISUAL_BIBLE.outline;
      bCtx.lineWidth = 5.6;
      bCtx.beginPath();
      bCtx.moveTo(baseEscX, baseEscY + 2);
      bCtx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, tipX, tipY);
      bCtx.stroke();

      bCtx.strokeStyle = isLv2 ? '#FDE68A' : '#CBD5E1';
      bCtx.lineWidth = 3.2;
      bCtx.beginPath();
      bCtx.moveTo(baseEscX, baseEscY + 2);
      bCtx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, tipX, tipY);
      bCtx.stroke();

      // Continuous specular highlight along faucet arc
      bCtx.strokeStyle = '#FFFFFF';
      bCtx.lineWidth = 1.1;
      bCtx.beginPath();
      bCtx.moveTo(baseEscX - 0.6, baseEscY + 1.5);
      bCtx.bezierCurveTo(cp1x - 0.6, cp1y - 0.6, cp2x - 0.6, cp2y - 0.6, tipX - 0.6, tipY - 0.5);
      bCtx.stroke();

      // Chrome aerator nozzle tip
      bCtx.fillStyle = '#94A3B8';
      bCtx.strokeStyle = VISUAL_BIBLE.outline;
      bCtx.lineWidth = 1.5;
      bCtx.beginPath();
      bCtx.roundRect(tipX - 2.6, tipY - 1, 5.2, 3.2, 1.2);
      bCtx.fill();
      bCtx.stroke();
    });

    // Dynamic animated water stream (when actively washing), ripples, shimmer, foam & soap bubbles (0 gradients!)
    if ((st.washProgress || 0) > 0) {
      const streamShift = Math.sin(time * 24) * 0.6;
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.88)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(spoutTipX, spoutTipY + 2);
      ctx.lineTo(spoutTipX + streamShift, waterCy - 1);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(spoutTipX - 0.4, spoutTipY + 3);
      ctx.lineTo(spoutTipX + streamShift - 0.3, waterCy - 2);
      ctx.stroke();
    }

    // Animated concentric water ripples
    const rPhase = (time * 0.9) % 1;
    ctx.save();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.3;
    ctx.globalAlpha = 0.58 * (1 - rPhase);
    ctx.beginPath();
    ctx.ellipse(spoutTipX, waterCy, 4 + rPhase * 13, 2 + rPhase * 5.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Animated sliding specular water sheen (zero string template allocations!)
    const glintAlpha = 0.08 + 0.14 * Math.max(0, Math.sin(time * 3.0));
    ctx.save();
    ctx.globalAlpha = glintAlpha;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(basinX + basinW * 0.48, waterY + 1.5);
    ctx.lineTo(basinX + basinW * 0.64, waterY + 1.5);
    ctx.lineTo(basinX + basinW * 0.40, waterY + waterH - 1.5);
    ctx.lineTo(basinX + basinW * 0.26, waterY + waterH - 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if ((st.dirtyCount || 0) > 0) {
      drawPorcelainPlate(ctx, basinCx - 5, waterCy + 1, 13, 6.8, { dirty: true });
      // Light soap suds foam cluster hugging the dirty plate
      ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
      ctx.beginPath();
      ctx.arc(basinCx - 16, waterCy + 2, 2.4, 0, Math.PI * 2);
      ctx.arc(basinCx - 13, waterCy - 2, 1.9, 0, Math.PI * 2);
      ctx.arc(basinCx + 6, waterCy + 3, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Translucent floating soap bubbles with crisp white rims & specular dots
    const bobA = Math.sin(time * 3.8) * 1.4;
    const bobB = Math.cos(time * 3.1) * 1.3;
    const bubbles: readonly [number, number, number][] = [
      [basinX + 10, waterY + 8 + bobA, 3.0],
      [basinX + 16, waterY + 13 - bobB, 1.9],
      [basinX + basinW - 11, waterY + waterH - 7 - bobA, 2.6],
      [basinX + basinW - 17, waterY + 7 + bobB, 1.7],
      [basinCx + 8, waterY + 5 + bobA * 0.6, 2.1]
    ];
    for (let i = 0; i < bubbles.length; i++) {
      const [bx, by, br] = bubbles[i];
      ctx.fillStyle = 'rgba(224, 242, 254, 0.52)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(bx - br * 0.34, by - br * 0.34, Math.max(0.7, br * 0.28), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const dirtyCount = st.dirtyCount || 0;
  if (dirtyCount > 0) {
    const badgeR = dirtyCount >= 3 ? 12 + Math.sin(time * 8) * 1.1 : 12;
    ctx.fillStyle = '#EF4444';
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(bp.x + bp.w - 12, bp.y + 13, badgeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 12px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(dirtyCount), bp.x + bp.w - 12, bp.y + 17.2);
  }

  if ((st.washProgress || 0) > 0) {
    drawProgressBar(ctx, cx, bp.y + bp.h - 11, 56, st.washProgress || 0, '#38BDF8');
  }
}

/* =========================================================================
 * 8. TRASH BIN
 * ========================================================================= */

function drawTrashStation(
  ctx: CanvasRenderingContext2D,
  bp: StationBlueprint,
  cacheScale: number
): void {
  const key = `trash|${bp.id}|${bp.w}x${bp.h}|f${fontsVersion}|s${cacheScale}`;
  drawCachedStationBase(ctx, bp, key, cacheScale, (bCtx, lbp) => {
    const cx = lbp.x + lbp.w / 2;
    const topY = lbp.y + 15;
    const botY = lbp.y + lbp.h - 5;
    const topHalf = lbp.w * 0.5 - 9;
    const botHalf = lbp.w * 0.5 - 12;

    drawGroundShadow(bCtx, lbp.x + 6, lbp.y, lbp.w - 12, lbp.h);

    // 1. Sculpted tapered 2.5D bin body with rich emerald cylindrical shading
    bCtx.fillStyle = makeHorizGrad(bCtx, cx - topHalf, cx + topHalf, [
      [0, '#52D17C'],
      [0.36, '#22B05B'],
      [0.82, '#157A3D'],
      [1, '#1A934A']
    ]);
    bCtx.strokeStyle = VISUAL_BIBLE.outline;
    bCtx.lineWidth = 2.6;
    bCtx.beginPath();
    bCtx.moveTo(cx - topHalf, topY);
    bCtx.lineTo(cx + topHalf, topY);
    bCtx.lineTo(cx + botHalf, botY - 6);
    bCtx.quadraticCurveTo(cx + botHalf, botY, cx + botHalf - 6, botY);
    bCtx.lineTo(cx - botHalf + 6, botY);
    bCtx.quadraticCurveTo(cx - botHalf, botY, cx - botHalf, botY - 6);
    bCtx.closePath();
    bCtx.fill();
    bCtx.stroke();

    // Brushed metallic base ring + grooved step-on foot pedal
    bCtx.fillStyle = makeHorizGrad(bCtx, cx - botHalf, cx + botHalf, [
      [0, '#E2E8F0'],
      [0.5, '#94A3B8'],
      [1, '#64748B']
    ]);
    bCtx.strokeStyle = VISUAL_BIBLE.outline;
    bCtx.lineWidth = 1.9;
    bCtx.beginPath();
    bCtx.roundRect(cx - botHalf + 1, botY - 5, (botHalf - 1) * 2, 5, [2, 2, 5, 5]);
    bCtx.fill();
    bCtx.stroke();

    // Front chrome foot pedal protruding at bottom center
    bCtx.fillStyle = makeVertGrad(bCtx, botY - 1.5, botY + 3.5, [
      [0, '#F8FAFC'],
      [1, '#94A3B8']
    ]);
    bCtx.strokeStyle = VISUAL_BIBLE.outline;
    bCtx.lineWidth = 1.8;
    bCtx.beginPath();
    bCtx.roundRect(cx - 8.5, botY - 1.5, 17, 5, 2.4);
    bCtx.fill();
    bCtx.stroke();
    bCtx.strokeStyle = '#475569';
    bCtx.lineWidth = 1;
    bCtx.beginPath();
    bCtx.moveTo(cx - 4.5, botY + 0.5);
    bCtx.lineTo(cx + 4.5, botY + 0.5);
    bCtx.moveTo(cx - 3.5, botY + 2.0);
    bCtx.lineTo(cx + 3.5, botY + 2.0);
    bCtx.stroke();

    // Subtle vertical sculpted side ribs (light/dark pairs framing center emblem)
    for (const side of [-1, 1]) {
      const rxTop = cx + side * (topHalf - 6.5);
      const rxBot = cx + side * (botHalf - 5.5);
      bCtx.strokeStyle = 'rgba(13, 74, 38, 0.55)';
      bCtx.lineWidth = 1.8;
      bCtx.beginPath();
      bCtx.moveTo(rxTop, topY + 7);
      bCtx.lineTo(rxBot, botY - 8.5);
      bCtx.stroke();

      bCtx.strokeStyle = 'rgba(167, 243, 208, 0.35)';
      bCtx.lineWidth = 1.1;
      bCtx.beginPath();
      bCtx.moveTo(rxTop - 1.4, topY + 7);
      bCtx.lineTo(rxBot - 1.4, botY - 8.5);
      bCtx.stroke();
    }

    // Cast shadow beneath lid collar onto bin body
    bCtx.fillStyle = 'rgba(43, 27, 23, 0.25)';
    bCtx.fillRect(cx - topHalf + 1.5, topY + 1, (topHalf - 1.5) * 2, 3.5);

    // 2. Crisp centered trash emblem medallion (compact radius 7.6 for clean breathing room above 'Lixo')
    const embY = lbp.y + 27.5;
    bCtx.fillStyle = '#146C33';
    bCtx.strokeStyle = '#A7F3D0';
    bCtx.lineWidth = 1.5;
    bCtx.beginPath();
    bCtx.arc(cx, embY, 7.6, 0, Math.PI * 2);
    bCtx.fill();
    bCtx.stroke();

    // High-contrast cream-white mini bin icon inside medallion
    bCtx.fillStyle = '#FFFDF5';
    bCtx.strokeStyle = VISUAL_BIBLE.outline;
    bCtx.lineWidth = 1.2;
    bCtx.beginPath();
    bCtx.roundRect(cx - 3.2, embY - 1.5, 6.4, 5.4, [1, 1, 2, 2]);
    bCtx.fill();
    bCtx.stroke();
    bCtx.beginPath();
    bCtx.roundRect(cx - 4.1, embY - 3.6, 8.2, 2.0, 1);
    bCtx.fill();
    bCtx.stroke();
    bCtx.strokeStyle = '#146C33';
    bCtx.lineWidth = 1.1;
    bCtx.beginPath();
    bCtx.moveTo(cx - 1.1, embY - 0.2);
    bCtx.lineTo(cx - 1.1, embY + 2.5);
    bCtx.moveTo(cx + 1.1, embY - 0.2);
    bCtx.lineTo(cx + 1.1, embY + 2.5);
    bCtx.stroke();

    // 3. Voluminous stepped lid (lbp.y + 4..16.5) with dome shading & specular arc
    bCtx.fillStyle = makeVertGrad(bCtx, lbp.y + 9.5, lbp.y + 16.8, [
      [0, '#22B05B'],
      [1, '#157A3D']
    ]);
    bCtx.strokeStyle = VISUAL_BIBLE.outline;
    bCtx.lineWidth = 2.4;
    bCtx.beginPath();
    bCtx.roundRect(lbp.x + 6, lbp.y + 9.8, lbp.w - 12, 6.8, 3.6);
    bCtx.fill();
    bCtx.stroke();

    bCtx.fillStyle = makeVertGrad(bCtx, lbp.y + 4, lbp.y + 12.8, [
      [0, '#6EE798'],
      [0.6, '#22C55E'],
      [1, '#16A34A']
    ]);
    bCtx.lineWidth = 2.4;
    bCtx.beginPath();
    bCtx.roundRect(lbp.x + 8.5, lbp.y + 4.2, lbp.w - 17, 8.2, [6, 6, 3, 3]);
    bCtx.fill();
    bCtx.stroke();

    // Soft glossy specular arc on lid top-left + subtle lid bevel rim
    bCtx.fillStyle = 'rgba(255, 255, 255, 0.62)';
    bCtx.beginPath();
    bCtx.roundRect(lbp.x + 12, lbp.y + 5.4, lbp.w * 0.46, 2.4, 1.2);
    bCtx.fill();

    // Sculpted chrome top lid handle with beveled brackets
    bCtx.fillStyle = makeVertGrad(bCtx, lbp.y + 0.8, lbp.y + 6.2, [
      [0, '#FFFFFF'],
      [0.45, '#E2E8F0'],
      [1, '#94A3B8']
    ]);
    bCtx.strokeStyle = VISUAL_BIBLE.outline;
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.roundRect(cx - 10.5, lbp.y + 1.0, 21, 5.0, 2.5);
    bCtx.fill();
    bCtx.stroke();

    bCtx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    bCtx.fillRect(cx - 7, lbp.y + 1.9, 14, 1.4);

    // 4. Crisp 'Lixo' label cleanly below emblem and above brushed steel collar
    drawOutlinedLabel(bCtx, 'Lixo', cx, lbp.y + lbp.h - 12.5, '800 10.5px Nunito, sans-serif');
  });
}

/* =========================================================================
 * SHARED PROGRESS BAR & GLOW RING
 * ========================================================================= */

function drawProgressBar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  w: number,
  pct: number,
  color: string,
  urgentTime?: number
): void {
  const clamped = Math.max(0, Math.min(1, pct));
  const h = 9.2;
  const x = cx - w / 2;

  // Urgent pulsing warning rim when food is about to burn
  if (urgentTime !== undefined) {
    const pulse = 0.45 + Math.sin(urgentTime * 16) * 0.45;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(x - 2.6, y - 2.6, w + 5.2, h + 5.2, (h + 5.2) / 2);
    ctx.stroke();
    ctx.restore();
  }

  // Bright cream outer rim so the progress gauge pops crisply over dark stove cavities & grates
  ctx.fillStyle = '#FFFDF5';
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x - 1.5, y - 1.5, w + 3, h + 3, (h + 3) / 2);
  ctx.fill();
  ctx.stroke();

  // Visible warm dark trough so unfilled progress is clearly readable
  ctx.fillStyle = '#3F322E';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();

  const fillW = Math.max(0, (w - 2) * clamped);
  if (fillW > 0.5) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, fillW, h - 2, (h - 2) / 2);
    ctx.fill();

    // Subtle glossy top highlight inside filled bar
    ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 1.5, Math.max(0, fillW - 2), 2.2, 1);
    ctx.fill();
  }
}

function drawSushiWokStoveBase(
  ctx: CanvasRenderingContext2D,
  bp: StationBlueprint,
  burnerCount: number,
  restaurantId: RestaurantId,
  eq: EquipmentState
): void {
  const topH = bp.h * 0.66;
  const frontY = bp.y + topH;
  const frontH = bp.h - topH - 6;

  drawFeet(ctx, bp.x, bp.y, bp.w, bp.h);

  // Dark indigo-slate izakaya wok housing with 3D gradient
  ctx.fillStyle = makeVertGrad(ctx, frontY, bp.y + bp.h - 6, [
    [0, '#312E81'],
    [1, '#151238']
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(bp.x + 2, bp.y + 3, bp.w - 4, bp.h - 9, 9);
  ctx.fill();
  ctx.stroke();

  // Neon magenta lower trim strip
  ctx.fillStyle = '#FF2E93';
  ctx.fillRect(bp.x + 6, bp.y + bp.h - 13, bp.w - 12, 3.5);

  // Dark brushed steel cooktop with crisp metallic top-left specular gleam
  ctx.fillStyle = makeVertGrad(ctx, bp.y + 3, bp.y + topH + 1, [
    [0, '#475569'],
    [1, '#263142']
  ]);
  ctx.beginPath();
  ctx.roundRect(bp.x + 2, bp.y + 3, bp.w - 4, topH - 2, [9, 9, 4, 4]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(224, 242, 254, 0.24)';
  ctx.fillRect(bp.x + 7, bp.y + 4.5, bp.w - 14, 2.2);

  const count = Math.max(1, burnerCount);
  for (let i = 0; i < count; i++) {
    const pos = getBurnerPosition(bp, count, i, restaurantId, eq);
    drawCastIronGrate(ctx, pos.x, pos.y, count > 1 ? 18 : 26, count > 1 ? 19 : 22);
  }

  const knobY = frontY + frontH * 0.45;
  drawDialKnob(ctx, bp.x + 22, knobY, 6.8, '#00F5D4', '#334155');
  drawDialKnob(ctx, bp.x + bp.w - 22, knobY, 6.8, '#FF2E93', '#334155');
}

function drawSteakHearthBase(
  ctx: CanvasRenderingContext2D,
  bp: StationBlueprint,
  burnerCount: number,
  restaurantId: RestaurantId,
  eq: EquipmentState
): void {
  const topH = bp.h * 0.66;
  const frontY = bp.y + topH;
  const frontH = bp.h - topH - 6;

  drawFeet(ctx, bp.x, bp.y, bp.w, bp.h);

  // Rustic brick & blackened iron steakhouse grill body
  ctx.fillStyle = makeVertGrad(ctx, frontY, bp.y + bp.h - 6, [
    [0, '#6B331E'],
    [1, '#3B190E']
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(bp.x + 2, bp.y + 3, bp.w - 4, bp.h - 9, 9);
  ctx.fill();
  ctx.stroke();

  // Dark iron grate box
  ctx.fillStyle = makeVertGrad(ctx, bp.y + 4, bp.y + topH, [
    [0, '#3F3A37'],
    [1, '#1F1C1B']
  ]);
  ctx.beginPath();
  ctx.roundRect(bp.x + 4, bp.y + 4, bp.w - 8, topH - 3, [8, 8, 4, 4]);
  ctx.fill();
  ctx.stroke();

  // Ember bed glow inside grill
  ctx.fillStyle = makeVertGrad(ctx, bp.y + 10, bp.y + topH - 4, [
    [0, '#9A3412'],
    [1, '#5B1A09']
  ]);
  ctx.beginPath();
  ctx.roundRect(bp.x + 9, bp.y + 10, bp.w - 18, topH - 14, 4);
  ctx.fill();

  // Vertical iron grill bars with subtle metallic top highlight
  ctx.strokeStyle = '#6B6460';
  ctx.lineWidth = 2.4;
  for (let gx = bp.x + 14; gx < bp.x + bp.w - 12; gx += 10) {
    ctx.beginPath();
    ctx.moveTo(gx, bp.y + 10);
    ctx.lineTo(gx, bp.y + topH - 5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 245, 230, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gx - 0.8, bp.y + 10.5);
    ctx.lineTo(gx - 0.8, bp.y + topH - 6);
    ctx.stroke();
    ctx.strokeStyle = '#6B6460';
    ctx.lineWidth = 2.4;
  }

  const count = Math.max(1, burnerCount);
  for (let i = 0; i < count; i++) {
    const pos = getBurnerPosition(bp, count, i, restaurantId, eq);
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y, 16, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const knobY = frontY + frontH * 0.45;
  drawDialKnob(ctx, bp.x + 24, knobY, 7, '#F97316', '#78350F');
  drawDialKnob(ctx, bp.x + bp.w - 24, knobY, 7, '#F97316', '#78350F');
}

function drawMichelinInductionBase(
  ctx: CanvasRenderingContext2D,
  bp: StationBlueprint,
  burnerCount: number,
  restaurantId: RestaurantId,
  eq: EquipmentState
): void {
  const topH = bp.h * 0.66;
  const frontY = bp.y + topH;
  const frontH = bp.h - topH - 6;

  drawFeet(ctx, bp.x, bp.y, bp.w, bp.h);

  // Espresso-wood & brushed-gold atelier induction console
  ctx.fillStyle = makeVertGrad(ctx, frontY, bp.y + bp.h - 6, [
    [0, '#543F2E'],
    [1, '#2D2016']
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(bp.x + 2, bp.y + 3, bp.w - 4, bp.h - 9, 9);
  ctx.fill();
  ctx.stroke();

  // Brushed gold front trim
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(bp.x + 5, bp.y + bp.h - 13, bp.w - 10, 3.5);

  // Obsidian ceramic top with subtle glass reflection & brushed gold inner bevel
  ctx.fillStyle = makeVertGrad(ctx, bp.y + 4, bp.y + topH, [
    [0, '#27272A'],
    [1, '#121215']
  ]);
  ctx.beginPath();
  ctx.roundRect(bp.x + 4, bp.y + 4, bp.w - 8, topH - 4, [8, 8, 4, 4]);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(250, 204, 21, 0.36)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(bp.x + 6.5, bp.y + 6.5, bp.w - 13, topH - 9, 5);
  ctx.stroke();
  ctx.strokeStyle = VISUAL_BIBLE.outline;

  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.moveTo(bp.x + 12, bp.y + 6);
  ctx.lineTo(bp.x + 34, bp.y + 6);
  ctx.lineTo(bp.x + 18, bp.y + topH - 2);
  ctx.lineTo(bp.x + 8, bp.y + topH - 2);
  ctx.closePath();
  ctx.fill();

  // Gold-accented induction rings
  const count = Math.max(1, burnerCount);
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.32)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < count; i++) {
    const pos = getBurnerPosition(bp, count, i, restaurantId, eq);
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y, 16, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const knobY = frontY + frontH * 0.48;
  drawDialKnob(ctx, bp.x + 24, knobY, 6.8, '#FACC15', '#B45309');
  drawDialKnob(ctx, bp.x + bp.w - 24, knobY, 6.8, '#FACC15', '#B45309');
}

import { VISUAL_BIBLE } from '../data/palette';

export function makeVertGrad(
  ctx: CanvasRenderingContext2D,
  y0: number,
  y1: number,
  stops: readonly [number, string][]
): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (let i = 0; i < stops.length; i++) {
    g.addColorStop(stops[i][0], stops[i][1]);
  }
  return g;
}

export function makeHorizGrad(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  stops: readonly [number, string][]
): CanvasGradient {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  for (let i = 0; i < stops.length; i++) {
    g.addColorStop(stops[i][0], stops[i][1]);
  }
  return g;
}

export function drawGroundShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  // Soft directional ambient shadow (top-left key light -> subtle bottom-right cast)
  ctx.fillStyle = 'rgba(43, 27, 23, 0.11)';
  ctx.beginPath();
  ctx.roundRect(x + 2.5, y + h - 5.5, w - 1.5, 11.5, 5.5);
  ctx.fill();

  // Mid penumbra
  ctx.fillStyle = 'rgba(43, 27, 23, 0.15)';
  ctx.beginPath();
  ctx.roundRect(x + 1.5, y + h - 6.5, w - 3, 10.5, 5);
  ctx.fill();

  // Tight contact-AO core directly under the station footprint
  ctx.fillStyle = 'rgba(32, 18, 14, 0.22)';
  ctx.beginPath();
  ctx.roundRect(x + 4.5, y + h - 4.5, w - 9, 6.2, 3.1);
  ctx.fill();
}

export function drawFeet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const footW = Math.min(14, Math.max(9, w * 0.12));
  const lx = x + 7;
  const rx = x + w - 7 - footW;
  const fy = y + h - 7;

  // Outer soft ambient floor shadow (ry=3.4 kept distinct from ry=2.4 puddle check)
  ctx.fillStyle = 'rgba(32, 18, 14, 0.15)';
  ctx.beginPath();
  ctx.ellipse(lx + footW * 0.5 + 0.8, fy + 7.1, footW * 0.82, 3.4, 0, 0, Math.PI * 2);
  ctx.ellipse(rx + footW * 0.5 + 0.8, fy + 7.1, footW * 0.82, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tight contact-AO puddle right under each foot
  ctx.fillStyle = 'rgba(28, 16, 12, 0.28)';
  ctx.beginPath();
  ctx.ellipse(lx + footW * 0.5, fy + 6.8, footW * 0.62, 2.4, 0, 0, Math.PI * 2);
  ctx.ellipse(rx + footW * 0.5, fy + 6.8, footW * 0.62, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();

  const footGrad = makeVertGrad(ctx, fy, fy + 7, [
    [0, '#62524E'],
    [0.55, '#3A3032'],
    [1, '#201A1C']
  ]);

  for (const fx of [lx, rx]) {
    ctx.fillStyle = footGrad;
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(fx, fy, footW, 7, 3);
    ctx.fill();
    ctx.stroke();

    // Subtle warm top bevel + dark rubber sole band
    ctx.fillStyle = 'rgba(255, 245, 224, 0.24)';
    ctx.fillRect(fx + 2, fy + 1.1, footW - 4, 1.1);
    ctx.fillStyle = 'rgba(20, 14, 14, 0.45)';
    ctx.fillRect(fx + 2, fy + 4.9, footW - 4, 1.3);
  }
}

export function drawCounterPlinth(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  // Floor contact shadow along base edge
  ctx.fillStyle = 'rgba(32, 18, 14, 0.24)';
  ctx.beginPath();
  ctx.roundRect(x + 2, y + h - 4.5, w - 4, 6.2, 3);
  ctx.fill();

  // Recessed sculpted toe-kick plinth (darker at top where cabinet overhangs)
  ctx.fillStyle = makeVertGrad(ctx, y + h - 7, y + h - 1.8, [
    [0, '#281A15'],
    [0.45, '#422E26'],
    [1, '#5D443A']
  ]);
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(x + 4, y + h - 7, w - 8, 5.2, [1.5, 1.5, 3, 3]);
  ctx.fill();
  ctx.stroke();

  // Crisp overhang AO strip + subtle warm floor-bounce highlight at bottom lip
  ctx.fillStyle = 'rgba(20, 10, 8, 0.36)';
  ctx.fillRect(x + 5.5, y + h - 6.6, w - 11, 1.4);
  ctx.fillStyle = 'rgba(255, 245, 224, 0.18)';
  ctx.fillRect(x + 6, y + h - 3.1, w - 12, 1);
}

export function drawDialKnob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  accentColor = '#EF4444',
  rimColor = '#E2E8F0'
): void {
  // Subtle cast shadow under knob onto front fascia
  ctx.fillStyle = 'rgba(43, 27, 23, 0.28)';
  ctx.beginPath();
  ctx.arc(cx + 0.6, cy + 1.2, r + 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Outer metallic bezel with brushed sheen overlay
  ctx.fillStyle = rimColor;
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = makeVertGrad(ctx, cy - r, cy + r, [
    [0, 'rgba(255, 255, 255, 0.52)'],
    [0.5, 'rgba(255, 255, 255, 0.05)'],
    [1, 'rgba(15, 23, 42, 0.28)']
  ]);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.96, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Inner sculpted dial cap
  ctx.fillStyle = makeVertGrad(ctx, cy - r * 0.72, cy + r * 0.72, [
    [0, '#544B50'],
    [0.55, '#312B2F'],
    [1, '#1A1619']
  ]);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Colored indicator slot + tiny top glint
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.roundRect(cx - r * 0.16, cy - r * 0.45, r * 0.32, r * 0.9, 1.5);
  ctx.fill();

  // Top-left specular rim glint
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = Math.max(0.8, r * 0.12);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.84, Math.PI * 1.1, Math.PI * 1.65);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.28, cy - r * 0.28, Math.max(1, r * 0.19), 0, Math.PI * 2);
  ctx.fill();
}

export function drawVentSlots(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number): void {
  ctx.fillStyle = '#4A1811';
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - 3.5, w, 2.5, 1.2);
  ctx.roundRect(cx - w / 2, cy + 1.5, w, 2.5, 1.2);
  ctx.fill();
}

export function drawOutlinedLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  font = '800 11.5px Nunito, sans-serif'
): void {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = 'rgba(43, 27, 23, 0.42)';
  ctx.strokeText(text, cx, y + 1.5);
  ctx.lineWidth = 3.6;
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.strokeText(text, cx, y);
  ctx.fillStyle = '#FFFDF5';
  ctx.fillText(text, cx, y);
}

const HINT_PILL_FONT = '800 11px Nunito, sans-serif';
const hintWidthCache = new Map<string, number>();

export function clearHintWidthCache(): void {
  hintWidthCache.clear();
}

export function drawHintPill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  text: string,
  emphasized: boolean
): void {
  ctx.save();
  ctx.font = HINT_PILL_FONT;
  let measured = hintWidthCache.get(text);
  if (measured === undefined) {
    measured = ctx.measureText(text).width;
    if (hintWidthCache.size > 120) hintWidthCache.clear();
    hintWidthCache.set(text, measured);
  }
  const tw = Math.min(148, measured + 18);
  const pillCx = Math.max(tw * 0.5 + 8, Math.min(VISUAL_BIBLE.worldWidth - tw * 0.5 - 8, cx));
  const pillCy = Math.max(22, Math.min(VISUAL_BIBLE.worldHeight - 14, cy));
  const px = pillCx - tw * 0.5;
  const py = pillCy - 9.5;

  // Soft grounded shadow under floating hint pill (zero gradients!)
  ctx.fillStyle = 'rgba(43, 27, 23, 0.22)';
  ctx.beginPath();
  ctx.roundRect(px + 0.5, py + 2.2, tw, 19, 9.5);
  ctx.fill();

  ctx.fillStyle = emphasized ? '#FEF3B0' : '#FFFDF6';
  ctx.strokeStyle = VISUAL_BIBLE.outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(px, py, tw, 19, 9.5);
  ctx.fill();

  // Warm inner top highlight & subtle bottom edge shading
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.roundRect(px + 4, py + 1.4, tw - 8, 3, 1.5);
  ctx.fill();
  ctx.fillStyle = emphasized ? 'rgba(217, 119, 6, 0.16)' : 'rgba(180, 140, 96, 0.14)';
  ctx.beginPath();
  ctx.roundRect(px + 3, py + 14.5, tw - 6, 3, 1.5);
  ctx.fill();

  ctx.beginPath();
  ctx.roundRect(px, py, tw, 19, 9.5);
  ctx.stroke();

  ctx.fillStyle = '#2B1B17';
  ctx.textAlign = 'center';
  ctx.fillText(text, pillCx, pillCy + 3.8, tw - 10);
  ctx.restore();
}

export function drawGlowRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  time: number
): void {
  ctx.save();
  ctx.globalAlpha = 0.34 + Math.sin(time * 8) * 0.18;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

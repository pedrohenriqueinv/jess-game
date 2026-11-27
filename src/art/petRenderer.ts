import { PetId } from '../core/types';
import { getPetDef } from '../data/pets';
import { sprites } from './spriteLoader';

export const PET_WORLD_SIZE = 48;

let petShadowStamp: HTMLCanvasElement | null = null;
let petWarmGlowStamp: HTMLCanvasElement | null = null;

function getPetShadowStamp(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!petShadowStamp) {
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
      outer.addColorStop(0, 'rgba(43, 22, 12, 0.24)');
      outer.addColorStop(0.55, 'rgba(68, 34, 16, 0.11)');
      outer.addColorStop(1, 'rgba(68, 34, 16, 0)');
      sCtx.fillStyle = outer;
      sCtx.beginPath();
      sCtx.arc(0, 0, 58, 0, Math.PI * 2);
      sCtx.fill();
      sCtx.restore();

      // Tier 2: Tight grounded dark contact core directly under paws
      sCtx.save();
      sCtx.translate(64, 31);
      sCtx.scale(1, 0.48);
      const core = sCtx.createRadialGradient(0, 0, 4, 0, 0, 38);
      core.addColorStop(0, 'rgba(28, 14, 8, 0.38)');
      core.addColorStop(0.62, 'rgba(38, 19, 10, 0.18)');
      core.addColorStop(1, 'rgba(38, 19, 10, 0)');
      sCtx.fillStyle = core;
      sCtx.beginPath();
      sCtx.arc(0, 0, 38, 0, Math.PI * 2);
      sCtx.fill();
      sCtx.restore();
      petShadowStamp = c;
    }
  }
  return petShadowStamp;
}

function getPetWarmGlowStamp(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!petWarmGlowStamp) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const gCtx = c.getContext('2d');
    if (gCtx) {
      const grad = gCtx.createRadialGradient(32, 32, 3, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255, 240, 185, 0.52)');
      grad.addColorStop(0.55, 'rgba(255, 210, 120, 0.20)');
      grad.addColorStop(1, 'rgba(255, 200, 100, 0)');
      gCtx.fillStyle = grad;
      gCtx.fillRect(0, 0, 64, 64);
      petWarmGlowStamp = c;
    }
  }
  return petWarmGlowStamp;
}

function drawPetContactShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number
): void {
  const stamp = getPetShadowStamp();
  if (stamp) {
    ctx.drawImage(stamp, cx - rx, cy - ry, rx * 2, ry * 2);
    return;
  }
  ctx.fillStyle = 'rgba(43, 22, 12, 0.22)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export interface PetRenderOptions {
  petId: Exclude<PetId, 'none'>;
  time: number;
  facing?: 1 | -1;
  moving?: boolean;
  happy?: boolean;
  scale?: number;
  abilityReady?: boolean;
}

/**
 * Subtle bobbing pink heart pill slightly above Clara when her calming ability is ready.
 * Strictly zero per-frame gradients; safe to call either in world-UI pass (above lighting) or inside drawPet.
 */
export function drawPetReadyIndicator(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  scale = 1.0
): void {
  const bob = Math.sin(time * 4.6) * 2.4;
  const pulse = 0.5 + 0.5 * Math.sin(time * 6.0);
  const ix = x;
  const iy = y - 52 * scale + bob;
  const r = 9 * scale;

  ctx.save();
  // Soft breathing pink outer ring
  ctx.globalAlpha = 0.24 + pulse * 0.22;
  ctx.strokeStyle = '#FB7185';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(ix, iy, r + 1.8 + pulse * 1.8, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle grounded drop shadow
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#2B1B17';
  ctx.beginPath();
  ctx.arc(ix, iy + 1.4, r + 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Crisp pastel-pink circular pill (#FFF1F2 fill + #FB7185 border)
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#FFF1F2';
  ctx.strokeStyle = '#FB7185';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(ix, iy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crisp vector pink heart centered inside pill (consistent across all OS/fonts)
  const hs = 4.6 * scale;
  const hy = iy + 0.5 * scale;
  ctx.fillStyle = '#F43F5E';
  ctx.beginPath();
  ctx.moveTo(ix, hy + hs * 0.72);
  ctx.bezierCurveTo(
    ix - hs * 1.15,
    hy - hs * 0.05,
    ix - hs * 0.68,
    hy - hs * 0.95,
    ix,
    hy - hs * 0.32
  );
  ctx.bezierCurveTo(
    ix + hs * 0.68,
    hy - hs * 0.95,
    ix + hs * 1.15,
    hy - hs * 0.05,
    ix,
    hy + hs * 0.72
  );
  ctx.fill();

  // Tiny glossy specular dot on heart + gentle gold glint on upper-right rim
  ctx.fillStyle = '#FFF1F2';
  ctx.beginPath();
  ctx.arc(ix - hs * 0.36, hy - hs * 0.28, 1.1 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FACC15';
  ctx.globalAlpha = 0.65 + pulse * 0.35;
  ctx.beginPath();
  ctx.arc(ix + r * 0.68, iy - r * 0.64, 1.5 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

const PET_FALLBACK_COLORS: Record<
  Exclude<PetId, 'none'>,
  { body: string; ear: string; accent: string }
> = {
  clara: { body: '#FFFBF5', ear: '#F8D49E', accent: '#F472B6' },
  mochi: { body: '#FFFDF8', ear: '#FB923C', accent: '#4ADE80' },
  algodao: { body: '#FFFFFF', ear: '#FBCFE8', accent: '#60A5FA' },
  biscoito: { body: '#F59E0B', ear: '#D97706', accent: '#EF4444' },
  fuba: { body: '#FDE047', ear: '#FACC15', accent: '#34D399' },
  luna: { body: '#4C1D95', ear: '#3B0764', accent: '#FACC15' },
  pudim: { body: '#D97706', ear: '#B45309', accent: '#FDE047' }
};

function drawClaraVectorFallback(ctx: CanvasRenderingContext2D, s: number): void {
  const outline = '#3D1E0C';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2;

  // Fluffy curled tail with cream tip
  ctx.fillStyle = '#FFFBF5';
  ctx.beginPath();
  ctx.ellipse(-s * 0.34, -s * 0.28, s * 0.18, s * 0.13, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F7D29A';
  ctx.beginPath();
  ctx.ellipse(-s * 0.38, -s * 0.33, s * 0.08, s * 0.06, -0.45, 0, Math.PI * 2);
  ctx.fill();

  // Sitting white body + cream hip patch
  ctx.fillStyle = '#FFFBF5';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.22, s * 0.23, s * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F7D29A';
  ctx.beginPath();
  ctx.ellipse(-s * 0.14, -s * 0.2, s * 0.07, s * 0.06, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Ears (white + cream outer tips + pink inner)
  for (const dir of [-1, 1] as const) {
    ctx.fillStyle = '#FFFBF5';
    ctx.beginPath();
    ctx.moveTo(dir * s * 0.12, -s * 0.64);
    ctx.lineTo(dir * s * 0.3, -s * 0.88);
    ctx.lineTo(dir * s * 0.34, -s * 0.56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F7D29A';
    ctx.beginPath();
    ctx.moveTo(dir * s * 0.22, -s * 0.77);
    ctx.lineTo(dir * s * 0.3, -s * 0.88);
    ctx.lineTo(dir * s * 0.31, -s * 0.71);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FDA4AF';
    ctx.beginPath();
    ctx.moveTo(dir * s * 0.17, -s * 0.63);
    ctx.lineTo(dir * s * 0.27, -s * 0.79);
    ctx.lineTo(dir * s * 0.29, -s * 0.59);
    ctx.closePath();
    ctx.fill();
  }

  // Fluffy head + cream forehead tuft
  ctx.fillStyle = '#FFFBF5';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.56, s * 0.32, s * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F7D29A';
  ctx.beginPath();
  ctx.ellipse(-s * 0.03, -s * 0.75, s * 0.09, s * 0.05, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Big glossy brown eyes + white shine
  for (const dir of [-1, 1] as const) {
    const ex = dir * s * 0.12;
    const ey = -s * 0.57;
    ctx.fillStyle = '#4A2511';
    ctx.beginPath();
    ctx.arc(ex, ey, s * 0.065, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex - s * 0.02, ey - s * 0.02, s * 0.024, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pink nose & happy smile with tongue
  ctx.fillStyle = '#FB7185';
  ctx.beginPath();
  ctx.arc(0, -s * 0.51, s * 0.025, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F43F5E';
  ctx.beginPath();
  ctx.arc(0, -s * 0.45, s * 0.045, 0, Math.PI);
  ctx.fill();
  ctx.stroke();

  // Whiskers
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-s * 0.22, -s * 0.51);
  ctx.lineTo(-s * 0.34, -s * 0.53);
  ctx.moveTo(-s * 0.22, -s * 0.47);
  ctx.lineTo(-s * 0.33, -s * 0.45);
  ctx.moveTo(s * 0.22, -s * 0.51);
  ctx.lineTo(s * 0.34, -s * 0.53);
  ctx.moveTo(s * 0.22, -s * 0.47);
  ctx.lineTo(s * 0.33, -s * 0.45);
  ctx.stroke();

  // Pink neck bow & gold paw medallion
  ctx.lineWidth = 1.8;
  ctx.fillStyle = '#F472B6';
  for (const dir of [-1, 1] as const) {
    ctx.beginPath();
    ctx.ellipse(dir * s * 0.1, -s * 0.35, s * 0.09, s * 0.06, dir * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(0, -s * 0.34, s * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawGenericPetFallback(
  ctx: CanvasRenderingContext2D,
  petId: Exclude<PetId, 'none'>,
  s: number
): void {
  const pal = PET_FALLBACK_COLORS[petId];
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#2B1B17';
  ctx.lineWidth = 2.2;

  ctx.fillStyle = pal.body;
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.22, s * 0.22, s * 0.19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Ears
  ctx.fillStyle = pal.ear;
  for (const dir of [-1, 1] as const) {
    ctx.beginPath();
    ctx.ellipse(dir * s * 0.18, -s * 0.72, s * 0.08, s * 0.13, dir * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Head
  ctx.fillStyle = pal.body;
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.52, s * 0.27, s * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Eyes
  ctx.fillStyle = petId === 'luna' ? '#FACC15' : '#2B1B17';
  for (const dir of [-1, 1] as const) {
    ctx.beginPath();
    ctx.arc(dir * s * 0.1, -s * 0.54, s * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }

  // Collar / scarf accent
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.roundRect(-s * 0.14, -s * 0.36, s * 0.28, s * 0.08, 3);
  ctx.fill();
  ctx.stroke();
}

export function drawPet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  opts: PetRenderOptions
): void {
  const scale = opts.scale ?? 1.0;
  const size = PET_WORLD_SIZE * scale;
  const flip = opts.facing === -1;

  const bob = opts.happy
    ? Math.abs(Math.sin(opts.time * 12)) * 7
    : opts.moving
      ? Math.abs(Math.sin(opts.time * 9)) * 3.5
      : Math.sin(opts.time * 3.2) * 1.2;
  const squash = opts.happy
    ? Math.sin(opts.time * 12) * 0.07
    : opts.moving
      ? Math.cos(opts.time * 9) * 0.04
      : 0;

  const def = getPetDef(opts.petId);

  ctx.save();
  // Two-tier cached radial soft contact shadow (0 per-frame gradients!)
  const shadowScale = opts.happy ? 1 - Math.min(0.22, bob * 0.025) : 1;
  drawPetContactShadow(ctx, x, y + 3, size * 0.42 * shadowScale, size * 0.15 * shadowScale);

  // Subtle warm sunlit ground bounce behind/around pet
  const warmGlow = getPetWarmGlowStamp();
  if (warmGlow) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = opts.happy ? 0.34 : 0.2;
    ctx.drawImage(warmGlow, x - size * 0.46, y - size * 0.72 - bob * 0.6, size * 0.92, size * 0.76);
    ctx.restore();
  }

  if (opts.happy) {
    ctx.strokeStyle = def.accentColor;
    ctx.lineWidth = 2.0;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.ellipse(x, y + 3, size * 0.39, size * 0.13, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.translate(x, y - bob);
  ctx.scale((flip ? -1 : 1) * (1 + squash), 1 - squash);

  const drawn = def.spritePath
    ? sprites.drawContain(ctx, def.spritePath, 0, -size * 0.46, size, size, false)
    : false;

  if (!drawn) {
    if (opts.petId === 'clara') {
      drawClaraVectorFallback(ctx, size);
    } else {
      drawGenericPetFallback(ctx, opts.petId, size);
    }
  }

  ctx.restore();

  if (opts.abilityReady) {
    drawPetReadyIndicator(ctx, x, y, opts.time, scale);
  }
}

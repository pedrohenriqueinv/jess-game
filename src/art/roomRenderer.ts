import { DecorationLoadout, RestaurantDef, TableBlueprint } from '../core/types';
import { MAP_VISUALS, MapVisualProfile } from '../data/mapVisuals';
import { VISUAL_BIBLE } from '../data/palette';
import { sprites } from './spriteLoader';
import { drawPorcelainPlate } from './vectorSprites';

const TABLE_VISUAL_SCALE = 1.15;

const CANDY_BALLS: readonly [number, number, string][] = [
  [-4, -12, '#F43F5E'],
  [4, -11, '#FACC15'],
  [0, -7, '#34D399']
];

const SAKURA_PETALS: readonly [number, number, number, number][] = [
  [-16, -24, 0.0, 1.0],
  [12, -28, 0.27, 0.85],
  [-4, -18, 0.53, 1.1],
  [18, -16, 0.78, 0.9]
];

function resolveCacheScale(ctx: CanvasRenderingContext2D): number {
  let worldScale = 1;
  if (typeof ctx.getTransform === 'function') {
    const m = ctx.getTransform();
    worldScale = Math.hypot(m.a, m.b) || 1;
  } else if (typeof window !== 'undefined') {
    worldScale = Math.min(window.devicePixelRatio || 1, 2);
  }
  // Quantize to 3 crisp Retina tiers so minor resizes don't thrash cache memory on iOS Safari
  if (worldScale <= 1.05) return 1;
  if (worldScale <= 1.55) return 1.5;
  return 2;
}

export class RoomRenderer {
  private cachedCanvas: HTMLCanvasElement;
  private cachedCtx: CanvasRenderingContext2D;
  private cacheKey = '';
  private cacheScale = 1;
  private tableCache = new Map<string, HTMLCanvasElement>();

  constructor() {
    this.cachedCanvas = document.createElement('canvas');
    this.cachedCanvas.width = VISUAL_BIBLE.worldWidth;
    this.cachedCanvas.height = VISUAL_BIBLE.worldHeight;
    this.cachedCtx = this.cachedCanvas.getContext('2d')!;
  }

  private computeRoomSpriteMask(deco: DecorationLoadout): string {
    const active = deco.cornerItems;
    // Keep mask deterministic while triggering optional asset loads for shop items
    let mask = 'v5';
    if (active.includes('corner_lamps')) {
      mask += sprites.get('decor/lamp_red') ? '1' : '0';
    }
    if (active.includes('corner_jukebox')) {
      mask += sprites.get('decor/jukebox') ? '1' : '0';
    }
    return mask;
  }

  public drawRoomBackground(
    ctx: CanvasRenderingContext2D,
    rest: RestaurantDef,
    deco: DecorationLoadout,
    isFestival: boolean,
    time: number
  ): void {
    const targetScale = resolveCacheScale(ctx);
    const cornersKey = deco.cornerItems.join(',');
    const spriteMask = this.computeRoomSpriteMask(deco);
    const key = `${rest.id}|${deco.floor}|${deco.wall}|${deco.table}|${cornersKey}|${isFestival ? 1 : 0}|s${targetScale}|m${spriteMask}`;

    if (this.cacheKey !== key) {
      if (this.cacheScale !== targetScale) {
        this.cacheScale = targetScale;
        this.cachedCanvas.width = Math.round(VISUAL_BIBLE.worldWidth * targetScale);
        this.cachedCanvas.height = Math.round(VISUAL_BIBLE.worldHeight * targetScale);
      }
      this.bakeStaticRoom(rest, deco, isFestival, targetScale);
      this.cacheKey = key;
    }

    ctx.drawImage(this.cachedCanvas, 0, 0, VISUAL_BIBLE.worldWidth, VISUAL_BIBLE.worldHeight);

    // Animated wall clock hands (cx=716, cy=65) — zero gradients per frame
    this.drawAnimatedClockHands(ctx, time);

    // Animated beach ocean waves if beach restaurant
    if (rest.id === 'beach') {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.38)';
      const waveOffset = Math.sin(time * 2.2) * 7;
      ctx.beginPath();
      for (let x = 188; x <= 256; x += 22) {
        ctx.moveTo(x + waveOffset * 0.3 + 9, 69);
        ctx.ellipse(x + waveOffset * 0.3, 69, 9, 2.2, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }

    // Animated festival lanterns
    if (isFestival) {
      ctx.save();
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 6; i++) {
        const lx = 75 + i * 160;
        const ly = 56 + Math.sin(time * 2.2 + i) * 3;
        ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
        ctx.beginPath();
        ctx.arc(lx, ly, 24, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = i % 2 === 0 ? '#F97316' : '#FDE047';
        ctx.beginPath();
        ctx.ellipse(lx, ly, 13, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Animated architectural accents for special restaurants (zero gradients!)
    if (rest.id === 'sushi_bar') {
      const pulse = 0.72 + Math.sin(time * 4.5) * 0.18 + Math.sin(time * 13) * 0.06;
      ctx.save();
      // Glowing Neon Izakaya Sign on dining wall (clear of corner_lamps at x=315)
      ctx.fillStyle = '#1E1B4B';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(338, 52, 88, 26, 7);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#FF2E93';
      ctx.lineWidth = 2;
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.roundRect(341, 55, 82, 20, 5);
      ctx.stroke();

      ctx.fillStyle = '#00F5D4';
      ctx.font = '800 10.5px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('IZAKAYA 🍣', 382, 65.5);

      // Swaying paper chochin lanterns (clear of corner_lamps at x=145±18)
      ctx.globalAlpha = 1;
      for (const lx of [78, 116]) {
        const sway = Math.sin(time * 2.4 + lx * 0.05) * 1.8;
        ctx.fillStyle = '#FB923C';
        ctx.strokeStyle = VISUAL_BIBLE.outline;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(lx + sway, 68, 10, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.ellipse(lx + sway, 68, 5, 7.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (rest.id === 'steakhouse') {
      const flicker = 0.75 + Math.sin(time * 9.5) * 0.2;
      ctx.save();
      for (const sx of [116, 414, 782]) {
        ctx.fillStyle = `rgba(251, 146, 60, ${(0.22 * flicker).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, 69, 16, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (rest.id === 'michelin') {
      const shimmer = 0.78 + Math.sin(time * 3.4) * 0.16;
      ctx.save();
      for (const sx of [116, 414, 782]) {
        ctx.fillStyle = `rgba(253, 224, 71, ${(0.24 * shimmer).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, 69, 17, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Animated-only corner accents (static furniture/props are already baked into cachedCanvas!)
    this.drawAnimatedCornerAccents(ctx, rest, deco, time);
  }

  private drawAnimatedClockHands(ctx: CanvasRenderingContext2D, time: number): void {
    const cx = 716;
    const cy = 65;
    const minuteAngle = -Math.PI * 0.5 + time * 0.35;
    const hourAngle = -Math.PI * 0.5 + time * 0.03 + 1.1;

    ctx.save();
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(hourAngle) * 6.5, cy + Math.sin(hourAngle) * 6.5);
    ctx.stroke();

    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(minuteAngle) * 9.5, cy + Math.sin(minuteAngle) * 9.5);
    ctx.stroke();

    ctx.fillStyle = '#9A5428';
    ctx.beginPath();
    ctx.arc(cx, cy, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawHerringboneParquet(
    ctx: CanvasRenderingContext2D,
    fx: number,
    fy: number,
    fw: number,
    fh: number,
    tones: readonly [string, string, string, string],
    baseColor: string
  ): void {
    ctx.fillStyle = baseColor;
    ctx.fillRect(fx, fy, fw, fh);

    ctx.save();
    ctx.translate(fx + fw * 0.5, fy + fh * 0.5);
    ctx.rotate(-Math.PI / 4);

    const a = 15;
    const w = a * 2;
    const h = a;
    ctx.lineWidth = 1;

    for (let j = -16; j <= 16; j++) {
      for (let i = -24; i <= 24; i++) {
        const x = (i + 2 * j) * a;
        const y = (i - 2 * j) * a;
        const hHash = Math.abs(i * 73 + j * 37);

        // Horizontal plank (2a x a)
        const hTone = tones[Math.abs(i * 3 + j * 5) % tones.length];
        ctx.fillStyle = hTone;
        ctx.fillRect(x, y, w, h);

        // Subtle per-plank warm/cool micro-variation
        if (hHash % 5 === 0) {
          ctx.fillStyle = 'rgba(255, 238, 200, 0.08)';
          ctx.fillRect(x, y, w, h);
        } else if (hHash % 7 === 0) {
          ctx.fillStyle = 'rgba(58, 26, 8, 0.08)';
          ctx.fillRect(x, y, w, h);
        }

        // Warm plank bevel (top highlight + bottom shade)
        ctx.fillStyle = 'rgba(255, 246, 224, 0.22)';
        ctx.fillRect(x + 1, y + 1, w - 2, 2.2);
        ctx.fillStyle = 'rgba(64, 30, 12, 0.14)';
        ctx.fillRect(x + 1, y + h - 2.2, w - 2, 1.4);

        // Tactile wood grain strokes
        const gY1 = y + 4.5 + (hHash % 3);
        const gY2 = y + 9.2 + ((hHash >> 2) % 3);
        ctx.fillStyle = 'rgba(72, 34, 12, 0.14)';
        ctx.fillRect(x + 3 + (hHash % 4), gY1, w - 10, 0.9);
        ctx.fillRect(x + 6, gY2, w - 13, 0.85);
        ctx.fillStyle = 'rgba(255, 240, 210, 0.10)';
        ctx.fillRect(x + 5, gY1 + 1.1, w - 14, 0.7);

        ctx.strokeStyle = 'rgba(72, 36, 14, 0.40)';
        ctx.strokeRect(x, y, w, h);

        // Vertical plank (a x 2a)
        const vx = x + w;
        const vy = y - a;
        const vHash = Math.abs(i * 41 + j * 67 + 11);
        const vTone = tones[Math.abs(i * 5 + j * 3 + 1) % tones.length];
        ctx.fillStyle = vTone;
        ctx.fillRect(vx, vy, h, w);

        if (vHash % 5 === 0) {
          ctx.fillStyle = 'rgba(255, 238, 200, 0.08)';
          ctx.fillRect(vx, vy, h, w);
        } else if (vHash % 7 === 0) {
          ctx.fillStyle = 'rgba(58, 26, 8, 0.08)';
          ctx.fillRect(vx, vy, h, w);
        }

        // Warm plank bevel (left highlight + right shade)
        ctx.fillStyle = 'rgba(255, 246, 224, 0.22)';
        ctx.fillRect(vx + 1, vy + 1, 2.2, w - 2);
        ctx.fillStyle = 'rgba(64, 30, 12, 0.14)';
        ctx.fillRect(vx + h - 2.2, vy + 1, 1.4, w - 2);

        // Tactile wood grain strokes
        const vgX1 = vx + 4.5 + (vHash % 3);
        const vgX2 = vx + 9.2 + ((vHash >> 2) % 3);
        ctx.fillStyle = 'rgba(72, 34, 12, 0.14)';
        ctx.fillRect(vgX1, vy + 3 + (vHash % 4), 0.9, w - 10);
        ctx.fillRect(vgX2, vy + 6, 0.85, w - 13);
        ctx.fillStyle = 'rgba(255, 240, 210, 0.10)';
        ctx.fillRect(vgX1 + 1.1, vy + 5, 0.7, w - 14);

        ctx.strokeStyle = 'rgba(72, 36, 14, 0.40)';
        ctx.strokeRect(vx, vy, h, w);
      }
    }

    ctx.restore();
  }

  private drawWoodPlanksFloor(
    ctx: CanvasRenderingContext2D,
    fx: number,
    fy: number,
    fw: number,
    fh: number,
    plankColors: readonly string[],
    plankW: number,
    plankH: number,
    seamColor: string,
    withNails: boolean
  ): void {
    for (let row = 0; row * plankH < fh; row++) {
      const py = fy + row * plankH;
      const offset = (row % 3) * Math.round(plankW * 0.36);
      for (let x = fx - offset, col = 0; x < fx + fw; x += plankW, col++) {
        const hash = Math.abs(row * 31 + col * 17);
        ctx.fillStyle = plankColors[(row + col * 2) % plankColors.length];
        ctx.fillRect(x, py, plankW, plankH);

        // Subtle plank micro-variation
        if (hash % 4 === 0) {
          ctx.fillStyle = 'rgba(255, 244, 218, 0.07)';
          ctx.fillRect(x, py, plankW, plankH);
        } else if (hash % 6 === 0) {
          ctx.fillStyle = 'rgba(42, 20, 8, 0.08)';
          ctx.fillRect(x, py, plankW, plankH);
        }

        // Warm top bevel + subtle bottom recess
        ctx.fillStyle = 'rgba(255, 248, 232, 0.20)';
        ctx.fillRect(x + 2, py + 2, plankW - 4, 2.8);
        ctx.fillStyle = 'rgba(48, 24, 10, 0.14)';
        ctx.fillRect(x + 2, py + plankH - 2.4, plankW - 4, 1.5);

        // Tactile wood grain streaks & occasional subtle knot
        ctx.fillStyle = 'rgba(56, 28, 12, 0.13)';
        ctx.fillRect(x + 12 + (hash % 14), py + 6.5, plankW * 0.56, 1.0);
        ctx.fillRect(x + 22, py + plankH * 0.58, plankW * 0.48, 1.1);
        ctx.fillStyle = 'rgba(255, 242, 214, 0.10)';
        ctx.fillRect(x + 16, py + 8, plankW * 0.42, 0.8);

        if (hash % 5 === 2) {
          ctx.strokeStyle = 'rgba(56, 28, 12, 0.16)';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.ellipse(x + plankW * 0.65, py + plankH * 0.5, 4.5, 2.2, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.strokeStyle = seamColor;
        ctx.lineWidth = 1.25;
        ctx.strokeRect(x, py, plankW, plankH);

        if (withNails) {
          ctx.fillStyle = 'rgba(48, 26, 14, 0.56)';
          ctx.beginPath();
          ctx.arc(x + 6, py + 6.5, 1.4, 0, Math.PI * 2);
          ctx.arc(x + 6, py + plankH - 6.5, 1.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 244, 224, 0.25)';
          ctx.beginPath();
          ctx.arc(x + 5.6, py + 6.1, 0.6, 0, Math.PI * 2);
          ctx.arc(x + 5.6, py + plankH - 6.9, 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  private drawMarbleFloor(
    ctx: CanvasRenderingContext2D,
    fx: number,
    fy: number,
    fw: number,
    fh: number,
    tileA: string,
    tileB: string,
    groutColor: string,
    inlayColor: string
  ): void {
    const tile = 44;
    for (let y = fy; y < fy + fh; y += tile) {
      for (let x = fx; x < fx + fw; x += tile) {
        const r = Math.floor((y - fy) / tile);
        const c = Math.floor((x - fx) / tile);
        const alt = ((r + c) & 1) === 0;
        const hash = Math.abs(r * 19 + c * 31);

        ctx.fillStyle = alt ? tileA : tileB;
        ctx.fillRect(x, y, tile, tile);

        if (hash % 4 === 0) {
          ctx.fillStyle = 'rgba(255, 252, 240, 0.14)';
          ctx.fillRect(x, y, tile, tile);
        }

        // Glazed top-left bevel & subtle bottom-right recess
        ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
        ctx.fillRect(x + 1, y + 1, tile - 2, 2.2);
        ctx.fillRect(x + 1, y + 1, 2.2, tile - 2);
        ctx.fillStyle = 'rgba(138, 106, 62, 0.12)';
        ctx.fillRect(x + 1, y + tile - 2.4, tile - 2, 1.6);
        ctx.fillRect(x + tile - 2.4, y + 1, 1.6, tile - 2);

        // Organic primary + secondary marble veining
        ctx.strokeStyle = alt ? 'rgba(196, 162, 108, 0.32)' : 'rgba(176, 142, 88, 0.28)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        if (((r * 7 + c * 3) & 1) === 0) {
          ctx.moveTo(x + 4, y + tile - 8);
          ctx.quadraticCurveTo(x + tile * 0.45, y + tile * 0.55, x + tile - 5, y + 7);
          ctx.moveTo(x + tile * 0.45, y + tile * 0.55);
          ctx.quadraticCurveTo(x + tile * 0.65, y + tile * 0.70, x + tile - 7, y + tile - 5);
        } else {
          ctx.moveTo(x + 7, y + 9);
          ctx.quadraticCurveTo(x + tile * 0.55, y + tile * 0.48, x + tile - 6, y + tile - 6);
          ctx.moveTo(x + tile * 0.52, y + tile * 0.46);
          ctx.quadraticCurveTo(x + tile * 0.70, y + tile * 0.25, x + tile - 6, y + 8);
        }
        ctx.stroke();

        ctx.strokeStyle = groutColor;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, tile - 1, tile - 1);
      }
    }

    ctx.strokeStyle = 'rgba(120, 74, 18, 0.54)';
    ctx.lineWidth = 1;
    for (let y = fy + tile; y < fy + fh; y += tile) {
      for (let x = fx + tile; x < fx + fw; x += tile) {
        ctx.fillStyle = inlayColor;
        ctx.beginPath();
        ctx.moveTo(x, y - 4.2);
        ctx.lineTo(x + 4.2, y);
        ctx.lineTo(x, y + 4.2);
        ctx.lineTo(x - 4.2, y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 250, 224, 0.48)';
        ctx.beginPath();
        ctx.moveTo(x, y - 3.2);
        ctx.lineTo(x + 2.8, y);
        ctx.lineTo(x, y);
        ctx.lineTo(x - 2.8, y);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  private bakeDiningFloor(
    ctx: CanvasRenderingContext2D,
    rest: RestaurantDef,
    deco: DecorationLoadout,
    profile: MapVisualProfile
  ): void {
    const fx = 18;
    const fy = 84;
    const fw = 442;
    const fh = 434;
    const pal = rest.palette;

    ctx.save();
    ctx.beginPath();
    ctx.rect(fx, fy, fw, fh);
    ctx.clip();

    if (deco.floor === 'floor_herringbone') {
      this.drawHerringboneParquet(
        ctx,
        fx,
        fy,
        fw,
        fh,
        ['#D69B5A', '#C88948', '#BA7A3B', '#CF9252'],
        '#B87638'
      );
    } else if (deco.floor === 'floor_marble') {
      this.drawMarbleFloor(
        ctx,
        fx,
        fy,
        fw,
        fh,
        '#FAF5EA',
        '#F2E9D6',
        'rgba(202, 168, 108, 0.48)',
        '#EAB308'
      );
    } else if (deco.floor === 'floor_deck') {
      this.drawWoodPlanksFloor(
        ctx,
        fx,
        fy,
        fw,
        fh,
        ['#E3B780', '#D7A76E', '#CE9C61', '#DCB078'],
        116,
        22,
        'rgba(84, 48, 24, 0.40)',
        true
      );
    } else if (deco.floor === 'floor_honey') {
      this.drawWoodPlanksFloor(
        ctx,
        fx,
        fy,
        fw,
        fh,
        ['#C98546', '#BC783B', '#D18E50', '#B36F34'],
        108,
        22,
        'rgba(72, 38, 16, 0.38)',
        false
      );
    } else if (deco.floor === 'floor_checker' || deco.floor === 'floor_pastel') {
      const dfColors =
        deco.floor === 'floor_checker' ? ['#F4F5F7', '#D6DCE3'] : ['#F9E4DC', '#F0D5CB'];
      const tileSize = 36;
      for (let y = fy, r = 0; y < fy + fh; y += tileSize, r++) {
        for (let x = fx, c = 0; x < fx + fw; x += tileSize, c++) {
          const alt = ((r + c) & 1) === 0;
          ctx.fillStyle = alt ? dfColors[0] : dfColors[1];
          ctx.fillRect(x, y, tileSize, tileSize);
          if (((r * 13 + c * 7) & 3) === 0) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
            ctx.fillRect(x, y, tileSize, tileSize);
          }
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fillRect(x + 1, y + 1, tileSize - 2, 2.2);
          ctx.fillRect(x + 1, y + 1, 2.2, tileSize - 2);
          ctx.fillStyle = 'rgba(64, 52, 46, 0.08)';
          ctx.fillRect(x + 1, y + tileSize - 2.2, tileSize - 2, 1.5);
          ctx.strokeStyle = 'rgba(110, 96, 88, 0.24)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, tileSize - 1, tileSize - 1);
        }
      }
    } else {
      // floor_default -> profile.floorStyle per map
      switch (profile.floorStyle) {
        case 'herringbone_oak':
          this.drawHerringboneParquet(
            ctx,
            fx,
            fy,
            fw,
            fh,
            ['#CE8B4C', '#C17D40', '#B57035', '#D69454'],
            '#BA7539'
          );
          break;
        case 'retro_bistro': {
          const tile = 38;
          for (let y = fy, r = 0; y < fy + fh; y += tile, r++) {
            for (let x = fx, c = 0; x < fx + fw; x += tile, c++) {
              const alt = ((r + c) & 1) === 0;
              ctx.fillStyle = alt ? pal.floorDining : pal.floorDiningAlt;
              ctx.fillRect(x, y, tile, tile);
              if (((r * 11 + c * 5) & 3) === 0) {
                ctx.fillStyle = 'rgba(255, 252, 240, 0.07)';
                ctx.fillRect(x, y, tile, tile);
              }
              ctx.fillStyle = alt ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.12)';
              ctx.fillRect(x + 1, y + 1, tile - 2, 2.2);
              ctx.fillRect(x + 1, y + 1, 2.2, tile - 2);
              ctx.fillStyle = 'rgba(34, 42, 46, 0.11)';
              ctx.fillRect(x + 1, y + tile - 2.2, tile - 2, 1.5);
              ctx.strokeStyle = 'rgba(42, 54, 58, 0.34)';
              ctx.lineWidth = 1;
              ctx.strokeRect(x + 0.5, y + 0.5, tile - 1, tile - 1);
            }
          }
          break;
        }
        case 'terracotta': {
          const tones = ['#C66A46', '#BA5E3B', '#CE744E', '#B15634'];
          const tile = 36;
          for (let y = fy, r = 0; y < fy + fh; y += tile, r++) {
            const shift = (r & 1) * 18;
            for (let x = fx - shift, c = 0; x < fx + fw; x += tile, c++) {
              const hash = Math.abs(r * 17 + c * 29);
              ctx.fillStyle = tones[(r * 3 + c * 5) % tones.length];
              ctx.fillRect(x, y, tile, tile);
              if (hash % 4 === 0) {
                ctx.fillStyle = 'rgba(255, 224, 184, 0.10)';
                ctx.fillRect(x, y, tile, tile);
              }
              // Handmade terracotta bevel + recessed mortar shade
              ctx.fillStyle = 'rgba(255, 228, 198, 0.22)';
              ctx.fillRect(x + 2, y + 2, tile - 4, 2.5);
              ctx.fillRect(x + 2, y + 2, 2.5, tile - 4);
              ctx.fillStyle = 'rgba(84, 30, 14, 0.16)';
              ctx.fillRect(x + 2, y + tile - 2.6, tile - 4, 1.8);
              ctx.fillRect(x + tile - 2.6, y + 2, 1.8, tile - 4);
              ctx.strokeStyle = 'rgba(234, 210, 178, 0.36)';
              ctx.lineWidth = 1.4;
              ctx.strokeRect(x + 0.5, y + 0.5, tile - 1, tile - 1);
            }
          }
          break;
        }
        case 'rose_parquet':
          this.drawHerringboneParquet(
            ctx,
            fx,
            fy,
            fw,
            fh,
            ['#DEA274', '#D29265', '#C88559', '#E6AC80'],
            '#CE8E62'
          );
          break;
        case 'coastal_deck':
          this.drawWoodPlanksFloor(
            ctx,
            fx,
            fy,
            fw,
            fh,
            ['#E3B780', '#D7A76E', '#CE9C61', '#DCB078'],
            116,
            22,
            'rgba(84, 48, 24, 0.40)',
            true
          );
          break;
        case 'obsidian_hinoki': {
          const tile = 38;
          for (let y = fy, r = 0; y < fy + fh; y += tile, r++) {
            for (let x = fx, c = 0; x < fx + fw; x += tile, c++) {
              const alt = ((r + c) & 1) === 0;
              ctx.fillStyle = alt ? pal.floorDining : pal.floorDiningAlt;
              ctx.fillRect(x, y, tile, tile);
              ctx.fillStyle = 'rgba(186, 230, 253, 0.08)';
              ctx.fillRect(x + 1, y + 1, tile - 2, 2);
              ctx.fillRect(x + 1, y + 1, 2, tile - 2);
              ctx.fillStyle = 'rgba(10, 8, 24, 0.16)';
              ctx.fillRect(x + 1, y + tile - 2.2, tile - 2, 1.4);
              // Subtle slate grain line
              ctx.fillStyle = 'rgba(186, 230, 253, 0.04)';
              ctx.fillRect(x + 7 + ((r * 7 + c * 5) % 8), y + tile * 0.5, tile - 18, 1);
              ctx.strokeStyle = 'rgba(0, 245, 212, 0.11)';
              ctx.lineWidth = 1;
              ctx.strokeRect(x + 0.5, y + 0.5, tile - 1, tile - 1);
            }
          }
          break;
        }
        case 'smoked_oak':
          this.drawWoodPlanksFloor(
            ctx,
            fx,
            fy,
            fw,
            fh,
            ['#583522', '#4D2D1C', '#623B26', '#462818'],
            106,
            22,
            'rgba(24, 12, 6, 0.52)',
            false
          );
          break;
        case 'versailles_marble':
          this.drawMarbleFloor(
            ctx,
            fx,
            fy,
            fw,
            fh,
            '#F4EBDA',
            '#E9DCC2',
            'rgba(184, 146, 76, 0.44)',
            '#D99B26'
          );
          break;
      }
    }

    // Room-wide directional tonal shading (sunlit window warmth -> cozy warm edge depth)
    if (profile.id !== 'sushi_bar') {
      const sunPool = ctx.createRadialGradient(222, 92, 22, 222, 245, 295);
      sunPool.addColorStop(0, 'rgba(255, 244, 206, 0.16)');
      sunPool.addColorStop(0.55, 'rgba(255, 236, 184, 0.06)');
      sunPool.addColorStop(1, 'rgba(255, 236, 184, 0)');
      ctx.fillStyle = sunPool;
      ctx.fillRect(fx, fy, fw, fh);
    }

    const edgeDepth = ctx.createRadialGradient(238, 285, 115, 238, 300, 325);
    edgeDepth.addColorStop(0, 'rgba(34, 16, 8, 0)');
    edgeDepth.addColorStop(0.68, 'rgba(34, 16, 8, 0.05)');
    edgeDepth.addColorStop(1, 'rgba(34, 16, 8, 0.15)');
    ctx.fillStyle = edgeDepth;
    ctx.fillRect(fx, fy, fw, fh);

    ctx.restore();
  }

  private bakeKitchenFloor(
    ctx: CanvasRenderingContext2D,
    profile: MapVisualProfile
  ): void {
    const kx = 460;
    const ky = 84;
    const kw = 482;
    const kh = 434;
    const tile = 34;
    const isDarkKitchen = profile.id === 'sushi_bar' || profile.id === 'steakhouse';

    ctx.save();
    ctx.beginPath();
    ctx.rect(kx, ky, kw, kh);
    ctx.clip();

    for (let y = ky, r = 0; y < ky + kh; y += tile, r++) {
      for (let x = kx, c = 0; x < kx + kw; x += tile, c++) {
        const alt = ((r + c) & 1) === 0;
        const hash = Math.abs(r * 23 + c * 13);
        const w = Math.min(tile, kx + kw - x);
        const h = Math.min(tile, ky + kh - y);
        ctx.fillStyle = alt ? profile.kitchenTileA : profile.kitchenTileB;
        ctx.fillRect(x, y, w, h);

        // Subtle per-tile ceramic glaze micro-variation
        if (hash % 5 === 0) {
          ctx.fillStyle = isDarkKitchen ? 'rgba(255, 255, 255, 0.03)' : 'rgba(255, 250, 240, 0.14)';
          ctx.fillRect(x, y, w, h);
        } else if (hash % 7 === 0) {
          ctx.fillStyle = isDarkKitchen ? 'rgba(0, 0, 0, 0.05)' : 'rgba(130, 96, 66, 0.04)';
          ctx.fillRect(x, y, w, h);
        }

        // Soft tile bevel highlight (top-left) & recessed lower-right lip
        ctx.fillStyle = isDarkKitchen
          ? 'rgba(255, 255, 255, 0.06)'
          : 'rgba(255, 252, 245, 0.40)';
        ctx.fillRect(x + 1, y + 1, Math.max(0, w - 2), 2.1);
        ctx.fillRect(x + 1, y + 1, 2.1, Math.max(0, h - 2));

        ctx.fillStyle = isDarkKitchen ? 'rgba(0, 0, 0, 0.14)' : 'rgba(110, 76, 48, 0.08)';
        if (h > 4) ctx.fillRect(x + 1, y + h - 2.2, Math.max(0, w - 2), 1.4);
        if (w > 4) ctx.fillRect(x + w - 2.2, y + 1, 1.4, Math.max(0, h - 2));

        ctx.strokeStyle = profile.kitchenGrout;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      }
    }

    // Room-wide warm directional tonal gradient across kitchen tiles
    const kCenterGlow = ctx.createRadialGradient(665, 295, 35, 675, 295, 285);
    kCenterGlow.addColorStop(0, isDarkKitchen ? 'rgba(255, 224, 178, 0.06)' : 'rgba(255, 248, 232, 0.14)');
    kCenterGlow.addColorStop(0.65, 'rgba(255, 248, 232, 0)');
    kCenterGlow.addColorStop(1, isDarkKitchen ? 'rgba(10, 6, 12, 0.14)' : 'rgba(64, 34, 16, 0.11)');
    ctx.fillStyle = kCenterGlow;
    ctx.fillRect(kx, ky, kw, kh);

    ctx.restore();
  }

  private bakeTopWallAndAwning(
    ctx: CanvasRenderingContext2D,
    rest: RestaurantDef,
    deco: DecorationLoadout,
    isFestival: boolean,
    profile: MapVisualProfile
  ): void {
    const W = VISUAL_BIBLE.worldWidth;
    const pal = rest.palette;

    // 1. Upper plaster / themed wall base (y: 18..86)
    if (deco.wall === 'wall_sunset') {
      const grad = ctx.createLinearGradient(18, 18, 18, 88);
      grad.addColorStop(0, '#FDBA74');
      grad.addColorStop(0.55, '#FB7185');
      grad.addColorStop(1, '#C084FC');
      ctx.fillStyle = grad;
      ctx.fillRect(18, 18, W - 36, 70);
    } else if (deco.wall === 'wall_brick') {
      ctx.fillStyle = '#E6D2B8';
      ctx.fillRect(18, 18, W - 36, 70);
      const brickTones = ['#B8563A', '#A5482E', '#C46547', '#AE4F33'];
      const bw = 24;
      const bh = 11;
      for (let row = 0; row < 6; row++) {
        const y = 20 + row * (bh + 1.5);
        const shift = (row & 1) === 0 ? 0 : bw * 0.5;
        for (let x = 18 - shift, c = 0; x < W - 18; x += bw + 2, c++) {
          const rx = Math.max(18, x);
          const rw = Math.min(x + bw, W - 18) - rx;
          if (rw <= 2) continue;
          ctx.fillStyle = brickTones[(row * 5 + c * 3) % brickTones.length];
          ctx.fillRect(rx, y, rw, bh);
          ctx.fillStyle = 'rgba(255, 232, 205, 0.18)';
          ctx.fillRect(rx + 1, y + 1, Math.max(0, rw - 2), 2.5);
          ctx.fillStyle = 'rgba(42, 16, 8, 0.16)';
          ctx.fillRect(rx + 1, y + bh - 1.5, Math.max(0, rw - 2), 1.5);
        }
      }
    } else if (deco.wall === 'wall_berry') {
      ctx.fillStyle = '#FFE4EC';
      ctx.fillRect(18, 18, W - 36, 70);
      ctx.fillStyle = '#FFD1DF';
      for (let x = 18; x < W - 18; x += 24) {
        ctx.fillRect(x, 48, 12, 40);
      }
    } else {
      const wallBg =
        deco.wall === 'wall_mint'
          ? '#D9F2E6'
          : deco.wall === 'wall_starry'
            ? '#2E295E'
            : deco.wall === 'wall_neon_izakaya'
              ? '#1E1B3A'
              : isFestival
                ? '#52344B'
                : pal.wallTop;
      ctx.fillStyle = wallBg;
      ctx.fillRect(18, 18, W - 36, 70);

      // Subtle hand-painted plaster texture stipple
      ctx.fillStyle = 'rgba(255, 250, 236, 0.06)';
      for (let px = 32; px < W - 40; px += 46) {
        ctx.fillRect(px, 47 + (px % 5), 24, 3);
        ctx.fillRect(px + 14, 59 + (px % 3), 18, 2.5);
      }

      // Warm vertical plaster shading (light upper glow -> gentle shadow toward chair rail)
      const wallGrad = ctx.createLinearGradient(0, 42, 0, 72);
      wallGrad.addColorStop(0, 'rgba(255, 250, 236, 0.18)');
      wallGrad.addColorStop(0.55, 'rgba(255, 250, 236, 0)');
      wallGrad.addColorStop(1, 'rgba(38, 18, 8, 0.15)');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(18, 42, W - 36, 30);

      if (deco.wall === 'wall_starry') {
        ctx.fillStyle = '#FDE047';
        for (let x = 52; x < W - 40; x += 64) {
          if (x > 170 && x < 274) continue;
          ctx.beginPath();
          ctx.arc(x, 59 + ((x / 64) % 2) * 5, 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Baked soft radial light halos behind wall sconces (0 steady-state FPS cost!)
    const hasCornerLamps = deco.cornerItems.includes('corner_lamps');
    for (const sc of profile.sconces) {
      if (sc.skipWhenCornerLamps && hasCornerLamps) continue;
      const halo = ctx.createRadialGradient(sc.x, sc.y + 3, 2, sc.x, sc.y + 3, 44);
      halo.addColorStop(0, `rgba(255, 248, 214, 0.55)`);
      halo.addColorStop(0.35, `rgba(${sc.r}, ${sc.g}, ${sc.b}, 0.34)`);
      halo.addColorStop(0.75, `rgba(${sc.r}, ${sc.g}, ${sc.b}, 0.10)`);
      halo.addColorStop(1, `rgba(${sc.r}, ${sc.g}, ${sc.b}, 0)`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y + 3, 44, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Deeper Paneled Wooden Wainscoting (Lambris) along lower wall strip (y: 70..86)
    const wainGrad = ctx.createLinearGradient(0, 71, 0, 86);
    wainGrad.addColorStop(0, profile.wainscotWood);
    wainGrad.addColorStop(0.65, profile.frameWoodMid);
    wainGrad.addColorStop(1, profile.frameWoodDark);
    ctx.fillStyle = wainGrad;
    ctx.fillRect(18, 71, W - 36, 15);

    // Molded inset wainscoting panels (recessed top/left shadow + warm bottom/right catchlight)
    for (let x = 24; x + 12 < W - 20; x += 16) {
      if (x + 12 > 178 && x < 266) continue;
      if (x + 12 > 436 && x < 498) continue;
      ctx.fillStyle = 'rgba(26, 12, 6, 0.24)';
      ctx.fillRect(x, 74.5, 11, 8.5);
      ctx.fillStyle = 'rgba(255, 245, 224, 0.14)';
      ctx.fillRect(x + 1, 82, 10, 1);
      ctx.fillRect(x + 10, 75, 1, 8);
      ctx.strokeStyle = 'rgba(26, 12, 6, 0.34)';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(x + 0.5, 74.5, 10, 8);
    }

    // Sculpted chair-rail molding with specular highlight & shadow lip + baseboard
    ctx.fillStyle = deco.wall === 'wall_neon_izakaya' ? '#00F5D4' : profile.wainscotRail;
    ctx.fillRect(18, 70, W - 36, 3.2);
    ctx.fillStyle = 'rgba(255, 248, 228, 0.34)';
    ctx.fillRect(18, 70, W - 36, 1.2);
    ctx.fillStyle = 'rgba(24, 10, 4, 0.36)';
    ctx.fillRect(18, 73.2, W - 36, 1.4);
    ctx.fillStyle = profile.frameWoodDark;
    ctx.fillRect(18, 84, W - 36, 2.5);

    // 3. Soft awning shadow cast onto plaster wall directly below scalloped lobes (y: 40..56)
    const awnShadow = ctx.createLinearGradient(0, 40, 0, 56);
    awnShadow.addColorStop(0, 'rgba(32, 16, 10, 0.32)');
    awnShadow.addColorStop(0.55, 'rgba(32, 16, 10, 0.14)');
    awnShadow.addColorStop(1, 'rgba(32, 16, 10, 0)');
    ctx.fillStyle = awnShadow;
    ctx.fillRect(18, 40, W - 36, 16);

    // 4. Sculpted 3D Awning Stripes & Compact Scalloped Lobes (y: 18..44; sw=33 divides 924px into 28 exact stripes!)
    const stripeA =
      deco.wall === 'wall_mint'
        ? '#2E9E7A'
        : deco.wall === 'wall_starry'
          ? '#4F46E5'
          : deco.wall === 'wall_berry'
            ? '#EC4899'
            : deco.wall === 'wall_brick'
              ? '#1E6B47'
              : deco.wall === 'wall_sunset'
                ? '#F97316'
                : deco.wall === 'wall_neon_izakaya'
                  ? '#FF2E93'
                  : pal.awningA;
    const stripeB =
      deco.wall === 'wall_mint'
        ? '#FFFDF5'
        : deco.wall === 'wall_starry'
          ? '#FDE047'
          : deco.wall === 'wall_berry'
            ? '#FFF7FA'
            : deco.wall === 'wall_brick'
              ? '#FFF7E6'
              : deco.wall === 'wall_sunset'
                ? '#FDE047'
                : deco.wall === 'wall_neon_izakaya'
                  ? '#1E1B4B'
                  : pal.awningB;

    const sw = 33;
    const lobeBaseY = 35;
    const lobeRy = 9;

    // Double-layered scalloped drop shadow onto the warm plaster wall (outer soft + tight contact)
    ctx.fillStyle = 'rgba(28, 12, 6, 0.14)';
    ctx.beginPath();
    for (let x = 18; x < W - 18; x += sw) {
      const curW = Math.min(sw, W - 18 - x);
      ctx.moveTo(x + curW + 1.5, lobeBaseY + 4.2);
      ctx.ellipse(x + curW / 2 + 1.5, lobeBaseY + 4.2, curW / 2 + 1.0, lobeRy + 2.8, 0, 0, Math.PI);
    }
    ctx.fill();

    ctx.fillStyle = 'rgba(28, 12, 6, 0.24)';
    ctx.beginPath();
    for (let x = 18; x < W - 18; x += sw) {
      const curW = Math.min(sw, W - 18 - x);
      ctx.moveTo(x + curW, lobeBaseY + 2);
      ctx.ellipse(x + curW / 2, lobeBaseY + 2, curW / 2 + 0.4, lobeRy + 1.4, 0, 0, Math.PI);
    }
    ctx.fill();

    for (let x = 18, i = 0; x < W - 18; x += sw, i++) {
      const curW = Math.min(sw, W - 18 - x);
      const baseCol = i % 2 === 0 ? stripeA : stripeB;

      // Rich cylindrical fabric shading along vertical slope (y: 18..35)
      ctx.fillStyle = baseCol;
      ctx.fillRect(x, 18, curW, lobeBaseY - 18);

      const fabGrad = ctx.createLinearGradient(x, 18, x, lobeBaseY);
      fabGrad.addColorStop(0, 'rgba(36, 20, 14, 0.14)');
      fabGrad.addColorStop(0.28, 'rgba(255, 255, 255, 0.22)');
      fabGrad.addColorStop(0.65, 'rgba(255, 255, 255, 0)');
      fabGrad.addColorStop(1, 'rgba(32, 16, 10, 0.26)');
      ctx.fillStyle = fabGrad;
      ctx.fillRect(x, 18, curW, lobeBaseY - 18);

      // Horizontal cylindrical fold sheen (darker edges, luminous center crest)
      const cylGrad = ctx.createLinearGradient(x, 18, x + curW, 18);
      cylGrad.addColorStop(0, 'rgba(30, 14, 8, 0.16)');
      cylGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.18)');
      cylGrad.addColorStop(0.65, 'rgba(255, 255, 255, 0.08)');
      cylGrad.addColorStop(1, 'rgba(30, 14, 8, 0.18)');
      ctx.fillStyle = cylGrad;
      ctx.fillRect(x, 18, curW, lobeBaseY - 18);

      // Compact sculpted scalloped lobe (bottom at y = 44, clear of all wall props!)
      ctx.fillStyle = baseCol;
      ctx.beginPath();
      ctx.ellipse(x + curW / 2, lobeBaseY, curW / 2, lobeRy, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fill();

      // Deeper lobe underside fold shade + top rim highlight
      ctx.fillStyle = 'rgba(28, 14, 8, 0.22)';
      ctx.beginPath();
      ctx.ellipse(x + curW / 2, lobeBaseY, curW / 2, lobeRy, 0, 0.28, Math.PI - 0.28);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(x + curW * 0.22, lobeBaseY - 1.5, curW * 0.56, 2.2);

      // Subtle fabric seam between stripes
      ctx.strokeStyle = 'rgba(43, 27, 23, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, 18);
      ctx.lineTo(x, lobeBaseY);
      ctx.stroke();
    }

    // Crisp scalloped hem outline along entire awning (explicit moveTo prevents horizontal chord!)
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let x = 18; x < W - 18; x += sw) {
      const curW = Math.min(sw, W - 18 - x);
      ctx.moveTo(x + curW, lobeBaseY);
      ctx.ellipse(x + curW / 2, lobeBaseY, curW / 2, lobeRy, 0, 0, Math.PI);
    }
    ctx.stroke();
  }

  private bakeHeroWindow(
    ctx: CanvasRenderingContext2D,
    deco: DecorationLoadout,
    profile: MapVisualProfile
  ): void {
    const wx = 180;
    const wy = 47;
    const ww = 84;
    const wh = 39;
    const cx = wx + ww * 0.5;

    ctx.save();

    if (profile.windowStyle === 'shoji_twilight') {
      // Drop shadow on plaster wall
      ctx.fillStyle = 'rgba(18, 10, 28, 0.34)';
      ctx.beginPath();
      ctx.roundRect(wx + 5, wy + 4, ww - 6, wh - 1, 5);
      ctx.fill();

      // Twilight Shoji lattice window
      const sky = ctx.createLinearGradient(wx, wy + 2, wx, wy + wh);
      sky.addColorStop(0, '#1E1B4B');
      sky.addColorStop(0.5, '#6D28D9');
      sky.addColorStop(1, '#F472B6');
      ctx.fillStyle = sky;
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.roundRect(wx + 3, wy + 2, ww - 6, wh - 2, 5);
      ctx.fill();
      ctx.stroke();

      // Glowing twilight moon halo
      const moonHalo = ctx.createRadialGradient(wx + 60, wy + 13, 2, wx + 60, wy + 13, 18);
      moonHalo.addColorStop(0, '#FEF9C3');
      moonHalo.addColorStop(0.45, 'rgba(253, 224, 71, 0.45)');
      moonHalo.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = moonHalo;
      ctx.beginPath();
      ctx.arc(wx + 60, wy + 13, 18, 0, Math.PI * 2);
      ctx.fill();

      // Bamboo silhouette inside shoji
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(wx + 20, wy + wh);
      ctx.lineTo(wx + 24, wy + 7);
      ctx.moveTo(wx + 64, wy + wh);
      ctx.lineTo(wx + 60, wy + 9);
      ctx.stroke();

      // Cedar shoji lattice with warm highlight edge
      ctx.strokeStyle = '#7C4A28';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(wx + 28, wy + 3);
      ctx.lineTo(wx + 28, wy + wh);
      ctx.moveTo(wx + 56, wy + 3);
      ctx.lineTo(wx + 56, wy + wh);
      ctx.moveTo(wx + 4, wy + 22);
      ctx.lineTo(wx + ww - 4, wy + 22);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(253, 230, 196, 0.35)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(wx + 4, wy + 21);
      ctx.lineTo(wx + ww - 4, wy + 21);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const isRetroDiner = profile.windowStyle === 'retro_diner';
    const isHearthIron = profile.windowStyle === 'hearth_iron';
    const isTrattoria = profile.windowStyle === 'trattoria_arch';
    const isPatisserie = profile.windowStyle === 'patisserie_arch';
    const isMichelin = profile.windowStyle === 'french_salon';
    const archR = isRetroDiner ? 7 : 26;

    // Trattoria green Mediterranean shutters flanking window (8px wide -> clear of corner_lamps & corner_photo)
    if (isTrattoria) {
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 1.8;
      for (const sx of [wx - 8, wx + ww]) {
        ctx.fillStyle = 'rgba(28, 14, 8, 0.25)';
        ctx.fillRect(sx + 1.5, wy + 6, 8, wh - 7);
        ctx.fillStyle = '#1E6B47';
        ctx.beginPath();
        ctx.roundRect(sx, wy + 4, 8, wh - 7, 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(20, 83, 45, 0.78)';
        ctx.lineWidth = 1.1;
        for (let sy = wy + 8; sy < wy + wh - 6; sy += 4.5) {
          ctx.beginPath();
          ctx.moveTo(sx + 1.5, sy);
          ctx.lineTo(sx + 6.5, sy);
          ctx.stroke();
        }
        ctx.strokeStyle = VISUAL_BIBLE.outline;
        ctx.lineWidth = 1.8;
      }
    }

    // Arched / panoramic exterior frame drop shadow
    ctx.fillStyle = 'rgba(30, 14, 8, 0.34)';
    ctx.beginPath();
    ctx.roundRect(wx - 1.5, wy + 1.5, ww + 5, wh + 1, [archR + 1, archR + 1, 3, 3]);
    ctx.fill();

    // Outer window casing
    ctx.fillStyle =
      isMichelin
        ? '#D4A548'
        : isHearthIron
          ? '#2E2724'
          : isRetroDiner
            ? '#CBD5E1'
            : isPatisserie
              ? '#FFF1F5'
              : profile.frameWoodMid;
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(wx, wy, ww, wh - 2, [archR, archR, 2, 2]);
    ctx.fill();
    ctx.stroke();

    // Subtle sunlit top rim highlight on outer casing
    ctx.strokeStyle = 'rgba(255, 250, 232, 0.40)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(wx + 1.5, wy + 1.5, ww - 3, wh - 5, [Math.max(2, archR - 1.5), Math.max(2, archR - 1.5), 1, 1]);
    ctx.stroke();

    // Clipped glass pane with radiant exterior vista
    ctx.save();
    const innerR = Math.max(3, archR - 4);
    ctx.beginPath();
    ctx.roundRect(wx + 4, wy + 4, ww - 8, wh - 8, [innerR, innerR, 1, 1]);
    ctx.clip();

    const skyGrad = ctx.createLinearGradient(wx, wy + 4, wx, wy + wh - 4);
    if (profile.windowStyle === 'tropical_ocean') {
      skyGrad.addColorStop(0, '#0EA5E9');
      skyGrad.addColorStop(0.55, '#BAE6FD');
      skyGrad.addColorStop(0.58, '#06B6D4');
      skyGrad.addColorStop(1, '#0284C7');
    } else if (isHearthIron) {
      skyGrad.addColorStop(0, '#451A03');
      skyGrad.addColorStop(0.52, '#EA580C');
      skyGrad.addColorStop(1, '#FDE047');
    } else if (isMichelin) {
      skyGrad.addColorStop(0, '#1E1B4B');
      skyGrad.addColorStop(0.62, '#312E81');
      skyGrad.addColorStop(1, '#581C87');
    } else if (deco.wall === 'wall_starry') {
      skyGrad.addColorStop(0, '#1E3A8A');
      skyGrad.addColorStop(1, '#312E81');
    } else if (deco.wall === 'wall_sunset') {
      skyGrad.addColorStop(0, '#FB923C');
      skyGrad.addColorStop(1, '#FEF08A');
    } else {
      skyGrad.addColorStop(0, '#38BDF8');
      skyGrad.addColorStop(0.54, '#E0F2FE');
      skyGrad.addColorStop(1, '#FEF3C7');
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(wx + 4, wy + 4, ww - 8, wh - 8);

    // Exterior scenic details per style
    if (isMichelin) {
      // Warm golden city bokeh + rich burgundy velvet drapes
      for (const [bx, by, br] of [
        [wx + 22, wy + 21, 3.6],
        [wx + 36, wy + 15, 2.6],
        [wx + 54, wy + 23, 4.0],
        [wx + 66, wy + 17, 2.4]
      ]) {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.28)';
        ctx.beginPath();
        ctx.arc(bx, by, br + 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(254, 249, 195, 0.72)';
        ctx.beginPath();
        ctx.arc(bx, by, br * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#881337';
      ctx.fillRect(wx + 4, wy + 4, 11, wh - 8);
      ctx.fillRect(wx + ww - 15, wy + 4, 11, wh - 8);
      ctx.fillStyle = '#BE123C';
      ctx.fillRect(wx + 7, wy + 4, 3, wh - 8);
      ctx.fillRect(wx + ww - 10, wy + 4, 3, wh - 8);
    } else if (profile.windowStyle === 'tropical_ocean') {
      const sunGlow = ctx.createRadialGradient(wx + 58, wy + 14, 2, wx + 58, wy + 14, 16);
      sunGlow.addColorStop(0, '#FFFBEB');
      sunGlow.addColorStop(0.45, '#FEF08A');
      sunGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(wx + 58, wy + 14, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#15803D';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(wx + 12, wy + wh - 4);
      ctx.quadraticCurveTo(wx + 16, wy + 16, wx + 29, wy + 15);
      ctx.moveTo(wx + 15, wy + 20);
      ctx.quadraticCurveTo(wx + 8, wy + 15, wx + 5, wy + 19);
      ctx.stroke();
    } else if (isHearthIron) {
      const duskGlow = ctx.createRadialGradient(cx, wy + 25, 2, cx, wy + 25, 22);
      duskGlow.addColorStop(0, 'rgba(254, 240, 138, 0.75)');
      duskGlow.addColorStop(0.55, 'rgba(251, 146, 60, 0.35)');
      duskGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = duskGlow;
      ctx.beginPath();
      ctx.arc(cx, wy + 25, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(42, 16, 8, 0.68)';
      ctx.beginPath();
      ctx.moveTo(wx + 4, wy + wh - 4);
      ctx.lineTo(wx + 18, wy + 25);
      ctx.lineTo(wx + 34, wy + 31);
      ctx.lineTo(wx + 54, wy + 23);
      ctx.lineTo(wx + ww - 4, wy + 30);
      ctx.lineTo(wx + ww - 4, wy + wh - 4);
      ctx.closePath();
      ctx.fill();
    } else {
      // Radiant sunlit garden vista matching north star!
      const sunGlow = ctx.createRadialGradient(cx + 6, wy + 15, 2, cx + 6, wy + 15, 26);
      sunGlow.addColorStop(0, 'rgba(255, 253, 232, 0.96)');
      sunGlow.addColorStop(0.42, 'rgba(254, 249, 195, 0.75)');
      sunGlow.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(cx + 6, wy + 15, 26, 0, Math.PI * 2);
      ctx.fill();

      // Fluffy sunlit clouds
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(wx + 22, wy + 13, 6, 0, Math.PI * 2);
      ctx.arc(wx + 28, wy + 12, 7.5, 0, Math.PI * 2);
      ctx.arc(wx + 35, wy + 14, 5, 0, Math.PI * 2);
      ctx.fill();

      // Back sunlit foliage trees + front vivid garden bushes
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(wx + 14, wy + 28, 13, 0, Math.PI * 2);
      ctx.arc(wx + 70, wy + 28, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#86EFAC';
      ctx.beginPath();
      ctx.arc(wx + 18, wy + 32, 11, 0, Math.PI * 2);
      ctx.arc(wx + 42, wy + 34, 13, 0, Math.PI * 2);
      ctx.arc(wx + 66, wy + 32, 11, 0, Math.PI * 2);
      ctx.fill();
    }

    // Retro diner red-and-white checkered curtain valance inside glass top
    if (isRetroDiner) {
      const ch = 4;
      for (let gx = wx + 4, col = 0; gx < wx + ww - 4; gx += 6, col++) {
        for (let row = 0; row < 2; row++) {
          ctx.fillStyle = ((col + row) & 1) === 0 ? '#DC2626' : '#FFFDF5';
          ctx.fillRect(gx, wy + 4 + row * ch, 6, ch);
        }
      }
    } else if (isPatisserie) {
      ctx.fillStyle = 'rgba(255, 253, 248, 0.88)';
      for (let lx = wx + 8; lx <= wx + ww - 8; lx += 8) {
        ctx.beginPath();
        ctx.arc(lx, wy + 7, 4.2, 0, Math.PI);
        ctx.fill();
      }
    }

    // Inner recessed frame shadow along top of glass + twin specular reflection streaks
    ctx.fillStyle = 'rgba(30, 14, 8, 0.14)';
    ctx.fillRect(wx + 4, wy + 4, ww - 8, 2.5);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.beginPath();
    ctx.moveTo(wx + 16, wy + 5);
    ctx.lineTo(wx + 26, wy + 5);
    ctx.lineTo(wx + 16, wy + wh - 4);
    ctx.lineTo(wx + 8, wy + wh - 4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.20)';
    ctx.beginPath();
    ctx.moveTo(wx + 31, wy + 5);
    ctx.lineTo(wx + 35, wy + 5);
    ctx.lineTo(wx + 25, wy + wh - 4);
    ctx.lineTo(wx + 21, wy + wh - 4);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    // Sculpted sunlit mullions (shadow pass -> main mullion -> warm highlight edge)
    const mullionCol =
      isMichelin
        ? '#D4A548'
        : isHearthIron
          ? '#292524'
          : isPatisserie
            ? '#F9A8D4'
            : profile.frameWoodMid;
    const mullionHi =
      isMichelin
        ? '#FEF08A'
        : isHearthIron
          ? '#57534E'
          : isPatisserie
            ? '#FFF1F5'
            : profile.frameWoodLight;

    const strokeMullions = (ox: number, oy: number, col: string, lw: number) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(cx + ox, wy + 4 + oy);
      ctx.lineTo(cx + ox, wy + wh - 4 + oy);
      ctx.moveTo(wx + 24 + ox, wy + (isRetroDiner ? 4 : 8) + oy);
      ctx.lineTo(wx + 24 + ox, wy + wh - 4 + oy);
      ctx.moveTo(wx + 60 + ox, wy + (isRetroDiner ? 4 : 8) + oy);
      ctx.lineTo(wx + 60 + ox, wy + wh - 4 + oy);
      ctx.moveTo(wx + 5 + ox, wy + 22 + oy);
      ctx.lineTo(wx + ww - 5 + ox, wy + 22 + oy);
      ctx.stroke();
    };
    strokeMullions(0.8, 0.8, 'rgba(30, 14, 8, 0.28)', isHearthIron ? 2.4 : 2.2);
    strokeMullions(0, 0, mullionCol, isHearthIron ? 2.2 : 2.0);
    strokeMullions(-0.5, -0.5, mullionHi, 0.9);

    // Window Flower Box overflowing with layered blossoms (y: 74..88)
    const fx = wx - 2;
    const fy = 77;
    const fw = ww + 4;

    // Wall drop shadow underneath flower box
    ctx.fillStyle = 'rgba(26, 12, 6, 0.28)';
    ctx.beginPath();
    ctx.roundRect(fx + 2, fy + 4, fw, 9.5, 3);
    ctx.fill();

    // Back dark greenery puffs behind flowers
    ctx.fillStyle = isHearthIron ? '#14532D' : '#15803D';
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let px = fx + 8; px <= fx + fw - 8; px += 10) {
      ctx.moveTo(px + 7.2, fy);
      ctx.arc(px, fy, 7.2, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();

    // Bright sunlit leaf highlights
    ctx.fillStyle = isHearthIron ? '#3F6212' : '#4ADE80';
    ctx.beginPath();
    for (let px = fx + 12; px <= fx + fw - 12; px += 11) {
      ctx.moveTo(px + 4.5, fy - 2);
      ctx.arc(px, fy - 2, 4.5, 0, Math.PI * 2);
    }
    ctx.fill();

    // Shaded multi-petal blossoms along flower box
    const flowerPalette =
      isTrattoria
        ? ['#EF4444', '#F87171', '#FFFBEB']
        : isPatisserie
          ? ['#F472B6', '#FBCFE8', '#FFFBEB']
          : isHearthIron
            ? ['#F59E0B', '#D97706', '#FEF08A']
            : isMichelin
              ? ['#FFFDF5', '#FDE047', '#FDE68A']
              : ['#F472B6', '#FDE047', '#FFFDF5'];

    for (let i = 0; i < 8; i++) {
      const bx = fx + 9 + i * 10;
      const by = fy - 2 + (i % 2) * 2.4;
      const col = flowerPalette[i % flowerPalette.length];
      ctx.fillStyle = col;
      const rPet = isHearthIron ? 1.8 : 2.2;
      for (let p = 0; p < 4; p++) {
        const a = (p / 4) * Math.PI * 2 + i * 0.4;
        ctx.beginPath();
        ctx.arc(bx + Math.cos(a) * 1.6, by + Math.sin(a) * 1.6, rPet, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(bx, by, 1.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wooden / forged-iron flower box trough with slat shadow & rim highlight
    ctx.fillStyle = isHearthIron ? '#3B2316' : profile.frameWoodMid;
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(fx, fy + 1, fw, 10, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(26, 12, 6, 0.25)';
    ctx.fillRect(fx + 2, fy + 6.5, fw - 4, 1.5);

    ctx.fillStyle = isHearthIron ? '#5C3824' : profile.frameWoodLight;
    ctx.fillRect(fx + 2, fy + 2, fw - 4, 2.5);

    ctx.restore();
  }

  private bakeWallPropsAndSconces(
    ctx: CanvasRenderingContext2D,
    rest: RestaurantDef,
    deco: DecorationLoadout,
    profile: MapVisualProfile
  ): void {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const drawShelfBase = (sx: number, sy: number, sw: number) => {
      // Deeper directional drop shadow down-right
      ctx.fillStyle = 'rgba(26, 12, 6, 0.30)';
      ctx.beginPath();
      ctx.roundRect(sx + 2.5, sy + 5.2, sw - 2, 4.2, 2);
      ctx.fill();
      // Bracket corbels with shadow
      ctx.fillStyle = profile.frameWoodDark;
      ctx.fillRect(sx + 9, sy + 5, 4.5, 5.5);
      ctx.fillRect(sx + sw - 12, sy + 5, 4.5, 5.5);
      ctx.fillStyle = profile.frameWoodMid;
      ctx.fillRect(sx + 8, sy + 4.5, 4, 5);
      ctx.fillRect(sx + sw - 13, sy + 4.5, 4, 5);
      // Shelf plank + top bevel highlight
      ctx.fillStyle = profile.frameWoodMid;
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(sx, sy, sw, 5.5, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 248, 228, 0.32)';
      ctx.fillRect(sx + 2, sy + 1, sw - 4, 1.5);
    };

    const drawTrailingVine = (vx: number, vy: number) => {
      ctx.fillStyle = 'rgba(26, 12, 6, 0.22)';
      ctx.beginPath();
      ctx.arc(vx + 3, vy + 2, 3.2, 0, Math.PI * 2);
      ctx.arc(vx + 0.5, vy + 7.5, 2.8, 0, Math.PI * 2);
      ctx.arc(vx + 3.5, vy + 13, 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(vx, vy - 5);
      ctx.quadraticCurveTo(vx + 3, vy + 3, vx + 1, vy + 14);
      ctx.stroke();

      for (const [lx, ly, lr] of [
        [vx + 2, vy, 3.1],
        [vx - 1, vy + 6, 2.7],
        [vx + 2.2, vy + 11.5, 2.3]
      ]) {
        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.arc(lx, ly, lr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#86EFAC';
        ctx.beginPath();
        ctx.arc(lx - 0.6, ly - 0.6, lr * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // 1. Dining Room Shelf (x: 338..396, y: 69) — clear of corner_lamps (<=333) & sconce (414); omitted on sushi_bar
    if (rest.id !== 'sushi_bar') {
      drawShelfBase(338, 69, 58);

      // Small glass jar shadow & body
      ctx.fillStyle = 'rgba(26, 12, 6, 0.22)';
      ctx.fillRect(345, 59, 9, 10);
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(343, 57, 9, 12, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = profile.jarColors[0];
      ctx.fillRect(345, 62, 5, 5);
      ctx.fillStyle = '#C97A3C';
      ctx.fillRect(344.5, 55.5, 6, 2.5);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fillRect(344.5, 58.5, 1.5, 8);

      // Colorful standing books with spine bands
      const bookCols = ['#DC2626', '#1F7A54', '#D97706', '#2563EB'];
      for (let b = 0; b < 4; b++) {
        const bx = 355 + b * 4.8;
        const by = 55 + (b % 2) * 2;
        const bh = 14 - (b % 2) * 2;
        ctx.fillStyle = 'rgba(26, 12, 6, 0.22)';
        ctx.fillRect(bx + 1.5, by + 1.5, 4.4, bh - 1);
        ctx.fillStyle = bookCols[b];
        ctx.beginPath();
        ctx.roundRect(bx, by, 4.4, bh, 1);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 250, 224, 0.52)';
        ctx.fillRect(bx + 0.8, by + 3, 2.8, 1.5);
      }

      // Potted plant with trailing ivy vine
      ctx.fillStyle = 'rgba(26, 12, 6, 0.24)';
      ctx.fillRect(380, 60, 11, 9);
      ctx.fillStyle = '#C8643B';
      ctx.beginPath();
      ctx.roundRect(378, 59, 11, 10, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#DC794F';
      ctx.fillRect(377.5, 58, 12, 2.5);

      ctx.fillStyle = '#16A34A';
      ctx.beginPath();
      ctx.arc(383.5, 56.5, 5.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(382, 54.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
      drawTrailingVine(384, 71);
    }

    // 2. Framed Thematic Artwork directly above divider (cx: 467, cy: 65, 42x30)
    {
      const ax = 446;
      const ay = 50;
      const aw = 42;
      const ah = 30;

      // Directional drop shadow down-right
      ctx.fillStyle = 'rgba(26, 12, 6, 0.32)';
      ctx.beginPath();
      ctx.roundRect(ax + 2.5, ay + 3, aw, ah, 3);
      ctx.fill();

      // Hanging cord & tiny brass nail
      ctx.strokeStyle = 'rgba(43, 27, 23, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ax + 12, ay);
      ctx.lineTo(ax + aw * 0.5, ay - 3);
      ctx.lineTo(ax + aw - 12, ay);
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(ax + aw * 0.5, ay - 3, 2.0, 0, Math.PI * 2);
      ctx.fill();

      // Sculpted mitered wood frame
      ctx.fillStyle = profile.frameWoodMid;
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(ax, ay, aw, ah, 3);
      ctx.fill();
      ctx.stroke();

      // Mitered corner grooves + top-left frame highlight
      ctx.strokeStyle = 'rgba(255, 245, 224, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ax + 2, ay + 1.5);
      ctx.lineTo(ax + aw - 2, ay + 1.5);
      ctx.moveTo(ax + 1.5, ay + 2);
      ctx.lineTo(ax + 1.5, ay + ah - 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(26, 12, 6, 0.28)';
      ctx.beginPath();
      ctx.moveTo(ax + 1, ay + 1);
      ctx.lineTo(ax + 5, ay + 5);
      ctx.moveTo(ax + aw - 1, ay + 1);
      ctx.lineTo(ax + aw - 5, ay + 5);
      ctx.moveTo(ax + 1, ay + ah - 1);
      ctx.lineTo(ax + 5, ay + ah - 5);
      ctx.moveTo(ax + aw - 1, ay + ah - 1);
      ctx.lineTo(ax + aw - 5, ay + ah - 5);
      ctx.stroke();

      // Matte passe-partout inner frame
      ctx.fillStyle = '#2B1B17';
      ctx.fillRect(ax + 5, ay + 5, aw - 10, ah - 10);
      ctx.strokeStyle = 'rgba(255, 245, 224, 0.32)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(ax + 6, ay + 6, aw - 12, ah - 12);

      const cx = ax + aw * 0.5;
      const cy = ay + ah * 0.5 + 1;
      if (profile.artworkTheme === 'latte') {
        ctx.fillStyle = '#FFFDF5';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 4, 10.5, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, cy - 1, 6.8, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = '#C07A43';
        ctx.beginPath();
        ctx.ellipse(cx, cy - 1, 6.6, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFDF5';
        ctx.beginPath();
        ctx.arc(cx - 1.2, cy - 1.2, 1.3, 0, Math.PI * 2);
        ctx.arc(cx + 1.2, cy - 1.2, 1.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (profile.artworkTheme === 'pizza') {
        ctx.fillStyle = '#D97706';
        ctx.beginPath();
        ctx.roundRect(cx - 8, cy - 5, 3.5, 11, 1.5);
        ctx.fill();
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.moveTo(cx - 6, cy - 4.5);
        ctx.lineTo(cx + 9, cy);
        ctx.lineTo(cx - 5, cy + 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(cx - 1, cy - 0.5, 1.9, 0, Math.PI * 2);
        ctx.arc(cx + 3, cy + 1.2, 1.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (profile.artworkTheme === 'burger') {
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(cx, cy - 1, 7.2, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#22C55E';
        ctx.fillRect(cx - 7.5, cy - 1, 15, 2.2);
        ctx.fillStyle = '#7C2D12';
        ctx.fillRect(cx - 7.5, cy + 1.2, 15, 2.6);
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(cx - 6.5, cy + 3.8, 13, 2.6);
      } else if (profile.artworkTheme === 'cupcake') {
        ctx.fillStyle = '#F472B6';
        ctx.beginPath();
        ctx.arc(cx, cy - 2, 6.4, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#FDE68A';
        ctx.fillRect(cx - 5.2, cy - 2, 10.4, 6);
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(cx, cy - 7.5, 2.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (profile.artworkTheme === 'wave') {
        ctx.fillStyle = '#0EA5E9';
        ctx.fillRect(ax + 6, ay + 6, aw - 12, ah - 12);
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(cx - 2, cy + 3, 7.5, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#FFFDF5';
        ctx.beginPath();
        ctx.arc(cx - 2, cy + 2, 5.2, Math.PI, 0);
        ctx.fill();
      } else if (profile.artworkTheme === 'koi') {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(ax + 6, ay + 6, aw - 12, ah - 12);
        ctx.fillStyle = '#FB923C';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 8.2, 3.6, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFDF5';
        ctx.beginPath();
        ctx.arc(cx - 2, cy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (profile.artworkTheme === 'steak') {
        ctx.fillStyle = '#991B1B';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 8.5, 5.2, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.arc(cx + 3, cy - 1, 1.9, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Michelin crest
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(cx, cy, 6.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFBEB';
        ctx.beginPath();
        ctx.arc(cx, cy, 3.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Kitchen Left Shelf with 3 Apothecary Glass Jars (x: 546..646, y: 69)
    {
      drawShelfBase(546, 69, 100);
      for (let j = 0; j < 3; j++) {
        const jx = 560 + j * 27;
        const jy = 52;
        // Jar drop shadow down-right
        ctx.fillStyle = 'rgba(26, 12, 6, 0.24)';
        ctx.beginPath();
        ctx.roundRect(jx + 2.2, jy + 3, 18, 15, 4);
        ctx.fill();

        ctx.fillStyle = 'rgba(224, 242, 254, 0.88)';
        ctx.strokeStyle = VISUAL_BIBLE.outline;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(jx, jy + 3, 18, 14, 4);
        ctx.fill();
        ctx.stroke();

        // Jar contents with top meniscus highlight
        ctx.fillStyle = profile.jarColors[j];
        ctx.beginPath();
        ctx.roundRect(jx + 2, jy + 7 + (j % 2), 14, 8 - (j % 2), 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 250, 232, 0.25)';
        ctx.fillRect(jx + 3, jy + 7 + (j % 2), 12, 1.5);

        // Cork/wooden lid with grain speckles
        ctx.fillStyle = '#C97A3C';
        ctx.beginPath();
        ctx.roundRect(jx + 3, jy, 12, 4.2, 1.5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 240, 200, 0.35)';
        ctx.fillRect(jx + 4.5, jy + 0.8, 9, 1.1);
        ctx.fillStyle = 'rgba(64, 30, 12, 0.42)';
        ctx.fillRect(jx + 6, jy + 2.3, 1.5, 1);
        ctx.fillRect(jx + 11, jy + 1.8, 1.5, 1);

        // Twin glass gleam streaks
        ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
        ctx.fillRect(jx + 2.8, jy + 5, 2.2, 9.5);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.fillRect(jx + 6.0, jy + 5.5, 1.0, 8);
      }
    }

    // 4. Detailed Wooden Wall Clock (cx: 716, cy: 65, r: 16 — clean margin below awning y=44)
    {
      const cx = 716;
      const cy = 65;
      const r = 16;
      // Deeper directional drop shadow
      ctx.fillStyle = 'rgba(26, 12, 6, 0.32)';
      ctx.beginPath();
      ctx.arc(cx + 2.2, cy + 2.8, r + 1.2, 0, Math.PI * 2);
      ctx.fill();

      // Sculpted outer wood bezel
      const bezelGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      bezelGrad.addColorStop(0, profile.frameWoodLight);
      bezelGrad.addColorStop(0.55, profile.frameWoodMid);
      bezelGrad.addColorStop(1, profile.frameWoodDark);
      ctx.fillStyle = bezelGrad;
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Clock dial face + subtle inner rim shadow
      ctx.fillStyle = '#FFFDF5';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(130, 88, 52, 0.20)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 5.2, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();

      // 12 hour tick marks
      ctx.fillStyle = VISUAL_BIBLE.outline;
      for (let t = 0; t < 12; t++) {
        const a = (t / 12) * Math.PI * 2;
        const rad = t % 3 === 0 ? 1.45 : 0.85;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * (r - 6.6), cy + Math.sin(a) * (r - 6.6), rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle glass dome highlight arc
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 6.2, Math.PI * 1.15, Math.PI * 1.65);
      ctx.stroke();
    }

    // 5. Kitchen Right Shelf with Herb Pot, Jar & Vine (x: 816..906, y: 69)
    {
      drawShelfBase(816, 69, 90);
      // Terracotta herb pot
      ctx.fillStyle = 'rgba(26, 12, 6, 0.22)';
      ctx.fillRect(828, 59, 13, 10);
      ctx.fillStyle = '#D97745';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(826, 58, 13, 11, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#16A34A';
      ctx.beginPath();
      ctx.arc(832.5, 55, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(831, 53.5, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Glazed ceramic canister
      ctx.fillStyle = 'rgba(26, 12, 6, 0.22)';
      ctx.fillRect(852, 57, 13, 12);
      ctx.fillStyle = '#FFFDF5';
      ctx.beginPath();
      ctx.roundRect(850, 56, 13, 13, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = profile.frameWoodLight;
      ctx.fillRect(852, 54, 9, 3);
      ctx.fillStyle = 'rgba(200, 150, 96, 0.35)';
      ctx.fillRect(852, 61, 9, 3);

      // Trailing vine pot
      ctx.fillStyle = 'rgba(26, 12, 6, 0.22)';
      ctx.fillRect(877, 60, 14, 9);
      ctx.fillStyle = '#8C5230';
      ctx.beginPath();
      ctx.roundRect(875, 59, 14, 10, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.arc(882, 56, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(880.5, 54, 3.4, 0, Math.PI * 2);
      ctx.fill();
      drawTrailingVine(884, 71);
    }

    // 6. Ornate Wall Sconces from profile.sconces
    const hasCornerLamps = deco.cornerItems.includes('corner_lamps');
    const isDarkHardware = profile.id === 'steakhouse';
    for (const sc of profile.sconces) {
      if (sc.skipWhenCornerLamps && hasCornerLamps) continue;
      // Sconce drop shadow
      ctx.fillStyle = 'rgba(26, 12, 6, 0.26)';
      ctx.beginPath();
      ctx.roundRect(sc.x - 2.5, sc.y - 9, 8, 12, 3);
      ctx.fill();

      // Ornate brass/iron wall backplate
      ctx.fillStyle = isDarkHardware ? '#44403C' : '#D99B26';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(sc.x - 4.2, sc.y - 10, 8.4, 11, 3.2);
      ctx.fill();
      ctx.stroke();

      // Backplate specular rim
      ctx.fillStyle = isDarkHardware ? 'rgba(255, 255, 255, 0.22)' : '#FEF08A';
      ctx.fillRect(sc.x - 2.4, sc.y - 8.5, 2, 7.5);

      // Warm glowing fluted glass bell shade
      const bellGrad = ctx.createRadialGradient(sc.x - 1, sc.y + 3, 1, sc.x, sc.y + 4, 7.2);
      bellGrad.addColorStop(0, '#FFFDF5');
      bellGrad.addColorStop(0.55, `rgb(${sc.r}, ${sc.g}, ${sc.b})`);
      bellGrad.addColorStop(1, `rgba(${Math.max(0, sc.r - 45)}, ${Math.max(0, sc.g - 45)}, ${Math.max(0, sc.b - 30)}, 1)`);
      ctx.fillStyle = bellGrad;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y + 4, 6.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Top metallic cap over bell
      ctx.fillStyle = isDarkHardware ? '#292524' : '#B45309';
      ctx.beginPath();
      ctx.roundRect(sc.x - 4, sc.y - 3, 8, 2.6, 1.2);
      ctx.fill();
      ctx.stroke();

      // Inner bright filament core
      ctx.fillStyle = '#FFFDF5';
      ctx.beginPath();
      ctx.arc(sc.x - 0.8, sc.y + 3.2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private bakeOuterWoodFrameAndFoliage(
    ctx: CanvasRenderingContext2D,
    profile: MapVisualProfile
  ): void {
    const W = VISUAL_BIBLE.worldWidth;
    const H = VISUAL_BIBLE.worldHeight;

    ctx.save();

    // Top, Bottom, Left, Right 3D beveled wood rails
    const topG = ctx.createLinearGradient(0, 0, 0, 18);
    topG.addColorStop(0, profile.frameWoodDark);
    topG.addColorStop(0.32, profile.frameWoodMid);
    topG.addColorStop(0.82, profile.frameWoodLight);
    topG.addColorStop(1, profile.frameWoodDark);
    ctx.fillStyle = topG;
    ctx.fillRect(0, 0, W, 18);

    const botG = ctx.createLinearGradient(0, H - 22, 0, H);
    botG.addColorStop(0, profile.frameWoodDark);
    botG.addColorStop(0.24, profile.frameWoodLight);
    botG.addColorStop(0.72, profile.frameWoodMid);
    botG.addColorStop(1, profile.frameWoodDark);
    ctx.fillStyle = botG;
    ctx.fillRect(0, H - 22, W, 22);

    const leftG = ctx.createLinearGradient(0, 0, 18, 0);
    leftG.addColorStop(0, profile.frameWoodDark);
    leftG.addColorStop(0.42, profile.frameWoodMid);
    leftG.addColorStop(0.84, profile.frameWoodLight);
    leftG.addColorStop(1, profile.frameWoodDark);
    ctx.fillStyle = leftG;
    ctx.fillRect(0, 0, 18, H);

    const rightG = ctx.createLinearGradient(W - 18, 0, W, 0);
    rightG.addColorStop(0, profile.frameWoodDark);
    rightG.addColorStop(0.18, profile.frameWoodLight);
    rightG.addColorStop(0.65, profile.frameWoodMid);
    rightG.addColorStop(1, profile.frameWoodDark);
    ctx.fillStyle = rightG;
    ctx.fillRect(W - 18, 0, 18, H);

    // Rich wood grain & chamfered pillar highlights on border rails
    ctx.fillStyle = 'rgba(26, 12, 6, 0.24)';
    for (let x = 36; x < W - 40; x += 84) {
      ctx.fillRect(x, 6, 54, 1.5);
      ctx.fillRect(x + 18, H - 12, 60, 1.6);
    }
    for (let y = 44; y < H - 50; y += 78) {
      ctx.fillRect(6, y, 1.5, 48);
      ctx.fillRect(W - 8, y + 16, 1.5, 48);
    }
    ctx.fillStyle = 'rgba(255, 245, 220, 0.16)';
    ctx.fillRect(18, 15.5, W - 36, 1.5);
    ctx.fillRect(15.5, 18, 1.5, H - 40);
    ctx.fillRect(18, H - 21, W - 36, 1.5);
    ctx.fillRect(W - 17, 18, 1.5, H - 40);

    // Mitered carpentry corner joints on the outer wood frame
    ctx.strokeStyle = 'rgba(26, 12, 6, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(18, 18);
    ctx.moveTo(W, 0);
    ctx.lineTo(W - 18, 18);
    ctx.moveTo(0, H);
    ctx.lineTo(18, H - 22);
    ctx.moveTo(W, H);
    ctx.lineTo(W - 18, H - 22);
    ctx.stroke();

    // Inner bevel outline + soft room-edge shadow under frame
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 3.2;
    ctx.strokeRect(18, 18, W - 36, H - 40);
    ctx.fillStyle = 'rgba(26, 12, 6, 0.12)';
    ctx.fillRect(19, 19, 3, H - 42);
    ctx.fillRect(W - 22, 19, 3, H - 42);

    // 4-Corner Organic Foliage & Thematic Corner Flourishes (strictly x < 54 or x > 906, y < 58 or y > 484)
    const theme = profile.foliageTheme;
    const drawPointedLeaf = (
      lx: number,
      ly: number,
      len: number,
      wid: number,
      angle: number,
      fill: string,
      veinColor = 'rgba(255, 253, 240, 0.38)'
    ) => {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(angle);
      ctx.fillStyle = fill;
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.48, -wid, len, 0);
      ctx.quadraticCurveTo(len * 0.48, wid, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = veinColor;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.lineTo(len * 0.78, 0);
      ctx.stroke();
      ctx.restore();
    };

    const drawCornerFlourish = (cx: number, cy: number, flipX: number, flipY: number, isTop: boolean) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(flipX, flipY);

      // Soft drop shadow cast by foliage onto frame/walls (kept strictly within <= 46px of corner!)
      ctx.fillStyle = 'rgba(20, 10, 6, 0.28)';
      ctx.beginPath();
      ctx.ellipse(16, 15, 19, 13, 0.55, 0, Math.PI * 2);
      ctx.fill();

      if (theme === 'tropical_palm') {
        const fronds: readonly [number, number, number, number, number, string][] = isTop
          ? [
              [2, 2, 34, 4.6, 0.14, '#14532D'],
              [2, 2, 30, 4.4, 0.48, '#16A34A'],
              [2, 2, 27, 4.2, 0.86, '#15803D'],
              [2, 2, 29, 4.0, 1.28, '#22C55E'],
              [6, 6, 20, 3.2, 0.68, '#4ADE80']
            ]
          : [
              [2, 2, 35, 4.8, 0.16, '#14532D'],
              [2, 2, 31, 4.4, 0.54, '#22C55E'],
              [2, 2, 27, 4.2, 0.96, '#16A34A'],
              [6, 5, 22, 3.4, 0.36, '#4ADE80']
            ];
        for (const [lx, ly, len, wid, ang, col] of fronds) {
          drawPointedLeaf(lx, ly, len, wid, ang, col);
        }
        // Shaded Hibiscus flower
        ctx.fillStyle = profile.foliageAccent;
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(13 + Math.cos(a) * 3.1, 13 + Math.sin(a) * 3.1, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(13, 13, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (theme === 'izakaya_bamboo') {
        ctx.strokeStyle = '#15803D';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(4, 2);
        ctx.lineTo(10, isTop ? 35 : 27);
        ctx.moveTo(2, 6);
        ctx.lineTo(32, 12);
        ctx.stroke();
        drawPointedLeaf(8, 8, 22, 3.0, 0.25, '#16A34A');
        drawPointedLeaf(10, 14, 20, 2.8, 0.72, '#22C55E');
        drawPointedLeaf(8, 20, 18, 2.7, 1.18, '#15803D');
        drawPointedLeaf(16, 10, 17, 2.6, -0.05, '#4ADE80');
        for (const [fx, fy] of [
          [16, 16],
          [24, 11],
          [11, 27]
        ]) {
          ctx.fillStyle = profile.foliageAccent;
          ctx.beginPath();
          ctx.arc(fx, fy, 3.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFDF5';
          ctx.beginPath();
          ctx.arc(fx, fy, 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (theme === 'michelin_gold') {
        ctx.strokeStyle = '#D4A548';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(4, 30);
        ctx.quadraticCurveTo(6, 6, 34, 5);
        ctx.stroke();
        drawPointedLeaf(5, 6, 18, 4.4, 0.15, '#B45309', 'rgba(255,250,220,0.45)');
        drawPointedLeaf(7, 8, 17, 4.1, 0.72, '#D97706', 'rgba(255,250,220,0.55)');
        drawPointedLeaf(5, 10, 16, 4.0, 1.32, '#D4A548', 'rgba(255,250,220,0.55)');
        drawPointedLeaf(16, 6, 14, 3.4, 0.08, '#FDE047', 'rgba(255,255,255,0.70)');
        for (const [fx, fy] of [
          [13, 12],
          [22, 9],
          [10, 21]
        ]) {
          ctx.fillStyle = '#FFFDF5';
          ctx.beginPath();
          ctx.arc(fx, fy, 2.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(fx - 0.5, fy - 0.5, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (theme === 'steak_rosemary') {
        ctx.strokeStyle = '#292524';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(4, 28);
        ctx.lineTo(4, 4);
        ctx.lineTo(30, 4);
        ctx.stroke();
        drawPointedLeaf(6, 6, 20, 3.2, 0.25, '#14532D');
        drawPointedLeaf(6, 8, 19, 3.0, 0.78, '#166534');
        drawPointedLeaf(6, 10, 18, 3.0, 1.25, '#3F6212');
        drawPointedLeaf(14, 8, 15, 2.6, 0.12, '#4D7C0F');
        ctx.fillStyle = profile.foliageAccent;
        for (const [fx, fy] of [
          [14, 13],
          [21, 9]
        ]) {
          ctx.beginPath();
          ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Ultra-lush 3-layer organic ivy / blossom / basil leaves & trailing vine (strictly inside <= 46px!)
        const darkC = theme === 'bakery_blossom' ? '#14532D' : '#14532D';
        const midC = theme === 'bakery_blossom' ? '#22C55E' : '#16A34A';
        const lightC = '#4ADE80';

        // Delicate curved trailing vine stem
        ctx.strokeStyle = '#14532D';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(4, 4);
        ctx.quadraticCurveTo(10, 20, 7, isTop ? 38 : 26);
        ctx.moveTo(4, 4);
        ctx.quadraticCurveTo(20, 10, 34, 7);
        ctx.stroke();

        // Back layer of darker pointed leaves
        drawPointedLeaf(3, 5, 23, 6.4, 0.20, darkC);
        drawPointedLeaf(4, 6, 22, 6.2, 0.78, darkC);
        drawPointedLeaf(3, 8, 21, 5.8, 1.34, darkC);

        // Mid layer leaves along stems
        drawPointedLeaf(14, 5, 18, 5.2, 0.12, midC);
        drawPointedLeaf(8, 13, 17, 5.0, 0.62, midC);
        drawPointedLeaf(6, 20, 15, 4.6, 1.25, midC);
        if (isTop) {
          drawPointedLeaf(6, 28, 12, 3.8, 1.46, lightC);
        }

        // Bright sunlit front highlight leaves
        drawPointedLeaf(6, 6, 16, 4.5, 0.45, lightC);
        drawPointedLeaf(22, 6, 13, 3.8, 0.05, lightC);
        drawPointedLeaf(12, 11, 13, 3.8, 0.92, '#86EFAC');

        // Delicate shaded corner accent flowers
        const flowerPts: readonly [number, number][] =
          theme === 'bakery_blossom'
            ? [
                [14, 10],
                [23, 12],
                [10, 20],
                [18, 19],
                [28, 8]
              ]
            : [
                [13, 11],
                [23, 12],
                [11, 21]
              ];
        for (const [fx, fy] of flowerPts) {
          ctx.fillStyle = profile.foliageAccent;
          for (let p = 0; p < 4; p++) {
            const a = (p / 4) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(fx + Math.cos(a) * 1.4, fy + Math.sin(a) * 1.4, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(fx, fy, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    };

    drawCornerFlourish(4, 4, 1, 1, true);
    drawCornerFlourish(W - 4, 4, -1, 1, true);
    drawCornerFlourish(4, H - 4, 1, -1, false);
    drawCornerFlourish(W - 4, H - 4, -1, -1, false);

    ctx.restore();
  }

  private bakeStaticRoom(
    rest: RestaurantDef,
    deco: DecorationLoadout,
    isFestival: boolean,
    scale: number
  ): void {
    const ctx = this.cachedCtx;
    const W = VISUAL_BIBLE.worldWidth;
    const H = VISUAL_BIBLE.worldHeight;
    const pal = rest.palette;
    const profile = MAP_VISUALS[rest.id];

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Outer backing
    ctx.fillStyle = profile.frameWoodDark;
    ctx.fillRect(0, 0, W, H);

    // === DINING & KITCHEN FLOORS (seamless across x=460) ===
    this.bakeDiningFloor(ctx, rest, deco, profile);
    this.bakeKitchenFloor(ctx, profile);

    // === INTEGRATED CONTINUOUS U-SHAPED KITCHEN COUNTER ===
    this.bakeKitchenUCounter(ctx, rest, profile);

    // === FLUSH WOODEN DOORWAY THRESHOLD STRIP (x: 448..462, y: 234..346) ===
    {
      ctx.save();
      const thG = ctx.createLinearGradient(448, 234, 462, 234);
      thG.addColorStop(0, profile.frameWoodMid);
      thG.addColorStop(0.45, profile.frameWoodLight);
      thG.addColorStop(1, profile.frameWoodMid);
      ctx.fillStyle = thG;
      ctx.fillRect(448, 234, 14, 112);

      // Horizontal plank grain slats & brass inlay strip
      ctx.fillStyle = 'rgba(26, 12, 6, 0.22)';
      for (let ty = 248; ty < 340; ty += 16) {
        ctx.fillRect(449, ty, 12, 1.2);
      }
      ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.fillRect(454, 235, 2, 110);

      // Subtle bevel edge lines so doorway reads cleanly as walkable transition
      ctx.fillStyle = 'rgba(255, 250, 236, 0.32)';
      ctx.fillRect(449.5, 234, 2, 112);
      ctx.strokeStyle = 'rgba(43, 27, 23, 0.38)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(448.5, 234);
      ctx.lineTo(448.5, 346);
      ctx.moveTo(461.5, 234);
      ctx.lineTo(461.5, 346);
      ctx.stroke();
      ctx.restore();
    }

    // === TOP WALL, WAINSCOTING & 3D AWNING ===
    this.bakeTopWallAndAwning(ctx, rest, deco, isFestival, profile);

    // === HERO ARCHED WINDOW + FLOWER BOX ===
    this.bakeHeroWindow(ctx, deco, profile);

    // === WALL SHELVES, ARTWORK, CLOCK & SCONCES ===
    this.bakeWallPropsAndSconces(ctx, rest, deco, profile);

    // === 3D KITCHEN DIVIDER COUNTERS (x: 436..498, pass-through y: 235..345) ===
    const drawDividerSegment = (dx: number, dy: number, dw: number, dh: number) => {
      ctx.save();
      // Multi-pass contact shadow at base
      ctx.fillStyle = 'rgba(26, 12, 6, 0.12)';
      ctx.beginPath();
      ctx.roundRect(dx + 3, dy + 6, dw + 1, dh, 8);
      ctx.fill();
      ctx.fillStyle = 'rgba(28, 14, 8, 0.24)';
      ctx.beginPath();
      ctx.roundRect(dx + 2, dy + 4, dw, dh, 8);
      ctx.fill();

      // Main 3D sculpted wood body (preserves pal.counterWood hue purity on beach/bakery!)
      ctx.fillStyle = pal.counterWood;
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(dx, dy, dw, dh, 8);
      ctx.fill();

      const divSheen = ctx.createLinearGradient(dx, dy, dx + dw, dy);
      divSheen.addColorStop(0, 'rgba(26, 12, 6, 0.18)');
      divSheen.addColorStop(0.36, 'rgba(255, 250, 236, 0.28)');
      divSheen.addColorStop(0.65, 'rgba(255, 250, 236, 0.08)');
      divSheen.addColorStop(1, 'rgba(26, 12, 6, 0.22)');
      ctx.fillStyle = divSheen;
      ctx.fill();
      ctx.stroke();

      // Tactile vertical wood grain lines & recessed molding groove
      ctx.fillStyle = 'rgba(26, 12, 6, 0.14)';
      ctx.fillRect(dx + 14, dy + 8, 1.2, dh - 22);
      ctx.fillRect(dx + 32, dy + 12, 1.2, dh - 28);
      ctx.fillRect(dx + 48, dy + 9, 1.2, dh - 24);
      ctx.fillStyle = 'rgba(255, 248, 228, 0.14)';
      ctx.fillRect(dx + 15.5, dy + 10, 1.0, dh - 26);

      // Front drop face for 2.5D depth with chamfer highlight
      ctx.fillStyle = 'rgba(26, 12, 6, 0.30)';
      ctx.beginPath();
      ctx.roundRect(dx + 2, dy + dh - 10, dw - 4, 8, [0, 0, 6, 6]);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 248, 232, 0.18)';
      ctx.fillRect(dx + 5, dy + dh - 10.5, dw - 10, 1.4);

      // Top-left bevel highlight
      ctx.fillStyle = 'rgba(255, 248, 232, 0.30)';
      ctx.fillRect(dx + 4, dy + 2.5, dw - 8, 2.5);
      ctx.restore();
    };
    drawDividerSegment(436, 86, 62, 148);
    drawDividerSegment(436, 346, 62, 168);

    // === 3D ENTRANCE DOOR MAT (left edge) ===
    ctx.save();
    ctx.fillStyle = 'rgba(26, 12, 6, 0.28)';
    ctx.beginPath();
    ctx.roundRect(24, 268, 23, 69, 5);
    ctx.fill();

    ctx.fillStyle = rest.id === 'sushi_bar' ? '#0F766E' : rest.id === 'michelin' ? '#991B1B' : '#C9342B';
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(22, 265, 22, 68, 5);
    ctx.fill();
    ctx.stroke();

    // Woven ribbing + stitched cream border + top highlight
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let my = 272; my < 328; my += 6) {
      ctx.fillRect(26, my, 14, 1.5);
    }
    ctx.fillStyle = 'rgba(255, 250, 236, 0.20)';
    ctx.fillRect(24, 266.5, 18, 2);

    ctx.strokeStyle = 'rgba(255, 244, 220, 0.52)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(25.5, 269, 15, 60);
    ctx.restore();

    // === OUTER 3D WOOD FRAME & 4-CORNER FOLIAGE ===
    this.bakeOuterWoodFrameAndFoliage(ctx, profile);

    // === STATIC CORNER DECORATIONS & TOP-LEFT VECTOR PLANTER ===
    this.bakeStaticCornerDecorations(ctx, rest, deco, profile);
  }

  private bakeKitchenUCounter(
    ctx: CanvasRenderingContext2D,
    rest: RestaurantDef,
    profile: MapVisualProfile
  ): void {
    const pal = rest.palette;
    const topStations = rest.stations.filter((s) => s.y < 140 && s.x >= 520);
    const minTopX = topStations.length > 0 ? Math.min(...topStations.map((s) => s.x)) - 4 : 542;
    const topX0 = Math.max(536, minTopX);
    const isMichelin = rest.id === 'michelin';
    const hasTopRightStation = rest.stations.some(
      (s) => s.x < 928 && s.x + s.w > 890 && s.y < 164 && s.y + s.h > 94
    );

    const buildUPath = (ox: number, oy: number) => {
      ctx.beginPath();
      ctx.moveTo(topX0 + ox, 96 + oy);
      ctx.lineTo(928 + ox, 96 + oy);
      ctx.lineTo(928 + ox, 504 + oy);
      ctx.lineTo(496 + ox, 504 + oy);
      ctx.lineTo(496 + ox, 458 + oy);
      ctx.lineTo(826 + ox, 458 + oy);
      if (isMichelin) {
        // Recess middle right wing so cooking_main.standX (836, 224) stays 100% on free floor
        ctx.lineTo(826 + ox, 314 + oy);
        ctx.lineTo(882 + ox, 314 + oy);
        ctx.lineTo(882 + ox, 162 + oy);
      } else {
        ctx.lineTo(826 + ox, 204 + oy);
        // Smooth concave transition clears plate_stack.standX (830..832, 192..198)
        ctx.quadraticCurveTo(864 + ox, 204 + oy, 864 + ox, 162 + oy);
      }
      ctx.lineTo(topX0 + ox, 162 + oy);
      ctx.closePath();
    };

    const buildCounterTopPath = () => {
      ctx.beginPath();
      ctx.moveTo(topX0 + 3, 100);
      ctx.lineTo(924, 100);
      ctx.lineTo(924, 491);
      ctx.lineTo(498, 491);
      ctx.lineTo(498, 460);
      ctx.lineTo(830, 460);
      if (isMichelin) {
        ctx.lineTo(830, 316);
        ctx.lineTo(885, 316);
        ctx.lineTo(885, 152);
      } else {
        ctx.lineTo(830, 202);
        ctx.quadraticCurveTo(866, 202, 866, 152);
      }
      ctx.lineTo(topX0 + 3, 152);
      ctx.closePath();
    };

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 1. Soft two-pass contact shadow on kitchen tiles
    ctx.fillStyle = 'rgba(43, 27, 23, 0.09)';
    buildUPath(-2, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(43, 27, 23, 0.16)';
    buildUPath(-1, 2.5);
    ctx.fill();

    // 2. Unified U-counter wood body + perimeter outline
    buildUPath(0, 0);
    ctx.fillStyle = pal.counterWood;
    ctx.fill();
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // 3. Clipped interior 2.5D shading: gradient counterTop, backsplash trim, miters, aprons & joinery collar
    ctx.save();
    buildUPath(0, 0);
    ctx.clip();

    // Base counterTop fill (preserves map palette hue purity) + soft 2.5D LinearGradient sheen
    buildCounterTopPath();
    ctx.fillStyle = pal.counterTop;
    ctx.fill();

    const topSheen = ctx.createLinearGradient(topX0, 96, 928, 504);
    topSheen.addColorStop(0, 'rgba(255, 253, 245, 0.30)');
    topSheen.addColorStop(0.45, 'rgba(255, 253, 245, 0.06)');
    topSheen.addColorStop(1, 'rgba(43, 27, 23, 0.10)');
    ctx.fillStyle = topSheen;
    ctx.fill();

    // Subtle backsplash trim along upper (y=96..101) & right (x=923..928) walls
    ctx.fillStyle = pal.counterWood;
    ctx.fillRect(topX0, 96, 928 - topX0, 5);
    ctx.fillRect(923, 96, 5, 408);
    ctx.fillStyle = 'rgba(43, 27, 23, 0.22)';
    ctx.fillRect(topX0, 96, 928 - topX0, 5);
    ctx.fillRect(923, 96, 5, 408);
    ctx.fillStyle = 'rgba(255, 250, 236, 0.36)';
    ctx.fillRect(topX0 + 3, 100.5, 920 - topX0, 2.2);
    ctx.fillRect(921, 101, 2.2, 391);

    // Subtle sunlit top bevel edge on cream counterTop & lower wing front edge
    ctx.fillStyle = 'rgba(255, 252, 244, 0.34)';
    ctx.fillRect(topX0 + 4, 102.5, 916 - topX0, 2.5);
    ctx.fillRect(498, 460, 332, 3);

    // 45° miter joint seams at the two inner L-corners of the U-counter
    const topRightMiterX = isMichelin ? 885 : 866;
    ctx.strokeStyle = 'rgba(43, 27, 23, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(topRightMiterX, 152);
    ctx.lineTo(923, 101);
    ctx.moveTo(830, 460);
    ctx.lineTo(923, 491);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 252, 244, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(topRightMiterX + 1.5, 152);
    ctx.lineTo(923, 102.8);
    ctx.moveTo(831.5, 460);
    ctx.lineTo(923, 492.6);
    ctx.stroke();

    // Right-wing inner vertical 2.5D lip shading
    ctx.fillStyle = 'rgba(43, 27, 23, 0.16)';
    ctx.fillRect(826, 202, 4, 258);
    if (isMichelin) {
      ctx.fillRect(882, 152, 3, 164);
    }

    // Subtle darker wood toe-kick base along bottom edge of lower wing
    ctx.fillStyle = 'rgba(28, 14, 8, 0.30)';
    ctx.fillRect(496, 498, 432, 6);

    // Tactile wood grain on fascia aprons
    ctx.fillStyle = 'rgba(28, 14, 8, 0.14)';
    ctx.fillRect(504, 491.5, 412, 1.2);
    ctx.fillRect(topX0 + 8, 152.5, (isMichelin ? 872 : 852) - (topX0 + 12), 1.2);

    // Cabinet door panels & warm brass knobs on front aprons (bottom wing & upper wing)
    const knobMetal = profile.id === 'steakhouse' ? '#D4A548' : '#EAB308';
    const knobSheen = '#FEF08A';
    for (let x = 510; x + 43 <= 920; x += 48) {
      ctx.fillStyle = 'rgba(26, 12, 6, 0.18)';
      ctx.fillRect(x + 3, 492.5, 40, 4.5);
      ctx.strokeStyle = 'rgba(43, 27, 23, 0.28)';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(x + 3, 492.5, 40, 4.5);
      ctx.fillStyle = knobMetal;
      ctx.beginPath();
      ctx.arc(x + 8, 494.8, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = knobSheen;
      ctx.beginPath();
      ctx.arc(x + 7.6, 494.3, 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    const upperApronMaxX = isMichelin ? 872 : 852;
    for (let x = topX0 + 14; x + 44 <= upperApronMaxX; x += 54) {
      ctx.fillStyle = 'rgba(26, 12, 6, 0.18)';
      ctx.fillRect(x, 153.5, 44, 6.2);
      ctx.strokeStyle = 'rgba(43, 27, 23, 0.28)';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(x, 153.5, 44, 6.2);
      ctx.fillStyle = 'rgba(255, 248, 228, 0.16)';
      ctx.fillRect(x + 1, 158.8, 42, 1.0);
      ctx.fillStyle = knobMetal;
      ctx.beginPath();
      ctx.arc(x + 22, 156.6, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = knobSheen;
      ctx.beginPath();
      ctx.arc(x + 21.6, 156.2, 0.65, 0, Math.PI * 2);
      ctx.fill();
    }

    // Clean joinery collar at x = 496..500, y = 458..504 connecting U-counter to lower divider
    ctx.fillStyle = 'rgba(43, 27, 23, 0.18)';
    ctx.fillRect(496, 458, 3, 46);
    ctx.fillStyle = 'rgba(255, 250, 236, 0.24)';
    ctx.fillRect(499, 459, 1.5, 43);

    // Re-stroke crisp inner lip separating counterTop from front wood fascia
    ctx.strokeStyle = 'rgba(43, 27, 23, 0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(topX0 + 3, 152);
    if (isMichelin) {
      ctx.lineTo(885, 152);
      ctx.lineTo(885, 316);
      ctx.lineTo(830, 316);
    } else {
      ctx.lineTo(866, 152);
      ctx.quadraticCurveTo(866, 202, 830, 202);
    }
    ctx.lineTo(830, 460);
    ctx.lineTo(498, 460);
    ctx.stroke();

    // Optional cozy counter prop (ceramic utensil crock + oil bottle) in free top-right corner
    if (!hasTopRightStation) {
      const px = 908;
      const py = 126;
      ctx.fillStyle = 'rgba(43, 27, 23, 0.24)';
      ctx.beginPath();
      ctx.ellipse(px + 1, py + 7.5, 11.5, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Utensil handles peeking out
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2;
      ctx.fillStyle = profile.frameWoodLight;
      ctx.beginPath();
      ctx.roundRect(px - 6, py - 14, 3.2, 12, 1.4);
      ctx.roundRect(px - 1, py - 16, 3.2, 14, 1.4);
      ctx.fill();
      ctx.stroke();

      // Ceramic crock with rim highlight
      ctx.fillStyle = profile.jarColors[1];
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(px - 7.5, py - 5, 11, 12, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fillRect(px - 5.5, py - 3, 2, 8);
      ctx.fillRect(px - 6, py - 4, 8, 1.4);

      // Small olive oil / sauce bottle beside crock
      ctx.fillStyle = profile.jarColors[0];
      ctx.beginPath();
      ctx.roundRect(px + 4.5, py - 2, 6, 9, 2.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(px + 6, py - 5.5, 3, 3.5);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.fillRect(px + 5.6, py - 0.5, 1.3, 6);
    }

    ctx.restore();

    // Final crisp outer outline so bevels never soften the #2B1B17 silhouette
    buildUPath(0, 0);
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    ctx.restore();
  }

  private drawPlanterBoxVector(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    profile: MapVisualProfile
  ): void {
    ctx.save();
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Contact shadow
    ctx.fillStyle = 'rgba(34, 18, 10, 0.28)';
    ctx.beginPath();
    ctx.ellipse(px + 1, py + 15.5, 24, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Slatted wood planter box
    const woodG = ctx.createLinearGradient(px - 20, py, px + 20, py + 14);
    woodG.addColorStop(0, profile.frameWoodLight);
    woodG.addColorStop(0.55, profile.frameWoodMid);
    woodG.addColorStop(1, profile.frameWoodDark);
    ctx.fillStyle = woodG;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(px - 20, py, 40, 14, 3);
    ctx.fill();
    ctx.stroke();

    // Wood slat lines + vertical corner grooves
    ctx.strokeStyle = 'rgba(43, 27, 23, 0.36)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px - 19, py + 6.5);
    ctx.lineTo(px + 19, py + 6.5);
    ctx.moveTo(px - 13, py + 2);
    ctx.lineTo(px - 13, py + 13);
    ctx.moveTo(px + 13, py + 2);
    ctx.lineTo(px + 13, py + 13);
    ctx.stroke();

    // Top rim with highlight
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2;
    ctx.fillStyle = profile.frameWoodLight;
    ctx.beginPath();
    ctx.roundRect(px - 22, py - 3, 44, 5, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 248, 224, 0.35)';
    ctx.fillRect(px - 20, py - 2, 40, 1.5);

    // Lush layered leaves (dark base -> mid -> bright top)
    ctx.fillStyle = '#15803D';
    ctx.beginPath();
    ctx.ellipse(px - 10, py - 7, 10.5, 5.8, -0.35, 0, Math.PI * 2);
    ctx.ellipse(px + 10, py - 7, 10.5, 5.8, 0.35, 0, Math.PI * 2);
    ctx.ellipse(px, py - 11, 9.5, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.ellipse(px - 6, py - 10, 6.2, 3.6, -0.2, 0, Math.PI * 2);
    ctx.ellipse(px + 6, py - 10, 6.2, 3.6, 0.2, 0, Math.PI * 2);
    ctx.ellipse(px, py - 13, 5.2, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Multi-petal accent blossoms
    for (const [fx, fy] of [
      [px - 8, py - 6.5],
      [px + 6, py - 8],
      [px - 1, py - 12.5]
    ]) {
      ctx.fillStyle = profile.foliageAccent;
      for (let p = 0; p < 4; p++) {
        const a = (p / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * 1.4, fy + Math.sin(a) * 1.4, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(fx, fy, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawIllustratedTable(
    ctx: CanvasRenderingContext2D,
    tx: number,
    ty: number,
    rest: RestaurantDef,
    profile: MapVisualProfile,
    variant: 'default' | 'cloth' | 'pastel'
  ): void {
    ctx.save();
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const chairWood =
      variant === 'pastel' ? '#2DD4BF' : variant === 'cloth' ? '#9A4E24' : profile.tableChairWood;
    const cushion =
      variant === 'pastel' ? '#FFFBEB' : variant === 'cloth' ? '#FEE2E2' : profile.tableCushionColor;
    const rim =
      variant === 'pastel' ? '#F472B6' : variant === 'cloth' ? '#DC2626' : profile.tableRimColor;
    const top =
      variant === 'pastel' ? '#FFF8FA' : variant === 'cloth' ? '#FFFDF8' : profile.tableTopColor;

    // 1. Sculpted Bentwood Bistro Chairs (left & right, glossy varnish + plump cushions + foot AO)
    for (const dir of [-1, 1]) {
      const cx = tx + dir * 42;
      const cy = ty + 3;

      // Soft chair contact shadow + crisp foot AO discs under all 4 chair legs
      ctx.fillStyle = 'rgba(34, 18, 10, 0.24)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 17, 13.5, 5.0, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(24, 10, 4, 0.38)';
      for (const [fx, fy, rx] of [
        [cx - 9, cy + 17, 2.5],
        [cx + 9, cy + 17, 2.5],
        [cx - 4.2, cy + 15.5, 2.0],
        [cx + 4.2, cy + 15.5, 2.0]
      ]) {
        ctx.beginPath();
        ctx.ellipse(fx, fy, rx, 1.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4 grounded slender bentwood legs (dark outline + warm inner wood stroke)
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.beginPath();
      ctx.moveTo(cx - 7.5, cy + 6);
      ctx.lineTo(cx - 9, cy + 17);
      ctx.moveTo(cx + 7.5, cy + 6);
      ctx.lineTo(cx + 9, cy + 17);
      ctx.moveTo(cx - 3.5, cy + 7);
      ctx.lineTo(cx - 4.2, cy + 15.5);
      ctx.moveTo(cx + 3.5, cy + 7);
      ctx.lineTo(cx + 4.2, cy + 15.5);
      ctx.stroke();

      ctx.lineWidth = 1.0;
      ctx.strokeStyle = 'rgba(255, 224, 184, 0.32)';
      ctx.beginPath();
      ctx.moveTo(cx - 7.8, cy + 7);
      ctx.lineTo(cx - 9.1, cy + 16);
      ctx.moveTo(cx + 7.2, cy + 7);
      ctx.lineTo(cx + 8.7, cy + 16);
      ctx.stroke();

      // Curved open bentwood backrest arch (outer hoop + inner arch splat + glossy varnish highlight)
      const backX = cx + dir * 2.5;
      const drawHoop = (strokeCol: string, width: number) => {
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(backX - 8.5, cy + 4);
        ctx.bezierCurveTo(backX - 10.5, cy - 19, backX + 10.5, cy - 19, backX + 8.5, cy + 4);
        ctx.stroke();

        ctx.lineWidth = Math.max(1.4, width * 0.62);
        ctx.beginPath();
        ctx.moveTo(backX - 4.5, cy + 3);
        ctx.bezierCurveTo(backX - 5.2, cy - 11.5, backX + 5.2, cy - 11.5, backX + 4.5, cy + 3);
        ctx.stroke();
      };
      drawHoop(VISUAL_BIBLE.outline, 5.4);
      drawHoop(chairWood, 3.0);

      // Glossy bentwood varnish highlight along upper-left crown & side rail
      ctx.strokeStyle = 'rgba(255, 248, 228, 0.56)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(backX, cy - 7.5, 7.6, Math.PI * 1.12, Math.PI * 1.72);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 248, 228, 0.36)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(backX, cy - 4.2, 4.4, Math.PI * 1.18, Math.PI * 1.72);
      ctx.stroke();

      // Plump shaded cream seat cushion (3D side skirt + shaded top dome + welting highlight)
      ctx.fillStyle = 'rgba(130, 88, 54, 0.35)';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 6.4, 11.5, 5.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const seatG = ctx.createRadialGradient(cx - 2.5, cy + 2.2, 1.2, cx, cy + 4.8, 13);
      seatG.addColorStop(0, '#FFFFFF');
      seatG.addColorStop(0.65, cushion);
      seatG.addColorStop(1, 'rgba(218, 198, 168, 1)');
      ctx.fillStyle = seatG;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4.6, 11.5, 5.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Subtle glossy cushion highlight crescent
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.beginPath();
      ctx.ellipse(cx - 3.2, cy + 2.4, 5.2, 1.8, -0.15, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Grounded contact shadow under turned pedestal
    ctx.fillStyle = 'rgba(34, 18, 10, 0.28)';
    ctx.beginPath();
    ctx.ellipse(tx, ty + 27, 23.5, 7.0, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Turned Pedestal, Collar & Foot Base (exposed below raised tabletop!)
    const pedG = ctx.createLinearGradient(tx - 10, ty + 8, tx + 10, ty + 26);
    pedG.addColorStop(0, rest.id === 'michelin' ? '#FEF08A' : profile.frameWoodLight);
    pedG.addColorStop(0.5, rest.id === 'michelin' ? '#EAB308' : profile.frameWoodMid);
    pedG.addColorStop(1, rest.id === 'michelin' ? '#B45309' : profile.frameWoodDark);
    ctx.fillStyle = pedG;
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2.2;

    // Stepped round base foot
    ctx.beginPath();
    ctx.ellipse(tx, ty + 25, 16.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Brass / light wood foot lathe trim ring
    ctx.fillStyle = rest.id === 'michelin' ? '#FEF08A' : 'rgba(255, 240, 200, 0.50)';
    ctx.beginPath();
    ctx.ellipse(tx, ty + 23.4, 10.8, 3.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.ellipse(tx - 3, ty + 22.8, 4.8, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Turned vertical pedestal stem + decorative center bulb
    ctx.fillStyle = pedG;
    ctx.beginPath();
    ctx.roundRect(tx - 4.5, ty + 8, 9, 16, 3);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(tx, ty + 18, 6.8, 3.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Soft cast shadow from tabletop onto upper pedestal stem + lathe highlight strip
    ctx.fillStyle = 'rgba(24, 10, 4, 0.36)';
    ctx.fillRect(tx - 3.6, ty + 8, 7.2, 5.5);
    ctx.fillStyle = 'rgba(255, 248, 224, 0.42)';
    ctx.fillRect(tx - 2.8, ty + 13.5, 1.8, 9.5);

    // 4. Raised Beveled Glossy Round Tabletop (bottom at ty+14.5 -> ~10.5px of pedestal clearly visible!)
    const rimGrad = ctx.createLinearGradient(tx - 35, ty - 2, tx + 35, ty + 12);
    rimGrad.addColorStop(0, rim);
    rimGrad.addColorStop(0.55, rim);
    rimGrad.addColorStop(1, 'rgba(34, 16, 8, 0.55)');
    ctx.fillStyle = rim;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(tx, ty - 2, 35, 16.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(26, 12, 6, 0.24)';
    ctx.beginPath();
    ctx.ellipse(tx, ty - 1.5, 34.5, 16, 0, 0.15, Math.PI - 0.15);
    ctx.fill();
    ctx.stroke();

    const topG = ctx.createLinearGradient(tx - 24, ty - 20, tx + 24, ty + 10);
    topG.addColorStop(0, '#FFFFFF');
    topG.addColorStop(0.35, top);
    topG.addColorStop(1, rim);
    ctx.fillStyle = variant === 'cloth' ? top : topG;
    ctx.beginPath();
    ctx.ellipse(tx, ty - 6, 34, 15.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crisp beveled inner rim ring & specular tabletop gleam
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(tx, ty - 6, 31.8, 13.8, 0, Math.PI * 0.9, Math.PI * 1.9);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.beginPath();
    ctx.ellipse(tx - 10, ty - 11.2, 13.5, 4.6, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Cloth drape overlay for table_cloth (keeps turned foot base visible!)
    if (variant === 'cloth') {
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2.0;
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.roundRect(tx - 15, ty + 4, 30, 10, [2, 2, 6, 6]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(tx - 8, ty + 6, 5.5, 5.5);
      ctx.fillRect(tx + 2.5, ty + 6, 5.5, 5.5);
    }

    // 5. Rear-offset Centerpiece (ty - 16) so served plates (ty - 7) & dirty plates (ty - 6) NEVER collide!
    const cp = profile.tableCenterpiece;
    const vx = tx;
    const vy = ty - 16;
    if (cp !== 'none') {
      // Soft grounded shadow under centerpiece on tabletop
      ctx.fillStyle = 'rgba(34, 18, 10, 0.22)';
      ctx.beginPath();
      ctx.ellipse(vx + 1, vy + 5.2, 6.8, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (cp === 'flowers') {
      // Shaded ceramic vase + glossy catchlight + lush flowers
      const vaseG = ctx.createLinearGradient(vx - 5, vy - 1, vx + 5, vy + 6);
      vaseG.addColorStop(0, '#FFFFFF');
      vaseG.addColorStop(0.55, '#F5EFE2');
      vaseG.addColorStop(1, '#D6C7B2');
      ctx.fillStyle = vaseG;
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(vx, vy + 2.5, 5.5, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.ellipse(vx - 2.2, vy + 1.5, 1.4, 2.2, -0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#16A34A';
      ctx.beginPath();
      ctx.ellipse(vx - 5.2, vy - 1, 4.5, 2.2, -0.4, 0, Math.PI * 2);
      ctx.ellipse(vx + 5.2, vy - 1, 4.5, 2.2, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.ellipse(vx - 4.2, vy - 1.8, 2.8, 1.3, -0.35, 0, Math.PI * 2);
      ctx.ellipse(vx + 4.2, vy - 1.8, 2.8, 1.3, 0.35, 0, Math.PI * 2);
      ctx.fill();

      const cols = ['#F472B6', '#FFFDF5', '#FACC15'];
      for (let i = 0; i < 3; i++) {
        const bx = vx + (i - 1) * 3.8;
        const by = vy - 3.8 - (i === 1 ? 1.8 : 0);
        ctx.fillStyle = cols[i];
        for (let p = 0; p < 4; p++) {
          const a = (p / 4) * Math.PI * 2 + i * 0.5;
          ctx.beginPath();
          ctx.arc(bx + Math.cos(a) * 1.2, by + Math.sin(a) * 1.2, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(bx, by, 1.0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (cp === 'condiments') {
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 1.6;
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.roundRect(vx - 5.5, vy - 3, 4.8, 7.2, 1.6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.roundRect(vx + 1, vy - 3, 4.8, 7.2, 1.6);
      ctx.fill();
      ctx.stroke();
      // White labels & specular shine
      ctx.fillStyle = '#FFFDF5';
      ctx.fillRect(vx - 4.5, vy - 0.5, 2.8, 2.4);
      ctx.fillRect(vx + 2, vy - 0.5, 2.8, 2.4);
    } else if (cp === 'candle') {
      // Baked candle glow halo (zero per-frame gradient!)
      const glow = ctx.createRadialGradient(vx, vy - 5, 1, vx, vy - 5, 15);
      glow.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
      glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(vx, vy - 5, 15, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 1.6;
      ctx.fillStyle = '#EAB308';
      ctx.beginPath();
      ctx.ellipse(vx, vy + 3, 4.8, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFBEB';
      ctx.fillRect(vx - 2, vy - 3, 4, 6);
      ctx.strokeRect(vx - 2, vy - 3, 4, 6);
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.ellipse(vx, vy - 6, 2.1, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(vx, vy - 5.2, 1.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (cp === 'lantern') {
      const glow = ctx.createRadialGradient(vx, vy, 1, vx, vy, 14);
      glow.addColorStop(0, 'rgba(254, 240, 138, 0.50)');
      glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(vx, vy, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.fillStyle = '#EA580C';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(vx - 4.2, vy - 3.2, 8.4, 7.8, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(vx - 2.2, vy - 1.2, 4.4, 3.8);
      ctx.fillStyle = '#292524';
      ctx.fillRect(vx - 5, vy - 4.2, 10, 1.8);
    }

    ctx.restore();
  }

  private drawGardenTable(ctx: CanvasRenderingContext2D, tx: number, ty: number): void {
    ctx.save();
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    for (const dir of [-1, 1]) {
      const cx = tx + dir * 42;
      const cy = ty + 3;
      ctx.fillStyle = 'rgba(34, 18, 10, 0.24)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 17, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(24, 10, 4, 0.36)';
      ctx.beginPath();
      ctx.ellipse(cx - 8.5, cy + 17, 2.3, 1.2, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 8.5, cy + 17, 2.3, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy + 6);
      ctx.lineTo(cx - 8.5, cy + 17);
      ctx.moveTo(cx + 7, cy + 6);
      ctx.lineTo(cx + 8.5, cy + 17);
      ctx.stroke();

      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.roundRect(cx + (dir < 0 ? -12 : 2), cy - 16, 10, 22, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.fillRect(cx + (dir < 0 ? -10 : 4), cy - 14, 3, 16);

      const gSeat = ctx.createRadialGradient(cx - 2, cy + 2.5, 1, cx, cy + 5, 13);
      gSeat.addColorStop(0, '#FFFDF5');
      gSeat.addColorStop(1, '#FDE68A');
      ctx.fillStyle = gSeat;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 5, 11.5, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(34, 18, 10, 0.26)';
    ctx.beginPath();
    ctx.ellipse(tx, ty + 27, 26, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const gPed = ctx.createLinearGradient(tx - 8, ty + 8, tx + 8, ty + 25);
    gPed.addColorStop(0, '#B46E44');
    gPed.addColorStop(0.5, '#8C5230');
    gPed.addColorStop(1, '#5C341C');
    ctx.fillStyle = gPed;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(tx, ty + 25, 17, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(tx - 5, ty + 8, 10, 17, 3);
    ctx.fill();
    ctx.stroke();

    // Tabletop cast shadow on pedestal stem
    ctx.fillStyle = 'rgba(24, 10, 4, 0.34)';
    ctx.fillRect(tx - 4, ty + 8, 8, 5);

    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.ellipse(tx, ty - 2, 35, 16.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const gTop = ctx.createLinearGradient(tx - 24, ty - 20, tx + 24, ty + 10);
    gTop.addColorStop(0, '#FFFFFF');
    gTop.addColorStop(0.45, '#F0FDF4');
    gTop.addColorStop(1, '#BBF7D0');
    ctx.fillStyle = gTop;
    ctx.beginPath();
    ctx.ellipse(tx, ty - 6, 34, 15.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.44)';
    ctx.beginPath();
    ctx.ellipse(tx - 10, ty - 11, 13, 4.5, -0.2, 0, Math.PI * 2);
    ctx.fill();

    const px = tx - 21;
    const py = ty - 14;
    ctx.fillStyle = 'rgba(34, 18, 10, 0.22)';
    ctx.beginPath();
    ctx.ellipse(px + 1, py + 8, 6.5, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#D97745';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px - 6, py);
    ctx.lineTo(px + 6, py);
    ctx.lineTo(px + 4.5, py + 8);
    ctx.lineTo(px - 4.5, py + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#22C55E';
    ctx.beginPath();
    ctx.ellipse(px - 5, py - 3, 4.5, 2.2, -0.45, 0, Math.PI * 2);
    ctx.ellipse(px + 5, py - 3, 4.5, 2.2, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F472B6';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(px + Math.cos(a) * 3.5, py - 6.5 + Math.sin(a) * 3.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(px, py - 6.5, 2.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawVipTable(ctx: CanvasRenderingContext2D, tx: number, ty: number): void {
    ctx.save();
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    for (const dir of [-1, 1]) {
      const cx = tx + dir * 42;
      const cy = ty + 3;
      ctx.fillStyle = 'rgba(34, 18, 10, 0.26)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 17, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(24, 10, 4, 0.36)';
      ctx.beginPath();
      ctx.ellipse(cx - 7, cy + 17, 2.3, 1.2, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 7, cy + 17, 2.3, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = 2.4;
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy + 6);
      ctx.lineTo(cx - 7, cy + 17);
      ctx.moveTo(cx + 7, cy + 6);
      ctx.lineTo(cx + 7, cy + 17);
      ctx.stroke();

      ctx.fillStyle = '#991B1B';
      ctx.beginPath();
      ctx.roundRect(cx + (dir < 0 ? -12 : 1), cy - 17, 11, 23, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(cx + (dir < 0 ? -10 : 3), cy - 15, 7, 3);

      const vSeat = ctx.createRadialGradient(cx - 2, cy + 2, 1, cx, cy + 5, 13);
      vSeat.addColorStop(0, '#EF4444');
      vSeat.addColorStop(1, '#991B1B');
      ctx.fillStyle = vSeat;
      ctx.beginPath();
      ctx.roundRect(cx - 12, cy, 24, 10.5, 5);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(34, 18, 10, 0.28)';
    ctx.beginPath();
    ctx.ellipse(tx, ty + 27, 28, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const goldG = ctx.createLinearGradient(tx - 10, ty + 8, tx + 10, ty + 26);
    goldG.addColorStop(0, '#FEF08A');
    goldG.addColorStop(0.5, '#EAB308');
    goldG.addColorStop(1, '#B45309');
    ctx.fillStyle = goldG;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(tx, ty + 25, 18, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(tx - 5.5, ty + 8, 11, 17, 3);
    ctx.fill();
    ctx.stroke();

    // Tabletop cast shadow on gold pedestal
    ctx.fillStyle = 'rgba(24, 10, 4, 0.34)';
    ctx.fillRect(tx - 4.5, ty + 8, 9, 5);

    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.roundRect(tx - 37, ty - 19, 74, 33, 12);
    ctx.fill();
    ctx.stroke();

    const vipTopG = ctx.createLinearGradient(tx - 30, ty - 21, tx + 30, ty + 10);
    vipTopG.addColorStop(0, '#FFFFFF');
    vipTopG.addColorStop(0.5, '#FFFDF5');
    vipTopG.addColorStop(1, '#F5E7CE');
    ctx.fillStyle = vipTopG;
    ctx.beginPath();
    ctx.roundRect(tx - 34, ty - 21, 68, 29, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.beginPath();
    ctx.ellipse(tx - 10, ty - 13, 14, 4.2, -0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#991B1B';
    ctx.beginPath();
    ctx.roundRect(tx - 11, ty + 4, 22, 13, [2, 2, 6, 6]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(tx - 9, ty + 11.5, 18, 2.8);

    const kx = tx + 24;
    const ky = ty - 15;
    const cGlow = ctx.createRadialGradient(kx, ky - 5, 1, kx, ky - 5, 14);
    cGlow.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
    cGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = cGlow;
    ctx.beginPath();
    ctx.arc(kx, ky - 5, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FACC15';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(kx, ky + 4, 5.5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFBEB';
    ctx.fillRect(kx - 2.4, ky - 3, 4.8, 7);
    ctx.strokeRect(kx - 2.4, ky - 3, 4.8, 7);
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.ellipse(kx, ky - 6.5, 2.4, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(kx, ky - 5.5, 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private getOrCreateTableStamp(
    rest: RestaurantDef,
    deco: DecorationLoadout,
    isVipMichelinTable: boolean
  ): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const key = `${rest.id}|${deco.table}|${isVipMichelinTable ? 1 : 0}|v5`;
    const hit = this.tableCache.get(key);
    if (hit) return hit;

    const stampW = 172;
    const stampH = 132;
    const scale = 2;
    const cv = document.createElement('canvas');
    cv.width = stampW * scale;
    cv.height = stampH * scale;
    const tCtx = cv.getContext('2d');
    if (!tCtx) return null;

    tCtx.setTransform(scale, 0, 0, scale, 0, 0);
    const cx = stampW * 0.5;
    const cy = 72;
    const profile = MAP_VISUALS[rest.id];

    tCtx.save();
    tCtx.translate(cx, cy);
    tCtx.scale(TABLE_VISUAL_SCALE, TABLE_VISUAL_SCALE);
    tCtx.translate(-cx, -cy);

    if (deco.table === 'table_garden') {
      this.drawGardenTable(tCtx, cx, cy);
    } else if (deco.table === 'table_vip' || isVipMichelinTable) {
      this.drawVipTable(tCtx, cx, cy);
    } else if (deco.table === 'table_cloth') {
      this.drawIllustratedTable(tCtx, cx, cy, rest, profile, 'cloth');
    } else if (deco.table === 'table_pastel') {
      this.drawIllustratedTable(tCtx, cx, cy, rest, profile, 'pastel');
    } else {
      this.drawIllustratedTable(tCtx, cx, cy, rest, profile, 'default');
    }

    if (rest.id === 'beach') {
      // Grounded wooden umbrella pole anchoring canopy to tabletop edge
      tCtx.save();
      tCtx.lineCap = 'round';
      tCtx.strokeStyle = VISUAL_BIBLE.outline;
      tCtx.lineWidth = 4.2;
      tCtx.beginPath();
      tCtx.moveTo(cx + 26, cy - 24);
      tCtx.lineTo(cx + 26, cy - 3);
      tCtx.stroke();
      tCtx.strokeStyle = '#C18B5A';
      tCtx.lineWidth = 2.0;
      tCtx.beginPath();
      tCtx.moveTo(cx + 26, cy - 24);
      tCtx.lineTo(cx + 26, cy - 3);
      tCtx.stroke();

      // Umbrella canopy
      tCtx.fillStyle = '#FFFFFF';
      tCtx.strokeStyle = VISUAL_BIBLE.outline;
      tCtx.lineWidth = 2;
      tCtx.beginPath();
      tCtx.arc(cx + 26, cy - 24, 15, Math.PI, 0);
      tCtx.closePath();
      tCtx.fill();
      tCtx.stroke();
      tCtx.fillStyle = '#EF4444';
      tCtx.beginPath();
      tCtx.moveTo(cx + 26, cy - 39);
      tCtx.lineTo(cx + 19, cy - 24);
      tCtx.lineTo(cx + 33, cy - 24);
      tCtx.closePath();
      tCtx.fill();
      tCtx.restore();
    }

    tCtx.restore();

    if (this.tableCache.size >= 24) {
      const first = this.tableCache.keys().next().value;
      if (first !== undefined) {
        const old = this.tableCache.get(first);
        if (old) {
          old.width = 0;
          old.height = 0;
        }
        this.tableCache.delete(first);
      }
    }
    this.tableCache.set(key, cv);
    return cv;
  }

  /**
   * Renders a single dining table (chairs/booth, tabletop, optional dirty porcelain plate)
   * so GameRenderer can Y-sort tables cleanly with Chef, Customers, and Staff!
   */
  public drawSingleTable(
    ctx: CanvasRenderingContext2D,
    rest: RestaurantDef,
    deco: DecorationLoadout,
    tb: TableBlueprint,
    hasDirtyPlate: boolean,
    simTime = 0,
    reducedMotion = false
  ): void {
    const isVipMichelin = rest.id === 'michelin' && tb.id === 't3';
    const stamp = this.getOrCreateTableStamp(rest, deco, isVipMichelin);
    if (stamp) {
      ctx.drawImage(stamp, tb.x - 86, tb.y - 72, 172, 132);
    } else {
      ctx.fillStyle = rest.palette.counterWood;
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.roundRect(tb.x - 41, tb.y - 23, 82, 53, 11);
      ctx.fill();
      ctx.stroke();
    }

    if (hasDirtyPlate) {
      const pulse = reducedMotion ? 0.55 : 0.45 + 0.55 * Math.sin(simTime * 5.2);
      ctx.save();
      ctx.strokeStyle = '#FB923C';
      ctx.globalAlpha = 0.22 + pulse * 0.22;
      ctx.lineWidth = 4.0;
      ctx.beginPath();
      ctx.ellipse(tb.x, tb.y - 5.5, 24 + pulse * 2.2, 14.5 + pulse * 1.4, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FACC15';
      ctx.globalAlpha = 0.58 + pulse * 0.34;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(tb.x, tb.y - 5.5, 21.2 + pulse * 1.2, 12.8 + pulse * 0.8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      drawPorcelainPlate(ctx, tb.x, tb.y - 6, 17, 10, { dirty: true });
    }
  }

  /**
   * Renders all tables for callers outside the Y-sorted GameRenderer loop.
   */
  public drawTables(
    ctx: CanvasRenderingContext2D,
    rest: RestaurantDef,
    deco: DecorationLoadout,
    dirtyTables: Set<string>
  ): void {
    for (const tb of rest.tables) {
      this.drawSingleTable(ctx, rest, deco, tb, dirtyTables.has(tb.id));
    }
  }

  private drawCozyCornerPot(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    profile: MapVisualProfile,
    variant: 'tall' | 'low'
  ): void {
    ctx.save();
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const isTall = variant === 'tall';
    const potTopW = isTall ? 22 : 17;
    const potBotW = isTall ? 15 : 12;
    const potH = isTall ? 16 : 11.5;
    const shadowRx = isTall ? 15 : 12;
    const theme = profile.foliageTheme;

    // Grounded contact shadow
    ctx.fillStyle = VISUAL_BIBLE.shadowWarm;
    ctx.beginPath();
    ctx.ellipse(x, y + potH + 1, shadowRx, isTall ? 5 : 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2.5D ceramic / terracotta pot body (harmonized with map theme)
    const isDarkTheme = theme === 'izakaya_bamboo' || theme === 'steak_rosemary';
    const isMichelin = theme === 'michelin_gold';
    const isBeach = theme === 'tropical_palm';
    const potLight = isMichelin
      ? '#FFFBEB'
      : isDarkTheme
        ? '#78716C'
        : isBeach
          ? '#FDBA74'
          : '#E88559';
    const potDark = isMichelin
      ? '#D4A548'
      : isDarkTheme
        ? '#44403C'
        : isBeach
          ? '#C26D3D'
          : '#B44E2B';
    const potGrad = ctx.createLinearGradient(x - potTopW * 0.5, y, x + potTopW * 0.5, y + potH);
    potGrad.addColorStop(0, potLight);
    potGrad.addColorStop(1, potDark);

    ctx.fillStyle = potGrad;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(x - potTopW * 0.5, y);
    ctx.lineTo(x + potTopW * 0.5, y);
    ctx.lineTo(x + potBotW * 0.5, y + potH);
    ctx.quadraticCurveTo(x, y + potH + 2.5, x - potBotW * 0.5, y + potH);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Specular highlight strip on pot left + subtle 2-tone belly band
    ctx.fillStyle = 'rgba(255, 253, 245, 0.30)';
    ctx.beginPath();
    ctx.roundRect(x - potTopW * 0.34, y + 3, 3.2, potH - 5, 1.5);
    ctx.fill();
    if (isMichelin || theme === 'izakaya_bamboo') {
      ctx.strokeStyle = isMichelin ? '#FDE047' : 'rgba(45, 212, 191, 0.55)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x - potTopW * 0.42, y + potH * 0.46);
      ctx.quadraticCurveTo(x, y + potH * 0.56, x + potTopW * 0.42, y + potH * 0.46);
      ctx.stroke();
      ctx.strokeStyle = VISUAL_BIBLE.outline;
    }

    // Beveled 2-tone pot rim collar + dark potting soil inside rim
    ctx.fillStyle = isMichelin ? '#FDE68A' : isDarkTheme ? '#A8A29E' : isBeach ? '#FED7AA' : '#F29A72';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.roundRect(x - potTopW * 0.58, y - 3.5, potTopW * 1.16, 5.2, 2.5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#3B2318';
    ctx.beginPath();
    ctx.ellipse(x, y - 2.2, potTopW * 0.46, 2.1, 0, 0, Math.PI * 2);
    ctx.fill();

    // Foliage variations per FoliageTheme (2-tone cel shading + #2B1B17 outline)
    const darkLeaf = theme === 'steak_rosemary' ? '#14532D' : theme === 'izakaya_bamboo' ? '#166534' : '#15803D';
    const brightLeaf = theme === 'steak_rosemary' ? '#4D7C0F' : theme === 'izakaya_bamboo' ? '#22C55E' : '#4ADE80';

    if (theme === 'tropical_palm') {
      ctx.fillStyle = darkLeaf;
      ctx.lineWidth = 1.8;
      const spread = isTall ? 12 : 9;
      for (const [ex, ey, rx, ry, rot] of [
        [x - spread * 0.72, y - (isTall ? 10 : 7), isTall ? 8.5 : 6.2, 3.2, -0.45],
        [x + spread * 0.72, y - (isTall ? 10 : 7), isTall ? 8.5 : 6.2, 3.2, 0.45],
        [x, y - (isTall ? 16 : 11), isTall ? 4.4 : 3.6, isTall ? 9.5 : 6.2, 0]
      ] as const) {
        ctx.beginPath();
        ctx.ellipse(ex, ey, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = brightLeaf;
      ctx.beginPath();
      ctx.ellipse(x - spread * 0.48, y - (isTall ? 12 : 8.5), isTall ? 5.8 : 4.2, 2.2, -0.32, 0, Math.PI * 2);
      ctx.ellipse(x + spread * 0.48, y - (isTall ? 12 : 8.5), isTall ? 5.8 : 4.2, 2.2, 0.32, 0, Math.PI * 2);
      ctx.ellipse(x, y - (isTall ? 17 : 12), 2.8, isTall ? 6.2 : 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = profile.foliageAccent;
      ctx.beginPath();
      ctx.arc(x - 3.5, y - (isTall ? 9 : 6), 2.3, 0, Math.PI * 2);
      ctx.arc(x + 4, y - (isTall ? 11 : 7.5), 2.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (theme === 'izakaya_bamboo') {
      const stalkH = isTall ? 23 : 15;
      for (const [sx, sh, tilt] of [
        [x - 4, stalkH * 0.85, -0.08],
        [x + 4, stalkH * 0.78, 0.08],
        [x, stalkH, 0]
      ]) {
        ctx.save();
        ctx.translate(sx, y - 2);
        ctx.rotate(tilt);
        ctx.fillStyle = darkLeaf;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-2, -sh, 4, sh, 1.5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = brightLeaf;
        ctx.fillRect(-1.2, -sh + 1.5, 1.6, sh - 3);
        ctx.fillStyle = '#DCFCE7';
        ctx.fillRect(-2, -sh * 0.55, 4, 1.3);
        ctx.restore();
      }
      // Slender bamboo leaves
      ctx.fillStyle = brightLeaf;
      ctx.lineWidth = 1.5;
      for (const [ex, ey, rot] of [
        [x - 6.5, y - stalkH * 0.68, -0.45],
        [x + 6.5, y - stalkH * 0.62, 0.45]
      ] as const) {
        ctx.beginPath();
        ctx.ellipse(ex, ey, 5, 2, rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = profile.foliageAccent;
      ctx.beginPath();
      ctx.arc(x + 2, y - stalkH * 0.82, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (theme === 'steak_rosemary') {
      // Upright aromatic rosemary tufts
      ctx.fillStyle = darkLeaf;
      ctx.lineWidth = 1.8;
      for (const [ox, h, rot] of [
        [-5, isTall ? 14 : 9.5, -0.25],
        [5, isTall ? 14 : 9.5, 0.25],
        [0, isTall ? 18 : 12, 0]
      ]) {
        ctx.beginPath();
        ctx.ellipse(x + ox, y - h * 0.65, isTall ? 4.2 : 3.2, h * 0.52, rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = brightLeaf;
      ctx.beginPath();
      ctx.ellipse(x - 3.5, y - (isTall ? 10 : 7), 2.5, isTall ? 5.5 : 3.6, -0.2, 0, Math.PI * 2);
      ctx.ellipse(x + 3.5, y - (isTall ? 10 : 7), 2.5, isTall ? 5.5 : 3.6, 0.2, 0, Math.PI * 2);
      ctx.ellipse(x, y - (isTall ? 13 : 9), 2.4, isTall ? 6.5 : 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = profile.foliageAccent;
      ctx.beginPath();
      ctx.arc(x - 2, y - (isTall ? 11 : 7.5), 1.8, 0, Math.PI * 2);
      ctx.arc(x + 3, y - (isTall ? 13 : 8.5), 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (theme === 'michelin_gold') {
      // Sculpted topiary + ivory-gold rosebuds
      ctx.fillStyle = darkLeaf;
      ctx.lineWidth = 1.9;
      for (const [ex, ey, rx, ry, rot] of [
        [x - 6, y - (isTall ? 9 : 6), isTall ? 6.5 : 5, isTall ? 4.8 : 3.6, -0.25],
        [x + 6, y - (isTall ? 9 : 6), isTall ? 6.5 : 5, isTall ? 4.8 : 3.6, 0.25],
        [x, y - (isTall ? 15 : 9.5), isTall ? 7.8 : 6, isTall ? 7.8 : 5, 0]
      ] as const) {
        ctx.beginPath();
        ctx.ellipse(ex, ey, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = brightLeaf;
      ctx.beginPath();
      ctx.ellipse(x - 3, y - (isTall ? 14 : 9), isTall ? 4.5 : 3.4, isTall ? 4 : 2.6, -0.2, 0, Math.PI * 2);
      ctx.ellipse(x + 3, y - (isTall ? 14 : 9), isTall ? 4.5 : 3.4, isTall ? 4 : 2.6, 0.2, 0, Math.PI * 2);
      ctx.fill();

      for (const [fx, fy] of [
        [x - 4.5, y - (isTall ? 11 : 7.5)],
        [x + 4.5, y - (isTall ? 11 : 7.5)],
        [x, y - (isTall ? 17 : 11)]
      ]) {
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(fx, fy, isTall ? 2.8 : 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFDF5';
        ctx.beginPath();
        ctx.arc(fx - 0.6, fy - 0.6, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (isTall) {
      // Back dark leaves
      ctx.fillStyle = darkLeaf;
      ctx.lineWidth = 1.9;
      for (const [ex, ey, rx, ry, rot] of [
        [x - 8, y - 9, 7.5, 5, -0.55],
        [x + 8, y - 9, 7.5, 5, 0.55],
        [x, y - 16, 7.5, 8.5, 0]
      ] as const) {
        ctx.beginPath();
        ctx.ellipse(ex, ey, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Front sunlit 2-tone foliage
      ctx.fillStyle = brightLeaf;
      ctx.beginPath();
      ctx.ellipse(x - 5.5, y - 12, 5.2, 3.4, -0.35, 0, Math.PI * 2);
      ctx.ellipse(x + 5.5, y - 12, 5.2, 3.4, 0.35, 0, Math.PI * 2);
      ctx.ellipse(x, y - 18, 5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Trailing ivy detail for cafe_ivy
      if (theme === 'cafe_ivy') {
        ctx.fillStyle = brightLeaf;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(x - 7, y + 2, 3.2, 2, -0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Accent blossoms
      for (const [fx, fy] of [
        [x - 6, y - 11],
        [x + 5, y - 13],
        [x, y - 20]
      ]) {
        ctx.fillStyle = profile.foliageAccent;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(fx, fy, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Low cozy herb / floral arrangement
      ctx.fillStyle = darkLeaf;
      ctx.lineWidth = 1.7;
      for (const [ex, ey, rx, ry, rot] of [
        [x - 5.5, y - 6.5, 6, 3.8, -0.35],
        [x + 5.5, y - 6.5, 6, 3.8, 0.35],
        [x, y - 9, 6.2, 4.8, 0]
      ] as const) {
        ctx.beginPath();
        ctx.ellipse(ex, ey, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = brightLeaf;
      ctx.beginPath();
      ctx.ellipse(x - 3.5, y - 8, 4, 2.4, -0.25, 0, Math.PI * 2);
      ctx.ellipse(x + 3.5, y - 8, 4, 2.4, 0.25, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = profile.foliageAccent;
      for (const [fx, fy] of [
        [x - 4, y - 8.5],
        [x + 4, y - 8.5],
        [x, y - 11]
      ]) {
        ctx.beginPath();
        ctx.arc(fx, fy, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private bakeStaticCornerDecorations(
    ctx: CanvasRenderingContext2D,
    rest: RestaurantDef,
    deco: DecorationLoadout,
    profile: MapVisualProfile
  ): void {
    // Always a cozy 2.5D vector planter box in top-left corner
    this.drawPlanterBoxVector(ctx, 58, 114, profile);

    const active = deco.cornerItems;
    const slots = rest.decoSlots;

    // Cozy potted plants filling empty lower dining corners (keep walkways & standX/Y clear!)
    if (!active.includes('corner_plant')) {
      this.drawCozyCornerPot(ctx, 52, 488, profile, 'tall');
    }
    this.drawCozyCornerPot(ctx, 92, 498, profile, 'low');

    if (!active.includes('corner_aquarium')) {
      this.drawCozyCornerPot(ctx, 402, 488, profile, 'tall');
    }
    const lowRightX = active.includes('corner_aquarium') ? 350 : 360;
    this.drawCozyCornerPot(ctx, lowRightX, 498, profile, 'low');

    if (active.includes('corner_plant') && slots[2]) {
      this.drawPlanterBoxVector(ctx, slots[2].x, slots[2].y, profile);
    }
    if (active.includes('corner_lamps')) {
      sprites.drawContain(ctx, 'decor/lamp_red', 145, 78, 36, 36);
      sprites.drawContain(ctx, 'decor/lamp_red', 315, 78, 36, 36);
    }
    if (active.includes('corner_jukebox') && slots[1]) {
      const s = slots[1];
      sprites.drawContain(ctx, 'decor/jukebox', s.x, s.y - 4, 52, 58);
    }
    if (active.includes('corner_aquarium') && slots[3]) {
      const s = slots[3];
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(s.x - 24, s.y - 18, 48, 32, 6);
      ctx.fill();
      ctx.stroke();
    }
    if (active.includes('corner_candy')) {
      const cx = 230;
      const cy = 114;
      ctx.fillStyle = '#EF4444';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(cx - 12, cy - 2, 24, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath();
      ctx.arc(cx, cy - 10, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < CANDY_BALLS.length; i++) {
        const [bx, by, col] = CANDY_BALLS[i];
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(cx + bx, cy + by, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (active.includes('corner_photo')) {
      const px = 290;
      const py = 58;
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2;
      ctx.fillRect(px - 18, py - 12, 36, 24);
      ctx.strokeRect(px - 18, py - 12, 36, 24);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(px - 13, py - 8, 11, 14);
      ctx.fillRect(px + 2, py - 8, 11, 14);
    }

    // 1. Cozy Brick Fireplace (bottom-left-center dining wall, x=158, y=490)
    if (active.includes('corner_fireplace')) {
      const fx = 158;
      const fy = 490;
      ctx.save();
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2.4;

      ctx.fillStyle = VISUAL_BIBLE.shadowWarm;
      ctx.beginPath();
      ctx.ellipse(fx, fy + 24, 34, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#B8563A';
      ctx.beginPath();
      ctx.roundRect(fx - 26, fy - 18, 52, 40, 5);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(43, 27, 23, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(fx - 25, fy - 8);
      ctx.lineTo(fx + 25, fy - 8);
      ctx.moveTo(fx - 25, fy + 4);
      ctx.lineTo(fx - 14, fy + 4);
      ctx.moveTo(fx + 14, fy + 4);
      ctx.lineTo(fx + 25, fy + 4);
      ctx.stroke();

      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2.4;
      ctx.fillStyle = '#8B4A24';
      ctx.beginPath();
      ctx.roundRect(fx - 30, fy - 24, 60, 9, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FACC15';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(fx, fy - 28, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF5';
      ctx.beginPath();
      ctx.arc(fx, fy - 28, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(fx - 17, fy - 28, 4, 0, Math.PI * 2);
      ctx.arc(fx + 17, fy - 28, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#241410';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(fx - 14, fy + 21);
      ctx.lineTo(fx - 14, fy + 2);
      ctx.arc(fx, fy + 2, 14, Math.PI, Math.PI * 2);
      ctx.lineTo(fx + 14, fy + 21);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#7C3A1D';
      ctx.beginPath();
      ctx.roundRect(fx - 10, fy + 13, 20, 5.5, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 2. Chocolate Fountain (bottom-right-center dining wall, x=298, y=490)
    if (active.includes('corner_choco_fountain')) {
      const cx = 298;
      const cy = 490;
      ctx.save();
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2.2;

      ctx.fillStyle = VISUAL_BIBLE.shadowWarm;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 24, 24, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.roundRect(cx - 14, cy + 8, 28, 15, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 8, 20, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#5C2410';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 6, 17, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      const tiers: readonly [number, number, number][] = [
        [cy - 3, 14, 5],
        [cy - 13, 10.5, 4.2],
        [cy - 22, 6.5, 3.2]
      ];
      for (const [ty, rx, ry] of tiers) {
        ctx.fillStyle = '#6B2B14';
        ctx.beginPath();
        ctx.ellipse(cx, ty, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(cx, cy - 26, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 3. Potted Sakura Blossom Tree (left dining wall above entrance, x=52, y=206)
    if (active.includes('corner_sakura')) {
      const sx = 52;
      const sy = 206;
      ctx.save();
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2.4;

      ctx.fillStyle = VISUAL_BIBLE.shadowWarm;
      ctx.beginPath();
      ctx.ellipse(sx, sy + 27, 22, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#C8643B';
      ctx.beginPath();
      ctx.moveTo(sx - 14, sy + 10);
      ctx.lineTo(sx + 14, sy + 10);
      ctx.lineTo(sx + 10, sy + 26);
      ctx.lineTo(sx - 10, sy + 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#DC794F';
      ctx.beginPath();
      ctx.roundRect(sx - 16, sy + 6, 32, 6.5, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#6B3A22';
      ctx.beginPath();
      ctx.moveTo(sx - 4, sy + 8);
      ctx.quadraticCurveTo(sx - 6, sy - 6, sx - 2, sy - 14);
      ctx.lineTo(sx + 4, sy - 14);
      ctx.quadraticCurveTo(sx + 2, sy - 4, sx + 5, sy + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F472B6';
      ctx.beginPath();
      ctx.arc(sx - 13, sy - 16, 12, 0, Math.PI * 2);
      ctx.arc(sx + 13, sy - 15, 11.5, 0, Math.PI * 2);
      ctx.arc(sx, sy - 25, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FBCFE8';
      ctx.beginPath();
      ctx.arc(sx - 10, sy - 19, 7, 0, Math.PI * 2);
      ctx.arc(sx + 9, sy - 18, 6.5, 0, Math.PI * 2);
      ctx.arc(sx, sy - 27, 9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFDF9';
      ctx.beginPath();
      ctx.arc(sx - 5, sy - 29, 2.5, 0, Math.PI * 2);
      ctx.arc(sx + 8, sy - 22, 2.2, 0, Math.PI * 2);
      ctx.arc(sx - 13, sy - 16, 2.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Golden Maneki-Neko Lucky Cat (left dining wall below entrance, x=52, y=396)
    if (active.includes('corner_maneki')) {
      const mx = 52;
      const my = 396;
      ctx.save();
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2.4;

      ctx.fillStyle = VISUAL_BIBLE.shadowWarm;
      ctx.beginPath();
      ctx.ellipse(mx, my + 24, 21, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.roundRect(mx - 19, my + 12, 38, 12, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(mx - 17, my + 20, 3, 0, Math.PI * 2);
      ctx.arc(mx + 17, my + 20, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(mx, my + 5, 13.5, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      for (const dir of [-1, 1]) {
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.moveTo(mx + dir * 4, my - 16);
        ctx.lineTo(mx + dir * 12, my - 25);
        ctx.lineTo(mx + dir * 13, my - 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.moveTo(mx + dir * 6, my - 15);
        ctx.lineTo(mx + dir * 10.5, my - 21);
        ctx.lineTo(mx + dir * 11, my - 12);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.ellipse(mx, my - 9, 13, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx - 4.5, my - 10, 2.6, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mx + 4.5, my - 10, 2.6, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.arc(mx - 7.5, my - 7.5, 2.1, 0, Math.PI * 2);
      ctx.arc(mx + 7.5, my - 7.5, 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = VISUAL_BIBLE.outline;
      ctx.beginPath();
      ctx.arc(mx, my - 7, 1.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#EF4444';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(mx - 10, my - 1, 20, 4.5, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(mx, my + 3, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.ellipse(mx + 5.5, my + 10, 4.5, 6.2, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 5. Neon Sign Totem (free divider wall segment x=414, y=204)
    if (active.includes('corner_neon_sign')) {
      const nx = 414;
      const ny = 204;
      ctx.save();
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2.2;
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(nx - 18, ny - 22, 36, 40, 7);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#00F5D4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(nx - 14, ny - 18, 28, 32, 5);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Golden Crystal Chandelier (suspended from top ceiling beam x=222, y=62)
    if (active.includes('corner_chandelier')) {
      const cx = 222;
      const cy = 62;
      ctx.save();
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, 48);
      ctx.lineTo(cx, cy - 4);
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.roundRect(cx - 22, cy - 4, 44, 8, 4);
      ctx.fill();
      ctx.stroke();
      for (const dx of [-16, 0, 16]) {
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(cx + dx, cy - 8, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawAnimatedCornerAccents(
    ctx: CanvasRenderingContext2D,
    rest: RestaurantDef,
    deco: DecorationLoadout,
    time: number
  ): void {
    const active = deco.cornerItems;
    const slots = rest.decoSlots;

    if (active.includes('corner_jukebox') && slots[1]) {
      const s = slots[1];
      const ny = s.y - 34 + Math.sin(time * 4) * 5;
      ctx.save();
      ctx.fillStyle = '#EC4899';
      ctx.font = '700 16px Fredoka, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('♪', s.x + 14, ny);
      ctx.restore();
    }

    if (active.includes('corner_aquarium') && slots[3]) {
      const s = slots[3];
      const fx = s.x + Math.sin(time * 2.1) * 11;
      ctx.save();
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.ellipse(fx, s.y - 2, 6, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (active.includes('corner_fireplace')) {
      const fx = 158;
      const fy = 490;
      const flicker = Math.sin(time * 9.5) * 0.14 + Math.cos(time * 14.2) * 0.08;
      ctx.save();

      ctx.fillStyle = `rgba(251, 146, 60, ${0.18 + flicker * 0.35})`;
      ctx.beginPath();
      ctx.ellipse(fx, fy + 16, 36 + flicker * 8, 16 + flicker * 4, 0, 0, Math.PI * 2);
      ctx.fill();

      const sway = Math.sin(time * 8.4) * 2.4;
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(fx - 9, fy + 15);
      ctx.quadraticCurveTo(fx - 10, fy + 2, fx + sway, fy - 4 - flicker * 14);
      ctx.quadraticCurveTo(fx + 10, fy + 2, fx + 9, fy + 15);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(fx - 6, fy + 15);
      ctx.quadraticCurveTo(fx - 6, fy + 5, fx - sway * 0.6, fy + 1 - flicker * 10);
      ctx.quadraticCurveTo(fx + 6, fy + 5, fx + 6, fy + 15);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.ellipse(fx, fy + 11, 3.5, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 2; i++) {
        const p = (time * 1.1 + i * 0.52) % 1;
        ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9;
        ctx.fillStyle = i === 0 ? '#FDE047' : '#FB923C';
        ctx.beginPath();
        ctx.arc(fx + Math.sin(time * 6 + i * 3) * 5, fy + 6 - p * 16, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (active.includes('corner_choco_fountain')) {
      const cx = 298;
      const cy = 490;
      const flow = (time * 18) % 8;
      ctx.save();

      ctx.strokeStyle = '#9A4420';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      for (const [dx, topY, botY] of [
        [-7, cy - 11, cy + 4],
        [7, cy - 11, cy + 4],
        [-4, cy - 20, cy - 4],
        [4, cy - 20, cy - 4]
      ]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx, topY + (flow % 4) * 0.6);
        ctx.lineTo(cx + dx * 1.18, botY);
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(255, 228, 196, 0.72)';
      for (let i = 0; i < 3; i++) {
        const p = (time * 1.45 + i * 0.33) % 1;
        const dy = cy - 21 + p * 26;
        const spread = 3.5 + p * 8.5;
        ctx.beginPath();
        ctx.ellipse(cx - spread * (i % 2 === 0 ? 1 : -1), dy, 1.5, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 3.8));
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(cx + 12, cy - 24 + Math.sin(time * 3) * 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (active.includes('corner_sakura')) {
      const sx = 52;
      const sy = 206;
      ctx.save();
      for (let i = 0; i < SAKURA_PETALS.length; i++) {
        const [ox, oy, offset, speed] = SAKURA_PETALS[i];
        const phase = (time * 0.42 * speed + offset) % 1;
        const px = sx + ox + Math.sin(time * 2.4 + i * 2.1) * 9;
        const py = sy + oy + phase * 48;
        const rot = time * 2.6 + i * 1.7;
        ctx.save();
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.92;
        ctx.translate(px, py);
        ctx.rotate(rot);
        ctx.fillStyle = i % 2 === 0 ? '#F9A8D4' : '#FCE7F3';
        ctx.beginPath();
        ctx.ellipse(0, 0, 3.2, 1.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    if (active.includes('corner_maneki')) {
      const mx = 52;
      const my = 396;
      const wave = Math.sin(time * 4.8) * 0.42;
      ctx.save();

      ctx.save();
      ctx.translate(mx - 10, my + 2);
      ctx.rotate(-0.45 + wave);
      ctx.fillStyle = '#FDE047';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-4.5, -14, 9, 15, 4.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.arc(0, -10, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const glint = Math.max(0, Math.sin(time * 3.2));
      if (glint > 0.2) {
        const gx = mx + 15;
        const gy = my - 21;
        const r = 3.6 * glint;
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(gx, gy - r);
        ctx.lineTo(gx + r * 0.35, gy - r * 0.35);
        ctx.lineTo(gx + r, gy);
        ctx.lineTo(gx + r * 0.35, gy + r * 0.35);
        ctx.lineTo(gx, gy + r);
        ctx.lineTo(gx - r * 0.35, gy + r * 0.35);
        ctx.lineTo(gx - r, gy);
        ctx.lineTo(gx - r * 0.35, gy - r * 0.35);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    if (active.includes('corner_neon_sign')) {
      const nx = 414;
      const ny = 204;
      const pulse = 0.65 + 0.35 * Math.sin(time * 5.2);
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#FF2E93';
      ctx.font = '800 10px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('OPEN', nx, ny - 2);
      ctx.restore();
    }

    if (active.includes('corner_chandelier')) {
      const cx = 222;
      const cy = 62;
      const pulse = 0.2 + 0.14 * Math.sin(time * 4.5);
      ctx.save();
      ctx.fillStyle = `rgba(254, 240, 138, ${pulse.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx, cy - 2, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

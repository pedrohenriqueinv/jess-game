import { drawChef, isEmissiveChefAppearance } from '../art/chefRenderer';
import { drawPet, drawPetReadyIndicator } from '../art/petRenderer';
import { RoomRenderer } from '../art/roomRenderer';
import { sprites } from '../art/spriteLoader';
import { drawStation } from '../art/stationRenderer';
import { drawItemIcon, drawPorcelainPlate } from '../art/vectorSprites';
import {
  CustomerEntity,
  GraphicsQuality,
  Particle,
  StaffEntity,
  StaffRole,
  TableBlueprint
} from '../core/types';
import { INGREDIENTS } from '../data/ingredients';
import { VISUAL_BIBLE } from '../data/palette';
import { GameEngine } from './gameEngine';
import { LightingSystem } from './lightingSystem';

const CHEF_WORLD_SCALE = 1.14;

const STAFF_SPRITE_MAP: Record<StaffRole, string> = {
  waiter: 'staff/staff_waiter',
  helper: 'staff/staff_helper',
  dishwasher: 'staff/staff_dishwasher',
  host: 'staff/staff_host',
  subchef: 'staff/staff_subchef',
  manager: 'staff/mascot_mouse_chef'
};

interface DrawableItem {
  y: number;
  kind: 'table' | 'customer' | 'eating_plate' | 'staff' | 'pet' | 'chef';
  table?: TableBlueprint;
  customer?: CustomerEntity;
  staff?: StaffEntity;
  x?: number;
  plateY?: number;
}

interface QueuedActionVisual {
  kind: 'station' | 'table';
  id: string;
  x: number;
  y: number;
  burnerIdx?: number;
}

interface GameplayFeedbackState {
  actionQueue?: readonly QueuedActionVisual[];
  feverTimer?: number;
  claraAbilityReady?: boolean;
}

export class GameRenderer {
  private roomRenderer = new RoomRenderer();
  private lighting = new LightingSystem();
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private scale = 1;
  private offsetX = 0;
  private offsetY = 0;
  private drawQueue: DrawableItem[] = [];
  private speechWidthCache = new Map<string, number>();
  private softShadowStamp: HTMLCanvasElement | null = null;
  private warmGlowStamp: HTMLCanvasElement | null = null;
  private whiteGlowStamp: HTMLCanvasElement | null = null;
  private emberGlowStamp: HTMLCanvasElement | null = null;
  private orderBubbleCache = new Map<string, HTMLCanvasElement>();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    // Opaque canvas saves compositor alpha-blending work on iOS Safari
    this.ctx = (canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d'))!;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        this.speechWidthCache.clear();
      });
    }
  }

  public setQuality(quality: GraphicsQuality): void {
    this.lighting.setQuality(quality);
  }

  public getQuality(): GraphicsQuality {
    return this.lighting.getQuality();
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const nextW = Math.max(1, Math.floor(rect.width * dpr));
    const nextH = Math.max(1, Math.floor(rect.height * dpr));

    // Avoid reallocating the GPU backing store on Safari when dimensions are unchanged
    if (this.canvas.width !== nextW || this.canvas.height !== nextH) {
      this.canvas.width = nextW;
      this.canvas.height = nextH;
    }

    const sx = this.canvas.width / VISUAL_BIBLE.worldWidth;
    const sy = this.canvas.height / VISUAL_BIBLE.worldHeight;
    this.scale = Math.min(sx, sy);
    this.offsetX = (this.canvas.width - VISUAL_BIBLE.worldWidth * this.scale) / 2;
    this.offsetY = (this.canvas.height - VISUAL_BIBLE.worldHeight * this.scale) / 2;
  }

  public clientToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = this.canvas.width / Math.max(1, rect.width);
    const px = (clientX - rect.left) * dpr;
    const py = (clientY - rect.top) * dpr;
    return {
      x: (px - this.offsetX) / this.scale,
      y: (py - this.offsetY) / this.scale
    };
  }

  public render(engine: GameEngine): void {
    if (typeof document !== 'undefined') {
      this.ensureCachedStamps();
    }
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = '#2A1810';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    const reducedMotion = Boolean(engine.save.reducedMotion);

    // Subtle camera screen shake on impact / burn events
    if (!reducedMotion && engine.screenShakeTimer > 0 && engine.screenShakeIntensity > 0) {
      const shakeX = Math.sin(engine.simTime * 79) * engine.screenShakeIntensity;
      const shakeY = Math.cos(engine.simTime * 67) * engine.screenShakeIntensity * 0.75;
      ctx.translate(shakeX, shakeY);
    }

    const eq = engine.save.equipment[engine.rest.id];
    const warmingCap = engine.getWarmingCapacity();
    const hasSmartBell = engine.hasSmartBell();
    const fb = engine as GameEngine & GameplayFeedbackState;
    const actionQueue = fb.actionQueue;
    const hasQueue = (actionQueue?.length || 0) > 0;

    // 1. Cached room floor/walls/awning + animated corner & restaurant accents
    this.roomRenderer.drawRoomBackground(
      ctx,
      engine.rest,
      engine.save.decorations,
      engine.forecast.isFestival,
      engine.simTime
    );

    // 2. Ray Tracing 2D Floor Reflections & Specular Light Puddles
    this.lighting.renderFloorReflections(ctx, engine);

    // 3. Ray Tracing 2D Directional Soft Shadows & Ambient Occlusion
    this.lighting.renderDynamicShadows(ctx, engine);

    // Table target / queued highlight rings underneath furniture
    for (const tb of engine.rest.tables) {
      const isTableTarget =
        engine.pendingTarget?.kind === 'table' && engine.pendingTarget.id === tb.id;
      const isTableQueued =
        (engine.queuedTarget?.kind === 'table' && engine.queuedTarget.id === tb.id) ||
        (hasQueue && actionQueue!.some((q) => q.kind === 'table' && q.id === tb.id));
      if (isTableTarget || isTableQueued) {
        this.drawTableHighlight(ctx, tb, isTableTarget, engine.simTime);
      }
    }

    // 4. Stations
    for (const st of engine.stations) {
      const queuedMatch = hasQueue
        ? actionQueue!.find((q) => q.kind === 'station' && q.id === st.bp.id)
        : undefined;
      const isTarget =
        engine.pendingTarget?.kind === 'station' && engine.pendingTarget.id === st.bp.id;
      const isQueued =
        (engine.queuedTarget?.kind === 'station' && engine.queuedTarget.id === st.bp.id) ||
        Boolean(queuedMatch);
      const targetBurnerIdx = isTarget
        ? (engine.pendingTarget?.burnerIndex ?? null)
        : engine.queuedTarget?.kind === 'station' && engine.queuedTarget.id === st.bp.id
          ? (engine.queuedTarget?.burnerIndex ?? null)
          : (queuedMatch?.burnerIdx ?? null);

      drawStation(ctx, st, engine.rest.id, eq, engine.simTime, isTarget, {
        isQueued,
        targetBurnerIdx,
        warmingCap
      });

      // Smart Bell accessory: extra bright pulsing glow on ready / burning cooking stations
      if (hasSmartBell && st.bp.type === 'cooking' && st.burners) {
        const hasBurning = st.burners.some((b) => b.state === 'burning');
        const hasReady = !hasBurning && st.burners.some((b) => b.state === 'ready');
        if (hasBurning || hasReady) {
          this.drawSmartBellPulse(
            ctx,
            st.bp.x,
            st.bp.y,
            st.bp.w,
            st.bp.h,
            hasBurning,
            engine.simTime,
            reducedMotion
          );
        }
      }
    }

    // Subtle dotted path line connecting queued walk waypoints (underneath characters)
    if (hasQueue) {
      this.drawActionQueuePath(ctx, engine, actionQueue!);
    }

    // Turbo Skates luminous motion trail beneath Chef
    if (engine.chefTrail.length > 0) {
      this.drawChefTrail(ctx, engine);
    }

    // 5. Depth-sorted tables, customers, served dishes, staff & chef (zero per-frame closures!)
    const queue = this.drawQueue;
    queue.length = 0;

    for (const tb of engine.rest.tables) {
      queue.push({ y: tb.y, kind: 'table', table: tb });
    }

    for (const c of engine.customers) {
      queue.push({ y: c.y, kind: 'customer', customer: c });

      if (c.state === 'eating') {
        const tb = engine.rest.tables.find((t) => t.id === c.tableId);
        if (tb) {
          queue.push({
            y: tb.y + 8,
            kind: 'eating_plate',
            customer: c,
            x: tb.x,
            plateY: tb.y - 7
          });
        }
      }
    }
    for (const s of engine.staffEntities) {
      queue.push({ y: s.y, kind: 'staff', staff: s });
    }
    if (engine.pet) {
      queue.push({ y: engine.pet.y, kind: 'pet' });
    }
    queue.push({ y: engine.chefY, kind: 'chef' });

    const chefAp = engine.save.chef;
    const hasEmissiveGlow = isEmissiveChefAppearance(chefAp);

    queue.sort((a, b) => a.y - b.y);
    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      if (item.kind === 'table' && item.table) {
        this.roomRenderer.drawSingleTable(
          ctx,
          engine.rest,
          engine.save.decorations,
          item.table,
          engine.dirtyTables.has(item.table.id),
          engine.simTime,
          reducedMotion
        );
      } else if (item.kind === 'customer' && item.customer) {
        this.drawCustomer(ctx, item.customer, engine.simTime, reducedMotion);
      } else if (item.kind === 'eating_plate' && item.customer) {
        this.drawEatingPlate(ctx, item.x!, item.plateY!, item.customer.order, engine.simTime);
      } else if (item.kind === 'staff' && item.staff) {
        this.drawStaff(ctx, item.staff, engine.save.staff[item.staff.role].uniformColor);
      } else if (item.kind === 'pet' && engine.pet) {
        drawPet(ctx, engine.pet.x, engine.pet.y, {
          petId: engine.pet.id,
          time: engine.simTime,
          facing: engine.pet.facing,
          moving: engine.pet.state === 'following',
          happy: engine.pet.state === 'happy' || engine.pet.hopTimer > 0,
          scale: 1.0
        });
      } else if (item.kind === 'chef') {
        drawChef(ctx, engine.chefX, engine.chefY, {
          appearance: chefAp,
          pose: engine.chefPose,
          time: engine.simTime,
          facing: engine.chefFacing,
          holding: engine.holding,
          scale: CHEF_WORLD_SCALE,
          expression: engine.chefExpression,
          hasEmissiveGlow
        });
      }
    }

    // Anti-occlusion floating station nameplate when Chef overlaps prep/assembly/warming/sink
    this.drawChefOverlapStationLabel(ctx, engine);
    const guide = engine.lessonTarget;
    if (guide) {
      ctx.save();
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#443020';
      ctx.beginPath();
      ctx.roundRect(guide.x - guide.width / 2 - 3, guide.y - guide.height / 2 - 3, guide.width + 6, guide.height + 6, 12);
      ctx.stroke();
      ctx.strokeStyle = guide.waiting ? '#fff3d2' : '#ffe573';
      ctx.lineWidth = 4;
      ctx.stroke();
      const textY = guide.y - guide.height / 2 - 15;
      ctx.font = 'bold 16px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#382318';
      ctx.strokeText(guide.label, guide.x, textY);
      ctx.fillStyle = '#fff9e5';
      ctx.fillText(guide.label, guide.x, textY);
      ctx.restore();
    }

    // 6. Reactive VFX: Aroma waves, tap ripples, particles & flying coins
    if (engine.aromaWaves.length > 0) {
      this.drawAromaWaves(ctx, engine);
    }
    this.drawTapRipples(ctx, engine);

    ctx.save();
    for (const p of engine.particles) {
      if (!p.active) continue;
      this.drawParticle(ctx, p);
    }
    ctx.restore();

    if (engine.flyingCoins.length > 0) {
      this.drawFlyingCoins(ctx, engine);
    }

    // 7. Ray Tracing 2D Offscreen Lightmap + 2D Raycast + God Rays + Bloom + Vignette
    this.lighting.renderLightingAndAtmosphere(ctx, engine);

    // 7b. Subtle Modo Febre ("Ritmo Quente") warm-gold perimeter breathing frame (0 gradients!)
    const feverTimer = fb.feverTimer || 0;
    if (feverTimer > 0) {
      this.drawFeverAmbience(ctx, feverTimer, engine.simTime, reducedMotion);
    }

    // 8. World-space UI ALWAYS crisp above lighting: Action queue badges, order bubbles, Clara indicator, speech, floating texts & guide arrow
    if (hasQueue) {
      this.drawActionQueueBadges(ctx, engine, actionQueue!);
    }

    const bubblePositions = engine.getResolvedOrderBubblePositions();
    const featuredActive = Boolean(engine.forecast.featuredBonusActive);
    const featuredDish = engine.forecast.featuredDish;
    for (const c of engine.customers) {
      if (c.state === 'waiting') {
        const bPos = bubblePositions.get(c.id);
        this.drawOrderBubble(
          ctx,
          c,
          c.id === engine.selectedGuideCustomerId,
          engine.simTime,
          bPos,
          featuredActive && c.order === featuredDish,
          reducedMotion
        );
        if (c.speechTimer > 0 && c.speechText) {
          const sx = bPos ? bPos.x : c.x + 18;
          const sy =
            bPos && bPos.y > 96
              ? bPos.y - 34
              : Math.min(502, (bPos ? bPos.y : c.y - 62) + 39);
          this.drawSpeechPill(ctx, sx, sy, c.speechText);
        }
      } else if (c.speechTimer > 0 && c.speechText) {
        const seatDx = c.state === 'eating' ? -7 : 0;
        this.drawSpeechPill(ctx, c.x + seatDx, c.y - 54, c.speechText);
      }
    }

    if (engine.pet) {
      const claraReady = Boolean(fb.claraAbilityReady);
      if (claraReady) {
        drawPetReadyIndicator(ctx, engine.pet.x, engine.pet.y, engine.simTime, 1.0);
      }
      if (engine.pet.speechTimer > 0 && engine.pet.speechText) {
        const speechY = claraReady ? engine.pet.y - 72 : engine.pet.y - 56;
        this.drawSpeechPill(ctx, engine.pet.x, speechY, engine.pet.speechText);
      }
    }

    if (engine.floatingTexts.length > 0) {
      ctx.save();
      ctx.font = '700 16px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      for (const f of engine.floatingTexts) {
        const life = Math.max(0, f.life);
        const alpha = Math.max(0, 1 - life / Math.max(0.01, f.maxLife));
        // Subtle entrance pop (0.85 -> 1.06 -> 1.0 over first 0.15s, 0 extra draw calls)
        let popScale = 1;
        if (life < 0.085) {
          const u = life / 0.085;
          const easeOut = 1 - (1 - u) * (1 - u);
          popScale = 0.85 + 0.21 * easeOut;
        } else if (life < 0.15) {
          const u = (life - 0.085) / 0.065;
          const settle = u * u * (3 - 2 * u);
          popScale = 1.06 - 0.06 * settle;
        }
        const needsPop = popScale !== 1;
        if (needsPop) {
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.scale(popScale, popScale);
        }
        const tx = needsPop ? 0 : f.x;
        const ty = needsPop ? 0 : f.y;
        // Soft warm drop shadow
        ctx.globalAlpha = alpha * 0.36;
        ctx.lineWidth = 4.6;
        ctx.strokeStyle = '#2B1B17';
        ctx.strokeText(f.text, tx + 0.5, ty + 2.2);
        // Crisp dark outline
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 3.8;
        ctx.strokeStyle = VISUAL_BIBLE.outline;
        ctx.strokeText(f.text, tx, ty);
        // Rich fill + subtle glossy top highlight
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, tx, ty);
        ctx.globalAlpha = alpha * 0.28;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(f.text, tx, ty - 0.8);
        if (needsPop) {
          ctx.restore();
        }
      }
      ctx.restore();
    }

    if (
      engine.rest.id === 'diner' &&
      engine.forecast.dayNumber === 1 &&
      engine.forecast.shiftMode === 'normal' &&
      engine.dishesServed < 2
    ) {
      this.drawDay1GuideArrow(ctx, engine, reducedMotion);
      const guideText = engine.getDay1MicroGuide();
      if (guideText) {
        this.drawDay1MicroGuidePill(ctx, guideText);
      }
    }

    ctx.restore();
  }

  private drawFeverAmbience(
    ctx: CanvasRenderingContext2D,
    feverTimer: number,
    time: number,
    reducedMotion = false
  ): void {
    const breath = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(time * 4.5);
    const fade = Math.min(1, feverTimer / 0.45);
    const alpha = (0.18 + breath * 0.16) * fade;
    if (alpha <= 0.005) return;

    ctx.save();
    // Soft diffused outer warm-gold perimeter halo (NO full-screen flash, ZERO gradients!)
    ctx.strokeStyle = 'rgba(250, 204, 21, 1)';
    ctx.globalAlpha = alpha * 0.38;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.roundRect(21, 21, 918, 496, 10);
    ctx.stroke();

    // Crisp warm-gold inner frame glow along the room perimeter
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(20, 20, 920, 498, 10);
    ctx.stroke();
    ctx.restore();
  }

  private drawActionQueuePath(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    queue: readonly QueuedActionVisual[]
  ): void {
    if (queue.length === 0) return;

    const startX =
      engine.pendingTarget && Number.isFinite(engine.pendingTarget.targetX)
        ? engine.pendingTarget.targetX
        : engine.chefX;
    const startY =
      engine.pendingTarget && Number.isFinite(engine.pendingTarget.targetY)
        ? engine.pendingTarget.targetY
        : engine.chefY;
    if (!Number.isFinite(startX) || !Number.isFinite(startY)) return;

    ctx.save();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.38)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([4, 5]);
    ctx.lineDashOffset = -(engine.simTime * 10);

    ctx.beginPath();
    ctx.moveTo(startX, startY);
    let drewPoint = false;
    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      let wx = item.x;
      let wy = item.y;
      if (item.kind === 'station') {
        const st = engine.stations.find((s) => s.bp.id === item.id);
        if (st) {
          wx = st.bp.standX;
          wy = st.bp.standY;
        }
      } else {
        const tb = engine.rest.tables.find((t) => t.id === item.id);
        if (tb) {
          wx = tb.standX;
          wy = tb.standY;
        }
      }
      if (!Number.isFinite(wx) || !Number.isFinite(wy)) continue;
      ctx.lineTo(wx, wy);
      drewPoint = true;
    }
    if (drewPoint) {
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawActionQueueBadges(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    queue: readonly QueuedActionVisual[]
  ): void {
    if (queue.length === 0) return;

    ctx.save();
    ctx.font = '800 11px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      let bx = item.x;
      let by = item.y;

      if (!Number.isFinite(bx) || !Number.isFinite(by)) {
        if (item.kind === 'station') {
          const st = engine.stations.find((s) => s.bp.id === item.id);
          if (!st) continue;
          bx = st.bp.x + st.bp.w - 8;
          by = Math.max(58, st.bp.y + 8);
        } else {
          const tb = engine.rest.tables.find((t) => t.id === item.id);
          if (!tb) continue;
          bx = tb.x + 26;
          by = Math.max(58, tb.y - 20);
        }
      }

      // Offset side-by-side if the same station/table appears multiple times in the queue
      let dupCount = 0;
      for (let j = 0; j < i; j++) {
        if (queue[j].kind === item.kind && queue[j].id === item.id) {
          dupCount++;
        }
      }
      bx = Math.max(16, Math.min(VISUAL_BIBLE.worldWidth - 16, bx - dupCount * 20));
      by = Math.max(16, Math.min(VISUAL_BIBLE.worldHeight - 16, by));

      ctx.fillStyle = '#FEF3C7';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = VISUAL_BIBLE.outline;
      ctx.fillText(String(i + 1), bx, by + 0.5);
    }
    ctx.restore();
  }

  private drawChefTrail(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const dot of engine.chefTrail) {
      const ratio = Math.max(0, 1 - dot.life / Math.max(0.01, dot.maxLife));
      ctx.globalAlpha = ratio * 0.55;
      ctx.fillStyle = dot.color;
      ctx.beginPath();
      ctx.ellipse(dot.x, dot.y, 11 * ratio + 3, 4.5 * ratio + 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawAromaWaves(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    ctx.save();
    for (const w of engine.aromaWaves) {
      const t = Math.min(1, w.life / Math.max(0.01, w.maxLife));
      const alpha = (1 - t) * 0.65;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#F472B6';
      ctx.lineWidth = 3.2 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.ellipse(w.x, w.y, w.radius, w.radius * 0.58, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(w.x, w.y, w.radius * 0.85, w.radius * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawFlyingCoins(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    ctx.save();
    for (const fc of engine.flyingCoins) {
      const t = Math.max(0, Math.min(1, fc.progress));
      const cx = fc.x;
      const cy = fc.y;
      const spinScale = 0.45 + 0.55 * Math.abs(Math.cos(t * Math.PI * 4));

      // Sparkle tail along reverse flight vector
      const dx = fc.targetX - fc.startX;
      const dy = fc.targetY - fc.startY;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const ux = -dx / dist;
      const uy = -dy / dist;

      if (this.warmGlowStamp) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let k = 2; k >= 1; k--) {
          const tx = cx + ux * k * 8.5;
          const ty = cy + uy * k * 8.5 + k * 1.4;
          const r = 11 - k * 3;
          ctx.globalAlpha = 0.42 - k * 0.12;
          ctx.drawImage(this.warmGlowStamp, tx - r, ty - r, r * 2, r * 2);
        }
        ctx.globalAlpha = 0.62;
        ctx.drawImage(this.warmGlowStamp, cx - 17, cy - 17, 34, 34);
        ctx.restore();
      }

      // Tiny trailing diamond sparkle glint
      if (t > 0.05 && t < 0.96) {
        const sx = cx + ux * 11;
        const sy = cy + uy * 11 + 1.5;
        ctx.fillStyle = '#FEF9C3';
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 3.2);
        ctx.lineTo(sx + 1.1, sy - 1.1);
        ctx.lineTo(sx + 3.2, sy);
        ctx.lineTo(sx + 1.1, sy + 1.1);
        ctx.lineTo(sx, sy + 3.2);
        ctx.lineTo(sx - 1.1, sy + 1.1);
        ctx.lineTo(sx - 3.2, sy);
        ctx.lineTo(sx - 1.1, sy - 1.1);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(spinScale, 1);
      // Warm rim bevel + glossy gold coin face
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(-0.4, -0.6, 6.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.arc(-2.1, -2.3, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawSmartBellPulse(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    urgent: boolean,
    time: number,
    reducedMotion = false
  ): void {
    const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(time * (urgent ? 12 : 6.5));
    const expand = 5 + pulse * 4;
    ctx.save();
    // Soft outer ambient halo stroke
    ctx.globalAlpha = (0.2 + pulse * 0.25) * 0.75;
    ctx.strokeStyle = urgent ? '#FB923C' : '#FDE047';
    ctx.lineWidth = urgent ? 9.5 : 8.0;
    ctx.beginPath();
    ctx.roundRect(x - expand - 1, y - expand - 1, w + (expand + 1) * 2, h + (expand + 1) * 2, 17);
    ctx.stroke();

    // Crisp inner pulsing outline
    ctx.globalAlpha = 0.52 + pulse * 0.42;
    ctx.strokeStyle = urgent ? '#EF4444' : '#FACC15';
    ctx.lineWidth = urgent ? 3.8 : 3.0;
    ctx.beginPath();
    ctx.roundRect(x - expand, y - expand, w + expand * 2, h + expand * 2, 16);
    ctx.stroke();

    // Subtle corner glint on top-right
    const glintStamp = urgent ? this.emberGlowStamp : this.warmGlowStamp;
    if (glintStamp) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.35 + pulse * 0.35;
      ctx.drawImage(glintStamp, x + w - 12, y - 14, 24, 24);
    }
    ctx.restore();
  }

  private drawTapRipples(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    let anyActive = false;
    for (const r of engine.tapRipples) {
      if (r.active) {
        anyActive = true;
        break;
      }
    }
    if (!anyActive) return;

    ctx.save();
    for (const r of engine.tapRipples) {
      if (!r.active) continue;
      const t = Math.min(1, r.life / Math.max(0.01, r.maxLife));
      const radius = (r.hit ? 10 : 6) + t * (r.hit ? 24 : 16);
      const fade = 1 - t;

      if (t < 0.38) {
        const stamp = r.hit ? this.warmGlowStamp : this.whiteGlowStamp;
        if (stamp) {
          const gr = radius * 0.9;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = (1 - t / 0.38) * (r.hit ? 0.55 : 0.35);
          ctx.drawImage(stamp, r.x - gr, r.y - gr, gr * 2, gr * 2);
          ctx.restore();
        }
      }

      // Primary crisp ring
      ctx.globalAlpha = fade * (r.hit ? 0.88 : 0.5);
      ctx.strokeStyle = r.hit ? '#FACC15' : '#FFFDF5';
      ctx.lineWidth = (r.hit ? 3.2 : 2.0) * (1 - t * 0.35);
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Secondary inner echo ring
      if (t > 0.14) {
        const innerR = Math.max(2, radius * 0.62);
        ctx.globalAlpha = fade * (r.hit ? 0.45 : 0.25);
        ctx.strokeStyle = r.hit ? '#FEF9C3' : '#FFFFFF';
        ctx.lineWidth = r.hit ? 1.6 : 1.1;
        ctx.beginPath();
        ctx.arc(r.x, r.y, innerR, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawParticle(ctx: CanvasRenderingContext2D, p: Particle): void {
    const alpha = Math.max(0, 1 - p.life / Math.max(0.01, p.maxLife));
    const sz = p.size * (0.6 + alpha * 0.4);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;

    if (p.kind === 'heart') {
      const s = sz * 0.95;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + s * 0.65);
      ctx.bezierCurveTo(p.x - s * 1.15, p.y - s * 0.1, p.x - s * 0.65, p.y - s * 1.0, p.x, p.y - s * 0.35);
      ctx.bezierCurveTo(p.x + s * 0.65, p.y - s * 1.0, p.x + s * 1.15, p.y - s * 0.1, p.x, p.y + s * 0.65);
      ctx.fill();
      return;
    }

    if (p.kind === 'sparkle' || p.kind === 'spark') {
      const glowStamp = p.kind === 'spark' ? this.emberGlowStamp : this.warmGlowStamp;
      if (glowStamp) {
        const gr = sz * 2.1;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.55;
        ctx.drawImage(glowStamp, p.x - gr, p.y - gr, gr * 2, gr * 2);
        ctx.restore();
      }
      const outer = sz * (p.kind === 'spark' ? 1.45 : 1.25);
      const inner = sz * 0.34;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - outer);
      ctx.lineTo(p.x + inner, p.y - inner);
      ctx.lineTo(p.x + outer, p.y);
      ctx.lineTo(p.x + inner, p.y + inner);
      ctx.lineTo(p.x, p.y + outer);
      ctx.lineTo(p.x - inner, p.y + inner);
      ctx.lineTo(p.x - outer, p.y);
      ctx.lineTo(p.x - inner, p.y - inner);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFDF8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.9, inner * 0.72), 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (p.kind === 'confetti') {
      const angle = p.life * 10 + p.vx * 0.08;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const hw = sz * 0.85;
      const hh = sz * 0.48;
      ctx.beginPath();
      ctx.moveTo(p.x + (-hw * cos - -hh * sin), p.y + (-hw * sin + -hh * cos));
      ctx.lineTo(p.x + (hw * cos - -hh * sin), p.y + (hw * sin + -hh * cos));
      ctx.lineTo(p.x + (hw * cos - hh * sin), p.y + (hw * sin + hh * cos));
      ctx.lineTo(p.x + (-hw * cos - hh * sin), p.y + (-hw * sin + hh * cos));
      ctx.closePath();
      ctx.fill();
      return;
    }

    if (p.kind === 'steam' || p.kind === 'aroma' || p.kind === 'smoke' || p.kind === 'poof') {
      const puffStamp = this.whiteGlowStamp;
      const spread = sz * (0.8 + (1 - alpha) * 0.55);
      if (puffStamp) {
        const puffR = sz * 1.65;
        ctx.globalAlpha = alpha * (p.kind === 'smoke' ? 0.46 : 0.58);
        ctx.drawImage(puffStamp, p.x - puffR - spread * 0.25, p.y - puffR, puffR * 2, puffR * 2);
        ctx.globalAlpha = alpha * (p.kind === 'smoke' ? 0.34 : 0.45);
        ctx.drawImage(puffStamp, p.x - puffR * 0.78 + spread * 0.3, p.y - puffR * 0.92, puffR * 1.65, puffR * 1.65);
      } else {
        ctx.globalAlpha = alpha * 0.55;
        ctx.beginPath();
        ctx.arc(p.x, p.y, sz * 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (p.kind === 'splash') {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, sz * 1.1, sz * 0.65, Math.atan2(p.vy, p.vx), 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (p.kind === 'glow' || p.kind === 'flame') {
      const isEmber = p.kind === 'flame' || p.color.includes('F9') || p.color.includes('EF') || p.color.includes('FB');
      const stamp = isEmber ? this.emberGlowStamp : this.warmGlowStamp;
      if (stamp) {
        const gr = sz * 2.25;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.78;
        ctx.drawImage(stamp, p.x - gr, p.y - gr, gr * 2, gr * 2);
        ctx.restore();
      } else {
        ctx.globalAlpha = alpha * 0.75;
        ctx.beginPath();
        ctx.arc(p.x, p.y, sz * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = alpha * 0.65;
      ctx.fillStyle = '#FFFDF5';
      ctx.beginPath();
      ctx.arc(p.x, p.y, sz * 0.62, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    ctx.beginPath();
    ctx.arc(p.x, p.y, sz, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawTableHighlight(
    ctx: CanvasRenderingContext2D,
    tb: TableBlueprint,
    isTarget: boolean,
    time: number
  ): void {
    ctx.save();
    if (isTarget) {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.36)';
      ctx.lineWidth = 8.5;
      ctx.beginPath();
      ctx.roundRect(tb.x - 62, tb.y - 35, 124, 76, 19);
      ctx.stroke();
    }
    ctx.strokeStyle = isTarget ? '#FACC15' : VISUAL_BIBLE.highlightCyan;
    ctx.lineWidth = isTarget ? 3.8 : 3.0;
    if (!isTarget) {
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -time * 24;
    }
    ctx.beginPath();
    ctx.roundRect(tb.x - 61, tb.y - 34, 122, 74, 18);
    ctx.stroke();
    ctx.restore();
  }

  private drawEatingPlate(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    dishId: CustomerEntity['order'],
    time: number
  ): void {
    // Richer grounded tabletop shadow directly beneath served plate
    this.drawSoftContactShadow(ctx, x + 1.2, y + 4.8, 20.5, 10.5);
    drawPorcelainPlate(ctx, x, y, 18, 10);
    drawItemIcon(ctx, dishId, x, y - 6, 28);

    // Multi-ribbon rising hot-dish aroma wisps + soft puff
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const phase = (time * 1.25 + i * 0.48) % 1;
      const fade = Math.sin(phase * Math.PI);
      const wx = x + (i === 0 ? -4.5 : 4.5) + Math.sin(time * 4.2 + i * 2.4) * 1.8;
      const wy = y - 16 - phase * 12;
      ctx.globalAlpha = fade * (i === 0 ? 0.58 : 0.46);
      ctx.strokeStyle = i === 0 ? '#FFFDF5' : '#FDE6C4';
      ctx.lineWidth = i === 0 ? 1.9 : 1.5;
      ctx.beginPath();
      ctx.moveTo(wx, wy + 5);
      ctx.quadraticCurveTo(wx + (i === 0 ? 3.5 : -3.5), wy, wx - (i === 0 ? 1.5 : -1.5), wy - 5.5);
      ctx.stroke();

      if (this.whiteGlowStamp && fade > 0.25) {
        ctx.globalAlpha = fade * 0.22;
        ctx.drawImage(this.whiteGlowStamp, wx - 6, wy - 8, 12, 12);
      }
    }
    ctx.restore();
  }

  private drawCustomer(
    ctx: CanvasRenderingContext2D,
    c: CustomerEntity,
    time: number,
    reducedMotion = false
  ): void {
    const seated = c.state === 'waiting' || c.state === 'eating';
    const patienceRatio = c.patience / Math.max(1, c.maxPatience);
    const isImpatient = c.state === 'waiting' && patienceRatio < 0.35;

    let bob =
      c.state === 'entering' || c.state.startsWith('leaving')
        ? Math.abs(Math.sin(c.animPhase * 2)) * 3.5
        : Math.sin(c.animPhase) * 1.1;

    let sx = 1;
    let sy = 1;
    let shakeX = 0;

    // Sit bounce animation
    if (!reducedMotion && c.sitBounceTimer && c.sitBounceTimer > 0) {
      const p = 1 - Math.min(1, c.sitBounceTimer / 0.45);
      const jump = Math.sin(p * Math.PI);
      bob += jump * 6.5;
      sy = 1 + jump * 0.08 - (1 - jump) * 0.05;
      sx = 2 - sy;
    }

    // Happy reaction hop
    if (!reducedMotion && c.reactionTimer && c.reactionTimer > 0 && c.reactionKind === 'happy') {
      const hop = Math.abs(Math.sin(time * 14)) * 5.5;
      bob += hop;
    }

    // Impatient foot-tap / shiver
    if (isImpatient && !reducedMotion) {
      shakeX = Math.sin(time * 24) * 1.2;
      bob += Math.abs(Math.sin(time * 10)) * 1.4;
    }

    const seatOffsetX = seated ? -7 : 0;
    const drawX = c.x + seatOffsetX;

    ctx.save();
    if (seated) {
      // Subtle cushion compression contact AO under seated customer
      this.drawSoftContactShadow(ctx, drawX, c.y + 8.8, 15.5, 5.2);
    }
    this.drawSoftContactShadow(ctx, drawX, c.y + (seated ? 11.5 : 8.5), seated ? 19.5 : 23.5, seated ? 7 : 8.5);

    // Subtle warm sunlit ground bounce / rim glow behind customer (0 per-frame gradients!)
    if (this.warmGlowStamp) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = c.isVip ? 0.28 : 0.2;
      ctx.drawImage(this.warmGlowStamp, drawX - 28, c.y - 44, 56, 54);
      ctx.restore();
    }

    // VIP golden ring under customer
    if (c.isVip) {
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(drawX, c.y + (seated ? 11 : 8), seated ? 18 : 22, seated ? 6.5 : 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(drawX + shakeX, c.y);
    ctx.scale(sx, sy);
    if (!sprites.drawContain(ctx, `animals/${c.animalId}`, 0, -16 - bob, 56, 56)) {
      ctx.fillStyle = '#FDBA74';
      ctx.beginPath();
      ctx.arc(0, -16 - bob, 20, 0, Math.PI * 2);
      ctx.fill();
    }

    // VIP mini crown above head
    if (c.isVip) {
      const cy = -47 - bob;
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-8, cy + 4);
      ctx.lineTo(-9, cy - 4);
      ctx.lineTo(-4, cy);
      ctx.lineTo(0, cy - 6);
      ctx.lineTo(4, cy);
      ctx.lineTo(9, cy - 4);
      ctx.lineTo(8, cy + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Impatient sweat drop
    if (isImpatient) {
      const dropY = -36 - bob + ((time * 18) % 5);
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-14, dropY - 4);
      ctx.quadraticCurveTo(-11, dropY + 1, -14, dropY + 4);
      ctx.quadraticCurveTo(-17, dropY + 1, -14, dropY - 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Happy heart burst above head
    if (c.reactionTimer && c.reactionTimer > 0 && c.reactionKind === 'happy') {
      const hy = -46 - bob - (1 - Math.min(1, c.reactionTimer)) * 8;
      ctx.fillStyle = '#FB7185';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, hy + 4);
      ctx.bezierCurveTo(-6, -1 + hy, -5, -6 + hy, 0, -2 + hy);
      ctx.bezierCurveTo(5, -6 + hy, 6, -1 + hy, 0, hy + 4);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
    ctx.restore();
  }

  private drawStaff(ctx: CanvasRenderingContext2D, s: StaffEntity, uniformColor: string): void {
    const isMoving = Math.hypot(s.targetX - s.x, s.targetY - s.y) > 4;
    const bob = isMoving ? Math.abs(Math.sin(s.animPhase * 1.4)) * 2.8 : Math.sin(s.animPhase) * 1.1;
    const squash = isMoving ? Math.cos(s.animPhase * 2.8) * 0.035 : 0;
    const lean = isMoving ? Math.max(-0.06, Math.min(0.06, (s.targetX - s.x) * 0.0015)) : 0;

    ctx.save();
    this.drawSoftContactShadow(ctx, s.x, s.y + 6.5, 22.5, 8);

    // Subtle warm sunlit ground bounce behind staff member (0 per-frame gradients!)
    if (this.warmGlowStamp) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.21;
      ctx.drawImage(this.warmGlowStamp, s.x - 28, s.y - 46, 56, 54);
      ctx.restore();
    }

    // Small uniform badge ring under feet
    ctx.strokeStyle = uniformColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 6, 17, 5.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.translate(s.x, s.y - bob);
    ctx.rotate(lean);
    ctx.scale(1 + squash, 1 - squash);
    sprites.drawContain(ctx, STAFF_SPRITE_MAP[s.role], 0, -18, 54, 58);

    if (s.holding) {
      drawPorcelainPlate(ctx, 19, -17, 14, 8, {
        dirty: s.holding === 'dirty_plate'
      });
      if (s.holding !== 'dirty_plate') {
        drawItemIcon(ctx, s.holding, 19, -23, 24);
      }
    }
    ctx.restore();
    ctx.restore();
  }

  private drawOrderBubble(
    ctx: CanvasRenderingContext2D,
    c: CustomerEntity,
    isSelected = false,
    simTime = 0,
    resolvedPos?: { x: number; y: number },
    isFeatured = false,
    reducedMotion = false
  ): void {
    const bx = resolvedPos
      ? resolvedPos.x
      : Math.max(38, Math.min(VISUAL_BIBLE.worldWidth - 38, c.x + 18));
    const by = resolvedPos
      ? resolvedPos.y
      : Math.max(58, Math.min(VISUAL_BIBLE.worldHeight - 40, c.y - 62));

    const ratio = Math.max(0, Math.min(1, c.patience / Math.max(1, c.maxPatience)));
    const urgent = ratio < 0.28;
    const pulse = urgent && !reducedMotion ? Math.sin(c.animPhase * 4) * 2 : 0;

    ctx.save();
    ctx.translate(bx, by + pulse);

    // Crisp pulsing golden highlight ring when this customer's recipe guide is open
    if (isSelected) {
      const ringPulse = 0.5 + 0.5 * Math.sin(simTime * 7.5);
      const rx = 30.5 + ringPulse * 2.5;
      const ry = 26.5 + ringPulse * 2.5;
      ctx.save();
      ctx.globalAlpha = 0.34 + ringPulse * 0.28;
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx + 1.5, ry + 1.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Cached bubble oval with soft drop shadow, glossy ivory gradient & crisp outline
    this.drawOrderBubbleBody(ctx, Boolean(c.isVip), urgent);

    drawItemIcon(ctx, c.order, 0, -2, 34);

    // VIP or Overtime badge on top-left rim
    if (c.isVip || c.isOvertimeBonus) {
      const bxBadge = -21;
      const byBadge = -16;
      ctx.fillStyle = 'rgba(43, 27, 23, 0.25)';
      ctx.beginPath();
      ctx.arc(bxBadge, byBadge + 1.5, 8.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c.isVip ? '#FACC15' : '#A855F7';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(bxBadge, byBadge, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = c.isVip ? VISUAL_BIBLE.outline : '#FFFFFF';
      ctx.font = '800 9px Fredoka, Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.isVip ? '👑' : '⭐', bxBadge, byBadge + 0.5);
    }

    // 2nd dish indicator if Extreme mode multi-course order
    if (c.secondOrder) {
      ctx.fillStyle = '#E11D48';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-27, 8, 17, 13, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 9px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+1', -18.5, 14.8);
    }

    // Crisp "?" info badge dot on top-right rim hinting bubble is clickable
    const badgeX = 21;
    const badgeY = -16;
    ctx.fillStyle = 'rgba(43, 27, 23, 0.28)';
    ctx.beginPath();
    ctx.arc(badgeX, badgeY + 1.6, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isSelected ? '#FACC15' : '#FEF3C7';
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, 7.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(badgeX - 1.2, badgeY - 3.2, 3.4, 1.8, -0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = VISUAL_BIBLE.outline;
    ctx.font = '800 10px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', badgeX, badgeY + 0.6);

    // Crisp gold ★ badge for active "Especial da Casa" (+25%) dish (0 gradients!)
    if (isFeatured) {
      const fx = 25;
      const fy = -1;
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = VISUAL_BIBLE.outline;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(fx, fy, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = VISUAL_BIBLE.outline;
      ctx.font = '800 8.5px Fredoka, Nunito, sans-serif';
      ctx.fillText('★', fx, fy + 0.6);
    }

    // Jewel-like beveled patience bar right below bubble (soft warm frame & light track)
    ctx.fillStyle = 'rgba(43, 27, 23, 0.22)';
    ctx.beginPath();
    ctx.roundRect(-22.5, 24.8, 45, 7.5, 3.75);
    ctx.fill();
    ctx.fillStyle = '#6B4226';
    ctx.beginPath();
    ctx.roundRect(-22.5, 23, 45, 7.5, 3.75);
    ctx.fill();
    // Recessed warm cream empty track
    ctx.fillStyle = '#EAD7BC';
    ctx.beginPath();
    ctx.roundRect(-20.8, 24.5, 41.6, 4.5, 2.25);
    ctx.fill();

    const fillW = Math.max(0, 41.6 * ratio);
    if (fillW > 0.5) {
      const lowerColor = ratio > 0.5 ? '#16A34A' : ratio > 0.25 ? '#D97706' : '#DC2626';
      const upperColor = ratio > 0.5 ? '#4ADE80' : ratio > 0.25 ? '#FBBF24' : '#F87171';
      ctx.fillStyle = lowerColor;
      ctx.beginPath();
      ctx.roundRect(-20.8, 24.5, fillW, 4.5, 2.25);
      ctx.fill();
      ctx.fillStyle = upperColor;
      ctx.beginPath();
      ctx.roundRect(-20.8, 24.5, fillW, 2.6, 1.4);
      ctx.fill();
      if (fillW > 3.5) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
        ctx.beginPath();
        ctx.roundRect(-19.5, 24.8, Math.max(0, fillW - 2.6), 1.3, 0.65);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private ensureCachedStamps(): void {
    if (!this.softShadowStamp) {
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
        outer.addColorStop(0, 'rgba(43, 22, 12, 0.25)');
        outer.addColorStop(0.55, 'rgba(68, 34, 16, 0.12)');
        outer.addColorStop(1, 'rgba(68, 34, 16, 0)');
        sCtx.fillStyle = outer;
        sCtx.beginPath();
        sCtx.arc(0, 0, 58, 0, Math.PI * 2);
        sCtx.fill();
        sCtx.restore();

        // Tier 2: Tight grounded dark contact core
        sCtx.save();
        sCtx.translate(64, 31);
        sCtx.scale(1, 0.48);
        const core = sCtx.createRadialGradient(0, 0, 4, 0, 0, 36);
        core.addColorStop(0, 'rgba(26, 13, 7, 0.40)');
        core.addColorStop(0.62, 'rgba(38, 19, 10, 0.19)');
        core.addColorStop(1, 'rgba(38, 19, 10, 0)');
        sCtx.fillStyle = core;
        sCtx.beginPath();
        sCtx.arc(0, 0, 36, 0, Math.PI * 2);
        sCtx.fill();
        sCtx.restore();
        this.softShadowStamp = c;
      }
    }

    if (!this.warmGlowStamp) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const gCtx = c.getContext('2d');
      if (gCtx) {
        const grad = gCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
        grad.addColorStop(0, 'rgba(255, 250, 214, 0.90)');
        grad.addColorStop(0.38, 'rgba(250, 204, 21, 0.46)');
        grad.addColorStop(0.75, 'rgba(245, 158, 11, 0.14)');
        grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        gCtx.fillStyle = grad;
        gCtx.fillRect(0, 0, 64, 64);
        this.warmGlowStamp = c;
      }
    }

    if (!this.whiteGlowStamp) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const gCtx = c.getContext('2d');
      if (gCtx) {
        const grad = gCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
        grad.addColorStop(0, 'rgba(255, 253, 248, 0.92)');
        grad.addColorStop(0.45, 'rgba(255, 248, 232, 0.48)');
        grad.addColorStop(0.8, 'rgba(255, 244, 224, 0.14)');
        grad.addColorStop(1, 'rgba(255, 244, 224, 0)');
        gCtx.fillStyle = grad;
        gCtx.fillRect(0, 0, 64, 64);
        this.whiteGlowStamp = c;
      }
    }

    if (!this.emberGlowStamp) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const gCtx = c.getContext('2d');
      if (gCtx) {
        const grad = gCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
        grad.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
        grad.addColorStop(0.42, 'rgba(251, 146, 60, 0.52)');
        grad.addColorStop(0.78, 'rgba(239, 68, 68, 0.16)');
        grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        gCtx.fillStyle = grad;
        gCtx.fillRect(0, 0, 64, 64);
        this.emberGlowStamp = c;
      }
    }
  }

  private drawSoftContactShadow(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    rx: number,
    ry: number
  ): void {
    if (typeof document !== 'undefined') {
      if (!this.softShadowStamp) {
        this.ensureCachedStamps();
      }
      if (this.softShadowStamp) {
        ctx.drawImage(this.softShadowStamp, cx - rx, cy - ry, rx * 2, ry * 2);
        return;
      }
    }
    ctx.fillStyle = VISUAL_BIBLE.shadowWarm;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawOrderBubbleBody(ctx: CanvasRenderingContext2D, isVip: boolean, urgent: boolean): void {
    const key = `${isVip ? 1 : 0}|${urgent ? 1 : 0}`;
    if (typeof document !== 'undefined') {
      let stamp = this.orderBubbleCache.get(key);
      if (!stamp) {
        const scale = 2;
        const w = 70;
        const h = 62;
        const cx = w / 2;
        const cy = 28;
        const c = document.createElement('canvas');
        c.width = w * scale;
        c.height = h * scale;
        const bCtx = c.getContext('2d');
        if (bCtx) {
          bCtx.setTransform(scale, 0, 0, scale, 0, 0);
          // Rich two-tier soft drop shadow
          const shGrad = bCtx.createRadialGradient(cx, cy + 5.5, 8, cx, cy + 5.5, 33);
          shGrad.addColorStop(0, 'rgba(43, 22, 12, 0.36)');
          shGrad.addColorStop(0.58, 'rgba(56, 28, 14, 0.18)');
          shGrad.addColorStop(1, 'rgba(56, 28, 14, 0)');
          bCtx.fillStyle = shGrad;
          bCtx.beginPath();
          bCtx.ellipse(cx, cy + 5.5, 31, 26, 0, 0, Math.PI * 2);
          bCtx.fill();

          // Illustrated cream gradient body
          const fillGrad = bCtx.createLinearGradient(cx, cy - 22, cx, cy + 22);
          if (isVip) {
            fillGrad.addColorStop(0, '#FFFFFF');
            fillGrad.addColorStop(0.55, '#FFFBEB');
            fillGrad.addColorStop(1, '#F9E1A4');
          } else {
            fillGrad.addColorStop(0, '#FFFFFF');
            fillGrad.addColorStop(0.58, '#FFFDF5');
            fillGrad.addColorStop(1, '#F2DFC0');
          }
          bCtx.fillStyle = fillGrad;
          bCtx.strokeStyle = urgent ? '#DC2626' : isVip ? '#B45309' : VISUAL_BIBLE.outline;
          bCtx.lineWidth = urgent || isVip ? 3 : 2.6;
          bCtx.beginPath();
          bCtx.ellipse(cx, cy, 26.5, 22.5, 0, 0, Math.PI * 2);
          bCtx.fill();
          bCtx.stroke();

          // Subtle inner warm/urgent lower bevel arc
          bCtx.strokeStyle = urgent
            ? 'rgba(248, 113, 113, 0.45)'
            : isVip
              ? 'rgba(250, 204, 21, 0.55)'
              : 'rgba(229, 202, 159, 0.65)';
          bCtx.lineWidth = 1.6;
          bCtx.beginPath();
          bCtx.ellipse(cx, cy + 0.5, 23.8, 19.8, 0, Math.PI * 0.12, Math.PI * 0.88);
          bCtx.stroke();

          // Crisp glossy top inner specular arc
          bCtx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
          bCtx.lineWidth = 1.8;
          bCtx.beginPath();
          bCtx.ellipse(cx, cy - 1, 22.8, 18.8, 0, Math.PI * 1.12, Math.PI * 1.88);
          bCtx.stroke();

          this.orderBubbleCache.set(key, c);
          stamp = c;
        }
      }
      if (stamp) {
        ctx.drawImage(stamp, -35, -28, 70, 62);
        return;
      }
    }

    ctx.fillStyle = isVip ? '#FFFBEB' : '#FFFDF5';
    ctx.strokeStyle = urgent ? '#DC2626' : isVip ? '#B45309' : VISUAL_BIBLE.outline;
    ctx.lineWidth = urgent || isVip ? 3 : 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26.5, 22.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  private drawSpeechPill(ctx: CanvasRenderingContext2D, x: number, y: number, txt: string): void {
    ctx.save();
    ctx.font = '600 11px Fredoka, Quicksand, Nunito, sans-serif';
    let w = this.speechWidthCache.get(txt);
    if (w === undefined) {
      w = ctx.measureText(txt).width + 16;
      if (this.speechWidthCache.size > 40) this.speechWidthCache.clear();
      this.speechWidthCache.set(txt, w);
    }
    const cx = Math.max(w / 2 + 6, Math.min(VISUAL_BIBLE.worldWidth - w / 2 - 6, x));
    // Soft warm drop shadow
    ctx.fillStyle = 'rgba(64, 34, 16, 0.14)';
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, y - 9.2, w, 18.5, 9.25);
    ctx.fill();
    // Soft translucent cream pill body + subtle caramel rim
    ctx.fillStyle = 'rgba(255, 252, 244, 0.92)';
    ctx.strokeStyle = 'rgba(130, 78, 44, 0.52)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, y - 11, w, 18, 9);
    ctx.fill();
    ctx.stroke();
    // Subtle lower warm cream tint (no stroke!)
    ctx.fillStyle = 'rgba(245, 231, 206, 0.65)';
    ctx.beginPath();
    ctx.roundRect(cx - w / 2 + 2, y + 2.5, w - 4, 3.2, 1.6);
    ctx.fill();
    ctx.fillStyle = '#4A2B18';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, cx, y - 1.6);
    ctx.restore();
  }

  private drawChefOverlapStationLabel(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const cx = engine.chefX;
    const cy = engine.chefY;
    for (const st of engine.stations) {
      const { bp } = st;
      if (
        bp.type !== 'prep' &&
        bp.type !== 'assembly' &&
        bp.type !== 'warming' &&
        bp.type !== 'sink'
      ) {
        continue;
      }
      // On lower-wing counters (assembly_lower, warming_main), the Chef stands above the counter
      // and never occludes the station fascia label; avoid placing a badge over counter items.
      if (cy <= bp.y + 8) {
        continue;
      }
      const distToStand = Math.hypot(cx - bp.standX, cy - bp.standY);
      const overlapsBox =
        cx >= bp.x - 16 &&
        cx <= bp.x + bp.w + 16 &&
        cy >= bp.y - 12 &&
        cy <= bp.y + bp.h + 44;
      if (distToStand < 40 || overlapsBox) {
        const label =
          bp.type === 'prep'
            ? 'Preparo'
            : bp.type === 'assembly'
              ? bp.id === 'assembly_lower'
                ? 'Montagem Extra'
                : 'Montagem'
              : bp.type === 'warming'
                ? 'Retirada'
                : 'Pia';
        const lx = bp.x + bp.w * 0.5;
        const ly = Math.max(26, bp.y - 12);
        ctx.save();
        ctx.font = '800 10.5px Nunito, sans-serif';
        let w = this.speechWidthCache.get(`st:${label}`);
        if (w === undefined) {
          w = ctx.measureText(label).width + 14;
          this.speechWidthCache.set(`st:${label}`, w);
        }
        ctx.fillStyle = 'rgba(43, 27, 23, 0.88)';
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(lx - w * 0.5, ly - 9, w, 18, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFDF5';
        ctx.textAlign = 'center';
        ctx.fillText(label, lx, ly + 3.5);
        ctx.restore();
        break;
      }
    }
  }

  private drawDay1MicroGuidePill(ctx: CanvasRenderingContext2D, text: string): void {
    ctx.save();
    ctx.font = '700 12px Fredoka, Nunito, sans-serif';
    const key = `mguide:${text}`;
    let w = this.speechWidthCache.get(key);
    if (w === undefined) {
      w = Math.min(440, ctx.measureText(text).width + 26);
      if (this.speechWidthCache.size > 60) this.speechWidthCache.clear();
      this.speechWidthCache.set(key, w);
    }
    const cx = VISUAL_BIBLE.worldWidth * 0.5;
    const cy = 66;
    const h = 24;
    ctx.fillStyle = 'rgba(43, 27, 23, 0.84)';
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.88)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(cx - w * 0.5, cy - h * 0.5, w, h, h * 0.5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFDF5';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, cy + 0.5, w - 16);
    ctx.restore();
  }

  private drawDay1GuideArrow(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    reducedMotion = false
  ): void {
    let targetPos: { x: number; y: number; dir: 'down' | 'left' } | null = null;
    const pointAtStation = (st: GameEngine['stations'][number], topOffset = 10) => {
      if (st.bp.type === 'ingredient' && st.bp.x < 500) {
        return { x: st.bp.x + st.bp.w + 13, y: st.bp.y + st.bp.h / 2, dir: 'left' as const };
      }
      return { x: st.bp.x + st.bp.w / 2, y: st.bp.y - topOffset, dir: 'down' as const };
    };

    if (engine.holding.length === 0) {
      const readyCook = engine.stations.find(
        (s) => s.bp.type === 'cooking' && s.burners?.some((b) => b.state === 'ready' || b.state === 'burning')
      );
      const readyPrep = engine.stations.find(
        (s) => s.bp.type === 'prep' && s.prepSlots?.some((sl) => sl.state === 'done')
      );
      const readyAssembly = engine.stations.find(
        (s) => s.bp.type === 'assembly' && s.assemblyItems?.some((it) => INGREDIENTS[it]?.isDish)
      );

      if (readyCook) {
        targetPos = pointAtStation(readyCook, 10);
      } else if (readyPrep) {
        targetPos = pointAtStation(readyPrep, 10);
      } else if (readyAssembly) {
        targetPos = pointAtStation(readyAssembly, 14);
      } else {
        const cust = engine.customers.find((c) => c.state === 'waiting');
        if (cust?.order === 'dish_fries') {
          const st = engine.stations.find((s) => s.bp.itemId === 'raw_potato');
          if (st) targetPos = pointAtStation(st, 10);
        } else {
          const assembly = engine.stations.find((s) => s.bp.type === 'assembly');
          const needTomato = assembly?.assemblyItems?.includes('prep_lettuce');
          const st = engine.stations.find(
            (s) => s.bp.itemId === (needTomato ? 'raw_tomato' : 'raw_lettuce')
          );
          if (st) targetPos = pointAtStation(st, 10);
        }
      }
    } else {
      const it = engine.holding[0];
      if (it.startsWith('raw_')) {
        const st = engine.stations.find((s) => s.bp.type === 'prep');
        if (st) targetPos = pointAtStation(st, 10);
      } else if (it === 'prep_potato') {
        const st = engine.stations.find((s) => s.bp.type === 'cooking');
        if (st) targetPos = pointAtStation(st, 10);
      } else if (it === 'prep_lettuce' || it === 'prep_tomato') {
        const st = engine.stations.find((s) => s.bp.type === 'assembly');
        if (st) targetPos = pointAtStation(st, 14);
      } else if (INGREDIENTS[it]?.isDish) {
        const cust = engine.customers.find((c) => c.state === 'waiting' && c.order === it);
        if (cust) targetPos = { x: cust.x - 7, y: cust.y - 30, dir: 'down' };
      }
    }
    if (!targetPos) return;
    const bounce = reducedMotion ? 0 : Math.sin(engine.simTime * 6) * 4.5;
    ctx.save();
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = VISUAL_BIBLE.outline;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (targetPos.dir === 'left') {
      ctx.moveTo(targetPos.x - 8 + bounce, targetPos.y);
      ctx.lineTo(targetPos.x + 6 + bounce, targetPos.y - 9);
      ctx.lineTo(targetPos.x + 6 + bounce, targetPos.y + 9);
    } else {
      ctx.moveTo(targetPos.x, targetPos.y + bounce + 8);
      ctx.lineTo(targetPos.x - 9, targetPos.y + bounce - 6);
      ctx.lineTo(targetPos.x + 9, targetPos.y + bounce - 6);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

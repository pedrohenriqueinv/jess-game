import { audio } from '../core/audio';
import {
  AromaWave,
  BurnerSlot,
  ChefExpression,
  ChefPose,
  ChefTrailDot,
  CustomerEntity,
  DayForecast,
  DaySummaryResult,
  DifficultyMode,
  FloatingText,
  FlyingCoin,
  HudSnapshot,
  ItemId,
  Particle,
  PetEntity,
  PrepSlot,
  RestaurantDef,
  RuntimeStation,
  SaveData,
  SelectedGuideInfo,
  StaffEntity,
  TapRipple
} from '../core/types';
import { getBurnerPosition } from '../art/stationRenderer';
import { CUSTOMERS } from '../data/customers';
import { INGREDIENTS } from '../data/ingredients';
import { VISUAL_BIBLE } from '../data/palette';
import { getUnlockedRecipesForDay, RECIPES } from '../data/recipes';
import { RESTAURANTS } from '../data/restaurants';
import {
  spawnCustomerAt,
  cheerCustomerOnInteract,
  getDifficultyPatienceDrainMult,
  pickCustomerDialogue,
  updateCustomersSystem
} from './customerAI';
import {
  buildForecast,
  calculateDayStars,
  COIN_GAIN_MULTIPLIER,
  computeDecorationCozyBonus,
  computeDishCoins,
  computeManagerIncome,
  computeNetworkPrestigeBonus,
  computeTipCoins,
  isEndlessUnlocked
} from './economy';
import { initPet, onChefTeleportPet, onDishServedPet, updatePet } from './petSystem';
import { initStaffSystem, updateStaffSystem } from './staffAI';
import {
  buildRestaurantAssemblyRules,
  interactWithStationSystem,
  PreSortedRule,
  refreshStationHintsSystem,
  updateStationsSystem
} from './stationLogic';

export {
  buildForecast,
  COIN_GAIN_MULTIPLIER,
  computeDecorationCozyBonus,
  computeNetworkPrestigeBonus,
  isEndlessUnlocked
};
export type { HudSnapshot, SelectedGuideInfo };

export interface ActionTarget {
  kind: 'station' | 'table';
  id: string;
  targetX: number;
  targetY: number;
  burnerIndex?: number;
}

const DAY_DURATION = 135; // 2m15s per shift
const PASS_DOOR_X_KITCHEN = 516;
const PASS_DOOR_X_DINING = 414;
const PASS_DOOR_Y = 290;

export class GameEngine {
  public save: SaveData;
  public rest: RestaurantDef;
  public forecast: DayForecast;

  public stations: RuntimeStation[] = [];
  public customers: CustomerEntity[] = [];
  public staffEntities: StaffEntity[] = [];
  public pet: PetEntity | null = null;
  public dirtyTables = new Set<string>();
  public particles: Particle[] = [];
  public floatingTexts: FloatingText[] = [];
  public tapRipples: TapRipple[] = [];

  public chefX = 650;
  public chefY = 290;
  public chefFacing: 1 | -1 = -1;
  public chefPose: ChefPose = 'idle';
  public chefWaypoints: { x: number; y: number }[] = [];
  public chefActionTimer = 0;
  public chefCelebrationTimer = 0;
  public holding: ItemId[] = [];
  public pendingTarget: ActionTarget | null = null;
  public queuedTarget: ActionTarget | null = null;
  public actionQueue: {
    kind: 'station' | 'table';
    id: string;
    x: number;
    y: number;
    burnerIdx?: number;
  }[] = [];

  public lessonActive = false;

  public beginLesson(): void {
    const table = this.rest.tables[0];
    spawnCustomerAt(this, table.id, table.x, table.y);
    const guest = this.customers[0];
    Object.assign(guest, {
      order: 'dish_fries',
      secondOrder: undefined,
      state: 'waiting',
      x: guest.targetX,
      y: guest.targetY,
      isVip: false,
      speechText: undefined
    });
    this.spawnedCount = 1;
    this.lessonActive = true;
    this.flushHud();
  }

  public get lessonTarget() {
    if (!this.lessonActive) return null;
    const table = this.rest.tables[0];
    if (this.holding.includes('dish_fries')) {
      return {
        id: table.id,
        x: table.x,
        y: table.y,
        width: 116,
        height: 68,
        label: 'Sirva na mesa',
        waiting: false
      };
    }
    const prep = this.stations.find((s) => s.bp.type === 'prep')!;
    const stove = this.stations.find((s) => s.bp.type === 'cooking')!;
    const potato = this.stations.find((s) => s.bp.itemId === 'raw_potato')!;
    const slot = prep.prepSlots![0];
    const burner = stove.burners![0];
    let station = potato;
    let label = 'Pegue a batata';
    let waiting = false;
    if (this.holding.includes('raw_potato')) {
      station = prep;
      label = 'Leve à bancada';
    } else if (slot.state !== 'idle') {
      station = prep;
      waiting = slot.state === 'prepping';
      label = waiting ? 'Cortando a batata…' : 'Pegue a batata cortada';
    } else if (this.holding.includes('prep_potato')) {
      station = stove;
      label = 'Leve ao fogão';
    } else if (burner.state !== 'idle') {
      station = stove;
      waiting = burner.state === 'cooking';
      label = waiting ? 'Fritando…' : 'Retire a batata do fogo';
    }
    const { id, x, y, w, h } = station.bp;
    return { id, x: x + w / 2, y: y + h / 2, width: w, height: h, label, waiting };
  }

  public paused = false;
  public shiftEnded = false;
  public dayDuration = DAY_DURATION;
  public timeElapsed = 0;
  public simTime = 0;
  public dayCoins = 0;
  public dayTips = 0;
  public dishesServed = 0;
  public customersLost = 0;
  public burntCount = 0;
  public combo = 0;
  public comboTimer = 0;
  public feverMeter = 0;
  public feverTimer = 0;
  public feverActivations = 0;
  public perfectCooks = 0;
  public pendingPerfectBonuses = 0;
  public claraAbilityCharge = 0;
  public claraAbilityReady = false;
  public actionFeedback = '';
  public actionFeedbackTimer = 0;
  public selectedGuideCustomerId: number | null = null;

  public chefExpression: ChefExpression = 'neutral';
  public isOvertimeBonus = false;
  public overtimeDishes = 0;
  public vipsServed = 0;
  public screenShakeTimer = 0;
  public screenShakeIntensity = 0;
  public flyingCoins: FlyingCoin[] = [];
  public aromaWaves: AromaWave[] = [];
  public chefTrail: ChefTrailDot[] = [];

  public spawnTimer = 1.5;
  public dirtyStallTimer = 0;
  public spawnedCount = 0;
  public nextCustomerId = 1;
  public endlessLives = 3;
  public endlessMaxLives = 3;
  public endlessWave = 1;
  public maxComboReached = 0;
  public burnAlertCooldown = 0;
  public hintsDirty = true;
  public restRulesDesc: PreSortedRule[];
  public restRulesAsc: PreSortedRule[];
  public smartBellWarned = new WeakSet<BurnerSlot>();
  public ambientSpeechCooldown = 4.0;
  public cheeredCustomerIds = new Set<number>();

  private feverDuration = 10.0;
  private trailSpawnTimer = 0;
  private lastHudKey = '';
  private lastMusicIntensity: 'normal' | 'rush' | 'overtime' = 'normal';

  private onDayEnd: (result: DaySummaryResult) => void;
  private onHudUpdate: (snap: HudSnapshot) => void;

  public get difficultyMode(): DifficultyMode {
    return this.forecast.difficultyMode;
  }

  constructor(
    save: SaveData,
    forecast: DayForecast,
    onHudUpdate: (snap: HudSnapshot) => void,
    onDayEnd: (result: DaySummaryResult) => void
  ) {
    this.save = save;
    this.forecast =
      save.activeDailyCard === 'clara_charm'
        ? { ...forecast, expectedCustomers: forecast.expectedCustomers + 1 }
        : forecast;
    this.rest = RESTAURANTS[forecast.restaurantId];
    this.onHudUpdate = onHudUpdate;
    this.onDayEnd = onDayEnd;

    const scopedRules = buildRestaurantAssemblyRules(this.rest);
    this.restRulesDesc = scopedRules.byLenDesc;
    this.restRulesAsc = scopedRules.byLenAsc;

    // Pre-allocate particle pool (max 75 for RT 2D & mobile performance)
    for (let i = 0; i < 75; i++) {
      this.particles.push({
        active: false,
        kind: 'sparkle',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        size: 5,
        color: '#FACC15'
      });
    }

    // Pre-allocate tap ripple pool
    for (let i = 0; i < 6; i++) {
      this.tapRipples.push({
        active: false,
        x: 0,
        y: 0,
        life: 0,
        maxLife: 0.28,
        hit: true
      });
    }

    this.initStations();
    this.initChefPosition();
    this.staffEntities = initStaffSystem(this.save, this.stations);
    this.pet = initPet(this.save, this.chefX, this.chefY);
    this.refreshStationHints();
    this.hintsDirty = false;
    audio.setMusicTheme(this.rest.id);
    audio.setMusicIntensity('normal');
    this.emitHud(true);
  }

  private initStations(): void {
    const eq = this.save.equipment[this.rest.id];
    const burnerCount = this.getBurnerCount();
    const prepCount = this.getPrepSlotCount();

    this.stations = this.rest.stations.map((bp) => {
      const rt: RuntimeStation = {
        bp,
        highlightTimer: 0,
        actionHint: ''
      };
      if (bp.type === 'cooking') {
        const burners: BurnerSlot[] = [];
        for (let i = 0; i < burnerCount; i++) {
          burners.push({
            index: i,
            state: 'idle',
            inputItem: null,
            outputItem: null,
            progress: 0,
            burnProgress: 0,
            cookDuration: 4,
            burnDuration: 6,
            perfectWindow: false
          });
        }
        rt.burners = burners;
      } else if (bp.type === 'prep') {
        const prepSlots: PrepSlot[] = [];
        for (let i = 0; i < prepCount; i++) {
          prepSlots.push({
            index: i,
            state: 'idle',
            inputItem: null,
            outputItem: null,
            progress: 0,
            duration: 1.3
          });
        }
        rt.prepSlots = prepSlots;
      } else if (bp.type === 'assembly') {
        rt.assemblyItems = [];
      } else if (bp.type === 'warming') {
        rt.warmingItems = [];
      } else if (bp.type === 'sink') {
        rt.dirtyCount = 0;
        rt.washProgress = 0;
      } else if (bp.type === 'plate_stack') {
        rt.cleanPlates = 4 + eq.sinkLevel;
      }
      return rt;
    });
  }

  private initChefPosition(): void {
    const defaultX = 650;
    const defaultY = 290;
    const margin = 16;
    const collides = this.stations.some(
      (s) =>
        defaultX >= s.bp.x - margin &&
        defaultX <= s.bp.x + s.bp.w + margin &&
        defaultY >= s.bp.y - margin &&
        defaultY <= s.bp.y + s.bp.h + margin
    );
    if (collides) {
      this.chefX = 578;
      this.chefY = 290;
    } else {
      this.chefX = defaultX;
      this.chefY = defaultY;
    }
  }

  private getBurnerCount(): number {
    const eq = this.save.equipment[this.rest.id];
    if (eq.cookingLevel === 1) return 1;
    if (eq.cookingLevel === 2) return 2;
    if (eq.cookingSpec === 'four_burner') return 4;
    if (eq.cookingSpec === 'griddle' || eq.cookingSpec === 'thermal_oven') return 3;
    return 2;
  }

  private getPrepSlotCount(): number {
    const eq = this.save.equipment[this.rest.id];
    if (eq.prepLevel === 1) return 1;
    if (eq.prepLevel === 3 && eq.prepSpec === 'prep_assist') return 3;
    return 2;
  }

  public getMaxCarry(): number {
    if (this.save.accessories.includes('magnetic_tray')) return 3;
    if (this.save.accessories.includes('double_tray')) return 2;
    return 1;
  }

  public hasTurboSkates(): boolean {
    return this.save.accessories.includes('turbo_skates');
  }

  public getTimeOfDayRatio(): number {
    if (this.forecast.shiftMode === 'endless') {
      return Math.max(0, Math.min(1, 0.82 + Math.sin(this.simTime * 0.08) * 0.04));
    }
    return Math.max(0, Math.min(1, this.timeElapsed / this.dayDuration));
  }

  public triggerScreenShake(duration: number, intensity: number): void {
    if (this.save.reducedMotion) return;
    this.screenShakeTimer = Math.max(this.screenShakeTimer, duration);
    this.screenShakeIntensity = Math.max(this.screenShakeIntensity, intensity);
  }

  public getResolvedOrderBubblePositions(): Map<number, { x: number; y: number }> {
    const waiting = this.customers.filter((c) => c.state === 'waiting');
    const nodes = waiting.map((c) => ({
      id: c.id,
      x: Math.max(38, Math.min(922, c.x + 18)),
      y: Math.max(58, Math.min(492, c.y - 62))
    }));

    const minDist = 58;
    for (let iter = 0; iter < 6; iter++) {
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist < minDist) {
            const push = (minDist - dist) * 0.52;
            const nx = dist > 0.01 ? dx / dist : i % 2 === 0 ? 1 : -1;
            const ny = dist > 0.01 ? dy / dist : 0.35;
            a.x -= nx * push;
            a.y -= ny * push;
            b.x += nx * push;
            b.y += ny * push;
          }
        }
      }
      for (const n of nodes) {
        n.x = Math.max(38, Math.min(922, n.x));
        n.y = Math.max(58, Math.min(492, n.y));
      }
    }

    const map = new Map<number, { x: number; y: number }>();
    for (const n of nodes) {
      map.set(n.id, { x: n.x, y: n.y });
    }
    return map;
  }

  public getWarmingCapacity(): number {
    const eq = this.save.equipment[this.rest.id];
    return eq.warmingLevel === 1 ? 2 : eq.warmingLevel === 2 ? 3 : 4;
  }

  public hasSmartBell(): boolean {
    return this.save.accessories.includes('smart_bell');
  }

  public flushHud(): void {
    this.emitHud(true);
  }

  public closeRecipeGuide(): void {
    if (this.selectedGuideCustomerId !== null) {
      this.selectedGuideCustomerId = null;
      this.emitHud(true);
    }
  }

  public getAvailableKitchenItems(): ItemId[] {
    return this.collectAvailableKitchenItems();
  }

  private getSelectedGuide(): SelectedGuideInfo | null {
    if (this.selectedGuideCustomerId === null) return null;
    const cust = this.customers.find(
      (c) => c.id === this.selectedGuideCustomerId && c.state === 'waiting'
    );
    if (!cust) {
      this.selectedGuideCustomerId = null;
      return null;
    }
    return {
      customerId: cust.id,
      customerName: cust.name,
      animalId: cust.animalId,
      order: cust.order
    };
  }

  private collectAvailableKitchenItems(): ItemId[] {
    const items: ItemId[] = [...this.holding];
    for (const st of this.stations) {
      if (st.prepSlots) {
        for (const sl of st.prepSlots) {
          if (sl.state === 'done' && sl.outputItem) items.push(sl.outputItem);
        }
      }
      if (st.burners) {
        for (const b of st.burners) {
          if ((b.state === 'ready' || b.state === 'burning') && b.outputItem) {
            items.push(b.outputItem);
          }
        }
      }
      if (st.assemblyItems) {
        for (const it of st.assemblyItems) items.push(it);
      }
      if (st.warmingItems) {
        for (const it of st.warmingItems) items.push(it);
      }
    }
    return items;
  }

  private spawnTapRipple(x: number, y: number, hit: boolean): void {
    let slot = this.tapRipples.find((r) => !r.active);
    if (!slot) {
      slot = this.tapRipples[0];
    }
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.life = 0;
    slot.maxLife = hit ? 0.28 : 0.22;
    slot.hit = hit;
  }

  public isRushHour(): boolean {
    if (this.forecast.shiftMode === 'endless') {
      return this.endlessWave >= 3 && this.endlessWave % 2 === 1;
    }
    const p = this.timeElapsed / DAY_DURATION;
    if (this.forecast.difficultyMode === 'extreme' || this.forecast.shiftEvent === 'double_rush') {
      return (p > 0.25 && p < 0.44) || (p > 0.62 && p < 0.86);
    }
    return (p > 0.36 && p < 0.52) || (p > 0.72 && p < 0.88);
  }

  public handleWorldTap(wx: number, wy: number): void {
    if (this.paused || this.shiftEnded) return;
    audio.unlock();

    const lesson = this.lessonTarget;
    if (lesson) {
      const seated = lesson.id === this.rest.tables[0].id;
      const guest = this.customers[0];
      const bubble = seated && guest ? this.getResolvedOrderBubblePositions().get(guest.id) : undefined;
      const inside =
        Math.abs(wx - lesson.x) <= lesson.width / 2 + 12 &&
        Math.abs(wy - lesson.y) <= lesson.height / 2 + 12;
      const nearGuest = seated && guest && Math.hypot(wx - guest.x, wy - guest.y + 16) < 48;
      if (
        lesson.waiting ||
        (!inside && !nearGuest && !(bubble && Math.hypot(wx - bubble.x, wy - bubble.y) < 44))
      ) {
        this.spawnTapRipple(lesson.x, lesson.y, true);
        return;
      }
      // Resolve expanded hit areas to the same station shown by the guide.
      wx = lesson.x;
      wy = lesson.y;
      if (this.pendingTarget || this.chefWaypoints.length) return;
    }

    const bubblePositions = this.getResolvedOrderBubblePositions();
    const hasMagTray = this.save.accessories.includes('magnetic_tray');
    const tableReachPad = hasMagTray ? 18 : 0;

    // 0. Check waiting customer order bubbles BEFORE normal table taps (opens/toggles Recipe Guide)
    let bestBubble: { cust: CustomerEntity; distSq: number } | null = null;
    for (const c of this.customers) {
      if (c.state !== 'waiting') continue;
      if (this.holding.includes(c.order)) continue;
      const pos = bubblePositions.get(c.id) || {
        x: Math.max(38, Math.min(VISUAL_BIBLE.worldWidth - 38, c.x + 18)),
        y: Math.max(58, Math.min(VISUAL_BIBLE.worldHeight - 48, c.y - 62))
      };
      const ndx = (wx - pos.x) / 34;
      const ndy = (wy - (pos.y + 4)) / 32;
      const distSq = ndx * ndx + ndy * ndy;
      if (distSq <= 1 && (!bestBubble || distSq < bestBubble.distSq)) {
        bestBubble = { cust: c, distSq };
      }
    }
    if (bestBubble) {
      const targetId = bestBubble.cust.id;
      this.selectedGuideCustomerId = this.selectedGuideCustomerId === targetId ? null : targetId;
      audio.tap();
      this.spawnTapRipple(wx, wy, true);
      this.emitHud(true);
      return;
    }

    // 1. Check tables, seated customers, and customer order bubbles
    let bestTable: { id: string; score: number } | null = null;
    for (const tb of this.rest.tables) {
      let bestScore = Infinity;

      const dTable = Math.hypot(wx - tb.x, wy - (tb.y + 2));
      if (dTable < 60 + tableReachPad) {
        bestScore = Math.min(bestScore, dTable);
      }

      const cust = this.customers.find(
        (c) => c.tableId === tb.id && (c.state === 'waiting' || c.state === 'eating' || c.state === 'entering')
      );
      if (cust) {
        const dBody = Math.hypot(wx - cust.x, wy - (cust.y - 16));
        if (dBody < 46 + tableReachPad) {
          bestScore = Math.min(bestScore, dBody * 0.85);
        }
        if (cust.state === 'waiting') {
          const pos = bubblePositions.get(cust.id) || {
            x: Math.max(38, Math.min(922, cust.x + 18)),
            y: Math.max(58, Math.min(492, cust.y - 62))
          };
          const dBubble = Math.hypot(wx - pos.x, wy - pos.y);
          if (dBubble < 48 + tableReachPad * 0.5) {
            bestScore = Math.min(bestScore, dBubble * 0.55);
          }
        }
      }

      if (bestScore < Infinity && (!bestTable || bestScore < bestTable.score)) {
        bestTable = { id: tb.id, score: bestScore };
      }
    }

    // 2. Check stations using distance-to-rect
    const stationPad = 24;
    let bestStation: { st: RuntimeStation; edgeDist: number; centerDist: number } | null = null;
    for (const st of this.stations) {
      const { bp } = st;
      const clampedX = Math.max(bp.x, Math.min(wx, bp.x + bp.w));
      const clampedY = Math.max(bp.y, Math.min(wy, bp.y + bp.h));
      const edgeDist = Math.hypot(wx - clampedX, wy - clampedY);
      if (edgeDist <= stationPad) {
        const centerDist = Math.hypot(wx - (bp.x + bp.w / 2), wy - (bp.y + bp.h / 2));
        if (
          !bestStation ||
          edgeDist < bestStation.edgeDist - 1 ||
          (Math.abs(edgeDist - bestStation.edgeDist) <= 1 && centerDist < bestStation.centerDist)
        ) {
          bestStation = { st, edgeDist, centerDist };
        }
      }
    }

    // 2.5 Check Clara active ability (cleanly before table/miss, never stealing station or serving taps)
    if (this.claraAbilityReady && this.pet && !bestStation) {
      const dPet = Math.min(
        Math.hypot(wx - this.pet.x, wy - this.pet.y),
        Math.hypot(wx - this.pet.x, wy - (this.pet.y - 16))
      );
      let holdingMatchesBestTable = false;
      if (bestTable) {
        const tbCust = this.customers.find(
          (c) => c.tableId === bestTable!.id && c.state === 'waiting'
        );
        if (tbCust && this.holding.includes(tbCust.order)) {
          holdingMatchesBestTable = true;
        }
      }
      const hitPet =
        dPet <= 36 &&
        (!bestTable || (!holdingMatchesBestTable && dPet <= 22 && dPet < bestTable.score * 0.55));
      if (hitPet) {
        this.triggerClaraAbility();
        this.spawnTapRipple(wx, wy, true);
        return;
      }
    }

    if (
      bestTable &&
      (!bestStation || (bestStation.edgeDist > 0 && bestTable.score < bestStation.edgeDist + 26))
    ) {
      const tb = this.rest.tables.find((t) => t.id === bestTable!.id)!;
      this.spawnTapRipple(wx, wy, true);
      this.commandGoTo({
        kind: 'table',
        id: tb.id,
        targetX: tb.standX,
        targetY: tb.standY
      });
      return;
    }

    if (bestStation) {
      const { st } = bestStation;
      const { bp } = st;
      st.highlightTimer = 0.5;
      this.spawnTapRipple(wx, wy, true);

      let burnerIndex: number | undefined;
      if (bp.type === 'cooking' && st.burners && st.burners.length > 1) {
        const eq = this.save.equipment[this.rest.id];
        let bestIdx = -1;
        let bestDist = Infinity;
        for (let i = 0; i < st.burners.length; i++) {
          const pos = getBurnerPosition(bp, st.burners.length, i, this.rest.id, eq);
          const d = Math.hypot(wx - pos.x, wy - pos.y);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
        if (bestIdx !== -1 && bestDist < 42) {
          burnerIndex = bestIdx;
        }
      }

      this.commandGoTo({
        kind: 'station',
        id: bp.id,
        targetX: bp.standX,
        targetY: bp.standY,
        burnerIndex
      });
      return;
    }

    this.clearActionQueue();
    this.spawnTapRipple(wx, wy, false);
  }

  private toActionTarget(item: {
    kind: 'station' | 'table';
    id: string;
    burnerIdx?: number;
  }): ActionTarget | null {
    if (item.kind === 'table') {
      const tb = this.rest.tables.find((t) => t.id === item.id);
      if (!tb) return null;
      return { kind: 'table', id: tb.id, targetX: tb.standX, targetY: tb.standY };
    }
    const st = this.stations.find((s) => s.bp.id === item.id);
    if (!st) return null;
    return {
      kind: 'station',
      id: st.bp.id,
      targetX: st.bp.standX,
      targetY: st.bp.standY,
      burnerIndex: item.burnerIdx
    };
  }

  private getQueueAnchor(target: ActionTarget): { x: number; y: number } {
    if (target.kind === 'table') {
      const tb = this.rest.tables.find((t) => t.id === target.id);
      if (tb) return { x: tb.x + 26, y: Math.max(58, tb.y - 20) };
      return { x: target.targetX, y: target.targetY };
    }
    const st = this.stations.find((s) => s.bp.id === target.id);
    if (st) return { x: st.bp.x + st.bp.w - 8, y: Math.max(58, st.bp.y + 8) };
    return { x: target.targetX, y: target.targetY };
  }

  private clearActionQueue(): void {
    this.actionQueue.length = 0;
    this.queuedTarget = null;
  }

  private syncQueuedTarget(): void {
    this.queuedTarget =
      this.actionQueue.length > 0 ? this.toActionTarget(this.actionQueue[0]) : null;
  }

  private commandGoTo(target: ActionTarget): void {
    audio.tap();

    if (this.save.controlMode === 'teleport') {
      this.clearActionQueue();
      this.pendingTarget = target;
      this.spawnBurst('poof', this.chefX, this.chefY - 18, '#FDE68A', 6);
      this.chefFacing = target.targetX >= this.chefX ? 1 : -1;
      this.chefX = target.targetX;
      this.chefY = target.targetY;
      this.chefWaypoints = [];
      this.spawnBurst('poof', this.chefX, this.chefY - 18, '#FDE68A', 6);
      onChefTeleportPet(this.pet, this.chefX, this.chefY, this.chefFacing, this.spawnBurst.bind(this));
      audio.teleport();
      this.executeTargetAction();
      return;
    }

    const isBusy =
      (this.pendingTarget !== null && this.chefWaypoints.length > 0) || this.chefActionTimer > 0;
    if (isBusy) {
      if (this.actionQueue.length > 0) {
        const last = this.actionQueue[this.actionQueue.length - 1];
        const sameLast =
          last.kind === target.kind &&
          last.id === target.id &&
          last.burnerIdx === target.burnerIndex;
        if (!sameLast && this.actionQueue.length < 3) {
          const anchor = this.getQueueAnchor(target);
          this.actionQueue.push({
            kind: target.kind,
            id: target.id,
            x: anchor.x,
            y: anchor.y,
            burnerIdx: target.burnerIndex
          });
          this.syncQueuedTarget();
        }
      } else {
        const samePending =
          this.pendingTarget !== null &&
          this.pendingTarget.kind === target.kind &&
          this.pendingTarget.id === target.id &&
          this.pendingTarget.burnerIndex === target.burnerIndex;
        if (!samePending) {
          const anchor = this.getQueueAnchor(target);
          this.actionQueue.push({
            kind: target.kind,
            id: target.id,
            x: anchor.x,
            y: anchor.y,
            burnerIdx: target.burnerIndex
          });
          this.syncQueuedTarget();
        }
      }
      return;
    }

    this.clearActionQueue();
    this.startMoveTo(target);
  }

  private startMoveTo(target: ActionTarget): void {
    this.pendingTarget = target;

    if (Math.hypot(target.targetX - this.chefX, target.targetY - this.chefY) < 6) {
      this.chefWaypoints = [];
      this.executeTargetAction();
      return;
    }

    const waypoints: { x: number; y: number }[] = [];
    const onDining = this.chefX < 460;
    const destDining = target.targetX < 460;
    if (onDining !== destDining) {
      if (onDining) {
        waypoints.push({ x: PASS_DOOR_X_DINING, y: PASS_DOOR_Y });
        waypoints.push({ x: PASS_DOOR_X_KITCHEN, y: PASS_DOOR_Y });
      } else {
        waypoints.push({ x: PASS_DOOR_X_KITCHEN, y: PASS_DOOR_Y });
        waypoints.push({ x: PASS_DOOR_X_DINING, y: PASS_DOOR_Y });
      }
    }
    waypoints.push({ x: target.targetX, y: target.targetY });
    this.chefWaypoints = waypoints;
  }

  private consumeQueuedTargetIfReady(): void {
    if (this.queuedTarget === null && this.actionQueue.length > 0) {
      this.actionQueue.length = 0;
      return;
    }
    if (
      this.chefActionTimer <= 0 &&
      this.pendingTarget === null &&
      this.chefWaypoints.length === 0
    ) {
      if (this.actionQueue.length > 0) {
        const nextItem = this.actionQueue.shift()!;
        this.syncQueuedTarget();
        const next = this.toActionTarget(nextItem);
        if (next) {
          this.startMoveTo(next);
        }
      } else if (this.queuedTarget) {
        const next = this.queuedTarget;
        this.queuedTarget = null;
        this.startMoveTo(next);
      }
    }
  }

  public onPerfectCook(x: number, y: number): void {
    this.perfectCooks++;
    this.pendingPerfectBonuses = Math.min(3, this.pendingPerfectBonuses + 1);
    this.spawnBurst('sparkle', x, y - 10, '#FACC15', 7);
    this.addFloat(x, y - 18, '✨ Ponto Perfeito!', '#FACC15');
    audio.perfectHit();
  }

  public triggerClaraAbility(): void {
    if (!this.claraAbilityReady || !this.pet) return;
    this.claraAbilityCharge = 0;
    this.claraAbilityReady = false;

    for (const c of this.customers) {
      if (c.state === 'waiting') {
        c.patience = Math.min(c.maxPatience, c.patience + c.maxPatience * 0.28);
        if (
          c.patience / Math.max(1, c.maxPatience) >= 0.35 &&
          c.reactionKind === 'impatient'
        ) {
          c.reactionKind = 'happy';
          c.reactionTimer = 1.2;
        }
        this.spawnBurst('heart', c.x, c.y - 34, '#FB7185', 3);
      }
    }

    this.pet.state = 'happy';
    this.pet.hopTimer = 0.9;
    this.pet.speechText = 'Miau! 💖';
    this.pet.speechTimer = 1.8;
    this.spawnBurst('heart', this.pet.x, this.pet.y - 22, '#F472B6', 6);
    this.addFloat(this.pet.x, this.pet.y - 44, '💖 Miau Encantador!', '#FB7185');
    audio.aromaWave();
    this.setFeedback('💖 Miau Encantador! Clientes mais pacientes!');
  }

  public update(dt: number): void {
    if (this.paused || this.shiftEnded) return;
    this.simTime += dt;
    if (this.lessonActive && this.dishesServed > 0) this.lessonActive = false;
    if (!this.lessonActive) this.timeElapsed += dt;

    if (this.actionFeedbackTimer > 0) this.actionFeedbackTimer -= dt;
    if (this.screenShakeTimer > 0) {
      this.screenShakeTimer = Math.max(0, this.screenShakeTimer - dt);
      if (this.screenShakeTimer === 0) this.screenShakeIntensity = 0;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.feverTimer > 0) {
      this.feverTimer = Math.max(0, this.feverTimer - dt);
    }
    if (this.burnAlertCooldown > 0) this.burnAlertCooldown -= dt;

    this.updateChefMovement(dt);
    updatePet(this.pet, this.chefX, this.chefY, this.chefFacing, dt);
    if (this.lessonActive) {
      const burner = this.stations.find((s) => s.bp.type === 'cooking')?.burners?.[0];
      if (burner?.state === 'ready') burner.burnProgress = 0;
    }
    updateStationsSystem(this, dt);

    const activeCard = this.save.activeDailyCard || null;
    let patienceNetMult = 1.0;
    if (this.feverTimer > 0) patienceNetMult *= 0.15;
    if (activeCard === 'zen_saloon') patienceNetMult *= 0.78;
    if (activeCard === 'golden_tips') patienceNetMult *= 1.1;

    if (patienceNetMult !== 1.0) {
      const diffDrainMult = getDifficultyPatienceDrainMult(this.forecast.difficultyMode);
      const baseDrain =
        dt *
        diffDrainMult *
        (this.save.staff.host.hired && this.save.staff.host.level >= 2 ? 0.85 : 1.0);
      const delta = baseDrain * (1 - patienceNetMult);
      for (const c of this.customers) {
        if (c.state === 'waiting') {
          c.patience += delta;
        }
      }
    }

    if (!this.lessonActive) updateCustomersSystem(this, dt);

    if (patienceNetMult < 1.0) {
      for (const c of this.customers) {
        if (c.state === 'waiting' && c.patience > c.maxPatience) {
          c.patience = c.maxPatience;
        }
      }
    }

    if (!this.lessonActive) updateStaffSystem(this, dt);
    this.updateParticles(dt);
    this.updateChefExpression();
    if (this.hintsDirty) {
      this.refreshStationHints();
      this.hintsDirty = false;
    }

    const nextIntensity: 'normal' | 'rush' | 'overtime' =
      this.forecast.shiftMode === 'endless'
        ? this.endlessWave >= 4 || this.endlessLives <= 1
          ? 'overtime'
          : this.endlessWave >= 2
            ? 'rush'
            : 'normal'
        : this.isOvertimeBonus
          ? 'overtime'
          : this.isRushHour()
            ? 'rush'
            : 'normal';
    if (nextIntensity !== this.lastMusicIntensity) {
      this.lastMusicIntensity = nextIntensity;
      audio.setMusicIntensity(nextIntensity);
    }

    if (this.forecast.shiftMode === 'endless') {
      if (this.endlessLives <= 0) {
        this.finishDay();
      } else {
        this.emitHud();
      }
    } else if (this.timeElapsed >= DAY_DURATION) {
      this.finishDay();
    } else {
      this.emitHud();
    }
  }

  private updateChefMovement(dt: number): void {
    if (this.chefCelebrationTimer > 0) {
      this.chefCelebrationTimer -= dt;
    }
    if (this.chefActionTimer > 0) {
      this.chefActionTimer -= dt;
      if (this.chefActionTimer <= 0) {
        this.chefActionTimer = 0;
        if ((this.actionQueue.length > 0 || this.queuedTarget) && this.pendingTarget === null) {
          this.consumeQueuedTargetIfReady();
        } else if (this.chefWaypoints.length === 0) {
          this.chefPose = 'idle';
        }
      }
      return;
    }

    if (this.chefWaypoints.length > 0) {
      const next = this.chefWaypoints[0];
      const dx = next.x - this.chefX;
      const dy = next.y - this.chefY;
      const dist = Math.hypot(dx, dy);

      const eq = this.save.equipment[this.rest.id];
      let speed = 295;
      if (this.save.accessories.includes('fast_shoes')) speed *= 1.3;
      if (this.hasTurboSkates()) speed *= 1.25;
      if (eq.fridgeLevel >= 2) speed *= 1.15;

      if (dist <= speed * dt) {
        this.chefX = next.x;
        this.chefY = next.y;
        this.chefWaypoints.shift();
        if (this.chefWaypoints.length === 0) {
          this.chefPose = 'idle';
          this.executeTargetAction();
          this.consumeQueuedTargetIfReady();
        }
      } else {
        this.chefX += (dx / dist) * speed * dt;
        this.chefY += (dy / dist) * speed * dt;
        if (Math.abs(dx) > 2) this.chefFacing = dx > 0 ? 1 : -1;
        this.chefPose = 'walking';
        if (this.hasTurboSkates()) {
          this.trailSpawnTimer -= dt;
          if (this.trailSpawnTimer <= 0) {
            this.trailSpawnTimer = 0.055;
            this.chefTrail.push({
              x: this.chefX,
              y: this.chefY - 6,
              life: 0,
              maxLife: 0.35,
              color: '#38BDF8'
            });
          }
        }
      }
    } else {
      if ((this.actionQueue.length > 0 || this.queuedTarget) && this.pendingTarget === null) {
        this.consumeQueuedTargetIfReady();
        return;
      }
      const anyBurning = this.stations.some((s) =>
        s.burners?.some((b) => b.state === 'burning')
      );
      if (this.chefCelebrationTimer > 0) {
        this.chefPose = 'celebrating';
      } else if (anyBurning) {
        this.chefPose = 'worried';
      } else {
        this.chefPose = 'idle';
      }
    }
  }

  private updateChefExpression(): void {
    const anyBurning = this.stations.some((s) =>
      s.burners?.some((b) => b.state === 'burning')
    );
    if (anyBurning) {
      this.chefExpression = 'scared';
    } else if (
      this.combo >= 2 ||
      this.chefCelebrationTimer > 0 ||
      this.chefPose === 'celebrating'
    ) {
      this.chefExpression = 'happy';
    } else if (
      this.chefPose === 'chopping' ||
      this.chefPose === 'stirring' ||
      this.chefPose === 'washing'
    ) {
      this.chefExpression = 'focused';
    } else {
      this.chefExpression = 'neutral';
    }
  }

  private executeTargetAction(): void {
    if (!this.pendingTarget) return;
    const target = this.pendingTarget;
    this.pendingTarget = null;

    if (target.kind === 'table') {
      this.interactWithTable(target.id);
      this.hintsDirty = true;
      return;
    }
    const st = this.stations.find((s) => s.bp.id === target.id);
    if (st) {
      interactWithStationSystem(this, st, target.burnerIndex);
      this.hintsDirty = true;
    }
  }

  private interactWithTable(tableId: string): void {
    const waitingCust = this.customers.find(
      (c) => c.tableId === tableId && c.state === 'waiting'
    );
    if (waitingCust) {
      const idx = this.holding.indexOf(waitingCust.order);
      if (idx !== -1) {
        this.holding.splice(idx, 1);
        this.chefPose = 'serving';
        this.chefActionTimer = 0.35;
        this.serveCustomer(waitingCust, false);
        return;
      }
      const hasWrongDish = this.holding.some((it) => Boolean(INGREDIENTS[it]?.isDish));
      if (hasWrongDish) {
        waitingCust.speechText =
          pickCustomerDialogue(waitingCust.animalId, 'wrongDish') ||
          'Ops, esse não é meu pedido!';
        waitingCust.speechTimer = 2.0;
        waitingCust.reactionKind = 'impatient';
        waitingCust.reactionTimer = 1.2;
        audio.tap();
        this.setFeedback(
          `${waitingCust.name} pediu ${INGREDIENTS[waitingCust.order]?.name}!`
        );
        return;
      }
      const cheered = cheerCustomerOnInteract(this, waitingCust);
      if (cheered) {
        this.setFeedback(
          `${waitingCust.name} sorriu! Pediu ${INGREDIENTS[waitingCust.order]?.name}.`
        );
      } else {
        this.setFeedback(`Esse cliente pediu ${INGREDIENTS[waitingCust.order]?.name}!`);
      }
      return;
    }

    if (this.dirtyTables.has(tableId)) {
      if (this.holding.length < this.getMaxCarry()) {
        this.dirtyTables.delete(tableId);
        this.dirtyStallTimer = 0;
        this.holding.push('dirty_plate');
        if (this.save.accessories.includes('express_cleaner')) {
          const tb = this.rest.tables.find((t) => t.id === tableId);
          if (tb) {
            this.spawnBurst('splash', tb.x, tb.y - 10, '#38BDF8', 5);
          }
        }
        if (!this.customers.some((c) => c.state === 'waiting' || c.state === 'entering')) {
          this.spawnTimer = Math.min(this.spawnTimer, 0.45);
        }
        audio.pick();
        this.setFeedback('Prato sujo recolhido! Leve para a pia.');
      } else {
        this.setFeedback('Mãos cheias! Apoie algo no balcão antes.');
      }
      return;
    }

    const eatingCust = this.customers.find(
      (c) => c.tableId === tableId && c.state === 'eating'
    );
    if (eatingCust && cheerCustomerOnInteract(this, eatingCust)) {
      this.setFeedback(`${eatingCust.name} está adorando a refeição!`);
    }
  }

  public serveCustomer(cust: CustomerEntity, byWaiter: boolean): void {
    const servedItem = cust.order;
    const recipe = RECIPES[servedItem];
    const eq = this.save.equipment[this.rest.id];
    const diff = this.forecast.difficultyMode;
    const activeCard = this.save.activeDailyCard || null;
    const basePrice = recipe ? recipe.price : 20;

    // Dish Mastery bonus (ONLY when prevCount >= 3 -> zero effect on fresh save!)
    const prevRecipeCount = this.save.recipeCounts[servedItem] || 0;
    const masteryTarget = recipe?.masteryTarget || 6;
    const isGoldMastery = prevRecipeCount >= masteryTarget * 2;
    let masteryMult = 1.0;
    if (isGoldMastery) {
      masteryMult = 1.25;
    } else if (prevRecipeCount >= masteryTarget) {
      masteryMult = 1.16;
    } else if (prevRecipeCount >= 3) {
      masteryMult = 1.08;
    }

    // Ponto Perfeito (+20% dish coin bonus on next delivery; +35% na Pizzaria)
    let perfectMult = 1.0;
    if (this.pendingPerfectBonuses > 0) {
      this.pendingPerfectBonuses--;
      perfectMult = this.rest.id === 'pizzeria' ? 1.35 : 1.2;
    }

    const patienceRatio = cust.patience / Math.max(1, cust.maxPatience);
    this.combo = Math.min(8, this.combo + 1);
    if (this.combo > this.maxComboReached) {
      this.maxComboReached = this.combo;
    }
    const baseComboTimer = this.save.accessories.includes('golden_tip_jar') ? 21 : 14;
    this.comboTimer = activeCard === 'combo_master' ? baseComboTimer - 1.5 : baseComboTimer;

    let earned = computeDishCoins(
      basePrice,
      this.rest.baseIncomeMultiplier,
      eq.fridgeLevel,
      this.forecast.isFestival,
      diff,
      Boolean(cust.isVip)
    );
    const networkPrestige = computeNetworkPrestigeBonus(this.save);
    const isFeaturedDishBonus =
      Boolean(this.forecast.featuredBonusActive) && servedItem === this.forecast.featuredDish;
    const featuredMult = isFeaturedDishBonus ? 1.25 : 1.0;
    const endlessWaveMult =
      this.forecast.shiftMode === 'endless' && this.endlessWave > 1
        ? 1 + Math.min(0.8, (this.endlessWave - 1) * 0.08)
        : 1.0;
    let dishBonusMult =
      masteryMult * perfectMult * networkPrestige.multiplier * featuredMult * endlessWaveMult;
    if (activeCard === 'combo_master' && this.combo >= 3) {
      dishBonusMult *= 1.25;
    }
    if (dishBonusMult !== 1.0) {
      earned = Math.max(1, Math.round(earned * dishBonusMult));
    }

    let tip = computeTipCoins({
      patienceRatio,
      combo: this.combo,
      difficultyMode: diff,
      isRegularSpecial: cust.isRegularSpecial,
      isVip: Boolean(cust.isVip),
      isOvertimeBonus: Boolean(cust.isOvertimeBonus),
      warmingLevel: eq.warmingLevel,
      byWaiter,
      waiterLevel: this.save.staff.waiter.level,
      hostHired: this.save.staff.host.hired,
      hostLevel: this.save.staff.host.level,
      hasGoldenTipJar: this.save.accessories.includes('golden_tip_jar')
    });
    let tipBonusMult = 1.0;
    const cozy = computeDecorationCozyBonus(this.save);
    if (cozy.tipPct > 0) tipBonusMult *= 1 + cozy.tipPct / 100;
    if (this.feverTimer > 0) tipBonusMult *= 1.35;
    if (activeCard === 'golden_tips' && patienceRatio > 0.65) tipBonusMult *= 1.35;
    if (activeCard === 'zen_saloon') tipBonusMult *= 0.95;
    if (tipBonusMult !== 1.0) {
      tip = Math.max(1, Math.round(tip * tipBonusMult));
    }

    if (this.rest.id === 'cafe' && this.combo >= 3) {
      tip += 2;
      this.addFloat(cust.x, cust.y - 63, 'Café em sequência +2', '#FDE68A');
    }

    this.dayCoins += earned;
    this.dayTips += tip;
    this.dishesServed++;
    if (cust.isOvertimeBonus) this.overtimeDishes++;
    this.save.recipeCounts[servedItem] = prevRecipeCount + 1;

    if (isGoldMastery) {
      this.spawnBurst('sparkle', cust.x, cust.y - 30, '#FACC15', 6);
      this.spawnBurst('glow', cust.x, cust.y - 26, '#FEF08A', 2);
    }

    if (this.forecast.shiftMode === 'endless') {
      const nextWave = Math.floor(this.dishesServed / 5) + 1;
      if (nextWave > this.endlessWave) {
        this.endlessWave = nextWave;
        const waveBonusPct = Math.min(80, (this.endlessWave - 1) * 8);
        this.addFloat(
          this.chefX,
          this.chefY - 58,
          `🌙 Onda ${this.endlessWave}! (+${waveBonusPct}%)`,
          '#C084FC'
        );
        this.spawnBurst('sparkle', this.chefX, this.chefY - 26, '#C084FC', 6);
        audio.comboMilestone();
      }
    }

    // Modo Febre ("Ritmo Quente") buildup & activation
    if (this.feverTimer <= 0) {
      const feverGain =
        (22 + Math.max(0, this.combo - 1) * 6) * (activeCard === 'sweet_rush' ? 1.35 : 1.0);
      this.feverMeter = Math.min(100, this.feverMeter + feverGain);
      if (this.feverMeter >= 100) {
        this.feverDuration = activeCard === 'sweet_rush' ? 8.5 : 10.0;
        this.feverTimer = this.feverDuration;
        this.feverMeter = 0;
        this.feverActivations++;
        audio.feverStart();
        this.addFloat(this.chefX, this.chefY - 64, '✨ RITMO QUENTE!', '#FACC15');
        this.spawnBurst('sparkle', this.chefX, this.chefY - 28, '#FACC15', 8);
      }
    }

    // Habilidade Ativa da Clara charge
    if (this.pet && !this.claraAbilityReady) {
      const claraThreshold = activeCard === 'clara_charm' ? 3 : 4;
      this.claraAbilityCharge = Math.min(claraThreshold, this.claraAbilityCharge + 1);
      if (this.claraAbilityCharge >= claraThreshold) {
        this.claraAbilityReady = true;
      }
    }

    if (
      this.save.accessories.includes('irresistible_aroma') &&
      this.combo >= 2 &&
      this.combo % 2 === 0
    ) {
      this.aromaWaves.push({
        x: cust.x,
        y: cust.y - 14,
        radius: 18,
        maxRadius: 240,
        life: 0,
        maxLife: 0.9
      });
      for (const other of this.customers) {
        if (other.state === 'waiting') {
          other.patience = Math.min(other.maxPatience, other.patience + other.maxPatience * 0.15);
          if (other.patience / Math.max(1, other.maxPatience) >= 0.35 && other.reactionKind === 'impatient') {
            other.reactionKind = undefined;
            other.reactionTimer = 0;
          }
        }
      }
      audio.aromaWave();
      this.spawnBurst('aroma', cust.x, cust.y - 24, '#F9A8D4', 6);
    }

    if (servedItem === 'dish_flambe_dessert' || servedItem === 'dish_creme_brulee') {
      audio.flambe();
      this.spawnBurst('glow', cust.x, cust.y - 28, '#FBBF24', 5);
    }

    if (this.combo >= 4) {
      audio.comboMilestone();
      this.triggerScreenShake(0.12, 2.2);
    }

    this.flyingCoins.push({
      x: cust.x,
      y: cust.y - 28,
      startX: cust.x,
      startY: cust.y - 28,
      targetX: 230,
      targetY: 26,
      progress: 0,
      duration: 0.65,
      amount: earned + tip
    });

    if (this.selectedGuideCustomerId === cust.id) {
      this.selectedGuideCustomerId = null;
    }

    if (!byWaiter) {
      this.chefCelebrationTimer = 0.7;
    }
    onDishServedPet(this.pet);

    audio.coin(this.combo);
    this.spawnCelebrationBurst(cust.x, cust.y - 34);
    this.addFloat(cust.x, cust.y - 45, `+${earned + tip}`, cust.isVip ? '#38BDF8' : '#FACC15');

    if (cust.secondOrder) {
      cust.order = cust.secondOrder;
      cust.secondOrder = undefined;
      cust.patience = Math.max(cust.patience, cust.maxPatience * 0.72);
      cust.speechText = 'Mais um, por favor!';
      cust.speechTimer = 1.9;
      cust.reactionKind = 'happy';
      cust.reactionTimer = 1.2;
      this.setFeedback(`1º prato entregue! +${earned} — ${cust.name} pediu a 2ª etapa!`);
      return;
    }

    if (cust.isVip) this.vipsServed++;

    const cp = this.save.customerProgress[cust.animalId];
    if (cp) cp.visits++;

    cust.state = 'eating';
    cust.eatTimer = 2.8;
    cust.reactionKind = 'happy';
    cust.reactionTimer = 1.6;
    cust.speechText = cust.isVip
      ? 'Sublime! ★'
      : cust.isRegularSpecial
        ? pickCustomerDialogue(cust.animalId, 'favoriteServed') || 'Meu favorito! ♥'
        : pickCustomerDialogue(cust.animalId, 'served') || 'Delícia! ♥';
    cust.speechTimer = 2.0;

    this.setFeedback(
      this.combo >= 3
        ? `Combo x${this.combo}! +${earned} (+${tip} gorjeta)`
        : cust.isVip
          ? `VIP atendido! +${earned} (+${tip} gorjeta)`
          : `Pedido entregue! +${earned} (+${tip} gorjeta)`
    );
  }

  private refreshStationHints(): void {
    refreshStationHintsSystem(this);
  }

  private spawnCelebrationBurst(x: number, y: number): void {
    const cel = this.save.chef.celebration;
    if (cel === 'neon_sparks') {
      const neon = ['#EC4899', '#06B6D4', '#A855F7', '#F472B6'];
      for (let i = 0; i < 8; i++) {
        this.spawnBurst('spark', x, y, neon[i % neon.length], 1);
      }
      this.spawnBurst('glow', x, y, '#06B6D4', 3);
      return;
    }
    if (cel === 'gold_flambe') {
      const gold = ['#FBBF24', '#F59E0B', '#FEF08A', '#FB7185'];
      for (let i = 0; i < 7; i++) {
        this.spawnBurst('glow', x, y, gold[i % gold.length], 1);
      }
      this.spawnBurst('sparkle', x, y, '#FACC15', 5);
      return;
    }
    if (cel === 'rainbow') {
      const rainbow = ['#EF4444', '#FB923C', '#FACC15', '#22C55E', '#38BDF8', '#A855F7', '#EC4899'];
      for (let i = 0; i < 6; i++) {
        this.spawnBurst('sparkle', x, y, rainbow[i % rainbow.length], 1);
      }
      for (let i = 0; i < 4; i++) {
        this.spawnBurst('heart', x, y, rainbow[(i * 2 + 1) % rainbow.length], 1);
      }
      for (let i = 0; i < 6; i++) {
        this.spawnBurst('confetti', x, y, rainbow[(i + 2) % rainbow.length], 1);
      }
      return;
    }
    if (cel === 'sparkles') {
      const palette = ['#FACC15', '#FEF08A', '#38BDF8'];
      for (let i = 0; i < 8; i++) {
        this.spawnBurst('sparkle', x, y, palette[i % palette.length], 1);
      }
      return;
    }
    if (cel === 'confetti') {
      const palette = ['#FACC15', '#EC4899', '#38BDF8', '#22C55E', '#FB923C'];
      for (let i = 0; i < 10; i++) {
        this.spawnBurst('confetti', x, y, palette[i % palette.length], 1);
      }
      return;
    }
    if (cel === 'sakura_petals_fx') {
      const petals = ['#F9A8D4', '#F472B6', '#FBCFE8', '#FDF2F8'];
      for (let i = 0; i < 8; i++) {
        this.spawnBurst('confetti', x, y, petals[i % petals.length], 1);
      }
      this.spawnBurst('glow', x, y, '#F472B6', 3);
      return;
    }
    if (cel === 'paw_stamps') {
      const goldPaws = ['#FACC15', '#F59E0B', '#FDE68A', '#D97706'];
      for (let i = 0; i < 6; i++) {
        this.spawnBurst('sparkle', x, y, goldPaws[i % goldPaws.length], 1);
      }
      this.spawnBurst('heart', x, y, '#F59E0B', 3);
      this.spawnBurst('glow', x, y, '#FEF08A', 2);
      return;
    }
    if (cel === 'bubble_pop') {
      const bubbles = ['#38BDF8', '#7DD3FC', '#A5F3FC', '#C4B5FD'];
      for (let i = 0; i < 6; i++) {
        this.spawnBurst('aroma', x, y, bubbles[i % bubbles.length], 1);
      }
      this.spawnBurst('splash', x, y, '#38BDF8', 4);
      this.spawnBurst('sparkle', x, y, '#E0F2FE', 3);
      return;
    }
    if (cel === 'star_halo') {
      const halo = ['#FACC15', '#FEF08A', '#FDE047', '#38BDF8', '#C084FC'];
      for (let i = 0; i < 6; i++) {
        this.spawnBurst('spark', x, y, halo[i % halo.length], 1);
      }
      this.spawnBurst('sparkle', x, y, '#FACC15', 5);
      this.spawnBurst('glow', x, y, '#FEF08A', 3);
      return;
    }
    this.spawnBurst('heart', x, y, '#EC4899', 5);
    this.spawnBurst('heart', x, y, '#FB7185', 2);
  }

  public spawnBurst(
    kind: Particle['kind'],
    x: number,
    y: number,
    color: string,
    count: number
  ): void {
    const actualCount = this.save.reducedMotion ? Math.max(1, Math.ceil(count * 0.5)) : count;
    let spawned = 0;
    for (const p of this.particles) {
      if (!p.active) {
        p.active = true;
        p.kind = kind;
        p.x = x + (Math.random() - 0.5) * 14;
        p.y = y + (Math.random() - 0.5) * 10;
        p.vx = (Math.random() - 0.5) * (kind === 'confetti' ? 95 : 60);
        p.vy = (kind === 'confetti' ? -45 : -25) - Math.random() * 45;
        p.life = 0;
        p.maxLife = kind === 'confetti' ? 0.65 + Math.random() * 0.35 : 0.45 + Math.random() * 0.35;
        p.size = kind === 'poof' ? 7 : kind === 'confetti' ? 6 : 5;
        p.color = color;
        spawned++;
        if (spawned >= actualCount) break;
      }
    }
  }

  public addFloat(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({ x, y, text, color, life: 0, maxLife: 1.1 });
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'confetti') {
        p.vy += 90 * dt;
      }
    }
    for (const r of this.tapRipples) {
      if (!r.active) continue;
      r.life += dt;
      if (r.life >= r.maxLife) {
        r.active = false;
      }
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.life += dt;
      f.y -= 28 * dt;
      if (f.life >= f.maxLife) this.floatingTexts.splice(i, 1);
    }
    for (let i = this.flyingCoins.length - 1; i >= 0; i--) {
      const fc = this.flyingCoins[i];
      fc.progress += dt / Math.max(0.1, fc.duration);
      if (fc.progress >= 1) {
        this.flyingCoins.splice(i, 1);
        continue;
      }
      const t = fc.progress;
      const ease = 1 - (1 - t) * (1 - t);
      const arcY = Math.sin(t * Math.PI) * -42;
      fc.x = fc.startX + (fc.targetX - fc.startX) * ease;
      fc.y = fc.startY + (fc.targetY - fc.startY) * ease + arcY;
    }
    for (let i = this.aromaWaves.length - 1; i >= 0; i--) {
      const w = this.aromaWaves[i];
      w.life += dt;
      if (w.life >= w.maxLife) {
        this.aromaWaves.splice(i, 1);
        continue;
      }
      w.radius = 18 + (w.maxRadius - 18) * (w.life / w.maxLife);
    }
    for (let i = this.chefTrail.length - 1; i >= 0; i--) {
      const tr = this.chefTrail[i];
      tr.life += dt;
      if (tr.life >= tr.maxLife) this.chefTrail.splice(i, 1);
    }
  }

  public setFeedback(msg: string): void {
    this.actionFeedback = msg;
    this.actionFeedbackTimer = 3.2;
  }

  private getTutorialHint(): string {
    if (this.lessonActive) return this.lessonTarget!.label;
    if (this.rest.id !== 'diner' || this.forecast.dayNumber > 1) {
      if (this.actionFeedbackTimer > 0) return this.actionFeedback;
      return this.save.controlMode === 'teleport'
        ? 'Teleporte: toque direto na próxima estação!'
        : 'Toque nos ingredientes, bancadas, balcão ou mesas!';
    }
    if (this.dishesServed >= 2) {
      return this.actionFeedbackTimer > 0
        ? this.actionFeedback
        : 'Ótimo ritmo! Sirva os pedidos ou apoie pratos no balcão.';
    }
    if (this.actionFeedbackTimer > 0 && this.actionFeedback) {
      return this.actionFeedback;
    }
    if (this.holding.length === 0) {
      return 'Toque em Alface, Tomate ou Batata para começar!';
    }
    const item = this.holding[0];
    if (item === 'raw_lettuce' || item === 'raw_tomato' || item === 'raw_potato') {
      return 'Agora toque na Bancada de Preparo no topo!';
    }
    if (item === 'prep_potato') {
      return 'Leve a batata cortada ao Fogão Principal!';
    }
    if (item === 'prep_lettuce' || item === 'prep_tomato') {
      return 'Coloque na Montagem e junte o outro vegetal!';
    }
    if (INGREDIENTS[item]?.isDish) {
      return 'Prato pronto! Sirva na mesa ou apoie no balcão!';
    }
    return this.actionFeedback;
  }

  public getDay1MicroGuide(): string {
    if (
      this.rest.id !== 'diner' ||
      this.forecast.dayNumber !== 1 ||
      this.forecast.shiftMode !== 'normal' ||
      this.dishesServed >= 2
    ) {
      return '';
    }
    if (this.holding.length === 0) {
      const readyCook = this.stations.find(
        (s) =>
          s.bp.type === 'cooking' &&
          s.burners?.some((b) => b.state === 'ready' || b.state === 'burning')
      );
      if (readyCook) return 'Pronto no Fogão! Toque para pegar';
      const readyPrep = this.stations.find(
        (s) => s.bp.type === 'prep' && s.prepSlots?.some((sl) => sl.state === 'done')
      );
      if (readyPrep) return 'Pronto no Preparo! Toque para pegar';
      const readyAssembly = this.stations.find(
        (s) => s.bp.type === 'assembly' && s.assemblyItems?.some((it) => INGREDIENTS[it]?.isDish)
      );
      if (readyAssembly) return 'Prato montado! Toque para pegar';

      const waitingCust = this.customers.find((c) => c.state === 'waiting');
      if (waitingCust?.order === 'dish_fries') {
        return '1. Toque na Batata (Despensa)';
      }
      const assembly = this.stations.find((s) => s.bp.type === 'assembly');
      if (assembly?.assemblyItems?.includes('prep_lettuce')) {
        return 'Pegue o Tomate para completar a Salada';
      }
      if (assembly?.assemblyItems?.includes('prep_tomato')) {
        return 'Pegue a Alface para completar a Salada';
      }
      return this.getTutorialHint();
    }
    const item = this.holding[0];
    if (item === 'raw_lettuce' || item === 'raw_tomato' || item === 'raw_potato') {
      return '2. Toque na Bancada de Preparo';
    }
    if (item === 'prep_potato') {
      return '3. Leve a Batata cortada ao Fogão';
    }
    if (item === 'prep_lettuce' || item === 'prep_tomato') {
      return '3. Coloque na Bancada de Montagem';
    }
    if (INGREDIENTS[item]?.isDish) {
      return '4. Sirva na mesa do cliente!';
    }
    return this.getTutorialHint();
  }

  private emitHud(force = false): void {
    const isEndless = this.forecast.shiftMode === 'endless';
    const timeLeft = isEndless
      ? Math.floor(this.timeElapsed)
      : Math.max(0, Math.ceil(DAY_DURATION - this.timeElapsed));
    const tutorialHint = this.getTutorialHint();
    const tutorialGuideText = this.getDay1MicroGuide();
    const isRush = this.isRushHour();
    const selectedGuide = this.getSelectedGuide();
    const kitchenItems = this.collectAvailableKitchenItems();
    const kitchenKey = kitchenItems.join(',');
    const guideKey = selectedGuide
      ? `${selectedGuide.customerId}:${selectedGuide.order}:${kitchenKey}`
      : kitchenKey;
    const maxCarry = this.getMaxCarry();
    const feverActive = this.feverTimer > 0;
    const feverTimeLeft = feverActive ? Number(this.feverTimer.toFixed(1)) : 0;
    const feverTimeKey = feverActive ? Math.ceil(this.feverTimer) : 0;
    const feverPct = feverActive
      ? Math.round((this.feverTimer / Math.max(1, this.feverDuration)) * 100)
      : Math.round(Math.max(0, Math.min(100, this.feverMeter)));
    const feverPctKey = feverActive ? Math.round(feverPct / 5) : feverPct;
    const hudKey = `${timeLeft}|${this.dayCoins}|${this.dayTips}|${this.dishesServed}|${this.combo}|${isRush ? 1 : 0}|${this.save.controlMode}|${this.forecast.difficultyMode}|${this.forecast.shiftEvent}|${this.forecast.shiftMode}|${this.endlessLives}|${this.endlessWave}|${this.isOvertimeBonus ? 1 : 0}|${this.overtimeDishes}|${maxCarry}|${feverActive ? 1 : 0}|${feverTimeKey}|${feverPctKey}|${this.holding.join(',')}|${tutorialHint}|${tutorialGuideText}|${guideKey}`;
    if (!force && hudKey === this.lastHudKey) return;
    this.lastHudKey = hudKey;

    this.onHudUpdate({
      timeLeft,
      totalTime: DAY_DURATION,
      dayCoins: this.dayCoins,
      dayTips: this.dayTips,
      dishesServed: this.dishesServed,
      expectedCustomers: this.forecast.expectedCustomers,
      combo: this.combo,
      holding: [...this.holding],
      tutorialHint,
      actionFeedback: this.actionFeedback,
      isRush,
      selectedGuide,
      kitchenItems,
      difficultyMode: this.forecast.difficultyMode,
      shiftEvent: this.forecast.shiftEvent,
      shiftEventTitle: this.forecast.shiftEventTitle,
      isOvertime: this.isOvertimeBonus,
      overtimeDishes: this.overtimeDishes,
      maxCarry,
      feverPct,
      feverActive,
      feverTimeLeft,
      shiftMode: this.forecast.shiftMode,
      endlessLives: this.endlessLives,
      endlessMaxLives: this.endlessMaxLives,
      endlessWave: this.endlessWave,
      tutorialGuideText
    });
  }

  public finishDay(): void {
    if (this.shiftEnded) return;
    this.shiftEnded = true;
    this.selectedGuideCustomerId = null;
    this.clearActionQueue();

    const isEndless = this.forecast.shiftMode === 'endless';
    const diff = this.forecast.difficultyMode;
    const isZeroDishShift = this.dishesServed === 0;
    const stars: 0 | 1 | 2 | 3 = isEndless
      ? isZeroDishShift
        ? 0
        : this.dishesServed >= 15
          ? 3
          : this.dishesServed >= 8
            ? 2
            : 1
      : calculateDayStars(
          this.dishesServed,
          this.forecast.expectedCustomers,
          this.customersLost,
          this.burntCount,
          diff
        );

    if (stars === 0 || this.dishesServed === 0) {
      audio.sad();
    } else {
      audio.victory();
    }

    const ch = this.forecast.challenge;
    let challengeCompleted = false;
    if (!isEndless) {
      if (ch.type === 'no_burn') challengeCompleted = this.burntCount === 0 && this.dishesServed >= 3;
      else if (ch.type === 'dishes_count') challengeCompleted = this.dishesServed >= ch.target;
      else if (ch.type === 'tips_target') challengeCompleted = this.dayTips >= ch.target;
    }

    const challengeBonus = challengeCompleted ? ch.bonusCoins : 0;
    const managerIncome = computeManagerIncome(this.save, isZeroDishShift);

    const difficultyBonus = isZeroDishShift
      ? 0
      : diff === 'extreme'
        ? Math.round((this.dayCoins + this.dayTips) * 0.35)
        : diff === 'hard'
          ? Math.round((this.dayCoins + this.dayTips) * 0.15)
          : 0;

    if (!isEndless) {
      if (!isZeroDishShift) {
        if (stars >= 2 && this.customersLost === 0) {
          this.save.perfectStreak = (this.save.perfectStreak || 0) + 1;
        } else if (this.customersLost > 0) {
          this.save.perfectStreak = 0;
        }
      } else if (this.customersLost > 0) {
        this.save.perfectStreak = 0;
      }
    }
    const currentStreak = this.save.perfectStreak || 0;
    const streakRate =
      !isEndless && !isZeroDishShift && currentStreak >= 2
        ? Math.min(0.32, (currentStreak - 1) * 0.08)
        : 0;
    const streakBonus =
      streakRate > 0 ? Math.round((this.dayCoins + this.dayTips) * streakRate) : 0;

    const totalCoinsEarned =
      this.dayCoins +
      this.dayTips +
      challengeBonus +
      managerIncome +
      difficultyBonus +
      streakBonus;
    const criticPrestigeBonus =
      !isEndless &&
      this.forecast.shiftEvent === 'critic_inspection' &&
      this.burntCount === 0 &&
      this.dishesServed >= 3
        ? 12
        : 0;
    const repEarned = isZeroDishShift
      ? 0
      : this.dishesServed * 3 +
        this.vipsServed * 4 +
        (challengeCompleted ? ch.bonusRep : 0) +
        (!isEndless && this.forecast.isFestival ? 8 : 0) +
        criticPrestigeBonus;

    this.save.coins += totalCoinsEarned;
    this.save.reputation += repEarned;
    this.save.totalDishesServed += this.dishesServed;
    this.save.totalTipsEarned += this.dayTips;
    this.save.vipsServedTotal = (this.save.vipsServedTotal || 0) + this.vipsServed;

    const completedShiftLegit =
      !isEndless &&
      !isZeroDishShift &&
      (this.timeElapsed >= DAY_DURATION || this.dishesServed >= this.forecast.expectedCustomers);
    if (!isZeroDishShift) {
      if (!isEndless) {
        this.save.daysCompleted += 1;
        if (completedShiftLegit) {
          if (diff === 'hard') {
            this.save.hardDaysCompleted = (this.save.hardDaysCompleted || 0) + 1;
          } else if (diff === 'extreme') {
            this.save.extremeDaysCompleted = (this.save.extremeDaysCompleted || 0) + 1;
          }
        }
        this.save.restaurantDays[this.rest.id] = (this.save.restaurantDays[this.rest.id] || 1) + 1;
        const starKey = `${this.rest.id}_${this.forecast.dayNumber}`;
        this.save.bestStars[starKey] = Math.max(this.save.bestStars[starKey] || 0, stars);
      }
      this.save.activeDailyCard = null;
    }

    // Track & persist personal records
    if (!this.save.records) {
      this.save.records = {
        bestCombo: 0,
        bestDayCoins: 0,
        bestDishesInDay: 0,
        bestEndlessDishes: 0,
        bestEndlessScore: 0,
        bestByRestaurant: {}
      };
    }
    const recs = this.save.records;
    const newRecordLabels: string[] = [];
    const restRec = recs.bestByRestaurant[this.rest.id] ?? {
      bestCoins: 0,
      bestDishes: 0,
      bestEndlessDishes: 0
    };
    let restRecChanged = false;

    const shiftBestCombo = Math.max(this.maxComboReached, this.combo);
    if (shiftBestCombo >= 2 && shiftBestCombo > recs.bestCombo) {
      const hadPrev = recs.bestCombo > 0;
      recs.bestCombo = shiftBestCombo;
      if (hadPrev) newRecordLabels.push(`Combo x${shiftBestCombo}`);
    }

    if (!isZeroDishShift) {
      if (totalCoinsEarned > recs.bestDayCoins) {
        const hadPrev = recs.bestDayCoins > 0;
        recs.bestDayCoins = totalCoinsEarned;
        if (hadPrev) newRecordLabels.push(`Faturamento: ${totalCoinsEarned} moedas`);
      }
      if (this.dishesServed > recs.bestDishesInDay) {
        const hadPrev = recs.bestDishesInDay > 0;
        recs.bestDishesInDay = this.dishesServed;
        if (hadPrev) newRecordLabels.push(`${this.dishesServed} pratos em um turno`);
      }
      if (totalCoinsEarned > restRec.bestCoins) {
        restRec.bestCoins = totalCoinsEarned;
        restRecChanged = true;
      }
      if (this.dishesServed > restRec.bestDishes) {
        restRec.bestDishes = this.dishesServed;
        restRecChanged = true;
      }
      if (isEndless) {
        const endlessScore = totalCoinsEarned + this.dishesServed * 10 + this.endlessWave * 25;
        if (this.dishesServed > recs.bestEndlessDishes) {
          recs.bestEndlessDishes = this.dishesServed;
          newRecordLabels.push(`Noite de Correria: ${this.dishesServed} pratos`);
        }
        if (endlessScore > recs.bestEndlessScore) {
          recs.bestEndlessScore = endlessScore;
        }
        if (this.dishesServed > restRec.bestEndlessDishes) {
          restRec.bestEndlessDishes = this.dishesServed;
          restRecChanged = true;
        }
      }
      if (restRecChanged) {
        recs.bestByRestaurant[this.rest.id] = restRec;
      }
    }

    const storyAdvances: DaySummaryResult['storyAdvances'] = [];
    for (const cDef of CUSTOMERS) {
      const cp = this.save.customerProgress[cDef.id];
      if (!cp) continue;
      while (cp.chapter < 3) {
        const nextChap = cDef.chapters[cp.chapter as 0 | 1 | 2];
        if (nextChap && cp.visits >= nextChap.thresholdVisits) {
          cp.chapter = (cp.chapter + 1) as 1 | 2 | 3;
          this.save.coins += nextChap.bonusCoins;
          if (
            nextChap.cosmeticUnlock &&
            !this.save.unlockedCosmetics.includes(nextChap.cosmeticUnlock)
          ) {
            this.save.unlockedCosmetics.push(nextChap.cosmeticUnlock);
          }
          storyAdvances.push({
            animalId: cDef.id,
            name: cDef.name,
            chapter: cp.chapter,
            rewardText: nextChap.rewardLabel
          });
        } else {
          break;
        }
      }
    }

    const newUnlocks: string[] = [];
    if (!isEndless && !isZeroDishShift) {
      const nextRecipes = getUnlockedRecipesForDay(
        this.rest.id,
        this.save.restaurantDays[this.rest.id]
      );
      const prevRecipes = getUnlockedRecipesForDay(this.rest.id, this.forecast.dayNumber);
      for (const r of nextRecipes) {
        if (!prevRecipes.some((p) => p.id === r.id)) {
          newUnlocks.push(`Nova receita: ${r.name}`);
        }
      }
    }

    this.onDayEnd({
      dayNumber: this.forecast.dayNumber,
      restaurantId: this.rest.id,
      stars,
      dishesServed: this.dishesServed,
      customersLost: this.customersLost,
      burntCount: this.burntCount,
      dishCoins: this.dayCoins,
      tipCoins: this.dayTips,
      challengeBonus,
      managerIncome,
      totalCoinsEarned,
      repEarned,
      difficultyMode: diff,
      overtimeDishes: this.overtimeDishes,
      vipsServed: this.vipsServed,
      difficultyBonus,
      challengeCompleted,
      storyAdvances,
      newUnlocks,
      perfectStreak: currentStreak,
      streakBonus,
      feverActivations: this.feverActivations,
      perfectCooks: this.perfectCooks,
      shiftMode: this.forecast.shiftMode,
      endlessWave: isEndless ? this.endlessWave : undefined,
      newRecordLabels
    });
  }
}

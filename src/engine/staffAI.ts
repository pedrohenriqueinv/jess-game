import {
  BurnerSlot,
  CustomerEntity,
  ItemId,
  Particle,
  RestaurantDef,
  RuntimeStation,
  SaveData,
  StaffEntity,
  StaffRole
} from '../core/types';
import { INGREDIENTS } from '../data/ingredients';
import { PREP_CONVERSIONS } from '../data/recipes';

const PASS_DOOR_X_KITCHEN = 516;
const PASS_DOOR_X_DINING = 414;
const PASS_DOOR_Y = 290;

export interface StaffSystemHost {
  save: SaveData;
  rest: RestaurantDef;
  stations: RuntimeStation[];
  customers: CustomerEntity[];
  staffEntities: StaffEntity[];
  dirtyTables: Set<string>;
  spawnTimer: number;
  hintsDirty: boolean;
  smartBellWarned: WeakSet<BurnerSlot>;
  getWarmingCapacity(): number;
  serveCustomer(cust: CustomerEntity, byWaiter: boolean): void;
  spawnBurst(kind: Particle['kind'], x: number, y: number, color: string, count: number): void;
  addFloat(x: number, y: number, text: string, color: string): void;
}

export function initStaffSystem(save: SaveData, stations: RuntimeStation[]): StaffEntity[] {
  const prepSt = stations.find((s) => s.bp.type === 'prep');
  const cookSt = stations.find((s) => s.bp.type === 'cooking');
  const sinkSt = stations.find((s) => s.bp.type === 'sink');

  const positions: Record<StaffRole, { x: number; y: number }> = {
    waiter: { x: 475, y: 290 },
    helper: prepSt ? { x: prepSt.bp.standX, y: prepSt.bp.standY } : { x: 602, y: 186 },
    dishwasher: sinkSt ? { x: sinkSt.bp.standX, y: sinkSt.bp.standY } : { x: 770, y: 374 },
    host: { x: 64, y: 270 },
    subchef: cookSt ? { x: cookSt.bp.standX, y: cookSt.bp.standY } : { x: 750, y: 262 },
    manager: { x: 0, y: 0 }
  };

  const result: StaffEntity[] = [];
  (['waiter', 'helper', 'dishwasher', 'host', 'subchef'] as StaffRole[]).forEach((role) => {
    const st = save.staff[role];
    if (st?.hired) {
      const p = positions[role];
      result.push({
        role,
        x: p.x,
        y: p.y,
        targetX: p.x,
        targetY: p.y,
        holding: null,
        actionTimer: 1.2,
        animPhase: Math.random() * 6,
        statusText: ''
      });
    }
  });
  return result;
}

function setStaffDestination(s: StaffEntity, tx: number, ty: number): void {
  s.targetX = tx;
  s.targetY = ty;
  const wps: { x: number; y: number }[] = [];
  const onDining = s.x < 460;
  const destDining = tx < 460;
  if (onDining !== destDining) {
    if (onDining) {
      wps.push({ x: PASS_DOOR_X_DINING, y: PASS_DOOR_Y });
      wps.push({ x: PASS_DOOR_X_KITCHEN, y: PASS_DOOR_Y });
    } else {
      wps.push({ x: PASS_DOOR_X_KITCHEN, y: PASS_DOOR_Y });
      wps.push({ x: PASS_DOOR_X_DINING, y: PASS_DOOR_Y });
    }
  }
  wps.push({ x: tx, y: ty });
  s.waypoints = wps;
}

function getValidHelperIngredient(save: SaveData, rest: RestaurantDef): ItemId | null {
  const saved = save.helperIngredient;
  if (
    saved &&
    PREP_CONVERSIONS[saved] &&
    rest.pantryItems.some((p) => p.itemId === saved)
  ) {
    return saved;
  }
  const fallback = rest.pantryItems.find((p) => Boolean(PREP_CONVERSIONS[p.itemId]));
  return fallback ? fallback.itemId : null;
}

export function updateStaffSystem(host: StaffSystemHost, dt: number): void {
  for (const s of host.staffEntities) {
    s.animPhase += dt * 5;
    const lvl = host.save.staff[s.role].level;

    const spd = (s.role === 'waiter' && lvl >= 2 ? 240 : 175) * (lvl === 3 ? 1.25 : 1);
    if (s.waypoints && s.waypoints.length > 0) {
      const next = s.waypoints[0];
      const dx = next.x - s.x;
      const dy = next.y - s.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= Math.max(6, spd * dt)) {
        s.x = next.x;
        s.y = next.y;
        s.waypoints.shift();
        if (s.waypoints.length > 0) continue;
      } else {
        s.x += (dx / dist) * spd * dt;
        s.y += (dy / dist) * spd * dt;
        continue;
      }
    } else {
      const dx = s.targetX - s.x;
      const dy = s.targetY - s.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 6) {
        s.x += (dx / dist) * spd * dt;
        s.y += (dy / dist) * spd * dt;
        continue;
      }
    }

    s.actionTimer -= dt;
    if (s.actionTimer > 0) continue;

    if (s.role === 'waiter') {
      const warming = host.stations.find((st) => st.bp.type === 'warming');
      const sink = host.stations.find((st) => st.bp.type === 'sink');

      if (s.task === 'deliver_dish' && s.holding) {
        const cust = host.customers.find(
          (c) => c.tableId === s.targetTableId && c.state === 'waiting' && c.order === s.holding
        );
        if (cust) {
          host.serveCustomer(cust, true);
          s.holding = null;
          s.targetTableId = undefined;
          s.task = 'idle';
          s.actionTimer = 0.5;
          host.hintsDirty = true;
          continue;
        }
        const altCust = host.customers.find((c) => c.state === 'waiting' && c.order === s.holding);
        if (altCust) {
          const altTb = host.rest.tables.find((t) => t.id === altCust.tableId);
          if (altTb) {
            s.targetTableId = altTb.id;
            setStaffDestination(s, altTb.standX, altTb.standY);
            s.actionTimer = 0.15;
            continue;
          }
        }
        s.targetTableId = undefined;
        s.task = 'idle';
        if (warming) {
          setStaffDestination(s, warming.bp.standX, warming.bp.standY);
        }
        s.actionTimer = 0.2;
        continue;
      }

      if (s.holding && s.holding !== 'dirty_plate') {
        const waitingNeed = host.customers.find((c) => c.state === 'waiting' && c.order === s.holding);
        if (waitingNeed) {
          const tb = host.rest.tables.find((t) => t.id === waitingNeed.tableId);
          if (tb) {
            s.targetTableId = tb.id;
            s.task = 'deliver_dish';
            setStaffDestination(s, tb.standX, tb.standY);
            s.actionTimer = 0.15;
            continue;
          }
        }
        if (warming?.warmingItems && warming.warmingItems.length < host.getWarmingCapacity()) {
          warming.warmingItems.push(s.holding);
          s.holding = null;
          s.task = 'idle';
          host.hintsDirty = true;
          s.actionTimer = 0.4;
          continue;
        }
        s.actionTimer = 0.5;
        continue;
      }

      if (s.task === 'pickup_dirty' && s.targetTableId) {
        if (host.dirtyTables.has(s.targetTableId)) {
          host.dirtyTables.delete(s.targetTableId);
          if (!host.customers.some((c) => c.state === 'waiting' || c.state === 'entering')) {
            host.spawnTimer = Math.min(host.spawnTimer, 1.4);
          }
          s.holding = 'dirty_plate';
          s.targetTableId = undefined;
          s.task = 'drop_dirty';
          if (sink) {
            setStaffDestination(s, sink.bp.standX, sink.bp.standY);
          }
          s.actionTimer = 0.25;
          host.hintsDirty = true;
          continue;
        }
        s.targetTableId = undefined;
        s.task = 'idle';
      }

      if (s.task === 'drop_dirty' && s.holding === 'dirty_plate') {
        if (sink) sink.dirtyCount = (sink.dirtyCount || 0) + 1;
        s.holding = null;
        s.task = 'idle';
        s.actionTimer = 0.45;
        host.hintsDirty = true;
        continue;
      }

      let handled = false;
      if (!s.holding && warming?.warmingItems && warming.warmingItems.length > 0) {
        let matchIdx = -1;
        let matchTbId: string | null = null;
        for (let i = 0; i < warming.warmingItems.length; i++) {
          const dId = warming.warmingItems[i];
          if (!INGREDIENTS[dId]?.isDish) continue;
          const cust = host.customers.find((c) => c.state === 'waiting' && c.order === dId);
          if (cust) {
            matchIdx = i;
            matchTbId = cust.tableId;
            break;
          }
        }
        if (matchIdx !== -1 && matchTbId) {
          const distToWarming = Math.hypot(warming.bp.standX - s.x, warming.bp.standY - s.y);
          if (distToWarming > 36 && s.task !== 'pickup_dish') {
            s.task = 'pickup_dish';
            setStaffDestination(s, warming.bp.standX, warming.bp.standY);
            s.actionTimer = 0.1;
            handled = true;
          } else {
            const tb = host.rest.tables.find((t) => t.id === matchTbId);
            if (tb) {
              const dId = warming.warmingItems.splice(matchIdx, 1)[0];
              s.holding = dId;
              s.targetTableId = tb.id;
              s.task = 'deliver_dish';
              setStaffDestination(s, tb.standX, tb.standY);
              s.actionTimer = 0.2;
              host.hintsDirty = true;
              handled = true;
            }
          }
        } else if (s.task === 'pickup_dish') {
          s.task = 'idle';
        }
      }

      if (!handled && !s.holding) {
        if (host.dirtyTables.size > 0) {
          const firstDirty = Array.from(host.dirtyTables)[0];
          const tb = host.rest.tables.find((t) => t.id === firstDirty);
          if (tb) {
            s.targetTableId = tb.id;
            s.task = 'pickup_dirty';
            setStaffDestination(s, tb.standX, tb.standY);
            s.actionTimer = 0.15;
          }
        } else {
          s.task = 'idle';
          if (Math.hypot(496 - s.x, 304 - s.y) > 12) {
            setStaffDestination(s, 496, 304);
          }
          s.actionTimer = 0.6;
        }
      }
    } else if (s.role === 'helper') {
      const prepSt = host.stations.find((st) => st.bp.type === 'prep');
      const helperItem = getValidHelperIngredient(host.save, host.rest);
      const conv = helperItem ? PREP_CONVERSIONS[helperItem] : undefined;
      if (prepSt?.prepSlots && helperItem && conv) {
        const empty = prepSt.prepSlots.find((sl) => sl.state === 'idle');
        if (empty) {
          empty.state = 'done';
          empty.inputItem = helperItem;
          empty.outputItem = conv.output;
          empty.progress = 1;
          host.hintsDirty = true;
          host.spawnBurst('sparkle', prepSt.bp.x + 30, prepSt.bp.y + 18, '#3BB54A', 3);
        }
      }
      s.actionTimer = lvl === 3 ? 4.2 : lvl === 2 ? 5.6 : 7.2;
    } else if (s.role === 'dishwasher') {
      const sink = host.stations.find((st) => st.bp.type === 'sink');
      if (sink && (sink.dirtyCount || 0) > 0) {
        const wash = Math.min(sink.dirtyCount!, lvl >= 2 ? 2 : 1);
        sink.dirtyCount! -= wash;
        host.hintsDirty = true;
        const ps = host.stations.find((st) => st.bp.type === 'plate_stack');
        if (ps) ps.cleanPlates = Math.min(12, (ps.cleanPlates || 0) + wash);
        host.spawnBurst('sparkle', sink.bp.x + 35, sink.bp.y + 20, '#38BDF8', 4);
      }
      s.actionTimer = lvl === 3 ? 2.2 : 3.5;
    } else if (s.role === 'subchef') {
      const cook = host.stations.find((st) => st.bp.type === 'cooking');
      const warming = host.stations.find((st) => st.bp.type === 'warming');
      if (cook?.burners) {
        const danger = cook.burners.find(
          (b) =>
            (b.state === 'burning' || (b.state === 'ready' && b.burnProgress > 0.3)) &&
            b.outputItem
        );
        if (danger && danger.outputItem) {
          const out = danger.outputItem;
          if (!INGREDIENTS[out]?.isDish) {
            danger.burnProgress = 0;
            danger.state = 'ready';
            host.smartBellWarned.delete(danger);
            host.hintsDirty = true;
            host.addFloat(cook.bp.x + 40, cook.bp.y, 'Salvo!', '#38BDF8');
          } else if (
            warming?.warmingItems &&
            warming.warmingItems.length < host.getWarmingCapacity()
          ) {
            warming.warmingItems.push(out);
            danger.state = 'idle';
            danger.inputItem = null;
            danger.outputItem = null;
            danger.progress = 0;
            danger.burnProgress = 0;
            host.smartBellWarned.delete(danger);
            host.hintsDirty = true;
            host.addFloat(cook.bp.x + 40, cook.bp.y, 'Salvo!', '#38BDF8');
          } else if (lvl >= 3) {
            danger.burnProgress = 0;
            danger.state = 'ready';
            host.smartBellWarned.delete(danger);
            host.hintsDirty = true;
          }
        }
      }
      s.actionTimer = lvl === 3 ? 0.65 : lvl === 2 ? 1.0 : 1.4;
    }
  }
}

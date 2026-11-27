import { audio } from '../core/audio';
import {
  BurnerSlot,
  ChefPose,
  DifficultyMode,
  ItemId,
  Particle,
  RestaurantDef,
  RuntimeStation,
  SaveData
} from '../core/types';
import { getBurnerPosition } from '../art/stationRenderer';
import { INGREDIENTS } from '../data/ingredients';
import {
  ASSEMBLY_RULES,
  COOK_CONVERSIONS,
  PREP_CONVERSIONS,
  RECIPES
} from '../data/recipes';

export interface PreSortedRule {
  inputs: ItemId[];
  sortedInputs: ItemId[];
  output: ItemId;
}

const PRE_SORTED_RULES: PreSortedRule[] = ASSEMBLY_RULES.map((r) => ({
  inputs: r.inputs,
  sortedInputs: [...r.inputs].sort(),
  output: r.output
}));

export function buildRestaurantAssemblyRules(rest: RestaurantDef): {
  byLenDesc: PreSortedRule[];
  byLenAsc: PreSortedRule[];
} {
  const needed = new Set<ItemId>(rest.recipes);
  let changed = true;
  while (changed) {
    changed = false;
    for (const [inItem, conv] of Object.entries(COOK_CONVERSIONS)) {
      if (conv && needed.has(conv.output) && !needed.has(inItem as ItemId)) {
        needed.add(inItem as ItemId);
        changed = true;
      }
    }
    for (const id of Array.from(needed)) {
      const rec = RECIPES[id];
      if (rec?.assemblyInputs) {
        for (const inp of rec.assemblyInputs) {
          if (!needed.has(inp)) {
            needed.add(inp);
            changed = true;
          }
        }
      }
    }
  }

  const scoped = PRE_SORTED_RULES.filter((r) => needed.has(r.output));
  return {
    byLenDesc: [...scoped].sort((a, b) => b.inputs.length - a.inputs.length),
    byLenAsc: [...scoped].sort((a, b) => a.inputs.length - b.inputs.length)
  };
}

export function isPlaceableOnCounter(item: ItemId): boolean {
  return item !== 'burnt_food' && item !== 'dirty_plate';
}

export function shortItemName(id: ItemId): string {
  const full = INGREDIENTS[id]?.name || id;
  const first = full.split(' ')[0];
  return full.length <= 13 ? full : first;
}

function matchSingleAssemblyStep(
  items: ItemId[],
  rulesDesc: PreSortedRule[]
): { output: ItemId; remaining: ItemId[] } | null {
  if (items.length < 2) return null;

  const sorted = [...items].sort();
  for (const rule of rulesDesc) {
    if (rule.sortedInputs.length !== sorted.length) continue;
    let eq = true;
    for (let i = 0; i < sorted.length; i++) {
      if (rule.sortedInputs[i] !== sorted[i]) {
        eq = false;
        break;
      }
    }
    if (eq) {
      return { output: rule.output, remaining: [] };
    }
  }

  if (items.length >= 3) {
    for (const rule of rulesDesc) {
      if (rule.inputs.length >= items.length) continue;
      const pool = [...items];
      let allFound = true;
      for (const req of rule.inputs) {
        const idx = pool.indexOf(req);
        if (idx === -1) {
          allFound = false;
          break;
        }
        pool.splice(idx, 1);
      }
      if (allFound) {
        return { output: rule.output, remaining: pool };
      }
    }
  }

  return null;
}

export function matchAssembly(
  items: ItemId[],
  rulesDesc: PreSortedRule[]
): { output: ItemId; remaining: ItemId[] } | null {
  let pool = [...items];
  let lastOutput: ItemId | null = null;
  let safety = 0;

  while (pool.length >= 2 && safety++ < 6) {
    const step = matchSingleAssemblyStep(pool, rulesDesc);
    if (!step) break;
    lastOutput = step.output;
    pool = [...step.remaining, step.output];
  }

  if (!lastOutput) return null;
  const outIdx = pool.lastIndexOf(lastOutput);
  if (outIdx !== -1) pool.splice(outIdx, 1);
  return { output: lastOutput, remaining: pool };
}

export function isPartialAssembly(items: ItemId[], rulesDesc: PreSortedRule[]): boolean {
  if (items.length === 0) return false;
  for (const rule of rulesDesc) {
    if (rule.inputs.length <= items.length) continue;
    const pool = [...rule.inputs];
    let ok = true;
    for (const it of items) {
      const idx = pool.indexOf(it);
      if (idx === -1) {
        ok = false;
        break;
      }
      pool.splice(idx, 1);
    }
    if (ok) return true;
  }
  return false;
}

export function findNextNeededForAssembly(
  items: ItemId[],
  rulesAsc: PreSortedRule[]
): ItemId | null {
  for (const rule of rulesAsc) {
    if (rule.inputs.length <= items.length) continue;
    const missing = [...rule.inputs];
    let matchesAll = true;
    for (const it of items) {
      const idx = missing.indexOf(it);
      if (idx === -1) {
        matchesAll = false;
        break;
      }
      missing.splice(idx, 1);
    }
    if (matchesAll && missing.length > 0) {
      return missing[0];
    }
  }
  return null;
}

export interface StationSystemHost {
  save: SaveData;
  rest: RestaurantDef;
  stations: RuntimeStation[];
  holding: ItemId[];
  chefPose: ChefPose;
  chefActionTimer: number;
  burntCount: number;
  combo: number;
  comboTimer: number;
  burnAlertCooldown: number;
  hintsDirty: boolean;
  difficultyMode: DifficultyMode;
  feverTimer: number;
  perfectCooks: number;
  restRulesDesc: PreSortedRule[];
  restRulesAsc: PreSortedRule[];
  smartBellWarned: WeakSet<BurnerSlot>;
  getMaxCarry(): number;
  getWarmingCapacity(): number;
  hasSmartBell(): boolean;
  setFeedback(msg: string): void;
  triggerScreenShake(duration: number, intensity: number): void;
  spawnBurst(kind: Particle['kind'], x: number, y: number, color: string, count: number): void;
  addFloat(x: number, y: number, text: string, color: string): void;
  onPerfectCook(x: number, y: number): void;
}

export function refreshStationHintsSystem(host: StationSystemHost): void {
  const maxCarry = host.getMaxCarry();
  const warmingCap = host.getWarmingCapacity();

  for (const st of host.stations) {
    const { bp } = st;

    if (bp.type === 'assembly') {
      const items = st.assemblyItems || [];
      const dishOnBoard = items.find((it) => INGREDIENTS[it]?.isDish);

      if (items.length > 0) {
        const heldCompleter = host.holding.find(
          (h) => isPlaceableOnCounter(h) && Boolean(matchAssembly([...items, h], host.restRulesDesc))
        );
        if (heldCompleter) {
          st.actionHint = `Juntar ${shortItemName(heldCompleter)}`;
          continue;
        }

        if (items.length === 1 && dishOnBoard) {
          st.actionHint = `Pegar ${shortItemName(dishOnBoard)}`;
          continue;
        }

        const nextNeeded = findNextNeededForAssembly(items, host.restRulesAsc);
        if (nextNeeded) {
          st.actionHint = `Juntar ${shortItemName(nextNeeded)}`;
        } else if (host.holding.length === 0) {
          st.actionHint = `Pegar ${shortItemName(items[items.length - 1])}`;
        } else if (items.length < 3) {
          st.actionHint = 'Apoiar Prato';
        } else {
          st.actionHint = 'Montagem cheia';
        }
      } else {
        if (host.holding.some((h) => INGREDIENTS[h]?.isDish)) {
          st.actionHint = 'Apoiar Prato';
        } else if (host.holding.some((h) => isPlaceableOnCounter(h))) {
          st.actionHint = 'Montar / Apoiar';
        } else {
          st.actionHint = '';
        }
      }
    } else if (bp.type === 'warming') {
      const wItems = st.warmingItems || [];
      if (host.holding.some((h) => isPlaceableOnCounter(h)) && wItems.length < warmingCap) {
        st.actionHint = host.holding.some((h) => INGREDIENTS[h]?.isDish)
          ? 'Apoiar Prato'
          : 'Apoiar no Balcão';
      } else if (wItems.length > 0 && host.holding.length < maxCarry) {
        const dish = wItems.find((it) => INGREDIENTS[it]?.isDish) || wItems[0];
        st.actionHint = `Pegar ${shortItemName(dish)}`;
      } else {
        st.actionHint = '';
      }
    } else if (bp.type === 'sink') {
      if (host.holding.includes('dirty_plate')) {
        st.actionHint = 'Colocar Prato';
      } else if ((st.dirtyCount || 0) > 0) {
        st.actionHint = 'Lavar Louça';
      } else {
        st.actionHint = '';
      }
    } else if (bp.type === 'cooking') {
      const burners = st.burners || [];
      if (burners.some((b) => b.state === 'burning')) {
        st.actionHint = 'Retirar Já!';
      } else if (burners.some((b) => b.state === 'ready') && host.holding.length < maxCarry) {
        st.actionHint = 'Pegar Pronto';
      } else if (
        burners.some((b) => b.state === 'idle') &&
        host.holding.some((it) => Boolean(COOK_CONVERSIONS[it]))
      ) {
        st.actionHint = 'Cozinhar';
      } else {
        st.actionHint = '';
      }
    } else if (bp.type === 'prep') {
      const slots = st.prepSlots || [];
      if (slots.some((s) => s.state === 'done') && host.holding.length < maxCarry) {
        st.actionHint = 'Pegar Preparado';
      } else if (
        slots.some((s) => s.state === 'idle') &&
        host.holding.some((it) => Boolean(PREP_CONVERSIONS[it]))
      ) {
        st.actionHint = 'Picar / Preparar';
      } else {
        st.actionHint = '';
      }
    }
  }
}

export function updateStationsSystem(host: StationSystemHost, dt: number): void {
  const eq = host.save.equipment[host.rest.id];
  const smartBell = host.hasSmartBell();
  const feverActive = host.feverTimer > 0;
  const feverSpeedMult = feverActive ? 1.45 : 1.0;

  for (const st of host.stations) {
    if (st.highlightTimer > 0) st.highlightTimer -= dt;

    if (st.prepSlots) {
      for (const slot of st.prepSlots) {
        if (slot.state === 'prepping') {
          slot.progress += (dt * feverSpeedMult) / Math.max(0.4, slot.duration);
          if (slot.progress >= 1) {
            slot.progress = 1;
            slot.state = 'done';
            host.hintsDirty = true;
            audio.readyBell(smartBell);
            host.spawnBurst('sparkle', st.bp.x + st.bp.w / 2, st.bp.y + 18, '#3BB54A', 5);
          }
        }
      }
    }

    if (st.burners) {
      const subchefBoost = host.save.staff.subchef.hired
        ? host.save.staff.subchef.level >= 3
          ? 1.3
          : host.save.staff.subchef.level >= 2
            ? 1.15
            : 1.0
        : 1.0;
      const count = Math.max(1, st.burners.length);

      for (let i = 0; i < st.burners.length; i++) {
        const b = st.burners[i];
        const bPos = getBurnerPosition(st.bp, count, i, host.rest.id, eq);

        if (b.state === 'cooking') {
          b.progress += (dt * subchefBoost * feverSpeedMult) / Math.max(1, b.cookDuration);
          if (Math.random() < dt * (host.rest.id === 'steakhouse' ? 3.5 : 2.0)) {
            host.spawnBurst(
              host.rest.id === 'steakhouse' && Math.random() < 0.45 ? 'spark' : 'steam',
              bPos.x,
              bPos.y - 10,
              host.rest.id === 'steakhouse' ? '#FB923C' : '#F8FAFC',
              1
            );
          }
          if (b.progress >= 1) {
            b.progress = 1;
            b.state = 'ready';
            b.burnProgress = 0;
            host.smartBellWarned.delete(b);
            host.hintsDirty = true;
            audio.readyBell(smartBell);
            host.spawnBurst('sparkle', bPos.x, bPos.y - 6, '#FACC15', smartBell ? 8 : 6);
          }
        } else if (b.state === 'ready') {
          if (!feverActive) {
            b.burnProgress += dt / Math.max(2, b.burnDuration);
          }
          if (Math.random() < dt * 1.4) {
            host.spawnBurst('steam', bPos.x, bPos.y - 12, '#FEF3C7', 1);
          }
          if (smartBell && b.burnProgress >= 0.32 && !host.smartBellWarned.has(b)) {
            host.smartBellWarned.add(b);
            audio.burnWarn(true);
            host.spawnBurst('sparkle', bPos.x, bPos.y - 10, '#F59E0B', 4);
          }
          if (b.burnProgress >= 0.55) {
            b.state = 'burning';
            host.hintsDirty = true;
            if (host.burnAlertCooldown <= 0) {
              audio.burnWarn(smartBell);
              host.burnAlertCooldown = smartBell ? 1.35 : 1.8;
            }
          }
        } else if (b.state === 'burning') {
          if (!feverActive) {
            b.burnProgress += dt / Math.max(2, b.burnDuration);
          }
          if (Math.random() < dt * 4) {
            host.spawnBurst('smoke', bPos.x, bPos.y - 10, '#4B5563', 1);
          }
          if (b.burnProgress >= 1) {
            b.state = 'idle';
            b.inputItem = null;
            b.outputItem = null;
            b.progress = 0;
            b.burnProgress = 0;
            host.smartBellWarned.delete(b);
            host.hintsDirty = true;
            host.burntCount++;
            if (host.difficultyMode === 'extreme') {
              host.combo = 0;
              host.comboTimer = 0;
            }
            host.triggerScreenShake(0.22, 4.5);
            audio.trash();
            host.addFloat(bPos.x, bPos.y - 14, 'Queimou!', '#EF4444');
            host.setFeedback('Ops! Um prato queimou no fogão!');
          }
        }

        b.perfectWindow = b.state === 'ready' && b.burnProgress * b.burnDuration <= 1.35;
      }
    }

    // Auto-dishwasher level 3 (or Express Cleaner accessory 2x speed)
    if (st.bp.type === 'sink' && (st.dirtyCount || 0) > 0) {
      const hasExpress = host.save.accessories.includes('express_cleaner');
      if (eq.sinkLevel >= 3 || hasExpress) {
        const rate = eq.sinkLevel >= 3 ? (hasExpress ? 0.96 : 0.48) : 0.35;
        st.washProgress = (st.washProgress || 0) + dt * rate;
        if (st.washProgress >= 1) {
          st.washProgress = 0;
          st.dirtyCount!--;
          host.hintsDirty = true;
          const ps = host.stations.find((s) => s.bp.type === 'plate_stack');
          if (ps) ps.cleanPlates = Math.min(12, (ps.cleanPlates || 0) + 1);
          host.spawnBurst('splash', st.bp.x + st.bp.w / 2, st.bp.y + 18, '#38BDF8', 3);
        }
      }
    }
  }
}

export function interactWithStationSystem(
  host: StationSystemHost,
  st: RuntimeStation,
  preferredBurnerIdx?: number
): void {
  const bp = st.bp;
  const eq = host.save.equipment[host.rest.id];
  const maxCarry = host.getMaxCarry();

  switch (bp.type) {
    case 'ingredient': {
      if (!bp.itemId) return;
      if (host.holding.length >= maxCarry) {
        host.setFeedback('Mãos cheias! Apoie no balcão ou entregue algo antes.');
        return;
      }
      host.holding.push(bp.itemId);
      audio.pick();
      host.setFeedback(`Pegou ${INGREDIENTS[bp.itemId].name}.`);
      break;
    }

    case 'prep': {
      const slots = st.prepSlots || [];
      const doneSlot = slots.find((s) => s.state === 'done' && s.outputItem);
      if (doneSlot && host.holding.length < maxCarry) {
        host.holding.push(doneSlot.outputItem!);
        doneSlot.state = 'idle';
        doneSlot.inputItem = null;
        doneSlot.outputItem = null;
        doneSlot.progress = 0;
        audio.pick();
        host.setFeedback('Ingrediente preparado!');
        return;
      }
      const idleSlot = slots.find((s) => s.state === 'idle');
      const heldIdx = host.holding.findIndex((it) => PREP_CONVERSIONS[it]);
      if (idleSlot && heldIdx !== -1) {
        const item = host.holding.splice(heldIdx, 1)[0];
        const conv = PREP_CONVERSIONS[item]!;
        const diffPrepMult = host.difficultyMode === 'cozy' ? 0.85 : 1.0;
        const speedMult =
          (eq.prepLevel === 3 && eq.prepSpec === 'fast_cut' ? 0.52 : 1.0) * diffPrepMult;
        idleSlot.state = 'prepping';
        idleSlot.inputItem = item;
        idleSlot.outputItem = conv.output;
        idleSlot.progress = 0;
        idleSlot.duration = conv.duration * speedMult;
        host.chefPose = 'chopping';
        host.chefActionTimer = 0.55;
        audio.chop();
        host.setFeedback(`Preparando ${INGREDIENTS[item].name}...`);
        return;
      }
      if (slots.some((s) => s.state === 'prepping')) {
        host.setFeedback('Cortando... aguarde um instante!');
      } else {
        const item = host.holding[0];
        host.setFeedback(
          item && COOK_CONVERSIONS[item]
            ? 'Já está cortado. Leve ao fogão.'
            : item && INGREDIENTS[item]?.isDish
              ? 'Prato pronto. Sirva na mesa ou apoie no balcão.'
              : 'Pegue um ingrediente cru na despensa.'
        );
      }
      break;
    }

    case 'cooking': {
      const burners = st.burners || [];
      const cookIdx = host.holding.findIndex((it) => COOK_CONVERSIONS[it]);

      const collectBurner = (b: BurnerSlot): void => {
        const wasPerfect = Boolean(b.perfectWindow && b.state === 'ready');
        host.holding.push(b.outputItem!);
        b.state = 'idle';
        b.inputItem = null;
        b.outputItem = null;
        b.progress = 0;
        b.burnProgress = 0;
        b.perfectWindow = false;
        if (wasPerfect) {
          const bPos = getBurnerPosition(
            st.bp,
            Math.max(1, burners.length),
            b.index,
            host.rest.id,
            eq
          );
          host.onPerfectCook(bPos.x, bPos.y);
          host.setFeedback(
            host.rest.id === 'pizzeria'
              ? 'Forno no ponto! +35% na entrega.'
              : 'Ponto perfeito! +20% na próxima entrega.'
          );
        } else {
          audio.pick();
          host.setFeedback('Retirado do fogo no ponto!');
        }
      };

      const startCookingOn = (b: BurnerSlot, heldIdx: number): void => {
        const item = host.holding.splice(heldIdx, 1)[0];
        const conv = COOK_CONVERSIONS[item]!;
        const diff = host.difficultyMode;
        let cookMult =
          diff === 'extreme' ? 0.78 : diff === 'hard' ? 0.85 : diff === 'cozy' ? 0.88 : 1.0;
        let burnMult =
          diff === 'cozy' ? 3.2 : diff === 'hard' ? 0.72 : diff === 'extreme' ? 0.62 : 1.65;
        if (eq.cookingLevel === 3) {
          if (eq.cookingSpec === 'griddle' || eq.cookingSpec === 'turbo_oven') cookMult *= 0.65;
          if (eq.cookingSpec === 'precision' || eq.cookingSpec === 'thermal_oven') burnMult *= 2.2;
        }
        if (host.hasSmartBell()) burnMult *= 1.2;
        if (host.save.accessories.includes('anti_burn_seal')) burnMult *= 1.45;
        if (host.save.activeDailyCard === 'turbo_grill') {
          cookMult *= 0.7;
          burnMult *= 0.85;
        }

        b.state = 'cooking';
        b.inputItem = item;
        b.outputItem = conv.output;
        b.progress = 0;
        b.burnProgress = 0;
        b.cookDuration = conv.duration * cookMult;
        b.burnDuration = conv.burnTime * burnMult;
        b.perfectWindow = false;
        host.smartBellWarned.delete(b);
        host.chefPose = 'stirring';
        host.chefActionTimer = 0.45;
        audio.sizzle();
        host.setFeedback(`Cozinhando ${INGREDIENTS[conv.output].name}...`);
      };

      if (
        preferredBurnerIdx !== undefined &&
        preferredBurnerIdx >= 0 &&
        preferredBurnerIdx < burners.length
      ) {
        const tapped = burners[preferredBurnerIdx];
        if (
          (tapped.state === 'burning' || tapped.state === 'ready') &&
          tapped.outputItem &&
          host.holding.length < maxCarry
        ) {
          collectBurner(tapped);
          return;
        }
        if (tapped.state === 'idle' && cookIdx !== -1) {
          startCookingOn(tapped, cookIdx);
          return;
        }
      }

      const urgent =
        burners.find((b) => b.state === 'burning' && b.outputItem) ||
        burners.find((b) => b.state === 'ready' && b.outputItem);
      if (urgent && host.holding.length < maxCarry) {
        collectBurner(urgent);
        return;
      }

      const idleBurner = burners.find((b) => b.state === 'idle');
      if (idleBurner && cookIdx !== -1) {
        startCookingOn(idleBurner, cookIdx);
        return;
      }

      if (urgent && host.holding.length >= maxCarry) {
        host.setFeedback('Mãos cheias! Apoie algo no balcão antes de retirar do fogão.');
      } else if (burners.every((b) => b.state === 'cooking')) {
        host.setFeedback('Todas as bocas estão cozinhando — aguarde ficar pronto!');
      } else {
        host.setFeedback('Traga algo preparado para cozinhar aqui.');
      }
      break;
    }

    case 'assembly': {
      const items = st.assemblyItems || [];

      if (host.holding.length === 0) {
        if (items.length === 0) {
          host.setFeedback('Coloque ingredientes ou apoie um prato aqui.');
          return;
        }
        const dishIdx = items.findIndex((it) => INGREDIENTS[it]?.isDish);
        const pickIdx = dishIdx !== -1 ? dishIdx : items.length - 1;
        const picked = items.splice(pickIdx, 1)[0];
        st.assemblyItems = items;
        host.holding.push(picked);
        audio.pick();
        host.setFeedback(`Pegou ${INGREDIENTS[picked].name} da montagem.`);
        return;
      }

      const existingMatch = matchAssembly(items, host.restRulesDesc);
      if (existingMatch && host.holding.length < maxCarry) {
        st.assemblyItems = existingMatch.remaining;
        host.holding.push(existingMatch.output);
        audio.readyBell();
        host.spawnBurst('sparkle', bp.x + bp.w / 2, bp.y + 18, '#FACC15', 7);
        host.setFeedback(`Montou ${INGREDIENTS[existingMatch.output].name}!`);
        return;
      }

      const placeableIndices = host.holding
        .map((it, idx) => ({ it, idx }))
        .filter(({ it }) => isPlaceableOnCounter(it));

      if (placeableIndices.length === 0) {
        if (host.holding.includes('burnt_food')) {
          host.setFeedback('Comida queimada vai na Lixeira!');
        } else if (host.holding.includes('dirty_plate')) {
          host.setFeedback('Leve o prato sujo para a Pia!');
        }
        return;
      }

      let chosenIdx = -1;
      let chosenCompletes = false;
      for (const cand of placeableIndices) {
        if (matchAssembly([...items, cand.it], host.restRulesDesc)) {
          chosenIdx = cand.idx;
          chosenCompletes = true;
          break;
        }
      }
      if (chosenIdx === -1) {
        for (const cand of placeableIndices) {
          if (isPartialAssembly([...items, cand.it], host.restRulesDesc)) {
            chosenIdx = cand.idx;
            break;
          }
        }
      }

      if (
        chosenIdx === -1 &&
        items.length === 1 &&
        INGREDIENTS[items[0]]?.isDish &&
        host.holding.length < maxCarry &&
        host.holding.every((h) => Boolean(INGREDIENTS[h]?.isDish))
      ) {
        const picked = items.pop()!;
        st.assemblyItems = items;
        host.holding.push(picked);
        audio.pick();
        host.setFeedback(`Pegou ${INGREDIENTS[picked].name} da montagem.`);
        return;
      }

      if (chosenIdx === -1) {
        chosenIdx = placeableIndices[0].idx;
      }

      if (items.length < 3 || chosenCompletes) {
        const placed = host.holding.splice(chosenIdx, 1)[0];
        items.push(placed);
        st.assemblyItems = items;

        const matched = matchAssembly(items, host.restRulesDesc);
        if (matched) {
          if (matched.output === 'dish_flambe_dessert') {
            audio.flambe();
            host.spawnBurst('glow', bp.x + bp.w / 2, bp.y + 16, '#FBBF24', 6);
          } else {
            audio.readyBell();
          }
          host.spawnBurst('sparkle', bp.x + bp.w / 2, bp.y + 18, '#FACC15', 7);
          if (host.holding.length < maxCarry) {
            st.assemblyItems = matched.remaining;
            host.holding.unshift(matched.output);
            host.setFeedback(`${INGREDIENTS[matched.output].name} montado na hora!`);
          } else {
            st.assemblyItems = [...matched.remaining, matched.output];
            host.setFeedback(`${INGREDIENTS[matched.output].name} pronto na montagem! Toque para pegar.`);
          }
        } else {
          audio.pick();
          if (items.length === 1 && INGREDIENTS[placed]?.isDish) {
            host.setFeedback(`${INGREDIENTS[placed].name} apoiado na montagem.`);
          } else {
            host.setFeedback(`Na montagem: ${items.map((i) => INGREDIENTS[i].name).join(' + ')}`);
          }
        }
        return;
      }

      if (host.holding.length < maxCarry) {
        const dishIdx = items.findIndex((it) => INGREDIENTS[it]?.isDish);
        const pickIdx = dishIdx !== -1 ? dishIdx : items.length - 1;
        const picked = items.splice(pickIdx, 1)[0];
        st.assemblyItems = items;
        host.holding.push(picked);
        audio.pick();
        host.setFeedback(`Pegou ${INGREDIENTS[picked].name} da montagem.`);
      } else {
        host.setFeedback('Montagem cheia (máx. 3 itens)! Apoie algo no Balcão de Retirada.');
      }
      break;
    }

    case 'warming': {
      const wItems = st.warmingItems || [];
      const cap = host.getWarmingCapacity();

      let placeIdx = host.holding.findIndex((it) => INGREDIENTS[it]?.isDish);
      if (placeIdx === -1) {
        placeIdx = host.holding.findIndex((it) => isPlaceableOnCounter(it));
      }

      if (placeIdx !== -1 && wItems.length < cap) {
        const item = host.holding.splice(placeIdx, 1)[0];
        wItems.push(item);
        st.warmingItems = wItems;
        audio.pick();
        if (INGREDIENTS[item]?.isDish) {
          host.setFeedback(
            host.save.staff.waiter.hired
              ? `${INGREDIENTS[item].name} no balcão — Bento já vai servir!`
              : `${INGREDIENTS[item].name} guardado no balcão!`
          );
        } else {
          host.setFeedback(`${INGREDIENTS[item].name} apoiado no balcão.`);
        }
        return;
      }

      if (wItems.length > 0 && host.holding.length < maxCarry) {
        const dishIdx = wItems.findIndex((it) => INGREDIENTS[it]?.isDish);
        const pickIdx = dishIdx !== -1 ? dishIdx : 0;
        const picked = wItems.splice(pickIdx, 1)[0];
        st.warmingItems = wItems;
        host.holding.push(picked);
        audio.pick();
        host.setFeedback(`Pegou ${INGREDIENTS[picked].name} do balcão.`);
        return;
      }

      if (host.holding.includes('burnt_food')) {
        host.setFeedback('Comida queimada vai na Lixeira!');
      } else if (host.holding.includes('dirty_plate')) {
        host.setFeedback('Prato sujo vai na Pia!');
      } else if (wItems.length >= cap) {
        host.setFeedback('Balcão cheio! Sirva ou libere espaço antes.');
      } else {
        host.setFeedback('Toque segurando qualquer prato ou ingrediente para apoiar aqui!');
      }
      break;
    }

    case 'sink': {
      const dirtyIdx = host.holding.indexOf('dirty_plate');
      if (dirtyIdx !== -1) {
        host.holding.splice(dirtyIdx, 1);
        st.dirtyCount = (st.dirtyCount || 0) + 1;
        audio.pick();
        host.setFeedback('Prato colocado na pia! Toque novamente para lavar.');
        return;
      }
      if ((st.dirtyCount || 0) > 0) {
        const hasExpress = host.save.accessories.includes('express_cleaner');
        const countToWash = eq.sinkLevel >= 2 || hasExpress ? st.dirtyCount! : 1;
        st.dirtyCount! -= countToWash;
        const ps = host.stations.find((s) => s.bp.type === 'plate_stack');
        if (ps) ps.cleanPlates = Math.min(12, (ps.cleanPlates || 0) + countToWash);
        host.chefPose = 'washing';
        host.chefActionTimer = 0.4;
        audio.chop();
        host.spawnBurst('splash', bp.x + bp.w / 2, bp.y + 20, '#38BDF8', 6);
        host.addFloat(bp.x + bp.w / 2, bp.y + 6, `+${countToWash} limpo!`, '#38BDF8');
        host.setFeedback(`Lavou ${countToWash} prato(s)!`);
      } else {
        host.setFeedback('A pia está limpinha! Traga pratos sujos das mesas.');
      }
      break;
    }

    case 'plate_stack': {
      if (host.holding.some((it) => INGREDIENTS[it]?.isDish)) {
        host.setFeedback('Coloque pratos prontos no Balcão de Retirada ou Montagem!');
      } else {
        host.setFeedback(`Pratos limpos disponíveis: ${st.cleanPlates || 0}`);
      }
      break;
    }

    case 'trash': {
      if (host.holding.length > 0) {
        const discarded = host.holding.pop()!;
        audio.trash();
        host.setFeedback(`Descartou ${INGREDIENTS[discarded].name}.`);
      } else {
        host.setFeedback('Lixeira: descarte ingredientes extras ou queimados.');
      }
      break;
    }
  }
}

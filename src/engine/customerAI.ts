import { audio } from '../core/audio';
import {
  CustomerEntity,
  DayForecast,
  ItemId,
  Particle,
  PetEntity,
  RestaurantDef,
  RuntimeStation,
  SaveData
} from '../core/types';
import { CustomerDef, CustomerDialogues, CUSTOMERS } from '../data/customers';
import { getPetDef } from '../data/pets';
import { getUnlockedRecipesForDay } from '../data/recipes';
import { COIN_GAIN_MULTIPLIER, computeDecorationCozyBonus } from './economy';

export interface CustomerSystemHost {
  save: SaveData;
  rest: RestaurantDef;
  forecast: DayForecast;
  stations: RuntimeStation[];
  customers: CustomerEntity[];
  dirtyTables: Set<string>;
  pet: PetEntity | null;
  timeElapsed: number;
  dayDuration: number;
  spawnTimer: number;
  dirtyStallTimer: number;
  spawnedCount: number;
  nextCustomerId: number;
  dishesServed: number;
  customersLost: number;
  combo: number;
  comboTimer: number;
  dayCoins: number;
  isOvertimeBonus: boolean;
  endlessLives: number;
  endlessMaxLives: number;
  endlessWave: number;
  selectedGuideCustomerId: number | null;
  ambientSpeechCooldown: number;
  cheeredCustomerIds: Set<number>;
  isRushHour(): boolean;
  setFeedback(msg: string): void;
  triggerScreenShake(duration: number, intensity: number): void;
  spawnBurst(kind: Particle['kind'], x: number, y: number, color: string, count: number): void;
  addFloat(x: number, y: number, text: string, color: string): void;
}

const CUSTOMER_BY_ID = new Map<string, CustomerDef>(CUSTOMERS.map((c) => [c.id, c]));

export function pickCustomerDialogue(
  animalId: CustomerEntity['animalId'],
  category: keyof CustomerDialogues
): string {
  const def = CUSTOMER_BY_ID.get(animalId);
  const pool = def?.dialogues?.[category];
  if (!pool || pool.length === 0) return '';
  return pool[Math.floor(Math.random() * pool.length)];
}

function pickPetGreetLine(cust: CustomerEntity, pet: PetEntity): string {
  const def = CUSTOMER_BY_ID.get(cust.animalId);
  const pool = def?.dialogues?.petGreet || [];
  if (pet.id === 'clara') {
    const claraLines = pool.filter((l) => l.toLowerCase().includes('clara'));
    if (claraLines.length > 0 && Math.random() < 0.75) {
      return claraLines[Math.floor(Math.random() * claraLines.length)];
    }
    return `Oi, Clara! ♥`;
  }
  const nonClara = pool.filter((l) => !l.toLowerCase().includes('clara'));
  const chosenPool = nonClara.length > 0 ? nonClara : pool;
  if (chosenPool.length > 0) {
    return chosenPool[Math.floor(Math.random() * chosenPool.length)];
  }
  return `Oi, ${pet.name}! ♥`;
}

export function cheerCustomerOnInteract(host: CustomerSystemHost, cust: CustomerEntity): boolean {
  if (host.cheeredCustomerIds.has(cust.id)) return false;
  host.cheeredCustomerIds.add(cust.id);

  cust.reactionKind = 'happy';
  cust.reactionTimer = 1.4;
  if (cust.state === 'waiting') {
    cust.patience = Math.min(cust.maxPatience, cust.patience + 3.0);
    cust.speechText = 'Obrigado pela atenção! ♥';
    cust.speechTimer = 1.8;
    host.addFloat(cust.x - 6, cust.y - 42, '+3s ♥', '#F472B6');
  } else {
    cust.speechText = pickCustomerDialogue(cust.animalId, 'eating') || 'Delícia! ♥';
    cust.speechTimer = 1.8;
  }
  host.spawnBurst('heart', cust.x - 4, cust.y - 34, '#FB7185', 3);
  audio.pick();
  return true;
}

export function getDifficultyPatienceDrainMult(diff: DayForecast['difficultyMode']): number {
  return diff === 'cozy' ? 0.36 : diff === 'hard' ? 1.22 : diff === 'extreme' ? 1.35 : 0.58;
}

export function spawnCustomerAt(
  host: CustomerSystemHost,
  tableId: string,
  tx: number,
  ty: number,
  isOvertimeBonus = false
): void {
  const recipes = getUnlockedRecipesForDay(host.rest.id, host.forecast.dayNumber);
  const availableDefs = CUSTOMERS.filter(
    (def) => !host.customers.some((c) => c.animalId === def.id)
  );
  const pool = availableDefs.length > 0 ? availableDefs : CUSTOMERS;
  const custDef = pool[Math.floor(Math.random() * pool.length)];

  const diff = host.forecast.difficultyMode;
  const pickRecipe = (excludeId?: ItemId): ItemId => {
    const candidates =
      excludeId && recipes.length > 1 ? recipes.filter((r) => r.id !== excludeId) : recipes;
    if (diff === 'hard' || diff === 'extreme') {
      const complex = candidates.filter((r) => r.unlockDay >= 2 || Boolean(r.assemblyInputs));
      if (complex.length > 0 && Math.random() < (diff === 'extreme' ? 0.72 : 0.58)) {
        return complex[Math.floor(Math.random() * complex.length)].id;
      }
    }
    return candidates[Math.floor(Math.random() * candidates.length)].id;
  };

  // Regular customers ask for favorite dish if available, and Featured Dish (+25%) gets ~28% weight when active!
  const favAvailable = recipes.some((r) => r.id === custDef.favoriteDish);
  const featuredAvailable =
    Boolean(host.forecast.featuredBonusActive) &&
    recipes.some((r) => r.id === host.forecast.featuredDish);
  const chosenRecipe =
    featuredAvailable && Math.random() < 0.28
      ? host.forecast.featuredDish
      : favAvailable && Math.random() < 0.45
        ? custDef.favoriteDish
        : pickRecipe();

  const vipChance =
    host.rest.id === 'diner' && host.forecast.dayNumber === 1 && diff !== 'hard' && diff !== 'extreme'
      ? 0
      : host.forecast.shiftEvent === 'vip_wave'
        ? 0.42
        : diff === 'extreme'
          ? 0.28
          : host.forecast.shiftEvent === 'critic_inspection'
            ? 0.22
            : diff === 'hard'
              ? 0.16
              : 0.08;
  const isVip = Math.random() < vipChance;

  let maxPatience = 42;
  if (host.save.accessories.includes('welcome_chime')) maxPatience *= 1.25;
  if (host.save.staff.host.hired) {
    maxPatience *= host.save.staff.host.level >= 3 ? 1.3 : 1.2;
  }
  const cozy = computeDecorationCozyBonus(host.save);
  if (cozy.patiencePct > 0) {
    maxPatience *= 1 + cozy.patiencePct / 100;
  }
  if (diff === 'cozy') maxPatience *= 1.95;
  else if (diff === 'normal') maxPatience *= 1.45;
  else if (diff === 'hard') maxPatience *= 0.78;
  else if (diff === 'extreme') maxPatience *= 0.68;

  if (host.forecast.shiftMode === 'endless' && host.endlessWave > 1) {
    maxPatience *= Math.max(0.72, 1 - (host.endlessWave - 1) * 0.03);
  }

  if (isVip) {
    maxPatience *= 0.82;
    audio.vipArrive();
  }

  const secondOrder =
    diff === 'extreme' && recipes.length > 1 && Math.random() < 0.35
      ? pickRecipe(chosenRecipe)
      : undefined;

  const isFavAnimal = custDef.id === host.save.favoriteAnimal;
  const enterLine = pickCustomerDialogue(custDef.id, 'entering');

  // Seat customer neatly on the left chair beside the table (tx - 40, ty + 4)
  host.customers.push({
    id: host.nextCustomerId++,
    animalId: custDef.id,
    name: custDef.name,
    tableId,
    x: 28,
    y: 290,
    targetX: tx - 40,
    targetY: ty + 4,
    state: 'entering',
    order: chosenRecipe,
    secondOrder,
    patience: maxPatience,
    maxPatience,
    eatTimer: 0,
    animPhase: 0,
    isRegularSpecial: isFavAnimal,
    isVip,
    isOvertimeBonus,
    sitBounceTimer: 0,
    reactionKind: isVip ? 'vip' : undefined,
    reactionTimer: isVip ? 1.8 : 0,
    speechText: isVip
      ? 'Cliente VIP! ★'
      : isOvertimeBonus
        ? 'Hora Extra! +25% ★'
        : isFavAnimal
          ? 'Oi, Chef! ♥'
          : enterLine || undefined,
    speechTimer: isVip || isOvertimeBonus || isFavAnimal ? 1.8 : enterLine ? 1.6 : 0
  });
}

export function updateCustomersSystem(host: CustomerSystemHost, dt: number): void {
  const rush = host.isRushHour();
  const diff = host.forecast.difficultyMode;
  const isEndless = host.forecast.shiftMode === 'endless';

  // Leaving customers immediately release their table!
  let freeTables = host.rest.tables.filter(
    (t) =>
      !host.dirtyTables.has(t.id) &&
      !host.customers.some(
        (c) =>
          c.tableId === t.id &&
          (c.state === 'entering' || c.state === 'waiting' || c.state === 'eating')
      )
  );
  const activeInRoomCount = host.customers.filter(
    (c) => c.state === 'entering' || c.state === 'waiting'
  ).length;
  const hasActiveInRoom = activeInRoomCount > 0;

  let spawnDecayMult = rush ? 1.55 : 1.0;
  if (isEndless && host.endlessWave > 1) {
    spawnDecayMult *= Math.min(1.55, 1 + (host.endlessWave - 1) * 0.06);
  }
  if (activeInRoomCount === 1 && freeTables.length >= 2) {
    spawnDecayMult *= host.save.activeDailyCard === 'combo_master' ? 1.65 : 1.45;
  }
  host.spawnTimer -= dt * spawnDecayMult;

  const canSpawnByTime =
    isEndless || host.timeElapsed < host.dayDuration - (hasActiveInRoom ? 6 : 4);

  if (canSpawnByTime) {
    if (freeTables.length === 0 && host.dirtyTables.size > 0 && !hasActiveInRoom) {
      host.dirtyStallTimer += dt;
      if (host.dirtyStallTimer >= 4.0) {
        const oldestTableId = host.dirtyTables.values().next().value as string | undefined;
        if (oldestTableId) {
          host.dirtyTables.delete(oldestTableId);
          const sink = host.stations.find((s) => s.bp.type === 'sink');
          if (sink) {
            sink.dirtyCount = (sink.dirtyCount || 0) + 1;
          }
          const releasedTb = host.rest.tables.find((t) => t.id === oldestTableId);
          if (releasedTb) {
            host.addFloat(releasedTb.x, releasedTb.y - 26, '✨ Mesa liberada!', '#FDE047');
            freeTables = [releasedTb];
          }
          host.dirtyStallTimer = 0;
          host.spawnTimer = 0;
        }
      }
    } else {
      host.dirtyStallTimer = 0;
    }

    if (freeTables.length === 0) {
      host.spawnTimer = Math.max(0, host.spawnTimer);
    } else {
      if (!hasActiveInRoom) {
        // Anti-stall: never leave the dining room empty while time remains
        host.spawnTimer = Math.min(host.spawnTimer, 0.45);
      }
      if (host.spawnTimer <= 0) {
        const overtimeActive =
          !isEndless &&
          (host.spawnedCount >= host.forecast.expectedCustomers ||
            host.dishesServed >= host.forecast.expectedCustomers);
        if (overtimeActive && !host.isOvertimeBonus) {
          host.isOvertimeBonus = true;
          host.setFeedback('⭐ Hora Extra! Cliente Bônus (+25% gorjeta)');
        }

        const tb = freeTables[Math.floor(Math.random() * freeTables.length)];
        spawnCustomerAt(host, tb.id, tb.x, tb.y, overtimeActive);
        host.spawnedCount++;

        const baseInterval =
          diff === 'extreme'
            ? rush
              ? 3.9
              : 5.8
            : diff === 'hard'
              ? rush
                ? 4.5
                : 6.8
              : diff === 'cozy'
                ? rush
                  ? 7.2
                  : 10.5
                : rush
                  ? 6.0
                  : 9.0;
        const endlessScale = isEndless
          ? Math.max(0.68, 1 - Math.max(0, host.endlessWave - 1) * 0.04)
          : 1.0;
        host.spawnTimer = overtimeActive
          ? Math.max(3.2, baseInterval * 0.85)
          : Math.max(2.6, baseInterval * endlessScale);
      }
    }
  } else {
    host.dirtyStallTimer = 0;
  }

  const diffDrainMult = getDifficultyPatienceDrainMult(diff);
  const patienceDrainMult =
    diffDrainMult *
    (host.save.staff.host.hired && host.save.staff.host.level >= 2 ? 0.85 : 1.0);

  if (host.ambientSpeechCooldown > 0) {
    host.ambientSpeechCooldown = Math.max(0, host.ambientSpeechCooldown - dt);
  }

  for (let i = host.customers.length - 1; i >= 0; i--) {
    const c = host.customers[i];
    c.animPhase += dt * 4;
    if (c.speechTimer > 0) c.speechTimer -= dt;
    if (c.sitBounceTimer && c.sitBounceTimer > 0) {
      c.sitBounceTimer = Math.max(0, c.sitBounceTimer - dt);
    }
    if (c.reactionTimer && c.reactionTimer > 0) {
      c.reactionTimer = Math.max(0, c.reactionTimer - dt);
    }

    // Pet proximity greeting (1x per customer)
    if (
      host.pet &&
      (c.state === 'waiting' || c.state === 'eating') &&
      !host.pet.greetedCustomerIds.includes(c.id)
    ) {
      const distToPet = Math.hypot(host.pet.x - c.x, host.pet.y - c.y);
      if (distToPet < 90) {
        host.pet.greetedCustomerIds.push(c.id);
        c.reactionKind = 'happy';
        c.reactionTimer = 1.3;
        c.speechText = pickPetGreetLine(c, host.pet);
        c.speechTimer = 2.0;
        host.spawnBurst('heart', c.x - 4, c.y - 34, '#F472B6', 2);
        host.pet.state = 'happy';
        host.pet.hopTimer = 0.7;
        host.pet.speechText = getPetDef(host.pet.id).soundWord;
        host.pet.speechTimer = 1.5;
      }
    }

    if (c.state === 'entering') {
      const dx = c.targetX - c.x;
      const dy = c.targetY - c.y;
      const d = Math.hypot(dx, dy);
      if (d <= Math.max(8, 180 * dt)) {
        c.x = c.targetX;
        c.y = c.targetY;
        c.state = 'waiting';
        c.sitBounceTimer = 0.4;
      } else {
        c.x += (dx / d) * 180 * dt;
        c.y += (dy / d) * 180 * dt;
      }
    } else if (c.state === 'waiting') {
      c.patience -= dt * patienceDrainMult;
      if (c.patience / Math.max(1, c.maxPatience) < 0.35 && c.reactionKind !== 'impatient') {
        c.reactionKind = 'impatient';
        c.reactionTimer = 1.6;
        if (c.speechTimer <= 0) {
          c.speechText = pickCustomerDialogue(c.animalId, 'impatient') || 'Tô com fome...';
          c.speechTimer = 2.0;
        }
      }
      if (c.patience <= 0) {
        c.state = 'leaving_sad';
        c.targetX = 24;
        c.targetY = 290;
        c.speechText = pickCustomerDialogue(c.animalId, 'leavingSad') || 'Fica pra próxima...';
        c.speechTimer = 2.0;
        if (host.selectedGuideCustomerId === c.id) {
          host.selectedGuideCustomerId = null;
        }
        host.customersLost++;
        host.combo = 0;
        host.comboTimer = 0;
        if (isEndless) {
          host.endlessLives = Math.max(0, host.endlessLives - 1);
          host.addFloat(c.x, c.y - 42, '💔', '#EF4444');
          host.triggerScreenShake(0.14, 2.5);
          host.setFeedback(
            host.endlessLives > 0
              ? `💔 Cliente saiu! Restam ${host.endlessLives} vida(s).`
              : '💔 Sem vidas restantes — fim da Noite de Correria!'
          );
        }
        if (diff === 'extreme') {
          const extremeLoss = Math.max(1, Math.round(15 * COIN_GAIN_MULTIPLIER));
          host.dayCoins = Math.max(0, host.dayCoins - extremeLoss);
          host.triggerScreenShake(0.16, 3.0);
        }
        audio.sad();
      }
    } else if (c.state === 'eating') {
      c.eatTimer -= dt;
      if (c.eatTimer <= 0) {
        c.state = 'leaving_happy';
        c.targetX = 24;
        c.targetY = 290;
        if (c.speechTimer <= 0) {
          c.speechText = pickCustomerDialogue(c.animalId, 'leavingHappy') || 'Até logo! ♥';
          c.speechTimer = 1.8;
        }
        // Dirty plate mechanic starts from Day 2 onward!
        if (host.forecast.dayNumber >= 2 || isEndless) {
          host.dirtyTables.add(c.tableId);
          const ps = host.stations.find((s) => s.bp.type === 'plate_stack');
          if (ps && (ps.cleanPlates || 0) > 1) {
            ps.cleanPlates = ps.cleanPlates! - 1;
          }
        } else if (
          !host.customers.some((other) => other.state === 'entering' || other.state === 'waiting')
        ) {
          host.spawnTimer = Math.min(host.spawnTimer, 0.45);
        }
      }
    } else {
      const dx = c.targetX - c.x;
      const dy = c.targetY - c.y;
      const d = Math.hypot(dx, dy);
      if (d <= Math.max(10, 190 * dt)) {
        host.customers.splice(i, 1);
      } else {
        c.x += (dx / d) * 190 * dt;
        c.y += (dy / d) * 190 * dt;
      }
    }
  }

  // Ambient dining room chatter respecting cooldown so screen stays clean
  if (host.ambientSpeechCooldown <= 0 && host.customers.length > 0) {
    const candidates = host.customers.filter(
      (c) => (c.state === 'waiting' || c.state === 'eating') && c.speechTimer <= 0
    );
    if (candidates.length > 0) {
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      const hasCornerDeco = (host.save.decorations?.cornerItems?.length || 0) > 0;
      const isPatient = chosen.patience / Math.max(1, chosen.maxPatience) >= 0.35;
      if (hasCornerDeco && isPatient && Math.random() < 0.14) {
        chosen.speechText = 'Que cantinho lindo! ✨';
        chosen.speechTimer = 1.9;
      } else {
        const cat: keyof CustomerDialogues =
          chosen.state === 'eating'
            ? 'eating'
            : !isPatient
              ? 'impatient'
              : 'waiting';
        const line = pickCustomerDialogue(chosen.animalId, cat);
        if (line) {
          chosen.speechText = line;
          chosen.speechTimer = 1.9;
        }
      }
      host.ambientSpeechCooldown = 5.5 + Math.random() * 3.0;
    } else {
      host.ambientSpeechCooldown = 2.5;
    }
  }
}

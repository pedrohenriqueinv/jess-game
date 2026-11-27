import { getRestaurantDay } from '../core/save';
import {
  DailyChallenge,
  DayForecast,
  DifficultyMode,
  RestaurantDef,
  RestaurantId,
  SaveData,
  ShiftEventType,
  ShiftMode
} from '../core/types';
import { getUnlockedRecipesForDay } from '../data/recipes';
import { RESTAURANTS } from '../data/restaurants';

/** Global -60% coin gain multiplier applied across all shift earnings. */
export const COIN_GAIN_MULTIPLIER = 0.4;

export function isEndlessUnlocked(save: SaveData, restId: RestaurantId = save.currentRestaurant): boolean {
  return (save.restaurantDays?.[restId] || 1) >= 3;
}

export function computeNetworkPrestigeBonus(save: SaveData): {
  eligibleCount: number;
  bonusPct: number;
  multiplier: number;
} {
  const unlocked = Array.isArray(save.unlockedRestaurants) ? save.unlockedRestaurants : [];
  let eligibleCount = 0;
  for (const id of unlocked) {
    if (id === save.currentRestaurant) continue;
    if ((save.restaurantDays?.[id] || 1) >= 4) {
      eligibleCount++;
    }
  }
  const bonusPct = Math.min(36, eligibleCount * 6);
  return {
    eligibleCount,
    bonusPct,
    multiplier: (100 + bonusPct) / 100
  };
}

export function computeDecorationCozyBonus(save: SaveData): {
  points: number;
  patiencePct: number;
  tipPct: number;
} {
  const deco = save.decorations;
  if (!deco) {
    return { points: 0, patiencePct: 0, tipPct: 0 };
  }
  let points = 0;
  if (deco.floor && deco.floor !== 'floor_default') points += 1;
  if (deco.wall && deco.wall !== 'wall_default') points += 1;
  if (deco.table && deco.table !== 'table_default') points += 1;
  if (Array.isArray(deco.cornerItems)) {
    points += deco.cornerItems.length;
  }
  const patiencePct = Math.min(10, points * 2);
  const tipPct = Math.min(8, Math.round(points * 1.5));
  return { points, patiencePct, tipPct };
}

export function computeDishCoins(
  basePrice: number,
  restBaseMultiplier: number,
  fridgeLevel: number,
  isFestival: boolean,
  difficultyMode: DifficultyMode,
  isVip: boolean
): number {
  const diffCoinMult = difficultyMode === 'extreme' ? 1.45 : difficultyMode === 'hard' ? 1.15 : 1.0;
  const mult =
    restBaseMultiplier *
    (fridgeLevel >= 3 ? 1.2 : 1.0) *
    (isFestival ? 1.15 : 1.0) *
    diffCoinMult;
  const vipMult = isVip ? 3 : 1;
  return Math.max(1, Math.round(basePrice * mult * vipMult * COIN_GAIN_MULTIPLIER));
}

export function computeTipCoins(params: {
  patienceRatio: number;
  combo: number;
  difficultyMode: DifficultyMode;
  isRegularSpecial: boolean;
  isVip: boolean;
  isOvertimeBonus: boolean;
  warmingLevel: number;
  byWaiter: boolean;
  waiterLevel: number;
  hostHired: boolean;
  hostLevel: number;
  hasGoldenTipJar: boolean;
}): number {
  const diffTipMult =
    params.difficultyMode === 'extreme' ? 1.6 : params.difficultyMode === 'hard' ? 1.3 : 1.0;
  let rawTip =
    params.patienceRatio > 0.5
      ? Math.round((4 + params.patienceRatio * 10 + params.combo * 1.5) * diffTipMult)
      : 2;
  if (params.isRegularSpecial) rawTip += 2;
  if (params.isVip) rawTip = Math.round(rawTip * 3);
  if (params.isOvertimeBonus) rawTip = Math.round(rawTip * 1.25);
  if (params.warmingLevel === 2) rawTip = Math.round(rawTip * 1.15);
  if (params.warmingLevel === 3) rawTip = Math.round(rawTip * 1.25);
  if (params.byWaiter && params.waiterLevel >= 3) rawTip = Math.round(rawTip * 1.15);
  if (params.hostHired && params.hostLevel >= 3) rawTip = Math.round(rawTip * 1.1);
  if (params.hasGoldenTipJar && params.combo >= 2) {
    rawTip = Math.round(rawTip * 1.2);
  }
  return Math.max(1, Math.round(rawTip * COIN_GAIN_MULTIPLIER));
}

export function computeChallengeBonusCoins(rawBonus: number): number {
  return Math.max(1, Math.round(rawBonus * COIN_GAIN_MULTIPLIER));
}

export function computeManagerIncome(save: SaveData, isZeroDishShift: boolean): number {
  const otherRests = Math.max(0, save.unlockedRestaurants.length - 1);
  if (isZeroDishShift || !save.staff.manager.hired || otherRests <= 0) {
    return 0;
  }
  const perRest =
    save.staff.manager.level === 3 ? 105 : save.staff.manager.level === 2 ? 70 : 40;
  return Math.round(perRest * otherRests * COIN_GAIN_MULTIPLIER);
}

export function calculateDayStars(
  dishesServed: number,
  expectedCustomers: number,
  customersLost: number,
  burntCount: number,
  difficultyMode: DifficultyMode
): 0 | 1 | 2 | 3 {
  if (dishesServed <= 0) return 0;
  const minForOneStar = Math.max(2, Math.ceil((expectedCustomers - 1) * 0.25));
  if (dishesServed < minForOneStar) return 0;

  const ratio = dishesServed / Math.max(1, expectedCustomers - 1);
  const maxLostForThree = difficultyMode === 'extreme' ? 0 : 1;
  const maxBurnForThree = difficultyMode === 'extreme' ? 1 : 99;

  if (ratio >= 0.85 && customersLost <= maxLostForThree && burntCount <= maxBurnForThree) {
    return 3;
  }
  if (ratio >= 0.5) {
    return 2;
  }
  return 1;
}

export function buildForecast(save: SaveData, shiftMode?: ShiftMode): DayForecast {
  const restId = save.currentRestaurant;
  const dayNum = getRestaurantDay(save, restId);
  const difficultyMode: DifficultyMode = save.difficultyMode || 'normal';
  const requestedMode: ShiftMode = shiftMode ?? save.selectedShiftMode ?? 'normal';
  const resolvedShiftMode: ShiftMode =
    requestedMode === 'endless' && isEndlessUnlocked(save, restId) ? 'endless' : 'normal';
  const networkPrestige = computeNetworkPrestigeBonus(save);
  const featuredBonusActive = dayNum >= 2 || (save.daysCompleted || 0) > 0;
  const rest: RestaurantDef = RESTAURANTS[restId];
  const recipes = getUnlockedRecipesForDay(restId, dayNum);
  const featured = recipes[(dayNum - 1) % recipes.length]?.id || rest.recipes[0];
  const diffExtra = difficultyMode === 'extreme' ? 2 : difficultyMode === 'hard' ? 1 : 0;
  const expectedCustomers = Math.min(18, 6 + dayNum + Math.floor(save.reputation / 45) + diffExtra);
  const isFestival = dayNum % 5 === 0;

  let shiftEvent: ShiftEventType = 'none';
  let shiftEventTitle: string | undefined;
  let shiftEventDescription: string | undefined;

  if (isFestival) {
    shiftEvent = 'food_festival';
    shiftEventTitle = 'Festival Gastronômico';
    shiftEventDescription = 'Clientes animados e +15% no valor de todos os pratos!';
  } else if (dayNum >= 3 && dayNum % 4 === 0) {
    shiftEvent = 'vip_wave';
    shiftEventTitle = 'Onda de Clientes VIP';
    shiftEventDescription = 'Clientes VIP exigentes aparecem com frequência pagando 3x mais!';
  } else if (dayNum >= 3 && dayNum % 4 === 2) {
    shiftEvent = 'critic_inspection';
    shiftEventTitle = 'Inspeção Crítica';
    shiftEventDescription = 'Críticos avaliando cada prato! Sem queimados garante +12 prestígio.';
  } else if (difficultyMode === 'extreme' || (dayNum >= 3 && dayNum % 4 === 3)) {
    shiftEvent = 'double_rush';
    shiftEventTitle = 'Horário de Pico Duplo';
    shiftEventDescription = 'Duas ondas intensas de clientes — mantenha o ritmo no fogão!';
  }

  const tipsTarget = Math.max(8, Math.round((25 + dayNum * 6) * COIN_GAIN_MULTIPLIER));
  const challenges: DailyChallenge[] = [
    {
      id: 'no_burn',
      title: 'Zero Queimados',
      description: 'Termine o expediente sem deixar nenhum prato queimar!',
      bonusCoins: computeChallengeBonusCoins(45 + dayNum * 8),
      bonusRep: 8,
      type: 'no_burn',
      target: 0
    },
    {
      id: 'dishes_target',
      title: 'Meta de Pedidos',
      description: `Sirva pelo menos ${Math.max(4, expectedCustomers - 2)} pratos hoje.`,
      bonusCoins: computeChallengeBonusCoins(50 + dayNum * 8),
      bonusRep: 9,
      type: 'dishes_count',
      target: Math.max(4, expectedCustomers - 2)
    },
    {
      id: 'tips_target',
      title: 'Sorrisos e Gorjetas',
      description: `Acumule ${tipsTarget} moedas em gorjetas de atendimento rápido.`,
      bonusCoins: computeChallengeBonusCoins(55 + dayNum * 8),
      bonusRep: 10,
      type: 'tips_target',
      target: tipsTarget
    }
  ];

  return {
    dayNumber: dayNum,
    restaurantId: restId,
    expectedCustomers,
    featuredDish: featured,
    isFestival,
    festivalName: isFestival ? 'Festival das Lanternas' : undefined,
    difficultyMode,
    shiftEvent,
    shiftEventTitle,
    shiftEventDescription,
    challenge: challenges[(dayNum - 1) % challenges.length],
    shiftMode: resolvedShiftMode,
    networkPrestigePct: networkPrestige.bonusPct,
    featuredBonusActive
  };
}

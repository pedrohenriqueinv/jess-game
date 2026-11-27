import { GameEngine } from './gameEngine';
import { INGREDIENTS } from '../data/ingredients';
import { CUSTOMERS } from '../data/customers';

const counters = [
  'simTime', 'timeElapsed', 'dayCoins', 'dayTips', 'dishesServed', 'customersLost', 'burntCount',
  'combo', 'comboTimer', 'feverMeter', 'feverTimer', 'feverActivations', 'perfectCooks',
  'pendingPerfectBonuses', 'claraAbilityCharge', 'overtimeDishes', 'vipsServed', 'spawnTimer',
  'dirtyStallTimer', 'spawnedCount', 'nextCustomerId', 'endlessLives', 'endlessWave',
  'maxComboReached', 'chefX', 'chefY', 'ambientSpeechCooldown'
] as const;

export function captureShift(game: GameEngine): string {
  return JSON.stringify({
    version: 1, restaurant: game.rest.id, day: game.forecast.dayNumber, mode: game.forecast.shiftMode,
    counters: Object.fromEntries(counters.map(k => [k, game[k]])),
    stations: game.stations, guests: game.customers, hands: game.holding,
    staff: game.staffEntities, pet: game.pet, dirty: [...game.dirtyTables],
    cheered: [...game.cheeredCustomerIds], overtime: game.isOvertimeBonus,
    claraReady: game.claraAbilityReady, lesson: game.lessonActive,
    forecast: game.forecast
  });
}

// Only restore matching kitchens. Walking targets and transient effects expire when the page closes.
export function restoreShift(game: GameEngine, source: string): boolean {
  try {
    const data = JSON.parse(source);
    if (data.version !== 1 || data.restaurant !== game.rest.id || data.day !== game.forecast.dayNumber ||
        data.mode !== game.forecast.shiftMode || !counters.every(k => Number.isFinite(data.counters[k])) ||
        !Array.isArray(data.hands) || !data.hands.every((id: string) => Object.hasOwn(INGREDIENTS, id)) ||
        !Array.isArray(data.guests) || !Array.isArray(data.dirty) || !Array.isArray(data.cheered) ||
        !Array.isArray(data.staff) || !Array.isArray(data.stations) ||
        data.stations.length !== game.stations.length || !data.forecast?.challenge ||
        data.forecast.restaurantId !== game.rest.id || !Object.hasOwn(INGREDIENTS, data.forecast.featuredDish)) return false;
    const guestsValid = data.guests.every((g: GameEngine['customers'][number]) =>
      g && game.rest.tables.some(table => table.id === g.tableId) && CUSTOMERS.some(a => a.id === g.animalId) &&
      Object.hasOwn(INGREDIENTS, g.order) && Number.isFinite(g.x) && Number.isFinite(g.y) && Number.isFinite(g.patience));
    if (!guestsValid || (data.lesson && (game.rest.id !== 'diner' || !data.guests.length))) return false;
    for (const [index, station] of game.stations.entries()) {
      const saved = data.stations[index];
      if (saved?.bp?.id !== station.bp.id || saved.burners?.length !== station.burners?.length ||
          saved.prepSlots?.length !== station.prepSlots?.length ||
          (station.burners && !saved.burners.every((b: { progress: number }) => b && Number.isFinite(b.progress))) ||
          (station.prepSlots && !saved.prepSlots.every((p: { progress: number }) => p && Number.isFinite(p.progress)))) return false;
    }
    for (const key of counters) game[key] = data.counters[key];
    game.stations = game.stations.map((station, i) => ({ ...data.stations[i], bp: station.bp }));
    game.forecast = data.forecast;
    game.customers = data.guests;
    game.holding = data.hands;
    game.staffEntities = data.staff;
    game.pet = data.pet;
    game.dirtyTables = new Set(data.dirty);
    game.cheeredCustomerIds = new Set(data.cheered);
    game.isOvertimeBonus = data.overtime === true;
    game.claraAbilityReady = data.claraReady === true;
    game.lessonActive = data.lesson === true;
    game.hintsDirty = true;
    return true;
  } catch { return false; }
}

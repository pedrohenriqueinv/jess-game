import { DailyCardId, RestaurantId } from '../core/types';

export interface DailyCardDef {
  id: DailyCardId;
  icon: string;
  title: string;
  bonusText: string;
  tradeoffText: string;
}

export const DAILY_CARDS: readonly DailyCardDef[] = [
  {
    id: 'golden_tips',
    icon: '💸',
    title: 'Gorjeta de Ouro',
    bonusText: '+35% gorjetas se entregar com >65% paciência',
    tradeoffText: 'Clientes 10% mais apressados'
  },
  {
    id: 'turbo_grill',
    icon: '🔥',
    title: 'Chapa Turbinada',
    bonusText: 'Fogão 30% mais rápido',
    tradeoffText: 'Queima 15% mais cedo'
  },
  {
    id: 'zen_saloon',
    icon: '🍵',
    title: 'Salão Zen',
    bonusText: 'Paciência cai 22% mais devagar',
    tradeoffText: '-5% moedas de gorjeta'
  },
  {
    id: 'combo_master',
    icon: '⚡',
    title: 'Ritmo de Combo',
    bonusText: 'Combos 3+ dão +25% moedas extras',
    tradeoffText: 'Combo zera 1.5s mais rápido'
  },
  {
    id: 'clara_charm',
    icon: '🐾',
    title: 'Encanto da Clara',
    bonusText: 'Habilidade da Clara carrega em 3 pratos (em vez de 4)',
    tradeoffText: '+1 cliente extra hoje'
  },
  {
    id: 'sweet_rush',
    icon: '✨',
    title: 'Febre Rápida',
    bonusText: 'Modo Febre carrega 35% mais rápido',
    tradeoffText: 'Dura 8.5s (em vez de 10s)'
  }
] as const;

export function getDailyCardChoices(restId: RestaurantId, dayNumber: number): DailyCardDef[] {
  let seed = (Math.max(1, Math.floor(dayNumber)) * 2654435761) >>> 0;
  for (let i = 0; i < restId.length; i++) {
    seed = (Math.imul(seed ^ restId.charCodeAt(i), 16777619) + 0x9e3779b9) >>> 0;
  }

  const pool: DailyCardDef[] = [...DAILY_CARDS];
  for (let i = pool.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  return pool.slice(0, 3);
}

export function getDailyCardById(id: DailyCardId | null | undefined): DailyCardDef | null {
  if (!id) return null;
  return DAILY_CARDS.find((c) => c.id === id) || null;
}

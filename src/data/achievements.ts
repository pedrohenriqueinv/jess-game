import { SaveData } from '../core/types';
import { RECIPES } from './recipes';

export interface AchievementDef {
  id: string;
  icon: string;
  title: string;
  description: string;
  rewardCoins: number;
  rewardRep?: number;
  target: number;
  getProgress: (save: SaveData) => number;
}

const STARTER_COSMETIC_COUNT = 12;
const STARTER_DECORATION_COUNT = 3;

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_dish',
    icon: '🍽️',
    title: 'Primeiro Prato',
    description: 'Sirva o seu primeiro pedido com todo carinho.',
    rewardCoins: 14,
    rewardRep: 3,
    target: 1,
    getProgress: (save) => save.totalDishesServed || 0
  },
  {
    id: 'orders_25',
    icon: '🔥',
    title: 'Chef em Ritmo',
    description: 'Sirva 25 pedidos no total pelos seus bistrôs.',
    rewardCoins: 36,
    rewardRep: 8,
    target: 25,
    getProgress: (save) => save.totalDishesServed || 0
  },
  {
    id: 'orders_100',
    icon: '👑',
    title: 'Mestre dos Pedidos',
    description: 'Sirva 100 pedidos para a bicharada faminta!',
    rewardCoins: 104,
    rewardRep: 20,
    target: 100,
    getProgress: (save) => save.totalDishesServed || 0
  },
  {
    id: 'tips_150',
    icon: '💰',
    title: 'Gorjetas Generosas',
    description: 'Acumule 60 moedas em gorjetas de clientes felizes.',
    rewardCoins: 40,
    rewardRep: 8,
    target: 60,
    getProgress: (save) => save.totalTipsEarned || 0
  },
  {
    id: 'tips_600',
    icon: '✨',
    title: 'Serviço 5 Estrelas',
    description: 'Acumule 240 moedas em gorjetas no total.',
    rewardCoins: 96,
    rewardRep: 18,
    target: 240,
    getProgress: (save) => save.totalTipsEarned || 0
  },
  {
    id: 'perfect_day',
    icon: '⭐',
    title: 'Dia Perfeito',
    description: 'Conclua um expediente com nota máxima de 3 estrelas.',
    rewardCoins: 30,
    rewardRep: 6,
    target: 1,
    getProgress: (save) =>
      Object.values(save.bestStars || {}).filter((stars) => stars >= 3).length
  },
  {
    id: 'perfect_streak',
    icon: '🌟',
    title: 'Estrela da Cidade',
    description: 'Conquiste 3 estrelas em 5 expedientes diferentes.',
    rewardCoins: 80,
    rewardRep: 15,
    target: 5,
    getProgress: (save) =>
      Object.values(save.bestStars || {}).filter((stars) => stars >= 3).length
  },
  {
    id: 'empire_2',
    icon: '🗺️',
    title: 'Expansão Saborosa',
    description: 'Desbloqueie 2 restaurantes no Mapa da Cidade.',
    rewardCoins: 48,
    rewardRep: 10,
    target: 2,
    getProgress: (save) => (save.unlockedRestaurants || []).length
  },
  {
    id: 'empire_5',
    icon: '🏆',
    title: 'Império Gastronômico',
    description: 'Desbloqueie 5 restaurantes da cidade!',
    rewardCoins: 200,
    rewardRep: 40,
    target: 5,
    getProgress: (save) => (save.unlockedRestaurants || []).length
  },
  {
    id: 'empire_8',
    icon: '🌟',
    title: 'Lenda Culinária da Cidade',
    description: 'Desbloqueie todos os 8 restaurantes da cidade!',
    rewardCoins: 480,
    rewardRep: 80,
    target: 8,
    getProgress: (save) => (save.unlockedRestaurants || []).length
  },
  {
    id: 'vip_host',
    icon: '💎',
    title: 'Anfitriã dos VIPs',
    description: 'Atenda 10 clientes VIP com serviço impecável.',
    rewardCoins: 144,
    rewardRep: 28,
    target: 10,
    getProgress: (save) => save.vipsServedTotal || 0
  },
  {
    id: 'hard_chef',
    icon: '⚡',
    title: 'Sob Pressão',
    description: 'Conclua 3 expedientes nos modos Correria ou Chef Master.',
    rewardCoins: 168,
    rewardRep: 32,
    target: 3,
    getProgress: (save) => (save.hardDaysCompleted || 0) + (save.extremeDaysCompleted || 0)
  },
  {
    id: 'extreme_legend',
    icon: '👑',
    title: 'Coroa Chef Master',
    description: 'Sobreviva e vença um expediente no modo Chef Master (Extremo).',
    rewardCoins: 260,
    rewardRep: 50,
    target: 1,
    getProgress: (save) => save.extremeDaysCompleted || 0
  },
  {
    id: 'recipe_collector',
    icon: '📖',
    title: 'Colecionador de Receitas',
    description: 'Prepare e sirva 10 pratos diferentes do cardápio.',
    rewardCoins: 52,
    rewardRep: 12,
    target: 10,
    getProgress: (save) =>
      Object.values(save.recipeCounts || {}).filter((count) => count > 0).length
  },
  {
    id: 'recipe_master',
    icon: '👩‍🍳',
    title: 'Mestre Cuca',
    description: 'Alcance maestria completa em 5 receitas diferentes.',
    rewardCoins: 88,
    rewardRep: 18,
    target: 5,
    getProgress: (save) =>
      Object.values(RECIPES).filter(
        (rec) => (save.recipeCounts?.[rec.id] || 0) >= rec.masteryTarget
      ).length
  },
  {
    id: 'first_staff',
    icon: '🐾',
    title: 'Primeiro Ajudante',
    description: 'Contrate o seu primeiro funcionário para a equipe.',
    rewardCoins: 32,
    rewardRep: 6,
    target: 1,
    getProgress: (save) =>
      Object.values(save.staff || {}).filter((st) => st?.hired).length
  },
  {
    id: 'full_team',
    icon: '🤝',
    title: 'Equipe Completa',
    description: 'Contrate todos os 6 funcionários do Bistrô.',
    rewardCoins: 140,
    rewardRep: 25,
    target: 6,
    getProgress: (save) =>
      Object.values(save.staff || {}).filter((st) => st?.hired).length
  },
  {
    id: 'fashion_chef',
    icon: '👒',
    title: 'Moda na Cozinha',
    description: 'Desbloqueie 5 itens extras no Vestiário da Chef.',
    rewardCoins: 44,
    rewardRep: 8,
    target: 5,
    getProgress: (save) =>
      Math.max(0, (save.unlockedCosmetics || []).length - STARTER_COSMETIC_COUNT)
  },
  {
    id: 'star_decorator',
    icon: '🌸',
    title: 'Decoradora Estrela',
    description: 'Desbloqueie 4 decorações extras para encantar o salão.',
    rewardCoins: 48,
    rewardRep: 10,
    target: 4,
    getProgress: (save) =>
      Math.max(0, (save.unlockedDecorations || []).length - STARTER_DECORATION_COUNT)
  },
  {
    id: 'best_friends',
    icon: '💖',
    title: 'Melhor Amigo dos Bichos',
    description: 'Complete todos os 3 capítulos de história de 3 clientes.',
    rewardCoins: 112,
    rewardRep: 22,
    target: 3,
    getProgress: (save) =>
      Object.values(save.customerProgress || {}).filter((cp) => (cp?.chapter || 0) >= 3).length
  }
];

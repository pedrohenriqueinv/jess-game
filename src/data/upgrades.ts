import {
  AccessoryId,
  CookingSpec,
  EquipmentState,
  PrepSpec,
  RestaurantId,
  StaffRole
} from '../core/types';

export interface EquipmentUpgradeInfo {
  title: string;
  concreteEffect: string;
  cost: number;
  spritePath?: string;
}

export const COOKING_SPECS: {
  id: CookingSpec;
  name: string;
  forRestaurants: RestaurantId[];
  cost: number;
  spriteKey: string;
  concreteEffect: string;
}[] = [
  {
    id: 'four_burner',
    name: 'Fogão 4 Bocas Pro',
    forRestaurants: ['diner', 'cafe', 'bakery', 'beach', 'sushi_bar', 'steakhouse', 'michelin'],
    cost: 280,
    spriteKey: 'stove_blue4',
    concreteEffect: '4 bocas simultâneas! Ideal para atender muitos pedidos juntos.'
  },
  {
    id: 'griddle',
    name: 'Chapa Grande Turbo',
    forRestaurants: ['diner', 'cafe', 'bakery', 'beach', 'sushi_bar', 'steakhouse', 'michelin'],
    cost: 260,
    spriteKey: 'griddle_orange',
    concreteEffect: '3 grelhas que cozinham 35% mais rápido cada prato!'
  },
  {
    id: 'precision',
    name: 'Fogão Precisão Menta',
    forRestaurants: ['diner', 'cafe', 'bakery', 'beach', 'sushi_bar', 'steakhouse', 'michelin'],
    cost: 270,
    spriteKey: 'stove_mint2',
    concreteEffect: '2 bocas com controle térmico: dobra o tempo antes de queimar!'
  },
  {
    id: 'turbo_oven',
    name: 'Forno Duplo Turbo',
    forRestaurants: ['pizzeria'],
    cost: 300,
    spriteKey: 'oven_pizza',
    concreteEffect: 'Assa 2 pizzas por vez 35% mais rápido!'
  },
  {
    id: 'thermal_oven',
    name: 'Forno Térmico Artesanal',
    forRestaurants: ['pizzeria'],
    cost: 310,
    spriteKey: 'oven_pizza',
    concreteEffect: '3 câmaras e proteção extra: quase impossível queimar a massa!'
  }
];

export const PREP_SPECS: { id: PrepSpec; name: string; cost: number; spritePath: string; concreteEffect: string }[] = [
  {
    id: 'fast_cut',
    name: 'Bancada Salada Express',
    cost: 210,
    spritePath: 'benches/bench_salad',
    concreteEffect: '2 espaços que preparam ingredientes na metade do tempo!'
  },
  {
    id: 'prep_assist',
    name: 'Bancada Azul 3 Vagas',
    cost: 240,
    spritePath: 'benches/bench_blue_bar',
    concreteEffect: '3 espaços de preparo simultâneo na mesma bancada!'
  }
];

export function getCookingUpgradeInfo(
  restaurant: RestaurantId,
  eq: EquipmentState
): EquipmentUpgradeInfo | null {
  if (eq.cookingLevel === 1) {
    return restaurant === 'pizzeria'
      ? {
          title: 'Forno Duplo de Pizza',
          concreteEffect: 'Assa 2 pizzas ao mesmo tempo no forno creme!',
          cost: 150,
          spritePath: 'stoves/oven_pizza'
        }
      : {
          title: 'Fogão 2 Bocas Vermelho',
          concreteEffect: 'Prepara 2 pratos simultâneos em vez de apenas 1!',
          cost: restaurant === 'diner' ? 68 : 120,
          spritePath: 'stoves/stove_red2'
        };
  }
  if (eq.cookingLevel === 2) {
    return {
      title: 'Especialização Nível 3',
      concreteEffect: 'Escolha um modelo profissional: 4 Bocas, Chapa Turbo ou Precisão!',
      cost: 260,
      spritePath: restaurant === 'pizzeria' ? 'stoves/oven_pizza' : 'stoves/stove_blue4'
    };
  }
  return null;
}

export function getPrepUpgradeInfo(eq: EquipmentState): EquipmentUpgradeInfo | null {
  if (eq.prepLevel === 1) {
    return {
      title: 'Bancada Dupla de Corte',
      concreteEffect: 'Pica 2 ingredientes ao mesmo tempo sem formar fila!',
      cost: 80,
      spritePath: 'benches/bench_red2'
    };
  }
  if (eq.prepLevel === 2) {
    return {
      title: 'Bancada Profissional (Espec.)',
      concreteEffect: 'Escolha Corte Relâmpago ou 3 vagas simultâneas!',
      cost: 210,
      spritePath: 'benches/bench_blue_bar'
    };
  }
  return null;
}

export function getWarmingUpgradeInfo(eq: EquipmentState): EquipmentUpgradeInfo | null {
  if (eq.warmingLevel === 1) {
    return {
      title: 'Balcão Aquecido',
      concreteEffect: 'Guarda até 3 pratos prontos quentinhos (+15% gorjeta)!',
      cost: 110,
      spritePath: 'appliances/warming_oven'
    };
  }
  if (eq.warmingLevel === 2) {
    return {
      title: 'Passador Gourmet',
      concreteEffect: 'Guarda até 4 pratos prontos com brilho dourado (+25% gorjeta)!',
      cost: 220,
      spritePath: 'appliances/warming_oven'
    };
  }
  return null;
}

export function getSinkUpgradeInfo(eq: EquipmentState): EquipmentUpgradeInfo | null {
  if (eq.sinkLevel === 1) {
    return {
      title: 'Pia Turbinada',
      concreteEffect: 'Lava toda a pilha de pratos sujos de uma só vez!',
      cost: 90,
      spritePath: 'appliances/dishwasher'
    };
  }
  if (eq.sinkLevel === 2) {
    return {
      title: 'Lava-Louças Automática',
      concreteEffect: 'Limpa pratos sozinha rapidamente sem você precisar parar!',
      cost: 180,
      spritePath: 'appliances/dishwasher'
    };
  }
  return null;
}

export function getFridgeUpgradeInfo(eq: EquipmentState): EquipmentUpgradeInfo | null {
  if (eq.fridgeLevel === 1) {
    return {
      title: 'Geladeira Organizada',
      concreteEffect: 'Agiliza o movimento da chef (+15% velocidade na cozinha)!',
      cost: 100,
      spritePath: 'fridges/fridge_mint'
    };
  }
  if (eq.fridgeLevel === 2) {
    return {
      title: 'Geladeira Pro Vidro Duplo',
      concreteEffect: 'Ingredientes selecionados valorizam todos os pratos em +20%!',
      cost: 240,
      spritePath: 'fridges/fridge_pro'
    };
  }
  return null;
}

export interface AccessoryDef {
  id: AccessoryId;
  name: string;
  cost: number;
  spritePath: string;
  concreteEffect: string;
}

export const ACCESSORIES: AccessoryDef[] = [
  {
    id: 'double_tray',
    name: 'Bandeja de 2 Pratos',
    cost: 140,
    spritePath: 'utensils/serving_tray',
    concreteEffect: 'Permite carregar 2 ingredientes ou pratos prontos ao mesmo tempo!'
  },
  {
    id: 'fast_shoes',
    name: 'Luva & Agilidade',
    cost: 110,
    spritePath: 'utensils/oven_mitt',
    concreteEffect: 'A chef anda 30% mais rápido pela cozinha e salão!'
  },
  {
    id: 'smart_bell',
    name: 'Timer Inteligente',
    cost: 95,
    spritePath: 'utensils/kitchen_timer',
    concreteEffect: 'Sino sonoro e brilho extra quando um prato fica pronto ou quase queimando!'
  },
  {
    id: 'welcome_chime',
    name: 'Pilha de Reserva',
    cost: 130,
    spritePath: 'utensils/plate_stack',
    concreteEffect: 'Clientes entram de bom humor (+25% de paciência nas mesas)!'
  },
  {
    id: 'anti_burn_seal',
    name: 'Selo Anti-Queima',
    cost: 240,
    spritePath: 'utensils/tongs',
    concreteEffect: 'Termostato IA: aumenta em +45% o tempo antes de alimentos queimarem no fogo!'
  },
  {
    id: 'magnetic_tray',
    name: 'Bandeja Magnética 3 Pratos',
    cost: 360,
    spritePath: 'utensils/serving_tray',
    concreteEffect: 'Carrega até 3 pratos/itens de uma vez e amplia o alcance de entrega nas mesas!'
  },
  {
    id: 'turbo_skates',
    name: 'Patins Turbo do Chef',
    cost: 290,
    spritePath: 'utensils/spatula',
    concreteEffect: '+25% de velocidade extra com rastro luminoso ao correr pela cozinha e salão!'
  },
  {
    id: 'golden_tip_jar',
    name: 'Caixa de Gorjeta Dourada',
    cost: 320,
    spritePath: 'ui/ui_tip_jar',
    concreteEffect: 'Estende o tempo de combo (21s) e concede +20% nas gorjetas em sequência!'
  },
  {
    id: 'irresistible_aroma',
    name: 'Aroma Irresistível',
    cost: 340,
    spritePath: 'utensils/ladle',
    concreteEffect: 'A cada 2 entregas em combo, uma onda aromática restaura +15% de paciência no salão!'
  },
  {
    id: 'express_cleaner',
    name: 'Limpador Automático Express',
    cost: 280,
    spritePath: 'utensils/colander',
    concreteEffect: 'Lava a pilha inteira na pia em 1 toque e dobra a velocidade de lavagem automática!'
  }
];

export interface StaffDef {
  role: StaffRole;
  name: string;
  title: string;
  quote: string;
  hireCost: number;
  upgradeCosts: [number, number];
  spritePath: string;
  effectByLevel: [string, string, string];
}

export const STAFF_DEFS: StaffDef[] = [
  {
    role: 'waiter',
    name: 'Bento',
    title: 'Garçom Raposa',
    quote: '“Deixa comigo! Balcão vazio e cliente sorrindo.”',
    hireCost: 180,
    upgradeCosts: [160, 280],
    spritePath: 'staff/staff_waiter',
    effectByLevel: [
      'Leva pratos do balcão de retirada para as mesas e recolhe pratos sujos.',
      'Anda 35% mais rápido e já limpa mesas num piscar de olhos!',
      'Velocidade turbo e garante +15% de gorjeta nas entregas dele!'
    ]
  },
  {
    role: 'helper',
    name: 'Mila',
    title: 'Coelha Ajudante',
    quote: '“Escolhe o ingrediente que eu deixo tudo picadinho!”',
    hireCost: 260,
    upgradeCosts: [200, 340],
    spritePath: 'staff/staff_helper',
    effectByLevel: [
      'Prepara automaticamente o ingrediente escolhido no balcão auxiliar.',
      'Pica 35% mais rápido e mantém estoque pronto para a correria.',
      'Velocidade de mestre: ingrediente escolhido quase nunca falta!'
    ]
  },
  {
    role: 'dishwasher',
    name: 'Tico',
    title: 'Urso Lavador',
    quote: '“Pilha de louça? Adoro fazer bolha de sabão!”',
    hireCost: 220,
    upgradeCosts: [180, 300],
    spritePath: 'staff/staff_dishwasher',
    effectByLevel: [
      'Lava automaticamente os pratos sujos na pia.',
      'Lava lotes maiores e mantém a pilha sempre cheia!',
      'Lavagem instantânea + brilho extra na cozinha!'
    ]
  },
  {
    role: 'host',
    name: 'Luna',
    title: 'Gata Recepcionista',
    quote: '“Bem-vindos! Um sorriso já abre o apetite.”',
    hireCost: 280,
    upgradeCosts: [220, 360],
    spritePath: 'staff/staff_host',
    effectByLevel: [
      'Recebe os bichinhos na porta: +20% paciência inicial para todos!',
      'Reduz em 15% a velocidade com que os clientes perdem paciência.',
      'Salão VIP: +30% paciência e +10% em todas as gorjetas!'
    ]
  },
  {
    role: 'subchef',
    name: 'Otto',
    title: 'Gato Subchef',
    quote: '“Nada queima na minha cozinha!”',
    hireCost: 420,
    upgradeCosts: [300, 480],
    spritePath: 'staff/staff_subchef',
    effectByLevel: [
      'Corre para o fogão e transfere pratos prestes a queimar para o balcão!',
      'Salva mais rápido e acelera preparos próximos em 15%.',
      'Proteção total contra queimados + bônus de velocidade no fogão!'
    ]
  },
  {
    role: 'manager',
    name: 'Cora',
    title: 'Gerente de Rede',
    quote: '“Seus outros restaurantes continuam rendendo enquanto você brilha aqui.”',
    hireCost: 380,
    upgradeCosts: [280, 440],
    spritePath: 'staff/mascot_mouse_chef',
    effectByLevel: [
      'Gera +40 moedas por dia para cada restaurante anterior desbloqueado.',
      'Aumenta a renda dos restaurantes anteriores para +70 moedas por unidade.',
      'Gestão de ouro: +105 moedas por dia por restaurante anterior!'
    ]
  }
];

export const UNIFORM_COLORS = [
  { id: '#FFFFFF', name: 'Branco' },
  { id: '#E63946', name: 'Vermelho' },
  { id: '#2A9D8F', name: 'Menta' },
  { id: '#3B82F6', name: 'Azul' },
  { id: '#F59E0B', name: 'Mel' },
  { id: '#A855F7', name: 'Lilás' }
];

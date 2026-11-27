import { ItemId, RestaurantDef, RestaurantId, SaveData, StationBlueprint, TableBlueprint, DecoSlot } from '../core/types';

function makeStandardTables(): TableBlueprint[] {
  return [
    { id: 't1', x: 145, y: 215, standX: 222, standY: 230 },
    { id: 't2', x: 315, y: 215, standX: 382, standY: 230 },
    { id: 't3', x: 145, y: 385, standX: 222, standY: 390 },
    { id: 't4', x: 315, y: 385, standX: 382, standY: 390 }
  ];
}

function makeFiveTables(): TableBlueprint[] {
  return [
    { id: 't1', x: 130, y: 165, standX: 198, standY: 178 },
    { id: 't2', x: 300, y: 165, standX: 368, standY: 178 },
    { id: 't3', x: 215, y: 295, standX: 285, standY: 305 },
    { id: 't4', x: 130, y: 425, standX: 198, standY: 432 },
    { id: 't5', x: 300, y: 425, standX: 368, standY: 432 }
  ];
}

function makePantryStations(pantry: { itemId: ItemId; label: string }[]): StationBlueprint[] {
  const stations: StationBlueprint[] = [];
  const pantryPositions: { x: number; y: number; sx: number; sy: number; w?: number }[] = [
    { x: 440, y: 112, sx: 534, sy: 145 },
    { x: 440, y: 174, sx: 534, sy: 196 },
    { x: 440, y: 368, sx: 534, sy: 388 },
    { x: 440, y: 430, sx: 534, sy: 445 },
    { x: 500, y: 448, sx: 526, sy: 410, w: 52 }
  ];

  pantry.forEach((p, idx) => {
    const pos = pantryPositions[idx % pantryPositions.length];
    stations.push({
      id: `ing_${p.itemId}`,
      type: 'ingredient',
      label: p.label,
      x: pos.x,
      y: pos.y,
      w: pos.w ?? 58,
      h: 54,
      standX: pos.sx,
      standY: pos.sy,
      itemId: p.itemId
    });
  });

  return stations;
}

function makeIzakayaLayout(pantry: { itemId: ItemId; label: string }[]): StationBlueprint[] {
  return [
    ...makePantryStations(pantry),
    { id: 'prep_main', type: 'prep', label: 'Bancada de Sushi', x: 536, y: 94, w: 112, h: 68, standX: 592, standY: 192 },
    { id: 'cooking_main', type: 'cooking', label: 'Fogão Izakaya', x: 670, y: 94, w: 122, h: 88, standX: 731, standY: 206 },
    { id: 'plate_stack', type: 'plate_stack', label: 'Pratos Limpos', x: 816, y: 94, w: 76, h: 68, standX: 832, standY: 192 },
    { id: 'assembly_main', type: 'assembly', label: 'Balcão de Montagem', x: 812, y: 204, w: 114, h: 92, standX: 774, standY: 250 },
    { id: 'sink_main', type: 'sink', label: 'Pia / Louça', x: 824, y: 326, w: 94, h: 82, standX: 782, standY: 368 },
    { id: 'trash_main', type: 'trash', label: 'Lixeira', x: 846, y: 432, w: 68, h: 64, standX: 804, standY: 454 },
    { id: 'assembly_lower', type: 'assembly', label: 'Montagem Extra', x: 556, y: 444, w: 98, h: 58, standX: 605, standY: 404 },
    { id: 'warming_main', type: 'warming', label: 'Balcão de Retirada', x: 660, y: 444, w: 136, h: 58, standX: 728, standY: 404 }
  ];
}

function makeSteakhouseLayout(pantry: { itemId: ItemId; label: string }[]): StationBlueprint[] {
  return [
    ...makePantryStations(pantry),
    { id: 'cooking_main', type: 'cooking', label: 'Braseiro Aberto', x: 564, y: 92, w: 152, h: 86, standX: 640, standY: 206 },
    { id: 'prep_main', type: 'prep', label: 'Bancada de Cortes', x: 736, y: 94, w: 112, h: 68, standX: 792, standY: 192 },
    { id: 'plate_stack', type: 'plate_stack', label: 'Pratos Limpos', x: 862, y: 116, w: 72, h: 68, standX: 830, standY: 198 },
    { id: 'assembly_main', type: 'assembly', label: 'Montagem Brasa', x: 814, y: 222, w: 114, h: 78, standX: 774, standY: 260 },
    { id: 'sink_main', type: 'sink', label: 'Pia / Louça', x: 828, y: 332, w: 94, h: 82, standX: 784, standY: 372 },
    { id: 'trash_main', type: 'trash', label: 'Lixeira', x: 846, y: 432, w: 68, h: 64, standX: 804, standY: 454 },
    { id: 'assembly_lower', type: 'assembly', label: 'Montagem Extra', x: 556, y: 444, w: 98, h: 58, standX: 605, standY: 404 },
    { id: 'warming_main', type: 'warming', label: 'Passador Aquecido', x: 660, y: 444, w: 136, h: 58, standX: 728, standY: 404 }
  ];
}

function makeAtelierLayout(pantry: { itemId: ItemId; label: string }[]): StationBlueprint[] {
  return [
    ...makePantryStations(pantry),
    { id: 'prep_main', type: 'prep', label: 'Bancada Mise en Place', x: 540, y: 94, w: 112, h: 68, standX: 596, standY: 192 },
    { id: 'plate_stack', type: 'plate_stack', label: 'Porcelanas', x: 682, y: 94, w: 76, h: 68, standX: 720, standY: 192 },
    { id: 'cooking_main', type: 'cooking', label: 'Fogão Atelier', x: 794, y: 94, w: 122, h: 102, standX: 836, standY: 224 },
    { id: 'assembly_main', type: 'assembly', label: 'Ilha de Empratamento', x: 648, y: 238, w: 124, h: 76, standX: 608, standY: 278 },
    { id: 'sink_main', type: 'sink', label: 'Pia / Louça', x: 828, y: 318, w: 94, h: 82, standX: 784, standY: 358 },
    { id: 'trash_main', type: 'trash', label: 'Lixeira', x: 846, y: 432, w: 68, h: 64, standX: 804, standY: 454 },
    { id: 'assembly_lower', type: 'assembly', label: 'Montagem Extra', x: 556, y: 444, w: 98, h: 58, standX: 605, standY: 404 },
    { id: 'warming_main', type: 'warming', label: 'Passador Dourado', x: 660, y: 444, w: 136, h: 58, standX: 728, standY: 404 }
  ];
}

function makeStandardDecos(): DecoSlot[] {
  return [
    { id: 'c1', x: 58, y: 128 },
    { id: 'c2', x: 392, y: 128 },
    { id: 'c3', x: 58, y: 472 },
    { id: 'c4', x: 392, y: 472 }
  ];
}

function makeLayout(pantry: { itemId: ItemId; label: string }[]): StationBlueprint[] {
  const stations = makePantryStations(pantry);

  stations.push({
    id: 'prep_main',
    type: 'prep',
    label: 'Bancada de Preparo',
    x: 546,
    y: 94,
    w: 112,
    h: 68,
    standX: 602,
    standY: 192
  });

  stations.push({
    id: 'assembly_main',
    type: 'assembly',
    label: 'Montagem de Pratos',
    x: 678,
    y: 94,
    w: 114,
    h: 68,
    standX: 735,
    standY: 192
  });

  stations.push({
    id: 'plate_stack',
    type: 'plate_stack',
    label: 'Pratos Limpos',
    x: 814,
    y: 94,
    w: 76,
    h: 68,
    standX: 830,
    standY: 192
  });

  stations.push({
    id: 'cooking_main',
    type: 'cooking',
    label: 'Fogão Principal',
    x: 826,
    y: 196,
    w: 102,
    h: 118,
    standX: 786,
    standY: 262
  });

  stations.push({
    id: 'sink_main',
    type: 'sink',
    label: 'Pia / Louça',
    x: 830,
    y: 334,
    w: 94,
    h: 82,
    standX: 788,
    standY: 374
  });

  stations.push({
    id: 'trash_main',
    type: 'trash',
    label: 'Lixeira',
    x: 846,
    y: 432,
    w: 68,
    h: 64,
    standX: 804,
    standY: 454
  });

  stations.push({
    id: 'assembly_lower',
    type: 'assembly',
    label: 'Montagem Extra',
    x: 556,
    y: 444,
    w: 98,
    h: 58,
    standX: 605,
    standY: 404
  });

  stations.push({
    id: 'warming_main',
    type: 'warming',
    label: 'Balcão de Retirada',
    x: 660,
    y: 444,
    w: 136,
    h: 58,
    standX: 728,
    standY: 404
  });

  return stations;
}

export const RESTAURANTS: Record<RestaurantId, RestaurantDef> = {
  diner: {
    id: 'diner',
    name: 'Lanchonete do Bairro',
    subtitle: 'Onde tudo começou — lanches, batatas e sopinhas.',
    mechanicSummary: 'Aprenda o ritmo de preparo, chapa e montagem com clientes amigáveis.',
    unlockCoins: 0,
    unlockRep: 0,
    baseIncomeMultiplier: 1.0,
    mapPin: { xPct: 16, yPct: 81 },
    palette: {
      floorDining: '#D4E4DA',
      floorDiningAlt: '#4A5D66',
      floorKitchen: '#EAECEF',
      floorKitchenAlt: '#DDE2E7',
      wallTop: '#FFF2DC',
      awningA: '#D93B2B',
      awningB: '#FFF8EB',
      accent: '#D93B2B',
      counterWood: '#9B5326',
      counterTop: '#F3D2AA'
    },
    recipes: [
      'dish_salad',
      'dish_fries',
      'dish_burger',
      'dish_steak_salad',
      'dish_soup',
      'dish_double_burger',
      'dish_combo',
      'dish_roast_plate'
    ],
    pantryItems: [
      { itemId: 'raw_tomato', label: 'Tomate' },
      { itemId: 'raw_lettuce', label: 'Alface' },
      { itemId: 'raw_steak', label: 'Carne' },
      { itemId: 'raw_potato', label: 'Batata' },
      { itemId: 'raw_carrot', label: 'Cenoura' }
    ],
    stations: makeLayout([
      { itemId: 'raw_tomato', label: 'Tomate' },
      { itemId: 'raw_lettuce', label: 'Alface' },
      { itemId: 'raw_steak', label: 'Carne' },
      { itemId: 'raw_potato', label: 'Batata' },
      { itemId: 'raw_carrot', label: 'Cenoura' }
    ]),
    tables: makeStandardTables(),
    decoSlots: makeStandardDecos()
  },

  cafe: {
    id: 'cafe',
    name: 'Cafeteria Aconchego',
    subtitle: 'Espressos aromáticos, lattes, croissants e cookies.',
    mechanicSummary: 'Sirva em sequência. A partir do combo 3, cada pedido rende 2 moedas extras de gorjeta.',
    unlockCoins: 380,
    unlockRep: 30,
    baseIncomeMultiplier: 1.3,
    mapPin: { xPct: 27, yPct: 44 },
    palette: {
      floorDining: '#C78143',
      floorDiningAlt: '#B87135',
      floorKitchen: '#F3E6D3',
      floorKitchenAlt: '#E9DAC4',
      wallTop: '#F7ECD8',
      awningA: '#1F7A54',
      awningB: '#FFF8EC',
      accent: '#1F7A54',
      counterWood: '#9A5428',
      counterTop: '#F3E3CA'
    },
    recipes: [
      'dish_espresso',
      'dish_croissant',
      'dish_latte',
      'dish_cinnamon_roll',
      'dish_cookie',
      'dish_iced_coffee',
      'dish_muffin'
    ],
    pantryItems: [
      { itemId: 'raw_coffee', label: 'Café' },
      { itemId: 'raw_dough', label: 'Massa' },
      { itemId: 'raw_milk', label: 'Leite' },
      { itemId: 'raw_chocolate', label: 'Choco' }
    ],
    stations: makeLayout([
      { itemId: 'raw_coffee', label: 'Café' },
      { itemId: 'raw_dough', label: 'Massa' },
      { itemId: 'raw_milk', label: 'Leite' },
      { itemId: 'raw_chocolate', label: 'Choco' }
    ]),
    tables: makeStandardTables(),
    decoSlots: makeStandardDecos()
  },

  pizzeria: {
    id: 'pizzeria',
    name: 'Pizzaria da Praça',
    subtitle: 'Forno a lenha de tijolinho, massas e coberturas.',
    mechanicSummary: 'Prepare as coberturas enquanto o forno assa. Retirar no ponto dá 35% a mais na próxima entrega.',
    unlockCoins: 950,
    unlockRep: 70,
    baseIncomeMultiplier: 1.6,
    mapPin: { xPct: 57, yPct: 31 },
    palette: {
      floorDining: '#C26642',
      floorDiningAlt: '#B25836',
      floorKitchen: '#F2E7D5',
      floorKitchenAlt: '#E6D8C3',
      wallTop: '#FFF1DA',
      awningA: '#C9342B',
      awningB: '#2A7B4E',
      accent: '#C9342B',
      counterWood: '#8A4420',
      counterTop: '#F5D5AA'
    },
    recipes: [
      'dish_pizza_margherita',
      'dish_pizza_pepperoni',
      'dish_pizza_veggie',
      'dish_focaccia',
      'dish_calzone',
      'dish_pizza_supreme'
    ],
    pantryItems: [
      { itemId: 'raw_dough', label: 'Massa' },
      { itemId: 'raw_tomato', label: 'Tomate' },
      { itemId: 'raw_cheese', label: 'Queijo' },
      { itemId: 'raw_pepperoni', label: 'Pepperoni' },
      { itemId: 'raw_lettuce', label: 'Alface' }
    ],
    stations: makeLayout([
      { itemId: 'raw_dough', label: 'Massa' },
      { itemId: 'raw_tomato', label: 'Tomate' },
      { itemId: 'raw_cheese', label: 'Queijo' },
      { itemId: 'raw_pepperoni', label: 'Pepperoni' },
      { itemId: 'raw_lettuce', label: 'Alface' }
    ]),
    tables: makeStandardTables(),
    decoSlots: makeStandardDecos()
  },

  bakery: {
    id: 'bakery',
    name: 'Confeitaria Morango',
    subtitle: 'Bolos de morango, donuts glaceados, cupcakes e tortas.',
    mechanicSummary: 'Prepare bases e finalize doces coloridos com cobertura fresca!',
    unlockCoins: 1650,
    unlockRep: 120,
    baseIncomeMultiplier: 1.9,
    mapPin: { xPct: 84, yPct: 44 },
    palette: {
      floorDining: '#D99A6C',
      floorDiningAlt: '#CC8B5E',
      floorKitchen: '#FAE8F0',
      floorKitchenAlt: '#F3DAE5',
      wallTop: '#FBEFF9',
      awningA: '#EC4899',
      awningB: '#FFF7FB',
      accent: '#EC4899',
      counterWood: '#B57CC4',
      counterTop: '#FCEAD2'
    },
    recipes: [
      'dish_donut',
      'dish_cake',
      'dish_cupcake',
      'dish_cake_slice',
      'dish_fruit_tart',
      'dish_choco_cake'
    ],
    pantryItems: [
      { itemId: 'raw_dough', label: 'Massa' },
      { itemId: 'raw_strawberry', label: 'Morango' },
      { itemId: 'raw_chocolate', label: 'Choco' },
      { itemId: 'raw_fruit', label: 'Frutas' }
    ],
    stations: makeLayout([
      { itemId: 'raw_dough', label: 'Massa' },
      { itemId: 'raw_strawberry', label: 'Morango' },
      { itemId: 'raw_chocolate', label: 'Choco' },
      { itemId: 'raw_fruit', label: 'Frutas' }
    ]),
    tables: makeStandardTables(),
    decoSlots: makeStandardDecos()
  },

  beach: {
    id: 'beach',
    name: 'Quiosque da Praia',
    subtitle: 'Peixes grelhados, camarões e limonadas à beira-mar.',
    mechanicSummary: 'Ondas intensas de turistas pedindo grelhados rápidos e bebidas!',
    unlockCoins: 2500,
    unlockRep: 180,
    baseIncomeMultiplier: 2.3,
    mapPin: { xPct: 81, yPct: 80 },
    palette: {
      floorDining: '#E2B981',
      floorDiningAlt: '#D5A96F',
      floorKitchen: '#D4F0EE',
      floorKitchenAlt: '#C4E7E5',
      wallTop: '#FFF8E6',
      awningA: '#0EA5E9',
      awningB: '#FDE047',
      accent: '#0284C7',
      counterWood: '#149E90',
      counterTop: '#F8E8C8'
    },
    recipes: [
      'dish_lemonade',
      'dish_fish',
      'dish_shrimp',
      'dish_shrimp_salad',
      'dish_beach_platter',
      'dish_ceviche'
    ],
    pantryItems: [
      { itemId: 'raw_fruit', label: 'Frutas' },
      { itemId: 'raw_fish', label: 'Peixe' },
      { itemId: 'raw_shrimp', label: 'Camarão' },
      { itemId: 'raw_lettuce', label: 'Alface' },
      { itemId: 'raw_tomato', label: 'Tomate' }
    ],
    stations: makeLayout([
      { itemId: 'raw_fruit', label: 'Frutas' },
      { itemId: 'raw_fish', label: 'Peixe' },
      { itemId: 'raw_shrimp', label: 'Camarão' },
      { itemId: 'raw_lettuce', label: 'Alface' },
      { itemId: 'raw_tomato', label: 'Tomate' }
    ]),
    tables: makeStandardTables(),
    decoSlots: makeStandardDecos()
  },

  sushi_bar: {
    id: 'sushi_bar',
    name: 'Izakaya Neon',
    subtitle: 'Sushis frescos, lámen fumegante, tempurá e chá matcha.',
    mechanicSummary: 'Cozinha em U noturna sob luzes neon rosa e âmbar com pedidos ágeis!',
    unlockCoins: 3400,
    unlockRep: 250,
    baseIncomeMultiplier: 2.7,
    mapPin: { xPct: 36, yPct: 18 },
    palette: {
      floorDining: '#222038',
      floorDiningAlt: '#1B192E',
      floorKitchen: '#312D48',
      floorKitchenAlt: '#28243C',
      wallTop: '#2E2240',
      awningA: '#EC4899',
      awningB: '#06B6D4',
      accent: '#EC4899',
      counterWood: '#4C218A',
      counterTop: '#E2DBFE'
    },
    recipes: [
      'dish_matcha_tea',
      'dish_salmon_sushi',
      'dish_ramen',
      'dish_tempura',
      'dish_sushi_boat',
      'dish_izakaya_combo'
    ],
    pantryItems: [
      { itemId: 'raw_salmon', label: 'Salmão' },
      { itemId: 'raw_rice', label: 'Arroz' },
      { itemId: 'raw_nori', label: 'Nori' },
      { itemId: 'raw_noodle', label: 'Lámen' },
      { itemId: 'raw_matcha', label: 'Matcha' }
    ],
    stations: makeIzakayaLayout([
      { itemId: 'raw_salmon', label: 'Salmão' },
      { itemId: 'raw_rice', label: 'Arroz' },
      { itemId: 'raw_nori', label: 'Nori' },
      { itemId: 'raw_noodle', label: 'Lámen' },
      { itemId: 'raw_matcha', label: 'Matcha' }
    ]),
    tables: makeFiveTables(),
    decoSlots: makeStandardDecos()
  },

  steakhouse: {
    id: 'steakhouse',
    name: 'Brasa Nobre',
    subtitle: 'Cortes suculentos na brasa, batatas rústicas e manteiga de ervas.',
    mechanicSummary: 'Braseiro intenso no topo: gerencie o ponto exato antes que a brasa queime!',
    unlockCoins: 4600,
    unlockRep: 340,
    baseIncomeMultiplier: 3.1,
    mapPin: { xPct: 48, yPct: 68 },
    palette: {
      floorDining: '#52301E',
      floorDiningAlt: '#462717',
      floorKitchen: '#584236',
      floorKitchenAlt: '#4C382D',
      wallTop: '#6A3D28',
      awningA: '#B91C1C',
      awningB: '#F59E0B',
      accent: '#EA580C',
      counterWood: '#7C2D12',
      counterTop: '#FCE39C'
    },
    recipes: [
      'dish_grilled_ribeye',
      'dish_rustic_potato',
      'dish_herb_steak',
      'dish_butter_corn',
      'dish_mixed_grill',
      'dish_prime_feast'
    ],
    pantryItems: [
      { itemId: 'raw_ribeye', label: 'Ancho' },
      { itemId: 'raw_potato', label: 'Batata' },
      { itemId: 'raw_garlic', label: 'Alho' },
      { itemId: 'raw_butter', label: 'Manteiga' },
      { itemId: 'raw_corn', label: 'Milho' }
    ],
    stations: makeSteakhouseLayout([
      { itemId: 'raw_ribeye', label: 'Ancho' },
      { itemId: 'raw_potato', label: 'Batata' },
      { itemId: 'raw_garlic', label: 'Alho' },
      { itemId: 'raw_butter', label: 'Manteiga' },
      { itemId: 'raw_corn', label: 'Milho' }
    ]),
    tables: makeFiveTables(),
    decoSlots: makeStandardDecos()
  },

  michelin: {
    id: 'michelin',
    name: 'Atelier Dourado',
    subtitle: 'Alta gastronomia: risoto de trufas, bisque, pato e flambados.',
    mechanicSummary: 'Ilha central de empratamento fino e mesa VIP central com exigência máxima!',
    unlockCoins: 6200,
    unlockRep: 460,
    baseIncomeMultiplier: 3.6,
    mapPin: { xPct: 72, yPct: 16 },
    palette: {
      floorDining: '#EFE6D2',
      floorDiningAlt: '#E2D4B7',
      floorKitchen: '#F4EEE2',
      floorKitchenAlt: '#EAE1D0',
      wallTop: '#FAF4E6',
      awningA: '#B45309',
      awningB: '#FEF3C7',
      accent: '#D97706',
      counterWood: '#523A24',
      counterTop: '#FCE8A6'
    },
    recipes: [
      'dish_truffle_risotto',
      'dish_creme_brulee',
      'dish_lobster_bisque',
      'dish_duck_confit',
      'dish_flambe_dessert',
      'dish_tasting_menu'
    ],
    pantryItems: [
      { itemId: 'raw_truffle', label: 'Trufa' },
      { itemId: 'raw_lobster', label: 'Lagosta' },
      { itemId: 'raw_duck', label: 'Pato' },
      { itemId: 'raw_cream', label: 'Creme' },
      { itemId: 'raw_berry', label: 'Frutas' }
    ],
    stations: makeAtelierLayout([
      { itemId: 'raw_truffle', label: 'Trufa' },
      { itemId: 'raw_lobster', label: 'Lagosta' },
      { itemId: 'raw_duck', label: 'Pato' },
      { itemId: 'raw_cream', label: 'Creme' },
      { itemId: 'raw_berry', label: 'Frutas' }
    ]),
    tables: makeFiveTables(),
    decoSlots: makeStandardDecos()
  }
};

export const RESTAURANT_ORDER: RestaurantId[] = [
  'diner',
  'cafe',
  'pizzeria',
  'bakery',
  'beach',
  'sushi_bar',
  'steakhouse',
  'michelin'
];

export function getRestaurantDisplayName(restId: RestaurantId, save: SaveData): string {
  if (restId === 'diner') {
    const custom = save.restaurantName?.trim();
    return custom || RESTAURANTS.diner.name;
  }
  return RESTAURANTS[restId].name;
}

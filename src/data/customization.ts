export interface CosmeticOption {
  id: string;
  name: string;
  cost: number;
  spritePath?: string;
  unlockHint?: string;
}

export const SKIN_TONES = [
  { id: '#FFF0E0', name: 'Marfim Suave' },
  { id: '#FFE0C4', name: 'Pêssego Claro' },
  { id: '#F6C6A0', name: 'Dourado Suave' },
  { id: '#EEB585', name: 'Mel Dourado' },
  { id: '#E3A476', name: 'Caramelo' },
  { id: '#BD7B4D', name: 'Canela' },
  { id: '#8C5230', name: 'Chocolate' },
  { id: '#5C341E', name: 'Café' },
  { id: '#472515', name: 'Cacau Profundo' }
];

export const HAIR_STYLES: CosmeticOption[] = [
  { id: 'bob', name: 'Rabo Canônico', cost: 0 },
  { id: 'short', name: 'Curtinho Fofo', cost: 0 },
  { id: 'bun', name: 'Coque de Chef', cost: 0 },
  { id: 'pigtails', name: 'Maria-Chiquinha', cost: 60 },
  { id: 'curly', name: 'Cachos Volumosos', cost: 75 },
  { id: 'braids', name: 'Tranças Duplas', cost: 90 },
  { id: 'wavy', name: 'Ondulado Longo', cost: 85 },
  { id: 'space_buns', name: 'Coquinhos Duplos', cost: 95 },
  { id: 'ponytail_high', name: 'Rabo Alto', cost: 80 },
  { id: 'side_swept', name: 'Franja Lateral Longa', cost: 70 },
  { id: 'twin_buns_braid', name: 'Coques Trançados', cost: 105 },
  { id: 'bob_waves', name: 'Bob Ondulado', cost: 75 },
  { id: 'wolf_cut', name: 'Repicado Moderno', cost: 90 }
];

export const HAIR_COLORS = [
  { id: '#5C3317', name: 'Castanho' },
  { id: '#241915', name: 'Preto' },
  { id: '#E2A84B', name: 'Loiro Mel' },
  { id: '#C84B28', name: 'Ruivo' },
  { id: '#F26B9A', name: 'Rosa Morango' },
  { id: '#6B5CE7', name: 'Lavanda' },
  { id: '#2BB3A3', name: 'Menta' },
  { id: '#E5E7EB', name: 'Prata' },
  { id: '#2563EB', name: 'Azul Oceano' },
  { id: '#10B981', name: 'Verde Esmeralda' },
  { id: '#FDBA94', name: 'Pêssego Pastel' },
  { id: '#B77234', name: 'Caramelo Dourado' },
  { id: '#7E22CE', name: 'Roxo Uva' },
  { id: '#3E2114', name: 'Chocolate Quente' }
];

export const EYE_STYLES: CosmeticOption[] = [
  { id: 'classic', name: 'Canônico Brilhante', cost: 0 },
  { id: 'lashes', name: 'Cílios Delicados', cost: 0 },
  { id: 'happy', name: 'Sorridente', cost: 40 },
  { id: 'starry', name: 'Estrelinha', cost: 80 },
  { id: 'heart', name: 'Apaixonado', cost: 95 },
  { id: 'wink', name: 'Piscadinha', cost: 75 },
  { id: 'sparkle_aqua', name: 'Brilho Água-Marinha', cost: 85 },
  { id: 'sleepy_cute', name: 'Sonolento Fofo', cost: 70 },
  { id: 'cat_eyes', name: 'Olhos de Gatinha', cost: 95 },
  { id: 'blush_crescent', name: 'Meia-Lua Corada', cost: 80 }
];

export const HAT_OPTIONS: CosmeticOption[] = [
  { id: 'straw', name: 'Chapéu de Palha', cost: 0, spritePath: 'wardrobe/hat_straw' },
  { id: 'toque', name: 'Touca de Chef', cost: 50, spritePath: 'wardrobe/hat_toque' },
  { id: 'beret', name: 'Boina Menta', cost: 75, spritePath: 'wardrobe/hat_beret' },
  { id: 'diner_cap', name: 'Quepe Retrô', cost: 80, spritePath: 'wardrobe/hat_diner' },
  { id: 'bandana', name: 'Bandana Bolinhas', cost: 65, spritePath: 'wardrobe/hat_bandana' },
  { id: 'pastry_bow', name: 'Touca Lilás Laço', cost: 110, spritePath: 'wardrobe_gen/hat_pastry_bow' },
  { id: 'sailor_bandana', name: 'Bandana Âncora', cost: 120, spritePath: 'wardrobe_gen/hat_sailor_bandana' },
  { id: 'cat_ears', name: 'Tiara de Gatinho', cost: 120, spritePath: 'wardrobe_gen/hat_cat_ears', unlockHint: 'Grátis no Cap. 2 do Mingau!' },
  { id: 'crown_gold', name: 'Coroa Chef Real', cost: 180, spritePath: 'wardrobe_gen/hat_crown_gold' },
  { id: 'strawberry_bow', name: 'Laço de Morango', cost: 115, spritePath: 'wardrobe_gen/hat_strawberry_bow' },
  { id: 'bear_ears', name: 'Tiara de Ursinho', cost: 125, spritePath: 'wardrobe_gen/hat_bear_ears' },
  { id: 'bunny_ears', name: 'Orelhinhas de Coelha', cost: 130, spritePath: 'wardrobe_gen/hat_bunny_ears' },
  { id: 'sun_hat', name: 'Chapéu Florido', cost: 110, spritePath: 'wardrobe_gen/hat_sun_hat' },
  { id: 'sushi_headband', name: 'Faixa Itamae Neon', cost: 150, spritePath: 'wardrobe_gen/hat_sushi_headband' },
  { id: 'grill_bandana', name: 'Bandana Brasa Nobre', cost: 165, spritePath: 'wardrobe_gen/hat_grill_bandana' },
  { id: 'michelin_toque', name: 'Toque Estrela Dourada', cost: 195, spritePath: 'wardrobe_gen/hat_michelin_toque' },
  { id: 'cyber_visor', name: 'Visor Cibernético', cost: 240, spritePath: 'wardrobe_gen/hat_cyber_visor' },
  { id: 'frog_beanie', name: 'Gorro Sapinho', cost: 55, spritePath: 'wardrobe_gen/hat_gen_01' },
  { id: 'panda_hood', name: 'Capuz Panda Fofo', cost: 75, spritePath: 'wardrobe_gen/hat_gen_02' },
  { id: 'wizard_chef', name: 'Chapéu Mago Estrelado', cost: 95, spritePath: 'wardrobe_gen/hat_gen_03' },
  { id: 'cherry_beret', name: 'Boina Cerejinha', cost: 65, spritePath: 'wardrobe_gen/hat_gen_04' },
  { id: 'sakura_crown', name: 'Tiara Sakura', cost: 70, spritePath: 'wardrobe_gen/hat_gen_05' },
  { id: 'sailor_cap', name: 'Quepe Capitã', cost: 80, spritePath: 'wardrobe_gen/hat_gen_06' },
  { id: 'fox_ears', name: 'Orelhinhas de Raposa', cost: 85, spritePath: 'wardrobe_gen/hat_gen_07' },
  { id: 'bee_antenna', name: 'Tiara Abelhinha', cost: 60, spritePath: 'wardrobe_gen/hat_gen_08' },
  { id: 'mushroom_cap', name: 'Chapéu Cogumelo', cost: 70, spritePath: 'wardrobe_gen/hat_gen_09' },
  { id: 'cupcake_hat', name: 'Chapéu Cupcake Doce', cost: 90, spritePath: 'wardrobe_gen/hat_gen_10' },
  { id: 'pirate_bandana', name: 'Bandana Pirata Bolinhas', cost: 65, spritePath: 'wardrobe_gen/hat_gen_11' },
  { id: 'flower_crown', name: 'Coroa Primavera', cost: 75, spritePath: 'wardrobe_gen/hat_gen_12' },
  { id: 'donut_halo', name: 'Tiara Rosquinha', cost: 80, spritePath: 'wardrobe_gen/hat_gen_13' },
  { id: 'cowboy_chef', name: 'Chapéu Cowboy Chef', cost: 95, spritePath: 'wardrobe_gen/hat_gen_14' },
  { id: 'witch_pastry', name: 'Chapéu Bruxinha Doce', cost: 105, spritePath: 'wardrobe_gen/hat_gen_15' },
  { id: 'royal_tiara', name: 'Tiara Princesa Real', cost: 140, spritePath: 'wardrobe_gen/hat_gen_16' },
  { id: 'shiba_hood', name: 'Capuz Shiba Inu', cost: 85, spritePath: 'wardrobe_gen/hat_gen_17' },
  { id: 'matcha_beret', name: 'Boina Matcha', cost: 75, spritePath: 'wardrobe_gen/hat_gen_18' },
  { id: 'star_headband', name: 'Tiara Estrelas Duplas', cost: 70, spritePath: 'wardrobe_gen/hat_gen_19' },
  { id: 'croissant_hat', name: 'Chapéu Croissant', cost: 90, spritePath: 'wardrobe_gen/hat_gen_20' },
  { id: 'none', name: 'Sem Chapéu', cost: 0 }
];

export const OUTFIT_OPTIONS: CosmeticOption[] = [
  { id: 'apron', name: 'Avental Clássico', cost: 0 },
  { id: 'apron_red', name: 'Avental Vermelho', cost: 70, spritePath: 'wardrobe/apron_red' },
  { id: 'apron_mint', name: 'Avental Listrado Menta', cost: 85, spritePath: 'wardrobe/apron_mint' },
  { id: 'apron_lilac', name: 'Avental Xadrez Lilás', cost: 95, spritePath: 'wardrobe/apron_lilac' },
  { id: 'apron_gold', name: 'Avental Dourado Chef', cost: 110, spritePath: 'wardrobe/apron_gold' },
  { id: 'retro_diner', name: 'Vestido Retrô Azul', cost: 120 },
  { id: 'cafe_barista', name: 'Barista Verde', cost: 130 },
  { id: 'pizza_master', name: 'Mestre da Pizza', cost: 145 },
  { id: 'pastry_chef', name: 'Confeiteira Lilás', cost: 155 },
  { id: 'sailor_beach', name: 'Chef Marinheira', cost: 165 },
  { id: 'cat_apron', name: 'Avental de Gatinho', cost: 140, spritePath: 'wardrobe_gen/outfit_cat_apron' },
  { id: 'apron_rainbow', name: 'Avental Arco-Íris', cost: 135, spritePath: 'wardrobe_gen/outfit_apron_rainbow' },
  { id: 'apron_starry', name: 'Avental Noite Estrelada', cost: 145, spritePath: 'wardrobe_gen/outfit_apron_starry' },
  { id: 'apron_berry', name: 'Avental Moranguinho', cost: 125, spritePath: 'wardrobe_gen/outfit_apron_berry' },
  { id: 'bistro_royal', name: 'Uniforme Chef Real', cost: 175, spritePath: 'wardrobe_gen/outfit_bistro_royal' },
  { id: 'sushi_neon', name: 'Kimono Izakaya Neon', cost: 195, spritePath: 'wardrobe_gen/outfit_sushi_neon' },
  { id: 'steak_master', name: 'Avental Mestre da Brasa', cost: 215, spritePath: 'wardrobe_gen/outfit_steak_master' },
  { id: 'michelin_gold', name: 'Dólmã Atelier Dourado', cost: 260, spritePath: 'wardrobe_gen/outfit_michelin_gold' },
  { id: 'cyber_holo', name: 'Traje Chef Cibernético', cost: 310, spritePath: 'wardrobe_gen/outfit_cyber_holo' },
  { id: 'sakura_kimono', name: 'Kimono Sakura', cost: 120, spritePath: 'wardrobe_gen/outfit_gen_01' },
  { id: 'bee_apron', name: 'Avental Abelhinha', cost: 75, spritePath: 'wardrobe_gen/outfit_gen_02' },
  { id: 'strawberry_dress', name: 'Vestido Morango Renda', cost: 130, spritePath: 'wardrobe_gen/outfit_gen_03' },
  { id: 'galaxy_chef', name: 'Dólmã Galáxia Estelar', cost: 145, spritePath: 'wardrobe_gen/outfit_gen_04' },
  { id: 'matcha_barista', name: 'Avental Barista Matcha', cost: 85, spritePath: 'wardrobe_gen/outfit_gen_05' },
  { id: 'honey_bear', name: 'Avental Ursinho Mel', cost: 95, spritePath: 'wardrobe_gen/outfit_gen_06' },
  { id: 'mint_patisserie', name: 'Avental Pâtisserie Menta', cost: 110, spritePath: 'wardrobe_gen/outfit_gen_07' },
  { id: 'denim_bistro', name: 'Avental Jeans Bistrô', cost: 80, spritePath: 'wardrobe_gen/outfit_gen_08' },
  { id: 'lavender_maid', name: 'Vestido Lavanda Doce', cost: 125, spritePath: 'wardrobe_gen/outfit_gen_09' },
  { id: 'autumn_plaid', name: 'Avental Xadrez Outono', cost: 90, spritePath: 'wardrobe_gen/outfit_gen_10' },
  { id: 'ocean_breeze', name: 'Avental Brisa do Mar', cost: 95, spritePath: 'wardrobe_gen/outfit_gen_11' },
  { id: 'chocolate_truffle', name: 'Avental Trufa Cacau', cost: 105, spritePath: 'wardrobe_gen/outfit_gen_12' },
  { id: 'peach_blossom', name: 'Dólmã Flor de Pêssego', cost: 115, spritePath: 'wardrobe_gen/outfit_gen_13' },
  { id: 'emerald_velvet', name: 'Avental Veludo Esmeralda', cost: 135, spritePath: 'wardrobe_gen/outfit_gen_14' },
  { id: 'sunny_sunflower', name: 'Avental Girassol', cost: 85, spritePath: 'wardrobe_gen/outfit_gen_15' },
  { id: 'panda_apron', name: 'Avental Panda', cost: 100, spritePath: 'wardrobe_gen/outfit_gen_16' },
  { id: 'froggy_overalls', name: 'Jardineira Sapinho', cost: 110, spritePath: 'wardrobe_gen/outfit_gen_17' },
  { id: 'rose_gala', name: 'Dólmã Gala Rosé', cost: 150, spritePath: 'wardrobe_gen/outfit_gen_18' },
  { id: 'caramel_cafe', name: 'Avental Café Caramelo', cost: 95, spritePath: 'wardrobe_gen/outfit_gen_19' },
  { id: 'pastel_cloud', name: 'Avental Nuvem Arco-Íris', cost: 120, spritePath: 'wardrobe_gen/outfit_gen_20' }
];

export const OUTFIT_COLORS = [
  { id: '#3B9E5A', name: 'Verde Folha' },
  { id: '#E63946', name: 'Vermelho' },
  { id: '#3B82F6', name: 'Azul Céu' },
  { id: '#F59E0B', name: 'Amarelo Sol' },
  { id: '#EC4899', name: 'Rosa Morango' },
  { id: '#8B5CF6', name: 'Lilás' },
  { id: '#14B8A6', name: 'Turquesa' },
  { id: '#374151', name: 'Grafite' },
  { id: '#FB7185', name: 'Coral' },
  { id: '#F97316', name: 'Laranja Pôr do Sol' },
  { id: '#1E3A8A', name: 'Azul Marinho' },
  { id: '#F5E6C8', name: 'Creme Baunilha' }
];

export const PATTERN_OPTIONS: CosmeticOption[] = [
  { id: 'solid', name: 'Liso Limpo', cost: 0 },
  { id: 'stripes', name: 'Listras Bistrô', cost: 55 },
  { id: 'dots', name: 'Bolinhas Fofas', cost: 55 },
  { id: 'hearts', name: 'Corações Bordados', cost: 85 },
  { id: 'stars', name: 'Estrelinhas', cost: 80 },
  { id: 'gingham', name: 'Xadrez Piquenique', cost: 75 },
  { id: 'cherries', name: 'Cerejinhas', cost: 90 },
  { id: 'plaid_pastel', name: 'Xadrez Pastel', cost: 70 },
  { id: 'polka_gold', name: 'Poá Dourado', cost: 85 },
  { id: 'sakura_petals', name: 'Pétalas Sakura', cost: 95 },
  { id: 'paw_prints', name: 'Patinhas Fofas', cost: 90 }
];

export const ACCESSORY_COSMETICS: CosmeticOption[] = [
  { id: 'none', name: 'Nenhum', cost: 0 },
  { id: 'glasses', name: 'Óculos Redondos', cost: 70, spritePath: 'wardrobe/acc_glasses' },
  { id: 'blush_pin', name: 'Broche Estrela', cost: 65, spritePath: 'wardrobe/acc_star_pin' },
  { id: 'tomato_pin', name: 'Broche Tomatinho', cost: 75, spritePath: 'wardrobe/acc_tomato_pin' },
  { id: 'scarf', name: 'Lenço Listrado', cost: 85, spritePath: 'wardrobe/acc_scarf' },
  { id: 'heart_shades', name: 'Óculos Coração', cost: 105, spritePath: 'wardrobe_gen/acc_heart_shades' },
  { id: 'bowtie', name: 'Gravata Borboleta', cost: 80, spritePath: 'wardrobe_gen/acc_bowtie' },
  { id: 'flower_ear', name: 'Flor Tropical', cost: 75, spritePath: 'wardrobe_gen/acc_flower_ear' },
  { id: 'pearls', name: 'Colar de Pérolas', cost: 95 },
  { id: 'neon_pin', name: 'Broche Neon', cost: 115, spritePath: 'wardrobe_gen/acc_neon_pin' },
  { id: 'gold_medal', name: 'Medalha Estrelada', cost: 145, spritePath: 'wardrobe_gen/acc_gold_medal' },
  { id: 'holo_wings', name: 'Asas Holográficas', cost: 190, spritePath: 'wardrobe_gen/acc_holo_wings' },
  { id: 'cat_glasses', name: 'Óculos Gatinho Rosa', cost: 65, spritePath: 'wardrobe_gen/acc_gen_01' },
  { id: 'pink_bow_collar', name: 'Gargantilha Laço & Guizo', cost: 75, spritePath: 'wardrobe_gen/acc_gen_02' },
  { id: 'sakura_clip', name: 'Presilha Flor de Sakura', cost: 50, spritePath: 'wardrobe_gen/acc_gen_03' },
  { id: 'golden_whisk_pin', name: 'Broche Fouet Dourado', cost: 60, spritePath: 'wardrobe_gen/acc_gen_04' },
  { id: 'croissant_brooch', name: 'Broche Croissant', cost: 55, spritePath: 'wardrobe_gen/acc_gen_05' },
  { id: 'angel_wings', name: 'Asas de Anjo Douradas', cost: 145, spritePath: 'wardrobe_gen/acc_gen_06' },
  { id: 'fairy_wings', name: 'Asas de Fada Cristal', cost: 150, spritePath: 'wardrobe_gen/acc_gen_07' },
  { id: 'chef_kerchief_red', name: 'Lenço Bolinhas Retrô', cost: 65, spritePath: 'wardrobe_gen/acc_gen_08' },
  { id: 'pearl_earrings', name: 'Brincos de Pérola', cost: 70, spritePath: 'wardrobe_gen/acc_gen_09' },
  { id: 'star_shades', name: 'Óculos Estrela Pop', cost: 85, spritePath: 'wardrobe_gen/acc_gen_10' },
  { id: 'strawberry_bag', name: 'Bolsinha Moranguinho', cost: 95, spritePath: 'wardrobe_gen/acc_gen_11' },
  { id: 'ribbon_choker', name: 'Choker Fita Coração', cost: 70, spritePath: 'wardrobe_gen/acc_gen_12' },
  { id: 'flower_lei', name: 'Colar Havaiano Floral', cost: 80, spritePath: 'wardrobe_gen/acc_gen_13' },
  { id: 'donut_pin', name: 'Broche Rosquinha', cost: 50, spritePath: 'wardrobe_gen/acc_gen_14' },
  { id: 'coffee_badge', name: 'Broche Café Quentinho', cost: 55, spritePath: 'wardrobe_gen/acc_gen_15' },
  { id: 'bell_ribbon', name: 'Laço Guizo Festivo', cost: 75, spritePath: 'wardrobe_gen/acc_gen_16' },
  { id: 'butterfly_clip', name: 'Presilha Borboleta', cost: 60, spritePath: 'wardrobe_gen/acc_gen_17' },
  { id: 'honey_jar_charm', name: 'Pingente Potinho de Mel', cost: 70, spritePath: 'wardrobe_gen/acc_gen_18' },
  { id: 'crown_brooch', name: 'Broche Mini Coroa', cost: 90, spritePath: 'wardrobe_gen/acc_gen_19' },
  { id: 'rainbow_scarf', name: 'Cachecol Arco-Íris', cost: 100, spritePath: 'wardrobe_gen/acc_gen_20' }
];

export const CELEBRATION_OPTIONS: CosmeticOption[] = [
  { id: 'hearts', name: 'Corações Alegres', cost: 0 },
  { id: 'sparkles', name: 'Estrelinhas Douradas', cost: 70 },
  { id: 'confetti', name: 'Chuva de Confete', cost: 110 },
  { id: 'rainbow', name: 'Arco-Íris Festivo', cost: 135 },
  { id: 'neon_sparks', name: 'Faíscas Neon', cost: 165 },
  { id: 'gold_flambe', name: 'Chuva Dourada Flambê', cost: 190 },
  { id: 'sakura_petals_fx', name: 'Chuva de Sakura', cost: 120 },
  { id: 'paw_stamps', name: 'Patinhas Douradas', cost: 110 },
  { id: 'bubble_pop', name: 'Bolhas Mágicas', cost: 105 },
  { id: 'star_halo', name: 'Aura de Estrelas', cost: 150 }
];

export interface OutfitSetDef {
  id: string;
  name: string;
  spritePath: string;
  description: string;
  unlockRequirement: string;
  cost: number;
  apply: {
    hat: string;
    outfit: string;
    outfitColor: string;
    pattern: string;
    accessory: string;
  };
}

export const OUTFIT_SETS: OutfitSetDef[] = [
  {
    id: 'starter',
    name: 'Lanchonete Clássica',
    spritePath: 'chefs/set_diner',
    description: 'Chapéu de palha, blusa verde e avental branco das referências.',
    unlockRequirement: 'Disponível desde o começo',
    cost: 0,
    apply: { hat: 'straw', outfit: 'apron', outfitColor: '#3B9E5A', pattern: 'solid', accessory: 'none' }
  },
  {
    id: 'retro_set',
    name: 'Garçonete Retrô',
    spritePath: 'chefs/set_retro',
    description: 'Quepe listrado e vestido turquesa com gravatinha vermelha!',
    unlockRequirement: 'Desbloquear por 140 moedas',
    cost: 140,
    apply: { hat: 'diner_cap', outfit: 'retro_diner', outfitColor: '#14B8A6', pattern: 'dots', accessory: 'none' }
  },
  {
    id: 'cafe_set',
    name: 'Barista Aconchego',
    spritePath: 'chefs/set_cafe',
    description: 'Boina menta e avental verde com xícara bordada.',
    unlockRequirement: 'Desbloquear por 160 moedas',
    cost: 160,
    apply: { hat: 'beret', outfit: 'cafe_barista', outfitColor: '#2E9E7A', pattern: 'solid', accessory: 'none' }
  },
  {
    id: 'pizza_set',
    name: 'Mestre Pizzaiolo',
    spritePath: 'chefs/set_pizza',
    description: 'Touca branca clássica e avental bordado de pizza!',
    unlockRequirement: 'Desbloquear por 180 moedas',
    cost: 180,
    apply: { hat: 'toque', outfit: 'pizza_master', outfitColor: '#991B1B', pattern: 'solid', accessory: 'scarf' }
  },
  {
    id: 'pastry_set',
    name: 'Confeiteira Morango',
    spritePath: 'chefs/set_pastry',
    description: 'Touca lilás com laço e avental de cupcake doce!',
    unlockRequirement: 'Desbloquear por 200 moedas',
    cost: 200,
    apply: { hat: 'pastry_bow', outfit: 'pastry_chef', outfitColor: '#A855F7', pattern: 'solid', accessory: 'none' }
  },
  {
    id: 'beach_set',
    name: 'Chef da Praia',
    spritePath: 'chefs/set_beach',
    description: 'Bandana com âncora, camisa listrada marinheira e avental!',
    unlockRequirement: 'Desbloquear por 220 moedas',
    cost: 220,
    apply: { hat: 'sailor_bandana', outfit: 'sailor_beach', outfitColor: '#3B82F6', pattern: 'stripes', accessory: 'scarf' }
  },
  {
    id: 'royal_set',
    name: 'Chef Real Dourada',
    spritePath: 'chefs/set_diner',
    description: 'Coroa dourada, uniforme de gala com botões de ouro e colar de pérolas!',
    unlockRequirement: 'Desbloquear por 260 moedas',
    cost: 260,
    apply: { hat: 'crown_gold', outfit: 'bistro_royal', outfitColor: '#1E3A8A', pattern: 'stars', accessory: 'pearls' }
  },
  {
    id: 'berry_set',
    name: 'Doce Moranguinho',
    spritePath: 'chefs/set_pastry',
    description: 'Laço de morango, avental moranguinho com cerejinhas e óculos coração!',
    unlockRequirement: 'Desbloquear por 230 moedas',
    cost: 230,
    apply: { hat: 'strawberry_bow', outfit: 'apron_berry', outfitColor: '#FB7185', pattern: 'cherries', accessory: 'heart_shades' }
  },
  {
    id: 'starry_set',
    name: 'Noite Estrelada',
    spritePath: 'chefs/set_cafe',
    description: 'Orelhinhas de coelha, avental estrelado azul-marinho e gravata borboleta!',
    unlockRequirement: 'Desbloquear por 245 moedas',
    cost: 245,
    apply: { hat: 'bunny_ears', outfit: 'apron_starry', outfitColor: '#1E3A8A', pattern: 'stars', accessory: 'bowtie' }
  },
  {
    id: 'sushi_set',
    name: 'Mestre Sushi Neon',
    spritePath: 'wardrobe_gen/outfit_sushi_neon',
    description: 'Faixa Itamae luminosa e kimono noturno com brilho neon magenta e ciano!',
    unlockRequirement: 'Desbloquear por 310 moedas',
    cost: 310,
    apply: { hat: 'sushi_headband', outfit: 'sushi_neon', outfitColor: '#EC4899', pattern: 'solid', accessory: 'neon_pin' }
  },
  {
    id: 'steak_set',
    name: 'Mestre da Brasa',
    spritePath: 'wardrobe_gen/outfit_steak_master',
    description: 'Bandana carmesim e avental de couro para dominar o braseiro!',
    unlockRequirement: 'Desbloquear por 340 moedas',
    cost: 340,
    apply: { hat: 'grill_bandana', outfit: 'steak_master', outfitColor: '#B91C1C', pattern: 'stripes', accessory: 'scarf' }
  },
  {
    id: 'michelin_set',
    name: 'Chef Estrela Michelin',
    spritePath: 'wardrobe_gen/outfit_michelin_gold',
    description: 'Toque alto dourado, dólmã de gala branco e medalha estrelada!',
    unlockRequirement: 'Desbloquear por 420 moedas',
    cost: 420,
    apply: { hat: 'michelin_toque', outfit: 'michelin_gold', outfitColor: '#F5E6C8', pattern: 'stars', accessory: 'gold_medal' }
  },
  {
    id: 'cyber_holo_set',
    name: 'Chef Cibernético Holo',
    spritePath: 'wardrobe_gen/outfit_cyber_holo',
    description: 'Visor futurista, traje holográfico e asas emissivas compatíveis com RT 2D!',
    unlockRequirement: 'Desbloquear por 520 moedas',
    cost: 520,
    apply: { hat: 'cyber_visor', outfit: 'cyber_holo', outfitColor: '#06B6D4', pattern: 'stars', accessory: 'holo_wings' }
  },
  {
    id: 'sakura_bloom_set',
    name: 'Flor de Cerejeira',
    spritePath: 'wardrobe_gen/outfit_gen_01',
    description: 'Tiara sakura, kimono floral rosado com pétalas e presilha combinando!',
    unlockRequirement: 'Desbloquear por 190 moedas',
    cost: 190,
    apply: { hat: 'sakura_crown', outfit: 'sakura_kimono', outfitColor: '#F472B6', pattern: 'sakura_petals', accessory: 'sakura_clip' }
  },
  {
    id: 'froggy_bistro_set',
    name: 'Sapinho da Cozinha',
    spritePath: 'wardrobe_gen/outfit_gen_17',
    description: 'Gorro sapinho fofo, jardineira verde e broche fouet dourado!',
    unlockRequirement: 'Desbloquear por 175 moedas',
    cost: 175,
    apply: { hat: 'frog_beanie', outfit: 'froggy_overalls', outfitColor: '#22C55E', pattern: 'dots', accessory: 'golden_whisk_pin' }
  },
  {
    id: 'honey_bee_set',
    name: 'Abelha do Mel',
    spritePath: 'wardrobe_gen/outfit_gen_02',
    description: 'Anteninhas de abelhinha, avental listrado e pingente de mel dourado!',
    unlockRequirement: 'Desbloquear por 180 moedas',
    cost: 180,
    apply: { hat: 'bee_antenna', outfit: 'bee_apron', outfitColor: '#F59E0B', pattern: 'stripes', accessory: 'honey_jar_charm' }
  },
  {
    id: 'strawberry_patisserie_set',
    name: 'Confeitaria Morango',
    spritePath: 'wardrobe_gen/outfit_gen_03',
    description: 'Chapéu cupcake, vestido renda de morango e bolsinha combinando!',
    unlockRequirement: 'Desbloquear por 210 moedas',
    cost: 210,
    apply: { hat: 'cupcake_hat', outfit: 'strawberry_dress', outfitColor: '#FB7185', pattern: 'hearts', accessory: 'strawberry_bag' }
  },
  {
    id: 'celestial_fairy_set',
    name: 'Fada Estelar',
    spritePath: 'wardrobe_gen/outfit_gen_20',
    description: 'Tiara de estrelas duplas, avental nuvem arco-íris e asas de fada cristal!',
    unlockRequirement: 'Desbloquear por 240 moedas',
    cost: 240,
    apply: { hat: 'star_headband', outfit: 'pastel_cloud', outfitColor: '#8B5CF6', pattern: 'stars', accessory: 'fairy_wings' }
  },
  {
    id: 'panda_cafe_set',
    name: 'Café do Panda',
    spritePath: 'wardrobe_gen/outfit_gen_16',
    description: 'Capuz panda fofo, avental panda com patinhas e broche de café!',
    unlockRequirement: 'Desbloquear por 195 moedas',
    cost: 195,
    apply: { hat: 'panda_hood', outfit: 'panda_apron', outfitColor: '#374151', pattern: 'paw_prints', accessory: 'coffee_badge' }
  }
];

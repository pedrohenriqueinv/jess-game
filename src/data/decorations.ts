export interface DecorationOption {
  id: string;
  category: 'floor' | 'wall' | 'table' | 'corner';
  name: string;
  cost: number;
  description: string;
  previewColor: string;
  spritePath?: string;
}

export const DECORATIONS: DecorationOption[] = [
  // Floors (100% cosmetic)
  { id: 'floor_default', category: 'floor', name: 'Piso Original', cost: 0, description: 'O visual tradicional acolhedor do restaurante.', previewColor: '#253D3A' },
  { id: 'floor_honey', category: 'floor', name: 'Madeira Mel', cost: 80, description: 'Tábuas quentinhas de madeira polida.', previewColor: '#C57F41' },
  { id: 'floor_checker', category: 'floor', name: 'Xadrez Retrô', cost: 110, description: 'Clássico salão de lanchonete dos anos 50.', previewColor: '#E5E7EB' },
  { id: 'floor_pastel', category: 'floor', name: 'Ladrilho Pastel', cost: 120, description: 'Cerâmica suave com brilho encantador.', previewColor: '#F6E0D6' },
  { id: 'floor_herringbone', category: 'floor', name: 'Taco Espinha-de-Peixe', cost: 135, description: 'Parquet dourado artesanal em zigue-zague elegante.', previewColor: '#C88A4B' },
  { id: 'floor_marble', category: 'floor', name: 'Mármore Creme VIP', cost: 170, description: 'Ladrilhos creme polidos com veios e detalhes dourados.', previewColor: '#F7F1E3' },
  { id: 'floor_deck', category: 'floor', name: 'Deck Praiano', cost: 130, description: 'Tábuas de madeira ensolarada estilo quiosque à beira-mar.', previewColor: '#D9A76A' },

  // Walls / Awnings
  { id: 'wall_default', category: 'wall', name: 'Toldo Clássico', cost: 0, description: 'Listras alegres combinando com o tema.', previewColor: '#D93B2B' },
  { id: 'wall_mint', category: 'wall', name: 'Jardim Menta', cost: 90, description: 'Janela florida e tons refrescantes.', previewColor: '#3BA385' },
  { id: 'wall_starry', category: 'wall', name: 'Noite Estrelada', cost: 140, description: 'Paredes aconchegantes com luzinhas quentes.', previewColor: '#312E81' },
  { id: 'wall_berry', category: 'wall', name: 'Confeitaria Morango', cost: 135, description: 'Toldo rosa e creme com parede doce de moranguinhos.', previewColor: '#F472B6' },
  { id: 'wall_brick', category: 'wall', name: 'Tijolinho Rústico', cost: 125, description: 'Parede de tijolos quentinhos com toldo verde bistrô.', previewColor: '#B8563A' },
  { id: 'wall_sunset', category: 'wall', name: 'Pôr do Sol Tropical', cost: 155, description: 'Degradê dourado e coral de fim de tarde no salão.', previewColor: '#FB7185' },
  { id: 'wall_neon_izakaya', category: 'wall', name: 'Toldo Izakaya Neon', cost: 210, description: 'Painéis escuros com letreiros e reflexos neon magenta e ciano.', previewColor: '#EC4899' },

  // Tables
  { id: 'table_default', category: 'table', name: 'Mesas Clássicas', cost: 0, description: 'Madeira arredondada com vasinho de flor.', previewColor: '#A95D2E', spritePath: 'decor/table_cafe' },
  { id: 'table_cloth', category: 'table', name: 'Toalhas Xadrez', cost: 95, description: 'Toalhas vermelhas e brancas charmosas.', previewColor: '#EF4444', spritePath: 'decor/table_diner' },
  { id: 'table_pastel', category: 'table', name: 'Mesas Confeitaria', cost: 125, description: 'Mesinhas creme com cadeiras turquesa.', previewColor: '#FDE68A', spritePath: 'decor/booth_retro' },
  { id: 'table_garden', category: 'table', name: 'Mesas de Jardim', cost: 145, description: 'Mesinhas florais encantadoras com vasinhos de flores.', previewColor: '#86EFAC' },
  { id: 'table_vip', category: 'table', name: 'Mesas Douradas VIP', cost: 185, description: 'Mesas creme com acabamento dourado, trilho e velinha.', previewColor: '#F59E0B' },

  // Corner Animated Items (can toggle multiple active!)
  { id: 'corner_plant', category: 'corner', name: 'Jardineiras Floridas', cost: 60, description: 'Traz mais vida verde para os cantos do salão.', previewColor: '#22C55E', spritePath: 'decor/planter_box' },
  { id: 'corner_lamps', category: 'corner', name: 'Luminárias Pendentes', cost: 85, description: 'Luz quente acolhedora sobre as mesas.', previewColor: '#FBBF24', spritePath: 'decor/lamp_red' },
  { id: 'corner_jukebox', category: 'corner', name: 'Jukebox Musical', cost: 170, description: 'Solta notas musicais animadas no salão!', previewColor: '#EC4899', spritePath: 'decor/jukebox' },
  { id: 'corner_aquarium', category: 'corner', name: 'Aquário Colorido', cost: 150, description: 'Peixinhos nadando tranquilamente enquanto você cozinha!', previewColor: '#0EA5E9' },
  { id: 'corner_candy', category: 'corner', name: 'Máquina de Doces', cost: 140, description: 'Bolinhas coloridas que encantam os bichinhos.', previewColor: '#F43F5E' },
  { id: 'corner_photo', category: 'corner', name: 'Cantinho de Fotos', cost: 190, description: 'Mural com polaroids dos clientes especiais!', previewColor: '#A855F7' },
  { id: 'corner_fireplace', category: 'corner', name: 'Lareira Aconchegante', cost: 195, description: 'Lareira de tijolinhos com chamas crepitantes e brilho quentinho!', previewColor: '#EA580C' },
  { id: 'corner_choco_fountain', category: 'corner', name: 'Fonte de Chocolate', cost: 210, description: 'Cascatas animadas de chocolate derretido que hipnotizam os bichinhos!', previewColor: '#7C2D12' },
  { id: 'corner_sakura', category: 'corner', name: 'Árvore de Cerejeira', cost: 180, description: 'Cerejeira florida em vaso com pétalas rosadas flutuando suavemente!', previewColor: '#F9A8D4' },
  { id: 'corner_maneki', category: 'corner', name: 'Gatinho da Sorte', cost: 175, description: 'Gatinho dourado acenando com a patinha para atrair boas gorjetas!', previewColor: '#FACC15' },
  { id: 'corner_neon_sign', category: 'corner', name: 'Letreiro Neon Bistrô', cost: 225, description: 'Totem luminoso com brilho neon pulsante que realça os reflexos do salão!', previewColor: '#06B6D4' },
  { id: 'corner_chandelier', category: 'corner', name: 'Candelabro Dourado', cost: 260, description: 'Luminária clássica de cristal e ouro com luz quente refinada.', previewColor: '#FBBF24' }
];

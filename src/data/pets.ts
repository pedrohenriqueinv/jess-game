import { PetId } from '../core/types';

export interface PetDef {
  id: PetId;
  name: string;
  species: string;
  cost: number;
  description: string;
  spritePath?: string;
  accentColor: string;
  soundWord: string;
}

export const PET_CATALOG: PetDef[] = [
  {
    id: 'none',
    name: 'Sem Pet',
    species: 'Nenhum',
    cost: 0,
    description: 'Trabalhar sozinha na cozinha hoje.',
    accentColor: '#94A3B8',
    soundWord: ''
  },
  {
    id: 'clara',
    name: 'Clara',
    species: 'Gatinha Branca & Creme',
    cost: 0,
    description: 'Sua gatinha companheira de laço rosa e guizo de patinha! Acompanha você e alegra os clientes.',
    spritePath: 'pets/pet_clara',
    accentColor: '#F472B6',
    soundWord: 'Miau! 💕'
  },
  {
    id: 'mochi',
    name: 'Mochi',
    species: 'Gatinho Calico',
    cost: 60,
    description: 'Gatinho tricolor fofinho com folhinha na orelha que adora cheirinho de pão quente.',
    spritePath: 'pets/pet_mochi',
    accentColor: '#FB923C',
    soundWord: 'Purr~ ♥'
  },
  {
    id: 'algodao',
    name: 'Algodão',
    species: 'Coelhinho Lop',
    cost: 80,
    description: 'Coelhinho branquinho de orelhas caídas e laço azul super macio.',
    spritePath: 'pets/pet_algodao',
    accentColor: '#60A5FA',
    soundWord: 'Pim! ✨'
  },
  {
    id: 'biscoito',
    name: 'Biscoito',
    species: 'Corgi Dourado',
    cost: 100,
    description: 'Corgizinho sorridente de bandana vermelha que faz a fila inteira sorrir.',
    spritePath: 'pets/pet_biscoito',
    accentColor: '#F59E0B',
    soundWord: 'Au! ★'
  },
  {
    id: 'fuba',
    name: 'Fubá',
    species: 'Patinho Amarelo',
    cost: 110,
    description: 'Patinho redondinho de cachecol menta que acompanha seu ritmo na cozinha.',
    spritePath: 'pets/pet_fuba',
    accentColor: '#FACC15',
    soundWord: 'Quack! ♪'
  },
  {
    id: 'luna',
    name: 'Luna',
    species: 'Gatinha Mística',
    cost: 140,
    description: 'Gatinha noturna de olhos dourados e pingente de lua crescente.',
    spritePath: 'pets/pet_luna',
    accentColor: '#A855F7',
    soundWord: 'Mew~ 🌙'
  },
  {
    id: 'pudim',
    name: 'Pudim',
    species: 'Shiba Caramelo',
    cost: 160,
    description: 'Shibinha fofo de coleira estrelada que traz sorte e carinho no salão.',
    spritePath: 'pets/pet_pudim',
    accentColor: '#EA580C',
    soundWord: 'Woof! ♥'
  }
];

export const PETS: PetDef[] = PET_CATALOG;

export function getPetDef(id: PetId): PetDef {
  return PET_CATALOG.find((p) => p.id === id) || PET_CATALOG[1];
}

import { RestaurantId } from '../core/types';

export type DefaultFloorStyle =
  | 'herringbone_oak'
  | 'retro_bistro'
  | 'terracotta'
  | 'rose_parquet'
  | 'coastal_deck'
  | 'obsidian_hinoki'
  | 'smoked_oak'
  | 'versailles_marble';

export type WindowStyle =
  | 'arched_garden'
  | 'retro_diner'
  | 'trattoria_arch'
  | 'patisserie_arch'
  | 'tropical_ocean'
  | 'shoji_twilight'
  | 'hearth_iron'
  | 'french_salon';

export type FoliageTheme =
  | 'cafe_ivy'
  | 'diner_herbs'
  | 'trattoria_basil'
  | 'bakery_blossom'
  | 'tropical_palm'
  | 'izakaya_bamboo'
  | 'steak_rosemary'
  | 'michelin_gold';

export interface WallSconceSpec {
  x: number;
  y: number;
  r: number;
  g: number;
  b: number;
  radius: number;
  intensity: number;
  skipWhenCornerLamps?: boolean;
}

export interface MapVisualProfile {
  id: RestaurantId;
  floorStyle: DefaultFloorStyle;
  kitchenTileA: string;
  kitchenTileB: string;
  kitchenGrout: string;
  frameWoodDark: string;
  frameWoodMid: string;
  frameWoodLight: string;
  wainscotWood: string;
  wainscotRail: string;
  windowStyle: WindowStyle;
  foliageTheme: FoliageTheme;
  foliageAccent: string;
  artworkTheme: 'latte' | 'burger' | 'pizza' | 'cupcake' | 'wave' | 'koi' | 'steak' | 'crest';
  jarColors: readonly [string, string, string];
  tableRimColor: string;
  tableTopColor: string;
  tableChairWood: string;
  tableCushionColor: string;
  tableCenterpiece: 'flowers' | 'condiments' | 'candle' | 'none' | 'lantern';
  sunbeamRgb: readonly [number, number, number];
  sunbeamStrength: number;
  goboStrength: number;
  shadowTint: string;
  ambientWarmLift: number;
  sconces: readonly WallSconceSpec[];
}

export const MAP_VISUALS: Record<RestaurantId, MapVisualProfile> = {
  cafe: {
    id: 'cafe',
    floorStyle: 'herringbone_oak',
    kitchenTileA: '#F3E6D3',
    kitchenTileB: '#E9DAC4',
    kitchenGrout: 'rgba(138, 102, 72, 0.24)',
    frameWoodDark: '#4D2614',
    frameWoodMid: '#7C4221',
    frameWoodLight: '#A86234',
    wainscotWood: '#8E4E28',
    wainscotRail: '#B87241',
    windowStyle: 'arched_garden',
    foliageTheme: 'cafe_ivy',
    foliageAccent: '#FB923C',
    artworkTheme: 'latte',
    jarColors: ['#C07A43', '#7A4222', '#472213'],
    tableRimColor: '#66BB8B',
    tableTopColor: '#A9E0BE',
    tableChairWood: '#9A5529',
    tableCushionColor: '#FFF7E8',
    tableCenterpiece: 'flowers',
    sunbeamRgb: [255, 226, 148],
    sunbeamStrength: 1.0,
    goboStrength: 0.96,
    shadowTint: 'rgba(46, 22, 10, 0.30)',
    ambientWarmLift: 0.15,
    sconces: [
      { x: 116, y: 65, r: 255, g: 206, b: 112, radius: 138, intensity: 0.52 },
      { x: 414, y: 65, r: 255, g: 206, b: 112, radius: 128, intensity: 0.46 },
      { x: 782, y: 65, r: 255, g: 212, b: 126, radius: 142, intensity: 0.48 }
    ]
  },

  diner: {
    id: 'diner',
    floorStyle: 'retro_bistro',
    kitchenTileA: '#EAECEF',
    kitchenTileB: '#DDE2E7',
    kitchenGrout: 'rgba(92, 104, 118, 0.24)',
    frameWoodDark: '#522416',
    frameWoodMid: '#8B3E23',
    frameWoodLight: '#BD643D',
    wainscotWood: '#964728',
    wainscotRail: '#D97742',
    windowStyle: 'retro_diner',
    foliageTheme: 'diner_herbs',
    foliageAccent: '#EF4444',
    artworkTheme: 'burger',
    jarColors: ['#EF4444', '#FACC15', '#4ADE80'],
    tableRimColor: '#D94336',
    tableTopColor: '#FFF5E8',
    tableChairWood: '#9B4D28',
    tableCushionColor: '#FEE2E2',
    tableCenterpiece: 'condiments',
    sunbeamRgb: [255, 232, 174],
    sunbeamStrength: 0.90,
    goboStrength: 0.82,
    shadowTint: 'rgba(44, 22, 14, 0.28)',
    ambientWarmLift: 0.13,
    sconces: [
      { x: 116, y: 65, r: 255, g: 200, b: 112, radius: 134, intensity: 0.48 },
      { x: 414, y: 65, r: 255, g: 200, b: 112, radius: 124, intensity: 0.44 },
      { x: 782, y: 65, r: 255, g: 212, b: 134, radius: 138, intensity: 0.46 }
    ]
  },

  pizzeria: {
    id: 'pizzeria',
    floorStyle: 'terracotta',
    kitchenTileA: '#F2E7D5',
    kitchenTileB: '#E6D8C3',
    kitchenGrout: 'rgba(130, 88, 56, 0.25)',
    frameWoodDark: '#4B2415',
    frameWoodMid: '#7C3E21',
    frameWoodLight: '#AB5B32',
    wainscotWood: '#8A4422',
    wainscotRail: '#B8693B',
    windowStyle: 'trattoria_arch',
    foliageTheme: 'trattoria_basil',
    foliageAccent: '#EF4444',
    artworkTheme: 'pizza',
    jarColors: ['#DC2626', '#FFFBEB', '#D97706'],
    tableRimColor: '#2E7D4F',
    tableTopColor: '#FFF3DF',
    tableChairWood: '#854220',
    tableCushionColor: '#FEF3C7',
    tableCenterpiece: 'flowers',
    sunbeamRgb: [255, 214, 132],
    sunbeamStrength: 0.96,
    goboStrength: 0.90,
    shadowTint: 'rgba(50, 22, 10, 0.30)',
    ambientWarmLift: 0.14,
    sconces: [
      { x: 116, y: 65, r: 255, g: 192, b: 98, radius: 140, intensity: 0.52 },
      { x: 414, y: 65, r: 255, g: 192, b: 98, radius: 128, intensity: 0.46 },
      { x: 782, y: 65, r: 255, g: 200, b: 114, radius: 142, intensity: 0.49 }
    ]
  },

  bakery: {
    id: 'bakery',
    floorStyle: 'rose_parquet',
    kitchenTileA: '#FAE8F0',
    kitchenTileB: '#F3DAE5',
    kitchenGrout: 'rgba(168, 106, 138, 0.22)',
    frameWoodDark: '#69364A',
    frameWoodMid: '#9B5670',
    frameWoodLight: '#C9829D',
    wainscotWood: '#A8627C',
    wainscotRail: '#DC9BB2',
    windowStyle: 'patisserie_arch',
    foliageTheme: 'bakery_blossom',
    foliageAccent: '#F472B6',
    artworkTheme: 'cupcake',
    jarColors: ['#F472B6', '#FDE047', '#F9A8D4'],
    tableRimColor: '#F472B6',
    tableTopColor: '#FFF5FA',
    tableChairWood: '#A25B72',
    tableCushionColor: '#FCE7F3',
    tableCenterpiece: 'flowers',
    sunbeamRgb: [255, 224, 206],
    sunbeamStrength: 0.94,
    goboStrength: 0.88,
    shadowTint: 'rgba(64, 28, 42, 0.25)',
    ambientWarmLift: 0.17,
    sconces: [
      { x: 116, y: 65, r: 255, g: 216, b: 162, radius: 136, intensity: 0.49 },
      { x: 414, y: 65, r: 255, g: 216, b: 162, radius: 126, intensity: 0.45 },
      { x: 782, y: 65, r: 255, g: 222, b: 176, radius: 138, intensity: 0.47 }
    ]
  },

  beach: {
    id: 'beach',
    floorStyle: 'coastal_deck',
    kitchenTileA: '#D4F0EE',
    kitchenTileB: '#C4E7E5',
    kitchenGrout: 'rgba(42, 128, 134, 0.22)',
    frameWoodDark: '#5C3B22',
    frameWoodMid: '#8F613B',
    frameWoodLight: '#C18B5A',
    wainscotWood: '#9B6B43',
    wainscotRail: '#D1A070',
    windowStyle: 'tropical_ocean',
    foliageTheme: 'tropical_palm',
    foliageAccent: '#FB7185',
    artworkTheme: 'wave',
    jarColors: ['#FACC15', '#FB923C', '#38BDF8'],
    tableRimColor: '#14B8A6',
    tableTopColor: '#FFFBF0',
    tableChairWood: '#9B6B43',
    tableCushionColor: '#E0F2FE',
    tableCenterpiece: 'flowers',
    sunbeamRgb: [255, 240, 180],
    sunbeamStrength: 1.0,
    goboStrength: 0.92,
    shadowTint: 'rgba(48, 32, 18, 0.24)',
    ambientWarmLift: 0.18,
    sconces: [
      { x: 116, y: 65, r: 255, g: 226, b: 148, radius: 132, intensity: 0.44 },
      { x: 414, y: 65, r: 255, g: 226, b: 148, radius: 122, intensity: 0.40 },
      { x: 782, y: 65, r: 255, g: 230, b: 162, radius: 134, intensity: 0.42 }
    ]
  },

  sushi_bar: {
    id: 'sushi_bar',
    floorStyle: 'obsidian_hinoki',
    kitchenTileA: '#312D48',
    kitchenTileB: '#28243C',
    kitchenGrout: 'rgba(0, 245, 212, 0.10)',
    frameWoodDark: '#1C142B',
    frameWoodMid: '#372652',
    frameWoodLight: '#583B7A',
    wainscotWood: '#2F2147',
    wainscotRail: '#6D439E',
    windowStyle: 'shoji_twilight',
    foliageTheme: 'izakaya_bamboo',
    foliageAccent: '#F9A8D4',
    artworkTheme: 'koi',
    jarColors: ['#4ADE80', '#FDE68A', '#FB7185'],
    tableRimColor: '#7C3AED',
    tableTopColor: '#2E2646',
    tableChairWood: '#3D2754',
    tableCushionColor: '#F43F5E',
    tableCenterpiece: 'lantern',
    sunbeamRgb: [128, 228, 255],
    sunbeamStrength: 0.48,
    goboStrength: 0.45,
    shadowTint: 'rgba(14, 10, 34, 0.38)',
    ambientWarmLift: 0.05,
    sconces: [
      { x: 324, y: 65, r: 255, g: 136, b: 190, radius: 128, intensity: 0.48, skipWhenCornerLamps: true },
      { x: 782, y: 65, r: 255, g: 188, b: 110, radius: 142, intensity: 0.52 }
    ]
  },

  steakhouse: {
    id: 'steakhouse',
    floorStyle: 'smoked_oak',
    kitchenTileA: '#584236',
    kitchenTileB: '#4C382D',
    kitchenGrout: 'rgba(28, 16, 10, 0.35)',
    frameWoodDark: '#2E160D',
    frameWoodMid: '#522918',
    frameWoodLight: '#7A4226',
    wainscotWood: '#4B2415',
    wainscotRail: '#8B4D2B',
    windowStyle: 'hearth_iron',
    foliageTheme: 'steak_rosemary',
    foliageAccent: '#F59E0B',
    artworkTheme: 'steak',
    jarColors: ['#F8FAFC', '#DC2626', '#7C2D12'],
    tableRimColor: '#9A3412',
    tableTopColor: '#D99B66',
    tableChairWood: '#522816',
    tableCushionColor: '#991B1B',
    tableCenterpiece: 'candle',
    sunbeamRgb: [255, 198, 120],
    sunbeamStrength: 0.76,
    goboStrength: 0.68,
    shadowTint: 'rgba(28, 12, 6, 0.36)',
    ambientWarmLift: 0.09,
    sconces: [
      { x: 116, y: 65, r: 255, g: 168, b: 80, radius: 146, intensity: 0.56 },
      { x: 414, y: 65, r: 255, g: 168, b: 80, radius: 134, intensity: 0.50 },
      { x: 782, y: 65, r: 255, g: 180, b: 96, radius: 146, intensity: 0.52 }
    ]
  },

  michelin: {
    id: 'michelin',
    floorStyle: 'versailles_marble',
    kitchenTileA: '#F4EEE2',
    kitchenTileB: '#EAE1D0',
    kitchenGrout: 'rgba(184, 146, 76, 0.28)',
    frameWoodDark: '#362314',
    frameWoodMid: '#5B3C22',
    frameWoodLight: '#B8893A',
    wainscotWood: '#4A311C',
    wainscotRail: '#D4A548',
    windowStyle: 'french_salon',
    foliageTheme: 'michelin_gold',
    foliageAccent: '#FEF08A',
    artworkTheme: 'crest',
    jarColors: ['#292524', '#FDE047', '#F59E0B'],
    tableRimColor: '#D99B26',
    tableTopColor: '#FFFDF7',
    tableChairWood: '#5C3A21',
    tableCushionColor: '#881337',
    tableCenterpiece: 'candle',
    sunbeamRgb: [246, 204, 130],
    sunbeamStrength: 0.40,
    goboStrength: 0.32,
    shadowTint: 'rgba(38, 22, 14, 0.28)',
    ambientWarmLift: 0.04,
    sconces: [
      { x: 116, y: 65, r: 255, g: 224, b: 144, radius: 148, intensity: 0.58 },
      { x: 414, y: 65, r: 255, g: 224, b: 144, radius: 136, intensity: 0.52 },
      { x: 782, y: 65, r: 255, g: 228, b: 160, radius: 148, intensity: 0.54 }
    ]
  }
};

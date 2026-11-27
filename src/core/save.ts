import {
  AccessoryId,
  AnimalId,
  ChefAppearance,
  CookingSpec,
  CustomerProgress,
  DailyCardId,
  DifficultyMode,
  EquipmentState,
  GraphicsQuality,
  ItemId,
  MusicSource,
  PetId,
  PlayerRecords,
  PrepSpec,
  RestaurantId,
  RestaurantRecord,
  SaveData,
  ShiftMode,
  StaffRole,
  StaffState
} from '../core/types';
import {
  ACCESSORY_COSMETICS,
  CELEBRATION_OPTIONS,
  EYE_STYLES,
  HAIR_STYLES,
  HAT_OPTIONS,
  OUTFIT_OPTIONS,
  PATTERN_OPTIONS
} from '../data/customization';
import { DECORATIONS } from '../data/decorations';
import { PREP_CONVERSIONS } from '../data/recipes';

const SAVE_KEY = 'bistro_dos_bichos_save_v1';

const VALID_RESTAURANTS: RestaurantId[] = [
  'diner',
  'cafe',
  'pizzeria',
  'bakery',
  'beach',
  'sushi_bar',
  'steakhouse',
  'michelin'
];
const VALID_DIFFICULTIES: DifficultyMode[] = ['cozy', 'normal', 'hard', 'extreme'];
const VALID_GRAPHICS: GraphicsQuality[] = ['high', 'medium', 'low'];
const VALID_ANIMALS: AnimalId[] = [
  'cat_orange',
  'cat_grey',
  'mouse',
  'bunny',
  'duck',
  'bear',
  'fox',
  'dog'
];
const VALID_ACCESSORIES: AccessoryId[] = [
  'double_tray',
  'fast_shoes',
  'smart_bell',
  'welcome_chime',
  'anti_burn_seal',
  'magnetic_tray',
  'turbo_skates',
  'golden_tip_jar',
  'irresistible_aroma',
  'express_cleaner'
];
const VALID_COOKING_SPECS: CookingSpec[] = [
  'none',
  'four_burner',
  'griddle',
  'precision',
  'turbo_oven',
  'thermal_oven'
];
const VALID_PREP_SPECS: PrepSpec[] = ['none', 'fast_cut', 'prep_assist'];
const VALID_STAFF_ROLES: StaffRole[] = ['waiter', 'helper', 'dishwasher', 'host', 'subchef', 'manager'];
const VALID_PETS: PetId[] = [
  'none',
  'clara',
  'mochi',
  'algodao',
  'biscoito',
  'fuba',
  'luna',
  'pudim'
];
const VALID_DAILY_CARDS: DailyCardId[] = [
  'golden_tips',
  'turbo_grill',
  'zen_saloon',
  'combo_master',
  'clara_charm',
  'sweet_rush'
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const VALID_HAIR_STYLES = new Set(HAIR_STYLES.map((x) => x.id));
const VALID_EYE_STYLES = new Set(EYE_STYLES.map((x) => x.id));
const VALID_HATS = new Set(HAT_OPTIONS.map((x) => x.id));
const VALID_OUTFITS = new Set(OUTFIT_OPTIONS.map((x) => x.id));
const VALID_PATTERNS = new Set(PATTERN_OPTIONS.map((x) => x.id));
const VALID_COSMETIC_ACCS = new Set(ACCESSORY_COSMETICS.map((x) => x.id));
const VALID_CELEBRATIONS = new Set(CELEBRATION_OPTIONS.map((x) => x.id));
const VALID_FLOOR_DECOS = new Set(DECORATIONS.filter((d) => d.category === 'floor').map((d) => d.id));
const VALID_WALL_DECOS = new Set(DECORATIONS.filter((d) => d.category === 'wall').map((d) => d.id));
const VALID_TABLE_DECOS = new Set(DECORATIONS.filter((d) => d.category === 'table').map((d) => d.id));
const VALID_CORNER_DECOS = new Set(DECORATIONS.filter((d) => d.category === 'corner').map((d) => d.id));

function sanitizeHexColor(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

function sanitizeOption(val: unknown, allowed: Set<string>, fallback: string): string {
  return typeof val === 'string' && allowed.has(val) ? val : fallback;
}

function sanitizeChef(raw: unknown, def: ChefAppearance): ChefAppearance {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...def };
  const r = raw as Partial<ChefAppearance>;
  return {
    skin: sanitizeHexColor(r.skin, def.skin),
    hairStyle: sanitizeOption(r.hairStyle, VALID_HAIR_STYLES, def.hairStyle),
    hairColor: sanitizeHexColor(r.hairColor, def.hairColor),
    eyeStyle: sanitizeOption(r.eyeStyle, VALID_EYE_STYLES, def.eyeStyle),
    hat: sanitizeOption(r.hat, VALID_HATS, def.hat),
    outfit: sanitizeOption(r.outfit, VALID_OUTFITS, def.outfit),
    outfitColor: sanitizeHexColor(r.outfitColor, def.outfitColor),
    pattern: sanitizeOption(r.pattern, VALID_PATTERNS, def.pattern),
    accessory: sanitizeOption(r.accessory, VALID_COSMETIC_ACCS, def.accessory),
    celebration: sanitizeOption(r.celebration, VALID_CELEBRATIONS, def.celebration)
  };
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

function sanitizeLevel(val: unknown, fallback: 1 | 2 | 3 = 1): 1 | 2 | 3 {
  return clampInt(val, 1, 3, fallback) as 1 | 2 | 3;
}

function sanitizeEquipment(raw: unknown, def: EquipmentState): EquipmentState {
  if (!raw || typeof raw !== 'object') return { ...def };
  const r = raw as Partial<EquipmentState>;
  return {
    cookingLevel: sanitizeLevel(r.cookingLevel, def.cookingLevel),
    cookingSpec: VALID_COOKING_SPECS.includes(r.cookingSpec as CookingSpec)
      ? (r.cookingSpec as CookingSpec)
      : def.cookingSpec,
    prepLevel: sanitizeLevel(r.prepLevel, def.prepLevel),
    prepSpec: VALID_PREP_SPECS.includes(r.prepSpec as PrepSpec)
      ? (r.prepSpec as PrepSpec)
      : def.prepSpec,
    warmingLevel: sanitizeLevel(r.warmingLevel, def.warmingLevel),
    sinkLevel: sanitizeLevel(r.sinkLevel, def.sinkLevel),
    fridgeLevel: sanitizeLevel(r.fridgeLevel, def.fridgeLevel)
  };
}

function sanitizeStaff(raw: unknown, def: StaffState): StaffState {
  if (!raw || typeof raw !== 'object') return { ...def };
  const r = raw as Partial<StaffState>;
  return {
    hired: typeof r.hired === 'boolean' ? r.hired : def.hired,
    level: sanitizeLevel(r.level, def.level),
    uniformColor: sanitizeHexColor(r.uniformColor, def.uniformColor)
  };
}

function sanitizeStringArray(raw: unknown, fallback: string[]): string[] {
  if (!Array.isArray(raw)) return [...fallback];
  const unique = new Set<string>();
  for (const item of raw) {
    if (typeof item === 'string' && item.length > 0) unique.add(item);
  }
  return Array.from(unique);
}

function sanitizeNumberMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      out[k] = Math.floor(v);
    }
  }
  return out;
}

function defaultEquipment(): EquipmentState {
  return {
    cookingLevel: 1,
    cookingSpec: 'none',
    prepLevel: 1,
    prepSpec: 'none',
    warmingLevel: 1,
    sinkLevel: 1,
    fridgeLevel: 1
  };
}

function createDefaultRecords(): PlayerRecords {
  return {
    bestCombo: 0,
    bestDayCoins: 0,
    bestDishesInDay: 0,
    bestEndlessDishes: 0,
    bestEndlessScore: 0,
    bestByRestaurant: {}
  };
}

function detectDefaultReducedMotion(): boolean {
  try {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)')?.matches);
    }
  } catch {
    // Safe fallback for Node / mock-dom environments
  }
  return false;
}

function sanitizeRecords(raw: unknown): PlayerRecords {
  const def = createDefaultRecords();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return def;
  const r = raw as Partial<PlayerRecords>;
  const bestByRestaurant: Partial<Record<RestaurantId, RestaurantRecord>> = {};
  if (r.bestByRestaurant && typeof r.bestByRestaurant === 'object' && !Array.isArray(r.bestByRestaurant)) {
    const rawBy = r.bestByRestaurant as Record<string, unknown>;
    for (const restId of VALID_RESTAURANTS) {
      const entry = rawBy[restId];
      if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
        const rec = entry as Partial<RestaurantRecord>;
        const bestCoins = clampInt(rec.bestCoins, 0, 99_999_999, 0);
        const bestDishes = clampInt(rec.bestDishes, 0, 999_999, 0);
        const bestEndlessDishes = clampInt(rec.bestEndlessDishes, 0, 999_999, 0);
        if (bestCoins > 0 || bestDishes > 0 || bestEndlessDishes > 0) {
          bestByRestaurant[restId] = { bestCoins, bestDishes, bestEndlessDishes };
        }
      }
    }
  }
  return {
    bestCombo: clampInt(r.bestCombo, 0, 999, def.bestCombo),
    bestDayCoins: clampInt(r.bestDayCoins, 0, 99_999_999, def.bestDayCoins),
    bestDishesInDay: clampInt(r.bestDishesInDay, 0, 999_999, def.bestDishesInDay),
    bestEndlessDishes: clampInt(r.bestEndlessDishes, 0, 999_999, def.bestEndlessDishes),
    bestEndlessScore: clampInt(r.bestEndlessScore, 0, 99_999_999, def.bestEndlessScore),
    bestByRestaurant
  };
}

export function createDefaultSave(): SaveData {
  return {
    version: 3,
    initialized: false,
    lessonPending: true,
    playerName: 'Chef Bia',
    restaurantName: 'Bistrô do Bairro',
    favoriteAnimal: 'cat_orange',
    coins: 50,
    reputation: 0,
    totalDishesServed: 0,
    totalTipsEarned: 0,
    daysCompleted: 0,
    currentRestaurant: 'diner',
    unlockedRestaurants: ['diner'],
    restaurantDays: {
      diner: 1,
      cafe: 1,
      pizzeria: 1,
      bakery: 1,
      beach: 1,
      sushi_bar: 1,
      steakhouse: 1,
      michelin: 1
    },
    equipment: {
      diner: defaultEquipment(),
      cafe: defaultEquipment(),
      pizzeria: defaultEquipment(),
      bakery: defaultEquipment(),
      beach: defaultEquipment(),
      sushi_bar: defaultEquipment(),
      steakhouse: defaultEquipment(),
      michelin: defaultEquipment()
    },
    accessories: [],
    staff: {
      waiter: { hired: false, level: 1, uniformColor: '#FFFFFF' },
      helper: { hired: false, level: 1, uniformColor: '#2A9D8F' },
      dishwasher: { hired: false, level: 1, uniformColor: '#3B82F6' },
      host: { hired: false, level: 1, uniformColor: '#E63946' },
      subchef: { hired: false, level: 1, uniformColor: '#F59E0B' },
      manager: { hired: false, level: 1, uniformColor: '#A855F7' }
    },
    helperIngredient: 'raw_tomato',
    chef: {
      skin: '#FFE0C4',
      hairStyle: 'bob',
      hairColor: '#5C3317',
      eyeStyle: 'classic',
      hat: 'straw',
      outfit: 'apron',
      outfitColor: '#3B9E5A',
      pattern: 'solid',
      accessory: 'none',
      celebration: 'hearts'
    },
    unlockedCosmetics: [
      'hair:bob',
      'hair:short',
      'hair:bun',
      'eye:classic',
      'eye:lashes',
      'hat:straw',
      'hat:none',
      'outfit:apron',
      'pattern:solid',
      'acc:none',
      'cel:hearts',
      'set:starter'
    ],
    decorations: {
      floor: 'floor_default',
      wall: 'wall_default',
      table: 'table_default',
      cornerItems: []
    },
    unlockedDecorations: ['floor_default', 'wall_default', 'table_default'],
    recipeCounts: {},
    customerProgress: {
      cat_orange: { visits: 0, chapter: 0 },
      cat_grey: { visits: 0, chapter: 0 },
      mouse: { visits: 0, chapter: 0 },
      bunny: { visits: 0, chapter: 0 },
      duck: { visits: 0, chapter: 0 },
      bear: { visits: 0, chapter: 0 },
      fox: { visits: 0, chapter: 0 },
      dog: { visits: 0, chapter: 0 }
    },
    controlMode: typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 ? 'teleport' : 'walk',
    difficultyMode: 'normal',
    graphicsQuality: 'high',
    soundEnabled: true,
    musicEnabled: true,
    musicVolume: 0.4,
    musicSource: 'game',
    vibrationEnabled: true,
    pinnedGoal: {
      kind: 'equipment',
      id: 'cooking_lv2',
      label: 'Fogão 2 Bocas Vermelho',
      targetCoins: 68
    },
    bestStars: {},
    claimedAchievements: [],
    hardDaysCompleted: 0,
    extremeDaysCompleted: 0,
    vipsServedTotal: 0,
    equippedPet: 'clara',
    unlockedPets: ['none', 'clara'],
    activeDailyCard: null,
    perfectStreak: 0,
    reducedMotion: detectDefaultReducedMotion(),
    records: createDefaultRecords(),
    selectedShiftMode: 'normal'
  };
}

export function sanitizeSaveObject(rawParsed: unknown): SaveData {
  if (!rawParsed || typeof rawParsed !== 'object' || Array.isArray(rawParsed)) {
    return createDefaultSave();
  }
  const parsed = rawParsed as Partial<SaveData>;
  const def = createDefaultSave();
  const current: RestaurantId = VALID_RESTAURANTS.includes(parsed.currentRestaurant as RestaurantId)
    ? (parsed.currentRestaurant as RestaurantId)
    : 'diner';

  const unlockedRestaurantsRaw = Array.isArray(parsed.unlockedRestaurants)
    ? parsed.unlockedRestaurants.filter((r): r is RestaurantId =>
        VALID_RESTAURANTS.includes(r as RestaurantId)
      )
    : [];
  const unlockedSet = new Set<RestaurantId>(['diner', ...unlockedRestaurantsRaw, current]);

  const restaurantDays = {} as Record<RestaurantId, number>;
  const equipment = {} as Record<RestaurantId, EquipmentState>;
  for (const rId of VALID_RESTAURANTS) {
    restaurantDays[rId] = clampInt(parsed.restaurantDays?.[rId], 1, 9999, def.restaurantDays[rId]);
    equipment[rId] = sanitizeEquipment(parsed.equipment?.[rId], def.equipment[rId]);
  }

  const staff = {} as Record<StaffRole, StaffState>;
  for (const role of VALID_STAFF_ROLES) {
    staff[role] = sanitizeStaff(parsed.staff?.[role], def.staff[role]);
  }

  const customerProgress = {} as Record<AnimalId, CustomerProgress>;
  for (const animal of VALID_ANIMALS) {
    const rawCp = parsed.customerProgress?.[animal];
    customerProgress[animal] = {
      visits: clampInt(rawCp?.visits, 0, 999999, def.customerProgress[animal].visits),
      chapter: clampInt(rawCp?.chapter, 0, 3, def.customerProgress[animal].chapter) as 0 | 1 | 2 | 3
    };
  }

  const accessories = Array.isArray(parsed.accessories)
    ? Array.from(
        new Set(
          parsed.accessories.filter((a): a is AccessoryId =>
            VALID_ACCESSORIES.includes(a as AccessoryId)
          )
        )
      )
    : [...def.accessories];

  const rawDeco: Partial<SaveData['decorations']> =
    parsed.decorations && typeof parsed.decorations === 'object' ? parsed.decorations : {};

  const pinnedGoal =
    parsed.pinnedGoal === null
      ? null
      : parsed.pinnedGoal &&
          typeof parsed.pinnedGoal === 'object' &&
          typeof parsed.pinnedGoal.id === 'string' &&
          typeof parsed.pinnedGoal.label === 'string' &&
          typeof parsed.pinnedGoal.targetCoins === 'number' &&
          Number.isFinite(parsed.pinnedGoal.targetCoins)
        ? {
            ...parsed.pinnedGoal,
            targetCoins:
              parsed.currentRestaurant === 'diner' &&
              parsed.pinnedGoal.id === 'cooking_lv2' &&
              parsed.pinnedGoal.targetCoins === 120
                ? 68
                : Math.max(0, Math.floor(parsed.pinnedGoal.targetCoins))
          }
        : def.pinnedGoal;

  const selectedShiftMode: ShiftMode = parsed.selectedShiftMode === 'endless' ? 'endless' : 'normal';
  const rawVersion =
    typeof parsed.version === 'number' && Number.isFinite(parsed.version) ? parsed.version : 0;
  const needsV3MusicMigration = rawVersion < 3;
  const sanitizedMusicVolume =
    typeof parsed.musicVolume === 'number' && Number.isFinite(parsed.musicVolume)
      ? Math.max(0, Math.min(1, parsed.musicVolume))
      : def.musicVolume;

  return {
    ...def,
    version: 3,
    activeShiftId: typeof parsed.activeShiftId === 'string' ? parsed.activeShiftId : undefined,
    activeShift:
      typeof parsed.activeShift === 'string' && parsed.activeShift.length <= 200000
        ? parsed.activeShift
        : undefined,
    lessonPending: parsed.lessonPending === true || (!parsed.initialized && parsed.lessonPending !== false),
    initialized: typeof parsed.initialized === 'boolean' ? parsed.initialized : def.initialized,
    playerName:
      typeof parsed.playerName === 'string' && parsed.playerName.trim()
        ? parsed.playerName.trim().slice(0, 18)
        : def.playerName,
    restaurantName:
      typeof parsed.restaurantName === 'string' && parsed.restaurantName.trim()
        ? parsed.restaurantName.trim().slice(0, 22)
        : def.restaurantName,
    favoriteAnimal: VALID_ANIMALS.includes(parsed.favoriteAnimal as AnimalId)
      ? (parsed.favoriteAnimal as AnimalId)
      : def.favoriteAnimal,
    coins: clampInt(parsed.coins, 0, 99_999_999, def.coins),
    reputation: clampInt(parsed.reputation, 0, 99_999_999, def.reputation),
    totalDishesServed: clampInt(parsed.totalDishesServed, 0, 99_999_999, def.totalDishesServed),
    totalTipsEarned: clampInt(parsed.totalTipsEarned, 0, 99_999_999, def.totalTipsEarned),
    daysCompleted: clampInt(parsed.daysCompleted, 0, 999_999, def.daysCompleted),
    currentRestaurant: current,
    unlockedRestaurants: Array.from(unlockedSet),
    restaurantDays,
    equipment,
    accessories,
    staff,
    helperIngredient:
      typeof parsed.helperIngredient === 'string' &&
      Boolean(PREP_CONVERSIONS[parsed.helperIngredient as ItemId])
        ? parsed.helperIngredient
        : def.helperIngredient,
    chef: sanitizeChef(parsed.chef, def.chef),
    unlockedCosmetics: sanitizeStringArray(parsed.unlockedCosmetics, def.unlockedCosmetics),
    decorations: {
      floor: sanitizeOption(rawDeco.floor, VALID_FLOOR_DECOS, def.decorations.floor),
      wall: sanitizeOption(rawDeco.wall, VALID_WALL_DECOS, def.decorations.wall),
      table: sanitizeOption(rawDeco.table, VALID_TABLE_DECOS, def.decorations.table),
      cornerItems: sanitizeStringArray(rawDeco.cornerItems, def.decorations.cornerItems).filter((id) =>
        VALID_CORNER_DECOS.has(id)
      )
    },
    unlockedDecorations: sanitizeStringArray(parsed.unlockedDecorations, def.unlockedDecorations),
    recipeCounts: sanitizeNumberMap(parsed.recipeCounts),
    customerProgress,
    controlMode:
      parsed.controlMode === 'walk'
        ? 'walk'
        : parsed.controlMode === 'teleport'
          ? 'teleport'
          : def.controlMode,
    difficultyMode: VALID_DIFFICULTIES.includes(parsed.difficultyMode as DifficultyMode)
      ? (parsed.difficultyMode as DifficultyMode)
      : def.difficultyMode,
    graphicsQuality: VALID_GRAPHICS.includes(parsed.graphicsQuality as GraphicsQuality)
      ? (parsed.graphicsQuality as GraphicsQuality)
      : def.graphicsQuality,
    soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : def.soundEnabled,
    musicEnabled: needsV3MusicMigration
      ? true
      : typeof parsed.musicEnabled === 'boolean'
        ? parsed.musicEnabled
        : def.musicEnabled,
    musicVolume: needsV3MusicMigration
      ? Math.max(0.4, sanitizedMusicVolume)
      : sanitizedMusicVolume,
    musicSource: 'game' as MusicSource,
    vibrationEnabled:
      typeof parsed.vibrationEnabled === 'boolean' ? parsed.vibrationEnabled : def.vibrationEnabled,
    pinnedGoal,
    bestStars: sanitizeNumberMap(parsed.bestStars),
    claimedAchievements: sanitizeStringArray(parsed.claimedAchievements, []),
    hardDaysCompleted: clampInt(parsed.hardDaysCompleted, 0, 999_999, 0),
    extremeDaysCompleted: clampInt(parsed.extremeDaysCompleted, 0, 999_999, 0),
    vipsServedTotal: clampInt(parsed.vipsServedTotal, 0, 999_999, 0),
    ...(() => {
      const rawPets = Array.isArray(parsed.unlockedPets)
        ? parsed.unlockedPets.filter((p): p is PetId => VALID_PETS.includes(p as PetId))
        : [];
      const unlockedPetsSet = new Set<PetId>(['none', 'clara', ...rawPets]);
      const equippedPet: PetId =
        typeof parsed.equippedPet === 'string' &&
        VALID_PETS.includes(parsed.equippedPet as PetId) &&
        unlockedPetsSet.has(parsed.equippedPet as PetId)
          ? (parsed.equippedPet as PetId)
          : def.equippedPet;
      return {
        equippedPet,
        unlockedPets: Array.from(unlockedPetsSet)
      };
    })(),
    activeDailyCard:
      typeof parsed.activeDailyCard === 'string' &&
      VALID_DAILY_CARDS.includes(parsed.activeDailyCard as DailyCardId)
        ? (parsed.activeDailyCard as DailyCardId)
        : null,
    perfectStreak: clampInt(parsed.perfectStreak, 0, 999_999, 0),
    reducedMotion: typeof parsed.reducedMotion === 'boolean' ? parsed.reducedMotion : def.reducedMotion,
    records: sanitizeRecords(parsed.records),
    selectedShiftMode
  };
}

const SAVE_CODE_PREFIX = 'BDB1:';

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUtf8(b64: string): string {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function exportSaveToCode(save: SaveData): string {
  const clean = sanitizeSaveObject(save);
  delete clean.activeShift;
  delete clean.activeShiftId;
  return `${SAVE_CODE_PREFIX}${utf8ToBase64(JSON.stringify(clean))}`;
}

export function importSaveFromCode(
  code: string
): { ok: true; save: SaveData } | { ok: false; error: string } {
  if (typeof code !== 'string') {
    return { ok: false, error: 'Código de backup inválido.' };
  }
  const compact = code.trim().replace(/\s+/g, '');
  if (!compact) {
    return { ok: false, error: 'Cole um código de backup antes de restaurar.' };
  }
  if (compact.length > 200_000) {
    return { ok: false, error: 'Código de backup muito grande ou corrompido.' };
  }
  if (!compact.startsWith(SAVE_CODE_PREFIX)) {
    return { ok: false, error: 'Formato inválido. O código precisa começar com BDB1:.' };
  }

  const payload = compact.slice(SAVE_CODE_PREFIX.length);
  if (!payload || !/^[A-Za-z0-9+/=]+$/.test(payload)) {
    return { ok: false, error: 'Código de backup corrompido.' };
  }

  let parsed: unknown;
  try {
    const json = base64ToUtf8(payload);
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, error: 'Não foi possível ler o código de backup.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Estrutura de backup inválida.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (
    obj.version !== undefined &&
    obj.version !== 1 &&
    obj.version !== 2 &&
    obj.version !== 3
  ) {
    return { ok: false, error: 'Versão de backup não suportada.' };
  }
  const hasVersion = obj.version === 1 || obj.version === 2 || obj.version === 3;
  const hasKnownField =
    typeof obj.coins === 'number' ||
    typeof obj.playerName === 'string' ||
    typeof obj.currentRestaurant === 'string' ||
    (Boolean(obj.restaurantDays) && typeof obj.restaurantDays === 'object' && !Array.isArray(obj.restaurantDays));

  if (!hasVersion && !hasKnownField) {
    return { ok: false, error: 'Este código não contém um save válido do Bistrô dos Bichos.' };
  }

  return { ok: true, save: sanitizeSaveObject(parsed) };
}

export function loadSave(): SaveData {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return createDefaultSave();
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return createDefaultSave();
    const parsed: unknown = JSON.parse(raw);
    return sanitizeSaveObject(parsed);
  } catch {
    return createDefaultSave();
  }
}

export function persistSave(save: SaveData): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    // Private browsing or quota exhaustion may make the shift memory-only.
    return false;
  }
}

export function resetSave(): SaveData {
  const fresh = createDefaultSave();
  persistSave(fresh);
  return fresh;
}

export function getRestaurantDay(save: SaveData, id: RestaurantId): number {
  return save.restaurantDays[id] || 1;
}

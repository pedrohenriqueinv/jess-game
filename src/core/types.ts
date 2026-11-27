export type ControlMode = 'walk' | 'teleport';
export type DifficultyMode = 'cozy' | 'normal' | 'hard' | 'extreme';
export type ShiftMode = 'normal' | 'endless';
export type GraphicsQuality = 'high' | 'medium' | 'low';
export type MusicSource = 'spotify' | 'game';
export type DailyCardId =
  | 'golden_tips'
  | 'turbo_grill'
  | 'zen_saloon'
  | 'combo_master'
  | 'clara_charm'
  | 'sweet_rush';
export type RestaurantId =
  | 'diner'
  | 'cafe'
  | 'pizzeria'
  | 'bakery'
  | 'beach'
  | 'sushi_bar'
  | 'steakhouse'
  | 'michelin';
export type ShiftEventType =
  | 'none'
  | 'critic_inspection'
  | 'double_rush'
  | 'food_festival'
  | 'vip_wave';
export type ChefPose =
  | 'idle'
  | 'walking'
  | 'chopping'
  | 'stirring'
  | 'carrying'
  | 'celebrating'
  | 'worried'
  | 'washing'
  | 'serving';
export type ChefExpression = 'neutral' | 'focused' | 'happy' | 'scared';
export type AnimalId =
  | 'cat_orange'
  | 'cat_grey'
  | 'mouse'
  | 'bunny'
  | 'duck'
  | 'bear'
  | 'fox'
  | 'dog';

export type PetId =
  | 'none'
  | 'clara'
  | 'mochi'
  | 'algodao'
  | 'biscoito'
  | 'fuba'
  | 'luna'
  | 'pudim';

export interface PetEntity {
  id: Exclude<PetId, 'none'>;
  name: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  facing: 1 | -1;
  state: 'idle' | 'following' | 'happy';
  animPhase: number;
  hopTimer: number;
  speechText?: string;
  speechTimer: number;
  waypoints: { x: number; y: number }[];
  greetedCustomerIds: number[];
}

export type StaffRole =
  | 'waiter'
  | 'helper'
  | 'dishwasher'
  | 'host'
  | 'subchef'
  | 'manager';

export type CookingSpec =
  | 'none'
  | 'four_burner'
  | 'griddle'
  | 'precision'
  | 'turbo_oven'
  | 'thermal_oven';

export type PrepSpec = 'none' | 'fast_cut' | 'prep_assist';

export type AccessoryId =
  | 'double_tray'
  | 'fast_shoes'
  | 'smart_bell'
  | 'welcome_chime'
  | 'anti_burn_seal'
  | 'magnetic_tray'
  | 'turbo_skates'
  | 'golden_tip_jar'
  | 'irresistible_aroma'
  | 'express_cleaner';

export type ItemId =
  // Extracted PNG foods (original 20 + cafe/bakery 12 + burnt)
  | 'raw_tomato'
  | 'raw_lettuce'
  | 'raw_carrot'
  | 'raw_steak'
  | 'raw_potato'
  | 'prep_tomato'
  | 'prep_lettuce'
  | 'prep_carrot'
  | 'raw_patty'
  | 'prep_potato'
  | 'cooked_steak'
  | 'cooked_patty'
  | 'dish_fries'
  | 'dish_soup'
  | 'dish_salad'
  | 'dish_burger'
  | 'dish_steak_salad'
  | 'dish_pizza_margherita'
  | 'dish_coffee'
  | 'dish_cake'
  | 'dish_espresso'
  | 'dish_latte'
  | 'dish_iced_coffee'
  | 'dish_lemonade'
  | 'dish_croissant'
  | 'dish_cinnamon_roll'
  | 'dish_donut'
  | 'dish_cookie'
  | 'dish_cake_slice'
  | 'dish_muffin'
  | 'dish_fruit_tart'
  | 'dish_cupcake'
  | 'burnt_food'
  // Complementary items in identical cel-shaded style
  | 'raw_dough'
  | 'prep_dough'
  | 'raw_coffee'
  | 'raw_milk'
  | 'raw_strawberry'
  | 'prep_strawberry'
  | 'raw_chocolate'
  | 'raw_cheese'
  | 'raw_pepperoni'
  | 'raw_fruit'
  | 'raw_fish'
  | 'prep_fish'
  | 'raw_shrimp'
  | 'baked_donut'
  | 'baked_cake'
  | 'raw_pizza_margherita'
  | 'raw_pizza_pepperoni'
  | 'raw_pizza_veggie'
  | 'raw_calzone'
  | 'dish_pizza_pepperoni'
  | 'dish_pizza_veggie'
  | 'dish_calzone'
  | 'dish_fish'
  | 'dish_shrimp'
  | 'dish_beach_platter'
  | 'dish_combo'
  | 'dish_double_burger'
  | 'dish_roast_plate'
  | 'raw_focaccia'
  | 'dish_focaccia'
  | 'raw_pizza_supreme'
  | 'dish_pizza_supreme'
  | 'dish_choco_cake'
  | 'dish_shrimp_salad'
  | 'dish_ceviche'
  | 'dirty_plate'
  // === 6. Izakaya Neon (sushi_bar) ===
  | 'raw_salmon'
  | 'prep_salmon'
  | 'raw_rice'
  | 'cooked_rice'
  | 'raw_nori'
  | 'raw_noodle'
  | 'prep_noodle'
  | 'raw_matcha'
  | 'raw_tempura_mix'
  | 'dish_matcha_tea'
  | 'dish_salmon_sushi'
  | 'dish_ramen'
  | 'dish_tempura'
  | 'dish_sushi_boat'
  | 'dish_izakaya_combo'
  // === 7. Brasa Nobre (steakhouse) ===
  | 'raw_ribeye'
  | 'prep_ribeye'
  | 'raw_garlic'
  | 'prep_garlic'
  | 'raw_butter'
  | 'herb_sauce'
  | 'raw_corn'
  | 'prep_corn'
  | 'raw_rustic_potato'
  | 'dish_grilled_ribeye'
  | 'dish_rustic_potato'
  | 'dish_herb_steak'
  | 'dish_grilled_corn'
  | 'dish_butter_corn'
  | 'dish_mixed_grill'
  | 'dish_prime_feast'
  // === 8. Atelier Dourado (michelin) ===
  | 'raw_truffle'
  | 'prep_truffle'
  | 'raw_lobster'
  | 'prep_lobster'
  | 'cooked_lobster'
  | 'raw_duck'
  | 'prep_duck'
  | 'cooked_duck'
  | 'raw_cream'
  | 'raw_berry'
  | 'prep_berry'
  | 'raw_risotto_base'
  | 'raw_creme_base'
  | 'dish_truffle_risotto'
  | 'dish_creme_brulee'
  | 'dish_lobster_bisque'
  | 'dish_duck_confit'
  | 'dish_flambe_dessert'
  | 'dish_tasting_menu';

export interface IngredientDef {
  id: ItemId;
  name: string;
  spriteKey?: string;
  isDish?: boolean;
  isRaw?: boolean;
}

export interface RecipeDef {
  id: ItemId;
  name: string;
  restaurant: RestaurantId;
  unlockDay: number;
  price: number;
  rep: number;
  stepsSummary: string[];
  assemblyInputs?: ItemId[];
  cookInput?: ItemId;
  cookTime: number;
  prepInput?: ItemId;
  prepOutput?: ItemId;
  prepTime?: number;
  isDrinkOrBlender?: boolean;
  masteryTarget: number;
  masteryFact: string;
}

export type StationType =
  | 'ingredient'
  | 'prep'
  | 'cooking'
  | 'assembly'
  | 'warming'
  | 'sink'
  | 'plate_stack'
  | 'trash';

export interface StationBlueprint {
  id: string;
  type: StationType;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  standX: number;
  standY: number;
  itemId?: ItemId;
}

export interface TableBlueprint {
  id: string;
  x: number;
  y: number;
  standX: number;
  standY: number;
}

export interface DecoSlot {
  id: string;
  x: number;
  y: number;
}

export interface RestaurantPalette {
  floorDining: string;
  floorDiningAlt: string;
  floorKitchen: string;
  floorKitchenAlt: string;
  wallTop: string;
  awningA: string;
  awningB: string;
  accent: string;
  counterWood: string;
  counterTop: string;
}

export interface RestaurantDef {
  id: RestaurantId;
  name: string;
  subtitle: string;
  mechanicSummary: string;
  unlockCoins: number;
  unlockRep: number;
  baseIncomeMultiplier: number;
  mapPin: { xPct: number; yPct: number };
  palette: RestaurantPalette;
  recipes: ItemId[];
  pantryItems: { itemId: ItemId; label: string }[];
  stations: StationBlueprint[];
  tables: TableBlueprint[];
  decoSlots: DecoSlot[];
}

export interface EquipmentState {
  cookingLevel: 1 | 2 | 3;
  cookingSpec: CookingSpec;
  prepLevel: 1 | 2 | 3;
  prepSpec: PrepSpec;
  warmingLevel: 1 | 2 | 3;
  sinkLevel: 1 | 2 | 3;
  fridgeLevel: 1 | 2 | 3;
}

export interface StaffState {
  hired: boolean;
  level: 1 | 2 | 3;
  uniformColor: string;
}

export interface ChefAppearance {
  skin: string;
  hairStyle: string;
  hairColor: string;
  eyeStyle: string;
  hat: string;
  outfit: string;
  outfitColor: string;
  pattern: string;
  accessory: string;
  celebration: string;
}

export interface DecorationLoadout {
  floor: string;
  wall: string;
  table: string;
  cornerItems: string[];
}

export interface PinnedGoal {
  kind: 'equipment' | 'staff' | 'accessory' | 'restaurant' | 'decoration';
  id: string;
  label: string;
  targetCoins: number;
  targetRep?: number;
}

export interface CustomerProgress {
  visits: number;
  chapter: 0 | 1 | 2 | 3;
}

export interface RestaurantRecord {
  bestCoins: number;
  bestDishes: number;
  bestEndlessDishes: number;
}

export interface PlayerRecords {
  bestCombo: number;
  bestDayCoins: number;
  bestDishesInDay: number;
  bestEndlessDishes: number;
  bestEndlessScore: number;
  bestByRestaurant: Partial<Record<RestaurantId, RestaurantRecord>>;
}

export interface SelectedGuideInfo {
  customerId: number;
  customerName: string;
  animalId: AnimalId;
  order: ItemId;
}

export interface HudSnapshot {
  timeLeft: number;
  totalTime: number;
  dayCoins: number;
  dayTips: number;
  dishesServed: number;
  expectedCustomers: number;
  combo: number;
  holding: ItemId[];
  tutorialHint: string;
  actionFeedback: string;
  isRush: boolean;
  selectedGuide: SelectedGuideInfo | null;
  kitchenItems: ItemId[];
  difficultyMode: DifficultyMode;
  shiftEvent: ShiftEventType;
  shiftEventTitle?: string;
  isOvertime: boolean;
  overtimeDishes: number;
  maxCarry: number;
  feverPct?: number;
  feverActive?: boolean;
  feverTimeLeft?: number;
  shiftMode: ShiftMode;
  endlessLives: number;
  endlessMaxLives: number;
  endlessWave: number;
  tutorialGuideText: string;
}

export interface SaveData {
  version: 1 | 2 | 3;
  initialized: boolean;
  lessonPending?: boolean;
  activeShift?: string;
  activeShiftId?: string;
  playerName: string;
  restaurantName: string;
  favoriteAnimal: AnimalId;
  coins: number;
  reputation: number;
  totalDishesServed: number;
  totalTipsEarned: number;
  daysCompleted: number;
  currentRestaurant: RestaurantId;
  unlockedRestaurants: RestaurantId[];
  restaurantDays: Record<RestaurantId, number>;
  equipment: Record<RestaurantId, EquipmentState>;
  accessories: AccessoryId[];
  staff: Record<StaffRole, StaffState>;
  helperIngredient: ItemId;
  chef: ChefAppearance;
  unlockedCosmetics: string[];
  decorations: DecorationLoadout;
  unlockedDecorations: string[];
  recipeCounts: Record<string, number>;
  customerProgress: Record<AnimalId, CustomerProgress>;
  controlMode: ControlMode;
  difficultyMode: DifficultyMode;
  graphicsQuality: GraphicsQuality;
  soundEnabled: boolean;
  musicEnabled: boolean;
  musicVolume: number;
  musicSource: MusicSource;
  vibrationEnabled: boolean;
  pinnedGoal: PinnedGoal | null;
  bestStars: Record<string, number>;
  claimedAchievements: string[];
  hardDaysCompleted?: number;
  extremeDaysCompleted?: number;
  vipsServedTotal?: number;
  equippedPet: PetId;
  unlockedPets: PetId[];
  activeDailyCard?: DailyCardId | null;
  perfectStreak?: number;
  reducedMotion: boolean;
  records: PlayerRecords;
  selectedShiftMode: ShiftMode;
}

export interface DailyChallenge {
  id: string;
  title: string;
  description: string;
  bonusCoins: number;
  bonusRep: number;
  type: 'no_burn' | 'fast_service' | 'dishes_count' | 'tips_target';
  target: number;
}

export interface DayForecast {
  dayNumber: number;
  restaurantId: RestaurantId;
  expectedCustomers: number;
  featuredDish: ItemId;
  isFestival: boolean;
  festivalName?: string;
  difficultyMode: DifficultyMode;
  shiftEvent: ShiftEventType;
  shiftEventTitle?: string;
  shiftEventDescription?: string;
  challenge: DailyChallenge;
  shiftMode: ShiftMode;
  networkPrestigePct: number;
  featuredBonusActive: boolean;
}

export interface DaySummaryResult {
  dayNumber: number;
  restaurantId: RestaurantId;
  stars: 0 | 1 | 2 | 3;
  dishesServed: number;
  customersLost: number;
  burntCount: number;
  dishCoins: number;
  tipCoins: number;
  challengeBonus: number;
  managerIncome: number;
  totalCoinsEarned: number;
  repEarned: number;
  difficultyMode: DifficultyMode;
  overtimeDishes: number;
  vipsServed: number;
  difficultyBonus: number;
  challengeCompleted: boolean;
  storyAdvances: { animalId: AnimalId; name: string; chapter: number; rewardText: string }[];
  newUnlocks: string[];
  perfectStreak?: number;
  streakBonus?: number;
  feverActivations?: number;
  perfectCooks?: number;
  shiftMode: ShiftMode;
  endlessWave?: number;
  newRecordLabels: string[];
}

export interface BurnerSlot {
  index: number;
  state: 'idle' | 'cooking' | 'ready' | 'burning';
  inputItem: ItemId | null;
  outputItem: ItemId | null;
  progress: number;
  burnProgress: number;
  cookDuration: number;
  burnDuration: number;
  perfectWindow?: boolean;
}

export interface PrepSlot {
  index: number;
  state: 'idle' | 'prepping' | 'done';
  inputItem: ItemId | null;
  outputItem: ItemId | null;
  progress: number;
  duration: number;
}

export interface RuntimeStation {
  bp: StationBlueprint;
  burners?: BurnerSlot[];
  prepSlots?: PrepSlot[];
  assemblyItems?: ItemId[];
  warmingItems?: ItemId[];
  dirtyCount?: number;
  washProgress?: number;
  cleanPlates?: number;
  highlightTimer: number;
  actionHint: string;
}

export interface CustomerEntity {
  id: number;
  animalId: AnimalId;
  name: string;
  tableId: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  state: 'entering' | 'waiting' | 'eating' | 'leaving_happy' | 'leaving_sad';
  order: ItemId;
  patience: number;
  maxPatience: number;
  eatTimer: number;
  animPhase: number;
  isRegularSpecial: boolean;
  isVip?: boolean;
  isOvertimeBonus?: boolean;
  secondOrder?: ItemId;
  sitBounceTimer?: number;
  reactionTimer?: number;
  reactionKind?: 'happy' | 'impatient' | 'vip';
  speechText?: string;
  speechTimer: number;
}

export interface StaffEntity {
  role: StaffRole;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  holding: ItemId | null;
  targetTableId?: string;
  task?: 'idle' | 'pickup_dish' | 'deliver_dish' | 'pickup_dirty' | 'drop_dirty';
  waypoints?: { x: number; y: number }[];
  actionTimer: number;
  animPhase: number;
  statusText: string;
}

export interface TapRipple {
  active: boolean;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  hit: boolean;
}

export interface Particle {
  active: boolean;
  kind:
    | 'smoke'
    | 'sparkle'
    | 'heart'
    | 'poof'
    | 'flame'
    | 'confetti'
    | 'steam'
    | 'spark'
    | 'splash'
    | 'glow'
    | 'aroma';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface FlyingCoin {
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  progress: number;
  duration: number;
  amount: number;
}

export interface AromaWave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
}

export interface ChefTrailDot {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

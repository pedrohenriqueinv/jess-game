import { ChefPose } from '../../art/chefRenderer';
import { ItemId, RestaurantId, SaveData } from '../../core/types';
import { DecorationOption } from '../../data/decorations';
import { INGREDIENTS } from '../../data/ingredients';
import {
  ASSEMBLY_RULES,
  COOK_CONVERSIONS,
  PREP_CONVERSIONS,
  RECIPES
} from '../../data/recipes';

export type HubTab =
  | 'open'
  | 'upgrades'
  | 'staff'
  | 'wardrobe'
  | 'decor'
  | 'map'
  | 'book'
  | 'achievements'
  | 'settings';

export type WardrobeSubTab = 'hats' | 'aprons' | 'sets' | 'accessories' | 'look' | 'pets';
export type WardrobePreviewPose = Extract<ChefPose, 'idle' | 'walking' | 'celebrating'>;
export type DecorFilter = 'all' | 'floor' | 'wall' | 'table' | 'corner';

export const RESTAURANT_ICONS: Record<RestaurantId, string> = {
  diner: '🍔',
  cafe: '☕',
  pizzeria: '🍕',
  bakery: '🍓',
  beach: '🏖️',
  sushi_bar: '🍣',
  steakhouse: '🥩',
  michelin: '🌟'
};

export const RAW_INGREDIENT_EMOJI: Partial<Record<ItemId, string>> = {
  raw_tomato: '🍅',
  raw_lettuce: '🥬',
  raw_carrot: '🥕',
  raw_steak: '🥩',
  raw_potato: '🥔',
  raw_dough: '🍞',
  raw_coffee: '☕',
  raw_milk: '🥛',
  raw_strawberry: '🍓',
  raw_chocolate: '🍫',
  raw_cheese: '🧀',
  raw_pepperoni: '🍕',
  raw_fruit: '🍋',
  raw_fish: '🐟',
  raw_shrimp: '🦐',
  raw_salmon: '🐟',
  raw_rice: '🍚',
  raw_nori: '🌿',
  raw_noodle: '🍜',
  raw_matcha: '🍵',
  raw_ribeye: '🥩',
  raw_garlic: '🧄',
  raw_butter: '🧈',
  raw_corn: '🌽',
  raw_truffle: '🍄',
  raw_lobster: '🦞',
  raw_duck: '🍗',
  raw_cream: '🥛',
  raw_berry: '🫐'
};

export const DECOR_CATEGORY_LABELS: Record<DecorationOption['category'], string> = {
  floor: 'Piso',
  wall: 'Parede',
  table: 'Mesa',
  corner: 'Cantinho'
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function getCosmeticFallbackStyle(
  category: string,
  id: string,
  chef: SaveData['chef']
): { bg: string; icon: string; isPattern?: boolean; patternClass?: string } {
  if (category === 'pattern') {
    const patternIconMap: Record<string, string> = {
      solid: '',
      stripes: '',
      dots: '',
      gingham: '',
      hearts: '💕',
      stars: '⭐',
      cherries: '🍒',
      plaid_pastel: '',
      polka_gold: '🌟',
      sakura_petals: '🌸',
      paw_prints: '🐾'
    };
    return {
      bg: chef.outfitColor || '#3B9E5A',
      icon: patternIconMap[id] ?? '✨',
      isPattern: true,
      patternClass: `pat-${id}`
    };
  }

  if (category === 'hair') {
    const hairIcons: Record<string, string> = {
      bob: '💇‍♀️',
      short: '✂️',
      bun: '🍡',
      pigtails: '🎀',
      curly: '☁️',
      braids: '🌾',
      wavy: '🌊',
      space_buns: '🪐',
      ponytail_high: '💫',
      side_swept: '🌸',
      twin_buns_braid: '🎀',
      bob_waves: '🐚',
      wolf_cut: '⚡'
    };
    return {
      bg: `radial-gradient(circle at 30% 28%, rgba(255,255,255,0.34), transparent 55%), ${chef.hairColor || '#5C3317'}`,
      icon: hairIcons[id] ?? '💇‍♀️'
    };
  }

  if (category === 'eye') {
    const eyeMap: Record<string, { bg: string; icon: string }> = {
      classic: { bg: 'linear-gradient(135deg, #FEF3C7, #FDE68A)', icon: '👀' },
      lashes: { bg: 'linear-gradient(135deg, #FCE7F3, #FBCFE8)', icon: '✨' },
      happy: { bg: 'linear-gradient(135deg, #DCFCE7, #BBF7D0)', icon: '😊' },
      starry: { bg: 'linear-gradient(135deg, #FEF08A, #F59E0B)', icon: '🤩' },
      heart: { bg: 'linear-gradient(135deg, #FFE4E6, #FB7185)', icon: '😍' },
      wink: { bg: 'linear-gradient(135deg, #E0F2FE, #7DD3FC)', icon: '😉' },
      sparkle_aqua: { bg: 'linear-gradient(135deg, #CFFAFE, #22D3EE)', icon: '💎' },
      sleepy_cute: { bg: 'linear-gradient(135deg, #F3E8FF, #D8B4FE)', icon: '😌' },
      cat_eyes: { bg: 'linear-gradient(135deg, #FEF9C3, #FACC15)', icon: '🐱' },
      blush_crescent: { bg: 'linear-gradient(135deg, #FFE4E6, #FDA4AF)', icon: '🥰' }
    };
    return eyeMap[id] ?? { bg: 'linear-gradient(135deg, #FEF3C7, #FDE68A)', icon: '👀' };
  }

  if (category === 'hat') {
    const hatMap: Record<string, { bg: string; icon: string }> = {
      straw: { bg: 'linear-gradient(135deg, #FEF08A, #EAB308)', icon: '👒' },
      pastry_bow: { bg: 'linear-gradient(135deg, #F3E8FF, #C084FC)', icon: '🎀' },
      sailor_bandana: { bg: 'linear-gradient(135deg, #DBEAFE, #38BDF8)', icon: '⚓' },
      cat_ears: { bg: 'linear-gradient(135deg, #FFEDD5, #FB923C)', icon: '🐱' },
      crown_gold: { bg: 'linear-gradient(135deg, #FEF08A, #D97706)', icon: '👑' },
      strawberry_bow: { bg: 'linear-gradient(135deg, #FFE4E6, #F43F5E)', icon: '🍓' },
      bear_ears: { bg: 'linear-gradient(135deg, #FDE68A, #B45309)', icon: '🐻' },
      bunny_ears: { bg: 'linear-gradient(135deg, #FDF2F8, #F472B6)', icon: '🐰' },
      sun_hat: { bg: 'linear-gradient(135deg, #FEF9C3, #FACC15)', icon: '🌻' },
      sushi_headband: { bg: 'linear-gradient(135deg, #FCE7F3, #FF2E93)', icon: '🍣' },
      grill_bandana: { bg: 'linear-gradient(135deg, #FEE2E2, #DC2626)', icon: '🔥' },
      michelin_toque: { bg: 'linear-gradient(135deg, #FFFBEB, #F59E0B)', icon: '🌟' },
      cyber_visor: { bg: 'linear-gradient(135deg, #0F172A, #00F5D4)', icon: '🕶️' },
      none: { bg: 'linear-gradient(135deg, #F5E6CC, #E5CA9F)', icon: '🚫' }
    };
    return hatMap[id] ?? { bg: 'linear-gradient(135deg, #FEF3C7, #F59E0B)', icon: '🎩' };
  }

  if (category === 'outfit') {
    const outfitMap: Record<string, { bg: string; icon: string }> = {
      apron: { bg: 'linear-gradient(135deg, #ECFDF5, #6EE7B7)', icon: '👕' },
      retro_diner: { bg: 'linear-gradient(135deg, #CCFBF1, #14B8A6)', icon: '🍽️' },
      cafe_barista: { bg: 'linear-gradient(135deg, #D1FAE5, #059669)', icon: '☕' },
      pizza_master: { bg: 'linear-gradient(135deg, #FEE2E2, #DC2626)', icon: '🍕' },
      pastry_chef: { bg: 'linear-gradient(135deg, #F3E8FF, #A855F7)', icon: '🧁' },
      sailor_beach: { bg: 'linear-gradient(135deg, #E0F2FE, #0284C7)', icon: '⛵' },
      cat_apron: { bg: 'linear-gradient(135deg, #FFEDD5, #F97316)', icon: '🐾' },
      apron_rainbow: {
        bg: 'linear-gradient(135deg, #F87171 0%, #FACC15 33%, #4ADE80 66%, #60A5FA 100%)',
        icon: '🌈'
      },
      apron_starry: { bg: 'linear-gradient(135deg, #1E1B4B, #4338CA)', icon: '🌌' },
      apron_berry: { bg: 'linear-gradient(135deg, #FFE4E6, #FB7185)', icon: '🍓' },
      bistro_royal: { bg: 'linear-gradient(135deg, #991B1B, #F59E0B)', icon: '👑' },
      sushi_neon: { bg: 'linear-gradient(135deg, #1E1B4B, #FF2E93)', icon: '🍣' },
      steak_master: { bg: 'linear-gradient(135deg, #451A03, #EA580C)', icon: '🥩' },
      michelin_gold: { bg: 'linear-gradient(135deg, #FFFBEB, #FACC15)', icon: '🌟' },
      cyber_holo: { bg: 'linear-gradient(135deg, #0F172A, #00F5D4)', icon: '⚡' }
    };
    return outfitMap[id] ?? { bg: chef.outfitColor || '#3B9E5A', icon: '👗' };
  }

  if (category === 'acc') {
    const accMap: Record<string, { bg: string; icon: string }> = {
      none: { bg: 'linear-gradient(135deg, #F5E6CC, #E5CA9F)', icon: '✨' },
      heart_shades: { bg: 'linear-gradient(135deg, #FFE4E6, #F43F5E)', icon: '🕶️' },
      bowtie: { bg: 'linear-gradient(135deg, #FEE2E2, #DC2626)', icon: '🎀' },
      flower_ear: { bg: 'linear-gradient(135deg, #FCE7F3, #EC4899)', icon: '🌺' },
      pearls: { bg: 'linear-gradient(135deg, #FFFDF8, #E2E8F0)', icon: '🤍' },
      neon_pin: { bg: 'linear-gradient(135deg, #312E81, #FF2E93)', icon: '💠' },
      gold_medal: { bg: 'linear-gradient(135deg, #FEF08A, #D97706)', icon: '🏅' },
      holo_wings: { bg: 'linear-gradient(135deg, #0F172A, #00F5D4)', icon: '🦋' }
    };
    return accMap[id] ?? { bg: 'linear-gradient(135deg, #FEF3C7, #FBBF24)', icon: '💎' };
  }

  if (category === 'cel') {
    const celMap: Record<string, { bg: string; icon: string }> = {
      hearts: { bg: 'linear-gradient(135deg, #FFE4E6, #F472B6)', icon: '💖' },
      sparkles: { bg: 'linear-gradient(135deg, #FEF9C3, #F59E0B)', icon: '✨' },
      confetti: { bg: 'linear-gradient(135deg, #DBEAFE, #F472B6, #FDE047)', icon: '🎉' },
      rainbow: {
        bg: 'linear-gradient(135deg, #EF4444, #F59E0B, #22C55E, #3B82F6, #A855F7)',
        icon: '🌈'
      },
      neon_sparks: { bg: 'linear-gradient(135deg, #1E1B4B, #00F5D4)', icon: '⚡' },
      gold_flambe: { bg: 'linear-gradient(135deg, #F97316, #FDE047)', icon: '🔥' },
      sakura_petals_fx: { bg: 'linear-gradient(135deg, #FCE7F3, #F472B6)', icon: '🌸' },
      paw_stamps: { bg: 'linear-gradient(135deg, #FEF3C7, #F59E0B)', icon: '🐾' },
      bubble_pop: { bg: 'linear-gradient(135deg, #E0F2FE, #38BDF8)', icon: '🫧' },
      star_halo: { bg: 'linear-gradient(135deg, #FEF9C3, #EAB308)', icon: '🌟' }
    };
    return celMap[id] ?? { bg: 'linear-gradient(135deg, #FEF3C7, #FACC15)', icon: '✨' };
  }

  return { bg: 'linear-gradient(135deg, #FEF3C7, #F59E0B)', icon: '✨' };
}

export function getDecorFallbackIcon(d: DecorationOption): string {
  const byId: Record<string, string> = {
    corner_aquarium: '🐠',
    corner_candy: '🍬',
    corner_photo: '📸',
    corner_fireplace: '🔥',
    corner_choco_fountain: '🍫',
    corner_sakura: '🌸',
    corner_maneki: '🐱',
    corner_neon_sign: '💠',
    corner_chandelier: '🕯️',
    wall_starry: '✨',
    wall_berry: '🍓',
    wall_brick: '🧱',
    wall_sunset: '🌅',
    wall_mint: '🌿',
    wall_neon_izakaya: '🏮',
    table_garden: '🌼',
    table_vip: '🕯️',
    floor_marble: '🏛️',
    floor_deck: '🏖️',
    floor_herringbone: '🏡',
    floor_checker: '🏁'
  };
  if (byId[d.id]) return byId[d.id];
  if (d.category === 'floor') return '🧱';
  if (d.category === 'wall') return '🎨';
  if (d.category === 'table') return '🪑';
  return '🌿';
}

export function getDishFallbackEmoji(dishId: ItemId): string {
  const id = String(dishId);
  if (id.includes('sushi') || id.includes('boat')) return '🍣';
  if (id.includes('ramen') || id.includes('izakaya')) return '🍜';
  if (id.includes('tempura')) return '🍤';
  if (id.includes('matcha')) return '🍵';
  if (id.includes('pizza') || id.includes('calzone') || id.includes('focaccia')) return '🍕';
  if (id.includes('fish') || id.includes('ceviche')) return '🐟';
  if (id.includes('shrimp')) return '🍤';
  if (id.includes('beach') || id.includes('platter')) return '🏝️';
  if (id.includes('burger') || id.includes('combo')) return '🍔';
  if (id.includes('cake') || id.includes('choco')) return '🍰';
  if (id.includes('salad')) return '🥗';
  if (id.includes('corn')) return '🌽';
  if (id.includes('rustic_potato')) return '🥔';
  if (id.includes('ribeye') || id.includes('steak') || id.includes('roast') || id.includes('grill') || id.includes('feast')) return '🥩';
  if (id.includes('lobster')) return '🦞';
  if (id.includes('duck')) return '🍗';
  if (id.includes('risotto') || id.includes('truffle')) return '🍄';
  if (id.includes('brulee') || id.includes('flambe')) return '🍮';
  if (id.includes('tasting')) return '🌟';
  if (id.includes('coffee') || id.includes('latte') || id.includes('espresso')) return '☕';
  return '🍽️';
}

export function resolveRecipeBaseIngredients(
  dishId: ItemId,
  pantryItems: { itemId: ItemId; label: string }[]
): { itemId: ItemId; count: number }[] {
  const pantrySet = new Set<ItemId>(pantryItems.map((p) => p.itemId));

  const expand = (itemId: ItemId, visited: Set<ItemId>): ItemId[] => {
    if (visited.has(itemId)) return [itemId];
    if (pantrySet.has(itemId) || INGREDIENTS[itemId]?.isRaw) return [itemId];

    const nextVisited = new Set(visited);
    nextVisited.add(itemId);

    const rec = RECIPES[itemId];
    if (rec) {
      if (rec.assemblyInputs && rec.assemblyInputs.length > 0) {
        return rec.assemblyInputs.flatMap((inp) => expand(inp, nextVisited));
      }
      if (rec.prepInput) {
        return expand(rec.prepInput, nextVisited);
      }
      if (rec.cookInput) {
        return expand(rec.cookInput, nextVisited);
      }
    }

    const prepMatches: ItemId[] = [];
    for (const [rawIn, conv] of Object.entries(PREP_CONVERSIONS)) {
      if (conv && conv.output === itemId) {
        prepMatches.push(rawIn as ItemId);
      }
    }
    if (prepMatches.length > 0) {
      const preferred = prepMatches.find((rawIn) => pantrySet.has(rawIn)) ?? prepMatches[0];
      return expand(preferred, nextVisited);
    }

    const cookMatches: ItemId[] = [];
    for (const [cookIn, conv] of Object.entries(COOK_CONVERSIONS)) {
      if (conv && conv.output === itemId) {
        cookMatches.push(cookIn as ItemId);
      }
    }
    if (cookMatches.length > 0) {
      const preferred = cookMatches.find((cookIn) => pantrySet.has(cookIn)) ?? cookMatches[0];
      return expand(preferred, nextVisited);
    }

    const asmMatches = ASSEMBLY_RULES.filter((r) => r.output === itemId);
    if (asmMatches.length > 0) {
      let chosen = asmMatches[0];
      for (const rule of asmMatches) {
        const resolved = rule.inputs.flatMap((inp) => expand(inp, nextVisited));
        if (resolved.every((r) => pantrySet.has(r))) {
          chosen = rule;
          break;
        }
      }
      return chosen.inputs.flatMap((inp) => expand(inp, nextVisited));
    }

    return [itemId];
  };

  const flat = expand(dishId, new Set<ItemId>());
  const counts = new Map<ItemId, number>();
  for (const id of flat) {
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return Array.from(counts.entries()).map(([itemId, count]) => ({ itemId, count }));
}

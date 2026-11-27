/**
 * Safe iOS Safari < 16 polyfill for CanvasRenderingContext2D.prototype.roundRect.
 * Native on iOS 16+; zero runtime overhead when already supported.
 */
function installRoundRectPolyfill(): void {
  if (typeof CanvasRenderingContext2D === 'undefined') return;
  const proto = CanvasRenderingContext2D.prototype;
  if (typeof proto.roundRect === 'function') return;

  proto.roundRect = function (
    x: number,
    y: number,
    w: number,
    h: number,
    radii?: number | DOMPointInit | Iterable<number | DOMPointInit>
  ): void {
    let rx = x;
    let ry = y;
    let rw = w;
    let rh = h;
    if (rw < 0) {
      rx += rw;
      rw = -rw;
    }
    if (rh < 0) {
      ry += rh;
      rh = -rh;
    }

    const toNum = (v: number | DOMPointInit | undefined): number => {
      if (typeof v === 'number') return Math.max(0, v);
      if (v && typeof v === 'object' && typeof v.x === 'number') return Math.max(0, v.x);
      return 0;
    };

    let tl = 0;
    let tr = 0;
    let br = 0;
    let bl = 0;

    if (typeof radii === 'number') {
      tl = tr = br = bl = Math.max(0, radii);
    } else if (radii && Symbol.iterator in Object(radii)) {
      const arr = Array.from(radii as Iterable<number | DOMPointInit>, toNum);
      if (arr.length === 1) {
        tl = tr = br = bl = arr[0];
      } else if (arr.length === 2) {
        tl = br = arr[0];
        tr = bl = arr[1];
      } else if (arr.length === 3) {
        tl = arr[0];
        tr = bl = arr[1];
        br = arr[2];
      } else if (arr.length >= 4) {
        [tl, tr, br, bl] = arr;
      }
    } else if (radii && typeof radii === 'object') {
      tl = tr = br = bl = toNum(radii as DOMPointInit);
    }

    // Clamp corner radii to avoid overlapping arcs per Canvas 2D spec
    const maxR = Math.min(rw * 0.5, rh * 0.5);
    tl = Math.min(tl, maxR);
    tr = Math.min(tr, maxR);
    br = Math.min(br, maxR);
    bl = Math.min(bl, maxR);

    this.moveTo(rx + tl, ry);
    this.lineTo(rx + rw - tr, ry);
    if (tr > 0) this.quadraticCurveTo(rx + rw, ry, rx + rw, ry + tr);
    this.lineTo(rx + rw, ry + rh - br);
    if (br > 0) this.quadraticCurveTo(rx + rw, ry + rh, rx + rw - br, ry + rh);
    this.lineTo(rx + bl, ry + rh);
    if (bl > 0) this.quadraticCurveTo(rx, ry + rh, rx, ry + rh - bl);
    this.lineTo(rx, ry + tl);
    if (tl > 0) this.quadraticCurveTo(rx, ry, rx + tl, ry);
    this.closePath();
  };
}

installRoundRectPolyfill();

/**
 * Full catalog of known sprite keys (kept intact for compatibility).
 * Only CORE_CANVAS_SPRITES are eagerly preloaded before the Title Screen;
 * all other Canvas sprites (themed chef_skins, wardrobe overlays, staff,
 * other restaurant dishes, appliances) lazy-load automatically on first get()/drawContain()
 * so iPhone startup stays fast and unused/DOM-only assets never bloat Canvas RAM.
 */
export const ALL_SPRITE_PATHS: string[] = [
  // Stoves
  'stoves/stove_old',
  'stoves/stove_red2',
  'stoves/stove_blue4',
  'stoves/griddle_orange',
  'stoves/oven_pizza',
  'stoves/stove_mint2',
  // Animals
  'animals/cat_orange',
  'animals/cat_grey',
  'animals/mouse',
  'animals/bunny',
  'animals/duck',
  'animals/bear',
  'animals/fox',
  'animals/dog',
  // Foods
  'foods/raw_tomato',
  'foods/raw_lettuce',
  'foods/raw_carrot',
  'foods/raw_steak',
  'foods/raw_potato',
  'foods/prep_tomato',
  'foods/prep_lettuce',
  'foods/prep_carrot',
  'foods/raw_patty',
  'foods/prep_potato',
  'foods/cooked_steak',
  'foods/cooked_patty',
  'foods/dish_fries',
  'foods/dish_soup',
  'foods/dish_salad',
  'foods/dish_burger',
  'foods/dish_steak_salad',
  'foods/dish_pizza_margherita',
  'foods/dish_coffee',
  'foods/dish_cake',
  'foods/dish_espresso',
  'foods/dish_latte',
  'foods/dish_iced_coffee',
  'foods/dish_lemonade',
  'foods/dish_croissant',
  'foods/dish_cinnamon_roll',
  'foods/dish_donut',
  'foods/dish_cookie',
  'foods/dish_cake_slice',
  'foods/dish_muffin',
  'foods/dish_fruit_tart',
  'foods/dish_cupcake',
  'foods/burnt_food',
  // Staff
  'staff/staff_waiter',
  'staff/staff_helper',
  'staff/staff_dishwasher',
  'staff/staff_host',
  'staff/staff_subchef',
  'staff/mascot_mouse_chef',
  // Wardrobe
  'wardrobe/hat_straw',
  'wardrobe/hat_toque',
  'wardrobe/hat_beret',
  'wardrobe/hat_diner',
  'wardrobe/hat_bandana',
  'wardrobe/apron_red',
  'wardrobe/apron_mint',
  'wardrobe/apron_lilac',
  'wardrobe/apron_gold',
  'wardrobe/acc_glasses',
  'wardrobe/acc_star_pin',
  'wardrobe/acc_tomato_pin',
  'wardrobe/acc_scarf',
  // Chefs sets
  'chefs/set_diner',
  'chefs/set_retro',
  'chefs/set_cafe',
  'chefs/set_pizza',
  'chefs/set_pastry',
  'chefs/set_beach',
  // Official Chef poses (label-free, shadow-free, feet-centered)
  'chef_poses/idle',
  'chef_poses/walking',
  'chef_poses/walking2',
  'chef_poses/carrying_walk',
  'chef_poses/celebrating',
  'chef_poses/worried',
  // Official Chef skins (plate-free, steam-free, shadow-free, feet-centered)
  'chef_skins/diner',
  'chef_skins/retro',
  'chef_skins/cafe',
  'chef_skins/pizza',
  'chef_skins/pastry',
  'chef_skins/beach',
  // Appliances
  'appliances/espresso',
  'appliances/blender',
  'appliances/mixer',
  'appliances/fryer',
  'appliances/dishwasher',
  'appliances/warming_oven',
  // Benches
  'benches/bench_wood',
  'benches/bench_red2',
  'benches/bench_blue_bar',
  'benches/bench_pizza',
  'benches/bench_salad',
  'benches/bench_cake',
  // Fridges
  'fridges/fridge_mint',
  'fridges/fridge_pro',
  'fridges/rack_veggies',
  'fridges/pantry_wood',
  'fridges/chiller_drawers',
  'fridges/freezer_purple',
  // Decor
  'decor/table_diner',
  'decor/table_cafe',
  'decor/chair_wood',
  'decor/booth_retro',
  'decor/planter_box',
  'decor/lamp_red',
  'decor/wall_clock',
  'decor/jukebox',
  // Utensils
  'utensils/cutting_board',
  'utensils/ladle',
  'utensils/spatula',
  'utensils/tongs',
  'utensils/whisk',
  'utensils/colander',
  'utensils/rolling_pin',
  'utensils/pizza_cutter',
  'utensils/serving_tray',
  'utensils/kitchen_timer',
  'utensils/oven_mitt',
  'utensils/plate_stack',
  // UI icons
  'ui/ui_hourglass',
  'ui/ui_prep',
  'ui/ui_cook',
  'ui/ui_ready',
  'ui/ui_fire',
  'ui/ui_coin',
  'ui/ui_tip_jar',
  'ui/ui_locked_shop',
  // Companion Pets
  'pets/pet_clara',
  'pets/pet_mochi',
  'pets/pet_algodao',
  'pets/pet_biscoito',
  'pets/pet_fuba',
  'pets/pet_luna',
  'pets/pet_pudim'
];

/**
 * Critical sprites needed immediately on Title Screen & initial kitchen render.
 * ~41 PNGs (~1.8 MB disk / ~4.1 MB decoded RGBA) vs 127 files (6.66 MB / 16.51 MB).
 */
const CORE_CANVAS_SPRITES: readonly string[] = [
  // Room & furniture (needed for static preview + instant kitchen bake)
  'decor/wall_clock',
  'decor/chair_wood',
  'decor/table_diner',
  'decor/table_cafe',
  'decor/booth_retro',
  'decor/planter_box',
  'decor/lamp_red',
  'decor/jukebox',
  // Chef core poses & default diner carrying skin (instant Title/Wardrobe/Gameplay chef)
  'chef_poses/idle',
  'chef_poses/walking',
  'chef_poses/walking2',
  'chef_poses/carrying_walk',
  'chef_poses/celebrating',
  'chef_poses/worried',
  'chef_skins/diner',
  'wardrobe/hat_straw',
  // In-canvas status badges
  'ui/ui_prep',
  'ui/ui_ready',
  'ui/ui_fire',
  // Starter pantry & diner foods
  'foods/raw_tomato',
  'foods/raw_lettuce',
  'foods/raw_carrot',
  'foods/raw_steak',
  'foods/raw_potato',
  'foods/prep_tomato',
  'foods/prep_lettuce',
  'foods/prep_carrot',
  'foods/raw_patty',
  'foods/prep_potato',
  'foods/cooked_steak',
  'foods/cooked_patty',
  'foods/dish_fries',
  'foods/dish_soup',
  'foods/dish_salad',
  'foods/dish_burger',
  'foods/dish_steak_salad',
  'foods/burnt_food',
  // Customer animals (used across all 5 restaurants)
  'animals/cat_orange',
  'animals/cat_grey',
  'animals/mouse',
  'animals/bunny',
  'animals/duck',
  'animals/bear',
  'animals/fox',
  'animals/dog',
  // Default companion pet (Clara)
  'pets/pet_clara'
];

const PRELOAD_CONCURRENCY = 8;

function resolveSpriteSrc(key: string): string {
  if (key === 'bg/town_map') return './assets/backgrounds/town_map.jpg';
  return `./assets/sprites/${key}.png`;
}

class SpriteRegistry {
  private cache = new Map<string, HTMLImageElement>();
  private readySet = new Set<string>();
  private loading = new Map<string, Promise<void>>();
  private failedSet = new Set<string>();
  private _version = 0;

  /**
   * Monotonically increments whenever a sprite finishes loading & decoding.
   * Cached canvas layers (RoomRenderer, static stations) can track this to re-bake cleanly.
   */
  public get version(): number {
    return this._version;
  }

  public isReady(key: string): boolean {
    return this.readySet.has(key);
  }

  /**
   * Preloads only the core gameplay Canvas sprites with capped concurrency so iPhone
   * startup is fast and doesn't pin 10+ MB of DOM-only / unused RGBA bitmaps in RAM.
   * Any other sprite key requested later via get()/drawContain() lazy-loads automatically.
   */
  public async preloadAll(): Promise<void> {
    await this.loadBatch(CORE_CANVAS_SPRITES, PRELOAD_CONCURRENCY);
  }

  public async loadBatch(keys: readonly string[], concurrency = PRELOAD_CONCURRENCY): Promise<void> {
    if (keys.length === 0) return;
    let cursor = 0;
    const workers = Math.min(Math.max(1, concurrency), keys.length);
    const runWorker = async () => {
      while (cursor < keys.length) {
        const key = keys[cursor++];
        if (!key || this.readySet.has(key) || this.failedSet.has(key)) continue;
        await this.ensureLoaded(key);
      }
    };
    const pool: Promise<void>[] = [];
    for (let i = 0; i < workers; i++) {
      pool.push(runWorker());
    }
    await Promise.allSettled(pool);
  }

  public ensureLoaded(key: string): Promise<void> {
    if (!key || this.readySet.has(key) || this.failedSet.has(key)) {
      return Promise.resolve();
    }
    const existing = this.loading.get(key);
    if (existing) return existing;

    const task = this.loadOne(key, resolveSpriteSrc(key)).finally(() => {
      this.loading.delete(key);
    });
    this.loading.set(key, task);
    return task;
  }

  private loadOne(key: string, src: string): Promise<void> {
    return new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if ((img.naturalWidth || img.width) <= 0 || (img.naturalHeight || img.height) <= 0) {
          this.failedSet.add(key);
          resolve();
          return;
        }
        const finalize = () => {
          this.cache.set(key, img);
          this.readySet.add(key);
          this._version++;
          resolve();
        };
        if (typeof img.decode === 'function') {
          img.decode().then(finalize, finalize);
        } else {
          finalize();
        }
      };
      img.onerror = () => {
        this.failedSet.add(key);
        resolve();
      };
      img.src = src;
    });
  }

  public get(key: string): HTMLImageElement | null {
    if (!key) return null;
    if (this.readySet.has(key)) {
      return this.cache.get(key) || null;
    }
    if (!this.failedSet.has(key) && !this.loading.has(key)) {
      void this.ensureLoaded(key);
    }
    return null;
  }

  public drawContain(
    ctx: CanvasRenderingContext2D,
    key: string,
    cx: number,
    cy: number,
    maxW: number,
    maxH: number,
    flipX = false
  ): boolean {
    const img = this.get(key);
    if (!img) return false;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (iw <= 0 || ih <= 0) return false;

    const scale = Math.min(maxW / iw, maxH / ih);
    const dw = iw * scale;
    const dh = ih * scale;

    // Fast-path for ~98% non-flipped sprites: zero save/translate/restore state-stack overhead
    if (!flipX) {
      ctx.drawImage(img, cx - dw * 0.5, cy - dh * 0.5, dw, dh);
      return true;
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(-1, 1);
    ctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
    ctx.restore();
    return true;
  }
}

export const sprites = new SpriteRegistry();

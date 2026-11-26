import '../styles/recipeGuide.css';
import { drawItemIcon } from '../art/vectorSprites';
import { ItemId, RecipeDef, RestaurantId } from '../core/types';
import { INGREDIENTS } from '../data/ingredients';
import {
  ASSEMBLY_RULES,
  COOK_CONVERSIONS,
  getUnlockedRecipesForDay,
  PREP_CONVERSIONS,
  RECIPES
} from '../data/recipes';
import { RESTAURANTS } from '../data/restaurants';
import type { SelectedGuideInfo } from '../engine/gameEngine';

export type RecipeStationKind = 'pantry' | 'prep' | 'cook' | 'assembly';

interface RecipeNode {
  itemId: ItemId;
  kind: RecipeStationKind;
  children: RecipeNode[];
}

interface AtomicOp {
  node: RecipeNode;
  kind: 'prep' | 'cook' | 'assembly';
  inputs: ItemId[];
  output: ItemId;
  height: number;
}

export interface BaseIngredientNeed {
  itemId: ItemId;
  name: string;
  spriteKey?: string;
  total: number;
  ready: number;
}

export interface RecipeGuideStep {
  station: RecipeStationKind;
  stationLabel: string;
  text: string;
  done: boolean;
}

export interface ResolvedRecipePlan {
  dishId: ItemId;
  dishName: string;
  dishSpriteKey?: string;
  baseIngredients: BaseIngredientNeed[];
  steps: RecipeGuideStep[];
}

const STATION_META: Record<RecipeStationKind, { label: string; icon: string }> = {
  pantry: { label: 'Despensa', icon: '🧺' },
  prep: { label: 'Preparo', icon: '🔪' },
  cook: { label: 'Fogão', icon: '🔥' },
  assembly: { label: 'Montagem', icon: '🍽️' }
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getItemName(id: ItemId): string {
  return INGREDIENTS[id]?.name || id;
}

function formatPtList(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} e ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;
}

function buildReverseTables(): {
  reversePrep: Map<ItemId, ItemId>;
  reverseCook: Map<ItemId, ItemId>;
  reverseAssembly: Map<ItemId, ItemId[]>;
} {
  const reversePrep = new Map<ItemId, ItemId>();
  for (const [inId, conv] of Object.entries(PREP_CONVERSIONS)) {
    if (conv && !reversePrep.has(conv.output)) {
      reversePrep.set(conv.output, inId as ItemId);
    }
  }

  const reverseCook = new Map<ItemId, ItemId>();
  for (const [inId, conv] of Object.entries(COOK_CONVERSIONS)) {
    if (conv && !reverseCook.has(conv.output)) {
      reverseCook.set(conv.output, inId as ItemId);
    }
  }

  const reverseAssembly = new Map<ItemId, ItemId[]>();
  for (const rule of ASSEMBLY_RULES) {
    if (!reverseAssembly.has(rule.output)) {
      reverseAssembly.set(rule.output, rule.inputs);
    }
  }

  return { reversePrep, reverseCook, reverseAssembly };
}

function buildRecipeTree(
  itemId: ItemId,
  tables: ReturnType<typeof buildReverseTables>,
  visiting: Set<ItemId>
): RecipeNode {
  if (visiting.has(itemId) || visiting.size >= 12 || INGREDIENTS[itemId]?.isRaw) {
    return { itemId, kind: 'pantry', children: [] };
  }

  const nextVisiting = new Set(visiting);
  nextVisiting.add(itemId);

  const cookIn = tables.reverseCook.get(itemId);
  if (cookIn) {
    return {
      itemId,
      kind: 'cook',
      children: [buildRecipeTree(cookIn, tables, nextVisiting)]
    };
  }

  const prepIn = tables.reversePrep.get(itemId);
  if (prepIn) {
    return {
      itemId,
      kind: 'prep',
      children: [buildRecipeTree(prepIn, tables, nextVisiting)]
    };
  }

  const rec = RECIPES[itemId];
  const assemblyInputs =
    rec?.assemblyInputs && !rec.cookInput ? rec.assemblyInputs : tables.reverseAssembly.get(itemId);
  if (assemblyInputs && assemblyInputs.length > 0) {
    return {
      itemId,
      kind: 'assembly',
      children: assemblyInputs.map((inp) => buildRecipeTree(inp, tables, nextVisiting))
    };
  }

  if (rec?.cookInput) {
    return {
      itemId,
      kind: 'cook',
      children: [buildRecipeTree(rec.cookInput, tables, nextVisiting)]
    };
  }

  if (rec?.prepInput) {
    return {
      itemId,
      kind: 'prep',
      children: [buildRecipeTree(rec.prepInput, tables, nextVisiting)]
    };
  }

  return { itemId, kind: 'pantry', children: [] };
}

function collectBaseCounts(node: RecipeNode, order: ItemId[], counts: Map<ItemId, number>): void {
  if (node.kind === 'pantry' || node.children.length === 0) {
    if (!counts.has(node.itemId)) order.push(node.itemId);
    counts.set(node.itemId, (counts.get(node.itemId) || 0) + 1);
    return;
  }
  for (const child of node.children) {
    collectBaseCounts(child, order, counts);
  }
}

function creditSubtree(
  node: RecipeNode,
  readyCounts: Map<ItemId, number>,
  satisfiedNodes: WeakSet<RecipeNode>
): void {
  satisfiedNodes.add(node);
  if (node.kind === 'pantry' || node.children.length === 0) {
    readyCounts.set(node.itemId, (readyCounts.get(node.itemId) || 0) + 1);
    return;
  }
  for (const child of node.children) {
    creditSubtree(child, readyCounts, satisfiedNodes);
  }
}

function matchKitchenProgress(
  node: RecipeNode,
  pool: ItemId[],
  readyCounts: Map<ItemId, number>,
  satisfiedNodes: WeakSet<RecipeNode>
): void {
  const idx = pool.indexOf(node.itemId);
  if (idx !== -1) {
    pool.splice(idx, 1);
    creditSubtree(node, readyCounts, satisfiedNodes);
    return;
  }
  for (const child of node.children) {
    matchKitchenProgress(child, pool, readyCounts, satisfiedNodes);
  }
}

function collectAtomicOps(node: RecipeNode, ops: AtomicOp[]): number {
  if (node.kind === 'pantry' || node.children.length === 0) {
    return 0;
  }
  let maxChildHeight = 0;
  for (const child of node.children) {
    const ch = collectAtomicOps(child, ops);
    if (ch > maxChildHeight) maxChildHeight = ch;
  }
  const height = maxChildHeight + 1;
  ops.push({
    node,
    kind: node.kind,
    inputs: node.children.map((c) => c.itemId),
    output: node.itemId,
    height
  });
  return height;
}

function formatGroupedInputCounts(items: { id: ItemId; note?: string }[]): string[] {
  const order: string[] = [];
  const entries = new Map<string, { id: ItemId; note?: string; count: number }>();
  for (const it of items) {
    const key = `${it.id}|${it.note || ''}`;
    const existing = entries.get(key);
    if (existing) {
      existing.count++;
    } else {
      order.push(key);
      entries.set(key, { id: it.id, note: it.note, count: 1 });
    }
  }
  return order.map((key) => {
    const e = entries.get(key)!;
    const base = getItemName(e.id);
    const label = e.count > 1 ? `${e.count}x ${base}` : base;
    return e.note ? `${label} (${e.note})` : label;
  });
}

function deriveRecipeSteps(
  dishId: ItemId,
  tree: RecipeNode,
  satisfiedNodes: WeakSet<RecipeNode>
): RecipeGuideStep[] {
  const ops: AtomicOp[] = [];
  collectAtomicOps(tree, ops);

  const rec = RECIPES[dishId];
  if (ops.length === 0) {
    const fallback = rec?.stepsSummary || [];
    return fallback.map((txt) => ({
      station: 'pantry',
      stationLabel: STATION_META.pantry.label,
      text: txt,
      done: satisfiedNodes.has(tree)
    }));
  }

  const stationOrder: Record<AtomicOp['kind'], number> = {
    prep: 0,
    cook: 1,
    assembly: 2
  };
  ops.sort((a, b) => a.height - b.height || stationOrder[a.kind] - stationOrder[b.kind]);

  const groups: AtomicOp[][] = [];
  for (const op of ops) {
    const prevGroup = groups[groups.length - 1];
    if (prevGroup && prevGroup[0].kind === op.kind) {
      if (op.kind === 'prep' || op.kind === 'cook') {
        const prevOutputs = new Set(prevGroup.map((p) => p.output));
        const dependsOnPrev = op.inputs.some((inp) => prevOutputs.has(inp));
        if (!dependsOnPrev) {
          prevGroup.push(op);
          continue;
        }
      } else if (op.kind === 'assembly' && prevGroup[0].output === op.output) {
        prevGroup.push(op);
        continue;
      }
    }
    groups.push([op]);
  }

  const steps: RecipeGuideStep[] = [];

  if (groups.length === 1 && groups[0][0].kind === 'cook' && groups[0].length === 1) {
    const rawChild = groups[0][0].node.children[0];
    if (rawChild) {
      steps.push({
        station: 'pantry',
        stationLabel: STATION_META.pantry.label,
        text: `Pegar ${getItemName(rawChild.itemId)}`,
        done: satisfiedNodes.has(rawChild)
      });
    }
  }

  for (const group of groups) {
    const kind = group[0].kind;
    const allDone = group.every((op) => satisfiedNodes.has(op.node));

    if (kind === 'prep') {
      const formatted = formatGroupedInputCounts(group.map((op) => ({ id: op.inputs[0] })));
      const uniqueOutputs = new Set(group.map((op) => op.output));
      const text =
        uniqueOutputs.size === 1 && group.length === 1
          ? `Preparar ${formatted[0]} → ${getItemName(group[0].output)}`
          : `Preparar ${formatPtList(formatted)}`;
      steps.push({
        station: 'prep',
        stationLabel: STATION_META.prep.label,
        text,
        done: allDone
      });
    } else if (kind === 'cook') {
      const cookItems = group.map((op) => {
        const inp = op.inputs[0];
        const directHint = INGREDIENTS[inp]?.isRaw && Boolean(PREP_CONVERSIONS[inp]) ? 'direto!' : undefined;
        return { id: inp, note: directHint };
      });
      const formatted = formatGroupedInputCounts(cookItems);
      const uniqueOutputs = new Set(group.map((op) => op.output));
      const verb =
        rec?.isDrinkOrBlender && group.length === 1 && group[0].output === dishId
          ? rec.restaurant === 'beach'
            ? 'Bater'
            : rec.restaurant === 'sushi_bar'
              ? 'Preparar Infusão'
              : 'Extrair'
          : 'Cozinhar';
      const text =
        uniqueOutputs.size === 1
          ? `${verb} ${formatted[0]} → ${getItemName(group[0].output)}`
          : `Cozinhar ${formatPtList(formatted)}`;
      steps.push({
        station: 'cook',
        stationLabel: STATION_META.cook.label,
        text,
        done: allDone
      });
    } else {
      const op = group[0];
      const inputNames = formatGroupedInputCounts(op.inputs.map((id) => ({ id })));
      const prefix = group.length > 1 ? `${group.length}x ` : '';
      const text = `${prefix}Juntar ${inputNames.join(' + ')} → ${getItemName(op.output)}`;
      steps.push({
        station: 'assembly',
        stationLabel: STATION_META.assembly.label,
        text,
        done: allDone
      });
    }
  }

  return steps;
}

export function resolveRecipePlan(dishId: ItemId, kitchenItems: ItemId[] = []): ResolvedRecipePlan {
  const tables = buildReverseTables();
  const tree = buildRecipeTree(dishId, tables, new Set());

  const baseOrder: ItemId[] = [];
  const baseTotals = new Map<ItemId, number>();
  collectBaseCounts(tree, baseOrder, baseTotals);

  const readyCounts = new Map<ItemId, number>();
  const satisfiedNodes = new WeakSet<RecipeNode>();
  matchKitchenProgress(tree, [...kitchenItems], readyCounts, satisfiedNodes);

  const baseIngredients: BaseIngredientNeed[] = baseOrder.map((id) => {
    const def = INGREDIENTS[id];
    const total = baseTotals.get(id) || 1;
    const ready = Math.min(total, readyCounts.get(id) || 0);
    return {
      itemId: id,
      name: def?.name || id,
      spriteKey: def?.spriteKey,
      total,
      ready
    };
  });

  const dishDef = INGREDIENTS[dishId];
  const dishName = RECIPES[dishId]?.name || dishDef?.name || dishId;
  const steps = deriveRecipeSteps(dishId, tree, satisfiedNodes);

  return {
    dishId,
    dishName,
    dishSpriteKey: dishDef?.spriteKey,
    baseIngredients,
    steps
  };
}

function renderItemVisualHtml(itemId: ItemId, name: string, spriteKey?: string, size = 36): string {
  if (spriteKey) {
    return `<img src="./assets/sprites/foods/${escapeHtml(spriteKey)}.png" alt="${escapeHtml(name)}" />`;
  }
  const px = Math.max(40, size * 2);
  return `<canvas data-rg-item="${escapeHtml(itemId)}" width="${px}" height="${px}" aria-label="${escapeHtml(name)}"></canvas>`;
}

function buildPlanSectionsHtml(plan: ResolvedRecipePlan): {
  ingredientsHtml: string;
  stepsHtml: string;
} {
  const ingredientsHtml = plan.baseIngredients
    .map((ing) => {
      const isReady = ing.ready >= ing.total;
      const isPartial = !isReady && ing.ready > 0;
      const stateClass = isReady ? ' is-ready' : isPartial ? ' is-partial' : '';
      const countBadge = ing.total > 1 ? `<span class="rg-ing-count">${ing.total}x</span>` : '';
      const statusBadge = isReady
        ? `<span class="rg-ing-status" aria-label="Pronto">✓</span>`
        : isPartial
          ? `<span class="rg-ing-status">${ing.ready}/${ing.total}</span>`
          : '';
      return `
        <div class="rg-ing-chip${stateClass}">
          <span class="rg-ing-thumb">${renderItemVisualHtml(ing.itemId, ing.name, ing.spriteKey, 24)}</span>
          ${countBadge}
          <span>${escapeHtml(ing.name)}</span>
          ${statusBadge}
        </div>
      `;
    })
    .join('');

  const stepsHtml = plan.steps
    .map((st, idx) => {
      const meta = STATION_META[st.station];
      return `
        <li class="rg-step-row${st.done ? ' is-done' : ''}">
          <span class="rg-step-num">${st.done ? '✓' : idx + 1}</span>
          <span class="rg-step-content">
            <span class="rg-station-badge st-${st.station}">${meta.icon} ${escapeHtml(st.stationLabel)}</span>
            <span class="rg-step-text">${escapeHtml(st.text)}</span>
          </span>
        </li>
      `;
    })
    .join('');

  return { ingredientsHtml, stepsHtml };
}

export function hydrateRecipeGuideCanvases(container: HTMLElement): void {
  container.querySelectorAll<HTMLCanvasElement>('canvas[data-rg-item]').forEach((cv) => {
    const itemId = cv.dataset.rgItem as ItemId | undefined;
    if (!itemId) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    drawItemIcon(ctx, itemId, cv.width / 2, cv.height / 2, cv.width * 0.8);
  });
}

/**
 * Renders an independent Recipe Book card HTML for a restaurant's unlocked recipes.
 * Never depends on an active table customer and never closes when customers leave.
 */
export function renderBookMode(
  restaurantId: RestaurantId,
  unlockedRecipes: RecipeDef[],
  kitchenItems: ItemId[] = [],
  selectedDishId?: ItemId,
  restaurantDisplayName?: string
): { html: string; activeDishId: ItemId | null } {
  const rest = RESTAURANTS[restaurantId];
  const restLabel = restaurantDisplayName?.trim() || rest.name;
  const recipes =
    unlockedRecipes.length > 0
      ? unlockedRecipes
      : rest.recipes.map((id) => RECIPES[id]).filter((r): r is RecipeDef => Boolean(r));
  const active =
    (selectedDishId && recipes.find((r) => r.id === selectedDishId)) || recipes[0] || null;
  if (!active) {
    return {
      html: `<div class="rg-inner"><div class="rg-body">Nenhuma receita disponível.</div></div>`,
      activeDishId: null
    };
  }

  const plan = resolveRecipePlan(active.id, kitchenItems);
  const { ingredientsHtml, stepsHtml } = buildPlanSectionsHtml(plan);
  const pillsHtml = recipes
    .map((r) => {
      const isSelected = r.id === active.id;
      return `<button type="button" class="rg-book-pill${isSelected ? ' active' : ''}" data-rg-dish="${escapeHtml(r.id)}" aria-pressed="${isSelected}">${escapeHtml(r.name)}</button>`;
    })
    .join('');

  const html = `
    <div class="rg-inner">
      <div class="rg-header">
        <div class="rg-dish-medallion">
          ${renderItemVisualHtml(plan.dishId, plan.dishName, plan.dishSpriteKey, 36)}
        </div>
        <div class="rg-title-wrap">
          <div class="rg-dish-name">${escapeHtml(plan.dishName)}</div>
          <div class="rg-customer-sub">
            <span>📖 Livro de Receitas • ${escapeHtml(restLabel)}</span>
          </div>
        </div>
        <button type="button" class="rg-close-btn" id="rg-close-btn" aria-label="Fechar livro de receitas" title="Fechar">✕</button>
      </div>
      <div class="rg-book-pills" role="tablist" aria-label="Receitas desbloqueadas">
        ${pillsHtml}
      </div>
      <div class="rg-body">
        <div class="rg-section">
          <div class="rg-section-title">Ingredientes necessários</div>
          <div class="rg-ingredients-row">${ingredientsHtml}</div>
        </div>
        <div class="rg-section">
          <div class="rg-section-title">Como fazer (passo a passo)</div>
          <ol class="rg-steps-list">${stepsHtml}</ol>
        </div>
      </div>
    </div>
  `;
  return { html, activeDishId: active.id };
}

export class RecipeGuidePopover {
  private anchor: HTMLElement | null = null;
  private onClose: () => void;
  private lastRenderKey = '';
  private lastOpenTarget = '';
  private lastSyncedGuideKey = '';
  private bookState: {
    restaurantId: RestaurantId;
    dayNumber: number;
    selectedDishId?: ItemId;
    restaurantDisplayName?: string;
  } | null = null;

  constructor(onClose: () => void) {
    this.onClose = onClose;
  }

  public mount(hudRoot: HTMLElement): void {
    this.unmount();
    const anchor = document.createElement('div');
    anchor.className = 'recipe-guide-anchor hidden';
    anchor.setAttribute('role', 'region');
    anchor.setAttribute('aria-label', 'Guia da receita');
    hudRoot.appendChild(anchor);
    this.anchor = anchor;
    this.lastRenderKey = '';
    this.lastOpenTarget = '';
    this.lastSyncedGuideKey = '';
  }

  public unmount(): void {
    if (this.anchor) {
      this.anchor.remove();
      this.anchor = null;
    }
    this.bookState = null;
    this.lastRenderKey = '';
    this.lastOpenTarget = '';
    this.lastSyncedGuideKey = '';
  }

  public isBookOpen(): boolean {
    return this.bookState !== null;
  }

  public openBook(
    restaurantId: RestaurantId,
    dayNumber: number,
    kitchenItems: ItemId[] = [],
    selectedDishId?: ItemId,
    restaurantDisplayName?: string
  ): void {
    this.bookState = { restaurantId, dayNumber, selectedDishId, restaurantDisplayName };
    this.lastRenderKey = '';
    this.lastSyncedGuideKey = '';
    this.renderBook(kitchenItems);
  }

  public closeBook(): void {
    if (this.bookState === null) return;
    this.bookState = null;
    this.lastSyncedGuideKey = '';
    this.hide();
  }

  public toggleBook(
    restaurantId: RestaurantId,
    dayNumber: number,
    kitchenItems: ItemId[] = [],
    restaurantDisplayName?: string
  ): boolean {
    if (this.bookState !== null) {
      this.closeBook();
      return false;
    }
    this.openBook(restaurantId, dayNumber, kitchenItems, undefined, restaurantDisplayName);
    return true;
  }

  public hide(): void {
    if (this.anchor) {
      this.anchor.classList.add('hidden');
      this.anchor.innerHTML = '';
    }
    this.lastRenderKey = '';
    this.lastOpenTarget = '';
  }

  private renderBook(kitchenItems: ItemId[]): void {
    if (!this.anchor || !this.bookState) return;
    const { restaurantId, dayNumber, selectedDishId, restaurantDisplayName } = this.bookState;
    const unlocked = getUnlockedRecipesForDay(restaurantId, dayNumber);
    const renderKey = `book|${restaurantId}|${dayNumber}|${selectedDishId || ''}|${restaurantDisplayName || ''}|${kitchenItems.join(',')}`;
    if (renderKey === this.lastRenderKey) return;
    this.lastRenderKey = renderKey;

    const shouldAnimate = this.lastOpenTarget !== `book|${restaurantId}`;
    this.lastOpenTarget = `book|${restaurantId}`;

    const { html, activeDishId } = renderBookMode(
      restaurantId,
      unlocked,
      kitchenItems,
      selectedDishId,
      restaurantDisplayName
    );
    if (activeDishId && this.bookState) {
      this.bookState.selectedDishId = activeDishId;
    }

    this.anchor.classList.remove('hidden');
    this.anchor.innerHTML = `<div class="recipe-guide-card${shouldAnimate ? ' rg-enter' : ''}">${html}</div>`;
    hydrateRecipeGuideCanvases(this.anchor);

    const card = this.anchor.querySelector('.recipe-guide-card');
    card?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });

    this.anchor.querySelectorAll<HTMLElement>('[data-rg-dish]').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => e.stopPropagation());
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!this.bookState) return;
        this.bookState.selectedDishId = btn.dataset.rgDish as ItemId;
        this.lastRenderKey = '';
        this.renderBook(kitchenItems);
      });
    });

    const closeBtn = this.anchor.querySelector('#rg-close-btn');
    closeBtn?.addEventListener('pointerdown', (e) => e.stopPropagation());
    closeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeBook();
      this.onClose();
    });
  }

  public render(
    guide: SelectedGuideInfo | null,
    holding: ItemId[],
    kitchenItems: ItemId[]
  ): void {
    if (!this.anchor) return;

    // Independent Recipe Book NEVER auto-closes when a customer leaves or loses patience.
    // If the player explicitly taps a customer's "?" bubble while the Book is open,
    // sync the Book's active dish to that customer's order.
    if (this.bookState !== null) {
      if (guide) {
        const guideKey = `${guide.customerId}|${guide.order}`;
        if (guideKey !== this.lastSyncedGuideKey) {
          this.lastSyncedGuideKey = guideKey;
          this.bookState.selectedDishId = guide.order;
        }
      } else {
        this.lastSyncedGuideKey = '';
      }
      this.renderBook(kitchenItems);
      return;
    }

    if (!guide) {
      if (this.lastRenderKey !== '') {
        this.hide();
      }
      return;
    }

    const hasDishInHand = holding.includes(guide.order);
    const renderKey = `${guide.customerId}|${guide.order}|${hasDishInHand ? 1 : 0}|${kitchenItems.join(',')}`;
    if (renderKey === this.lastRenderKey) return;
    this.lastRenderKey = renderKey;

    const openTarget = `${guide.customerId}|${guide.order}`;
    const shouldAnimate = openTarget !== this.lastOpenTarget;
    this.lastOpenTarget = openTarget;

    const plan = resolveRecipePlan(guide.order, kitchenItems);
    const { ingredientsHtml, stepsHtml } = buildPlanSectionsHtml(plan);

    const readyBannerHtml = hasDishInHand
      ? `<div class="rg-ready-banner">✅ Prato pronto! Toque na mesa de ${escapeHtml(guide.customerName)} para servir!</div>`
      : '';

    this.anchor.classList.remove('hidden');
    this.anchor.innerHTML = `
      <div class="recipe-guide-card${shouldAnimate ? ' rg-enter' : ''}">
        <div class="rg-inner">
          <div class="rg-header">
            <div class="rg-dish-medallion">
              ${renderItemVisualHtml(plan.dishId, plan.dishName, plan.dishSpriteKey, 36)}
            </div>
            <div class="rg-title-wrap">
              <div class="rg-dish-name">${escapeHtml(plan.dishName)}</div>
              <div class="rg-customer-sub">
                <img class="rg-customer-avatar" src="./assets/sprites/animals/${escapeHtml(guide.animalId)}.png" alt="" />
                <span>Pedido de ${escapeHtml(guide.customerName)}</span>
              </div>
            </div>
            <button type="button" class="rg-close-btn" id="rg-close-btn" aria-label="Fechar guia da receita" title="Fechar">✕</button>
          </div>
          <div class="rg-body">
            ${readyBannerHtml}
            <div class="rg-section">
              <div class="rg-section-title">Ingredientes necessários</div>
              <div class="rg-ingredients-row">${ingredientsHtml}</div>
            </div>
            <div class="rg-section">
              <div class="rg-section-title">Como fazer (passo a passo)</div>
              <ol class="rg-steps-list">${stepsHtml}</ol>
            </div>
          </div>
        </div>
      </div>
    `;

    hydrateRecipeGuideCanvases(this.anchor);

    const card = this.anchor.querySelector('.recipe-guide-card');
    card?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });

    const closeBtn = this.anchor.querySelector('#rg-close-btn');
    closeBtn?.addEventListener('pointerdown', (e) => e.stopPropagation());
    closeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onClose();
    });
  }
}

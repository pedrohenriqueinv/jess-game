import { drawItemIcon } from '../../art/vectorSprites';
import { audio } from '../../core/audio';
import { getRestaurantDay } from '../../core/save';
import { ItemId, RestaurantId, SaveData } from '../../core/types';
import { CUSTOMERS } from '../../data/customers';
import { INGREDIENTS } from '../../data/ingredients';
import { RECIPES } from '../../data/recipes';
import { getRestaurantDisplayName, RESTAURANT_ORDER, RESTAURANTS } from '../../data/restaurants';
import { COIN_GAIN_MULTIPLIER } from '../../engine/economy';
import { escapeHtml, resolveRecipeBaseIngredients, RESTAURANT_ICONS } from './shared';

interface MasteryStatus {
  tier: 'none' | 'bronze' | 'silver' | 'gold';
  badgeText: string;
  bonusPct: number;
  bronzeTarget: number;
  silverTarget: number;
  goldTarget: number;
  progressPct: number;
  progressLabel: string;
}

function getMasteryStatus(count: number, masteryTarget: number): MasteryStatus {
  const bronzeTarget = 3;
  const silverTarget = Math.max(bronzeTarget + 1, masteryTarget);
  const goldTarget = Math.max(silverTarget + 1, masteryTarget * 2);

  if (count >= goldTarget) {
    return {
      tier: 'gold',
      badgeText: '🥇 Ouro (+25%)',
      bonusPct: 25,
      bronzeTarget,
      silverTarget,
      goldTarget,
      progressPct: 100,
      progressLabel: `🥇 Maestria Máxima (+25%) · ${count} servidos`
    };
  }
  if (count >= silverTarget) {
    const pct = Math.min(100, Math.round((count / goldTarget) * 100));
    return {
      tier: 'silver',
      badgeText: '🥈 Prata (+16%)',
      bonusPct: 16,
      bronzeTarget,
      silverTarget,
      goldTarget,
      progressPct: pct,
      progressLabel: `Próx.: 🥇 Ouro (+25%) · ${count}/${goldTarget}`
    };
  }
  if (count >= bronzeTarget) {
    const pct = Math.min(100, Math.round((count / silverTarget) * 100));
    return {
      tier: 'bronze',
      badgeText: '🥉 Bronze (+8%)',
      bonusPct: 8,
      bronzeTarget,
      silverTarget,
      goldTarget,
      progressPct: pct,
      progressLabel: `Próx.: 🥈 Prata (+16%) · ${count}/${silverTarget}`
    };
  }
  const pct = Math.min(100, Math.round((count / bronzeTarget) * 100));
  return {
    tier: 'none',
    badgeText: '',
    bonusPct: 0,
    bronzeTarget,
    silverTarget,
    goldTarget,
    progressPct: pct,
    progressLabel: `Próx.: 🥉 Bronze (+8%) · ${count}/${bronzeTarget}`
  };
}

function renderBookVisualHtml(
  itemId: ItemId,
  label: string,
  spriteKey: string | undefined,
  kind: 'dish' | 'ing'
): string {
  if (spriteKey) {
    if (kind === 'dish') {
      return `<img class="card-art recipe-art" src="./assets/sprites/foods/${escapeHtml(spriteKey)}.png" alt="${escapeHtml(label)}"/>`;
    }
    return `<img class="recipe-ing-img" src="./assets/sprites/foods/${escapeHtml(spriteKey)}.png" alt="" />`;
  }
  const px = kind === 'dish' ? 104 : 40;
  const cls = kind === 'dish' ? 'recipe-art-canvas' : 'recipe-ing-canvas';
  return `<canvas class="${cls}" data-book-item="${escapeHtml(itemId)}" width="${px}" height="${px}" aria-label="${escapeHtml(label)}"></canvas>`;
}

function hydrateBookCanvases(container: HTMLElement): void {
  container.querySelectorAll<HTMLCanvasElement>('canvas[data-book-item]').forEach((cv) => {
    const itemId = cv.dataset.bookItem as ItemId | undefined;
    if (!itemId) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    drawItemIcon(ctx, itemId, cv.width / 2, cv.height / 2, cv.width * 0.8);
  });
}

export function renderBookTab(
  body: HTMLElement,
  save: SaveData,
  bookRestaurant: RestaurantId | null,
  setBookRestaurant: (rid: RestaurantId) => void,
  refresh: () => void
): void {
  const coinImg = `<img class="inline-coin" src="./assets/sprites/ui/ui_coin.png" alt="moedas"/>`;
  const unlockedRests = RESTAURANT_ORDER.filter((rid) => save.unlockedRestaurants.includes(rid));
  const selectedRestId: RestaurantId =
    bookRestaurant && unlockedRests.includes(bookRestaurant)
      ? bookRestaurant
      : save.currentRestaurant;
  const rest = RESTAURANTS[selectedRestId];
  const restDisplayName = getRestaurantDisplayName(selectedRestId, save);
  const restDay = getRestaurantDay(save, selectedRestId);

  body.innerHTML = `
    <div class="section-summary-bar">
      <h3 class="font-title">📖 Livro de Receitas — ${escapeHtml(restDisplayName)}</h3>
      <span class="collection-pill">🍽️ ${rest.recipes.length} receitas</span>
    </div>
    <div class="filter-pills-row book-rest-pills" role="group" aria-label="Filtrar cardápio por restaurante">
      ${unlockedRests
        .map((rid) => {
          const isSelected = rid === selectedRestId;
          return `<button type="button" class="filter-pill ${isSelected ? 'active' : ''}" data-bookrest="${rid}" aria-pressed="${isSelected}">${RESTAURANT_ICONS[rid]} ${escapeHtml(getRestaurantDisplayName(rid, save))}</button>`;
        })
        .join('')}
    </div>
    <div class="grid-cards" style="margin-bottom:16px">
      ${rest.recipes
        .map((rid) => {
          const rec = RECIPES[rid];
          if (!rec) return '';
          const count = save.recipeCounts[rid] || 0;
          const mastery = getMasteryStatus(count, rec.masteryTarget);
          const mastered = mastery.tier === 'silver' || mastery.tier === 'gold';
          const unlockedToday = rec.unlockDay <= restDay;
          const sprite = INGREDIENTS[rid]?.spriteKey;
          const baseIngredients = resolveRecipeBaseIngredients(rid, rest.pantryItems);
          const effectivePrice = Math.max(
            1,
            Math.round(rec.price * rest.baseIncomeMultiplier * COIN_GAIN_MULTIPLIER)
          );

          return `
            <div class="parchment-card recipe-card ${mastery.tier === 'gold' ? 'selected recipe-gold' : mastered ? 'selected' : ''}">
              <div class="recipe-card-top">
                ${renderBookVisualHtml(rid, rec.name, sprite, 'dish')}
                <div class="recipe-head-meta">
                  <strong class="font-title">${escapeHtml(rec.name)}</strong>
                  <div class="recipe-price-row">
                    <span class="ach-reward-pill">${effectivePrice} ${coinImg}</span>
                    <span class="ach-reward-pill ach-reward-rep">+${rec.rep}⭐</span>
                    ${
                      mastery.badgeText
                        ? `<span class="mastery-badge tier-${mastery.tier}">${mastery.badgeText}</span>`
                        : ''
                    }
                    ${!unlockedToday ? `<span class="recipe-day-tag">Dia ${rec.unlockDay}+</span>` : ''}
                  </div>
                </div>
              </div>
              <div class="recipe-ing-row" aria-label="Ingredientes necessários">
                ${baseIngredients
                  .map(({ itemId, count: qty }) => {
                    const ing = INGREDIENTS[itemId];
                    const ingName = ing?.name || String(itemId);
                    const ingSprite = ing?.spriteKey;
                    return `
                      <span class="recipe-ing-chip">
                        ${renderBookVisualHtml(itemId, ingName, ingSprite, 'ing')}
                        <span>${qty > 1 ? `${qty}x ` : ''}${escapeHtml(ingName)}</span>
                      </span>
                    `;
                  })
                  .join('')}
              </div>
              <div class="recipe-steps-row" aria-label="Modo de preparo">
                ${rec.stepsSummary
                  .map(
                    (step, idx) =>
                      `<span class="recipe-step-badge"><span class="recipe-step-num">${idx + 1}</span>${escapeHtml(step)}</span>`
                  )
                  .join('')}
              </div>
              <div class="recipe-mastery-box">
                <div class="recipe-mastery-tiers" aria-label="Níveis de maestria">
                  <span class="mastery-tier-pill tier-bronze ${count >= mastery.bronzeTarget ? 'is-earned' : ''}">🥉 ${mastery.bronzeTarget} · +8%</span>
                  <span class="mastery-tier-pill tier-silver ${count >= mastery.silverTarget ? 'is-earned' : ''}">🥈 ${mastery.silverTarget} · +16%</span>
                  <span class="mastery-tier-pill tier-gold ${count >= mastery.goldTarget ? 'is-earned' : ''}">🥇 ${mastery.goldTarget} · +25%</span>
                </div>
                <div class="ach-progress-track ach-progress-track-sm">
                  <div class="ach-progress-fill ${mastery.tier === 'gold' ? 'done mastery-fill-gold' : mastered ? 'done' : ''}" style="width:${mastery.progressPct}%"></div>
                </div>
                <small class="recipe-mastery-label">${escapeHtml(mastery.progressLabel)}</small>
              </div>
              ${mastered ? `<em class="recipe-mastery-fact">💡 ${escapeHtml(rec.masteryFact)}</em>` : ''}
            </div>
          `;
        })
        .join('')}
    </div>
    <div class="section-summary-bar" style="margin-top:4px">
      <h3 class="font-title">🐾 Álbum dos Clientes Bichinhos</h3>
      <span class="collection-pill">💖 ${CUSTOMERS.length} amigos</span>
    </div>
    <div class="grid-cards">
      ${CUSTOMERS.map((c) => {
        const cp = save.customerProgress[c.id] || { visits: 0, chapter: 0 };
        const nextChap = cp.chapter < 3 ? c.chapters[cp.chapter as 0 | 1 | 2] : null;
        const favDishName = INGREDIENTS[c.favoriteDish]?.name || RECIPES[c.favoriteDish]?.name || c.favoriteDish;
        const extra = c as typeof c & { funFact?: string; favoriteQuote?: string };
        return `
          <div class="parchment-card customer-card ${cp.chapter >= 3 ? 'selected' : ''}">
            <img class="card-art" src="./assets/sprites/animals/${c.id}.png" alt="${escapeHtml(c.name)}"/>
            <strong class="font-title">${escapeHtml(c.name)} <small>(${escapeHtml(c.species)})</small></strong>
            <span class="customer-fav-pill">🍽️ Favorito: ${escapeHtml(favDishName)}</span>
            <span style="font-size:11.5px;line-height:1.35">${escapeHtml(c.personality)}</span>
            ${extra.favoriteQuote ? `<blockquote class="customer-quote">“${escapeHtml(extra.favoriteQuote)}”</blockquote>` : ''}
            ${extra.funFact ? `<div class="customer-funfact">💡 ${escapeHtml(extra.funFact)}</div>` : ''}
            <div class="customer-footer-meta">
              <div class="chapter-dots" aria-label="Capítulos concluídos: ${cp.chapter} de 3">
                ${[1, 2, 3]
                  .map((n) => `<span class="chapter-dot ${cp.chapter >= n ? 'filled' : ''}">${cp.chapter >= n ? '❤️' : '🤍'}</span>`)
                  .join('')}
              </div>
              <small style="font-size:11px;font-weight:800">Visitas: ${cp.visits} • Cap. ${cp.chapter}/3</small>
              ${
                nextChap
                  ? `<small style="font-size:10.5px;color:#9A3412">Próx. cap. (${nextChap.thresholdVisits} visitas): ${escapeHtml(nextChap.rewardLabel)}</small>`
                  : `<span class="coin-badge" style="background:#D1FAE5;font-size:11px">💖 Amizade Completa!</span>`
              }
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  hydrateBookCanvases(body);

  body.querySelectorAll('[data-bookrest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.tap();
      setBookRestaurant((btn as HTMLElement).dataset.bookrest as RestaurantId);
      refresh();
    });
  });
}

import { audio } from '../../core/audio';
import { persistSave } from '../../core/save';
import { DailyCardId, DifficultyMode, ItemId, SaveData, ShiftMode } from '../../core/types';
import { getDailyCardChoices } from '../../data/dailyCards';
import { INGREDIENTS } from '../../data/ingredients';
import { getUnlockedRecipesForDay, PREP_CONVERSIONS } from '../../data/recipes';
import { getRestaurantDisplayName, RESTAURANTS } from '../../data/restaurants';
import { isEndlessUnlocked } from '../../engine/economy';
import { buildForecast } from '../../engine/gameEngine';
import { escapeHtml } from './shared';

export function renderOpenDayTab(
  body: HTMLElement,
  save: SaveData,
  refresh: () => void
): void {
  const rest = RESTAURANTS[save.currentRestaurant];
  const endlessUnlocked = isEndlessUnlocked(save, rest.id);
  if (!endlessUnlocked && save.selectedShiftMode === 'endless') {
    save.selectedShiftMode = 'normal';
    persistSave(save);
  }
  const activeShiftMode: ShiftMode = endlessUnlocked ? save.selectedShiftMode || 'normal' : 'normal';
  const fc = buildForecast(save, activeShiftMode);
  const restDisplayName = getRestaurantDisplayName(rest.id, save);
  const networkName = (save.restaurantName || '').trim() || RESTAURANTS.diner.name;
  const featIng = INGREDIENTS[fc.featuredDish];
  const unlocked = getUnlockedRecipesForDay(rest.id, fc.dayNumber);
  const cardChoices = getDailyCardChoices(rest.id, fc.dayNumber);
  if (save.activeDailyCard && !cardChoices.some((c) => c.id === save.activeDailyCard)) {
    save.activeDailyCard = null;
    persistSave(save);
  }
  const selectedCard = cardChoices.find((c) => c.id === save.activeDailyCard) ?? null;
  const streak = save.perfectStreak || 0;

  // Filter Mila's dropdown strictly to preparable items for the active restaurant
  const preparableItems = rest.pantryItems.filter((p) => Boolean(PREP_CONVERSIONS[p.itemId]));
  if (
    save.staff.helper.hired &&
    preparableItems.length > 0 &&
    !preparableItems.some((p) => p.itemId === save.helperIngredient)
  ) {
    save.helperIngredient = preparableItems[0].itemId;
    persistSave(save);
  }

  const diffMeta: { id: DifficultyMode; label: string; hint: string }[] = [
    { id: 'cozy', label: '🌸 Aconchego', hint: 'Ultra tranquilo: paciência máxima, preparo ágil e quase sem risco de queimar.' },
    { id: 'normal', label: '🔥 Clássico', hint: 'Ritmo suave e aconchegante: clientes bem pacientes e fogo tolerante.' },
    { id: 'hard', label: '⚡ Correria', hint: 'Paciência menor, cozinha mais rápida, +15% moedas e +30% gorjetas.' },
    { id: 'extreme', label: '👑 Chef Master', hint: 'Pico duplo, VIPs 3x e 2º pedido em mesa — +45% moedas e +60% gorjetas!' }
  ];
  const activeDiff = diffMeta.find((d) => d.id === save.difficultyMode) ?? diffMeta[1];

  const coinImg = `<img class="inline-coin" src="./assets/sprites/ui/ui_coin.png" alt="moedas"/>`;
  body.innerHTML = `
    <div class="open-day-grid">
      <div class="parchment-card" style="align-items:stretch;text-align:left">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
          <div>
            <h3 class="font-title">${
              fc.shiftMode === 'endless' ? `Noite de Correria — Dia ${fc.dayNumber}` : `Previsão do Dia ${fc.dayNumber}`
            }</h3>
            <small style="font-size:11px;font-weight:800;color:#6A3516">🏪 ${escapeHtml(restDisplayName)} • Rede ${escapeHtml(networkName)}</small>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            ${
              fc.shiftMode === 'endless'
                ? `<span class="coin-badge summary-endless-badge">🌙 Infinito · 3❤️</span>`
                : ''
            }
            ${
              streak >= 1
                ? `<span class="streak-badge" title="Sequência de dias perfeitos">🔥 ${streak} ${streak === 1 ? 'dia perfeito' : 'dias perfeitos'}</span>`
                : ''
            }
            ${fc.isFestival ? `<span class="coin-badge" style="background:#FEF08A">🏮 ${escapeHtml(fc.festivalName || '')}</span>` : ''}
          </div>
        </div>
        ${
          fc.shiftEvent !== 'none' && fc.shiftEventTitle
            ? `<div class="event-banner">
                 <strong>${escapeHtml(fc.shiftEventTitle)}</strong>
                 ${fc.shiftEventDescription ? `<span> — ${escapeHtml(fc.shiftEventDescription)}</span>` : ''}
               </div>`
            : ''
        }
        <div style="font-size:13px;font-weight:700;display:flex;flex-direction:column;gap:3px">
          <div>🐾 ${
            fc.shiftMode === 'endless'
              ? 'Clientes: <strong>Ondas infinitas (3 vidas ❤️)</strong>'
              : `Clientes esperados: <strong>~${fc.expectedCustomers}</strong>`
          }</div>
          <div>🍽️ Prato destaque: <strong>${escapeHtml(featIng?.name || fc.featuredDish)}</strong>${
            fc.featuredBonusActive
              ? ` <span class="featured-bonus-badge">⭐ Especial da Casa (+25%)</span>`
              : ''
          }</div>
          <div>📋 Cardápio de hoje: ${unlocked.map((r) => escapeHtml(r.name)).join(', ')}</div>
          ${
            fc.networkPrestigePct > 0
              ? `<div class="network-prestige-line">🌐 Prestígio da Rede: +${fc.networkPrestigePct}% moedas</div>`
              : ''
          }
        </div>
        <div style="background:#FEF3C7;border:2px solid #F59E0B;border-radius:10px;padding:8px;font-size:12px;font-weight:800">
          🎯 Desafio Opcional: ${escapeHtml(fc.challenge.title)} — ${escapeHtml(fc.challenge.description)} (+${fc.challenge.bonusCoins}${coinImg} / +${fc.challenge.bonusRep}⭐)
        </div>
        ${
          save.pinnedGoal
            ? `<div style="background:#E0F2FE;border:2px solid #38BDF8;border-radius:10px;padding:7px;font-size:12px;font-weight:800">
                📌 Meta fixada: ${escapeHtml(save.pinnedGoal.label)} (${save.coins}/${save.pinnedGoal.targetCoins}${coinImg})
               </div>`
            : ''
        }
      </div>
      <div class="parchment-card" style="align-items:stretch;text-align:left">
        <h3 class="font-title">Estilo de Partida</h3>
        <div class="difficulty-grid">
          <button type="button" class="tab-pill ${save.controlMode === 'walk' ? 'active' : ''}" id="open-walk">👟 Andar Rápido</button>
          <button type="button" class="tab-pill ${save.controlMode === 'teleport' ? 'active' : ''}" id="open-tele">⚡ Teleporte</button>
        </div>
        <div class="difficulty-grid">
          ${diffMeta
            .map(
              (d) =>
                `<button type="button" class="tab-pill ${save.difficultyMode === d.id ? 'active' : ''}" data-open-diff="${d.id}">${d.label}</button>`
            )
            .join('')}
        </div>
        <small style="font-size:11.5px;font-weight:700;color:#6A3516">${escapeHtml(activeDiff.hint)}</small>
        <div class="shift-mode-section">
          <span class="shift-mode-label">Modo do Turno</span>
          <div class="shift-mode-grid" role="group" aria-label="Modo do turno">
            <button
              type="button"
              id="open-mode-normal"
              class="shift-mode-btn ${activeShiftMode === 'normal' ? 'active' : ''}"
              data-shift-mode="normal"
              aria-pressed="${activeShiftMode === 'normal'}"
            >
              <span>☀️ Expediente Normal</span>
              <span class="shift-mode-sub">Turno clássico com metas</span>
            </button>
            <button
              type="button"
              id="open-mode-endless"
              class="shift-mode-btn is-endless ${activeShiftMode === 'endless' ? 'active' : ''}"
              data-shift-mode="endless"
              aria-pressed="${activeShiftMode === 'endless'}"
              ${endlessUnlocked ? '' : 'disabled'}
              title="${endlessUnlocked ? 'Ondas infinitas com 3 vidas e multiplicador crescente' : 'Libera após 2 dias aqui'}"
            >
              <span>🌙 Noite de Correria</span>
              <span class="shift-mode-sub">${endlessUnlocked ? 'Infinito · 3❤️ · ondas' : '🔒 Libera após 2 dias aqui'}</span>
            </button>
          </div>
        </div>
        ${
          save.staff.helper.hired && preparableItems.length > 0
            ? `<label class="ui-field-label" style="margin-top:2px">🐰 Ingrediente da Mila (Ajudante):
                <select id="helper-sel" class="ui-select">
                  ${preparableItems
                    .map(
                      (p) =>
                        `<option value="${p.itemId}" ${save.helperIngredient === p.itemId ? 'selected' : ''}>${escapeHtml(p.label)}</option>`
                    )
                    .join('')}
                </select>
              </label>`
            : ''
        }
      </div>
    </div>
    <div class="parchment-card daily-cards-strip">
      <div class="daily-cards-header">
        <strong class="font-title">🎴 Carta do Dia (Opcional)</strong>
        <span class="daily-cards-status">${
          selectedCard
            ? `Ativa: ${selectedCard.icon} ${escapeHtml(selectedCard.title)} • toque para desmarcar`
            : 'Escolha 1 efeito especial para hoje'
        }</span>
      </div>
      <div class="daily-cards-row">
        ${cardChoices
          .map((card) => {
            const isSelected = save.activeDailyCard === card.id;
            return `
              <button
                type="button"
                class="daily-card-btn${isSelected ? ' selected' : ''}"
                data-daily-card="${card.id}"
                aria-pressed="${isSelected}"
              >
                <span class="daily-card-head">
                  <span class="daily-card-ico" aria-hidden="true">${card.icon}</span>
                  <span class="daily-card-title">${escapeHtml(card.title)}</span>
                </span>
                <span class="daily-card-bonus">✦ ${escapeHtml(card.bonusText)}</span>
                <span class="daily-card-tradeoff">⚖️ ${escapeHtml(card.tradeoffText)}</span>
              </button>
            `;
          })
          .join('')}
      </div>
    </div>
  `;

  body.querySelector('#open-walk')?.addEventListener('click', () => {
    audio.tap();
    save.controlMode = 'walk';
    persistSave(save);
    refresh();
  });
  body.querySelector('#open-tele')?.addEventListener('click', () => {
    audio.tap();
    save.controlMode = 'teleport';
    persistSave(save);
    refresh();
  });
  body.querySelectorAll('[data-open-diff]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.tap();
      save.difficultyMode = (btn as HTMLElement).dataset.openDiff as DifficultyMode;
      persistSave(save);
      refresh();
    });
  });
  body.querySelectorAll('[data-shift-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = (btn as HTMLElement).dataset.shiftMode as ShiftMode;
      if (mode === 'endless' && !endlessUnlocked) return;
      audio.tap();
      save.selectedShiftMode = mode;
      persistSave(save);
      refresh();
    });
  });
  body.querySelectorAll('[data-daily-card]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.tap();
      const cardId = (btn as HTMLElement).dataset.dailyCard as DailyCardId;
      save.activeDailyCard = save.activeDailyCard === cardId ? null : cardId;
      persistSave(save);
      refresh();
    });
  });
  body.querySelector('#helper-sel')?.addEventListener('change', (e) => {
    save.helperIngredient = (e.target as HTMLSelectElement).value as ItemId;
    persistSave(save);
  });
}

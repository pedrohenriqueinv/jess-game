import { audio } from '../../core/audio';
import { getRestaurantDay, persistSave } from '../../core/save';
import { RestaurantId, SaveData } from '../../core/types';
import { getRestaurantDisplayName, RESTAURANT_ORDER, RESTAURANTS } from '../../data/restaurants';
import { escapeHtml } from './shared';

export function renderMapTab(
  body: HTMLElement,
  save: SaveData,
  refresh: () => void
): void {
  const coinImg = `<img class="inline-coin" src="./assets/sprites/ui/ui_coin.png" alt="moedas"/>`;
  body.innerHTML = `
    <div class="town-map-wrap">
      <img class="map-bg" src="./assets/backgrounds/town_map.jpg" alt="Mapa da Cidade" />
      ${RESTAURANT_ORDER.map((rid) => {
        const r = RESTAURANTS[rid];
        const displayName = getRestaurantDisplayName(rid, save);
        const unlocked = save.unlockedRestaurants.includes(rid);
        const isCur = save.currentRestaurant === rid;
        return `
          <button type="button" class="map-pin ${isCur ? 'active' : ''} ${unlocked ? '' : 'locked'}"
            style="left:clamp(58px, ${r.mapPin.xPct}%, calc(100% - 58px));top:clamp(24px, ${r.mapPin.yPct}%, calc(100% - 24px))"
            data-pinrest="${rid}"
            aria-label="${escapeHtml(displayName)} (${unlocked ? (isCur ? 'ativo' : 'desbloqueado') : 'bloqueado'})">
            ${unlocked ? (isCur ? '📍' : '🏠') : '🔒'} ${escapeHtml(displayName.split(' ')[0])}
          </button>
        `;
      }).join('')}
    </div>
    <div class="grid-cards grid-cards-wide">
      ${RESTAURANT_ORDER.map((rid) => {
        const r = RESTAURANTS[rid];
        const displayName = getRestaurantDisplayName(rid, save);
        const unlocked = save.unlockedRestaurants.includes(rid);
        const isCur = save.currentRestaurant === rid;
        const canBuy = save.coins >= r.unlockCoins && save.reputation >= r.unlockRep;
        return `
          <div class="parchment-card ${isCur ? 'selected' : ''}" id="rest-card-${rid}">
            <strong class="font-title">${escapeHtml(displayName)}</strong>
            <span style="font-size:12px">${escapeHtml(r.subtitle)}</span>
            <small style="font-size:11px;color:#6A3516">✨ ${escapeHtml(r.mechanicSummary)}</small>
            <small style="font-size:11px;font-weight:800">Renda: x${r.baseIncomeMultiplier.toFixed(1)} | Dia ${getRestaurantDay(save, rid)}</small>
            ${
              unlocked
                ? `<button type="button" class="btn-wood" style="margin-top:auto" data-switchrest="${rid}" ${isCur ? 'disabled' : ''}>${isCur ? 'Ativo agora ✓' : 'Ir para este'}</button>`
                : `<button type="button" class="btn-green" style="margin-top:auto" data-buyrest="${rid}" ${canBuy ? '' : 'disabled'}>
                     Abrir: ${r.unlockCoins} ${coinImg} + ${r.unlockRep}⭐
                   </button>`
            }
          </div>
        `;
      }).join('')}
    </div>
  `;

  const handlePick = (rid: RestaurantId) => {
    if (save.unlockedRestaurants.includes(rid)) {
      save.currentRestaurant = rid;
      audio.setMusicTheme(rid);
      audio.tap();
      persistSave(save);
      refresh();
    } else {
      audio.tap();
      const card = body.querySelector(`#rest-card-${rid}`) as HTMLElement | null;
      if (card) {
        body.scrollTo({ top: Math.max(0, card.offsetTop - 12), behavior: 'smooth' });
        card.classList.add('card-flash');
        window.setTimeout(() => card.classList.remove('card-flash'), 900);
      }
    }
  };

  body.querySelectorAll('[data-pinrest]').forEach((b) => {
    b.addEventListener('click', () => handlePick((b as HTMLElement).dataset.pinrest as RestaurantId));
  });
  body.querySelectorAll('[data-switchrest]').forEach((b) => {
    b.addEventListener('click', () => handlePick((b as HTMLElement).dataset.switchrest as RestaurantId));
  });
  body.querySelectorAll('[data-buyrest]').forEach((b) => {
    b.addEventListener('click', () => {
      const rid = (b as HTMLElement).dataset.buyrest as RestaurantId;
      const r = RESTAURANTS[rid];
      if (save.coins < r.unlockCoins || save.reputation < r.unlockRep) return;
      save.coins -= r.unlockCoins;
      if (!save.unlockedRestaurants.includes(rid)) save.unlockedRestaurants.push(rid);
      save.currentRestaurant = rid;
      audio.setMusicTheme(rid);
      audio.victory();
      persistSave(save);
      refresh();
    });
  });
}

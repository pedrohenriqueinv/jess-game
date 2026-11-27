import { audio } from '../../core/audio';
import { persistSave } from '../../core/save';
import { SaveData } from '../../core/types';
import { ACHIEVEMENTS } from '../../data/achievements';
import { escapeHtml } from './shared';

export function getUnclaimedAchievementCount(save: SaveData): number {
  const claimed = Array.isArray(save.claimedAchievements) ? save.claimedAchievements : [];
  let count = 0;
  for (const ach of ACHIEVEMENTS) {
    if (!claimed.includes(ach.id) && ach.getProgress(save) >= ach.target) {
      count++;
    }
  }
  return count;
}

export function renderAchievementsTab(
  body: HTMLElement,
  save: SaveData,
  refresh: () => void
): void {
  if (!Array.isArray(save.claimedAchievements)) {
    save.claimedAchievements = [];
  }
  const claimed = save.claimedAchievements;
  const coinImg = `<img class="inline-coin" src="./assets/sprites/ui/ui_coin.png" alt="moedas"/>`;

  const rec = save.records || {
    bestCombo: 0,
    bestDayCoins: 0,
    bestDishesInDay: 0,
    bestEndlessDishes: 0,
    bestEndlessScore: 0,
    bestByRestaurant: {}
  };

  const items = ACHIEVEMENTS.map((ach, index) => {
    const rawProgress = Math.max(0, ach.getProgress(save));
    const clamped = Math.min(rawProgress, ach.target);
    const isClaimed = claimed.includes(ach.id);
    const isCompleted = isClaimed || rawProgress >= ach.target;
    const canClaim = !isClaimed && rawProgress >= ach.target;
    const pct = ach.target > 0 ? Math.min(100, Math.round((clamped / ach.target) * 100)) : 100;
    const rank = canClaim ? 0 : !isClaimed ? 1 : 2;
    return { ach, index, clamped, isClaimed, isCompleted, canClaim, pct, rank };
  });

  const completedCount = items.filter((i) => i.isCompleted).length;
  const claimedCount = items.filter((i) => i.isClaimed).length;
  const unclaimedCount = items.filter((i) => i.canClaim).length;

  const sorted = [...items].sort((a, b) => a.rank - b.rank || a.index - b.index);

  body.innerHTML = `
    <div class="records-panel" aria-label="Seus recordes pessoais">
      <div class="records-panel-title font-title">🏆 Seus Recordes</div>
      <div class="records-grid">
        <div class="record-tile">
          <span class="record-val">${rec.bestCombo > 0 ? `🔥 x${rec.bestCombo}` : '🔥 0'}</span>
          <span class="record-label">Melhor Combo</span>
        </div>
        <div class="record-tile">
          <span class="record-val">${rec.bestDayCoins} ${coinImg}</span>
          <span class="record-label">Maior Faturamento/Dia</span>
        </div>
        <div class="record-tile">
          <span class="record-val">🍽️ ${rec.bestDishesInDay}</span>
          <span class="record-label">Mais Pratos/Dia</span>
        </div>
        <div class="record-tile" title="${rec.bestEndlessScore > 0 ? `Melhor pontuação: ${rec.bestEndlessScore} moedas` : 'Jogue a Noite de Correria para marcar seu recorde'}">
          <span class="record-val">🌙 ${rec.bestEndlessDishes > 0 ? `${rec.bestEndlessDishes}` : '—'}</span>
          <span class="record-label">Melhor Noite de Correria</span>
        </div>
      </div>
    </div>
    <div class="section-summary-bar">
      <div class="section-summary-title font-title">🏅 Conquistas: ${completedCount}/${ACHIEVEMENTS.length} concluídas</div>
      ${
        unclaimedCount > 0
          ? `<span class="ach-ready-pill">🎁 ${unclaimedCount} pronta${unclaimedCount > 1 ? 's' : ''} para resgatar!</span>`
          : `<span class="collection-pill">✅ Resgatadas: ${claimedCount}/${ACHIEVEMENTS.length}</span>`
      }
    </div>
    <div class="ach-grid">
      ${sorted
        .map(({ ach, clamped, isClaimed, canClaim, pct }) => {
          const cardClass = canClaim ? 'ach-claimable' : isClaimed ? 'ach-claimed' : '';
          return `
            <div class="parchment-card ach-card ${cardClass}">
              <div class="ach-top">
                <div class="ach-icon" aria-hidden="true">${escapeHtml(ach.icon)}</div>
                <div class="ach-info">
                  <strong class="font-title ach-title">${escapeHtml(ach.title)}</strong>
                  <span class="ach-desc">${escapeHtml(ach.description)}</span>
                </div>
              </div>
              <div class="ach-progress-wrap">
                <div class="ach-progress-track">
                  <div class="ach-progress-fill ${canClaim || isClaimed ? 'done' : ''}" style="width:${isClaimed ? 100 : pct}%"></div>
                </div>
                <span class="ach-progress-text">${isClaimed ? ach.target : clamped}/${ach.target}</span>
              </div>
              <div class="ach-footer">
                <div class="ach-reward-row">
                  <span class="ach-reward-pill">+${ach.rewardCoins} ${coinImg}</span>
                  ${ach.rewardRep ? `<span class="ach-reward-pill ach-reward-rep">+${ach.rewardRep}⭐</span>` : ''}
                </div>
                ${
                  canClaim
                    ? `<button type="button" class="btn-green btn-claim-glow" data-claim-ach="${escapeHtml(ach.id)}">🎁 Resgatar!</button>`
                    : isClaimed
                      ? `<span class="ach-status-claimed">✅ Resgatada</span>`
                      : `<span class="ach-status-progress">${pct}%</span>`
                }
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;

  body.querySelectorAll('[data-claim-ach]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const achId = (btn as HTMLElement).dataset.claimAch!;
      const ach = ACHIEVEMENTS.find((a) => a.id === achId);
      if (!ach) return;
      if (save.claimedAchievements.includes(ach.id)) return;
      if (ach.getProgress(save) < ach.target) return;

      save.coins += ach.rewardCoins;
      if (ach.rewardRep) {
        save.reputation += ach.rewardRep;
      }
      save.claimedAchievements.push(ach.id);
      audio.victory();
      persistSave(save);
      refresh();
    });
  });
}

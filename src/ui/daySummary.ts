import { drawChef } from '../art/chefRenderer';
import { drawPet } from '../art/petRenderer';
import { audio } from '../core/audio';
import { DaySummaryResult, DifficultyMode, SaveData } from '../core/types';
import { getCookingUpgradeInfo } from '../data/upgrades';
import { CUSTOMERS } from '../data/customers';
import { INGREDIENTS } from '../data/ingredients';
import { RECIPES } from '../data/recipes';
import { getRestaurantDisplayName } from '../data/restaurants';
import { buildForecast } from '../engine/gameEngine';

const DIFFICULTY_LABEL: Record<DifficultyMode, string> = {
  cozy: '🌸 Aconchego',
  normal: '🔥 Clássico',
  hard: '⚡ Correria',
  extreme: '👑 Chef Master'
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildTomorrowCliffhanger(save: SaveData, result: DaySummaryResult): string {
  if (result.shiftMode === 'endless') {
    const wave = Math.max(1, result.endlessWave || 1);
    return `🌙 Noite de Correria encerrada na Onda ${wave} — melhore a cozinha e supere seu recorde!`;
  }

  const upgrade = getCookingUpgradeInfo(save.currentRestaurant, save.equipment[save.currentRestaurant]);
  if (result.restaurantId === 'diner' && save.equipment.diner.cookingLevel === 1 && upgrade) {
    const missing = upgrade.cost - save.coins;
    return missing > 0
      ? `Faltam ${missing} moedas para cozinhar dois pedidos ao mesmo tempo.`
      : 'Você já pode instalar a segunda boca do fogão.';
  }

  const nextFc = buildForecast(save, 'normal');
  const isZeroStars = result.stars === 0;

  if (!isZeroStars) {
    if (nextFc.isFestival) {
      return `🏮 Amanhã (Dia ${nextFc.dayNumber}): ${nextFc.festivalName || 'Festival Gastronômico'} — pratos valem +15%!`;
    }
    if (nextFc.shiftEvent !== 'none' && nextFc.shiftEventTitle) {
      return `🌟 Amanhã (Dia ${nextFc.dayNumber}): ${nextFc.shiftEventTitle}!`;
    }
  }

  let closestCustomer: { name: string; remaining: number } | null = null;
  for (const c of CUSTOMERS) {
    const progress = save.customerProgress?.[c.id];
    if (!progress || progress.chapter === 3) continue;
    const nextChapter = c.chapters[progress.chapter];
    if (!nextChapter) continue;
    const remaining = nextChapter.thresholdVisits - progress.visits;
    if (remaining > 0 && remaining <= 2) {
      if (!closestCustomer || remaining < closestCustomer.remaining) {
        closestCustomer = { name: c.name, remaining };
      }
    }
  }
  if (closestCustomer) {
    const visitsText = closestCustomer.remaining === 1 ? '1 visita' : `${closestCustomer.remaining} visitas`;
    return `💖 ${closestCustomer.name} está a ${visitsText} de desbloquear um prêmio!`;
  }

  if (!isZeroStars) {
    const soonRecipe = Object.values(RECIPES).find(
      (r) => r.restaurant === save.currentRestaurant && r.unlockDay === nextFc.dayNumber + 1
    );
    if (soonRecipe) {
      return `📖 Em breve no Dia ${soonRecipe.unlockDay}: nova receita "${soonRecipe.name}"!`;
    }
  }

  const featName = INGREDIENTS[nextFc.featuredDish]?.name || nextFc.featuredDish;
  if (isZeroStars) {
    return `☀️ Próximo turno (Dia ${nextFc.dayNumber}): destaque ${featName} — você consegue!`;
  }
  return `☀️ Amanhã (Dia ${nextFc.dayNumber}): destaque ${featName} (~${nextFc.expectedCustomers} clientes)!`;
}

export class DaySummaryModal {
  private root: HTMLElement;
  private animId: number | null = null;
  private time = 0;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  public open(
    save: SaveData,
    result: DaySummaryResult,
    onContinueToHub: (tab: 'open' | 'upgrades') => void,
    onStartNextDay?: () => void
  ): void {
    this.close();
    const restDisplayName = getRestaurantDisplayName(result.restaurantId, save);
    const safePlayerName = escapeHtml(save.playerName);
    const isEndless = result.shiftMode === 'endless';
    const endlessWave = Math.max(1, result.endlessWave || 1);
    const newRecords = Array.isArray(result.newRecordLabels) ? result.newRecordLabels : [];
    const isZeroStars = result.stars === 0;
    const starsHtml = [1, 2, 3]
      .map((i) => `<span style="opacity:${i <= result.stars ? 1 : 0.25}">⭐</span>`)
      .join('');

    const goal = save.pinnedGoal;
    const goalPct = goal ? Math.min(100, Math.round((save.coins / Math.max(1, goal.targetCoins)) * 100)) : 0;
    const canAffordGoal = Boolean(goal && save.coins >= goal.targetCoins);
    const coinsRemaining = goal ? Math.max(0, goal.targetCoins - save.coins) : 0;
    const streakBonus = result.streakBonus || 0;
    const perfectStreak = result.perfectStreak || 0;
    const perfectCooks = result.perfectCooks || 0;
    const cliffhangerText = buildTomorrowCliffhanger(save, result);

    const coinImg = `<img class="inline-coin" src="./assets/sprites/ui/ui_coin.png" alt="moedas"/>`;
    this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="wood-board wood-board-summary">
          <div class="wood-inner">
            <div class="awning-header">
              ${
                isEndless
                  ? `<span class="coin-badge summary-endless-badge">🌙 Onda ${endlessWave}</span>`
                  : `<span class="coin-badge">Dia ${result.dayNumber}</span>`
              }
              <div class="board-sign">${isEndless ? 'FIM DA NOITE' : 'FIM DO EXPEDIENTE'}</div>
              <span class="coin-badge">${coinImg} ${save.coins}</span>
            </div>
            <div class="hub-body">
              <div class="summary-layout">
                <div class="chef-preview-box">
                  <canvas id="summary-chef-canvas" class="chef-canvas" width="175" height="175"></canvas>
                  <div class="chef-preview-meta">
                    <strong class="font-title">${safePlayerName}</strong>
                    <div class="summary-stars" aria-label="${result.stars} de 3 estrelas">${starsHtml}</div>
                  </div>
                </div>
                <div>
                  ${
                    newRecords.length > 0
                      ? `<div class="summary-new-record-banner" role="status">
                           <span class="new-record-pill">🏆 Novo Recorde!</span>
                           <span>${escapeHtml(newRecords.join(' • '))}</span>
                         </div>`
                      : ''
                  }
                  ${
                    isZeroStars
                      ? `<div class="summary-encourage-banner" role="status">💛 Expediente Difícil — Não desanime, amanhã será incrível!</div>`
                      : ''
                  }
                  ${
                    isEndless
                      ? `<div class="stat-row" style="background:#EDE9FE"><span>🌙 Noite de Correria</span><span>Onda ${endlessWave}</span></div>`
                      : ''
                  }
                  <div class="stat-row"><span>Pedidos Servidos</span><span>${result.dishesServed} <small style="opacity:0.75">(${DIFFICULTY_LABEL[result.difficultyMode]})</small></span></div>
                  <details class="summary-details"><summary>Detalhes do turno</summary>
                  <div class="stat-row"><span>Pratos (${escapeHtml(restDisplayName)})</span><span>+${result.dishCoins} ${coinImg}</span></div>
                  <div class="stat-row"><span>Gorjetas</span><span>+${result.tipCoins} ${coinImg}</span></div>
                  ${result.overtimeDishes > 0 ? `<div class="stat-row" style="background:#F3E8FF"><span>⭐ Pratos Hora Extra</span><span>${result.overtimeDishes} (+25% gorj.)</span></div>` : ''}
                  ${result.vipsServed > 0 ? `<div class="stat-row" style="background:#FEF3C7"><span>👑 VIPs Atendidos</span><span>${result.vipsServed}</span></div>` : ''}
                  ${result.difficultyBonus > 0 ? `<div class="stat-row" style="background:#E0F2FE"><span>🏆 Bônus de Dificuldade</span><span>+${result.difficultyBonus} ${coinImg}</span></div>` : ''}
                  ${result.challengeBonus > 0 ? `<div class="stat-row" style="background:#D1FAE5"><span>🎯 Desafio Concluído!</span><span>+${result.challengeBonus} ${coinImg}</span></div>` : ''}
                  ${streakBonus > 0 ? `<div class="stat-row" style="background:#FFEDD5"><span>🔥 Bônus de Sequência${perfectStreak >= 2 ? ` (${perfectStreak} dias)` : ''}</span><span>+${streakBonus} ${coinImg}</span></div>` : ''}
                  ${perfectCooks > 0 ? `<div class="stat-row" style="background:#FEF9C3"><span>✨ Pontos Perfeitos</span><span>${perfectCooks}</span></div>` : ''}
                  ${result.managerIncome > 0 ? `<div class="stat-row"><span>💼 Renda da Rede (Cora)</span><span>+${result.managerIncome} ${coinImg}</span></div>` : ''}
                  </details>
                  <div class="stat-row total"><span>${isEndless ? 'Total da Noite' : 'Total do Dia'}</span><span>+${result.totalCoinsEarned} ${coinImg} &amp; +${result.repEarned}⭐</span></div>

                  ${
                    goal
                      ? `<div class="summary-goal-box${canAffordGoal ? ' is-ready' : ''}">
                          <div class="summary-goal-head">
                            <span>📌 Meta: ${escapeHtml(goal.label)} (${save.coins}/${goal.targetCoins} ${coinImg})</span>
                            <span class="${canAffordGoal ? 'summary-goal-ready' : 'summary-goal-hint'}">${
                              canAffordGoal
                                ? '🎉 Já dá pra comprar!'
                                : `Faltam só ${coinsRemaining} moedas!`
                            }</span>
                          </div>
                          <div style="height:10px;background:#E5CA9F;border:2px solid #2B1B17;border-radius:999px;overflow:hidden;margin-top:4px">
                            <div style="height:100%;width:${goalPct}%;background:${canAffordGoal ? '#22C55E' : '#3BB54A'}"></div>
                          </div>
                         </div>`
                      : ''
                  }

                  ${
                    result.storyAdvances.length > 0
                      ? result.storyAdvances
                          .map(
                            (s) =>
                              `<div style="background:#FCE7F3;border:2px solid #EC4899;border-radius:10px;padding:6px 10px;font-size:12px;font-weight:800;margin-bottom:6px">
                                💖 ${escapeHtml(s.name)} (Cap. ${s.chapter}): ${escapeHtml(s.rewardText)}
                               </div>`
                          )
                          .join('')
                      : ''
                  }
                  ${
                    result.newUnlocks.length > 0
                      ? `<div style="background:#DBEAFE;border:2px solid #3B82F6;border-radius:10px;padding:6px 10px;font-size:12px;font-weight:800;margin-bottom:6px">
                          🎉 ${escapeHtml(result.newUnlocks.join(' • '))}
                         </div>`
                      : ''
                  }
                  <div class="summary-cliffhanger">${escapeHtml(cliffhangerText)}</div>
                </div>
              </div>
            </div>
            <div class="modal-footer summary-footer">
              <button type="button" class="btn-wood${canAffordGoal ? ' summary-shop-ready' : ''}" id="sum-shop-btn" style="flex:1">${
                onStartNextDay ? '🔥 Melhorar' : '🔥 Melhorar Cozinha'
              }</button>
              <button type="button" class="btn-mint" id="sum-next-btn" style="flex:${onStartNextDay ? '0.85' : '1.3'}">${
                onStartNextDay ? 'Bistrô' : 'Continuar'
              }</button>
              ${
                onStartNextDay
                  ? `<button type="button" class="btn-green" id="sum-play-next-btn" style="flex:1.35">${isEndless ? '🌙 Nova Noite' : 'Próximo turno'}</button>`
                  : ''
              }
            </div>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#sum-shop-btn')?.addEventListener('click', () => {
      audio.tap();
      this.close();
      onContinueToHub('upgrades');
    });
    this.root.querySelector('#sum-next-btn')?.addEventListener('click', () => {
      audio.tap();
      this.close();
      onContinueToHub('open');
    });
    if (onStartNextDay) {
      this.root.querySelector('#sum-play-next-btn')?.addEventListener('click', () => {
        audio.unlock();
        audio.tap();
        this.close();
        onStartNextDay();
      });
    }

    const canvas = this.root.querySelector('#summary-chef-canvas') as HTMLCanvasElement;
    const ctx = canvas.getContext('2d')!;
    const logicalW = 175;
    const logicalH = 175;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const hasPet = Boolean(save.equippedPet && save.equippedPet !== 'none');
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!document.hidden) {
        this.time += dt;
        ctx.clearRect(0, 0, logicalW, logicalH);
        drawChef(ctx, hasPet ? 105 : 88, 152, {
          appearance: save.chef,
          pose: isZeroStars ? 'worried' : 'celebrating',
          expression: isZeroStars ? 'scared' : 'happy',
          time: this.time,
          facing: 1,
          scale: hasPet ? 1.65 : 1.8
        });
        if (hasPet && save.equippedPet !== 'none') {
          drawPet(ctx, 42, 150, {
            petId: save.equippedPet,
            time: this.time,
            facing: 1,
            moving: false,
            happy: !isZeroStars,
            scale: 0.92
          });
        }
      }
      this.animId = requestAnimationFrame(tick);
    };
    this.animId = requestAnimationFrame(tick);
  }

  public close(): void {
    if (this.animId !== null) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
    this.root.innerHTML = '';
  }
}

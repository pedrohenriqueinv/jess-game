import { audio } from '../../core/audio';
import { persistSave } from '../../core/save';
import { SaveData, StaffRole } from '../../core/types';
import { STAFF_DEFS, UNIFORM_COLORS } from '../../data/upgrades';
import { escapeHtml } from './shared';

export function renderStaffTab(
  body: HTMLElement,
  save: SaveData,
  refresh: () => void
): void {
  body.innerHTML = `
    <div class="grid-cards grid-cards-wide">
      ${STAFF_DEFS.map((st) => {
        const state = save.staff[st.role];
        const nextCost = !state.hired
          ? st.hireCost
          : state.level < 3
            ? st.upgradeCosts[state.level - 1]
            : null;
        return `
          <div class="parchment-card ${state.hired ? 'selected' : ''}">
            <img class="card-art" src="./assets/sprites/${st.spritePath}.png" alt="${escapeHtml(st.name)}"/>
            <strong class="font-title">${escapeHtml(st.name)} — ${escapeHtml(st.title)} ${state.hired ? `(Nv ${state.level})` : ''}</strong>
            <em style="font-size:11.5px;color:#6A3516">${escapeHtml(st.quote)}</em>
            <span style="font-size:12px;font-weight:700">${escapeHtml(st.effectByLevel[state.hired ? state.level - 1 : 0])}</span>
            ${
              state.hired
                ? `<div class="swatch-row" style="justify-content:center" aria-label="Cor do uniforme de ${escapeHtml(st.name)}">
                     ${UNIFORM_COLORS.map(
                       (u) =>
                         `<button type="button" class="swatch swatch-sm ${state.uniformColor === u.id ? 'active' : ''}" data-ucolor="${st.role}:${u.id}" title="Uniforme ${escapeHtml(u.name)}" aria-label="Uniforme ${escapeHtml(u.name)} para ${escapeHtml(st.name)}"><span class="swatch-dot" style="background:${u.id}"></span></button>`
                     ).join('')}
                   </div>`
                : ''
            }
            ${
              nextCost !== null
                ? `<button type="button" class="btn-green" style="margin-top:auto" data-hire="${st.role}" data-cost="${nextCost}" ${save.coins < nextCost ? 'disabled' : ''}>
                    ${state.hired ? '⬆ Evoluir' : 'Contratar'} <img src="./assets/sprites/ui/ui_coin.png" style="width:18px;height:18px" alt=""/> ${nextCost}
                  </button>`
                : `<span class="coin-badge" style="background:#D1FAE5;margin-top:auto">✅ Equipe Nível Máximo</span>`
            }
          </div>
        `;
      }).join('')}
    </div>
  `;

  body.querySelectorAll('[data-hire]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const role = (btn as HTMLElement).dataset.hire as StaffRole;
      const cost = Number((btn as HTMLElement).dataset.cost);
      if (save.coins < cost) return;
      const st = save.staff[role];
      save.coins -= cost;
      if (!st.hired) st.hired = true;
      else if (st.level < 3) st.level = (st.level + 1) as 1 | 2 | 3;
      audio.coin();
      persistSave(save);
      refresh();
    });
  });

  body.querySelectorAll('[data-ucolor]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [role, col] = (btn as HTMLElement).dataset.ucolor!.split(':');
      save.staff[role as StaffRole].uniformColor = col;
      audio.tap();
      persistSave(save);
      refresh();
    });
  });
}

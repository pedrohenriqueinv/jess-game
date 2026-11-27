import { audio } from '../../core/audio';
import { persistSave } from '../../core/save';
import { SaveData } from '../../core/types';
import { DECORATIONS } from '../../data/decorations';
import { computeDecorationCozyBonus } from '../../engine/economy';
import { DecorFilter, DECOR_CATEGORY_LABELS, escapeHtml, getDecorFallbackIcon } from './shared';

export function renderDecorTab(
  body: HTMLElement,
  save: SaveData,
  decorFilter: DecorFilter,
  setDecorFilter: (next: DecorFilter) => void,
  refreshSameScroll: () => void,
  refreshResetScroll: () => void
): void {
  const ownedCount = DECORATIONS.filter(
    (d) => d.cost === 0 || save.unlockedDecorations.includes(d.id)
  ).length;
  const activeCornerCount = save.decorations.cornerItems.length;
  const totalActiveCount = 3 + activeCornerCount;
  const cozy = computeDecorationCozyBonus(save);

  const filterCounts: Record<DecorFilter, number> = {
    all: DECORATIONS.length,
    floor: DECORATIONS.filter((d) => d.category === 'floor').length,
    wall: DECORATIONS.filter((d) => d.category === 'wall').length,
    table: DECORATIONS.filter((d) => d.category === 'table').length,
    corner: DECORATIONS.filter((d) => d.category === 'corner').length
  };

  const filters: { id: DecorFilter; label: string }[] = [
    { id: 'all', label: `✨ Tudo (${filterCounts.all})` },
    { id: 'floor', label: `🧱 Pisos (${filterCounts.floor})` },
    { id: 'wall', label: `🎨 Paredes (${filterCounts.wall})` },
    { id: 'table', label: `🪑 Mesas (${filterCounts.table})` },
    { id: 'corner', label: `🌿 Cantinhos (${filterCounts.corner})` }
  ];

  const visibleDecorations =
    decorFilter === 'all' ? DECORATIONS : DECORATIONS.filter((d) => d.category === decorFilter);

  body.innerHTML = `
    <div class="section-summary-bar">
      <div class="cozy-bonus-bar">
        <span class="cozy-bonus-pill">
          ✨ Aconchego do Salão: +${cozy.patiencePct}% paciência · +${cozy.tipPct}% gorjeta (máx. +10% / +8%)
        </span>
        <span class="cozy-bonus-sub">
          Decorar o salão recebe os bichinhos com mais carinho, calma e gorjetas generosas!
        </span>
      </div>
      <div class="summary-pills-group">
        <span class="collection-pill">🏡 Coleção: ${ownedCount}/${DECORATIONS.length}</span>
        <span class="collection-pill collection-pill-active">🌟 Ativas: ${totalActiveCount} (${activeCornerCount} cantinho${activeCornerCount === 1 ? '' : 's'})</span>
      </div>
    </div>
    <div class="filter-pills-row" role="group" aria-label="Filtrar decorações por categoria">
      ${filters
        .map(
          (f) =>
            `<button type="button" class="filter-pill ${decorFilter === f.id ? 'active' : ''}" data-decor-filter="${f.id}" aria-pressed="${decorFilter === f.id}">${f.label}</button>`
        )
        .join('')}
    </div>
    <div class="grid-cards">
      ${visibleDecorations
        .map((d) => {
          const owned = d.cost === 0 || save.unlockedDecorations.includes(d.id);
          const active =
            d.category === 'corner'
              ? save.decorations.cornerItems.includes(d.id)
              : save.decorations[d.category] === d.id;
          return `
            <div class="parchment-card ${active ? 'selected' : ''}">
              <span class="decor-cat-tag">${DECOR_CATEGORY_LABELS[d.category]}</span>
              ${
                d.spritePath
                  ? `<img class="card-art" src="./assets/sprites/${d.spritePath}.png" alt="${escapeHtml(d.name)}"/>`
                  : `<div class="decor-color-tile" style="background:${d.previewColor}" aria-hidden="true"><span>${getDecorFallbackIcon(d)}</span></div>`
              }
              <strong class="font-title">${escapeHtml(d.name)}</strong>
              <span style="font-size:12px">${escapeHtml(d.description)}</span>
              ${
                owned
                  ? `<button type="button" class="btn-wood" style="margin-top:auto" data-dec-use="${d.id}">${active ? (d.category === 'corner' ? 'Remover ✓' : 'Em uso ✓') : 'Usar'}</button>`
                  : `<button type="button" class="btn-green" style="margin-top:auto" data-dec-buy="${d.id}" ${save.coins < d.cost ? 'disabled' : ''}>
                      <img src="./assets/sprites/ui/ui_coin.png" style="width:16px;height:16px" alt=""/> ${d.cost}
                     </button>`
              }
            </div>
          `;
        })
        .join('')}
    </div>
  `;

  body.querySelectorAll('[data-decor-filter]').forEach((b) => {
    b.addEventListener('click', () => {
      audio.tap();
      setDecorFilter((b as HTMLElement).dataset.decorFilter as DecorFilter);
      refreshResetScroll();
    });
  });

  body.querySelectorAll('[data-dec-use]').forEach((b) => {
    b.addEventListener('click', () => {
      const d = DECORATIONS.find((x) => x.id === (b as HTMLElement).dataset.decUse);
      if (!d) return;
      if (d.category === 'corner') {
        const idx = save.decorations.cornerItems.indexOf(d.id);
        if (idx === -1) save.decorations.cornerItems.push(d.id);
        else save.decorations.cornerItems.splice(idx, 1);
      } else {
        save.decorations[d.category] = d.id;
      }
      audio.tap();
      persistSave(save);
      refreshSameScroll();
    });
  });

  body.querySelectorAll('[data-dec-buy]').forEach((b) => {
    b.addEventListener('click', () => {
      const d = DECORATIONS.find((x) => x.id === (b as HTMLElement).dataset.decBuy);
      if (!d || save.coins < d.cost) return;
      save.coins -= d.cost;
      if (!save.unlockedDecorations.includes(d.id)) save.unlockedDecorations.push(d.id);
      if (d.category === 'corner') {
        if (!save.decorations.cornerItems.includes(d.id)) save.decorations.cornerItems.push(d.id);
      } else {
        save.decorations[d.category] = d.id;
      }
      audio.coin();
      persistSave(save);
      refreshSameScroll();
    });
  });
}

import { audio } from '../../core/audio';
import { persistSave } from '../../core/save';
import { CookingSpec, PrepSpec, SaveData } from '../../core/types';
import {
  ACCESSORIES,
  COOKING_SPECS,
  getCookingUpgradeInfo,
  getFridgeUpgradeInfo,
  getPrepUpgradeInfo,
  getSinkUpgradeInfo,
  getWarmingUpgradeInfo,
  PREP_SPECS
} from '../../data/upgrades';
import { escapeHtml } from './shared';

export function renderUpgradesTab(
  body: HTMLElement,
  save: SaveData,
  refresh: () => void
): void {
  const restId = save.currentRestaurant;
  const eq = save.equipment[restId];

  const cookUp = getCookingUpgradeInfo(restId, eq);
  const prepUp = getPrepUpgradeInfo(eq);
  const sinkUp = getSinkUpgradeInfo(eq);
  const warmUp = getWarmingUpgradeInfo(eq);
  const fridgeUp = getFridgeUpgradeInfo(eq);

  const cardsHtml: string[] = [];

  const card = (
    id: string,
    title: string,
    lvl: string,
    sprite: string,
    desc: string,
    cost: number | null,
    pinId?: string
  ) => {
    const isPinned = Boolean(pinId && save.pinnedGoal?.id === pinId);
    return `
      <div class="parchment-card">
        <img class="card-art" src="./assets/sprites/${sprite}.png" alt="${escapeHtml(title)}" />
        <strong class="font-title">${escapeHtml(title)} <small>(${escapeHtml(lvl)})</small></strong>
        <span style="font-size:12px;font-weight:700">${escapeHtml(desc)}</span>
        ${
          cost !== null
            ? `<div style="display:flex;gap:6px;align-items:center;margin-top:auto">
                 <button type="button" class="btn-green" data-buy="${id}" ${save.coins < cost ? 'disabled' : ''}>
                   <img src="./assets/sprites/ui/ui_coin.png" style="width:18px;height:18px" alt=""/> ${cost}
                 </button>
                 ${
                   pinId
                     ? `<button type="button" class="btn-wood btn-sm btn-pin ${isPinned ? 'pinned' : ''}" data-pin="${pinId}" data-pinlabel="${escapeHtml(title)}" data-pincost="${cost}" aria-pressed="${isPinned}" aria-label="${isPinned ? 'Remover meta fixada' : 'Fixar meta'}: ${escapeHtml(title)}" title="${isPinned ? 'Meta fixada (toque para desafixar)' : 'Fixar como meta'}">📌</button>`
                     : ''
                 }
               </div>`
            : `<span class="coin-badge" style="background:#D1FAE5;margin-top:auto">✅ Nível Máximo</span>`
        }
      </div>
    `;
  };

  if (eq.cookingLevel === 2) {
    const specs = COOKING_SPECS.filter((s) => s.forRestaurants.includes(restId));
    specs.forEach((sp) => {
      cardsHtml.push(
        card(
          `cookspec:${sp.id}`,
          sp.name,
          'Espec. Nv 3',
          `stoves/${sp.spriteKey}`,
          sp.concreteEffect,
          sp.cost,
          `cookspec_${sp.id}`
        )
      );
    });
  } else {
    cardsHtml.push(
      card(
        'cook_up',
        cookUp ? cookUp.title : 'Fogão Profissional',
        `Nv ${eq.cookingLevel}`,
        cookUp?.spritePath || (restId === 'pizzeria' ? 'stoves/oven_pizza' : 'stoves/stove_blue4'),
        cookUp ? cookUp.concreteEffect : 'Cozinha operando em capacidade profissional!',
        cookUp ? cookUp.cost : null,
        'cook_up'
      )
    );
  }

  if (eq.prepLevel === 2) {
    PREP_SPECS.forEach((sp) => {
      cardsHtml.push(
        card(`prepspec:${sp.id}`, sp.name, 'Espec. Nv 3', sp.spritePath, sp.concreteEffect, sp.cost, `prepspec_${sp.id}`)
      );
    });
  } else {
    cardsHtml.push(
      card(
        'prep_up',
        prepUp ? prepUp.title : 'Bancada Pro',
        `Nv ${eq.prepLevel}`,
        prepUp?.spritePath || 'benches/bench_blue_bar',
        prepUp ? prepUp.concreteEffect : 'Preparo rápido e espaçoso!',
        prepUp ? prepUp.cost : null,
        'prep_up'
      )
    );
  }

  cardsHtml.push(
    card(
      'sink_up',
      sinkUp ? sinkUp.title : 'Lava-Louças Pro',
      `Nv ${eq.sinkLevel}`,
      sinkUp?.spritePath || 'appliances/dishwasher',
      sinkUp ? sinkUp.concreteEffect : 'Louça sempre limpinha automaticamente!',
      sinkUp ? sinkUp.cost : null,
      'sink_up'
    )
  );
  cardsHtml.push(
    card(
      'warm_up',
      warmUp ? warmUp.title : 'Passador Gourmet',
      `Nv ${eq.warmingLevel}`,
      warmUp?.spritePath || 'appliances/warming_oven',
      warmUp ? warmUp.concreteEffect : 'Capacidade máxima + gorjetas elevadas!',
      warmUp ? warmUp.cost : null,
      'warm_up'
    )
  );
  cardsHtml.push(
    card(
      'fridge_up',
      fridgeUp ? fridgeUp.title : 'Geladeira Pro',
      `Nv ${eq.fridgeLevel}`,
      fridgeUp?.spritePath || 'fridges/fridge_pro',
      fridgeUp ? fridgeUp.concreteEffect : 'Despensa completa com +20% no valor dos pratos!',
      fridgeUp ? fridgeUp.cost : null,
      'fridge_up'
    )
  );

  body.innerHTML = `
    <div class="grid-cards">${cardsHtml.join('')}</div>
    <h3 class="font-title" style="margin:14px 0 8px">🧰 Acessórios Funcionais da Chef (Válidos em todos restaurantes!)</h3>
    <div class="grid-cards">
      ${ACCESSORIES.map((acc) => {
        const owned = save.accessories.includes(acc.id);
        return `
          <div class="parchment-card ${owned ? 'selected' : ''}">
            <img class="card-art" src="./assets/sprites/${acc.spritePath}.png" alt="${escapeHtml(acc.name)}"/>
            <strong class="font-title">${escapeHtml(acc.name)}</strong>
            <span style="font-size:12px;font-weight:700">${escapeHtml(acc.concreteEffect)}</span>
            ${
              owned
                ? `<span class="coin-badge" style="background:#D1FAE5;margin-top:auto">✅ Equipado</span>`
                : `<button type="button" class="btn-green" style="margin-top:auto" data-buyacc="${acc.id}" ${save.coins < acc.cost ? 'disabled' : ''}>
                    <img src="./assets/sprites/ui/ui_coin.png" style="width:18px;height:18px" alt=""/> ${acc.cost}
                  </button>`
            }
          </div>
        `;
      }).join('')}
    </div>
  `;

  body.querySelectorAll('[data-buy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = (btn as HTMLElement).dataset.buy!;
      if (key === 'cook_up' && cookUp && save.coins >= cookUp.cost) {
        save.coins -= cookUp.cost;
        eq.cookingLevel = 2;
      } else if (key.startsWith('cookspec:')) {
        const spId = key.split(':')[1] as CookingSpec;
        const sp = COOKING_SPECS.find((s) => s.id === spId);
        if (sp && save.coins >= sp.cost) {
          save.coins -= sp.cost;
          eq.cookingLevel = 3;
          eq.cookingSpec = spId;
        }
      } else if (key === 'prep_up' && prepUp && save.coins >= prepUp.cost) {
        save.coins -= prepUp.cost;
        eq.prepLevel = 2;
      } else if (key.startsWith('prepspec:')) {
        const spId = key.split(':')[1] as PrepSpec;
        const sp = PREP_SPECS.find((s) => s.id === spId);
        if (sp && save.coins >= sp.cost) {
          save.coins -= sp.cost;
          eq.prepLevel = 3;
          eq.prepSpec = spId;
        }
      } else if (key === 'sink_up' && sinkUp && save.coins >= sinkUp.cost) {
        save.coins -= sinkUp.cost;
        eq.sinkLevel = (eq.sinkLevel + 1) as 1 | 2 | 3;
      } else if (key === 'warm_up' && warmUp && save.coins >= warmUp.cost) {
        save.coins -= warmUp.cost;
        eq.warmingLevel = (eq.warmingLevel + 1) as 1 | 2 | 3;
      } else if (key === 'fridge_up' && fridgeUp && save.coins >= fridgeUp.cost) {
        save.coins -= fridgeUp.cost;
        eq.fridgeLevel = (eq.fridgeLevel + 1) as 1 | 2 | 3;
      } else {
        return;
      }
      audio.coin();
      persistSave(save);
      refresh();
    });
  });

  body.querySelectorAll('[data-buyacc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = (btn as HTMLElement).dataset.buyacc as SaveData['accessories'][number];
      const acc = ACCESSORIES.find((a) => a.id === id);
      if (!acc || save.coins < acc.cost || save.accessories.includes(id)) return;
      save.coins -= acc.cost;
      save.accessories.push(id);
      audio.coin();
      persistSave(save);
      refresh();
    });
  });

  body.querySelectorAll('[data-pin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const el = btn as HTMLElement;
      const pinId = el.dataset.pin!;
      if (save.pinnedGoal?.id === pinId) {
        save.pinnedGoal = null;
      } else {
        save.pinnedGoal = {
          kind: 'equipment',
          id: pinId,
          label: el.dataset.pinlabel!,
          targetCoins: Number(el.dataset.pincost!)
        };
      }
      audio.tap();
      persistSave(save);
      refresh();
    });
  });
}

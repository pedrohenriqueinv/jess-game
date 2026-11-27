import { drawChef } from '../../art/chefRenderer';
import { drawPet } from '../../art/petRenderer';
import { audio } from '../../core/audio';
import { persistSave } from '../../core/save';
import { PetId, SaveData } from '../../core/types';
import {
  ACCESSORY_COSMETICS,
  CELEBRATION_OPTIONS,
  EYE_STYLES,
  HAIR_COLORS,
  HAIR_STYLES,
  HAT_OPTIONS,
  OUTFIT_COLORS,
  OUTFIT_OPTIONS,
  OUTFIT_SETS,
  PATTERN_OPTIONS,
  SKIN_TONES
} from '../../data/customization';
import { PET_CATALOG } from '../../data/pets';
import {
  escapeHtml,
  getCosmeticFallbackStyle,
  pickRandom,
  WardrobePreviewPose,
  WardrobeSubTab
} from './shared';

export interface WardrobeTabState {
  sub: WardrobeSubTab;
  pose: WardrobePreviewPose;
  previewTime: number;
  setSub: (sub: WardrobeSubTab) => void;
  setPose: (pose: WardrobePreviewPose) => void;
  setPreviewTime: (t: number) => void;
  setAnimId: (id: number | null) => void;
}

function getCosmeticCollectionStats(save: SaveData): { unlocked: number; total: number } {
  const groups: { prefix: string; items: { id: string; cost: number }[] }[] = [
    { prefix: 'hat', items: HAT_OPTIONS },
    { prefix: 'outfit', items: OUTFIT_OPTIONS },
    { prefix: 'pattern', items: PATTERN_OPTIONS },
    { prefix: 'acc', items: ACCESSORY_COSMETICS },
    { prefix: 'hair', items: HAIR_STYLES },
    { prefix: 'eye', items: EYE_STYLES },
    { prefix: 'cel', items: CELEBRATION_OPTIONS },
    { prefix: 'set', items: OUTFIT_SETS }
  ];

  let unlocked = 0;
  let total = 0;
  for (const g of groups) {
    for (const item of g.items) {
      total++;
      if (item.cost === 0 || save.unlockedCosmetics.includes(`${g.prefix}:${item.id}`)) {
        unlocked++;
      }
    }
  }
  return { unlocked, total };
}

export function renderWardrobeTab(
  body: HTMLElement,
  save: SaveData,
  state: WardrobeTabState,
  refreshSameScroll: () => void,
  refreshResetScroll: () => void
): void {
  if (!Array.isArray(save.unlockedPets)) {
    save.unlockedPets = ['none', 'clara'];
  }
  if (!save.equippedPet) {
    save.equippedPet = 'clara';
  }

  const subTabs: { id: WardrobeSubTab; label: string }[] = [
    { id: 'hats', label: 'Chapéus' },
    { id: 'aprons', label: 'Aventais' },
    { id: 'sets', label: 'Conjuntos' },
    { id: 'accessories', label: 'Acessórios' },
    { id: 'look', label: 'Rosto & Cabelo' },
    { id: 'pets', label: '🐾 Pets' }
  ];

  const collection = getCosmeticCollectionStats(save);
  const safePlayerName = escapeHtml(save.playerName);
  const safeRestName = escapeHtml(save.restaurantName);
  let gridHtml = '';

  const itemCard = (
    category: string,
    itemId: string,
    unlockKey: string,
    name: string,
    cost: number,
    equipped: boolean,
    spritePath: string | undefined,
    actionData: string,
    hint?: string
  ) => {
    const unlocked = cost === 0 || save.unlockedCosmetics.includes(unlockKey);
    let visualHtml: string;
    if (spritePath) {
      visualHtml = `<div class="cosmetic-art-wrap"><img src="./assets/sprites/${spritePath}.png" alt="${escapeHtml(name)}"/></div>`;
    } else {
      const fb = getCosmeticFallbackStyle(category, itemId, save.chef);
      if (fb.isPattern) {
        visualHtml = `<div class="cosmetic-pattern-swatch ${fb.patternClass || ''}" style="--swatch-base:${fb.bg}" aria-hidden="true">${fb.icon ? `<span>${fb.icon}</span>` : ''}</div>`;
      } else {
        visualHtml = `<div class="cosmetic-preview-badge" style="background:${fb.bg}" aria-hidden="true"><span>${fb.icon}</span></div>`;
      }
    }

    return `
      <div class="parchment-card ${equipped ? 'selected' : ''}" style="padding:8px">
        ${visualHtml}
        <strong style="font-size:12px">${escapeHtml(name)}</strong>
        ${hint && !unlocked ? `<small style="font-size:10.5px;color:#9A3412">${escapeHtml(hint)}</small>` : ''}
        ${
          equipped
            ? `<span class="coin-badge" style="font-size:11.5px;background:#FEF08A;margin-top:auto">Usando</span>`
            : unlocked
              ? `<button type="button" class="btn-green btn-card" style="margin-top:auto" data-cos-equip="${actionData}">Usar</button>`
              : `<button type="button" class="btn-green btn-card" style="margin-top:auto" data-cos-buy="${actionData}" data-key="${unlockKey}" data-cost="${cost}" ${save.coins < cost ? 'disabled' : ''}>
                   <img src="./assets/sprites/ui/ui_coin.png" style="width:15px;height:15px" alt=""/> ${cost}
                 </button>`
        }
      </div>
    `;
  };

  if (state.sub === 'hats') {
    gridHtml = `<div class="wardrobe-items-grid">${HAT_OPTIONS.map((h) =>
      itemCard('hat', h.id, `hat:${h.id}`, h.name, h.cost, save.chef.hat === h.id, h.spritePath, `hat:${h.id}`, h.unlockHint)
    ).join('')}</div>`;
  } else if (state.sub === 'aprons') {
    gridHtml = `
      <div style="margin-bottom:8px">
        <strong style="font-size:12px;display:block;margin-bottom:2px">Cor base:</strong>
        <div class="swatch-row">
          ${OUTFIT_COLORS.map(
            (c) =>
              `<button type="button" class="swatch ${save.chef.outfitColor === c.id ? 'active' : ''}" data-outfitcol="${c.id}" title="${escapeHtml(c.name)}" aria-label="Cor da roupa: ${escapeHtml(c.name)}"><span class="swatch-dot" style="background:${c.id}"></span></button>`
          ).join('')}
        </div>
      </div>
      <div class="wardrobe-items-grid">
        ${OUTFIT_OPTIONS.map((o) =>
          itemCard('outfit', o.id, `outfit:${o.id}`, o.name, o.cost, save.chef.outfit === o.id, o.spritePath, `outfit:${o.id}`)
        ).join('')}
        ${PATTERN_OPTIONS.map((p) =>
          itemCard('pattern', p.id, `pattern:${p.id}`, p.name, p.cost, save.chef.pattern === p.id, p.spritePath, `pattern:${p.id}`)
        ).join('')}
      </div>
    `;
  } else if (state.sub === 'sets') {
    gridHtml = `
      <div class="wardrobe-items-grid" style="grid-template-columns:repeat(auto-fill,minmax(145px,1fr))">
        ${OUTFIT_SETS.map((s) => {
          const key = `set:${s.id}`;
          const unlocked = s.cost === 0 || save.unlockedCosmetics.includes(key);
          const isEquipped =
            save.chef.hat === s.apply.hat &&
            save.chef.outfit === s.apply.outfit &&
            save.chef.pattern === s.apply.pattern &&
            save.chef.accessory === s.apply.accessory;
          const hatFb = getCosmeticFallbackStyle('hat', s.apply.hat, save.chef);
          const outfitFb = getCosmeticFallbackStyle('outfit', s.apply.outfit, save.chef);
          const visual = s.spritePath
            ? `<img src="./assets/sprites/${s.spritePath}.png" style="width:76px;height:76px;object-fit:contain" alt="${escapeHtml(s.name)}"/>`
            : `<div class="set-fallback-preview" style="background:linear-gradient(135deg, ${s.apply.outfitColor}, #fff5e1)" aria-hidden="true">
                 <span class="set-fb-main">${hatFb.icon}</span>
                 <span class="set-fb-sub">${outfitFb.icon}</span>
               </div>`;
          return `
            <div class="parchment-card ${isEquipped ? 'selected' : ''}">
              ${visual}
              <strong style="font-size:13px">${escapeHtml(s.name)}</strong>
              <small style="font-size:11px">${escapeHtml(s.description)}</small>
              ${
                unlocked
                  ? `<button type="button" class="btn-green btn-card" style="margin-top:auto" data-set-use="${s.id}">${isEquipped ? 'Equipado ✓' : 'Usar Conjunto'}</button>`
                  : `<button type="button" class="btn-green btn-card" style="margin-top:auto" data-set-buy="${s.id}" ${save.coins < s.cost ? 'disabled' : ''}>
                       <img src="./assets/sprites/ui/ui_coin.png" style="width:15px;height:15px" alt=""/> ${s.cost}
                     </button>`
              }
            </div>
          `;
        }).join('')}
      </div>
    `;
  } else if (state.sub === 'accessories') {
    gridHtml = `
      <div class="wardrobe-items-grid">
        ${ACCESSORY_COSMETICS.map((a) =>
          itemCard('acc', a.id, `acc:${a.id}`, a.name, a.cost, save.chef.accessory === a.id, a.spritePath, `acc:${a.id}`)
        ).join('')}
        ${CELEBRATION_OPTIONS.map((c) =>
          itemCard('cel', c.id, `cel:${c.id}`, `Efeito: ${c.name}`, c.cost, save.chef.celebration === c.id, c.spritePath, `cel:${c.id}`)
        ).join('')}
      </div>
    `;
  } else if (state.sub === 'pets') {
    gridHtml = `
      <div class="section-summary-bar" style="margin-bottom:8px">
        <span style="font-size:12px;font-weight:800;color:#6A3516">
          🐾 Escolha um bichinho companheiro para seguir você pela cozinha e encantar os clientes!
        </span>
      </div>
      <div class="wardrobe-items-grid" style="grid-template-columns:repeat(auto-fill,minmax(145px,1fr))">
        ${PET_CATALOG.map((p) => {
          const unlocked = p.cost === 0 || save.unlockedPets.includes(p.id);
          const equipped = save.equippedPet === p.id;
          const visual = p.spritePath
            ? `<div class="cosmetic-art-wrap"><img src="./assets/sprites/${p.spritePath}.png" alt="${escapeHtml(p.name)}"/></div>`
            : `<div class="cosmetic-preview-badge" style="background:#F5E6CC" aria-hidden="true"><span>🚫</span></div>`;
          return `
            <div class="parchment-card ${equipped ? 'selected' : ''}" style="padding:8px">
              ${visual}
              <strong style="font-size:13px">${escapeHtml(p.name)}</strong>
              <small style="font-size:10.5px;color:#6A3516;font-weight:800">${escapeHtml(p.species)}</small>
              <small style="font-size:11px;line-height:1.25">${escapeHtml(p.description)}</small>
              ${
                equipped
                  ? `<span class="coin-badge" style="font-size:11.5px;background:#FEF08A;margin-top:auto">Seguindo ✓</span>`
                  : unlocked
                    ? `<button type="button" class="btn-green btn-card" style="margin-top:auto" data-pet-equip="${p.id}">Equipar</button>`
                    : `<button type="button" class="btn-green btn-card" style="margin-top:auto" data-pet-buy="${p.id}" data-cost="${p.cost}" ${save.coins < p.cost ? 'disabled' : ''}>
                         <img src="./assets/sprites/ui/ui_coin.png" style="width:15px;height:15px" alt=""/> ${p.cost}
                       </button>`
              }
            </div>
          `;
        }).join('')}
      </div>
    `;
  } else {
    gridHtml = `
      <div style="display:flex;flex-direction:column;gap:10px">
        <div>
          <strong style="font-size:12px">Tom de Pele:</strong>
          <div class="swatch-row" style="margin-top:2px">
            ${SKIN_TONES.map(
              (s) =>
                `<button type="button" class="swatch ${save.chef.skin === s.id ? 'active' : ''}" data-skin="${s.id}" title="${escapeHtml(s.name)}" aria-label="Tom de pele: ${escapeHtml(s.name)}"><span class="swatch-dot" style="background:${s.id}"></span></button>`
            ).join('')}
          </div>
        </div>
        <div>
          <strong style="font-size:12px">Cor do Cabelo:</strong>
          <div class="swatch-row" style="margin-top:2px">
            ${HAIR_COLORS.map(
              (h) =>
                `<button type="button" class="swatch ${save.chef.hairColor === h.id ? 'active' : ''}" data-haircol="${h.id}" title="${escapeHtml(h.name)}" aria-label="Cor do cabelo: ${escapeHtml(h.name)}"><span class="swatch-dot" style="background:${h.id}"></span></button>`
            ).join('')}
          </div>
        </div>
        <div class="wardrobe-items-grid">
          ${HAIR_STYLES.map((hs) =>
            itemCard('hair', hs.id, `hair:${hs.id}`, hs.name, hs.cost, save.chef.hairStyle === hs.id, hs.spritePath, `hair:${hs.id}`)
          ).join('')}
          ${EYE_STYLES.map((es) =>
            itemCard('eye', es.id, `eye:${es.id}`, `Olhos: ${es.name}`, es.cost, save.chef.eyeStyle === es.id, es.spritePath, `eye:${es.id}`)
          ).join('')}
        </div>
        <div class="form-grid-2">
          <label class="ui-field-label">Nome da Chef
            <input id="ward-pname" class="ui-input" type="text" value="${safePlayerName}" maxlength="18" autocomplete="off"/>
          </label>
          <label class="ui-field-label">Nome da Rede
            <input id="ward-rname" class="ui-input" type="text" value="${safeRestName}" maxlength="22" autocomplete="off"/>
          </label>
        </div>
      </div>
    `;
  }

  body.innerHTML = `
    <div class="wardrobe-layout">
      <div class="chef-preview-box">
        <canvas id="wardrobe-chef-canvas" class="chef-canvas" width="212" height="200"></canvas>
        <div class="chef-preview-meta">
          <strong class="font-title" id="ward-preview-name">${safePlayerName}</strong>
          <div class="pose-toggle-row" role="group" aria-label="Animação da Chef">
            <button type="button" class="pose-pill ${state.pose === 'idle' ? 'active' : ''}" data-wpose="idle" aria-pressed="${state.pose === 'idle'}">Parada</button>
            <button type="button" class="pose-pill ${state.pose === 'walking' ? 'active' : ''}" data-wpose="walking" aria-pressed="${state.pose === 'walking'}">Andando</button>
            <button type="button" class="pose-pill ${state.pose === 'celebrating' ? 'active' : ''}" data-wpose="celebrating" aria-pressed="${state.pose === 'celebrating'}">Festa</button>
          </div>
          <button type="button" class="btn-wood btn-random-look" id="ward-random-look">🎲 Look Aleatório</button>
        </div>
      </div>
      <div>
        <div class="wardrobe-header-row">
          <div class="wardrobe-subtabs">
            ${subTabs
              .map(
                (t) => `<button type="button" class="tab-pill ${state.sub === t.id ? 'active' : ''}" data-wsub="${t.id}">${t.label}</button>`
              )
              .join('')}
          </div>
          <span class="collection-pill">✨ Coleção: ${collection.unlocked}/${collection.total} itens</span>
        </div>
        ${gridHtml}
      </div>
    </div>
  `;

  body.querySelectorAll('[data-wpose]').forEach((b) => {
    b.addEventListener('click', () => {
      audio.tap();
      const nextPose = (b as HTMLElement).dataset.wpose as WardrobePreviewPose;
      state.setPose(nextPose);
      body.querySelectorAll('[data-wpose]').forEach((el) => {
        const isMatch = (el as HTMLElement).dataset.wpose === nextPose;
        el.classList.toggle('active', isMatch);
        el.setAttribute('aria-pressed', String(isMatch));
      });
    });
  });

  body.querySelector('#ward-random-look')?.addEventListener('click', () => {
    const unlockedHats = HAT_OPTIONS.filter(
      (h) => h.cost === 0 || save.unlockedCosmetics.includes(`hat:${h.id}`)
    );
    const unlockedOutfits = OUTFIT_OPTIONS.filter(
      (o) => o.cost === 0 || save.unlockedCosmetics.includes(`outfit:${o.id}`)
    );
    const unlockedPatterns = PATTERN_OPTIONS.filter(
      (p) => p.cost === 0 || save.unlockedCosmetics.includes(`pattern:${p.id}`)
    );
    const unlockedAccs = ACCESSORY_COSMETICS.filter(
      (a) => a.cost === 0 || save.unlockedCosmetics.includes(`acc:${a.id}`)
    );
    const unlockedHair = HAIR_STYLES.filter(
      (h) => h.cost === 0 || save.unlockedCosmetics.includes(`hair:${h.id}`)
    );
    const unlockedEyes = EYE_STYLES.filter(
      (e) => e.cost === 0 || save.unlockedCosmetics.includes(`eye:${e.id}`)
    );
    const unlockedCels = CELEBRATION_OPTIONS.filter(
      (c) => c.cost === 0 || save.unlockedCosmetics.includes(`cel:${c.id}`)
    );

    if (unlockedHats.length > 0) save.chef.hat = pickRandom(unlockedHats).id;
    if (unlockedOutfits.length > 0) save.chef.outfit = pickRandom(unlockedOutfits).id;
    if (OUTFIT_COLORS.length > 0) save.chef.outfitColor = pickRandom(OUTFIT_COLORS).id;
    if (unlockedPatterns.length > 0) save.chef.pattern = pickRandom(unlockedPatterns).id;
    if (unlockedAccs.length > 0) save.chef.accessory = pickRandom(unlockedAccs).id;
    if (unlockedHair.length > 0) save.chef.hairStyle = pickRandom(unlockedHair).id;
    if (HAIR_COLORS.length > 0) save.chef.hairColor = pickRandom(HAIR_COLORS).id;
    if (unlockedEyes.length > 0) save.chef.eyeStyle = pickRandom(unlockedEyes).id;
    if (unlockedCels.length > 0) save.chef.celebration = pickRandom(unlockedCels).id;

    audio.tap();
    persistSave(save);
    refreshSameScroll();
  });

  body.querySelectorAll('[data-wsub]').forEach((b) => {
    b.addEventListener('click', () => {
      audio.tap();
      state.setSub((b as HTMLElement).dataset.wsub as WardrobeSubTab);
      refreshResetScroll();
    });
  });

  const applyCosmetic = (val: string) => {
    const [cat, id] = val.split(':');
    if (cat === 'hat') save.chef.hat = id;
    if (cat === 'outfit') save.chef.outfit = id;
    if (cat === 'pattern') save.chef.pattern = id;
    if (cat === 'acc') save.chef.accessory = id;
    if (cat === 'cel') save.chef.celebration = id;
    if (cat === 'hair') save.chef.hairStyle = id;
    if (cat === 'eye') save.chef.eyeStyle = id;
  };

  body.querySelectorAll('[data-cos-equip]').forEach((b) => {
    b.addEventListener('click', () => {
      applyCosmetic((b as HTMLElement).dataset.cosEquip!);
      audio.tap();
      persistSave(save);
      refreshSameScroll();
    });
  });

  body.querySelectorAll('[data-cos-buy]').forEach((b) => {
    b.addEventListener('click', () => {
      const el = b as HTMLElement;
      const cost = Number(el.dataset.cost);
      const key = el.dataset.key!;
      if (save.coins < cost) return;
      save.coins -= cost;
      if (!save.unlockedCosmetics.includes(key)) save.unlockedCosmetics.push(key);
      applyCosmetic(el.dataset.cosBuy!);
      audio.coin();
      persistSave(save);
      refreshSameScroll();
    });
  });

  body.querySelectorAll('[data-pet-equip]').forEach((b) => {
    b.addEventListener('click', () => {
      const petId = (b as HTMLElement).dataset.petEquip as PetId;
      save.equippedPet = petId;
      audio.tap();
      persistSave(save);
      refreshSameScroll();
    });
  });

  body.querySelectorAll('[data-pet-buy]').forEach((b) => {
    b.addEventListener('click', () => {
      const el = b as HTMLElement;
      const petId = el.dataset.petBuy as PetId;
      const cost = Number(el.dataset.cost);
      if (save.coins < cost) return;
      save.coins -= cost;
      if (!save.unlockedPets.includes(petId)) save.unlockedPets.push(petId);
      save.equippedPet = petId;
      audio.coin();
      persistSave(save);
      refreshSameScroll();
    });
  });

  body.querySelectorAll('[data-set-use]').forEach((b) => {
    b.addEventListener('click', () => {
      const s = OUTFIT_SETS.find((x) => x.id === (b as HTMLElement).dataset.setUse);
      if (!s) return;
      Object.assign(save.chef, s.apply);
      audio.tap();
      persistSave(save);
      refreshSameScroll();
    });
  });

  body.querySelectorAll('[data-set-buy]').forEach((b) => {
    b.addEventListener('click', () => {
      const s = OUTFIT_SETS.find((x) => x.id === (b as HTMLElement).dataset.setBuy);
      if (!s || save.coins < s.cost) return;
      save.coins -= s.cost;
      if (!save.unlockedCosmetics.includes(`set:${s.id}`)) {
        save.unlockedCosmetics.push(`set:${s.id}`);
      }
      Object.assign(save.chef, s.apply);
      audio.coin();
      persistSave(save);
      refreshSameScroll();
    });
  });

  body.querySelectorAll('[data-outfitcol]').forEach((b) => {
    b.addEventListener('click', () => {
      save.chef.outfitColor = (b as HTMLElement).dataset.outfitcol!;
      audio.tap();
      persistSave(save);
      refreshSameScroll();
    });
  });
  body.querySelectorAll('[data-skin]').forEach((b) => {
    b.addEventListener('click', () => {
      save.chef.skin = (b as HTMLElement).dataset.skin!;
      audio.tap();
      persistSave(save);
      refreshSameScroll();
    });
  });
  body.querySelectorAll('[data-haircol]').forEach((b) => {
    b.addEventListener('click', () => {
      save.chef.hairColor = (b as HTMLElement).dataset.haircol!;
      audio.tap();
      persistSave(save);
      refreshSameScroll();
    });
  });

  const previewNameEl = body.querySelector('#ward-preview-name');
  const pnameInput = body.querySelector('#ward-pname') as HTMLInputElement | null;
  const rnameInput = body.querySelector('#ward-rname') as HTMLInputElement | null;
  pnameInput?.addEventListener('input', () => {
    const val = pnameInput.value.trim().slice(0, 18);
    if (val) {
      save.playerName = val;
      if (previewNameEl) previewNameEl.textContent = val;
    }
  });
  pnameInput?.addEventListener('change', () => {
    save.playerName = pnameInput.value.trim().slice(0, 18) || save.playerName;
    persistSave(save);
  });
  rnameInput?.addEventListener('input', () => {
    const val = rnameInput.value.trim().slice(0, 22);
    if (val) save.restaurantName = val;
  });
  rnameInput?.addEventListener('change', () => {
    save.restaurantName = rnameInput.value.trim().slice(0, 22) || save.restaurantName;
    persistSave(save);
  });

  const canvas = body.querySelector('#wardrobe-chef-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  const logicalW = 212;
  const logicalH = 200;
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
      const nextTime = state.previewTime + dt;
      state.setPreviewTime(nextTime);
      ctx.clearRect(0, 0, logicalW, logicalH);
      drawChef(ctx, hasPet ? 128 : 106, 182, {
        appearance: save.chef,
        pose: state.pose,
        time: nextTime,
        facing: 1,
        scale: hasPet ? 1.48 : 1.62
      });
      if (hasPet && save.equippedPet !== 'none') {
        drawPet(ctx, 44, 180, {
          petId: save.equippedPet,
          time: nextTime,
          facing: 1,
          moving: state.pose === 'walking',
          happy: state.pose === 'celebrating',
          scale: 0.86
        });
      }
    }
    state.setAnimId(requestAnimationFrame(tick));
  };
  state.setAnimId(requestAnimationFrame(tick));
}

import { drawChef } from '../art/chefRenderer';
import { drawPet } from '../art/petRenderer';
import { audio } from '../core/audio';
import { persistSave } from '../core/save';
import { AnimalId, DifficultyMode, GraphicsQuality, SaveData } from '../core/types';
import { CUSTOMERS } from '../data/customers';
import { HAIR_COLORS, HAIR_STYLES, OUTFIT_COLORS, SKIN_TONES } from '../data/customization';
import { getRestaurantDisplayName, RESTAURANT_ORDER } from '../data/restaurants';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export class TitleScreen {
  private root: HTMLElement;
  private animId: number | null = null;
  private time = 0;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  public open(
    save: SaveData,
    onProceed: () => void,
    onQualityChange?: (quality: GraphicsQuality) => void
  ): void {
    this.stop();
    const isNew = !save.initialized;
    const safePlayerName = escapeHtml(save.playerName);
    const displayRestName = getRestaurantDisplayName('diner', save);
    const safeRestName = escapeHtml(displayRestName);
    const totalRestaurants = RESTAURANT_ORDER.length;

    const diffChoices: { id: DifficultyMode; label: string }[] = [
      { id: 'cozy', label: '🌸 Aconchego' },
      { id: 'normal', label: '🔥 Clássico' },
      { id: 'hard', label: '⚡ Correria' },
      { id: 'extreme', label: '👑 Chef Master' }
    ];
    const qualityChoices: { id: GraphicsQuality; label: string }[] = [
      { id: 'high', label: '✨ Alto (RT 2D)' },
      { id: 'medium', label: '🌟 Médio' },
      { id: 'low', label: '⚡ Desempenho' }
    ];

    this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="wood-board wood-board-title">
          <div class="wood-inner">
            <div class="awning-header">
              <span class="coin-badge hide-xs">🐾 Cidade dos Bichos</span>
              <div class="board-sign">Bistrô dos Bichos</div>
              <span class="coin-badge"><img src="./assets/sprites/ui/ui_coin.png" alt=""/> ${save.coins}</span>
            </div>
            <div class="hub-body">
              <div class="title-card">
                <div class="chef-preview-box">
                  <canvas id="title-chef-canvas" class="chef-canvas" width="180" height="170"></canvas>
                  <div class="chef-preview-meta">
                    <strong class="font-title" id="title-preview-name">${safePlayerName}</strong>
                    <small id="title-preview-rest">Dona do ${safeRestName}</small>
                    ${
                      isNew
                        ? `<button type="button" class="btn-wood btn-title-random" id="title-random-btn">🎲 Sortear Visual</button>`
                        : ''
                    }
                  </div>
                </div>
                <div class="title-form-col">
                  <p class="title-intro">
                    ${
                      isNew
                        ? 'Você herdou uma lanchonete simpática na cidade dos bichos! Personalize sua chef, escolha seu estilo de controle e comece sua rede de restaurantes.'
                        : `Bem-vinda de volta, ${safePlayerName}! Seu império tem ${save.unlockedRestaurants.length}/${totalRestaurants} restaurante(s) aberto(s) e ${save.reputation}⭐ de reputação.`
                    }
                  </p>
                  <div class="title-custom-section">
                    <div class="title-custom-label">Dificuldade &amp; Gráficos (Ray Tracing 2D)</div>
                    <div class="title-style-row">
                      ${diffChoices
                        .map(
                          (d) =>
                            `<button type="button" class="tab-pill title-compact-pill ${save.difficultyMode === d.id ? 'active' : ''}" data-title-diff="${d.id}">${d.label}</button>`
                        )
                        .join('')}
                    </div>
                    <div class="title-style-row" style="margin-top:3px">
                      ${qualityChoices
                        .map(
                          (q) =>
                            `<button type="button" class="tab-pill title-compact-pill ${save.graphicsQuality === q.id ? 'active' : ''}" data-title-qual="${q.id}">${q.label}</button>`
                        )
                        .join('')}
                    </div>
                  </div>
                  ${
                    isNew
                      ? `
                    <div class="form-grid-2">
                      <label class="ui-field-label">Nome da Chef
                        <input id="inp-player" class="ui-input" type="text" value="${safePlayerName}" maxlength="18" autocomplete="off" />
                      </label>
                      <label class="ui-field-label">Nome do Restaurante
                        <input id="inp-rest" class="ui-input" type="text" value="${escapeHtml(save.restaurantName)}" maxlength="22" autocomplete="off" />
                      </label>
                    </div>
                    <div class="title-custom-section">
                      <div class="title-custom-label">Tom de Pele</div>
                      <div class="swatch-row title-swatch-row" id="title-skin-row"></div>
                      <div class="title-custom-label">Cor do Cabelo</div>
                      <div class="swatch-row title-swatch-row" id="title-hair-row"></div>
                      <div class="title-custom-label">Penteado</div>
                      <div class="title-style-row" id="title-hairstyle-row"></div>
                    </div>
                    <div class="title-custom-section">
                      <div class="title-custom-label">Animal Favorito &amp; Controle</div>
                      <div class="title-style-row" id="title-animal-row"></div>
                      <div class="title-style-row" style="margin-top:4px">
                        <button type="button" class="tab-pill title-compact-pill ${save.controlMode === 'walk' ? 'active' : ''}" data-ctrl="walk">👟 Andar Rápido</button>
                        <button type="button" class="tab-pill title-compact-pill ${save.controlMode === 'teleport' ? 'active' : ''}" data-ctrl="teleport">⚡ Teleporte Direto</button>
                      </div>
                    </div>
                  `
                      : ''
                  }
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn-green" id="title-start-btn" style="flex:1;max-width:440px;font-size:18px;min-height:48px">
                ${isNew ? '🍳 Abrir Minha Cozinha!' : '🍳 Continuar Jornada'}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    if (isNew) {
      const previewName = this.root.querySelector('#title-preview-name');
      const previewRest = this.root.querySelector('#title-preview-rest');
      const pInpEl = this.root.querySelector('#inp-player') as HTMLInputElement | null;
      const rInpEl = this.root.querySelector('#inp-rest') as HTMLInputElement | null;

      pInpEl?.addEventListener('input', () => {
        const val = pInpEl.value.trim() || save.playerName;
        if (previewName) previewName.textContent = val;
      });
      rInpEl?.addEventListener('input', () => {
        const val = rInpEl.value.trim() || save.restaurantName;
        if (previewRest) previewRest.textContent = `Dona do ${val}`;
      });

      const skinRow = this.root.querySelector('#title-skin-row')!;
      SKIN_TONES.forEach((s) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `swatch swatch-xs ${save.chef.skin === s.id ? 'active' : ''}`;
        b.dataset.skinId = s.id;
        b.title = s.name;
        b.setAttribute('aria-label', `Tom de pele: ${s.name}`);
        b.innerHTML = `<span class="swatch-dot" style="background:${s.id}"></span>`;
        b.onclick = () => {
          audio.tap();
          save.chef.skin = s.id;
          skinRow.querySelectorAll('.swatch').forEach((el) => el.classList.remove('active'));
          b.classList.add('active');
        };
        skinRow.appendChild(b);
      });

      const hairRow = this.root.querySelector('#title-hair-row')!;
      HAIR_COLORS.forEach((h) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `swatch swatch-xs ${save.chef.hairColor === h.id ? 'active' : ''}`;
        b.dataset.hairCol = h.id;
        b.title = h.name;
        b.setAttribute('aria-label', `Cor do cabelo: ${h.name}`);
        b.innerHTML = `<span class="swatch-dot" style="background:${h.id}"></span>`;
        b.onclick = () => {
          audio.tap();
          save.chef.hairColor = h.id;
          hairRow.querySelectorAll('.swatch').forEach((el) => el.classList.remove('active'));
          b.classList.add('active');
        };
        hairRow.appendChild(b);
      });

      const freeHairStyles = HAIR_STYLES.filter((hs) => hs.cost === 0).slice(0, 3);
      const hairStyleRow = this.root.querySelector('#title-hairstyle-row')!;
      freeHairStyles.forEach((hs) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `tab-pill title-compact-pill ${save.chef.hairStyle === hs.id ? 'active' : ''}`;
        b.dataset.hairStyle = hs.id;
        b.textContent = hs.name;
        b.onclick = () => {
          audio.tap();
          save.chef.hairStyle = hs.id;
          hairStyleRow.querySelectorAll('.tab-pill').forEach((el) => el.classList.remove('active'));
          b.classList.add('active');
        };
        hairStyleRow.appendChild(b);
      });

      const syncTitleSelections = () => {
        skinRow.querySelectorAll<HTMLElement>('.swatch').forEach((el) => {
          el.classList.toggle('active', el.dataset.skinId === save.chef.skin);
        });
        hairRow.querySelectorAll<HTMLElement>('.swatch').forEach((el) => {
          el.classList.toggle('active', el.dataset.hairCol === save.chef.hairColor);
        });
        hairStyleRow.querySelectorAll<HTMLElement>('.tab-pill').forEach((el) => {
          el.classList.toggle('active', el.dataset.hairStyle === save.chef.hairStyle);
        });
      };

      this.root.querySelector('#title-random-btn')?.addEventListener('click', () => {
        audio.tap();
        if (SKIN_TONES.length > 0) save.chef.skin = pickRandom(SKIN_TONES).id;
        if (HAIR_COLORS.length > 0) save.chef.hairColor = pickRandom(HAIR_COLORS).id;
        if (freeHairStyles.length > 0) save.chef.hairStyle = pickRandom(freeHairStyles).id;
        if (OUTFIT_COLORS.length > 0) save.chef.outfitColor = pickRandom(OUTFIT_COLORS).id;
        syncTitleSelections();
      });

      const animalRow = this.root.querySelector('#title-animal-row')!;
      CUSTOMERS.slice(0, 4).forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `tab-pill title-compact-pill ${save.favoriteAnimal === c.id ? 'active' : ''}`;
        b.textContent = c.name;
        b.onclick = () => {
          audio.tap();
          save.favoriteAnimal = c.id as AnimalId;
          animalRow.querySelectorAll('.tab-pill').forEach((el) => el.classList.remove('active'));
          b.classList.add('active');
        };
        animalRow.appendChild(b);
      });

      this.root.querySelectorAll('[data-ctrl]').forEach((btn) => {
        btn.addEventListener('click', () => {
          audio.tap();
          save.controlMode = (btn as HTMLElement).dataset.ctrl as 'walk' | 'teleport';
          this.root.querySelectorAll('[data-ctrl]').forEach((el) => el.classList.remove('active'));
          btn.classList.add('active');
        });
      });
    }

    this.root.querySelectorAll('[data-title-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.tap();
        save.difficultyMode = (btn as HTMLElement).dataset.titleDiff as DifficultyMode;
        persistSave(save);
        this.root.querySelectorAll('[data-title-diff]').forEach((el) => el.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    this.root.querySelectorAll('[data-title-qual]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.tap();
        const q = (btn as HTMLElement).dataset.titleQual as GraphicsQuality;
        save.graphicsQuality = q;
        persistSave(save);
        onQualityChange?.(q);
        this.root.querySelectorAll('[data-title-qual]').forEach((el) => el.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    this.root.querySelector('#title-start-btn')?.addEventListener('click', () => {
      audio.unlock();
      audio.tap();
      if (isNew) {
        const pInp = this.root.querySelector('#inp-player') as HTMLInputElement | null;
        const rInp = this.root.querySelector('#inp-rest') as HTMLInputElement | null;
        if (pInp?.value.trim()) save.playerName = pInp.value.trim().slice(0, 18);
        if (rInp?.value.trim()) save.restaurantName = rInp.value.trim().slice(0, 22);
        save.initialized = true;
        persistSave(save);
      }
      this.stop();
      this.root.innerHTML = '';
      onProceed();
    });

    const canvas = this.root.querySelector('#title-chef-canvas') as HTMLCanvasElement;
    const ctx = canvas.getContext('2d')!;
    const logicalW = 180;
    const logicalH = 170;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const petId = save.equippedPet && save.equippedPet !== 'none' ? save.equippedPet : null;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!document.hidden) {
        this.time += dt;
        ctx.clearRect(0, 0, logicalW, logicalH);
        drawChef(ctx, petId ? 108 : 90, 146, {
          appearance: save.chef,
          pose: 'celebrating',
          time: this.time,
          facing: 1,
          scale: petId ? 1.58 : 1.75
        });
        if (petId) {
          drawPet(ctx, 42, 144, {
            petId,
            time: this.time,
            facing: 1,
            moving: false,
            happy: true,
            scale: 0.9
          });
        }
      }
      this.animId = requestAnimationFrame(tick);
    };
    this.animId = requestAnimationFrame(tick);
  }

  public stop(): void {
    if (this.animId !== null) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
  }
}

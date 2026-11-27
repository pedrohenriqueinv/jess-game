import { drawChef } from '../art/chefRenderer';
import { drawPet } from '../art/petRenderer';
import { audio } from '../core/audio';
import { persistSave } from '../core/save';
import { DifficultyMode, GraphicsQuality, SaveData } from '../core/types';
import { getRestaurantDisplayName, RESTAURANT_ORDER } from '../data/restaurants';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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
    if (isNew) {
      save.equippedPet = 'clara';
    }
    if (isNew || save.lessonPending) {
      this.root.innerHTML = `<div class="modal-backdrop"><section class="wood-board wood-board-title welcome-card">
        <div class="board-sign">Bistrô dos Bichos</div>
        <div class="welcome-duo"><img src="./assets/sprites/chef_poses/celebrating.png" alt="Chef Bia"><img src="./assets/sprites/pets/pet_clara.png" alt="Clara"></div>
        <button type="button" class="btn-green" id="title-start-btn">Jogar</button>
      </section></div>`;
      this.root.querySelector('#title-start-btn')?.addEventListener(
        'click',
        () => {
          audio.unlock();
          save.initialized = true;
          persistSave(save);
          this.root.innerHTML = '';
          onProceed();
        },
        { once: true }
      );
      return;
    }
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
                    ${save.equippedPet === 'clara' ? '<small class="title-pet-note">🐾 Companheira: Clara</small>' : ''}
                  </div>
                </div>
                <div class="title-form-col">
                  <p class="title-intro">
                    ${`Bem-vinda de volta, ${safePlayerName}! Seu império tem ${save.unlockedRestaurants.length}/${totalRestaurants} restaurante(s) aberto(s) e ${save.reputation}⭐ de reputação.`}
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
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn-green" id="title-start-btn" style="flex:1;max-width:440px;font-size:18px;min-height:48px">
                🍳 Continuar Jornada
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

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

import { audio } from '../core/audio';
import { GraphicsQuality, RestaurantId, SaveData } from '../core/types';
import { getRestaurantDisplayName } from '../data/restaurants';
import { getUnclaimedAchievementCount, renderAchievementsTab } from './tabs/achievementsTab';
import { renderBookTab } from './tabs/bookTab';
import { renderDecorTab } from './tabs/decorTab';
import { renderMapTab } from './tabs/mapTab';
import { renderOpenDayTab } from './tabs/openDayTab';
import { renderSettingsTab } from './tabs/settingsTab';
import {
  DecorFilter,
  escapeHtml,
  HubTab,
  WardrobePreviewPose,
  WardrobeSubTab
} from './tabs/shared';
import { renderStaffTab } from './tabs/staffTab';
import { renderUpgradesTab } from './tabs/upgradesTab';
import { renderWardrobeTab } from './tabs/wardrobeTab';

export class HubModal {
  private root: HTMLElement;
  private activeTab: HubTab = 'open';
  private wardrobeSub: WardrobeSubTab = 'hats';
  private wardrobePose: WardrobePreviewPose = 'idle';
  private decorFilter: DecorFilter = 'all';
  private bookRestaurant: RestaurantId | null = null;
  private animId: number | null = null;
  private previewTime = 0;
  private confirmResetArmed = false;
  private onQualityChange?: (q: GraphicsQuality) => void;
  private onMusicChange?: () => void;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  public open(
    save: SaveData,
    initialTab: HubTab,
    onStartDay: (practice?: boolean) => void,
    onResetSave: () => void,
    onQualityChange?: (q: GraphicsQuality) => void,
    onMusicChange?: () => void
  ): void {
    this.activeTab = initialTab;
    this.wardrobePose = 'idle';
    this.bookRestaurant = null;
    this.confirmResetArmed = false;
    this.onQualityChange = onQualityChange;
    this.onMusicChange = onMusicChange;
    this.render(save, onStartDay, onResetSave, false, true);
  }

  public close(): void {
    if (this.animId !== null) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
    this.confirmResetArmed = false;
    this.root.innerHTML = '';
  }

  private render(
    save: SaveData,
    onStartDay: (practice?: boolean) => void,
    onResetSave: () => void,
    preserveBodyScroll = false,
    animateOpen = false
  ): void {
    if (this.animId !== null) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }

    const prevTabsScroll = this.root.querySelector('#hub-tabs')?.scrollLeft ?? 0;
    const prevBodyScroll = preserveBodyScroll ? (this.root.querySelector('#hub-body')?.scrollTop ?? 0) : 0;

    const restDisplayName = getRestaurantDisplayName(save.currentRestaurant, save);
    const unclaimedAchCount = getUnclaimedAchievementCount(save);
    const titles: Record<HubTab, string> = {
      open: restDisplayName,
      upgrades: 'MELHORIAS',
      staff: 'EQUIPE',
      wardrobe: 'VESTIÁRIO',
      decor: 'DECORAÇÃO',
      map: 'MAPA DA CIDADE',
      book: 'CARDÁPIO & BICHOS',
      achievements: 'CONQUISTAS',
      settings: 'CONFIGURAÇÕES'
    };

    const showOpenFooter = this.activeTab === 'open';

    this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="wood-board${animateOpen ? '' : ' no-pop'}">
          <div class="wood-inner">
            <div class="awning-header">
              <span class="coin-badge">⭐ ${save.reputation}</span>
              <div class="board-sign">${escapeHtml(titles[this.activeTab])}</div>
              <span class="coin-badge"><img src="./assets/sprites/ui/ui_coin.png" alt="" /> ${save.coins}</span>
            </div>
            <div class="hub-tabs-wrap" id="hub-tabs-wrap">
              <button type="button" class="hub-tabs-arrow hub-tabs-prev" id="hub-tabs-prev" aria-label="Rolar abas para a esquerda" title="Abas anteriores">◀</button>
              <div class="hub-tabs" id="hub-tabs" role="tablist">
                <button type="button" role="tab" aria-selected="${this.activeTab === 'open'}" class="tab-pill ${this.activeTab === 'open' ? 'active' : ''}" data-tab="open">🍳 Abrir Dia</button>
                <button type="button" role="tab" aria-selected="${this.activeTab === 'upgrades'}" class="tab-pill ${this.activeTab === 'upgrades' ? 'active' : ''}" data-tab="upgrades">🔥 Melhorias</button>
                <button type="button" role="tab" aria-selected="${this.activeTab === 'staff'}" class="tab-pill ${this.activeTab === 'staff' ? 'active' : ''}" data-tab="staff">🐾 Equipe</button>
                <button type="button" role="tab" aria-selected="${this.activeTab === 'wardrobe'}" class="tab-pill ${this.activeTab === 'wardrobe' ? 'active' : ''}" data-tab="wardrobe">👒 Vestiário</button>
                <button type="button" role="tab" aria-selected="${this.activeTab === 'decor'}" class="tab-pill ${this.activeTab === 'decor' ? 'active' : ''}" data-tab="decor">🌸 Decoração</button>
                <button type="button" role="tab" aria-selected="${this.activeTab === 'map'}" class="tab-pill ${this.activeTab === 'map' ? 'active' : ''}" data-tab="map">🗺️ Restaurantes</button>
                <button type="button" role="tab" aria-selected="${this.activeTab === 'book'}" class="tab-pill ${this.activeTab === 'book' ? 'active' : ''}" data-tab="book">📖 Cardápio</button>
                <button type="button" role="tab" aria-selected="${this.activeTab === 'achievements'}" class="tab-pill tab-pill-notify ${this.activeTab === 'achievements' ? 'active' : ''}" data-tab="achievements">🏆 Conquistas${unclaimedAchCount > 0 ? `<span class="tab-badge" aria-label="${unclaimedAchCount} conquista(s) para resgatar">${unclaimedAchCount}</span>` : ''}</button>
                <button type="button" role="tab" aria-selected="${this.activeTab === 'settings'}" class="tab-pill ${this.activeTab === 'settings' ? 'active' : ''}" data-tab="settings" aria-label="Configurações" title="Configurações">⚙️</button>
              </div>
              <button type="button" class="hub-tabs-arrow hub-tabs-next" id="hub-tabs-next" aria-label="Rolar abas para a direita" title="Mais abas">▶</button>
            </div>
            <div class="hub-body" id="hub-body"></div>
            ${
              showOpenFooter
                ? `<div class="modal-footer">
                     <button type="button" class="btn-green" id="btn-open-shift" style="flex:1;max-width:440px;font-size:18px;min-height:48px">
                       🍳 Abrir Restaurante!
                     </button>
                   </div>`
                : ''
            }
          </div>
        </div>
      </div>
    `;

    const tabsWrap = this.root.querySelector('#hub-tabs-wrap') as HTMLElement | null;
    const tabsEl = this.root.querySelector('#hub-tabs') as HTMLElement | null;
    const prevArrow = this.root.querySelector('#hub-tabs-prev') as HTMLButtonElement | null;
    const nextArrow = this.root.querySelector('#hub-tabs-next') as HTMLButtonElement | null;

    const updateTabsOverflow = () => {
      if (!tabsWrap || !tabsEl) return;
      const canScrollLeft = tabsEl.scrollLeft > 4;
      const canScrollRight = tabsEl.scrollLeft + tabsEl.clientWidth < tabsEl.scrollWidth - 4;
      tabsWrap.classList.toggle('has-prev', canScrollLeft);
      tabsWrap.classList.toggle('has-next', canScrollRight);
      tabsWrap.classList.toggle('at-end', !canScrollRight);
      if (prevArrow) prevArrow.disabled = !canScrollLeft;
      if (nextArrow) nextArrow.disabled = !canScrollRight;
    };

    if (tabsEl) {
      tabsEl.scrollLeft = prevTabsScroll;
      const activeBtn = tabsEl.querySelector('.tab-pill.active') as HTMLElement | null;
      if (activeBtn) {
        activeBtn.scrollIntoView?.({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
      tabsEl.addEventListener('scroll', updateTabsOverflow, { passive: true });
      updateTabsOverflow();
    }

    prevArrow?.addEventListener('click', () => {
      if (!tabsEl) return;
      audio.tap();
      tabsEl.scrollBy?.({ left: -160, behavior: 'smooth' });
    });
    nextArrow?.addEventListener('click', () => {
      if (!tabsEl) return;
      audio.tap();
      tabsEl.scrollBy?.({ left: 160, behavior: 'smooth' });
    });

    this.root.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.tap();
        this.activeTab = (btn as HTMLElement).dataset.tab as HubTab;
        this.confirmResetArmed = false;
        this.render(save, onStartDay, onResetSave, false);
      });
    });

    if (showOpenFooter) {
      this.root.querySelector('#btn-open-shift')?.addEventListener('click', () => {
        audio.unlock();
        audio.tap();
        this.close();
        onStartDay();
      });
    }

    const refreshSameScroll = () => this.render(save, onStartDay, onResetSave, true);
    const refreshResetScroll = () => this.render(save, onStartDay, onResetSave, false);

    const body = this.root.querySelector('#hub-body') as HTMLElement;
    switch (this.activeTab) {
      case 'open':
        renderOpenDayTab(body, save, refreshSameScroll);
        break;
      case 'upgrades':
        renderUpgradesTab(body, save, refreshSameScroll);
        break;
      case 'staff':
        renderStaffTab(body, save, refreshSameScroll);
        break;
      case 'wardrobe':
        renderWardrobeTab(
          body,
          save,
          {
            sub: this.wardrobeSub,
            pose: this.wardrobePose,
            previewTime: this.previewTime,
            setSub: (s) => {
              this.wardrobeSub = s;
            },
            setPose: (p) => {
              this.wardrobePose = p;
            },
            setPreviewTime: (t) => {
              this.previewTime = t;
            },
            setAnimId: (id) => {
              this.animId = id;
            }
          },
          refreshSameScroll,
          refreshResetScroll
        );
        break;
      case 'decor':
        renderDecorTab(
          body,
          save,
          this.decorFilter,
          (f) => {
            this.decorFilter = f;
          },
          refreshSameScroll,
          refreshResetScroll
        );
        break;
      case 'map':
        renderMapTab(body, save, refreshSameScroll);
        break;
      case 'book':
        renderBookTab(
          body,
          save,
          this.bookRestaurant,
          (rid) => {
            this.bookRestaurant = rid;
          },
          refreshResetScroll
        );
        break;
      case 'achievements':
        renderAchievementsTab(body, save, refreshSameScroll);
        break;
      case 'settings':
        renderSettingsTab(
          body,
          save,
          this.confirmResetArmed,
          (armed) => {
            this.confirmResetArmed = armed;
          },
          onResetSave,
          this.onQualityChange,
          refreshSameScroll,
          this.onMusicChange,
          () => {
            this.close();
            onStartDay(true);
          }
        );
        break;
    }

    if (preserveBodyScroll && prevBodyScroll > 0) {
      body.scrollTop = prevBodyScroll;
    }
  }
}

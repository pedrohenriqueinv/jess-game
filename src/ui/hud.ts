import { DifficultyMode, HudSnapshot, ItemId, RestaurantId, ShiftEventType } from '../core/types';
import { INGREDIENTS } from '../data/ingredients';
import { RecipeGuidePopover } from './recipeGuide';

const DIFFICULTY_BADGE: Record<DifficultyMode, string> = {
  cozy: '🌸 Aconchego',
  normal: '',
  hard: '⚡ Correria',
  extreme: '👑 Master'
};

export class HudView {
  private root: HTMLElement;
  private onTogglePause: () => void;
  private onToggleControl: () => void;
  private onToggleRecipeBook: () => void;
  private controlModeGetter: () => 'walk' | 'teleport';
  private recipeGuide: RecipeGuidePopover;
  private mounted = false;

  private elTimerPill: HTMLElement | null = null;
  private elTimerText: HTMLElement | null = null;
  private elCoinsPill: HTMLElement | null = null;
  private elCoinsText: HTMLElement | null = null;
  private elRepText: HTMLElement | null = null;
  private elDishesText: HTMLElement | null = null;
  private elComboPill: HTMLElement | null = null;
  private elFeverPill: HTMLElement | null = null;
  private elOvertimePill: HTMLElement | null = null;
  private elDiffPill: HTMLElement | null = null;
  private elEventPill: HTMLElement | null = null;
  private elRecipesBtn: HTMLButtonElement | null = null;
  private elCtrlBtn: HTMLButtonElement | null = null;
  private elCtrlIco: HTMLElement | null = null;
  private elCtrlLabel: HTMLElement | null = null;
  private elPauseBtn: HTMLButtonElement | null = null;
  private elHandsText: HTMLElement | null = null;
  private elSep: HTMLElement | null = null;
  private elHintText: HTMLElement | null = null;
  private coinPopTimer: ReturnType<typeof setTimeout> | null = null;

  // Dirty-check caches so unchanged HUD nodes never cause DOM/layout churn on iOS Safari
  private lastTimerText = '';
  private lastIsRush: boolean | null = null;
  private lastCoins = -1;
  private lastRep = -1;
  private lastDishesText = '';
  private lastCombo = -1;
  private lastFeverKey = '';
  private lastOvertimeKey = '';
  private lastDiffMode: DifficultyMode | null = null;
  private lastEventKey: string | null = null;
  private lastControlMode: 'walk' | 'teleport' | null = null;
  private lastHoldingKey = '';
  private lastHintText: string | null = null;
  private lastHasHint: boolean | null = null;
  private lastKitchenItems: ItemId[] = [];

  constructor(
    root: HTMLElement,
    controlModeGetter: () => 'walk' | 'teleport',
    onToggleControl: () => void,
    onTogglePause: () => void,
    onCloseRecipeGuide: () => void = () => {},
    onToggleRecipeBook: () => void = () => {}
  ) {
    this.root = root;
    this.controlModeGetter = controlModeGetter;
    this.onToggleControl = onToggleControl;
    this.onTogglePause = onTogglePause;
    this.onToggleRecipeBook = onToggleRecipeBook;
    this.recipeGuide = new RecipeGuidePopover(() => {
      this.syncRecipesButton();
      onCloseRecipeGuide();
    });
  }

  public show(): void {
    this.root.classList.remove('hidden');
  }

  public hide(): void {
    if (this.coinPopTimer !== null) {
      clearTimeout(this.coinPopTimer);
      this.coinPopTimer = null;
    }
    this.recipeGuide.unmount();
    this.root.classList.add('hidden');
    this.root.innerHTML = '';
    this.mounted = false;
    this.elTimerPill = null;
    this.elTimerText = null;
    this.elCoinsPill = null;
    this.elCoinsText = null;
    this.elRepText = null;
    this.elDishesText = null;
    this.elComboPill = null;
    this.elFeverPill = null;
    this.elOvertimePill = null;
    this.elDiffPill = null;
    this.elEventPill = null;
    this.elRecipesBtn = null;
    this.elCtrlBtn = null;
    this.elCtrlIco = null;
    this.elCtrlLabel = null;
    this.elPauseBtn = null;
    this.elHandsText = null;
    this.elSep = null;
    this.elHintText = null;
    this.resetCaches();
  }

  public isRecipeBookOpen(): boolean {
    return this.recipeGuide.isBookOpen();
  }

  public openRecipeBook(
    restId: RestaurantId,
    dayNumber: number,
    kitchenItems: ItemId[] = this.lastKitchenItems,
    restaurantDisplayName?: string
  ): void {
    this.ensureMounted();
    this.recipeGuide.openBook(restId, dayNumber, kitchenItems, undefined, restaurantDisplayName);
    this.syncRecipesButton();
  }

  public closeRecipeBook(): void {
    this.recipeGuide.closeBook();
    this.syncRecipesButton();
  }

  public toggleRecipeBook(
    restId: RestaurantId,
    dayNumber: number,
    kitchenItems: ItemId[] = this.lastKitchenItems,
    restaurantDisplayName?: string
  ): boolean {
    this.ensureMounted();
    const opened = this.recipeGuide.toggleBook(restId, dayNumber, kitchenItems, restaurantDisplayName);
    this.syncRecipesButton();
    return opened;
  }

  private syncRecipesButton(): void {
    if (!this.elRecipesBtn) return;
    const isOpen = this.recipeGuide.isBookOpen();
    this.elRecipesBtn.classList.toggle('is-active', isOpen);
    this.elRecipesBtn.setAttribute('aria-pressed', String(isOpen));
  }

  private resetCaches(): void {
    this.lastTimerText = '';
    this.lastIsRush = null;
    this.lastCoins = -1;
    this.lastRep = -1;
    this.lastDishesText = '';
    this.lastCombo = -1;
    this.lastFeverKey = '';
    this.lastOvertimeKey = '';
    this.lastDiffMode = null;
    this.lastEventKey = null;
    this.lastControlMode = null;
    this.lastHoldingKey = '';
    this.lastHintText = null;
    this.lastHasHint = null;
    this.lastKitchenItems = [];
  }

  private triggerCoinPop(): void {
    const pill = this.elCoinsPill ?? this.elCoinsText?.parentElement ?? null;
    if (!pill) return;
    if (this.coinPopTimer !== null) {
      clearTimeout(this.coinPopTimer);
      this.coinPopTimer = null;
    }
    pill.classList.remove('is-popping');
    void pill.offsetWidth;
    pill.classList.add('is-popping');
    this.coinPopTimer = setTimeout(() => {
      pill.classList.remove('is-popping');
      this.coinPopTimer = null;
    }, 220);
  }

  private syncControlButton(mode: 'walk' | 'teleport'): void {
    if (mode === this.lastControlMode) return;
    this.lastControlMode = mode;
    const isTeleport = mode === 'teleport';
    if (this.elCtrlIco) {
      this.elCtrlIco.textContent = isTeleport ? '⚡' : '👟';
    }
    if (this.elCtrlLabel) {
      this.elCtrlLabel.textContent = isTeleport ? ' Teleporte' : ' Andar';
    }
    if (this.elCtrlBtn) {
      this.elCtrlBtn.setAttribute(
        'aria-label',
        isTeleport ? 'Modo Teleporte — toque para trocar para Andar' : 'Modo Andar — toque para trocar para Teleporte'
      );
    }
  }

  private ensureMounted(): void {
    if (this.mounted) return;
    this.resetCaches();
    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-group hud-group-stats">
          <div class="hud-pill" id="hud-timer-pill">
            <img src="./assets/sprites/ui/ui_hourglass.png" alt="" />
            <span id="hud-timer-text">2:15</span>
          </div>
          <div class="hud-pill" id="hud-coins-pill">
            <img src="./assets/sprites/ui/ui_coin.png" alt="" />
            <span id="hud-coins-text">0</span>
          </div>
          <div class="hud-pill">
            <span id="hud-rep-text">⭐ 0</span>
          </div>
          <div class="hud-pill">
            <span id="hud-dishes-text">🍽️ 0/0</span>
          </div>
          <div class="hud-pill hud-combo hidden" id="hud-combo-pill">Combo x2</div>
          <div class="hud-pill hud-fever hidden" id="hud-fever-pill">✨ Ritmo 10s</div>
          <div class="hud-pill hud-overtime hidden" id="hud-overtime-pill">⭐ Hora Extra</div>
          <div class="hud-pill hud-diff hidden" id="hud-diff-pill"></div>
          <div class="hud-pill hud-event hidden" id="hud-event-pill"></div>
        </div>
        <div class="hud-group hud-group-actions">
          <button type="button" class="hud-btn" id="hud-recipes-btn" title="Livro de Receitas" aria-label="Abrir livro de receitas" aria-pressed="false">
            <span class="hud-btn-ico" aria-hidden="true">📖</span><span class="hud-btn-label"> Receitas</span>
          </button>
          <button type="button" class="hud-btn" id="hud-ctrl-btn" title="Alternar Andar/Teleporte" aria-label="Alternar Andar e Teleporte">
            <span class="hud-btn-ico" id="hud-ctrl-ico" aria-hidden="true">👟</span><span class="hud-btn-label" id="hud-ctrl-label"> Andar</span>
          </button>
          <button type="button" class="hud-btn" id="hud-pause-btn" title="Pausar" aria-label="Pausar jogo">
            <span class="hud-btn-ico" aria-hidden="true">⏸</span><span class="hud-btn-label"> Pausa</span>
          </button>
        </div>
      </div>
      <div class="hud-bottom">
        <div class="hud-bottom-pill">
          <span class="hud-hands" id="hud-hands-text">👐 Mãos livres</span>
          <span class="hud-sep hidden" id="hud-sep" aria-hidden="true">•</span>
          <span class="hud-hint hidden" id="hud-hint-text"></span>
        </div>
      </div>
    `;

    this.elTimerPill = this.root.querySelector('#hud-timer-pill');
    this.elTimerText = this.root.querySelector('#hud-timer-text');
    this.elCoinsPill = this.root.querySelector('#hud-coins-pill');
    this.elCoinsText = this.root.querySelector('#hud-coins-text');
    this.elRepText = this.root.querySelector('#hud-rep-text');
    this.elDishesText = this.root.querySelector('#hud-dishes-text');
    this.elComboPill = this.root.querySelector('#hud-combo-pill');
    this.elFeverPill = this.root.querySelector('#hud-fever-pill');
    this.elOvertimePill = this.root.querySelector('#hud-overtime-pill');
    this.elDiffPill = this.root.querySelector('#hud-diff-pill');
    this.elEventPill = this.root.querySelector('#hud-event-pill');
    this.elRecipesBtn = this.root.querySelector('#hud-recipes-btn');
    this.elCtrlBtn = this.root.querySelector('#hud-ctrl-btn');
    this.elCtrlIco = this.root.querySelector('#hud-ctrl-ico');
    this.elCtrlLabel = this.root.querySelector('#hud-ctrl-label');
    this.elPauseBtn = this.root.querySelector('#hud-pause-btn');
    this.elHandsText = this.root.querySelector('#hud-hands-text');
    this.elSep = this.root.querySelector('#hud-sep');
    this.elHintText = this.root.querySelector('#hud-hint-text');

    const stopPtr = (e: Event) => e.stopPropagation();

    this.elRecipesBtn?.addEventListener('pointerdown', stopPtr);
    this.elRecipesBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onToggleRecipeBook();
      this.syncRecipesButton();
    });

    this.elCtrlBtn?.addEventListener('pointerdown', stopPtr);
    this.elCtrlBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onToggleControl();
      this.syncControlButton(this.controlModeGetter());
    });

    this.elPauseBtn?.addEventListener('pointerdown', stopPtr);
    this.elPauseBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onTogglePause();
    });

    this.recipeGuide.mount(this.root);
    this.mounted = true;
  }

  public render(snap: HudSnapshot, totalCoins: number, reputation: number): void {
    this.ensureMounted();
    this.lastKitchenItems = snap.kitchenItems;

    const isEndless = snap.shiftMode === 'endless';
    let timerText: string;
    let isUrgent: boolean;
    if (isEndless) {
      const maxLives = Math.max(1, snap.endlessMaxLives || 3);
      const lives = Math.max(0, Math.min(maxLives, snap.endlessLives ?? maxLives));
      const wave = Math.max(1, snap.endlessWave || 1);
      timerText = `${'❤️'.repeat(lives)}${'🖤'.repeat(Math.max(0, maxLives - lives))} · O${wave}`;
      isUrgent = lives <= 1;
    } else {
      const mins = Math.floor(snap.timeLeft / 60);
      const secs = String(snap.timeLeft % 60).padStart(2, '0');
      timerText = `${mins}:${secs}${snap.isRush ? ' 🔥' : ''}`;
      isUrgent = snap.isRush;
    }
    if (this.elTimerPill && isUrgent !== this.lastIsRush) {
      this.lastIsRush = isUrgent;
      this.elTimerPill.classList.toggle('rush', isUrgent);
    }
    if (this.elTimerText && timerText !== this.lastTimerText) {
      this.lastTimerText = timerText;
      this.elTimerText.textContent = timerText;
    }

    const displayCoins = totalCoins + snap.dayCoins + snap.dayTips;
    if (this.elCoinsText && displayCoins !== this.lastCoins) {
      const increased = this.lastCoins >= 0 && displayCoins > this.lastCoins;
      this.lastCoins = displayCoins;
      this.elCoinsText.textContent = String(displayCoins);
      if (increased) {
        this.triggerCoinPop();
      }
    }

    if (this.elRepText && reputation !== this.lastRep) {
      this.lastRep = reputation;
      this.elRepText.textContent = `⭐ ${reputation}`;
    }

    const dishesText = isEndless
      ? `🍽️ ${snap.dishesServed}`
      : `🍽️ ${snap.dishesServed}/${snap.expectedCustomers}`;
    if (this.elDishesText && dishesText !== this.lastDishesText) {
      this.lastDishesText = dishesText;
      this.elDishesText.textContent = dishesText;
    }

    const displayCombo = snap.combo >= 2 ? snap.combo : 0;
    if (this.elComboPill && displayCombo !== this.lastCombo) {
      this.lastCombo = displayCombo;
      this.elComboPill.classList.toggle('hidden', displayCombo < 2);
      if (displayCombo >= 2) {
        this.elComboPill.textContent = `Combo x${displayCombo}`;
      }
    }

    const feverActive = Boolean(snap.feverActive);
    const feverSecs = feverActive ? Math.max(1, Math.ceil(snap.feverTimeLeft || 0)) : 0;
    const feverKey = feverActive ? `1:${feverSecs}` : '0:0';
    if (this.elFeverPill && feverKey !== this.lastFeverKey) {
      this.lastFeverKey = feverKey;
      this.elFeverPill.classList.toggle('hidden', !feverActive);
      if (feverActive) {
        this.elFeverPill.textContent = `✨ Ritmo ${feverSecs}s`;
      }
    }

    const overtimeKey = snap.isOvertime ? `1:${snap.overtimeDishes}` : '0:0';
    if (this.elOvertimePill && overtimeKey !== this.lastOvertimeKey) {
      this.lastOvertimeKey = overtimeKey;
      this.elOvertimePill.classList.toggle('hidden', !snap.isOvertime);
      if (snap.isOvertime) {
        this.elOvertimePill.textContent =
          snap.overtimeDishes > 0 ? `⭐ Hora Extra (+${snap.overtimeDishes})` : '⭐ Hora Extra!';
      }
    }

    if (this.elDiffPill && snap.difficultyMode !== this.lastDiffMode) {
      this.lastDiffMode = snap.difficultyMode;
      const label = DIFFICULTY_BADGE[snap.difficultyMode] || '';
      this.elDiffPill.classList.toggle('hidden', label.length === 0);
      if (label) this.elDiffPill.textContent = label;
    }

    const eventKey = `${snap.shiftEvent as ShiftEventType}|${snap.shiftEventTitle || ''}`;
    if (this.elEventPill && eventKey !== this.lastEventKey) {
      this.lastEventKey = eventKey;
      const showEv = snap.shiftEvent !== 'none' && Boolean(snap.shiftEventTitle);
      this.elEventPill.classList.toggle('hidden', !showEv);
      if (showEv && snap.shiftEventTitle) {
        this.elEventPill.textContent = snap.shiftEventTitle;
      }
    }

    this.syncControlButton(this.controlModeGetter());

    const holdingKey = snap.holding.length === 0 ? '__empty__' : snap.holding.join('|');
    if (this.elHandsText && holdingKey !== this.lastHoldingKey) {
      this.lastHoldingKey = holdingKey;
      const handsText =
        snap.holding.length === 0
          ? 'Mãos livres'
          : snap.holding.map((id) => INGREDIENTS[id]?.name || id).join(' + ');
      this.elHandsText.textContent = `👐 ${handsText}`;
    }

    const hint = (snap.tutorialHint || '').trim();
    const hasHint = hint.length > 0;
    if (hasHint !== this.lastHasHint) {
      this.lastHasHint = hasHint;
      this.elSep?.classList.toggle('hidden', !hasHint);
      this.elHintText?.classList.toggle('hidden', !hasHint);
    }
    if (this.elHintText && hint !== this.lastHintText) {
      this.lastHintText = hint;
      this.elHintText.textContent = hint;
    }

    this.recipeGuide.render(snap.selectedGuide, snap.holding, snap.kitchenItems);
    this.syncRecipesButton();
  }
}

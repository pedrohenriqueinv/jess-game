import './styles/main.css';
import { sprites } from './art/spriteLoader';
import { audio, DEFAULT_MUSIC_VOLUME } from './core/audio';
import { createDefaultSave, getRestaurantDay, loadSave, persistSave, resetSave } from './core/save';
import { DaySummaryResult, GraphicsQuality, ItemId, SaveData } from './core/types';
import { getUnlockedRecipesForDay } from './data/recipes';
import { getRestaurantDisplayName } from './data/restaurants';
import { buildForecast, GameEngine, HudSnapshot } from './engine/gameEngine';
import { captureShift, restoreShift } from './engine/checkpoint';
import { GameRenderer } from './engine/renderer';
import { HudView } from './ui/hud';
import { openPasswordGate } from './ui/passwordGate';
import { hydrateRecipeGuideCanvases, renderBookMode } from './ui/recipeGuide';
import type { DaySummaryModal } from './ui/daySummary';
import type { HubModal } from './ui/hubModal';
import type { TitleScreen } from './ui/titleScreen';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hudRoot = document.getElementById('hud-root') as HTMLElement;
const overlayRoot = document.getElementById('overlay-root') as HTMLElement;
const rotateHint = document.getElementById('rotate-hint') as HTMLElement;
const dismissRotate = document.getElementById('dismiss-rotate') as HTMLElement;

let save: SaveData = loadSave();
let engine: GameEngine | null = null;
let bgPreviewEngine: GameEngine | null = null;
let rafId: number | null = null;
let lastFrameTime = 0;
let rotateDismissed = false;
let pauseModalOpen = false;
let resizeScheduled = false;
let modalEpoch = 0;

const renderer = new GameRenderer(canvas);
let siteUnlocked = false;
let practice = false;
let checkpointAt = 0;
let storedTurn = false;

function lostShiftOwnership(): boolean {
  if (!storedTurn || !save.activeShiftId || practice) return false;
  const latest = loadSave();
  if (latest.activeShiftId === save.activeShiftId) return false;
  save = latest;
  stopLoop();
  engine = null;
  skipLesson.hidden = true;
  void showTitle();
  return true;
}

function saveTurn(): void {
  if (lostShiftOwnership()) return;
  if (!engine || engine.shiftEnded || practice) return;
  save.activeShift = captureShift(engine);
  checkpointAt = engine.simTime;
  storedTurn = persistSave(save);
}

const skipLesson = document.createElement('button');
skipLesson.type = 'button';
skipLesson.textContent = 'Pular tutorial';
skipLesson.className = 'btn-wood skip-lesson';
skipLesson.hidden = true;
canvas.parentElement!.appendChild(skipLesson);

function leavePractice(): void {
  practice = false;
  skipLesson.hidden = true;
  void openHub('open');
}

function endLesson(): void {
  if (!engine) return;
  if (practice) {
    leavePractice();
    return;
  }
  engine.lessonActive = false;
  save.lessonPending = false;
  saveTurn();
  skipLesson.hidden = true;
  engine?.flushHud();
}

skipLesson.addEventListener('click', () => {
  if (engine?.lessonActive && !engine.paused) endLesson();
});

function syncReducedMotionClass(): void {
  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.toggle('reduced-motion', Boolean(save.reducedMotion));
  }
}

function syncMusicPlayback(triggerPlay = false): void {
  audio.configure(save.soundEnabled, save.musicEnabled, save.vibrationEnabled);
  audio.setMusicVolume(save.musicVolume ?? DEFAULT_MUSIC_VOLUME);
  audio.setMusicSource('game');

  if (!save.musicEnabled) {
    audio.stopMusic();
  } else if (triggerPlay && siteUnlocked) {
    audio.startMusic();
  }
}

let titleScreenPromise: Promise<TitleScreen> | null = null;
let hubModalPromise: Promise<HubModal> | null = null;
let daySummaryPromise: Promise<DaySummaryModal> | null = null;

function getTitleScreen(): Promise<TitleScreen> {
  if (!titleScreenPromise) {
    titleScreenPromise = import('./ui/titleScreen')
      .then((m) => new m.TitleScreen(overlayRoot))
      .catch((err) => {
        titleScreenPromise = null;
        throw err;
      });
  }
  return titleScreenPromise;
}

function getHubModal(): Promise<HubModal> {
  if (!hubModalPromise) {
    hubModalPromise = import('./ui/hubModal')
      .then((m) => new m.HubModal(overlayRoot))
      .catch((err) => {
        hubModalPromise = null;
        throw err;
      });
  }
  return hubModalPromise;
}

function getDaySummary(): Promise<DaySummaryModal> {
  if (!daySummaryPromise) {
    daySummaryPromise = import('./ui/daySummary')
      .then((m) => new m.DaySummaryModal(overlayRoot))
      .catch((err) => {
        daySummaryPromise = null;
        throw err;
      });
  }
  return daySummaryPromise;
}

function renderStaticFrame(): void {
  if (engine) {
    renderer.render(engine);
  } else if (bgPreviewEngine) {
    renderer.render(bgPreviewEngine);
  }
}

function stopLoop(): void {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function tickLoop(now: number): void {
  if (!engine || engine.paused || engine.shiftEnded || document.hidden) {
    rafId = null;
    return;
  }
  const dt = Math.min(0.05, Math.max(0, (now - lastFrameTime) / 1000));
  lastFrameTime = now;
  const guided = engine.lessonActive;
  engine.update(dt);
  if (!engine || engine.shiftEnded) return;
  if (!practice && engine.simTime - checkpointAt >= 4) saveTurn();
  if (!engine) return;
  if (guided && !engine.lessonActive) {
    endLesson();
    if (!engine) return;
  }
  renderer.render(engine);

  if (engine && !engine.paused && !engine.shiftEnded && !document.hidden) {
    rafId = requestAnimationFrame(tickLoop);
  } else {
    rafId = null;
  }
}

function startLoop(): void {
  if (rafId !== null) return;
  if (!engine || engine.paused || engine.shiftEnded || document.hidden) return;
  lastFrameTime = performance.now();
  rafId = requestAnimationFrame(tickLoop);
}

const hud = new HudView(
  hudRoot,
  () => save.controlMode,
  () => {
    save.controlMode = save.controlMode === 'walk' ? 'teleport' : 'walk';
    if (practice && engine) engine.save.controlMode = save.controlMode;
    if (practice) persistSave(save);
    else saveTurn();
    audio.tap();
    engine?.flushHud();
  },
  () => {
    if (!engine || engine.shiftEnded) return;
    pauseShift();
  },
  () => {
    audio.tap();
    engine?.closeRecipeGuide();
  },
  () => {
    if (!engine || engine.shiftEnded) return;
    audio.tap();
    engine.closeRecipeGuide();
    const restId = engine.rest.id;
    hud.toggleRecipeBook(
      restId,
      engine.forecast.dayNumber,
      engine.getAvailableKitchenItems(),
      getRestaurantDisplayName(restId, save)
    );
  }
);

function checkOrientation(): void {
  if (rotateDismissed) {
    rotateHint.classList.add('hidden');
    return;
  }
  const vw = window.visualViewport?.width ?? window.innerWidth;
  const vh = window.visualViewport?.height ?? window.innerHeight;
  const isNarrowPortrait = vw < 540 && vh > vw * 1.15;
  rotateHint.classList.toggle('hidden', !isNarrowPortrait);
}

function performResize(): void {
  resizeScheduled = false;
  renderer.resize();
  checkOrientation();
  if (rafId === null) {
    renderStaticFrame();
  }
}

function scheduleResize(): void {
  if (resizeScheduled) return;
  resizeScheduled = true;
  requestAnimationFrame(performResize);
}

dismissRotate.addEventListener('click', () => {
  audio.unlock();
  rotateDismissed = true;
  rotateHint.classList.add('hidden');
});

function pauseShift(): void {
  if (!engine || engine.shiftEnded) return;
  engine.paused = true;
  skipLesson.hidden = true;
  audio.setPaused(true);
  stopLoop();
  renderer.render(engine);
  if (!pauseModalOpen) {
    openPauseModal();
  }
}

function resumeShift(): void {
  pauseModalOpen = false;
  overlayRoot.innerHTML = '';
  if (engine && !engine.shiftEnded) {
    engine.paused = false;
    skipLesson.hidden = !engine.lessonActive;
    audio.unlock();
    audio.setPaused(false);
    if (save.musicEnabled) audio.startMusic();
    engine.flushHud();
    startLoop();
  }
}

const QUALITY_CYCLE: GraphicsQuality[] = ['high', 'medium', 'low'];
const QUALITY_LABEL: Record<GraphicsQuality, string> = {
  high: '✨ Gráficos: Alto (RT 2D)',
  medium: '🌟 Gráficos: Médio',
  low: '⚡ Gráficos: Desempenho'
};

function openPauseModal(): void {
  pauseModalOpen = true;
  let showingRecipes = false;
  let selectedPauseDish: ItemId | undefined;

  const renderPause = () => {
    if (showingRecipes) {
      const restId = engine ? engine.rest.id : save.currentRestaurant;
      const dayNum = engine ? engine.forecast.dayNumber : getRestaurantDay(save, restId);
      const unlocked = getUnlockedRecipesForDay(restId, dayNum);
      const kitchenItems = engine ? engine.getAvailableKitchenItems() : [];
      const { html, activeDishId } = renderBookMode(
        restId,
        unlocked,
        kitchenItems,
        selectedPauseDish,
        getRestaurantDisplayName(restId, save)
      );
      if (activeDishId) selectedPauseDish = activeDishId;

      overlayRoot.innerHTML = `
        <div class="modal-backdrop">
          <div class="wood-board" style="max-width:440px">
            <div class="wood-inner">
              <div class="awning-header">
                <div class="board-sign">LIVRO DE RECEITAS</div>
              </div>
              <div class="hub-body" style="display:flex;flex-direction:column;gap:10px">
                <div class="pause-recipes-wrap">${html}</div>
                <button class="btn-wood" id="p-recipes-back" style="min-height:44px">⬅ Voltar para Pausa</button>
              </div>
            </div>
          </div>
        </div>
      `;

      hydrateRecipeGuideCanvases(overlayRoot);
      overlayRoot.querySelectorAll<HTMLElement>('[data-rg-dish]').forEach((btn) => {
        btn.addEventListener('click', () => {
          audio.tap();
          selectedPauseDish = btn.dataset.rgDish as ItemId;
          renderPause();
        });
      });
      const backToPause = () => {
        audio.tap();
        showingRecipes = false;
        renderPause();
      };
      overlayRoot.querySelector('#p-recipes-back')?.addEventListener('click', backToPause);
      overlayRoot.querySelector('#rg-close-btn')?.addEventListener('click', backToPause);
      return;
    }

    overlayRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="wood-board" style="max-width:380px">
          <div class="wood-inner">
            <div class="awning-header">
              <div class="board-sign">PAUSA</div>
            </div>
            <div class="hub-body" style="display:flex;flex-direction:column;gap:10px;align-items:stretch">
              <button class="btn-green" id="p-resume" style="min-height:46px">▶ Continuar Expediente</button>
              <button class="btn-wood" id="p-recipes" style="min-height:44px">📖 Livro de Receitas</button>
              <button class="btn-wood" id="p-ctrl" style="min-height:44px">
                ${save.controlMode === 'walk' ? '⚡ Trocar para Teleporte' : '👟 Trocar para Andar Rápido'}
              </button>
              <button class="btn-wood" id="p-qual" style="min-height:44px">
                ${QUALITY_LABEL[save.graphicsQuality || 'high']}
              </button>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
                <button class="btn-wood" id="p-sfx" style="min-height:44px" aria-label="Alternar efeitos sonoros">
                  ${save.soundEnabled ? '🔊 Som: ON' : '🔇 Som: OFF'}
                </button>
                <button class="btn-wood" id="p-mus" style="min-height:44px" aria-label="Alternar música">
                  ${save.musicEnabled ? '🎵 Música: ON' : '🎵 Música: OFF'}
                </button>
              </div>
              <div class="music-volume-row">
                <label for="p-vol-slider">🔉 Volume</label>
                <input id="p-vol-slider" class="music-vol-slider" type="range" min="0" max="100" step="5" value="${Math.round((save.musicVolume ?? DEFAULT_MUSIC_VOLUME) * 100)}" aria-label="Volume da música" />
                <span id="p-vol-label" class="music-vol-pct">${Math.round((save.musicVolume ?? DEFAULT_MUSIC_VOLUME) * 100)}%</span>
              </div>
              <button class="btn-wood btn-danger" id="p-end" style="min-height:44px">
                ${engine?.forecast.shiftMode === 'endless' ? '🏁 Encerrar Noite Agora' : '🏁 Encerrar Dia Agora'}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    overlayRoot.querySelector('#p-resume')?.addEventListener('click', () => {
      audio.tap();
      resumeShift();
    });
    overlayRoot.querySelector('#p-recipes')?.addEventListener('click', () => {
      audio.tap();
      showingRecipes = true;
      renderPause();
    });
    overlayRoot.querySelector('#p-ctrl')?.addEventListener('click', () => {
      save.controlMode = save.controlMode === 'walk' ? 'teleport' : 'walk';
      if (practice && engine) engine.save.controlMode = save.controlMode;
      if (practice) persistSave(save);
      else saveTurn();
      audio.tap();
      resumeShift();
    });
    overlayRoot.querySelector('#p-qual')?.addEventListener('click', () => {
      const curIdx = QUALITY_CYCLE.indexOf(save.graphicsQuality || 'high');
      const nextQual = QUALITY_CYCLE[(curIdx + 1) % QUALITY_CYCLE.length];
      save.graphicsQuality = nextQual;
      renderer.setQuality(nextQual);
      persistSave(save);
      audio.tap();
      renderStaticFrame();
      renderPause();
    });
    overlayRoot.querySelector('#p-sfx')?.addEventListener('click', () => {
      save.soundEnabled = !save.soundEnabled;
      audio.configure(save.soundEnabled, save.musicEnabled, save.vibrationEnabled);
      persistSave(save);
      if (save.soundEnabled) audio.tap();
      renderPause();
    });
    overlayRoot.querySelector('#p-mus')?.addEventListener('click', () => {
      save.musicEnabled = !save.musicEnabled;
      if (save.musicEnabled) audio.unlock();
      persistSave(save);
      audio.tap();
      syncMusicPlayback(save.musicEnabled);
      renderPause();
    });
    const pVolSlider = overlayRoot.querySelector('#p-vol-slider') as HTMLInputElement | null;
    const pVolLabel = overlayRoot.querySelector('#p-vol-label') as HTMLElement | null;
    pVolSlider?.addEventListener('input', () => {
      const vol = Math.max(0, Math.min(1, Number(pVolSlider.value) / 100));
      save.musicVolume = vol;
      if (save.musicEnabled && vol > 0) audio.unlock();
      audio.setMusicVolume(vol);
      if (pVolLabel) pVolLabel.textContent = `${Math.round(vol * 100)}%`;
      persistSave(save);
    });
    overlayRoot.querySelector('#p-end')?.addEventListener('click', () => {
      pauseModalOpen = false;
      overlayRoot.innerHTML = '';
      if (engine) {
        engine.paused = false;
        audio.setPaused(false);
        stopLoop();
        engine.finishDay();
      }
    });
  };
  renderPause();
}

async function openHub(tab: 'open' | 'upgrades' = 'open'): Promise<void> {
  const epoch = ++modalEpoch;
  skipLesson.hidden = true;
  stopLoop();
  pauseModalOpen = false;
  engine = null;
  hud.hide();
  audio.setPaused(false);
  audio.setMusicTheme(save.currentRestaurant);
  syncMusicPlayback(save.musicEnabled);

  const forecast = buildForecast(save);
  bgPreviewEngine = new GameEngine(save, forecast, () => {}, () => {});
  bgPreviewEngine.paused = true;
  renderer.resize();
  renderer.render(bgPreviewEngine);

  const hubModal = await getHubModal();
  if (epoch !== modalEpoch) return;

  hubModal.open(
    save,
    tab,
    (rehearse = false) => startShift(rehearse),
    () => {
      save = resetSave();
      syncReducedMotionClass();
      renderer.setQuality(save.graphicsQuality || 'high');
      syncMusicPlayback(false);
      hubModal.close();
      void showTitle();
    },
    (q) => {
      renderer.setQuality(q);
      renderStaticFrame();
    },
    () => syncMusicPlayback(save.musicEnabled)
  );
}

function startShift(rehearse = false): void {
  practice = rehearse;
  ++modalEpoch;
  stopLoop();
  pauseModalOpen = false;
  bgPreviewEngine = null;
  syncReducedMotionClass();
  renderer.setQuality(save.graphicsQuality || 'high');
  const shiftSave = rehearse ? createDefaultSave() : save;
  if (rehearse) {
    shiftSave.controlMode = save.controlMode;
    shiftSave.chef = save.chef;
    shiftSave.reducedMotion = save.reducedMotion;
  }
  audio.setMusicTheme(shiftSave.currentRestaurant);
  const forecast = buildForecast(shiftSave);

  engine = new GameEngine(
    shiftSave,
    forecast,
    (snap: HudSnapshot) => {
      hud.render(snap, save.coins, save.reputation);
    },
    async (result: DaySummaryResult) => {
      skipLesson.hidden = true;
      if (practice) {
        leavePractice();
        return;
      }
      if (lostShiftOwnership()) return;
      save.activeShiftId = undefined;
      save.activeShift = undefined;
      const sumEpoch = modalEpoch;
      stopLoop();
      persistSave(save);
      hud.hide();
      const daySummary = await getDaySummary();
      if (sumEpoch !== modalEpoch) return;
      daySummary.open(
        save,
        result,
        (nextTab) => {
          void openHub(nextTab);
        },
        () => {
          startShift();
        }
      );
    }
  );

  const recovered = !rehearse && !!save.activeShift && restoreShift(engine, save.activeShift);
  if (!recovered && (rehearse || save.lessonPending)) engine.beginLesson();
  checkpointAt = engine.simTime;
  if (!rehearse) {
    save.activeShiftId =
      typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : Date.now().toString(36) + Math.random().toString(36).slice(2);
    save.activeShift = captureShift(engine);
    storedTurn = persistSave(save);
  }
  skipLesson.hidden = !engine.lessonActive;
  hud.show();
  audio.unlock();
  audio.setPaused(false);
  syncMusicPlayback(true);
  renderer.resize();
  engine.flushHud();
  renderer.render(engine);
  if (recovered) pauseShift();
  else startLoop();
}

async function showTitle(): Promise<void> {
  const epoch = ++modalEpoch;
  stopLoop();
  pauseModalOpen = false;
  engine = null;
  hud.hide();
  audio.setPaused(false);
  audio.setMusicTheme(save.currentRestaurant);
  syncMusicPlayback(save.musicEnabled);

  if (save.initialized && !save.lessonPending) {
    bgPreviewEngine = new GameEngine(save, buildForecast(save), () => {}, () => {});
    bgPreviewEngine.paused = true;
    renderer.resize();
    renderer.render(bgPreviewEngine);
  }

  const titleScreen = await getTitleScreen();
  if (epoch !== modalEpoch) return;

  titleScreen.open(
    save,
    () => {
      audio.unlock();
      syncMusicPlayback(save.musicEnabled);
      if (save.lessonPending || save.activeShift) startShift();
      else void openHub('open');
    },
    (q) => {
      renderer.setQuality(q);
      renderStaticFrame();
    }
  );
}

// Global WebAudio gesture unlock (iOS Safari + desktop): unlock AudioContext and ensure BGM starts on first interaction
const unlockOnGesture = () => {
  audio.unlock();
  if (siteUnlocked && save.musicEnabled && !pauseModalOpen && !(engine && engine.paused)) {
    syncMusicPlayback(true);
  }
};
window.addEventListener('pointerdown', unlockOnGesture, { passive: true });
window.addEventListener('touchstart', unlockOnGesture, { passive: true });
window.addEventListener('keydown', unlockOnGesture, { passive: true });

// Pointer Events (unified touch, pen, mouse) with primary-pointer & iOS callout/zoom guards
let contact: { id: number; x: number; y: number } | null = null;
canvas.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button !== 0 || !engine || engine.paused || engine.shiftEnded) return;
  audio.unlock();
  contact = { id: e.pointerId, x: e.clientX, y: e.clientY };
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // ignore synthetic/unsupported pointer capture
  }
});
canvas.addEventListener('pointerup', (e) => {
  const start = contact;
  if (!start || start.id !== e.pointerId) return;
  contact = null;
  if (
    document.elementFromPoint(e.clientX, e.clientY) !== canvas ||
    Math.hypot(start.x - e.clientX, start.y - e.clientY) > 22
  ) {
    return;
  }
  const pt = renderer.clientToWorld(e.clientX, e.clientY);
  engine?.handleWorldTap(pt.x, pt.y);
});
canvas.addEventListener('lostpointercapture', () => {
  contact = null;
});
canvas.addEventListener('pointercancel', () => {
  contact = null;
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

// P0 Silent Desktop Keyboard Shortcuts (invisible on mobile, zero extra UI)
window.addEventListener('keydown', (e) => {
  if (!siteUnlocked || e.ctrlKey || e.metaKey || e.altKey) return;
  const active = document.activeElement as HTMLElement | null;
  if (
    active &&
    (active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.tagName === 'SELECT' ||
      active.isContentEditable)
  ) {
    return;
  }

  const code = e.code;

  if (code === 'KeyM') {
    if (e.repeat) return;
    e.preventDefault();
    save.musicEnabled = !save.musicEnabled;
    if (save.musicEnabled) audio.unlock();
    persistSave(save);
    syncMusicPlayback(save.musicEnabled);
    if (pauseModalOpen) {
      openPauseModal();
    }
    return;
  }

  if (code === 'Escape' || code === 'KeyP') {
    if (e.repeat) return;
    if (pauseModalOpen) {
      e.preventDefault();
      audio.tap();
      resumeShift();
      return;
    }
    if (engine && !engine.shiftEnded) {
      if (code === 'Escape' && (hud.isRecipeBookOpen() || engine.selectedGuideCustomerId !== null)) {
        e.preventDefault();
        audio.tap();
        hud.closeRecipeBook();
        engine.closeRecipeGuide();
        return;
      }
      if (!engine.paused) {
        e.preventDefault();
        audio.tap();
        pauseShift();
      }
    }
    return;
  }

  if (!engine || engine.paused || engine.shiftEnded || pauseModalOpen) return;

  if (code === 'KeyR') {
    if (e.repeat) return;
    e.preventDefault();
    audio.tap();
    engine.closeRecipeGuide();
    const restId = engine.rest.id;
    hud.toggleRecipeBook(
      restId,
      engine.forecast.dayNumber,
      engine.getAvailableKitchenItems(),
      getRestaurantDisplayName(restId, save)
    );
    return;
  }

  if (code === 'Space') {
    if (e.repeat) return;
    if (engine.claraAbilityReady) {
      e.preventDefault();
      audio.unlock();
      engine.triggerClaraAbility();
    }
    return;
  }

  if (
    code === 'Digit1' ||
    code === 'Digit2' ||
    code === 'Digit3' ||
    code === 'Digit4' ||
    code === 'Digit5'
  ) {
    if (e.repeat) return;
    const idx = Number(code.charAt(5)) - 1;
    const pantryStations = engine.stations.filter((s) => s.bp.type === 'ingredient');
    const st = pantryStations[idx];
    if (st) {
      e.preventDefault();
      audio.unlock();
      engine.handleWorldTap(st.bp.x + st.bp.w * 0.5, st.bp.y + st.bp.h * 0.5);
    }
  }
});

function handleAppHide(): void {
  if (engine && !engine.shiftEnded && !practice) saveTurn();
  else persistSave(save);
  skipLesson.hidden = true;
  audio.suspendForBackground();
  stopLoop();
  if (engine && !engine.paused && !engine.shiftEnded) {
    engine.paused = true;
    if (!pauseModalOpen) {
      openPauseModal();
    }
  }
}

function handleAppShow(): void {
  audio.resumeFromForeground();
  scheduleResize();
  if (engine && !engine.paused && !engine.shiftEnded && !document.hidden) {
    startLoop();
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    handleAppHide();
  } else {
    handleAppShow();
  }
});

window.addEventListener('pagehide', handleAppHide);
window.addEventListener('pageshow', handleAppShow);

window.addEventListener('resize', scheduleResize);
window.visualViewport?.addEventListener('resize', scheduleResize);
window.addEventListener('orientationchange', () => {
  scheduleResize();
  window.setTimeout(scheduleResize, 160);
  window.setTimeout(scheduleResize, 360);
});

async function bootstrap(): Promise<void> {
  syncReducedMotionClass();
  renderer.setQuality(save.graphicsQuality || 'high');
  renderer.resize();
  checkOrientation();
  const warmKitchen = () => {
    void sprites.preloadAll();
  };
  requestAnimationFrame(() => requestAnimationFrame(warmKitchen));
  audio.configure(save.soundEnabled, save.musicEnabled, save.vibrationEnabled);
  audio.setMusicVolume(save.musicVolume ?? DEFAULT_MUSIC_VOLUME);
  audio.setMusicSource('game');
  await openPasswordGate(overlayRoot);
  siteUnlocked = true;
  if (save.activeShift) startShift();
  else await showTitle();
}

void bootstrap();

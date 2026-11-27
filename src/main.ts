import './styles/main.css';
import { sprites } from './art/spriteLoader';
import { audio } from './core/audio';
import { getRestaurantDay, loadSave, persistSave, resetSave } from './core/save';
import { spotifyPlayer } from './core/spotifyPlayer';
import { DaySummaryResult, GraphicsQuality, ItemId, MusicSource, SaveData } from './core/types';
import { getUnlockedRecipesForDay } from './data/recipes';
import { getRestaurantDisplayName } from './data/restaurants';
import { buildForecast, GameEngine, HudSnapshot } from './engine/gameEngine';
import { GameRenderer } from './engine/renderer';
import { HudView } from './ui/hud';
import { MusicDock } from './ui/musicDock';
import { openPasswordGate } from './ui/passwordGate';
import { hydrateRecipeGuideCanvases, renderBookMode } from './ui/recipeGuide';
import type { DaySummaryModal } from './ui/daySummary';
import type { HubModal } from './ui/hubModal';
import type { TitleScreen } from './ui/titleScreen';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hudRoot = document.getElementById('hud-root') as HTMLElement;
const overlayRoot = document.getElementById('overlay-root') as HTMLElement;
const musicDockRoot = document.getElementById('music-dock') as HTMLElement;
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

function syncMusicPlayback(triggerPlay = false): void {
  audio.configure(save.soundEnabled, save.musicEnabled, save.vibrationEnabled);
  audio.setMusicVolume(save.musicVolume ?? 0.28);
  audio.setMusicSource(save.musicSource);

  if (!save.musicEnabled) {
    spotifyPlayer.pause();
    audio.stopMusic();
  } else if (save.musicSource === 'spotify') {
    audio.stopMusic();
    if (triggerPlay && siteUnlocked && !spotifyPlayer.getQueueStatus().isPlaying) {
      spotifyPlayer.play();
    }
  } else {
    spotifyPlayer.pause();
    if (triggerPlay && siteUnlocked) {
      audio.startMusic();
    }
  }

  if (siteUnlocked) {
    musicDock.sync(save);
  }
}

const musicDock = new MusicDock(musicDockRoot, {
  onSwitchSource: (nextSource: MusicSource) => {
    if (save.musicSource === nextSource) return;
    save.musicSource = nextSource;
    persistSave(save);
    audio.unlock();
    audio.tap();
    syncMusicPlayback(true);
  },
  onToggleMusicEnabled: () => {
    save.musicEnabled = !save.musicEnabled;
    persistSave(save);
    audio.unlock();
    audio.tap();
    syncMusicPlayback(save.musicEnabled);
  },
  onChangeVolume: (volume: number) => {
    save.musicVolume = volume;
    audio.setMusicVolume(volume);
    persistSave(save);
  },
  onNextRandom: () => {
    audio.unlock();
    audio.tap();
    spotifyPlayer.nextRandom(save.musicEnabled && save.musicSource === 'spotify');
    musicDock.sync(save);
  }
});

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
  engine.update(dt);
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
    persistSave(save);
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
    const restId = save.currentRestaurant;
    hud.toggleRecipeBook(
      restId,
      getRestaurantDay(save, restId),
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
      const restId = save.currentRestaurant;
      const dayNum = getRestaurantDay(save, restId);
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
              <button class="btn-wood" id="p-mus-src" style="min-height:44px">
                ${save.musicSource === 'spotify' ? '🎧 Trilha: Playlist Spotify' : '🎹 Trilha: Música do Jogo'}
              </button>
              <div class="music-volume-row">
                <label for="p-vol-slider">🔉 Volume</label>
                <input id="p-vol-slider" class="music-vol-slider" type="range" min="0" max="100" step="5" value="${Math.round((save.musicVolume ?? 0.28) * 100)}" aria-label="Volume da música" />
                <span id="p-vol-label" class="music-vol-pct">${Math.round((save.musicVolume ?? 0.28) * 100)}%</span>
              </div>
              <button class="btn-wood btn-danger" id="p-end" style="min-height:44px">🏁 Encerrar Dia Agora</button>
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
      persistSave(save);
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
    overlayRoot.querySelector('#p-mus-src')?.addEventListener('click', () => {
      save.musicSource = save.musicSource === 'spotify' ? 'game' : 'spotify';
      audio.unlock();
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
      audio.setMusicVolume(vol);
      if (pVolLabel) pVolLabel.textContent = `${Math.round(vol * 100)}%`;
      persistSave(save);
      musicDock.sync(save);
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
  stopLoop();
  pauseModalOpen = false;
  engine = null;
  hud.hide();
  audio.setPaused(false);
  audio.setMusicTheme(save.currentRestaurant);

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
    () => startShift(),
    () => {
      save = resetSave();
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

function startShift(): void {
  ++modalEpoch;
  stopLoop();
  pauseModalOpen = false;
  bgPreviewEngine = null;
  renderer.setQuality(save.graphicsQuality || 'high');
  audio.setMusicTheme(save.currentRestaurant);
  const forecast = buildForecast(save);

  engine = new GameEngine(
    save,
    forecast,
    (snap: HudSnapshot) => {
      hud.render(snap, save.coins, save.reputation);
    },
    async (result: DaySummaryResult) => {
      const sumEpoch = modalEpoch;
      stopLoop();
      persistSave(save);
      hud.hide();
      const daySummary = await getDaySummary();
      if (sumEpoch !== modalEpoch) return;
      daySummary.open(save, result, (nextTab) => {
        void openHub(nextTab);
      });
    }
  );

  hud.show();
  audio.unlock();
  audio.setPaused(false);
  syncMusicPlayback(true);
  renderer.resize();
  renderer.render(engine);
  startLoop();
}

async function showTitle(): Promise<void> {
  const epoch = ++modalEpoch;
  stopLoop();
  pauseModalOpen = false;
  engine = null;
  hud.hide();
  audio.setMusicTheme(save.currentRestaurant);

  const forecast = buildForecast(save);
  bgPreviewEngine = new GameEngine(save, forecast, () => {}, () => {});
  bgPreviewEngine.paused = true;
  renderer.resize();
  renderer.render(bgPreviewEngine);

  const titleScreen = await getTitleScreen();
  if (epoch !== modalEpoch) return;

  titleScreen.open(
    save,
    () => {
      audio.unlock();
      syncMusicPlayback(true);
      void openHub('open');
    },
    (q) => {
      renderer.setQuality(q);
      renderStaticFrame();
    }
  );
}

// Global iOS Safari WebAudio gesture unlock
const unlockOnGesture = () => {
  audio.unlock();
};
window.addEventListener('pointerdown', unlockOnGesture, { passive: true });
window.addEventListener('touchstart', unlockOnGesture, { passive: true });

// Pointer Events (unified touch, pen, mouse) with primary-pointer & iOS callout/zoom guards
canvas.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (e.cancelable) e.preventDefault();
  audio.unlock();
  if (!engine || engine.paused || engine.shiftEnded) return;
  const pt = renderer.clientToWorld(e.clientX, e.clientY);
  engine.handleWorldTap(pt.x, pt.y);
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

function handleAppHide(): void {
  persistSave(save);
  audio.suspendForBackground();
  spotifyPlayer.handleAppHide();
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
  if (siteUnlocked) {
    spotifyPlayer.handleAppShow(save.musicEnabled && save.musicSource === 'spotify');
  }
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
  renderer.setQuality(save.graphicsQuality || 'high');
  renderer.resize();
  checkOrientation();
  await sprites.preloadAll();
  audio.configure(save.soundEnabled, save.musicEnabled, save.vibrationEnabled);
  audio.setMusicSource(save.musicSource);
  await openPasswordGate(overlayRoot);
  siteUnlocked = true;
  musicDock.show(save);
  syncMusicPlayback(save.musicEnabled && save.musicSource === 'spotify');
  await showTitle();
}

void bootstrap();

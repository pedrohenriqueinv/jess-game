import { audio } from '../../core/audio';
import { persistSave } from '../../core/save';
import { DifficultyMode, GraphicsQuality, SaveData } from '../../core/types';

export function renderSettingsTab(
  body: HTMLElement,
  save: SaveData,
  confirmResetArmed: boolean,
  setConfirmResetArmed: (armed: boolean) => void,
  onResetSave: () => void,
  onQualityChange: ((q: GraphicsQuality) => void) | undefined,
  refresh: () => void,
  onMusicChange?: () => void
): void {
  const supportsVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  const qualOpts: { id: GraphicsQuality; label: string }[] = [
    { id: 'high', label: '✨ Alto / Ray Tracing 2D' },
    { id: 'medium', label: '🌟 Médio' },
    { id: 'low', label: '⚡ Desempenho' }
  ];
  const diffOpts: { id: DifficultyMode; label: string }[] = [
    { id: 'cozy', label: '🌸 Aconchego' },
    { id: 'normal', label: '🔥 Clássico' },
    { id: 'hard', label: '⚡ Correria' },
    { id: 'extreme', label: '👑 Chef Master' }
  ];

  body.innerHTML = `
    <div class="grid-cards grid-cards-wide">
      <div class="parchment-card">
        <strong class="font-title">Qualidade Gráfica (Ray Tracing 2D)</strong>
        <small style="font-size:11.5px;color:#6A3516">Luzes dinâmicas, sombras 2D, reflexos no piso e God Rays.</small>
        <div style="display:flex;flex-direction:column;gap:6px;width:100%">
          ${qualOpts
            .map(
              (q) =>
                `<button type="button" class="tab-pill ${save.graphicsQuality === q.id ? 'active' : ''}" data-set-qual="${q.id}">${q.label}</button>`
            )
            .join('')}
        </div>
      </div>
      <div class="parchment-card">
        <strong class="font-title">Dificuldade Padrão</strong>
        <div class="difficulty-grid" style="width:100%">
          ${diffOpts
            .map(
              (d) =>
                `<button type="button" class="tab-pill ${save.difficultyMode === d.id ? 'active' : ''}" data-set-diff="${d.id}">${d.label}</button>`
            )
            .join('')}
        </div>
      </div>
      <div class="parchment-card">
        <strong class="font-title">Áudio &amp; Vibração</strong>
        <button type="button" class="tab-pill ${save.soundEnabled ? 'active' : ''}" id="set-sfx">🔊 Efeitos: ${save.soundEnabled ? 'Ligado' : 'Desligado'}</button>
        <button type="button" class="tab-pill ${save.musicEnabled ? 'active' : ''}" id="set-mus">🎵 Música: ${save.musicEnabled ? 'Ligada' : 'Desligada'}</button>
        <button type="button" class="tab-pill active" id="set-mus-src">
          ${save.musicSource === 'spotify' ? '🎧 Trilha: Playlist Spotify (Aleatória)' : '🎹 Trilha: Música do Jogo'}
        </button>
        <div class="music-volume-row" style="width:100%">
          <label for="set-vol-slider">🔉 Volume</label>
          <input id="set-vol-slider" class="music-vol-slider" type="range" min="0" max="100" step="5" value="${Math.round((save.musicVolume ?? 0.28) * 100)}" aria-label="Volume da música" />
          <span id="set-vol-label" class="music-vol-pct">${Math.round((save.musicVolume ?? 0.28) * 100)}%</span>
        </div>
        ${
          supportsVibrate
            ? `<button type="button" class="tab-pill ${save.vibrationEnabled ? 'active' : ''}" id="set-vib">📳 Vibração: ${save.vibrationEnabled ? 'Ligada' : 'Desligada'}</button>`
            : `<button type="button" class="tab-pill" id="set-vib" disabled>📳 Vibração: indisponível no iOS</button>`
        }
      </div>
      <div class="parchment-card">
        <strong class="font-title">Progresso &amp; Controle</strong>
        <small style="font-size:12px">Dias concluídos: ${save.daysCompleted} | Pratos servidos: ${save.totalDishesServed}</small>
        ${
          confirmResetArmed
            ? `<div style="display:flex;flex-direction:column;gap:6px;width:100%;align-items:center;margin-top:4px">
                 <small style="font-size:12px;font-weight:800;color:#991B1B">Apagar todo o progresso salvo e recomeçar?</small>
                 <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">
                   <button type="button" class="btn-wood btn-danger" id="set-reset-confirm">⚠️ Confirmar Reinício</button>
                   <button type="button" class="btn-wood" id="set-reset-cancel">Cancelar</button>
                 </div>
               </div>`
            : `<button type="button" class="btn-wood btn-danger" id="set-reset" style="margin-top:4px">🗑 Reiniciar Jogo</button>`
        }
      </div>
    </div>
  `;

  body.querySelectorAll('[data-set-qual]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = (btn as HTMLElement).dataset.setQual as GraphicsQuality;
      save.graphicsQuality = q;
      audio.tap();
      persistSave(save);
      onQualityChange?.(q);
      refresh();
    });
  });

  body.querySelectorAll('[data-set-diff]').forEach((btn) => {
    btn.addEventListener('click', () => {
      save.difficultyMode = (btn as HTMLElement).dataset.setDiff as DifficultyMode;
      audio.tap();
      persistSave(save);
      refresh();
    });
  });

  body.querySelector('#set-sfx')?.addEventListener('click', () => {
    save.soundEnabled = !save.soundEnabled;
    audio.configure(save.soundEnabled, save.musicEnabled, save.vibrationEnabled);
    if (save.soundEnabled) audio.tap();
    persistSave(save);
    refresh();
  });
  body.querySelector('#set-mus')?.addEventListener('click', () => {
    save.musicEnabled = !save.musicEnabled;
    audio.configure(save.soundEnabled, save.musicEnabled, save.vibrationEnabled);
    if (save.musicEnabled && save.musicSource === 'game') audio.startMusic();
    audio.tap();
    persistSave(save);
    onMusicChange?.();
    refresh();
  });
  body.querySelector('#set-mus-src')?.addEventListener('click', () => {
    save.musicSource = save.musicSource === 'spotify' ? 'game' : 'spotify';
    audio.setMusicSource(save.musicSource);
    audio.unlock();
    if (save.musicEnabled && save.musicSource === 'game') {
      audio.startMusic();
    }
    audio.tap();
    persistSave(save);
    onMusicChange?.();
    refresh();
  });
  const volSlider = body.querySelector('#set-vol-slider') as HTMLInputElement | null;
  const volLabel = body.querySelector('#set-vol-label') as HTMLElement | null;
  volSlider?.addEventListener('input', () => {
    const vol = Math.max(0, Math.min(1, Number(volSlider.value) / 100));
    save.musicVolume = vol;
    audio.setMusicVolume(vol);
    if (volLabel) volLabel.textContent = `${Math.round(vol * 100)}%`;
    persistSave(save);
  });
  if (supportsVibrate) {
    body.querySelector('#set-vib')?.addEventListener('click', () => {
      save.vibrationEnabled = !save.vibrationEnabled;
      audio.configure(save.soundEnabled, save.musicEnabled, save.vibrationEnabled);
      audio.tap();
      persistSave(save);
      refresh();
    });
  }
  body.querySelector('#set-reset')?.addEventListener('click', () => {
    audio.tap();
    setConfirmResetArmed(true);
    refresh();
  });
  body.querySelector('#set-reset-cancel')?.addEventListener('click', () => {
    audio.tap();
    setConfirmResetArmed(false);
    refresh();
  });
  body.querySelector('#set-reset-confirm')?.addEventListener('click', () => {
    audio.tap();
    setConfirmResetArmed(false);
    onResetSave();
  });
}

import { audio, DEFAULT_MUSIC_VOLUME } from '../../core/audio';
import { exportSaveToCode, importSaveFromCode, persistSave } from '../../core/save';
import { DifficultyMode, GraphicsQuality, SaveData } from '../../core/types';
import { escapeHtml } from './shared';

let transientBackupStatus: { kind: 'ok' | 'err'; text: string; at: number } | null = null;
let lastGeneratedBackupCode = '';

function getActiveBackupStatus(): { kind: 'ok' | 'err'; text: string } | null {
  if (!transientBackupStatus) return null;
  if (Date.now() - transientBackupStatus.at > 15000) {
    transientBackupStatus = null;
    return null;
  }
  return transientBackupStatus;
}

export function renderSettingsTab(
  body: HTMLElement,
  save: SaveData,
  confirmResetArmed: boolean,
  setConfirmResetArmed: (armed: boolean) => void,
  onResetSave: () => void,
  onQualityChange: ((q: GraphicsQuality) => void) | undefined,
  refresh: () => void,
  onMusicChange?: () => void,
  onPractice?: () => void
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
  const backupStatus = getActiveBackupStatus();
  const reducedMotionOn = Boolean(save.reducedMotion);

  body.innerHTML = `
    <div class="grid-cards grid-cards-wide">
      <div class="parchment-card">
        <label class="ui-field-label">Nome da chef<input class="ui-input" id="chef-name" maxlength="18" value="${escapeHtml(save.playerName)}"></label>
        <label class="ui-field-label">Nome do restaurante<input class="ui-input" id="restaurant-name" maxlength="22" value="${escapeHtml(save.restaurantName)}"></label>
        <button type="button" class="btn-wood" id="practice">Repetir tutorial</button>
      </div>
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
          <button
            type="button"
            class="tab-pill ${reducedMotionOn ? 'active' : ''}"
            id="set-reduced-motion"
            aria-pressed="${reducedMotionOn}"
          >🌿 Movimento Reduzido: ${reducedMotionOn ? 'Ligado' : 'Desligado'}</button>
        </div>
        <small style="font-size:11px;color:#6A3516">Reduz tremores de tela, pulsos e excesso de partículas.</small>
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
        <div class="music-volume-row" style="width:100%">
          <label for="set-vol-slider">🔉 Volume</label>
          <input id="set-vol-slider" class="music-vol-slider" type="range" min="0" max="100" step="5" value="${Math.round((save.musicVolume ?? DEFAULT_MUSIC_VOLUME) * 100)}" aria-label="Volume da música" />
          <span id="set-vol-label" class="music-vol-pct">${Math.round((save.musicVolume ?? DEFAULT_MUSIC_VOLUME) * 100)}%</span>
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
        <div class="settings-backup-box">
          <span class="settings-backup-title">💾 Backup do Save (iPhone / Navegador)</span>
          <div class="backup-actions-row">
            <button type="button" class="btn-wood" id="set-backup-copy">📋 Copiar Backup</button>
            <button type="button" class="btn-green" id="set-backup-restore">📥 Restaurar Backup</button>
          </div>
          <textarea
            id="set-backup-export"
            class="backup-textarea ${lastGeneratedBackupCode ? '' : 'hidden'}"
            readonly
            rows="2"
            aria-label="Código de backup gerado"
            placeholder="Código de backup aparecerá aqui"
          >${escapeHtml(lastGeneratedBackupCode)}</textarea>
          <textarea
            id="set-backup-import"
            class="backup-textarea"
            rows="2"
            spellcheck="false"
            autocomplete="off"
            aria-label="Colar código de backup para restaurar"
            placeholder="Cole aqui o código BDB1:... para restaurar"
          ></textarea>
          <div
            id="set-backup-status"
            class="backup-status ${backupStatus ? (backupStatus.kind === 'ok' ? 'is-ok' : 'is-err') : 'hidden'}"
            role="status"
            aria-live="polite"
          >${backupStatus ? escapeHtml(backupStatus.text) : ''}</div>
        </div>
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

  body.querySelector('#practice')?.addEventListener('click', () => onPractice?.());
  for (const [selector, key] of [
    ['#chef-name', 'playerName'],
    ['#restaurant-name', 'restaurantName']
  ] as const) {
    const field = body.querySelector<HTMLInputElement>(selector);
    field?.addEventListener('change', () => {
      save[key] = field.value.trim().slice(0, field.maxLength) || save[key];
      field.value = save[key];
      persistSave(save);
    });
  }

  const setStatus = (kind: 'ok' | 'err', text: string) => {
    transientBackupStatus = { kind, text, at: Date.now() };
    const statusEl = body.querySelector('#set-backup-status') as HTMLElement | null;
    if (statusEl) {
      statusEl.textContent = text;
      statusEl.classList.remove('hidden', 'is-ok', 'is-err');
      statusEl.classList.add(kind === 'ok' ? 'is-ok' : 'is-err');
    }
  };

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

  body.querySelector('#set-reduced-motion')?.addEventListener('click', () => {
    save.reducedMotion = !save.reducedMotion;
    if (typeof document !== 'undefined' && document.body?.classList) {
      document.body.classList.toggle('reduced-motion', save.reducedMotion);
    }
    audio.tap();
    persistSave(save);
    refresh();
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
    if (save.musicEnabled) {
      audio.unlock();
      audio.setPaused(false);
    }
    audio.configure(save.soundEnabled, save.musicEnabled, save.vibrationEnabled);
    if (save.musicEnabled) audio.startMusic();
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
    if (save.musicEnabled && vol > 0) {
      audio.unlock();
      audio.startMusic();
    }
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

  const exportArea = body.querySelector('#set-backup-export') as HTMLTextAreaElement | null;
  const importArea = body.querySelector('#set-backup-import') as HTMLTextAreaElement | null;

  exportArea?.addEventListener('click', () => {
    try {
      exportArea.focus();
      exportArea.select?.();
      exportArea.setSelectionRange?.(0, exportArea.value.length);
    } catch {
      // ignore in mock DOM
    }
  });

  body.querySelector('#set-backup-copy')?.addEventListener('click', () => {
    audio.tap();
    const code = exportSaveToCode(save);
    lastGeneratedBackupCode = code;
    if (exportArea) {
      exportArea.value = code;
      exportArea.classList.remove('hidden');
      try {
        exportArea.focus();
        exportArea.select?.();
        exportArea.setSelectionRange?.(0, code.length);
      } catch {
        // ignore in mock DOM
      }
    }

    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (clipboard && typeof clipboard.writeText === 'function') {
      clipboard
        .writeText(code)
        .then(() => {
          setStatus('ok', '✅ Backup copiado! Guarde o código em local seguro.');
        })
        .catch(() => {
          setStatus('ok', '📋 Código gerado abaixo — toque no campo e copie (iOS Safari).');
        });
    } else {
      setStatus('ok', '📋 Código gerado abaixo — selecione e copie para guardar seu save.');
    }
  });

  body.querySelector('#set-backup-restore')?.addEventListener('click', () => {
    const raw = (importArea?.value || '').trim();
    if (!raw) {
      audio.sad();
      setStatus('err', '❌ Cole um código de backup válido antes de restaurar.');
      return;
    }
    const result = importSaveFromCode(raw);
    if (!result.ok) {
      audio.sad();
      setStatus('err', `❌ ${result.error || 'Código de backup inválido.'}`);
      return;
    }

    Object.assign(save, result.save);
    persistSave(save);
    if (typeof document !== 'undefined' && document.body?.classList) {
      document.body.classList.toggle('reduced-motion', Boolean(save.reducedMotion));
    }
    audio.configure(save.soundEnabled, save.musicEnabled, save.vibrationEnabled);
    audio.setMusicVolume(save.musicVolume ?? DEFAULT_MUSIC_VOLUME);
    onQualityChange?.(save.graphicsQuality);
    onMusicChange?.();
    audio.victory();
    lastGeneratedBackupCode = '';
    transientBackupStatus = {
      kind: 'ok',
      text: '✅ Backup restaurado com sucesso! Progresso atualizado.',
      at: Date.now()
    };
    refresh();
  });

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
    lastGeneratedBackupCode = '';
    transientBackupStatus = null;
    setConfirmResetArmed(false);
    onResetSave();
  });
}

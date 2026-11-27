import { spotifyPlayer } from '../core/spotifyPlayer';
import { MusicSource, SaveData } from '../core/types';
import { SPOTIFY_PLAYLIST_NAME, SPOTIFY_PLAYLIST_URL } from '../data/spotifyPlaylist';

export interface MusicDockCallbacks {
  onSwitchSource: (nextSource: MusicSource) => void;
  onToggleMusicEnabled: () => void;
  onChangeVolume: (volume: number) => void;
  onNextRandom: () => void;
}

export class MusicDock {
  private root: HTMLElement;
  private cbs: MusicDockCallbacks;
  private mounted = false;
  private expanded = false;
  private lastSave: SaveData | null = null;
  private unsubPlayer: (() => void) | null = null;

  private elToggleBtn: HTMLButtonElement | null = null;
  private elToggleText: HTMLElement | null = null;
  private elNextBtn: HTMLButtonElement | null = null;
  private elSwitchBtn: HTMLButtonElement | null = null;
  private elPanel: HTMLElement | null = null;
  private elSrcSpotify: HTMLButtonElement | null = null;
  private elSrcGame: HTMLButtonElement | null = null;
  private elSpotifySection: HTMLElement | null = null;
  private elGameSection: HTMLElement | null = null;
  private elTrackTitle: HTMLElement | null = null;
  private elTrackArtist: HTMLElement | null = null;
  private elTrackPos: HTMLElement | null = null;
  private elDockMuteBtn: HTMLButtonElement | null = null;
  private elDockGameMuteBtn: HTMLButtonElement | null = null;
  private elVolSlider: HTMLInputElement | null = null;
  private elVolLabel: HTMLElement | null = null;

  constructor(root: HTMLElement, callbacks: MusicDockCallbacks) {
    this.root = root;
    this.cbs = callbacks;
  }

  public show(save: SaveData): void {
    this.ensureMounted();
    this.root.classList.remove('hidden');
    this.sync(save);
  }

  public hide(): void {
    this.expanded = false;
    this.root.classList.add('hidden');
    this.elPanel?.classList.add('is-collapsed');
  }

  public sync(save: SaveData): void {
    this.lastSave = save;
    if (!this.mounted) return;

    const isSpotify = save.musicSource === 'spotify';
    const track = spotifyPlayer.getCurrentTrack();
    const status = spotifyPlayer.getQueueStatus();

    if (this.elToggleText) {
      if (!save.musicEnabled) {
        this.elToggleText.textContent = '🔇 Música OFF';
      } else if (isSpotify) {
        this.elToggleText.textContent = `🎧 ${track.title}`;
      } else {
        this.elToggleText.textContent = '🎹 Música do Jogo';
      }
    }

    if (this.elNextBtn) {
      this.elNextBtn.classList.toggle('hidden', !isSpotify);
    }

    if (this.elSwitchBtn) {
      this.elSwitchBtn.textContent = isSpotify ? '🎹 Jogo' : '🎧 Spotify';
      this.elSwitchBtn.title = isSpotify
        ? 'Trocar para a música original do jogo'
        : 'Trocar para a playlist do Spotify';
    }

    this.elSrcSpotify?.classList.toggle('active', isSpotify);
    this.elSrcGame?.classList.toggle('active', !isSpotify);
    this.elSpotifySection?.classList.toggle('hidden', !isSpotify);
    this.elGameSection?.classList.toggle('hidden', isSpotify);

    if (this.elTrackTitle) this.elTrackTitle.textContent = track.title;
    if (this.elTrackArtist) {
      this.elTrackArtist.textContent = `${track.artist} • Playlist ${SPOTIFY_PLAYLIST_NAME}`;
    }
    if (this.elTrackPos) {
      this.elTrackPos.textContent = `🔀 ${status.index}/${status.total}`;
    }

    const muteText = save.musicEnabled ? '🔊 Música: ON' : '🔇 Música: OFF';
    if (this.elDockMuteBtn) {
      this.elDockMuteBtn.textContent = muteText;
      this.elDockMuteBtn.classList.toggle('is-muted', !save.musicEnabled);
    }
    if (this.elDockGameMuteBtn) {
      this.elDockGameMuteBtn.textContent = muteText;
      this.elDockGameMuteBtn.classList.toggle('is-muted', !save.musicEnabled);
    }

    const volPct = Math.round((save.musicVolume ?? 0.28) * 100);
    if (this.elVolSlider && Number(this.elVolSlider.value) !== volPct) {
      this.elVolSlider.value = String(volPct);
    }
    if (this.elVolLabel) {
      this.elVolLabel.textContent = `${volPct}%`;
    }

    if (this.elToggleBtn) {
      this.elToggleBtn.setAttribute('aria-expanded', String(this.expanded));
      this.elToggleBtn.classList.toggle('is-open', this.expanded);
    }
    this.elPanel?.classList.toggle('is-collapsed', !this.expanded);
  }

  private ensureMounted(): void {
    if (this.mounted) return;
    this.mounted = true;

    this.root.innerHTML = `
      <div class="music-dock-panel is-collapsed" id="music-dock-panel" role="dialog" aria-label="Player de Música">
        <div class="music-dock-header">
          <strong>🎵 Trilha Sonora</strong>
          <button type="button" class="btn-wood music-close-btn" id="dock-close-btn" aria-label="Minimizar player">✕</button>
        </div>
        <div class="music-source-row">
          <button type="button" class="tab-pill active" id="dock-src-spotify">🎧 Playlist Spotify</button>
          <button type="button" class="tab-pill" id="dock-src-game">🎹 Música do Jogo</button>
        </div>
        <div id="dock-spotify-section">
          <div class="music-track-meta">
            <div class="music-track-text">
              <strong id="dock-track-title"></strong>
              <small id="dock-track-artist"></small>
            </div>
            <span class="music-shuffle-badge" id="dock-track-pos">🔀 1/29</span>
          </div>
          <div id="spotify-embed-slot" class="spotify-embed-slot"></div>
          <div class="music-dock-actions">
            <button type="button" class="btn-green music-act-btn" id="dock-btn-next">🔀 Próxima Aleatória</button>
            <button type="button" class="btn-wood music-act-btn" id="dock-btn-mute">🔊 Música: ON</button>
            <a class="btn-wood music-open-link" href="${SPOTIFY_PLAYLIST_URL}" target="_blank" rel="noopener noreferrer">Abrir ↗</a>
          </div>
          <p class="music-dock-note">
            Ordem aleatória automática. Dê play no card acima (Spotify Premium conectado toca faixas inteiras sem anúncios; sem login toca prévias de 30s sem anúncios).
          </p>
        </div>
        <div id="dock-game-section" class="hidden">
          <p class="music-game-desc">
            🎹 Trilha exclusiva do Bistrô dos Bichos: adapta o ritmo e os instrumentos a cada restaurante e à correria da cozinha.
          </p>
          <div class="music-dock-actions">
            <button type="button" class="btn-green music-act-btn" id="dock-btn-switch-spotify">🎧 Voltar para Playlist</button>
            <button type="button" class="btn-wood music-act-btn" id="dock-game-mute-btn">🔊 Música: ON</button>
          </div>
        </div>
        <div class="music-volume-row">
          <label for="dock-vol-slider">🔉 Volume</label>
          <input id="dock-vol-slider" class="music-vol-slider" type="range" min="0" max="100" step="5" value="28" aria-label="Volume da música do jogo" />
          <span id="dock-vol-label" class="music-vol-pct">28%</span>
        </div>
      </div>
      <div class="music-dock-bar">
        <button type="button" class="hud-pill music-pill-btn" id="music-dock-toggle" aria-expanded="false" title="Abrir player de música">
          <span class="music-pill-text" id="music-dock-toggle-text">🎧 Spotify</span>
          <span class="music-pill-caret" aria-hidden="true">🎵</span>
        </button>
        <button type="button" class="hud-pill music-icon-btn" id="music-dock-next" title="Próxima música aleatória" aria-label="Próxima música aleatória">🔀</button>
        <button type="button" class="hud-pill music-switch-btn" id="music-dock-switch" title="Alternar música Spotify / Jogo">🎹 Jogo</button>
      </div>
    `;

    this.elToggleBtn = this.root.querySelector('#music-dock-toggle');
    this.elToggleText = this.root.querySelector('#music-dock-toggle-text');
    this.elNextBtn = this.root.querySelector('#music-dock-next');
    this.elSwitchBtn = this.root.querySelector('#music-dock-switch');
    this.elPanel = this.root.querySelector('#music-dock-panel');
    this.elSrcSpotify = this.root.querySelector('#dock-src-spotify');
    this.elSrcGame = this.root.querySelector('#dock-src-game');
    this.elSpotifySection = this.root.querySelector('#dock-spotify-section');
    this.elGameSection = this.root.querySelector('#dock-game-section');
    this.elTrackTitle = this.root.querySelector('#dock-track-title');
    this.elTrackArtist = this.root.querySelector('#dock-track-artist');
    this.elTrackPos = this.root.querySelector('#dock-track-pos');
    this.elDockMuteBtn = this.root.querySelector('#dock-btn-mute');
    this.elDockGameMuteBtn = this.root.querySelector('#dock-game-mute-btn');
    this.elVolSlider = this.root.querySelector('#dock-vol-slider');
    this.elVolLabel = this.root.querySelector('#dock-vol-label');

    const embedSlot = this.root.querySelector('#spotify-embed-slot') as HTMLElement | null;
    if (embedSlot) {
      spotifyPlayer.mount(embedSlot);
    }

    const stopPtr = (e: Event) => e.stopPropagation();
    this.root.addEventListener('pointerdown', stopPtr);
    this.root.addEventListener('touchstart', stopPtr, { passive: true });
    this.root.addEventListener('click', stopPtr);

    this.elToggleBtn?.addEventListener('click', () => {
      this.expanded = !this.expanded;
      if (this.lastSave) this.sync(this.lastSave);
    });

    this.root.querySelector('#dock-close-btn')?.addEventListener('click', () => {
      this.expanded = false;
      if (this.lastSave) this.sync(this.lastSave);
    });

    this.elNextBtn?.addEventListener('click', () => this.cbs.onNextRandom());
    this.root.querySelector('#dock-btn-next')?.addEventListener('click', () => this.cbs.onNextRandom());

    this.elSwitchBtn?.addEventListener('click', () => {
      const cur = this.lastSave?.musicSource ?? 'spotify';
      this.cbs.onSwitchSource(cur === 'spotify' ? 'game' : 'spotify');
    });

    this.elSrcSpotify?.addEventListener('click', () => this.cbs.onSwitchSource('spotify'));
    this.elSrcGame?.addEventListener('click', () => this.cbs.onSwitchSource('game'));
    this.root
      .querySelector('#dock-btn-switch-spotify')
      ?.addEventListener('click', () => this.cbs.onSwitchSource('spotify'));

    this.elDockMuteBtn?.addEventListener('click', () => this.cbs.onToggleMusicEnabled());
    this.elDockGameMuteBtn?.addEventListener('click', () => this.cbs.onToggleMusicEnabled());

    this.elVolSlider?.addEventListener('input', () => {
      if (!this.elVolSlider) return;
      const vol = Math.max(0, Math.min(1, Number(this.elVolSlider.value) / 100));
      if (this.elVolLabel) {
        this.elVolLabel.textContent = `${Math.round(vol * 100)}%`;
      }
      this.cbs.onChangeVolume(vol);
    });

    this.unsubPlayer = spotifyPlayer.onChange(() => {
      if (this.lastSave) this.sync(this.lastSave);
    });
    void this.unsubPlayer;
  }
}

import { SPOTIFY_PLAYLIST_TRACKS, SpotifyTrackEntry } from '../data/spotifyPlaylist';

interface SpotifyEmbedController {
  loadUri(uri: string): void;
  play(): void;
  pause(): void;
  resume(): void;
  togglePlay(): void;
  addListener(event: string, cb: (e: { data?: SpotifyPlaybackData }) => void): void;
  destroy?(): void;
}

interface SpotifyPlaybackData {
  playingURI?: string;
  isPaused?: boolean;
  isBuffering?: boolean;
  duration?: number;
  position?: number;
}

interface SpotifyIFrameAPI {
  createController(
    element: HTMLElement,
    options: { width?: string | number; height?: string | number; uri: string; theme?: '0' | '1' },
    callback: (controller: SpotifyEmbedController) => void
  ): void;
}

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: SpotifyIFrameAPI) => void;
    SpotifyIframeConfig?: Record<string, unknown>;
  }
}

const IFRAME_API_SRC = 'https://open.spotify.com/embed/iframe-api/v1';

function buildShuffledIndices(total: number, avoidFirstIndex = -1): number[] {
  const arr = Array.from({ length: total }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  if (total > 1 && avoidFirstIndex >= 0 && arr[0] === avoidFirstIndex) {
    const swapIdx = 1 + Math.floor(Math.random() * (total - 1));
    const tmp = arr[0];
    arr[0] = arr[swapIdx];
    arr[swapIdx] = tmp;
  }
  return arr;
}

class SpotifyPlaylistPlayer {
  private queue: number[] = buildShuffledIndices(SPOTIFY_PLAYLIST_TRACKS.length);
  private cursor = 0;
  private mountEl: HTMLElement | null = null;
  private controller: SpotifyEmbedController | null = null;
  private apiLoading = false;
  private isReady = false;
  private isPlaying = false;
  private wantPlaying = false;
  private pendingPlay = false;
  private wasPlayingBeforeHide = false;
  private sawActivePlayback = false;
  private lastPosition = 0;
  private lastDuration = 0;
  private lastAutoAdvanceAt = 0;
  private listeners = new Set<() => void>();

  public getCurrentTrack(): SpotifyTrackEntry {
    const idx = this.queue[this.cursor] ?? 0;
    return SPOTIFY_PLAYLIST_TRACKS[idx] || SPOTIFY_PLAYLIST_TRACKS[0];
  }

  public getQueueStatus(): { index: number; total: number; isPlaying: boolean; isReady: boolean } {
    return {
      index: this.cursor + 1,
      total: this.queue.length,
      isPlaying: this.isPlaying,
      isReady: this.isReady
    };
  }

  public onChange(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private emit(): void {
    for (const cb of this.listeners) {
      try {
        cb();
      } catch {
        // ignore UI listener error
      }
    }
  }

  public mount(container: HTMLElement): void {
    this.mountEl = container;
    this.ensureInitialized(this.wantPlaying);
  }

  public play(): void {
    this.wantPlaying = true;
    if (this.isPlaying || this.pendingPlay) {
      return;
    }
    if (!this.isReady) {
      this.pendingPlay = true;
      this.ensureInitialized(true);
      return;
    }
    try {
      if (this.lastPosition > 400 && this.lastDuration > 0 && this.lastPosition < this.lastDuration - 800) {
        this.controller?.resume();
      } else {
        this.controller?.play();
      }
    } catch {
      // ignore autoplay restriction until user clicks play inside embed
    }
  }

  public pause(): void {
    this.wantPlaying = false;
    this.pendingPlay = false;
    if (this.isPlaying || this.sawActivePlayback) {
      try {
        this.controller?.pause();
      } catch {
        // ignore pause failure
      }
    }
    this.isPlaying = false;
    this.emit();
  }

  public nextRandom(autoPlay = this.wantPlaying || this.isPlaying): SpotifyTrackEntry {
    const prevIdx = this.queue[this.cursor] ?? 0;
    if (this.cursor + 1 < this.queue.length) {
      this.cursor++;
    } else {
      this.queue = buildShuffledIndices(SPOTIFY_PLAYLIST_TRACKS.length, prevIdx);
      this.cursor = 0;
    }

    const track = this.getCurrentTrack();
    this.sawActivePlayback = false;
    this.lastPosition = 0;
    this.lastDuration = track.durationMs;
    if (autoPlay) {
      this.wantPlaying = true;
      this.pendingPlay = !this.isReady;
    }

    if (this.controller && this.isReady) {
      try {
        this.controller.loadUri(track.uri);
        if (autoPlay) {
          window.setTimeout(() => {
            if (this.wantPlaying) {
              try {
                this.controller?.play();
              } catch {
                // ignore
              }
            }
          }, 140);
        }
      } catch {
        // ignore embed load errors
      }
    } else {
      this.ensureInitialized(Boolean(autoPlay));
    }

    this.emit();
    return track;
  }

  public handleAppHide(): void {
    this.wasPlayingBeforeHide = this.isPlaying || this.wantPlaying;
    if (this.isPlaying) {
      try {
        this.controller?.pause();
      } catch {
        // ignore
      }
    }
  }

  public handleAppShow(shouldResume: boolean): void {
    if (this.wasPlayingBeforeHide && shouldResume) {
      this.wasPlayingBeforeHide = false;
      this.play();
    } else {
      this.wasPlayingBeforeHide = false;
    }
  }

  private ensureInitialized(autoPlay: boolean): void {
    if (autoPlay) this.pendingPlay = true;
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (!this.mountEl || this.controller || this.apiLoading) return;

    this.apiLoading = true;
    const prevReady = window.onSpotifyIframeApiReady;
    window.onSpotifyIframeApiReady = (IFrameAPI: SpotifyIFrameAPI) => {
      if (typeof prevReady === 'function') {
        try {
          prevReady(IFrameAPI);
        } catch {
          // ignore
        }
      }
      this.createEmbedController(IFrameAPI);
    };

    const existing = document.querySelector(`script[src="${IFRAME_API_SRC}"]`);
    if (!existing) {
      try {
        const script = document.createElement('script');
        script.src = IFRAME_API_SRC;
        script.async = true;
        script.onerror = () => {
          this.apiLoading = false;
        };
        (document.head || document.body || document.documentElement).appendChild(script);
      } catch {
        this.apiLoading = false;
      }
    }
  }

  private createEmbedController(IFrameAPI: SpotifyIFrameAPI): void {
    if (!this.mountEl || this.controller) return;
    const host = document.createElement('div');
    host.className = 'spotify-embed-frame';
    this.mountEl.innerHTML = '';
    this.mountEl.appendChild(host);

    const track = this.getCurrentTrack();
    try {
      IFrameAPI.createController(
        host,
        { width: '100%', height: 152, uri: track.uri, theme: '0' },
        (controller) => {
          this.controller = controller;
          this.apiLoading = false;

          controller.addListener('ready', () => {
            this.isReady = true;
            if (this.pendingPlay && this.wantPlaying) {
              this.pendingPlay = false;
              try {
                controller.play();
              } catch {
                // ignore browser autoplay gate
              }
            }
            this.emit();
          });

          controller.addListener('playback_started', () => {
            this.isPlaying = true;
            this.sawActivePlayback = true;
            this.emit();
          });

          controller.addListener('playback_update', (e) => {
            const data = e?.data;
            if (!data) return;
            const pos = typeof data.position === 'number' ? data.position : 0;
            const dur = typeof data.duration === 'number' ? data.duration : 0;
            const paused = Boolean(data.isPaused);

            if (!paused && pos > 400) {
              this.sawActivePlayback = true;
            }
            const reachedEnd =
              this.sawActivePlayback &&
              ((dur > 0 && pos >= dur - 650) ||
                (paused && this.lastDuration > 0 && this.lastPosition >= this.lastDuration - 1600 && pos <= 500));

            this.isPlaying = !paused;
            this.lastPosition = pos;
            if (dur > 0) this.lastDuration = dur;

            if (reachedEnd) {
              const now = Date.now();
              if (now - this.lastAutoAdvanceAt > 2500) {
                this.lastAutoAdvanceAt = now;
                this.nextRandom(true);
                return;
              }
            }
            this.emit();
          });
        }
      );
    } catch {
      this.apiLoading = false;
    }
  }
}

export const spotifyPlayer = new SpotifyPlaylistPlayer();

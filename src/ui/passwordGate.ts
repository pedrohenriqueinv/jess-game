import { audio } from '../core/audio';

const SITE_PASSWORD = 'jessy123';

export function openPasswordGate(root: HTMLElement): Promise<void> {
  return new Promise((resolve) => {
    root.innerHTML = `
      <div class="modal-backdrop password-gate-backdrop">
        <div class="wood-board wood-board-gate" id="pass-board">
          <div class="wood-inner">
            <div class="awning-header">
              <div class="board-sign">Bistrô dos Bichos</div>
            </div>
            <div class="hub-body password-gate-body">
              <div class="password-avatar-wrap">
                <img class="password-avatar-chef" src="./assets/sprites/chef_poses/idle.png" alt="Chef" />
                <img class="password-avatar-pet" src="./assets/sprites/pets/pet_clara.png" alt="Clara" />
                <span class="password-lock-badge" aria-hidden="true">🔒</span>
              </div>
              <h2 class="password-gate-title">Acesso Restrito</h2>
              <p class="password-gate-subtitle">Digite a senha para entrar na cozinha</p>
              <form id="pass-form" class="password-form" novalidate>
                <div class="password-input-row">
                  <input
                    id="pass-input"
                    class="ui-input password-input"
                    type="password"
                    placeholder="Digite a senha..."
                    autocomplete="off"
                    autocapitalize="off"
                    spellcheck="false"
                  />
                  <button
                    type="button"
                    id="pass-toggle"
                    class="btn-wood password-toggle-btn"
                    aria-label="Mostrar senha"
                    title="Mostrar/ocultar senha"
                  >👁️</button>
                </div>
                <div id="pass-error" class="password-error" role="alert" aria-live="polite"></div>
                <button type="submit" id="pass-submit" class="btn-green password-submit-btn">
                  🔑 Entrar no Jogo
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    `;

    const board = root.querySelector('#pass-board') as HTMLElement | null;
    const form = root.querySelector('#pass-form') as HTMLFormElement | null;
    const input = root.querySelector('#pass-input') as HTMLInputElement | null;
    const toggleBtn = root.querySelector('#pass-toggle') as HTMLButtonElement | null;
    const errorEl = root.querySelector('#pass-error') as HTMLElement | null;

    toggleBtn?.addEventListener('click', () => {
      if (!input) return;
      const hidden = input.type === 'password';
      input.type = hidden ? 'text' : 'password';
      toggleBtn.textContent = hidden ? '🙈' : '👁️';
      toggleBtn.setAttribute('aria-label', hidden ? 'Ocultar senha' : 'Mostrar senha');
      input.focus();
    });

    input?.addEventListener('input', () => {
      if (errorEl && errorEl.textContent) {
        errorEl.textContent = '';
      }
      input.classList.remove('has-error');
    });

    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!input) return;
      const entered = input.value.trim();
      if (entered === SITE_PASSWORD) {
        try {
          audio.unlock();
          audio.readyBell();
        } catch {
          // ignore audio unlock restriction in headless/muted environments
        }
        root.innerHTML = '';
        resolve();
        return;
      }

      try {
        audio.sad();
      } catch {
        // ignore audio failure
      }
      if (errorEl) {
        errorEl.textContent = '🔒 Senha incorreta! Tente novamente.';
      }
      input.classList.add('has-error');
      input.value = '';
      if (board) {
        board.classList.remove('is-shaking');
        void board.offsetWidth;
        board.classList.add('is-shaking');
      }
      try {
        input.focus();
      } catch {
        // ignore focus errors on restricted viewports
      }
    });

    try {
      input?.focus();
    } catch {
      // ignore focus restrictions on iOS
    }
  });
}

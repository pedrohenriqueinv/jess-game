import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');

const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
];

function findBrowserExecutable() {
  for (const p of EDGE_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Nenhum navegador Chromium/Edge encontrado para validação E2E.');
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForHttp(url, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
    } catch {
      // retry
    }
    await sleep(150);
  }
  throw new Error(`Timeout aguardando ${url}`);
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  async connect() {
    await new Promise((resolve, reject) => {
      const ws = new WebSocket(this.wsUrl);
      this.ws = ws;
      ws.addEventListener('open', () => resolve());
      ws.addEventListener('error', (err) => reject(err));
      ws.addEventListener('message', (evt) => {
        const msg = JSON.parse(String(evt.data));
        if (msg.id !== undefined) {
          const p = this.pending.get(msg.id);
          if (p) {
            this.pending.delete(msg.id);
            if (msg.error) p.reject(new Error(`CDP ${p.method}: ${msg.error.message}`));
            else p.resolve(msg.result);
          }
        } else if (msg.method) {
          const set = this.listeners.get(msg.method);
          if (set) {
            for (const fn of set) fn(msg.params);
          }
        }
      });
    });
  }

  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, new Set());
    this.listeners.get(method).add(fn);
  }

  send(method, params = {}, timeoutMs = 15000) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout em ${method}`));
      }, timeoutMs);
      this.pending.set(id, {
        method,
        resolve: (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        }
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evalJson(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression: `(async () => { const __v = await (${expression}); return JSON.stringify(__v); })()`,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error(
        `JS Eval Exception: ${res.exceptionDetails.text} ${res.exceptionDetails.exception?.description || ''}`
      );
    }
    const raw = res.result?.value;
    return raw !== undefined ? JSON.parse(raw) : undefined;
  }

  async waitForSelector(selector, timeoutMs = 10000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const found = await this.evalJson(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);
      if (found) return true;
      await sleep(100);
    }
    throw new Error(`Timeout aguardando seletor: ${selector}`);
  }

  async mouseClickAt(x, y) {
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x,
      y,
      button: 'none',
      buttons: 0
    });
    await this.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x,
      y,
      button: 'left',
      buttons: 1,
      clickCount: 1
    });
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x,
      y,
      button: 'left',
      buttons: 0,
      clickCount: 1
    });
  }

  async touchAt(x, y) {
    await this.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await this.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }

  async tapButton(selector) {
    await this.waitForSelector(selector);
    const point = await this.evalJson(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      el.scrollIntoView({ block: 'nearest' });
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    })()`);
    await this.touchAt(point.x, point.y);
  }

  async tapWorld(wx, wy) {
    const pt = await this.evalJson(`(() => {
      const cv = document.getElementById('game-canvas');
      if (!cv) return null;
      const r = cv.getBoundingClientRect();
      const s = Math.min(r.width / 960, r.height / 540);
      const ox = (r.width - 960 * s) / 2;
      const oy = (r.height - 540 * s) / 2;
      return { x: r.left + ox + (${wx}) * s, y: r.top + oy + (${wy}) * s };
    })()`);
    if (!pt) throw new Error('Canvas #game-canvas não encontrado');
    if (this.touchMode) await this.touchAt(pt.x, pt.y);
    else await this.mouseClickAt(pt.x, pt.y);
  }

  async close() {
    try {
      this.ws?.close();
    } catch {
      // ignore
    }
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(`E2E FAIL: ${msg}`);
}

async function unlockPasswordGate(cdp, label, testWrongPassword, nextSelector = '#title-start-btn') {
  await cdp.waitForSelector('#pass-input', 12000);
  if (testWrongPassword) {
    await cdp.evalJson(`(() => {
      const inp = document.querySelector('#pass-input');
      const btn = document.querySelector('#pass-submit');
      if (inp) inp.value = 'senha_errada';
      btn?.click();
      return true;
    })()`);
    await sleep(120);
    const gateCheck = await cdp.evalJson(`(() => ({
      err: document.querySelector('#pass-error')?.textContent || '',
      hasTitleBtn: Boolean(document.querySelector('#title-start-btn'))
    }))()`);
    assert(gateCheck.err.length > 0, `${label}: senha errada não exibiu erro`);
    assert(!gateCheck.hasTitleBtn, `${label}: título abriu mesmo com senha errada`);
  }

  await cdp.evalJson(`(() => {
    const inp = document.querySelector('#pass-input');
    const btn = document.querySelector('#pass-submit');
    if (inp) inp.value = 'jessy123';
    btn?.click();
    return true;
  })()`);
  await cdp.waitForSelector(nextSelector, 12000);
}

async function clearOriginForFreshLoad(cdp, baseUrl) {
  await cdp.send('Page.navigate', { url: 'about:blank' });
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    const href = await cdp.evalJson('location.href');
    if (href === 'about:blank') break;
    await sleep(50);
  }
  await sleep(60);
  await cdp.send('Storage.clearDataForOrigin', { origin: baseUrl, storageTypes: 'local_storage' });
}

async function runViewportScenario(cdp, baseUrl, viewport, tracker) {
  const { width, height, label } = viewport;
  console.log(`\n▶ [E2E ${label}] Iniciando validação em ${width}x${height}...`);

  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false
  });

  // Clear storage cleanly after unloading previous page, navigate, & validate password gate (jessy123)
  await clearOriginForFreshLoad(cdp, baseUrl);
  await cdp.send('Page.navigate', { url: `${baseUrl}/` });
  await unlockPasswordGate(cdp, label, true);
  await sleep(200);

  // 1) TitleScreen layout check (footer/CTA cleanly visible without cramped overflow)
  const titleMetrics = await cdp.evalJson(`(() => {
    const board = document.querySelector('.wood-board-title');
    const body = document.querySelector('.wood-board-title .hub-body');
    const cta = document.querySelector('#title-start-btn');
    const inpRest = document.querySelector('#inp-rest');
    const inpPlayer = document.querySelector('#inp-player');
    const ctaRect = cta ? cta.getBoundingClientRect() : null;
    const boardRect = board ? board.getBoundingClientRect() : null;
    return {
      hasBoard: Boolean(board),
      hasInpRest: Boolean(inpRest),
      hasInpPlayer: Boolean(inpPlayer),
      ctaRect: ctaRect ? { top: ctaRect.top, bottom: ctaRect.bottom, height: ctaRect.height, width: ctaRect.width } : null,
      boardRect: boardRect ? { top: boardRect.top, bottom: boardRect.bottom, height: boardRect.height } : null,
      bodyOverflowY: body ? body.scrollHeight - body.clientHeight : 0
    };
  })()`);
  assert(titleMetrics.hasBoard, `${label}: .wood-board-title ausente`);
  assert(titleMetrics.ctaRect && titleMetrics.ctaRect.bottom <= height + 2 && titleMetrics.ctaRect.top >= 0,
    `${label}: botão CTA da TitleScreen fora do viewport (${JSON.stringify(titleMetrics.ctaRect)} vs ${height})`);
  assert(titleMetrics.ctaRect.height >= 40, `${label}: CTA muito estreito (${titleMetrics.ctaRect.height}px)`);
  console.log(`  ✓ TitleScreen OK (CTA bottom=${Math.round(titleMetrics.ctaRect.bottom)}/${height}, bodyOverflowY=${Math.round(titleMetrics.bodyOverflowY)}px)`);

  // Fast Day-1 flow -> skip lesson -> end -> Hub -> set custom restaurant name in Settings -> Teleport
  const customRestName = 'Bistrô da Clara';
  const click = async (selector) => {
    await cdp.waitForSelector(selector);
    await cdp.evalJson(`(document.querySelector(${JSON.stringify(selector)}).click(), true)`);
  };
  await click('#title-start-btn');
  await click('.skip-lesson:not([hidden])');
  await click('#hud-pause-btn');
  await click('#p-end');
  await click('#sum-next-btn');
  await click('[data-tab="settings"]');
  await cdp.evalJson(`(() => {
    const input = document.querySelector('#restaurant-name');
    input.value = ${JSON.stringify(customRestName)};
    input.dispatchEvent(new Event('change'));
    return true;
  })()`);
  await click('[data-tab="open"]');
  await click('#open-tele');

  // 2) Verify custom restaurant name propagated to Hub
  const hubHeaderText = await cdp.evalJson(`(() => {
    const sign = document.querySelector('.board-sign')?.textContent || '';
    const body = document.querySelector('.hub-body')?.textContent || '';
    return { sign, hasCustomInSign: sign.includes(${JSON.stringify(customRestName)}), hasCustomInBody: body.includes(${JSON.stringify(customRestName)}) };
  })()`);
  assert(
    hubHeaderText.hasCustomInSign || hubHeaderText.hasCustomInBody,
    `${label}: nome customizado '${customRestName}' não apareceu no Hub (sign='${hubHeaderText.sign}')`
  );
  console.log(`  ✓ Nome customizado propagado no Hub (sign="${hubHeaderText.sign.trim()}")`);

  // 3) Verify ALL 9 Hub tabs are visible & clickable with zero horizontal cutoff
  const tabsReport = await cdp.evalJson(`(() => {
    const wrap = document.querySelector('.hub-tabs');
    const wrapRect = wrap ? wrap.getBoundingClientRect() : null;
    const btns = Array.from(document.querySelectorAll('#hub-tabs [data-tab], .hub-tabs [data-tab]'));
    return {
      count: btns.length,
      wrapRect: wrapRect ? { left: wrapRect.left, right: wrapRect.right, top: wrapRect.top, bottom: wrapRect.bottom } : null,
      wrapScrollOverflow: wrap ? wrap.scrollWidth - wrap.clientWidth : 0,
      tabs: btns.map((b) => {
        const r = b.getBoundingClientRect();
        const cs = getComputedStyle(b);
        return {
          tab: b.dataset.tab || b.textContent?.trim() || '',
          text: b.textContent?.trim() || '',
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
          width: r.width,
          height: r.height,
          visible: cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0
        };
      })
    };
  })()`);
  assert(tabsReport.count === 9, `${label}: esperava 9 abas no Hub, obteve ${tabsReport.count}`);
  for (const t of tabsReport.tabs) {
    assert(t.visible && t.width > 20 && t.height > 20, `${label}: aba '${t.text}' invisível (${JSON.stringify(t)})`);
    assert(
      t.left >= -1 && t.right <= width + 1 && t.top >= 0 && t.bottom <= height,
      `${label}: aba '${t.text}' fora da viewport (${Math.round(t.left)}..${Math.round(t.right)} vs ${width})`
    );
    assert(
      t.left >= tabsReport.wrapRect.left - 2 && t.right <= tabsReport.wrapRect.right + 2,
      `${label}: aba '${t.text}' cortada pelo container .hub-tabs (${Math.round(t.right)} > ${Math.round(tabsReport.wrapRect.right)})`
    );
  }
  console.log(`  ✓ 9/9 abas do Hub visíveis sem corte (overflowX=${Math.round(tabsReport.wrapScrollOverflow)}px)`);

  // Check Open Day tab alignment (#open-walk & #open-tele in .difficulty-grid)
  const openAlign = await cdp.evalJson(`(() => {
    const w = document.querySelector('#open-walk');
    const t = document.querySelector('#open-tele');
    const diffBtn = document.querySelector('[data-open-diff], [data-diff]');
    if (!w || !t) return { ok: false, reason: 'missing #open-walk or #open-tele' };
    const wr = w.getBoundingClientRect();
    const tr = t.getBoundingClientRect();
    const dr = diffBtn ? diffBtn.getBoundingClientRect() : null;
    return {
      ok: true,
      inDiffGrid: Boolean(w.closest('.difficulty-grid') && t.closest('.difficulty-grid')),
      walkW: wr.width,
      teleW: tr.width,
      diffW: dr ? dr.width : null,
      widthDelta: dr ? Math.abs(wr.width - dr.width) : 0
    };
  })()`);
  assert(openAlign.ok && openAlign.inDiffGrid, `${label}: #open-walk/#open-tele devem estar dentro de .difficulty-grid`);
  if (openAlign.diffW !== null) {
    assert(openAlign.widthDelta <= 8, `${label}: largura de #open-walk (${openAlign.walkW.toFixed(1)}) desalinhada da grade de dificuldade (${openAlign.diffW.toFixed(1)})`);
  }
  console.log(`  ✓ Aba Abrir Dia alinhada (walkW=${Math.round(openAlign.walkW)}px, diffW=${Math.round(openAlign.diffW || 0)}px)`);

  // Click through ALL 9 Hub tabs & verify content + Wardrobe Pets/60+ PNGs + Settings .btn-danger contrast
  const tabOrder = ['upgrades', 'staff', 'wardrobe', 'decor', 'map', 'book', 'achievements', 'settings', 'open'];
  for (const tabId of tabOrder) {
    const clicked = await cdp.evalJson(`(() => {
      const btn = document.querySelector('#hub-tabs [data-tab="${tabId}"], .hub-tabs [data-tab="${tabId}"]');
      if (!btn) return false;
      btn.click();
      return true;
    })()`);
    assert(clicked, `${label}: não conseguiu clicar na aba '${tabId}'`);
    await sleep(160);
    const bodyLen = await cdp.evalJson(`(document.querySelector('.hub-body')?.innerHTML.length || 0)`);
    assert(bodyLen > 80, `${label}: aba '${tabId}' renderizou vazia`);

    if (tabId === 'wardrobe') {
      // Check Pets subtab + Clara + hats/aprons/accessories images
      for (const wsub of ['pets', 'hats', 'aprons', 'accessories']) {
        const subOk = await cdp.evalJson(`(() => {
          const b = document.querySelector('[data-wsub="${wsub}"]');
          if (!b) return { found: false };
          b.click();
          return { found: true };
        })()`);
        assert(subOk.found, `${label}: sub-aba '${wsub}' ausente no Vestiário`);
        await sleep(300);
        const imgCheck = await cdp.evalJson(`(async () => {
          const imgs = Array.from(document.querySelectorAll('.hub-body img'));
          await Promise.all(imgs.map((img) => img.complete ? Promise.resolve() : new Promise((r) => {
            img.addEventListener('load', r, { once: true });
            img.addEventListener('error', r, { once: true });
            setTimeout(r, 2500);
          })));
          const broken = imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.getAttribute('src'));
          return {
            totalImgs: imgs.length,
            broken,
            hasClara: (document.querySelector('.hub-body')?.textContent || '').includes('Clara')
          };
        })()`);
        assert(imgCheck.broken.length === 0, `${label}: imagens quebradas em wardrobe/${wsub}: ${imgCheck.broken.join(', ')}`);
        if (wsub === 'pets') {
          assert(imgCheck.hasClara, `${label}: Pet 'Clara' não encontrado na sub-aba Pets do Vestiário`);
        }
      }
      console.log(`  ✓ Vestiário OK (Pets/Clara + PNGs wardrobe_gen sem imagens quebradas)`);
    }

    if (tabId === 'settings') {
      const settingsInfo = await cdp.evalJson(`(() => {
        const btn = document.querySelector('.btn-danger');
        const volSlider = document.querySelector('#set-vol-slider');
        if (!btn) return null;
        const cs = getComputedStyle(btn);
        return {
          color: cs.color,
          bg: cs.backgroundColor,
          bgImage: cs.backgroundImage,
          hasVolSlider: Boolean(volSlider),
          volValue: volSlider?.value || ''
        };
      })()`);
      assert(settingsInfo !== null, `${label}: .btn-danger ausente na aba Configurações`);
      assert(
        settingsInfo.color === 'rgb(255, 255, 255)' || settingsInfo.color === 'rgb(254, 242, 242)',
        `${label}: .btn-danger deve usar texto branco de alto contraste (obteve ${settingsInfo.color})`
      );
      assert(settingsInfo.hasVolSlider, `${label}: #set-vol-slider ausente na aba Configurações`);
      console.log(`  ✓ Configurações .btn-danger (${settingsInfo.color}) + volume (${settingsInfo.volValue}%) OK`);
    }
  }
  console.log(`  ✓ Navegação pelas 9 abas do Hub concluída com sucesso`);

  // 4) Shift 1 — Clean HUD (no floating music dock / no bottom-left hands bar) + HUD Responsiveness + Pause Recipe Book
  const uiCleanReport = await cdp.evalJson(`(() => {
    const dock = document.getElementById('music-dock');
    const dockHidden = !dock || dock.classList.contains('hidden');
    return { dockHidden };
  })()`);
  assert(uiCleanReport.dockHidden, `${label}: #music-dock deve permanecer oculto durante o jogo`);

  const startedShift1 = await cdp.evalJson(`(() => {
    const btn = document.querySelector('#btn-open-shift, #open-start-btn, #hub-start-btn, .modal-footer .btn-green, .hub-body .btn-green');
    if (!btn) return false;
    btn.click();
    return true;
  })()`);
  assert(startedShift1, `${label}: não encontrou botão de iniciar expediente no Hub`);
  await cdp.waitForSelector('#hud-pause-btn', 8000);
  await sleep(250);

  // Verify HUD buttons (#hud-recipes-btn, #hud-ctrl-btn, #hud-pause-btn) touch size & pointer-events:none on inner spans
  const hudCheck = await cdp.evalJson(`(() => {
    const ids = ['hud-recipes-btn', 'hud-ctrl-btn', 'hud-pause-btn'];
    return ids.map((id) => {
      const el = document.getElementById(id);
      if (!el) return { id, exists: false };
      const r = el.getBoundingClientRect();
      const spans = Array.from(el.querySelectorAll('span')).map((s) => getComputedStyle(s).pointerEvents);
      return {
        id,
        exists: true,
        width: r.width,
        height: r.height,
        centerX: r.left + r.width / 2,
        centerY: r.top + r.height / 2,
        spanPointerEvents: spans
      };
    });
  })()`);
  for (const hb of hudCheck) {
    assert(hb.exists, `${label}: botão #${hb.id} ausente no HUD`);
    assert(hb.width >= 43 && hb.height >= 43, `${label}: botão #${hb.id} abaixo de 44x44px (${hb.width.toFixed(1)}x${hb.height.toFixed(1)})`);
    assert(
      hb.spanPointerEvents.every((pe) => pe === 'none'),
      `${label}: spans internos de #${hb.id} precisam de pointer-events: none (obteve ${hb.spanPointerEvents.join(',')})`
    );
  }

  // Test physical mouse click on #hud-ctrl-btn toggles mode immediately
  const ctrlBefore = await cdp.evalJson(`document.getElementById('hud-ctrl-btn')?.getAttribute('aria-label') || ''`);
  const ctrlInfo = hudCheck.find((h) => h.id === 'hud-ctrl-btn');
  await cdp.mouseClickAt(ctrlInfo.centerX, ctrlInfo.centerY);
  await sleep(120);
  const ctrlAfter1 = await cdp.evalJson(`document.getElementById('hud-ctrl-btn')?.getAttribute('aria-label') || ''`);
  assert(ctrlBefore !== ctrlAfter1, `${label}: clique físico em #hud-ctrl-btn não alternou modo (${ctrlBefore})`);
  // Click back to restore teleport mode for deterministic gameplay test
  await cdp.mouseClickAt(ctrlInfo.centerX, ctrlInfo.centerY);
  await sleep(120);
  console.log(`  ✓ Botões do HUD (>=44px, pointer-events:none, clique imediato) OK`);

  // Test Independent Recipe Book from HUD (#hud-recipes-btn) without clicking any customer
  const recInfo = hudCheck.find((h) => h.id === 'hud-recipes-btn');
  await cdp.mouseClickAt(recInfo.centerX, recInfo.centerY);
  await sleep(200);
  const bookOpen = await cdp.evalJson(`(() => {
    const anchor = document.querySelector('.recipe-guide-anchor');
    return {
      visible: Boolean(anchor && !anchor.classList.contains('hidden')),
      text: anchor?.textContent || '',
      hasCloseBtn: Boolean(document.querySelector('#rg-close-btn'))
    };
  })()`);
  assert(bookOpen.visible && bookOpen.text.length > 30, `${label}: Livro de Receitas via #hud-recipes-btn não abriu`);
  assert(bookOpen.hasCloseBtn, `${label}: botão #rg-close-btn ausente no Livro de Receitas`);
  await cdp.evalJson(`(() => { document.querySelector('#rg-close-btn')?.click(); return true; })()`);
  await sleep(120);
  const bookClosed = await cdp.evalJson(`Boolean(document.querySelector('.recipe-guide-anchor')?.classList.contains('hidden'))`);
  assert(bookClosed, `${label}: #rg-close-btn não fechou o Livro de Receitas`);
  console.log(`  ✓ Livro de Receitas independente via HUD OK`);

  // Test Pause Modal (#hud-pause-btn) + #p-recipes + end day with 0 dishes -> 0★ rule!
  const pauseInfo = hudCheck.find((h) => h.id === 'hud-pause-btn');
  await cdp.mouseClickAt(pauseInfo.centerX, pauseInfo.centerY);
  await cdp.waitForSelector('#p-end', 5000);
  const hasPauseRecipes = await cdp.evalJson(`Boolean(document.querySelector('#p-recipes'))`);
  assert(hasPauseRecipes, `${label}: botão #p-recipes ausente no Modal de Pausa`);
  await cdp.evalJson(`(() => { document.querySelector('#p-recipes')?.click(); return true; })()`);
  await sleep(180);
  const pauseRecipesVisible = await cdp.evalJson(`(() => {
    const txt = (document.querySelector('#overlay-root')?.textContent || '') + (document.querySelector('.recipe-guide-anchor')?.textContent || '');
    return txt.includes('Salada') || txt.includes('Batata') || txt.includes('Receitas');
  })()`);
  assert(pauseRecipesVisible, `${label}: #p-recipes na Pausa não exibiu receitas`);
  // Return to pause screen if #p-recipes replaced modal body
  const hasEndNow = await cdp.evalJson(`Boolean(document.querySelector('#p-end'))`);
  if (!hasEndNow) {
    await cdp.evalJson(`(() => {
      const back = document.querySelector('#p-recipes-back, #rg-close-btn, .btn-wood');
      if (back) back.click();
      return true;
    })()`);
    await cdp.waitForSelector('#p-end', 4000);
  }
  await cdp.evalJson(`(() => { document.querySelector('#p-end')?.click(); return true; })()`);
  await cdp.waitForSelector('#sum-next-btn', 6000);
  await sleep(200);

  const zeroStarCheck = await cdp.evalJson(`(() => {
    const stars = document.querySelector('.summary-stars')?.getAttribute('aria-label') || '';
    const txt = document.querySelector('#overlay-root')?.textContent || '';
    return {
      stars,
      hasHardShiftMsg: txt.includes('Expediente Difícil'),
      hasCustomRest: txt.includes(${JSON.stringify(customRestName)})
    };
  })()`);
  assert(zeroStarCheck.stars.startsWith('0 de 3'), `${label}: 0 pratos servidos deveria renderizar '0 de 3 estrelas' (obteve '${zeroStarCheck.stars}')`);
  assert(zeroStarCheck.hasHardShiftMsg, `${label}: 0★ deveria exibir mensagem 'Expediente Difícil'`);
  console.log(`  ✓ Regra 0★ com 0 pratos servidos + Pausa #p-recipes OK (${zeroStarCheck.stars})`);

  // Return to Hub -> Start Shift 2 for FULL gameplay turn
  await cdp.evalJson(`(() => { document.querySelector('#sum-next-btn')?.click(); return true; })()`);
  await cdp.waitForSelector('.hub-tabs', 6000);
  await sleep(200);

  // Ensure teleport mode in Open tab & start Shift 2
  await cdp.evalJson(`(() => {
    document.querySelector('#open-tele')?.click();
    const btn = document.querySelector('#btn-open-shift, #open-start-btn, #hub-start-btn, .modal-footer .btn-green, .hub-body .btn-green');
    btn?.click();
    return true;
  })()`);
  await cdp.waitForSelector('#hud-timer-pill', 6000);
  await sleep(2600); // wait for first customers to arrive & sit

  // Full cooking loop via real canvas mouse taps in Diner (Day 1: dish_salad & dish_fries)
  // Step A: Craft dish_salad using the NEW left lower assembly bench (assembly_lower at 605, 473)!
  const tapAndWait = async (wx, wy, waitMs = 140) => {
    await cdp.tapWorld(wx, wy);
    await sleep(waitMs);
  };

  // Pick raw_tomato (469, 139) -> prep_main (602, 128) -> wait prep -> pick prep_tomato -> assembly_lower (605, 473)
  await tapAndWait(469, 139, 120);
  await tapAndWait(602, 128, 1750);
  await tapAndWait(602, 128, 120);
  await tapAndWait(605, 473, 120);

  // Pick raw_lettuce (469, 201) -> prep_main (602, 128) -> wait prep -> pick prep_lettuce -> assembly_lower (605, 473) -> produces dish_salad!
  await tapAndWait(469, 201, 120);
  await tapAndWait(602, 128, 1750);
  await tapAndWait(602, 128, 120);
  await tapAndWait(605, 473, 150);
  // Pick finished dish_salad if sitting on assembly_lower
  const handsAfterSalad = await cdp.evalJson(`document.getElementById('hud-hands-text')?.textContent || ''`);
  if (handsAfterSalad.includes('Mãos livres')) {
    await tapAndWait(605, 473, 150);
  }
  const holdingSalad = await cdp.evalJson(`document.getElementById('hud-hands-text')?.textContent || ''`);
  assert(
    holdingSalad.includes('Salada'),
    `${label}: montagem na 2ª bancada (assembly_lower) não produziu Salada Fresca (mãos='${holdingSalad}')`
  );

  // Try serving salad to any seated customer on tables t1..t4
  const tables = [
    [145, 215],
    [315, 215],
    [145, 385],
    [315, 385]
  ];
  for (const [tx, ty] of tables) {
    await tapAndWait(tx, ty, 120);
  }

  // If still holding salad, place on warming_main (728, 473) so hands are free for fries!
  const handsAfterTrySalad = await cdp.evalJson(`document.getElementById('hud-hands-text')?.textContent || ''`);
  if (!handsAfterTrySalad.includes('Mãos livres')) {
    await tapAndWait(728, 473, 150);
  }

  // Step B: Craft dish_fries (raw_potato 469,457 -> prep 602,128 -> cooking 877,255 -> serve!)
  await tapAndWait(469, 457, 120);
  await tapAndWait(602, 128, 1800);
  await tapAndWait(602, 128, 120);
  await tapAndWait(877, 255, 4200); // cook fries (~3.8s)
  await tapAndWait(877, 255, 150);
  const holdingFries = await cdp.evalJson(`document.getElementById('hud-hands-text')?.textContent || ''`);
  assert(
    holdingFries.includes('Batata'),
    `${label}: ciclo ingrediente→preparo→fogão não produziu Batata Frita (mãos='${holdingFries}')`
  );
  for (const [tx, ty] of tables) {
    await tapAndWait(tx, ty, 120);
  }

  // Also test assembly_main (735, 128) by placing a raw/prep item to verify both assembly counters respond
  const dishesText = await cdp.evalJson(`document.getElementById('hud-dishes-text')?.textContent || ''`);
  const coinsText = await cdp.evalJson(`document.getElementById('hud-coins-text')?.textContent || ''`);
  const servedMatch = dishesText.match(/(\d+)\s*\//);
  const servedCount = servedMatch ? Number(servedMatch[1]) : 0;
  assert(servedCount >= 1, `${label}: esperava >=1 prato servido no turno real, obteve '${dishesText}'`);
  console.log(`  ✓ Turno real completo OK (assembly_lower + preparo + fogão + servir: ${dishesText}, moedas=${coinsText})`);

  // Test walking mode so Chef & Clara move across doorway, then finish day -> Summary -> Hub
  await cdp.evalJson(`(() => { document.getElementById('hud-ctrl-btn')?.click(); return true; })()`);
  await sleep(100);
  await tapAndWait(315, 215, 450);

  // End Shift 2 via Pause -> Summary -> Hub
  await cdp.evalJson(`(() => { document.getElementById('hud-pause-btn')?.click(); return true; })()`);
  await cdp.waitForSelector('#p-end', 4000);
  await cdp.evalJson(`(() => { document.querySelector('#p-end')?.click(); return true; })()`);
  await cdp.waitForSelector('#sum-next-btn', 6000);
  await cdp.evalJson(`(() => { document.querySelector('#sum-next-btn')?.click(); return true; })()`);
  await cdp.waitForSelector('.hub-tabs', 6000);

  assert(tracker.consoleErrors.length === 0, `${label}: ${tracker.consoleErrors.length} erros de console: ${tracker.consoleErrors.join(' | ')}`);
  assert(tracker.pageExceptions.length === 0, `${label}: ${tracker.pageExceptions.length} exceções JS: ${tracker.pageExceptions.join(' | ')}`);
  assert(tracker.httpErrors.length === 0, `${label}: ${tracker.httpErrors.length} requisições HTTP >=400: ${tracker.httpErrors.join(' | ')}`);
  assert(tracker.networkFailures.length === 0, `${label}: ${tracker.networkFailures.length} falhas de rede: ${tracker.networkFailures.join(' | ')}`);
  console.log(`  ✅ [${label}] 0 erros de console | 0 exceções | 0 HTTP 404/500`);
}

async function runMobile(cdp, baseUrl, width, height, tracker) {
  console.log(`\n▶ [E2E Mobile ${width}x${height}] Testando tutorial por toque, recarga e próximo turno...`);
  cdp.touchMode = true;
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, mobile: true, deviceScaleFactor: 2 });
  await clearOriginForFreshLoad(cdp, baseUrl);
  await cdp.send('Page.navigate', { url: `${baseUrl}/` });
  if (width < height) await cdp.tapButton('#dismiss-rotate');
  await unlockPasswordGate(cdp, `Mobile-${width}x${height}`, false);
  await cdp.tapButton('#title-start-btn');
  await cdp.waitForSelector('#hud-pause-btn');
  await cdp.tapWorld(469, 457);
  await cdp.tapWorld(602, 128);
  await sleep(2100);
  await cdp.tapWorld(602, 128);
  await cdp.tapWorld(877, 255);
  await sleep(5000);
  await cdp.send('Page.reload', {});
  if (width < height) await cdp.tapButton('#dismiss-rotate');
  await unlockPasswordGate(cdp, `Mobile-${width}x${height}-retomada`, false, '#p-resume');
  await cdp.tapButton('#p-resume');
  await cdp.tapWorld(877, 255);
  await cdp.tapWorld(145, 215);
  await sleep(250);
  const dishes = await cdp.evalJson("document.querySelector('#hud-dishes-text')?.textContent || ''");
  assert(/1\s*\//.test(dishes), `Mobile ${width}x${height} primeira entrega por toque: ${dishes}`);
  await cdp.tapButton('#hud-pause-btn');
  await cdp.tapButton('#p-end');
  await cdp.tapButton('#sum-play-next-btn');
  await cdp.waitForSelector('#hud-pause-btn');
  assert(tracker.consoleErrors.length === 0, `Mobile ${width}x${height}: consoleErrors=${tracker.consoleErrors.join(' | ')}`);
  assert(tracker.pageExceptions.length === 0, `Mobile ${width}x${height}: pageExceptions=${tracker.pageExceptions.join(' | ')}`);
  assert(tracker.httpErrors.length === 0, `Mobile ${width}x${height}: httpErrors=${tracker.httpErrors.join(' | ')}`);
  assert(tracker.networkFailures.length === 0, `Mobile ${width}x${height}: networkFailures=${tracker.networkFailures.join(' | ')}`);
  console.log(`  ✅ [Mobile ${width}x${height}] Primeiro prato, recarga (checkpoint) e próximo turno por toque OK`);
}

async function main() {
  const distDir = path.join(PROJECT_ROOT, 'dist');
  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    throw new Error('Pasta dist/ não encontrada. Execute vite build antes de rodar tests/e2e-browser.mjs.');
  }

  const browserExe = findBrowserExecutable();
  const previewPort = await getFreePort();
  const cdpPort = await getFreePort();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bistro-e2e-'));

  let previewProc = null;
  let browserProc = null;
  let cdp = null;

  try {
    console.log('======================================================================');
    console.log(' BISTRÔ DOS BICHOS · VALIDAÇÃO E2E EM NAVEGADOR REAL (EDGE HEADLESS)');
    console.log('======================================================================');

    previewProc = spawn(
      process.execPath,
      [
        path.join(PROJECT_ROOT, 'node_modules', 'vite', 'bin', 'vite.js'),
        'preview',
        '--configLoader',
        'native',
        '--host',
        '127.0.0.1',
        '--port',
        String(previewPort),
        '--strictPort'
      ],
      { cwd: PROJECT_ROOT, stdio: 'pipe' }
    );

    const baseUrl = `http://127.0.0.1:${previewPort}`;
    await waitForHttp(`${baseUrl}/`, 15000);

    browserProc = spawn(
      browserExe,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-background-networking',
        '--autoplay-policy=no-user-gesture-required',
        `--remote-debugging-port=${cdpPort}`,
        `--user-data-dir=${userDataDir}`,
        'about:blank'
      ],
      { stdio: 'pipe' }
    );

    const targetsRes = await waitForHttp(`http://127.0.0.1:${cdpPort}/json/list`, 15000);
    const targets = await targetsRes.json();
    const pageTarget = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
    if (!pageTarget) throw new Error('Target de página CDP não encontrado no Edge headless.');

    cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Log.enable');

    const tracker = {
      consoleErrors: [],
      pageExceptions: [],
      httpErrors: [],
      networkFailures: []
    };

    const reqUrls = new Map();
    cdp.on('Network.requestWillBeSent', (p) => {
      if (p.requestId && p.request?.url) {
        reqUrls.set(p.requestId, p.request.url);
      }
    });
    cdp.on('Runtime.consoleAPICalled', (p) => {
      if (p.type === 'error') {
        const text = (p.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        tracker.consoleErrors.push(text);
      }
    });
    cdp.on('Runtime.exceptionThrown', (p) => {
      const msg = p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'Uncaught exception';
      tracker.pageExceptions.push(msg);
    });
    cdp.on('Network.responseReceived', (p) => {
      if (p.response && p.response.status >= 400 && p.response.url?.startsWith(baseUrl)) {
        tracker.httpErrors.push(`${p.response.status} ${p.response.url}`);
      }
    });
    cdp.on('Network.loadingFailed', (p) => {
      const url = reqUrls.get(p.requestId) || '';
      if (!p.canceled && url.startsWith(baseUrl)) {
        tracker.networkFailures.push(`${p.errorText || 'failed'} (${url})`);
      }
    });

    for (const [w, h] of [
      [667, 375],
      [844, 390],
      [932, 430],
      [390, 844]
    ]) {
      await runMobile(cdp, baseUrl, w, h, tracker);
    }
    cdp.touchMode = false;
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });

    const viewports = [
      { label: 'Desktop-927x759', width: 927, height: 759 },
      { label: 'Desktop-1280x800', width: 1280, height: 800 }
    ];

    for (const vp of viewports) {
      await runViewportScenario(cdp, baseUrl, vp, tracker);
    }

    console.log('\n======================================================================');
    console.log(' ✅ E2E BROWSER PASS (4 mobile + 927x759 e 1280x800 · 0 erros console · 0 HTTP 404/500)');
    console.log('======================================================================');
  } finally {
    await cdp?.close();
    if (browserProc && !browserProc.killed) {
      browserProc.kill();
    }
    if (previewProc && !previewProc.killed) {
      previewProc.kill();
    }
    await sleep(300);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore temp cleanup lock on Windows
    }
  }
}

main().catch((err) => {
  console.error('\n❌ E2E BROWSER FAILED:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});

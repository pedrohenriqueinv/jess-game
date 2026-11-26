import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

export class MockStorage {
  constructor() {
    this._map = new Map();
  }
  get length() {
    return this._map.size;
  }
  key(index) {
    return Array.from(this._map.keys())[index] ?? null;
  }
  getItem(key) {
    const k = String(key);
    return this._map.has(k) ? this._map.get(k) : null;
  }
  setItem(key, value) {
    this._map.set(String(key), String(value));
  }
  removeItem(key) {
    this._map.delete(String(key));
  }
  clear() {
    this._map.clear();
  }
}

class MockCanvasGradient {
  constructor(ownerCtx) {
    this._ctx = ownerCtx;
    this.stops = [];
  }
  addColorStop(offset, color) {
    if (this._ctx) this._ctx._checkNums('Gradient.addColorStop', offset);
    this.stops.push([offset, String(color)]);
  }
}

export class MockPath2D {
  constructor(_path) {
    this.ops = [];
  }
  addPath() {}
  closePath() {}
  moveTo(_x, _y) {}
  lineTo(_x, _y) {}
  bezierCurveTo(_cp1x, _cp1y, _cp2x, _cp2y, _x, _y) {}
  quadraticCurveTo(_cpx, _cpy, _x, _y) {}
  arc(_x, _y, _r, _s, _e, _ccw) {}
  arcTo(_x1, _y1, _x2, _y2, _r) {}
  ellipse(_x, _y, _rx, _ry, _rot, _s, _e, _ccw) {}
  rect(_x, _y, _w, _h) {}
  roundRect(_x, _y, _w, _h, _radii) {}
}

export class MockCanvasRenderingContext2D {
  static globalGradientCalls = 0;
  static globalNanArgCount = 0;
  static globalNanSamples = [];

  static resetGlobalTelemetry() {
    MockCanvasRenderingContext2D.globalGradientCalls = 0;
    MockCanvasRenderingContext2D.globalNanArgCount = 0;
    MockCanvasRenderingContext2D.globalNanSamples.length = 0;
  }

  constructor(canvas) {
    this.canvas = canvas;
    this._stack = [];
    this._lineDash = [];
    this._matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };

    this.fillStyle = '#000000';
    this.strokeStyle = '#000000';
    this.globalAlpha = 1;
    this.globalCompositeOperation = 'source-over';
    this.lineWidth = 1;
    this.lineCap = 'butt';
    this.lineJoin = 'miter';
    this.miterLimit = 10;
    this.lineDashOffset = 0;
    this.font = '10px sans-serif';
    this.textAlign = 'start';
    this.textBaseline = 'alphabetic';
    this.direction = 'ltr';
    this.filter = 'none';
    this.shadowBlur = 0;
    this.shadowColor = 'rgba(0, 0, 0, 0)';
    this.shadowOffsetX = 0;
    this.shadowOffsetY = 0;
    this.imageSmoothingEnabled = true;
    this.imageSmoothingQuality = 'low';

    this.drawCalls = 0;
    this.gradientCalls = 0;
    this.imageDrawCalls = 0;
    this.nanArgCount = 0;
    this.nanSamples = [];
  }

  _checkNums(op, ...vals) {
    for (let i = 0; i < vals.length; i++) {
      const v = vals[i];
      if (typeof v === 'number' && !Number.isFinite(v)) {
        this.nanArgCount++;
        MockCanvasRenderingContext2D.globalNanArgCount++;
        const sample = `${op}(${vals.map((x) => String(x)).join(', ')})`;
        if (this.nanSamples.length < 10) {
          this.nanSamples.push(sample);
        }
        if (MockCanvasRenderingContext2D.globalNanSamples.length < 10) {
          MockCanvasRenderingContext2D.globalNanSamples.push(sample);
        }
        break;
      }
    }
  }

  _checkNonNegRadius(op, ...radii) {
    for (let i = 0; i < radii.length; i++) {
      const r = radii[i];
      if (typeof r === 'number' && r < 0) {
        this.nanArgCount++;
        MockCanvasRenderingContext2D.globalNanArgCount++;
        const sample = `NegativeRadius:${op}(${radii.join(', ')})`;
        if (this.nanSamples.length < 10) {
          this.nanSamples.push(sample);
        }
        if (MockCanvasRenderingContext2D.globalNanSamples.length < 10) {
          MockCanvasRenderingContext2D.globalNanSamples.push(sample);
        }
        break;
      }
    }
  }

  resetTelemetry() {
    this.drawCalls = 0;
    this.gradientCalls = 0;
    this.imageDrawCalls = 0;
    this.nanArgCount = 0;
    this.nanSamples.length = 0;
  }

  save() {
    this._stack.push({
      fillStyle: this.fillStyle,
      strokeStyle: this.strokeStyle,
      globalAlpha: this.globalAlpha,
      globalCompositeOperation: this.globalCompositeOperation,
      lineWidth: this.lineWidth,
      lineCap: this.lineCap,
      lineJoin: this.lineJoin,
      miterLimit: this.miterLimit,
      lineDashOffset: this.lineDashOffset,
      font: this.font,
      textAlign: this.textAlign,
      textBaseline: this.textBaseline,
      direction: this.direction,
      filter: this.filter,
      shadowBlur: this.shadowBlur,
      shadowColor: this.shadowColor,
      shadowOffsetX: this.shadowOffsetX,
      shadowOffsetY: this.shadowOffsetY,
      imageSmoothingEnabled: this.imageSmoothingEnabled,
      imageSmoothingQuality: this.imageSmoothingQuality,
      lineDash: [...this._lineDash],
      matrix: { ...this._matrix }
    });
  }

  restore() {
    const s = this._stack.pop();
    if (!s) return;
    this.fillStyle = s.fillStyle;
    this.strokeStyle = s.strokeStyle;
    this.globalAlpha = s.globalAlpha;
    this.globalCompositeOperation = s.globalCompositeOperation;
    this.lineWidth = s.lineWidth;
    this.lineCap = s.lineCap;
    this.lineJoin = s.lineJoin;
    this.miterLimit = s.miterLimit;
    this.lineDashOffset = s.lineDashOffset;
    this.font = s.font;
    this.textAlign = s.textAlign;
    this.textBaseline = s.textBaseline;
    this.direction = s.direction;
    this.filter = s.filter;
    this.shadowBlur = s.shadowBlur;
    this.shadowColor = s.shadowColor;
    this.shadowOffsetX = s.shadowOffsetX;
    this.shadowOffsetY = s.shadowOffsetY;
    this.imageSmoothingEnabled = s.imageSmoothingEnabled;
    this.imageSmoothingQuality = s.imageSmoothingQuality;
    this._lineDash = s.lineDash;
    this._matrix = s.matrix;
  }

  get stackDepth() {
    return this._stack.length;
  }

  scale(x, y) {
    this._checkNums('scale', x, y);
    this._matrix.a *= x;
    this._matrix.b *= x;
    this._matrix.c *= y;
    this._matrix.d *= y;
  }

  rotate(angle) {
    this._checkNums('rotate', angle);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const { a, b, c, d } = this._matrix;
    this._matrix.a = a * cos + c * sin;
    this._matrix.b = b * cos + d * sin;
    this._matrix.c = c * cos - a * sin;
    this._matrix.d = d * cos - b * sin;
  }

  translate(x, y) {
    this._checkNums('translate', x, y);
    this._matrix.e += this._matrix.a * x + this._matrix.c * y;
    this._matrix.f += this._matrix.b * x + this._matrix.d * y;
  }

  transform(a, b, c, d, e, f) {
    this._checkNums('transform', a, b, c, d, e, f);
    const m = this._matrix;
    this._matrix = {
      a: m.a * a + m.c * b,
      b: m.b * a + m.d * b,
      c: m.a * c + m.c * d,
      d: m.b * c + m.d * d,
      e: m.a * e + m.c * f + m.e,
      f: m.b * e + m.d * f + m.f
    };
  }

  setTransform(a, b, c, d, e, f) {
    if (arguments.length === 0) {
      this._matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
      return;
    }
    if (typeof a === 'object' && a !== null) {
      this._matrix = {
        a: a.a ?? 1,
        b: a.b ?? 0,
        c: a.c ?? 0,
        d: a.d ?? 1,
        e: a.e ?? 0,
        f: a.f ?? 0
      };
      return;
    }
    this._checkNums('setTransform', a, b, c, d, e, f);
    this._matrix = { a, b, c, d, e, f };
  }

  resetTransform() {
    this._matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  }

  getTransform() {
    return { ...this._matrix, is2D: true };
  }

  beginPath() {}
  closePath() {}
  moveTo(x, y) {
    this._checkNums('moveTo', x, y);
  }
  lineTo(x, y) {
    this._checkNums('lineTo', x, y);
  }
  bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x, y) {
    this._checkNums('bezierCurveTo', cp1x, cp1y, cp2x, cp2y, x, y);
  }
  quadraticCurveTo(cpx, cpy, x, y) {
    this._checkNums('quadraticCurveTo', cpx, cpy, x, y);
  }
  arc(x, y, radius, startAngle, endAngle, _ccw) {
    this._checkNums('arc', x, y, radius, startAngle, endAngle);
    this._checkNonNegRadius('arc', radius);
  }
  arcTo(x1, y1, x2, y2, radius) {
    this._checkNums('arcTo', x1, y1, x2, y2, radius);
    this._checkNonNegRadius('arcTo', radius);
  }
  ellipse(x, y, radiusX, radiusY, rotation, startAngle, endAngle, _ccw) {
    this._checkNums('ellipse', x, y, radiusX, radiusY, rotation, startAngle, endAngle);
    this._checkNonNegRadius('ellipse', radiusX, radiusY);
  }
  rect(x, y, w, h) {
    this._checkNums('rect', x, y, w, h);
  }
  roundRect(x, y, w, h, radii) {
    if (Array.isArray(radii)) {
      const flatRadii = [];
      for (let i = 0; i < radii.length; i++) {
        const r = radii[i];
        if (typeof r === 'number') {
          flatRadii.push(r);
        } else if (r && typeof r === 'object') {
          if (typeof r.x === 'number') flatRadii.push(r.x);
          if (typeof r.y === 'number') flatRadii.push(r.y);
        }
      }
      this._checkNums('roundRect', x, y, w, h, ...flatRadii);
    } else if (radii && typeof radii === 'object') {
      this._checkNums('roundRect', x, y, w, h, radii.x, radii.y);
    } else {
      this._checkNums('roundRect', x, y, w, h, typeof radii === 'number' ? radii : 0);
    }
  }

  fill() {
    this.drawCalls++;
  }
  stroke() {
    this.drawCalls++;
  }
  clip() {}
  isPointInPath() {
    return false;
  }
  isPointInStroke() {
    return false;
  }

  fillRect(x, y, w, h) {
    this._checkNums('fillRect', x, y, w, h);
    this.drawCalls++;
  }
  strokeRect(x, y, w, h) {
    this._checkNums('strokeRect', x, y, w, h);
    this.drawCalls++;
  }
  clearRect(x, y, w, h) {
    this._checkNums('clearRect', x, y, w, h);
  }

  fillText(text, x, y, maxWidth) {
    this._checkNums('fillText', x, y, maxWidth);
    this.drawCalls++;
    void text;
  }
  strokeText(text, x, y, maxWidth) {
    this._checkNums('strokeText', x, y, maxWidth);
    this.drawCalls++;
    void text;
  }
  measureText(text) {
    const str = String(text ?? '');
    return {
      width: str.length * 6.5,
      actualBoundingBoxAscent: 10,
      actualBoundingBoxDescent: 3,
      fontBoundingBoxAscent: 12,
      fontBoundingBoxDescent: 4
    };
  }

  setLineDash(segments) {
    if (Array.isArray(segments)) {
      this._checkNums('setLineDash', ...segments);
      this._lineDash = [...segments];
    }
  }
  getLineDash() {
    return [...this._lineDash];
  }

  createLinearGradient(x0, y0, x1, y1) {
    this._checkNums('createLinearGradient', x0, y0, x1, y1);
    this.gradientCalls++;
    MockCanvasRenderingContext2D.globalGradientCalls++;
    return new MockCanvasGradient(this);
  }
  createRadialGradient(x0, y0, r0, x1, y1, r1) {
    this._checkNums('createRadialGradient', x0, y0, r0, x1, y1, r1);
    this.gradientCalls++;
    MockCanvasRenderingContext2D.globalGradientCalls++;
    return new MockCanvasGradient(this);
  }
  createConicGradient(startAngle, x, y) {
    this._checkNums('createConicGradient', startAngle, x, y);
    this.gradientCalls++;
    MockCanvasRenderingContext2D.globalGradientCalls++;
    return new MockCanvasGradient(this);
  }
  createPattern(_image, _repetition) {
    return { setTransform() {} };
  }

  drawImage(_img, ...coords) {
    this._checkNums('drawImage', ...coords);
    this.drawCalls++;
    this.imageDrawCalls++;
  }

  createImageData(sw, sh) {
    if (typeof sw === 'object' && sw !== null) {
      const w = Math.max(1, Math.floor(sw.width || 1));
      const h = Math.max(1, Math.floor(sw.height || 1));
      return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
    }
    const w = Math.max(1, Math.floor(sw || 1));
    const h = Math.max(1, Math.floor(sh || 1));
    return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
  }

  getImageData(sx, sy, sw, sh) {
    this._checkNums('getImageData', sx, sy, sw, sh);
    const w = Math.max(1, Math.floor(sw || 1));
    const h = Math.max(1, Math.floor(sh || 1));
    return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
  }

  putImageData(_imageData, dx, dy) {
    this._checkNums('putImageData', dx, dy);
    this.drawCalls++;
  }
}

class MockClassList {
  constructor() {
    this._set = new Set();
  }
  add(...tokens) {
    tokens.forEach((t) => this._set.add(String(t)));
  }
  remove(...tokens) {
    tokens.forEach((t) => this._set.delete(String(t)));
  }
  toggle(token, force) {
    const k = String(token);
    const shouldHave = force !== undefined ? Boolean(force) : !this._set.has(k);
    if (shouldHave) this._set.add(k);
    else this._set.delete(k);
    return shouldHave;
  }
  contains(token) {
    return this._set.has(String(token));
  }
}

export class MockElement {
  constructor(tagName = 'div') {
    this.tagName = String(tagName).toUpperCase();
    this.id = '';
    this.style = {};
    this.dataset = {};
    this.classList = new MockClassList();
    this.children = [];
    this.parentElement = null;
    this._innerHTML = '';
    this.textContent = '';
    this.value = '';
    this.scrollLeft = 0;
    this.scrollTop = 0;
    this.clientWidth = 640;
    this.scrollWidth = 640;
    this.offsetLeft = 0;
    this.offsetTop = 0;
    this.offsetWidth = 84;
    this._attrs = new Map();
    this._qsCache = new Map();
    this._listeners = new Map();
    this._scrollIntoViewCalls = 0;
  }
  get className() {
    return Array.from(this.classList._set).join(' ');
  }
  set className(val) {
    this.classList._set.clear();
    for (const tok of String(val ?? '')
      .trim()
      .split(/\s+/)) {
      if (tok) this.classList._set.add(tok);
    }
  }
  get innerHTML() {
    return this._innerHTML;
  }
  set innerHTML(val) {
    this._innerHTML = String(val ?? '');
    this.children = [];
    this._qsCache.clear();
  }
  scrollTo(opts) {
    if (opts && typeof opts === 'object') {
      if (typeof opts.top === 'number') this.scrollTop = opts.top;
      if (typeof opts.left === 'number') this.scrollLeft = opts.left;
    }
  }
  scrollBy(opts) {
    if (opts && typeof opts === 'object') {
      if (typeof opts.top === 'number') this.scrollTop += opts.top;
      if (typeof opts.left === 'number') this.scrollLeft += opts.left;
    }
  }
  scrollIntoView(_opts) {
    this._scrollIntoViewCalls++;
  }
  focus() {}
  blur() {}
  contains(node) {
    if (!node) return false;
    if (node === this) return true;
    return this.children.some((c) => (typeof c.contains === 'function' ? c.contains(node) : c === node));
  }
  closest(selector) {
    const sel = String(selector ?? '').trim();
    let cur = this;
    while (cur) {
      if (
        (sel.startsWith('#') && cur.id === sel.slice(1)) ||
        (sel.startsWith('.') && cur.classList?.contains(sel.slice(1))) ||
        cur.tagName === sel.toUpperCase()
      ) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return null;
  }
  appendChild(child) {
    if (child && typeof child === 'object') {
      child.parentElement = this;
      this.children.push(child);
    }
    return child;
  }
  removeChild(child) {
    const i = this.children.indexOf(child);
    if (i !== -1) {
      this.children.splice(i, 1);
      child.parentElement = null;
    }
    return child;
  }
  remove() {
    if (this.parentElement) this.parentElement.removeChild(this);
  }
  setAttribute(k, v) {
    const key = String(k);
    const val = String(v);
    this._attrs.set(key, val);
    if (key === 'id') this.id = val;
    if (key === 'class') this.className = val;
  }
  getAttribute(k) {
    const key = String(k);
    if (key === 'id' && this.id) return this.id;
    if (key === 'class') return this.className;
    return this._attrs.get(key) ?? null;
  }
  addEventListener(type, fn) {
    if (typeof fn !== 'function') return;
    const t = String(type);
    if (!this._listeners.has(t)) this._listeners.set(t, new Set());
    this._listeners.get(t).add(fn);
  }
  removeEventListener(type, fn) {
    const set = this._listeners.get(String(type));
    if (set) set.delete(fn);
  }
  dispatchEvent(evt) {
    const type = typeof evt === 'string' ? evt : evt?.type;
    if (!type) return true;
    const eventObj =
      typeof evt === 'object' && evt !== null
        ? evt
        : { type, target: this, currentTarget: this, stopPropagation() {}, preventDefault() {} };
    if (!eventObj.target) eventObj.target = this;
    if (!eventObj.currentTarget) eventObj.currentTarget = this;
    if (typeof eventObj.stopPropagation !== 'function') eventObj.stopPropagation = () => {};
    if (typeof eventObj.preventDefault !== 'function') eventObj.preventDefault = () => {};
    const set = this._listeners.get(String(type));
    if (set) {
      for (const fn of Array.from(set)) {
        fn.call(this, eventObj);
      }
    }
    return true;
  }
  click() {
    this.dispatchEvent({
      type: 'click',
      target: this,
      currentTarget: this,
      stopPropagation() {},
      preventDefault() {}
    });
  }
  _findChildBySelector(key) {
    for (const child of this.children) {
      if (key.startsWith('#') && child.id === key.slice(1)) return child;
      if (key.startsWith('.') && child.classList?.contains(key.slice(1))) return child;
      if (typeof child._findChildBySelector === 'function') {
        const nested = child._findChildBySelector(key);
        if (nested) return nested;
      }
    }
    return null;
  }
  querySelector(selector) {
    const key = String(selector ?? '').trim();
    if (!key) return null;
    const realChild = this._findChildBySelector(key);
    if (realChild) return realChild;
    if (this._qsCache.has(key)) return this._qsCache.get(key);
    const el = key.includes('canvas')
      ? new MockHTMLCanvasElement(180, 175)
      : new MockElement(key.includes('inp') ? 'input' : key.includes('btn') ? 'button' : 'div');
    if (key.startsWith('#')) el.id = key.slice(1);
    el.parentElement = this;
    this._qsCache.set(key, el);
    return el;
  }
  querySelectorAll() {
    return [];
  }
  getBoundingClientRect() {
    return {
      left: 0,
      top: 0,
      width: 960,
      height: 540,
      right: 960,
      bottom: 540,
      x: 0,
      y: 0
    };
  }
}

export class MockHTMLCanvasElement extends MockElement {
  constructor(width = 960, height = 540) {
    super('canvas');
    this.width = width;
    this.height = height;
    this._ctx2d = null;
    this.parentElement = new MockElement('div');
  }
  getContext(contextId) {
    if (contextId === '2d') {
      if (!this._ctx2d) {
        this._ctx2d = new MockCanvasRenderingContext2D(this);
      }
      return this._ctx2d;
    }
    return null;
  }
  getBoundingClientRect() {
    const w = this.width || 960;
    const h = this.height || 540;
    return { left: 0, top: 0, width: w, height: h, right: w, bottom: h, x: 0, y: 0 };
  }
  toDataURL() {
    return 'data:image/png;base64,';
  }
  transferToImageBitmap() {
    return { width: this.width, height: this.height, close() {} };
  }
}

export class MockOffscreenCanvas extends MockHTMLCanvasElement {
  constructor(width = 300, height = 150) {
    super(width, height);
  }
}

export class MockImage {
  constructor(width = 0, height = 0) {
    this.width = width;
    this.height = height;
    this.naturalWidth = width;
    this.naturalHeight = height;
    this.decoding = 'auto';
    this.complete = false;
    this.onload = null;
    this.onerror = null;
    this._src = '';
  }
  get src() {
    return this._src;
  }
  set src(val) {
    this._src = String(val ?? '');
    const rel = this._src.replace(/^\.\//, '').replace(/^\//, '');
    const diskPath = path.resolve(PUBLIC_DIR, rel);
    const exists = Boolean(rel) && fs.existsSync(diskPath);
    queueMicrotask(() => {
      if (exists) {
        this.width = 64;
        this.height = 64;
        this.naturalWidth = 64;
        this.naturalHeight = 64;
        this.complete = true;
        if (typeof this.onload === 'function') this.onload();
      } else {
        this.complete = true;
        if (typeof this.onerror === 'function') this.onerror(new Error(`Missing asset: ${this._src}`));
      }
    });
  }
  decode() {
    return Promise.resolve();
  }
}

class MockAudioParam {
  constructor(defaultValue = 0) {
    this.value = defaultValue;
  }
  setValueAtTime(v) {
    this.value = v;
  }
  linearRampToValueAtTime(v) {
    this.value = v;
  }
  exponentialRampToValueAtTime(v) {
    this.value = v;
  }
  setTargetAtTime(v) {
    this.value = v;
  }
  cancelScheduledValues() {}
}

export class MockBiquadFilterNode {
  constructor() {
    this.type = 'lowpass';
    this.frequency = new MockAudioParam(350);
    this.Q = new MockAudioParam(1);
    this.gain = new MockAudioParam(0);
    this.detune = new MockAudioParam(0);
  }
  connect() {}
  disconnect() {}
}

export class MockAudioContext {
  constructor() {
    this.state = 'suspended';
    this.currentTime = 0;
    this.sampleRate = 44100;
    this.destination = {};
  }
  createGain() {
    return {
      gain: new MockAudioParam(1),
      connect() {},
      disconnect() {}
    };
  }
  createBiquadFilter() {
    return new MockBiquadFilterNode();
  }
  createDynamicsCompressor() {
    return {
      threshold: new MockAudioParam(-24),
      knee: new MockAudioParam(30),
      ratio: new MockAudioParam(12),
      attack: new MockAudioParam(0.003),
      release: new MockAudioParam(0.25),
      connect() {},
      disconnect() {}
    };
  }
  createOscillator() {
    return {
      type: 'sine',
      frequency: new MockAudioParam(440),
      detune: new MockAudioParam(0),
      onended: null,
      connect() {},
      disconnect() {},
      start() {},
      stop() {}
    };
  }
  createBuffer(channels = 1, length = 1, sampleRate = 44100) {
    const chCount = Math.max(1, Math.floor(channels));
    const len = Math.max(1, Math.floor(length));
    const buffers = Array.from({ length: chCount }, () => new Float32Array(len));
    return {
      numberOfChannels: chCount,
      length: len,
      sampleRate,
      duration: len / Math.max(1, sampleRate),
      getChannelData(ch = 0) {
        return buffers[ch] || buffers[0];
      }
    };
  }
  createBufferSource() {
    return {
      buffer: null,
      loop: false,
      playbackRate: new MockAudioParam(1),
      onended: null,
      connect() {},
      disconnect() {},
      start() {},
      stop() {}
    };
  }
  resume() {
    this.state = 'running';
    return Promise.resolve();
  }
  suspend() {
    this.state = 'suspended';
    return Promise.resolve();
  }
}

export function installDomMocks() {
  const localStorage = new MockStorage();
  let canvasAllocations = 0;

  const mockDocument = {
    hidden: false,
    fonts: { ready: Promise.resolve() },
    body: new MockElement('body'),
    documentElement: new MockElement('html'),
    createElement(tag) {
      const t = String(tag).toLowerCase();
      if (t === 'canvas') {
        canvasAllocations++;
        return new MockHTMLCanvasElement(300, 150);
      }
      if (t === 'img') return new MockImage();
      return new MockElement(t);
    },
    getElementById(_id) {
      return new MockElement('div');
    },
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    },
    addEventListener() {},
    removeEventListener() {}
  };

  const safeSetInterval = (fn, ms, ...args) => {
    const handle = setInterval(fn, ms, ...args);
    if (handle && typeof handle.unref === 'function') handle.unref();
    return handle;
  };

  const safeSetTimeout = (fn, ms, ...args) => {
    const handle = setTimeout(fn, ms, ...args);
    if (handle && typeof handle.unref === 'function') handle.unref();
    return handle;
  };

  const mockWindow = {
    localStorage,
    document: mockDocument,
    devicePixelRatio: 1,
    innerWidth: 960,
    innerHeight: 540,
    AudioContext: MockAudioContext,
    BiquadFilterNode: MockBiquadFilterNode,
    HTMLCanvasElement: MockHTMLCanvasElement,
    OffscreenCanvas: MockOffscreenCanvas,
    CanvasRenderingContext2D: MockCanvasRenderingContext2D,
    Path2D: MockPath2D,
    Image: MockImage,
    setInterval: safeSetInterval,
    clearInterval,
    setTimeout: safeSetTimeout,
    clearTimeout,
    requestAnimationFrame: (cb) => safeSetTimeout(() => cb(performance.now()), 16),
    cancelAnimationFrame: (id) => clearTimeout(id),
    matchMedia: () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {}
    }),
    addEventListener() {},
    removeEventListener() {}
  };

  globalThis.window = mockWindow;
  globalThis.document = mockDocument;
  globalThis.localStorage = localStorage;
  globalThis.HTMLCanvasElement = MockHTMLCanvasElement;
  globalThis.OffscreenCanvas = MockOffscreenCanvas;
  globalThis.CanvasRenderingContext2D = MockCanvasRenderingContext2D;
  globalThis.Path2D = MockPath2D;
  globalThis.Image = MockImage;
  globalThis.AudioContext = MockAudioContext;
  globalThis.BiquadFilterNode = MockBiquadFilterNode;
  globalThis.requestAnimationFrame = mockWindow.requestAnimationFrame;
  globalThis.cancelAnimationFrame = mockWindow.cancelAnimationFrame;

  if (typeof globalThis.navigator === 'object' && globalThis.navigator !== null) {
    try {
      Object.defineProperty(globalThis.navigator, 'vibrate', {
        value: () => true,
        configurable: true,
        writable: true
      });
    } catch {
      // ignore read-only navigator properties
    }
  } else {
    Object.defineProperty(globalThis, 'navigator', {
      value: { vibrate: () => true, userAgent: 'node-mock' },
      configurable: true
    });
  }

  return {
    window: mockWindow,
    document: mockDocument,
    localStorage,
    createCanvas: (w = 960, h = 540) => new MockHTMLCanvasElement(w, h),
    getCanvasAllocations: () => canvasAllocations,
    resetCanvasAllocations: () => {
      canvasAllocations = 0;
    }
  };
}

/**
 * Mulberry32 deterministic PRNG wrapper for reproducible simulation runs.
 */
export async function withDeterministicRandom(seed, fn) {
  const origRandom = Math.random;
  let state = seed >>> 0;
  Math.random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  try {
    return await fn();
  } finally {
    Math.random = origRandom;
  }
}

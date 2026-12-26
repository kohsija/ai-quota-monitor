'use strict';
/**
 * Small, dependency-free JSON settings store with defaults, deep-merge,
 * schema clamping and atomic (write-to-temp + rename) persistence.
 */
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');

const DEFAULTS = Object.freeze({
  version: 1,
  language: 'th', // 'th' | 'en'
  widget: {
    mode: 'detailed', // detailed | compact | rings | mini | graph
    theme: 'midnight', // midnight | frost | neon | mono | sunset | ocean
    scale: 1.0, // 0.6 .. 2.0
    opacity: 0.94, // whole-window opacity 0.2 .. 1
    bgOpacity: 0.78, // panel background alpha 0 .. 1
    blurFade: false, // fade to 35% when not hovered
    showRemaining: true, // true: show "% left"; false: show "% used"
    colorByLevel: true, // turn amber/red as quota runs low
    showPace: true, // show expected-usage marker
    showResetTimes: true,
    showExtras: true, // credits, extra usage, feature limits
    showAccount: false, // show account email / plan line
    showUpdated: true,
    orientation: 'horizontal', // for mini/compact/rings: vertical | horizontal
    graphRange: 24, // hours shown in graph mode
    cornerRadius: 14,
    fontFamily: 'system', // system | rounded | mono
    providers: { claude: true, chatgpt: true },
    order: ['claude', 'chatgpt'],
    accent: { claude: '#D97757', chatgpt: '#10A37F' },
    bounds: null, // {x,y} persisted position
    lockPosition: false,
    clickThrough: false,
    alwaysOnTop: true,
    surviveShowDesktop: true,
    hideOnFullscreen: false,
    snapToEdges: true,
    snapGap: 0, // px left between widget and screen edge when snapped (0 .. 40)
  },
  refresh: {
    intervalSec: 120, // 30 .. 3600
    onResume: true,
  },
  sources: {
    claude: 'auto', // auto | web | claude-code
    chatgpt: 'auto', // auto | codex | web
    chatgptFeatureLimits: true,
  },
  alerts: {
    enabled: true,
    thresholds: [25, 10], // remaining % thresholds
    onReset: true,
    sound: false,
  },
  hotkeys: {
    toggleWidget: 'Control+Alt+Q',
    toggleClickThrough: 'Control+Alt+L',
    cycleMode: 'Control+Alt+M',
    refresh: 'Control+Alt+R',
  },
  startup: {
    launchAtLogin: true,
    startHidden: false,
  },
  demo: false,
});

const ENUMS = {
  language: ['th', 'en'],
  'widget.mode': ['detailed', 'compact', 'rings', 'mini', 'graph'],
  'widget.theme': ['midnight', 'frost', 'neon', 'mono', 'sunset', 'ocean'],
  'widget.orientation': ['vertical', 'horizontal'],
  'widget.fontFamily': ['system', 'rounded', 'mono'],
  'sources.claude': ['auto', 'web', 'claude-code'],
  'sources.chatgpt': ['auto', 'codex', 'web'],
};

const RANGES = {
  'widget.scale': [0.6, 2.0],
  'widget.opacity': [0.2, 1],
  'widget.bgOpacity': [0, 1],
  'widget.graphRange': [1, 168],
  'widget.cornerRadius': [0, 28],
  'widget.snapGap': [0, 40],
  'refresh.intervalSec': [30, 3600],
};

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function deepMerge(base, patch) {
  if (!isPlainObject(base)) return patch === undefined ? base : patch;
  const out = { ...base };
  if (!isPlainObject(patch)) return out;
  for (const [k, v] of Object.entries(patch)) {
    if (isPlainObject(v) && isPlainObject(base[k])) out[k] = deepMerge(base[k], v);
    else if (v !== undefined) out[k] = v;
  }
  return out;
}

function getPath(obj, p) {
  return p.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function setPath(obj, p, value) {
  const keys = p.split('.');
  let o = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    if (!isPlainObject(o[keys[i]])) o[keys[i]] = {};
    o = o[keys[i]];
  }
  o[keys[keys.length - 1]] = value;
}

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Coerce a settings object back into a valid shape (never throws). */
function sanitize(input) {
  const s = deepMerge(JSON.parse(JSON.stringify(DEFAULTS)), input);
  for (const [p, allowed] of Object.entries(ENUMS)) {
    if (!allowed.includes(getPath(s, p))) setPath(s, p, getPath(DEFAULTS, p));
  }
  for (const [p, [lo, hi]] of Object.entries(RANGES)) {
    let v = Number(getPath(s, p));
    if (!Number.isFinite(v)) v = getPath(DEFAULTS, p);
    setPath(s, p, Math.min(hi, Math.max(lo, v)));
  }
  for (const k of ['claude', 'chatgpt']) {
    if (!HEX.test(String(s.widget.accent[k]))) s.widget.accent[k] = DEFAULTS.widget.accent[k];
    s.widget.providers[k] = s.widget.providers[k] !== false;
  }
  const order = Array.isArray(s.widget.order) ? s.widget.order.filter((x) => x === 'claude' || x === 'chatgpt') : [];
  for (const k of ['claude', 'chatgpt']) if (!order.includes(k)) order.push(k);
  s.widget.order = [...new Set(order)];
  if (!Array.isArray(s.alerts.thresholds)) s.alerts.thresholds = [...DEFAULTS.alerts.thresholds];
  s.alerts.thresholds = [...new Set(s.alerts.thresholds.map(Number).filter((n) => n > 0 && n < 100))]
    .sort((a, b) => b - a)
    .slice(0, 5);
  const b = s.widget.bounds;
  if (!(isPlainObject(b) && Number.isFinite(b.x) && Number.isFinite(b.y))) s.widget.bounds = null;
  for (const k of Object.keys(DEFAULTS.hotkeys)) {
    if (typeof s.hotkeys[k] !== 'string') s.hotkeys[k] = DEFAULTS.hotkeys[k];
  }
  s.version = DEFAULTS.version;
  return s;
}

class Store extends EventEmitter {
  constructor(dir, fileName = 'settings.json') {
    super();
    this.file = path.join(dir, fileName);
    this.data = sanitize({});
    this._saveTimer = null;
    try {
      fs.mkdirSync(dir, { recursive: true });
      if (fs.existsSync(this.file)) {
        this.data = sanitize(JSON.parse(fs.readFileSync(this.file, 'utf8')));
      }
    } catch (err) {
      // Corrupt file: keep a backup and start from defaults.
      try { fs.copyFileSync(this.file, this.file + '.corrupt-' + Date.now()); } catch { /* ignore */ }
      this.data = sanitize({});
    }
  }

  get() {
    return JSON.parse(JSON.stringify(this.data));
  }

  /** Apply a partial patch, sanitize, persist (debounced) and emit 'change'. */
  update(patch) {
    const prev = this.data;
    this.data = sanitize(deepMerge(prev, patch));
    this._scheduleSave();
    this.emit('change', this.get(), prev);
    return this.get();
  }

  /** Back to defaults, but keep the chosen language so the UI stays readable. */
  reset() {
    const prev = this.data;
    this.data = sanitize({ language: prev.language });
    this._scheduleSave();
    this.emit('change', this.get(), prev);
    return this.get();
  }

  _scheduleSave() {
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => this.flush(), 250);
  }

  flush() {
    clearTimeout(this._saveTimer);
    try {
      const tmp = this.file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
      fs.renameSync(tmp, this.file);
    } catch (err) {
      console.error('[store] save failed', err);
    }
  }
}

module.exports = { Store, DEFAULTS, sanitize, deepMerge };

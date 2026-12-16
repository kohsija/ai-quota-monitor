'use strict';
/**
 * Compact usage history for the graph mode: one series per
 * provider+window, points {t, u} (u = used %). Keeps 8 days, stores at most
 * one point per 2 minutes unless the value changed, and persists lazily.
 */
const fs = require('fs');
const path = require('path');

const KEEP_MS = 8 * 24 * 3600_000;
const MIN_GAP_MS = 2 * 60_000;
const MAX_POINTS = 6000;

class History {
  constructor(dir) {
    this.file = path.join(dir, 'history.json');
    this.series = {};
    this.dirty = false;
    try {
      const j = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      if (j && typeof j.series === 'object') this.series = j.series;
    } catch { /* first run */ }
    this.prune();
    this.timer = setInterval(() => this.flush(), 60_000);
    if (this.timer.unref) this.timer.unref();
  }

  add(provider, windows, now = Date.now()) {
    for (const w of windows || []) {
      if (w.usedPercent == null) continue;
      const key = `${provider}:${w.id}`;
      const arr = (this.series[key] = this.series[key] || []);
      const last = arr[arr.length - 1];
      const u = Math.round(w.usedPercent * 10) / 10;
      if (last && now - last.t < MIN_GAP_MS && last.u === u) continue;
      if (last && now - last.t < MIN_GAP_MS) arr[arr.length - 1] = { t: now, u };
      else arr.push({ t: now, u });
      if (arr.length > MAX_POINTS) arr.splice(0, arr.length - MAX_POINTS);
      this.dirty = true;
    }
  }

  prune(now = Date.now()) {
    for (const [k, arr] of Object.entries(this.series)) {
      const kept = Array.isArray(arr) ? arr.filter((p) => p && now - p.t <= KEEP_MS) : [];
      if (kept.length) this.series[k] = kept; else delete this.series[k];
    }
  }

  /** Series for the last `hours`, keyed by "provider:windowId". */
  get(hours = 24, now = Date.now()) {
    const since = now - hours * 3600_000;
    const out = {};
    for (const [k, arr] of Object.entries(this.series)) {
      const pts = arr.filter((p) => p.t >= since);
      if (pts.length) out[k] = pts;
    }
    return out;
  }

  clear() {
    this.series = {};
    this.dirty = true;
    this.flush();
  }

  flush() {
    if (!this.dirty) return;
    this.prune();
    try {
      const tmp = this.file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify({ v: 1, series: this.series }));
      fs.renameSync(tmp, this.file);
      this.dirty = false;
    } catch (err) {
      console.error('[history] save failed', err);
    }
  }
}

module.exports = { History };

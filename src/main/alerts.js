'use strict';
/**
 * Threshold + reset alert logic (pure, testable). Each window is tracked by
 * "provider:windowId". A threshold fires once when remaining% drops to or
 * below it and re-arms when remaining climbs 5 points above it (e.g. after
 * a reset). A reset alert fires when a window that was ≥ 50% used drops
 * back near zero or its reset timestamp moves forward a full period.
 */
class AlertTracker {
  constructor() {
    this.state = new Map(); // key -> { fired:Set<number>, lastUsed:number, lastReset:number|null }
  }

  /**
   * @returns {Array<{type:'low'|'reset', provider, windowId, label, remaining, threshold?}>}
   */
  evaluate(provider, windows, { thresholds = [25, 10], onReset = true } = {}) {
    const events = [];
    for (const w of windows || []) {
      if (w.usedPercent == null) continue;
      const key = `${provider}:${w.id}`;
      const remaining = Math.max(0, 100 - w.usedPercent);
      let st = this.state.get(key);
      if (!st) {
        // First observation: arm thresholds silently that are already crossed.
        st = { fired: new Set(thresholds.filter((t) => remaining <= t)), lastUsed: w.usedPercent, lastReset: w.resetsAt || null };
        this.state.set(key, st);
        continue;
      }
      // Re-arm.
      for (const t of [...st.fired]) if (remaining > t + 5) st.fired.delete(t);
      // Fire the lowest newly-crossed threshold only (avoid double alerts).
      const crossed = thresholds.filter((t) => remaining <= t && !st.fired.has(t));
      if (crossed.length) {
        const t = Math.min(...crossed);
        for (const c of crossed) st.fired.add(c);
        events.push({ type: 'low', provider, windowId: w.id, window: w, remaining, threshold: t });
      }
      const resetJump = st.lastReset && w.resetsAt && w.resetsAt - st.lastReset > 30 * 60_000;
      if (onReset && st.lastUsed >= 50 && w.usedPercent <= 5 && (resetJump || st.lastUsed - w.usedPercent >= 45)) {
        events.push({ type: 'reset', provider, windowId: w.id, window: w, remaining });
      }
      st.lastUsed = w.usedPercent;
      st.lastReset = w.resetsAt || st.lastReset;
    }
    return events;
  }
}

module.exports = { AlertTracker };

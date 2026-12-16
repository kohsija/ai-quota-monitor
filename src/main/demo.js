'use strict';
/** Realistic sample data for Demo mode (preview themes without signing in). */
function demoSnapshots(now = Date.now()) {
  const h = 3600_000;
  const wave = (period, amp, base) => base + amp * Math.sin(now / period);
  return {
    claude: {
      id: 'claude', status: 'ok', plan: 'Max', account: 'demo@example.com', source: 'demo', updatedAt: now, stale: false,
      windows: [
        { id: 'session', label: 'session', kind: 'session', usedPercent: Math.round(wave(9e5, 12, 38)), resetsAt: now + 2.3 * h, windowMinutes: 300 },
        { id: 'weekly', label: 'weekly', kind: 'weekly', usedPercent: 61, resetsAt: now + 2.6 * 24 * h, windowMinutes: 10080 },
        { id: 'weekly_opus', label: 'Opus', model: 'Opus', kind: 'model', usedPercent: 74, resetsAt: now + 2.6 * 24 * h, windowMinutes: 10080 },
        { id: 'weekly_sonnet', label: 'Sonnet', model: 'Sonnet', kind: 'model', usedPercent: 22, resetsAt: now + 2.6 * 24 * h, windowMinutes: 10080 },
      ],
      extras: [
        { id: 'extra_usage', label: 'extra_usage', value: '$4.20 / $50.00', percent: 8.4, detail: null, resetsAt: null },
        { id: 'weekly_breakdown', label: 'weekly_breakdown', value: 'Claude Code 64% · Chats 30% · Cowork 6%', percent: null, detail: null, resetsAt: null },
      ],
    },
    chatgpt: {
      id: 'chatgpt', status: 'ok', plan: 'Plus', account: 'demo@example.com', source: 'demo', updatedAt: now, stale: false,
      windows: [
        { id: 'session', label: '5h', kind: 'session', usedPercent: 83, resetsAt: now + 0.75 * h, windowMinutes: 300 },
        { id: 'weekly', label: 'week', kind: 'weekly', usedPercent: 47, resetsAt: now + 4.1 * 24 * h, windowMinutes: 10080 },
      ],
      extras: [
        { id: 'credits', label: 'credits', value: '1,250', percent: null, detail: null, resetsAt: null },
        { id: 'feat_deep_research', label: 'Deep research', value: '18', percent: null, detail: 'left', resetsAt: now + 9 * 24 * h },
        { id: 'feat_odyssey', label: 'Agent mode', value: '32', percent: null, detail: 'left', resetsAt: now + 9 * 24 * h },
      ],
    },
  };
}

function demoHistory(now = Date.now(), hours = 168) {
  const out = {};
  const mk = (key, fn) => {
    const pts = [];
    for (let t = now - hours * 3600_000; t <= now; t += 15 * 60_000) pts.push({ t, u: Math.max(0, Math.min(100, Math.round(fn(t) * 10) / 10)) });
    out[key] = pts;
  };
  const saw = (t, periodH, rate, offset = 0) => (((t / 3600_000 + offset) % periodH) / periodH) * rate;
  mk('claude:session', (t) => saw(t, 5, 70, 1.3) + 6 * Math.sin(t / 2e6));
  mk('claude:weekly', (t) => saw(t, 168, 100, 60));
  mk('chatgpt:session', (t) => saw(t, 5, 95, 3.1));
  mk('chatgpt:weekly', (t) => saw(t, 168, 80, 70));
  return out;
}

module.exports = { demoSnapshots, demoHistory };

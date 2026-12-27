'use strict';
const test = require('node:test');
const assert = require('node:assert');
const P = require('../src/main/providers/parse');
const { sanitize } = require('../src/main/store');
const { AlertTracker } = require('../src/main/alerts');

const NOW = Date.parse('2026-12-16T12:00:00Z');

test('claude usage: session, weekly, model windows, extra usage', () => {
  const body = {
    five_hour: { utilization: 37.5, resets_at: '2026-12-16T14:00:00.000Z' },
    seven_day: { utilization: 61, resets_at: '2026-12-19T00:00:00Z' },
    seven_day_opus: { utilization: 74, resets_at: null },
    seven_day_sonnet: null,
    seven_day_oauth_apps: null,
    extra_usage: { is_enabled: true, monthly_limit: 5000, used_credits: 420, utilization: 8.4 },
    seven_day_breakdown: { rows: [{ key: 'claude_code', display_name: 'Claude Code', percent: 64 }, { key: 'chat', display_name: 'Chats', percent: 36 }] },
  };
  const r = P.parseClaudeUsage(body, NOW);
  assert.deepStrictEqual(r.windows.map((w) => [w.id, w.kind, w.usedPercent]), [
    ['session', 'session', 37.5], ['weekly', 'weekly', 61], ['weekly_opus', 'model', 74],
  ]);
  assert.strictEqual(r.windows[0].resetsAt, Date.parse('2026-12-16T14:00:00Z'));
  assert.strictEqual(r.extras[0].value, '$4.20 / $50.00');
  assert.match(r.extras[1].value, /Claude Code 64%/);
});

test('claude usage: free plan nulls give no windows; garbage is safe', () => {
  assert.strictEqual(P.parseClaudeUsage({ five_hour: null, seven_day: null }).windows.length, 0);
  assert.strictEqual(P.parseClaudeUsage(null).windows.length, 0);
  assert.strictEqual(P.parseClaudeUsage({ five_hour: { utilization: 'x' } }).windows.length, 0);
});

test('claude usage: unknown seven_day_* model windows are picked up; >100 clamps', () => {
  const r = P.parseClaudeUsage({ seven_day: { utilization: 130 }, seven_day_fable: { utilization: 12 } });
  assert.strictEqual(r.windows[0].usedPercent, 100);
  assert.ok(r.windows.find((w) => w.model === 'Fable'));
});

test('claude org picking prefers chat/max over api-only', () => {
  const org = P.pickClaudeOrg([
    { uuid: 'a', capabilities: ['api'] },
    { uuid: 'b', capabilities: ['chat', 'claude_max'] },
    { uuid: 'c', capabilities: ['chat'] },
  ]);
  assert.strictEqual(org.uuid, 'b');
  assert.strictEqual(P.claudePlanFromOrg(org), 'Max');
});

test('chatgpt wham usage parsing', () => {
  const body = {
    plan_type: 'plus',
    rate_limit: {
      allowed: true, limit_reached: false,
      primary_window: { used_percent: 83, limit_window_seconds: 18000, reset_after_seconds: 2700, reset_at: 1765889700 },
      secondary_window: { used_percent: 47, limit_window_seconds: 604800, reset_after_seconds: 354240 },
    },
    credits: { has_credits: true, unlimited: false, balance: '1250.5' },
    additional_rate_limits: [{ limit_name: 'GPT-5.3-Codex-Spark', metered_feature: 'x', rate_limit: { primary_window: { used_percent: 5, limit_window_seconds: 18000, reset_after_seconds: 100 } } }],
  };
  const r = P.parseChatGPTUsage(body, NOW);
  assert.strictEqual(r.plan, 'Plus');
  assert.deepStrictEqual(r.windows.map((w) => [w.id, w.kind, w.usedPercent, w.windowMinutes]), [
    ['session', 'session', 83, 300], ['weekly', 'weekly', 47, 10080], ['m_gpt_5_3_codex_spark_p', 'model', 5, 300],
  ]);
  assert.strictEqual(r.windows[0].resetsAt, 1765889700 * 1000);
  assert.strictEqual(r.windows[1].resetsAt, NOW + 354240 * 1000);
  assert.strictEqual(r.extras[0].value, '1,250.5');
  assert.strictEqual(r.limitReached, false);
});

test('chatgpt free plan single 30-day window maps to weekly lane', () => {
  const r = P.parseChatGPTUsage({ rate_limit: { primary_window: { used_percent: 10, limit_window_seconds: 2592000, reset_after_seconds: 10 } } }, NOW);
  assert.strictEqual(r.windows.length, 1);
  assert.strictEqual(r.windows[0].kind, 'weekly');
  assert.strictEqual(r.windows[0].label, 'month');
});

test('chatgpt feature limits', () => {
  const r = P.parseChatGPTFeatureLimits({ limits_progress: [{ feature_name: 'deep_research', remaining: 18, reset_after: '2026-12-25T00:00:00Z' }, { feature_name: 'odd' }] }, NOW);
  assert.strictEqual(r.length, 1);
  assert.strictEqual(r[0].label, 'Deep research');
  assert.strictEqual(r[0].value, '18');
});

test('pace percent', () => {
  const w = { windowMinutes: 300, resetsAt: NOW + 150 * 60000 };
  assert.strictEqual(Math.round(P.pacePercent(w, NOW)), 50);
  assert.strictEqual(P.pacePercent({ windowMinutes: 300, resetsAt: NOW - 1 }, NOW), null);
});

test('cloudflare detection + jwt decode', () => {
  assert.ok(P.looksLikeCloudflare(403, '<title>Just a moment...</title>'));
  assert.ok(!P.looksLikeCloudflare(200, 'Just a moment'));
  const tok = 'x.' + Buffer.from(JSON.stringify({ exp: 1, email: 'a@b' })).toString('base64url') + '.y';
  assert.strictEqual(P.decodeJwtPayload(tok).email, 'a@b');
  assert.strictEqual(P.decodeJwtPayload('nope'), null);
});

test('settings sanitize clamps and repairs', () => {
  const s = sanitize({ widget: { mode: 'bogus', scale: 9, accent: { claude: 'red' }, order: ['chatgpt', 'x'] }, refresh: { intervalSec: 1 }, alerts: { thresholds: [10, 'a', 150, 25, 10] } });
  assert.strictEqual(s.widget.mode, 'detailed');
  assert.strictEqual(s.widget.scale, 2);
  assert.strictEqual(s.widget.accent.claude, '#D97757');
  assert.deepStrictEqual(s.widget.order, ['chatgpt', 'claude']);
  assert.strictEqual(s.refresh.intervalSec, 30);
  assert.deepStrictEqual(s.alerts.thresholds, [25, 10]);
});

test('alerts fire once per threshold and on reset', () => {
  const a = new AlertTracker();
  const w = (u, r = NOW + 3600000) => [{ id: 'session', usedPercent: u, resetsAt: r, windowMinutes: 300 }];
  assert.strictEqual(a.evaluate('claude', w(50)).length, 0); // first observation
  let ev = a.evaluate('claude', w(80));
  assert.deepStrictEqual(ev.map((e) => [e.type, e.threshold]), [['low', 25]]);
  assert.strictEqual(a.evaluate('claude', w(82)).length, 0);
  ev = a.evaluate('claude', w(95));
  assert.deepStrictEqual(ev.map((e) => [e.type, e.threshold]), [['low', 10]]);
  ev = a.evaluate('claude', w(1, NOW + 5 * 3600000));
  assert.deepStrictEqual(ev.map((e) => e.type), ['reset']);
  ev = a.evaluate('claude', w(80, NOW + 5 * 3600000));
  assert.deepStrictEqual(ev.map((e) => e.threshold), [25]); // re-armed
});

test('i18n duration formatting', () => {
  const I = require('../src/shared/i18n');
  assert.strictEqual(I.duration(2 * 3600000 + 5 * 60000, 'en'), '2h 05m');
  assert.strictEqual(I.duration(3 * 86400000 + 4 * 3600000, 'th'), '3 วัน 4 ชม.');
  assert.strictEqual(I.t('th', 'lowBody', { r: 9, t: 'x' }), 'เหลือ 9% · รีเซ็ตใน x');
});

test('every UI string exists in both languages', () => {
  const { STR, LANGUAGES } = require('../src/shared/i18n');
  assert.deepEqual(LANGUAGES.map((l) => l.id).sort(), Object.keys(STR).sort());
  assert.deepEqual(Object.keys(STR.th).sort(), Object.keys(STR.en).sort());
  for (const [k, v] of Object.entries(STR.en)) assert.doesNotMatch(v, /[\u0E00-\u0E7F]/, `Thai text in English string ${k}`);
});

test('resetting settings keeps the chosen language', () => {
  const dir = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'aqm-'));
  const { Store } = require('../src/main/store');
  const s = new Store(dir);
  s.update({ language: 'en', widget: { theme: 'neon' } });
  s.reset();
  assert.equal(s.get().language, 'en');
  assert.notEqual(s.get().widget.theme, 'neon');
  s.flush();
});

test('macOS: widget collection behaviour has no conflicting flags', () => {
  const { widgetCollectionBehavior: f } = require('../src/main/macos');
  const electronDefault = 1 | 4 | 128 | 256; // CanJoinAllSpaces, Managed, FullScreenPrimary, FullScreenAuxiliary
  const stay = 1 | 16 | 64 | 256; // CanJoinAllSpaces, Stationary, IgnoresCycle, FullScreenAuxiliary
  const sweep = 1 | 4 | 64 | 256; // Managed instead of Stationary
  assert.equal(f(electronDefault, true), stay);
  assert.equal(f(electronDefault, false), sweep);
  assert.equal(f(f(stay, false), true), stay);
  assert.equal(f(electronDefault | 2 | 8 | 32 | 512 | 2048, true), stay | 2048); // unrelated flags are kept
});

'use strict';
/**
 * Pure response parsers. Every function here is defensive: unknown or
 * malformed fields are skipped instead of throwing, so a server-side
 * shape change degrades to "less detail" rather than "broken widget".
 *
 * Normalised window shape:
 *   { id, label, usedPercent (0..100+), resetsAt (ms epoch|null),
 *     windowMinutes (number|null), kind: 'session'|'weekly'|'model'|'other' }
 * Normalised extra shape:
 *   { id, label, value (string), percent (0..100|null), detail (string|null), resetsAt }
 */

const num = (v) => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return null;
};

function toMs(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number' && Number.isFinite(v)) return v < 1e12 ? Math.round(v * 1000) : Math.round(v);
  const n = num(v);
  if (n != null) return n < 1e12 ? Math.round(n * 1000) : Math.round(n);
  const t = Date.parse(String(v));
  return Number.isFinite(t) ? t : null;
}

function clampPct(v) {
  const n = num(v);
  if (n == null) return null;
  return Math.max(0, Math.min(100, n));
}

function windowLabelFromMinutes(mins) {
  if (!mins) return null;
  if (mins === 300) return '5h';
  if (mins === 10080) return 'week';
  if (mins === 1440) return 'day';
  if (mins >= 40000 && mins <= 46000) return 'month';
  if (mins % 1440 === 0) return `${mins / 1440}d`;
  if (mins % 60 === 0) return `${mins / 60}h`;
  return `${mins}m`;
}

function prettyName(key) {
  return String(key || '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/* ------------------------------------------------------------------ */
/* Claude (claude.ai web  /api/organizations/{id}/usage  and           */
/*         api.anthropic.com /api/oauth/usage — same body shape)       */
/* ------------------------------------------------------------------ */

const CLAUDE_KNOWN = [
  ['five_hour', 'session', 'session', 300],
  ['seven_day', 'weekly', 'weekly', 10080],
  ['seven_day_opus', 'weekly_opus', 'model', 10080, 'Opus'],
  ['seven_day_sonnet', 'weekly_sonnet', 'model', 10080, 'Sonnet'],
  ['seven_day_oauth_apps', 'weekly_apps', 'other', 10080, 'Apps'],
  ['seven_day_cowork', 'weekly_cowork', 'other', 10080, 'Cowork'],
  ['seven_day_routines', 'weekly_routines', 'other', 10080, 'Routines'],
];

function parseClaudeUsage(body, now = Date.now()) {
  const windows = [];
  const extras = [];
  if (!body || typeof body !== 'object') return { windows, extras };

  const seen = new Set();
  for (const [key, id, kind, mins, model] of CLAUDE_KNOWN) {
    const w = body[key];
    if (!w || typeof w !== 'object') continue;
    const used = clampPct(w.utilization);
    if (used == null) continue;
    seen.add(key);
    windows.push({
      id,
      label: model ? `${model}` : id,
      model: model || null,
      usedPercent: used,
      resetsAt: toMs(w.resets_at),
      windowMinutes: mins,
      kind,
    });
  }
  // Weekly fallback: if only the OAuth-apps weekly exists, promote it.
  if (!windows.some((w) => w.kind === 'weekly')) {
    const apps = windows.find((w) => w.id === 'weekly_apps');
    if (apps) { apps.kind = 'weekly'; apps.id = 'weekly'; apps.label = 'weekly'; apps.model = null; }
  }
  // Any other unknown "seven_day_*" / "five_hour_*" windows with utilization.
  for (const [key, w] of Object.entries(body)) {
    if (seen.has(key) || !w || typeof w !== 'object' || Array.isArray(w)) continue;
    if (!/^(five_hour|seven_day)_/.test(key)) continue;
    if (CLAUDE_KNOWN.some((k) => k[0] === key)) continue;
    const used = clampPct(w.utilization);
    if (used == null) continue;
    const mins = key.startsWith('five_hour') ? 300 : 10080;
    windows.push({
      id: key,
      label: prettyName(key.replace(/^(five_hour|seven_day)_/, '')),
      model: prettyName(key.replace(/^(five_hour|seven_day)_/, '')),
      usedPercent: used,
      resetsAt: toMs(w.resets_at),
      windowMinutes: mins,
      kind: 'model',
    });
  }
  // Newer "limits" array with weekly_scoped entries (model-specific).
  if (Array.isArray(body.limits)) {
    for (const l of body.limits) {
      if (!l || typeof l !== 'object') continue;
      const scoped = l.weekly_scoped || l.scoped || null;
      const name = l.display_name || l.name || (scoped && scoped.display_name);
      const used = clampPct(l.utilization ?? l.percent ?? (scoped && scoped.utilization));
      if (!name || used == null || /all models/i.test(name)) continue;
      const id = 'limit_' + String(name).toLowerCase().replace(/[^a-z0-9]+/g, '_');
      if (windows.some((w) => w.id === id || (w.model && w.model.toLowerCase() === String(name).toLowerCase()))) continue;
      windows.push({
        id, label: String(name), model: String(name), usedPercent: used,
        resetsAt: toMs(l.resets_at ?? (scoped && scoped.resets_at)), windowMinutes: 10080, kind: 'model',
      });
    }
  }

  // Extra usage (pay-as-you-go overage). Amounts are reported in cents.
  const ex = body.extra_usage;
  if (ex && typeof ex === 'object' && ex.is_enabled) {
    const used = num(ex.used_credits);
    const limit = num(ex.monthly_limit);
    const util = clampPct(ex.utilization) ?? (used != null && limit ? (used / limit) * 100 : null);
    const fmt = (c) => '$' + (c / 100).toFixed(2);
    extras.push({
      id: 'extra_usage',
      label: 'extra_usage',
      value: used != null ? (limit ? `${fmt(used)} / ${fmt(limit)}` : fmt(used)) : '—',
      percent: util,
      detail: null,
      resetsAt: null,
    });
  }
  // Weekly product breakdown (share of weekly usage, not a quota).
  const br = body.seven_day_breakdown && Array.isArray(body.seven_day_breakdown.rows) ? body.seven_day_breakdown.rows : null;
  if (br) {
    const rows = br
      .map((r) => ({ name: r && (r.display_name || prettyName(r.key)), pct: num(r && r.percent) }))
      .filter((r) => r.name && r.pct != null && r.pct > 0)
      .sort((a, b) => b.pct - a.pct);
    if (rows.length) {
      extras.push({
        id: 'weekly_breakdown',
        label: 'weekly_breakdown',
        value: rows.map((r) => `${r.name} ${Math.round(r.pct)}%`).join(' · '),
        percent: null,
        detail: null,
        resetsAt: null,
      });
    }
  }
  windows.sort(windowSort);
  return { windows, extras, now };
}

function claudePlanFromOrg(org) {
  const caps = Array.isArray(org && org.capabilities) ? org.capabilities.map(String) : [];
  const has = (c) => caps.some((x) => x.toLowerCase() === c);
  if (has('claude_max')) return 'Max';
  if (has('claude_pro')) return 'Pro';
  if (caps.some((c) => /enterprise/i.test(c))) return 'Enterprise';
  if (caps.some((c) => /raven|team/i.test(c))) return 'Team';
  if (org && org.rate_limit_tier) {
    const t = String(org.rate_limit_tier);
    if (/max/i.test(t)) return 'Max';
    if (/pro/i.test(t)) return 'Pro';
  }
  return caps.includes('chat') ? 'Free' : null;
}

/** Pick the chat organisation (personal Pro/Max first) from /api/organizations. */
function pickClaudeOrg(orgs, preferredId) {
  if (!Array.isArray(orgs) || orgs.length === 0) return null;
  if (preferredId) {
    const p = orgs.find((o) => o && o.uuid === preferredId);
    if (p) return p;
  }
  const score = (o) => {
    const caps = Array.isArray(o && o.capabilities) ? o.capabilities : [];
    let s = 0;
    if (caps.includes('chat')) s += 10;
    if (caps.includes('claude_max')) s += 5;
    if (caps.includes('claude_pro')) s += 4;
    if (caps.length === 1 && caps[0] === 'api') s -= 20;
    return s;
  };
  return [...orgs].filter((o) => o && o.uuid).sort((a, b) => score(b) - score(a))[0] || null;
}

/* ------------------------------------------------------------------ */
/* ChatGPT / Codex   chatgpt.com/backend-api/wham/usage                */
/* ------------------------------------------------------------------ */

function parseWhamWindow(w, now) {
  if (!w || typeof w !== 'object') return null;
  const used = clampPct(w.used_percent ?? w.usedPercent);
  if (used == null) return null;
  const secs = num(w.limit_window_seconds ?? w.window_seconds);
  let resetsAt = toMs(w.reset_at ?? w.resets_at);
  const after = num(w.reset_after_seconds ?? w.resets_in_seconds);
  if (resetsAt == null && after != null) resetsAt = now + after * 1000;
  return { usedPercent: used, windowMinutes: secs ? Math.round(secs / 60) : null, resetsAt };
}

function kindForMinutes(m, fallback) {
  if (m == null) return fallback;
  return m <= 720 ? 'session' : 'weekly';
}

function parseChatGPTUsage(body, now = Date.now()) {
  const windows = [];
  const extras = [];
  if (!body || typeof body !== 'object') return { windows, extras, plan: null, limitReached: false };

  const rl = body.rate_limit || body.rateLimit || {};
  const p = parseWhamWindow(rl.primary_window, now);
  const s = parseWhamWindow(rl.secondary_window, now);
  if (p) windows.push({ id: 'session', label: windowLabelFromMinutes(p.windowMinutes) || '5h', model: null, kind: kindForMinutes(p.windowMinutes, 'session'), ...p });
  if (s) windows.push({ id: 'weekly', label: windowLabelFromMinutes(s.windowMinutes) || 'week', model: null, kind: kindForMinutes(s.windowMinutes, 'weekly'), ...s });
  // Two windows of the same kind (unusual plans): keep the shorter one as the session lane.
  if (windows.length === 2 && windows[0].kind === windows[1].kind) { windows[0].kind = 'session'; windows[1].kind = 'weekly'; }

  const addl = Array.isArray(body.additional_rate_limits) ? body.additional_rate_limits : [];
  for (const a of addl) {
    if (!a || typeof a !== 'object') continue;
    const name = a.limit_name || a.metered_feature || 'Model';
    const r = a.rate_limit || {};
    const ap = parseWhamWindow(r.primary_window, now);
    const as = parseWhamWindow(r.secondary_window, now);
    const slug = String(name).toLowerCase().replace(/[^a-z0-9]+/g, '_');
    if (ap) windows.push({ id: `m_${slug}_p`, label: `${name}`, model: String(name), kind: 'model', ...ap });
    if (as) windows.push({ id: `m_${slug}_s`, label: `${name}`, model: String(name), kind: 'model', ...as });
  }
  const cr = body.code_review_rate_limit;
  if (cr && typeof cr === 'object') {
    const c = parseWhamWindow(cr.primary_window, now);
    if (c) windows.push({ id: 'code_review', label: 'Code review', model: 'Code review', kind: 'other', ...c });
  }

  const credits = body.credits;
  if (credits && typeof credits === 'object') {
    if (credits.unlimited) {
      extras.push({ id: 'credits', label: 'credits', value: '∞', percent: null, detail: null, resetsAt: null });
    } else if (credits.has_credits || num(credits.balance)) {
      const bal = num(credits.balance);
      extras.push({
        id: 'credits', label: 'credits',
        value: bal != null ? bal.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '—',
        percent: null, detail: null, resetsAt: null,
      });
    }
  }
  windows.sort(windowSort);
  const plan = body.plan_type ? prettyName(body.plan_type) : null;
  const limitReached = Boolean(rl.limit_reached) || rl.allowed === false;
  return { windows, extras, plan, limitReached, email: body.email || null };
}

/** conversation/init → limits_progress: per-feature remaining counts. */
function parseChatGPTFeatureLimits(body, now = Date.now()) {
  const list = body && Array.isArray(body.limits_progress) ? body.limits_progress : [];
  const out = [];
  for (const f of list) {
    if (!f || typeof f !== 'object') continue;
    const remaining = num(f.remaining);
    if (remaining == null || !f.feature_name) continue;
    let resetsAt = toMs(f.reset_after);
    if (resetsAt != null && resetsAt < now - 60_000 && num(f.reset_after) != null && num(f.reset_after) < 1e8) {
      resetsAt = now + num(f.reset_after) * 1000; // relative seconds variant
    }
    out.push({
      id: 'feat_' + f.feature_name,
      label: FEATURE_NAMES[f.feature_name] || prettyName(f.feature_name),
      value: String(Math.max(0, Math.round(remaining))),
      percent: null,
      detail: 'left',
      resetsAt,
    });
  }
  return out;
}

const FEATURE_NAMES = {
  deep_research: 'Deep research',
  odyssey: 'Agent mode',
  agent: 'Agent mode',
  image_gen: 'Image generation',
  file_upload: 'File uploads',
  sora: 'Video (Sora)',
};

function windowSort(a, b) {
  const order = { session: 0, weekly: 1, model: 2, other: 3 };
  return (order[a.kind] ?? 9) - (order[b.kind] ?? 9);
}

/* ------------------------------------------------------------------ */
/* Helpers shared by UI + alerts                                       */
/* ------------------------------------------------------------------ */

/** Expected used% if consumption were perfectly even across the window. */
function pacePercent(win, now = Date.now()) {
  if (!win || !win.resetsAt || !win.windowMinutes) return null;
  const total = win.windowMinutes * 60_000;
  const left = win.resetsAt - now;
  if (left <= 0 || left > total * 1.05) return null;
  return Math.max(0, Math.min(100, ((total - left) / total) * 100));
}

function decodeJwtPayload(token) {
  try {
    const part = String(token).split('.')[1];
    if (!part) return null;
    const json = Buffer.from(part.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function looksLikeCloudflare(status, text) {
  if (status !== 403 && status !== 503 && status !== 429) return false;
  return /cf-chl|challenge-platform|Just a moment|Attention Required|cloudflare/i.test(String(text || '').slice(0, 4000));
}

module.exports = {
  parseClaudeUsage,
  parseChatGPTUsage,
  parseChatGPTFeatureLimits,
  pickClaudeOrg,
  claudePlanFromOrg,
  pacePercent,
  decodeJwtPayload,
  looksLikeCloudflare,
  windowLabelFromMinutes,
  toMs,
};

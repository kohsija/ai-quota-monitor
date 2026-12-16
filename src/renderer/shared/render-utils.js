/* Rendering helpers shared by the widget and settings preview. */
(function (root) {
  'use strict';

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // Original simple marks (not the vendors' logos): a radiant spark for
  // Claude and a six-petal knot for ChatGPT, tinted with the accent colour.
  const LOGOS = {
    claude:
      '<svg class="logo" viewBox="0 0 24 24" aria-hidden="true"><g stroke="currentColor" stroke-width="2.4" stroke-linecap="round">' +
      [0, 30, 60, 90, 120, 150].map((a) => `<line x1="12" y1="3.2" x2="12" y2="20.8" transform="rotate(${a} 12 12)"/>`).join('') +
      '</g></svg>',
    chatgpt:
      '<svg class="logo" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9">' +
      [0, 60, 120].map((a) => `<rect x="7.2" y="2.6" width="9.6" height="18.8" rx="4.8" transform="rotate(${a} 12 12)"/>`).join('') +
      '</g></svg>',
  };
  const NAMES = { claude: 'Claude', chatgpt: 'ChatGPT' };

  function pacePercent(w, now) {
    if (!w || !w.resetsAt || !w.windowMinutes) return null;
    const total = w.windowMinutes * 60000;
    const left = w.resetsAt - now;
    if (left <= 0 || left > total * 1.05) return null;
    return Math.max(0, Math.min(100, ((total - left) / total) * 100));
  }

  function level(remaining) {
    if (remaining == null) return 'na';
    if (remaining <= 10) return 'bad';
    if (remaining <= 30) return 'warn';
    return 'ok';
  }

  function clockTime(ms, lang) {
    if (!ms) return '';
    const d = new Date(ms);
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    const time = d.toLocaleTimeString(lang === 'th' ? 'th-TH' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
    if (sameDay) return time;
    const day = d.toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    return `${day} ${time}`;
  }

  function ago(ms, lang) {
    if (!ms) return '';
    const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
    if (s < 45) return root.I18N.t(lang, 'justNow');
    return `${root.I18N.duration(s * 1000, lang)} ${root.I18N.t(lang, 'ago')}`;
  }

  /** Main windows (session + weekly) first; model windows after. */
  function primaryWindows(sn) {
    const ws = (sn && sn.windows) || [];
    const session = ws.find((w) => w.kind === 'session');
    const weekly = ws.find((w) => w.kind === 'weekly');
    return { session, weekly, others: ws.filter((w) => w !== session && w !== weekly) };
  }

  root.RU = { esc, LOGOS, NAMES, pacePercent, level, clockTime, ago, primaryWindows };
})(typeof window !== 'undefined' ? window : this);

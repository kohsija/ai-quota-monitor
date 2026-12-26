/* Shared UI strings (main process + renderers). */
(function (root) {
  'use strict';
  const STR = {
    en: {
      appName: 'AI Quota Monitor',
      session: 'Session', weekly: 'Weekly', '5h': '5-hour', week: 'Weekly', day: 'Daily', month: 'Monthly',
      left: 'left', used: 'used', resetsIn: 'Resets in', resetsAt: 'Resets', resetNow: 'Resetting…',
      extra_usage: 'Extra usage', credits: 'Credits', weekly_breakdown: 'This week',
      updated: 'Updated', justNow: 'just now', ago: 'ago', stale: 'Showing last known data',
      loading: 'Loading…', signIn: 'Sign in', signInTo: 'Sign in to', notSignedIn: 'Not signed in',
      error: 'Error', retry: 'Retry', limitReached: 'Limit reached',
      pace: 'Pace', onPace: 'on pace', ahead: 'over pace', behind: 'under pace',
      refresh: 'Refresh now', settings: 'Settings…', quit: 'Quit', show: 'Show widget', hide: 'Hide widget',
      mode: 'Display mode', theme: 'Theme', lock: 'Lock position', clickThrough: 'Click-through (Ctrl+Alt+L to undo)',
      alwaysOnTop: 'Always on top', accounts: 'Accounts', demo: 'Demo mode',
      m_detailed: 'Detailed', m_compact: 'Compact', m_rings: 'Rings', m_mini: 'Mini bar', m_graph: 'History graph',
      t_midnight: 'Midnight glass', t_frost: 'Frost (light)', t_neon: 'Neon', t_mono: 'Monochrome', t_sunset: 'Sunset', t_ocean: 'Ocean',
      lowTitle: '{p}: {w} quota low', lowBody: '{r}% left · resets in {t}',
      resetTitle: '{p}: {w} quota reset', resetBody: 'You have {r}% available again.',
      tipSettings: 'Settings', tipHide: 'Hide', on: 'on', off: 'off', now: 'now', noServices: 'No services selected.',
      noData: 'No quota data yet', freePlan: 'No usage limits reported for this plan',
      src_web: 'web session', src_codex: 'Codex CLI', 'src_claude-code': 'Claude Code', src_demo: 'demo',
      hidden: 'Hidden', models: 'Models',
    },
    th: {
      appName: 'AI Quota Monitor',
      session: 'เซสชัน', weekly: 'รายสัปดาห์', '5h': '5 ชั่วโมง', week: 'รายสัปดาห์', day: 'รายวัน', month: 'รายเดือน',
      left: 'เหลือ', used: 'ใช้ไป', resetsIn: 'รีเซ็ตใน', resetsAt: 'รีเซ็ต', resetNow: 'กำลังรีเซ็ต…',
      extra_usage: 'Extra usage', credits: 'เครดิต', weekly_breakdown: 'สัปดาห์นี้',
      updated: 'อัปเดต', justNow: 'เมื่อสักครู่', ago: 'ที่แล้ว', stale: 'แสดงข้อมูลล่าสุดที่มี',
      loading: 'กำลังโหลด…', signIn: 'เข้าสู่ระบบ', signInTo: 'เข้าสู่ระบบ', notSignedIn: 'ยังไม่ได้เข้าสู่ระบบ',
      error: 'ผิดพลาด', retry: 'ลองใหม่', limitReached: 'ใช้ครบโควต้าแล้ว',
      pace: 'อัตราใช้', onPace: 'ตามเกณฑ์', ahead: 'ใช้เร็วกว่าเกณฑ์', behind: 'ใช้ช้ากว่าเกณฑ์',
      refresh: 'รีเฟรชตอนนี้', settings: 'ตั้งค่า…', quit: 'ออกจากโปรแกรม', show: 'แสดงวิดเจ็ต', hide: 'ซ่อนวิดเจ็ต',
      mode: 'โหมดแสดงผล', theme: 'ธีม', lock: 'ล็อกตำแหน่ง', clickThrough: 'คลิกทะลุ (Ctrl+Alt+L เพื่อยกเลิก)',
      alwaysOnTop: 'อยู่บนสุดเสมอ', accounts: 'บัญชี', demo: 'โหมดตัวอย่าง',
      m_detailed: 'ละเอียด', m_compact: 'กะทัดรัด', m_rings: 'วงแหวน', m_mini: 'แถบมินิ', m_graph: 'กราฟประวัติ',
      t_midnight: 'Midnight glass', t_frost: 'Frost (สว่าง)', t_neon: 'Neon', t_mono: 'ขาวดำ', t_sunset: 'Sunset', t_ocean: 'Ocean',
      lowTitle: '{p}: โควต้า{w}ใกล้หมด', lowBody: 'เหลือ {r}% · รีเซ็ตใน {t}',
      resetTitle: '{p}: โควต้า{w}รีเซ็ตแล้ว', resetBody: 'กลับมาใช้ได้ {r}% แล้ว',
      tipSettings: 'ตั้งค่า', tipHide: 'ซ่อน', on: 'เปิด', off: 'ปิด', now: 'ตอนนี้', noServices: 'ยังไม่ได้เลือกบริการที่จะแสดง',
      noData: 'ยังไม่มีข้อมูลโควต้า', freePlan: 'แพ็กเกจนี้ไม่มีการรายงานโควต้า',
      src_web: 'เว็บ', src_codex: 'Codex CLI', 'src_claude-code': 'Claude Code', src_demo: 'ตัวอย่าง',
      hidden: 'ซ่อนอยู่', models: 'โมเดล',
    },
  };

  /** Selectable UI languages, each named in its own language. */
  const LANGUAGES = [{ id: 'th', name: 'ไทย' }, { id: 'en', name: 'English' }];

  function t(lang, key, vars) {
    const d = STR[lang] || STR.en;
    let s = d[key] != null ? d[key] : STR.en[key] != null ? STR.en[key] : key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? String(vars[k]) : ''));
    return s;
  }

  /** "2h 05m", "3d 4h", "12m", "45s" */
  function duration(ms, lang) {
    if (ms == null || !Number.isFinite(ms)) return '—';
    if (ms <= 0) return lang === 'th' ? '0 นาที' : '0m';
    const s = Math.floor(ms / 1000);
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (lang === 'th') {
      if (d > 0) return `${d} วัน ${h} ชม.`;
      if (h > 0) return `${h} ชม. ${String(m).padStart(2, '0')} น.`;
      if (m > 0) return `${m} นาที`;
      return `${s} วิ`;
    }
    if (d > 0) return `${d}d ${h}h`;
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
    if (m > 0) return `${m}m`;
    return `${s}s`;
  }

  /** Window title: model name, or session/weekly label. */
  function windowTitle(lang, w) {
    if (w.model) return w.model;
    if (w.kind === 'session') return t(lang, w.windowMinutes === 300 || !w.windowMinutes ? '5h' : w.label);
    if (w.kind === 'weekly') return t(lang, w.windowMinutes === 10080 || !w.windowMinutes ? 'weekly' : w.label);
    return t(lang, w.label);
  }

  const api = { t, duration, windowTitle, STR, LANGUAGES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.I18N = api;
})(typeof window !== 'undefined' ? window : this);

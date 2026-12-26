/* global I18N, RU, aqm */
(function () {
  'use strict';
  const { esc, LOGOS, NAMES } = RU;

  const L = {
    th: {
      tabAccounts: 'บัญชีและแหล่งข้อมูล', tabDisplay: 'การแสดงผล', tabAppearance: 'หน้าตา', tabBehavior: 'การทำงาน',
      tabAlerts: 'การแจ้งเตือน', tabHotkeys: 'ปุ่มลัด', tabAbout: 'เกี่ยวกับ',
      accountsLead: 'เลือกวิธีดึงข้อมูลโควต้า ข้อมูลเข้าสู่ระบบถูกเก็บไว้ในเครื่องนี้เท่านั้น และใช้เพื่ออ่านหน้า Usage ของบัญชีคุณเท่านั้น',
      mode: 'โหมดแสดงผล', orientation: 'การจัดวาง (มินิ/กะทัดรัด/วงแหวน)', vertical: 'แนวตั้ง', horizontal: 'แนวนอน',
      orientationHint: 'แนวนอนเหมาะวางชิดขอบบน/ล่างของจอ', graphRange: 'ช่วงเวลาของกราฟ', show: 'สิ่งที่แสดง',
      showRemaining: 'แสดงเป็น % ที่เหลือ (ปิด = % ที่ใช้ไป)', showResetTimes: 'เวลานับถอยหลังรีเซ็ต', showPace: 'ตัวบอกอัตราการใช้ (pace)',
      showExtras: 'เครดิต / Extra usage / โควต้าฟีเจอร์', showAccount: 'อีเมลบัญชี', showUpdated: 'เวลาอัปเดตล่าสุด', colorByLevel: 'เปลี่ยนสีเมื่อใกล้หมด',
      order: 'ลำดับการแสดง', swap: 'สลับลำดับ',
      theme: 'ธีม', scale: 'ขนาด', scaleHint: 'หรือกด Ctrl + หมุนล้อเมาส์บนวิดเจ็ต', opacity: 'ความทึบทั้งวิดเจ็ต', bgOpacity: 'ความทึบพื้นหลัง',
      cornerRadius: 'ความโค้งมุม', font: 'ฟอนต์', fontSystem: 'ระบบ (Segoe UI)', fontRounded: 'มน', fontMono: 'Monospace',
      accent: 'สีประจำบริการ', resetColors: 'คืนค่าสี', blurFade: 'จางลงเมื่อเมาส์ไม่ได้ชี้ (ลดการรบกวนสายตา)',
      alwaysOnTop: 'อยู่บนสุดเสมอ', surviveShowDesktop: 'ไม่หายเมื่อกด Show desktop (Win+D / Win+M)', hideOnFullscreen: 'ซ่อนอัตโนมัติเมื่อเล่นเกม/ดูวิดีโอเต็มจอ',
      lockPosition: 'ล็อกตำแหน่ง (ลากไม่ได้)', clickThrough: 'คลิกทะลุ (เมาส์ผ่านวิดเจ็ตได้)', snapToEdges: 'ดูดติดขอบจอ', snapGap: 'ระยะห่างจากขอบจอเมื่อดูดติด', snapGapHint: '0 = ชิดขอบจอพอดี',
      launchAtLogin: 'เปิดอัตโนมัติเมื่อเข้า Windows', startHidden: 'เริ่มแบบซ่อน (อยู่ใน tray)', onResume: 'รีเฟรชทันทีหลังเครื่องตื่นจาก sleep', demo: 'โหมดตัวอย่าง (ข้อมูลจำลอง)',
      interval: 'ความถี่ในการรีเฟรช', intervalHint: 'แนะนำ 1–2 นาที ตัวนับถอยหลังเดินทุกวินาทีอยู่แล้ว', position: 'ตำแหน่งวิดเจ็ต', resetPos: 'ย้ายกลับมุมขวาบน',
      alertsEnabled: 'แจ้งเตือนเมื่อโควต้าใกล้หมด', alertsReset: 'แจ้งเตือนเมื่อโควต้ารีเซ็ต', alertsSound: 'มีเสียง',
      thresholds: 'เกณฑ์แจ้งเตือน (% ที่เหลือ)', thresholdsHint: 'คั่นด้วยจุลภาค เช่น 25, 10 (สูงสุด 5 ค่า)',
      hotkeysLead: 'คลิกช่องแล้วกดปุ่มลัดที่ต้องการ กด Backspace เพื่อลบ ใช้ได้ทั้งระบบแม้โปรแกรมไม่ได้โฟกัส',
      hkToggle: 'แสดง/ซ่อนวิดเจ็ต', hkClick: 'เปิด/ปิดคลิกทะลุ', hkMode: 'เปลี่ยนโหมดแสดงผล', hkRefresh: 'รีเฟรชทันที',
      mouse: 'การใช้เมาส์', clearHistory: 'ล้างประวัติกราฟ', resetAll: 'คืนค่าตั้งค่าทั้งหมด', quitApp: 'ออกจากโปรแกรม',
      tipDrag: 'ลากที่ใดก็ได้บนวิดเจ็ตเพื่อย้าย', tipDbl: 'ดับเบิลคลิกเพื่อเปลี่ยนโหมด', tipRight: 'คลิกขวาเพื่อเปิดเมนู', tipWheel: 'Ctrl + ล้อเมาส์เพื่อปรับขนาด', tipTray: 'คลิกไอคอนใน tray เพื่อแสดง/ซ่อน',
      signedIn: 'เชื่อมต่อแล้ว', notSigned: 'ยังไม่เชื่อมต่อ', error: 'มีปัญหา', loading: 'กำลังโหลด',
      webSession: 'เข้าสู่ระบบในโปรแกรม', signIn: 'เข้าสู่ระบบ', signOut: 'ออกจากระบบ', importDesktop: 'นำเข้าจากแอป Claude Desktop',
      source: 'แหล่งข้อมูล', auto: 'อัตโนมัติ (แนะนำ)', webOnly: 'เว็บ (เข้าสู่ระบบในโปรแกรม)', ccOnly: 'Claude Code (~/.claude)', codexOnly: 'Codex CLI (~/.codex)',
      found: 'พบ', notFound: 'ไม่พบ', expired: 'หมดอายุ', paste: 'วางคุกกี้เอง (ขั้นสูง)', pasteHint: 'วางค่า Cookie header ทั้งหมด หรือค่า sessionKey / session-token อย่างเดียว',
      save: 'บันทึก', featLimits: 'ดึงโควต้าฟีเจอร์ (Deep research, Agent ฯลฯ)', googleNote: 'ถ้า Google ไม่ยอมให้ล็อกอินในหน้าต่างนี้ ให้ใช้อีเมล หรือปุ่มนำเข้า/วางคุกกี้แทน',
      codexNote: 'ใช้สิทธิ์จาก Codex CLI ที่ล็อกอินไว้แล้วได้ทันที โดยไม่ต้องล็อกอินซ้ำ',
      imported: 'นำเข้าเรียบร้อย', saved: 'บันทึกแล้ว', hkFail: 'ลงทะเบียนไม่สำเร็จ (อาจชนกับโปรแกรมอื่น):', hkOk: 'ปุ่มลัดทั้งหมดใช้งานได้',
      lastUpdate: 'อัปเดตล่าสุด', windows: 'โควต้าที่พบ', aboutText: 'วิดเจ็ตลอยจอสำหรับติดตามโควต้า ChatGPT และ Claude แบบเรียลไทม์',
      privacy: 'ความเป็นส่วนตัว: ไม่มีการส่งข้อมูลไปที่อื่นนอกจาก claude.ai / chatgpt.com / api.anthropic.com ของบัญชีคุณเอง',
      dataDir: 'ไฟล์ตั้งค่าเก็บที่ %APPDATA%\\AI Quota Monitor',
    },
    en: {
      tabAccounts: 'Accounts & sources', tabDisplay: 'Display', tabAppearance: 'Appearance', tabBehavior: 'Behavior',
      tabAlerts: 'Alerts', tabHotkeys: 'Hotkeys', tabAbout: 'About',
      accountsLead: 'Choose how quota data is fetched. Sign-ins stay on this computer and are only used to read your own usage pages.',
      mode: 'Display mode', orientation: 'Layout (mini/compact/rings)', vertical: 'Vertical', horizontal: 'Horizontal',
      orientationHint: 'Horizontal suits the top or bottom screen edge', graphRange: 'Graph time range', show: 'Show',
      showRemaining: 'Show % remaining (off = % used)', showResetTimes: 'Reset countdowns', showPace: 'Pace marker',
      showExtras: 'Credits / extra usage / feature limits', showAccount: 'Account e-mail', showUpdated: 'Last updated time', colorByLevel: 'Change colour when running low',
      order: 'Order', swap: 'Swap order',
      theme: 'Theme', scale: 'Size', scaleHint: 'Or Ctrl + mouse wheel on the widget', opacity: 'Widget opacity', bgOpacity: 'Background opacity',
      cornerRadius: 'Corner radius', font: 'Font', fontSystem: 'System (Segoe UI)', fontRounded: 'Rounded', fontMono: 'Monospace',
      accent: 'Service colours', resetColors: 'Reset colours', blurFade: 'Fade when the mouse is away',
      alwaysOnTop: 'Always on top', surviveShowDesktop: 'Stay visible on Show desktop (Win+D / Win+M)', hideOnFullscreen: 'Auto-hide for fullscreen games/videos',
      lockPosition: 'Lock position', clickThrough: 'Click-through', snapToEdges: 'Snap to screen edges', snapGap: 'Gap from screen edge when snapped', snapGapHint: '0 = flush with the screen edge',
      launchAtLogin: 'Start with Windows', startHidden: 'Start hidden (tray only)', onResume: 'Refresh after waking from sleep', demo: 'Demo mode (sample data)',
      interval: 'Refresh interval', intervalHint: '1–2 minutes recommended; countdowns tick every second anyway', position: 'Widget position', resetPos: 'Move to top-right',
      alertsEnabled: 'Notify when quota runs low', alertsReset: 'Notify when quota resets', alertsSound: 'Play sound',
      thresholds: 'Alert thresholds (% remaining)', thresholdsHint: 'Comma separated, e.g. 25, 10 (max 5)',
      hotkeysLead: 'Click a field and press the shortcut. Backspace clears it. Works system-wide.',
      hkToggle: 'Show/hide widget', hkClick: 'Toggle click-through', hkMode: 'Cycle display mode', hkRefresh: 'Refresh now',
      mouse: 'Mouse', clearHistory: 'Clear graph history', resetAll: 'Reset all settings', quitApp: 'Quit',
      tipDrag: 'Drag anywhere on the widget to move it', tipDbl: 'Double-click to cycle display modes', tipRight: 'Right-click for the menu', tipWheel: 'Ctrl + wheel to resize', tipTray: 'Click the tray icon to show/hide',
      signedIn: 'Connected', notSigned: 'Not connected', error: 'Problem', loading: 'Loading',
      webSession: 'In-app sign-in', signIn: 'Sign in', signOut: 'Sign out', importDesktop: 'Import from Claude Desktop app',
      source: 'Data source', auto: 'Automatic (recommended)', webOnly: 'Web (in-app sign-in)', ccOnly: 'Claude Code (~/.claude)', codexOnly: 'Codex CLI (~/.codex)',
      found: 'found', notFound: 'not found', expired: 'expired', paste: 'Paste cookie manually (advanced)', pasteHint: 'Paste a full Cookie header, or just the sessionKey / session-token value',
      save: 'Save', featLimits: 'Fetch feature limits (Deep research, Agent…)', googleNote: 'If Google refuses to sign in inside this window, use e-mail sign-in or import/paste instead.',
      codexNote: 'Uses your existing Codex CLI sign-in — no extra login needed.',
      imported: 'Imported', saved: 'Saved', hkFail: 'Could not register (in use by another app):', hkOk: 'All hotkeys registered',
      lastUpdate: 'Last update', windows: 'Quotas found', aboutText: 'A floating widget that tracks your ChatGPT and Claude quotas in real time.',
      privacy: 'Privacy: data is only exchanged with claude.ai / chatgpt.com / api.anthropic.com for your own account.',
      dataDir: 'Settings live in %APPDATA%\\AI Quota Monitor',
    },
  };

  let st = null;
  let lang = 'th';
  let auth = null;
  const MAC_WORDS = [
    [/Win\+D \/ Win\+M/g, 'Show Desktop / Mission Control'], [/เมื่อเข้า Windows/g, 'เมื่อเข้า macOS'], [/with Windows/g, 'at login'],
    [/ใน tray/g, 'บนแถบเมนู'], [/\(tray only\)/g, '(menu bar only)'], [/the tray icon/g, 'the menu-bar icon'],
  ];
  const txRaw = (k) => (L[lang] && L[lang][k]) || L.en[k] || k;
  const tx = (k) => {
    let v = txRaw(k);
    if (st && st.platform === 'darwin' && typeof v === 'string') for (const [re, to] of MAC_WORDS) v = v.replace(re, to);
    return v;
  };
  const tt = (k, v) => I18N.t(lang, k, v);

  // -------------------------------------------------------------- utils
  const get = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  function patchFor(p, v) {
    const keys = p.split('.');
    const out = {};
    let o = out;
    keys.forEach((k, i) => { if (i === keys.length - 1) o[k] = v; else { o[k] = {}; o = o[k]; } });
    return out;
  }
  const update = (p, v) => aqm.updateSettings(patchFor(p, v));
  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => el.classList.remove('show'), 2600);
  }

  // -------------------------------------------------------------- tabs
  function showTab(name) {
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    document.querySelectorAll('.page').forEach((p) => p.classList.toggle('active', p.id === 'p-' + name));
    if (name === 'accounts') refreshAuth();
  }
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  aqm.onTab((t) => showTab(t));

  // -------------------------------------------------------------- generic bindings
  function bindInputs() {
    document.querySelectorAll('[data-key]').forEach((el) => {
      if (el.classList.contains('hk')) return;
      const key = el.dataset.key;
      const ev = el.type === 'range' ? 'input' : 'change';
      el.addEventListener(ev, () => {
        let v = el.type === 'checkbox' ? el.checked : el.value;
        if (el.dataset.type === 'number') v = Number(v);
        const out = document.querySelector(`output[data-for="${key}"]`);
        if (out) out.textContent = fmtOut(key, v);
        clearTimeout(el._t);
        el._t = setTimeout(() => update(key, v), el.type === 'range' ? 60 : 0);
      });
    });
  }

  function fmtOut(key, v) {
    if (key === 'widget.cornerRadius' || key === 'widget.snapGap') return `${v}px`;
    if (key === 'widget.scale') return `${Math.round(v * 100)}%`;
    return `${Math.round(v * 100)}%`;
  }

  function syncInputs() {
    const s = st.settings;
    document.querySelectorAll('[data-key]').forEach((el) => {
      if (document.activeElement === el && el.type === 'range') return;
      const v = get(s, el.dataset.key);
      if (el.type === 'checkbox') el.checked = Boolean(v);
      else if (el.classList.contains('hk')) { if (!el.classList.contains('rec')) el.value = v || '—'; }
      else el.value = String(v);
      const out = document.querySelector(`output[data-for="${el.dataset.key}"]`);
      if (out) out.textContent = fmtOut(el.dataset.key, v);
    });
    const th = document.getElementById('thresholds');
    if (document.activeElement !== th) th.value = s.alerts.thresholds.join(', ');
    document.getElementById('orderLabel').textContent = s.widget.order.map((id) => NAMES[id]).join('  →  ');
  }

  function applyI18n() {
    document.documentElement.lang = lang;
    document.title = `AI Quota Monitor — ${tt('settings').replace('…', '')}`;
    langSeg.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    document.getElementById('hkStatus').textContent = '';
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = tx(el.dataset.i18n); });
    document.getElementById('mouseTips').innerHTML = ['tipDrag', 'tipDbl', 'tipRight', 'tipWheel', 'tipTray'].map((k) => `<li>${esc(tx(k))}</li>`).join('');
  }

  // -------------------------------------------------------------- pickers
  const MODE_ART = {
    detailed: '<rect x="8" y="8" width="124" height="48" rx="6" fill="#ffffff10"/><rect x="16" y="16" width="40" height="5" rx="2" fill="#D97757"/><rect x="16" y="27" width="108" height="4" rx="2" fill="#ffffff22"/><rect x="16" y="27" width="70" height="4" rx="2" fill="#D97757"/><rect x="16" y="37" width="108" height="4" rx="2" fill="#ffffff22"/><rect x="16" y="37" width="44" height="4" rx="2" fill="#10A37F"/><rect x="16" y="46" width="30" height="4" rx="2" fill="#ffffff22"/><rect x="50" y="46" width="30" height="4" rx="2" fill="#ffffff22"/>',
    compact: '<rect x="20" y="12" width="100" height="40" rx="6" fill="#ffffff10"/><circle cx="30" cy="22" r="3" fill="#D97757"/><rect x="38" y="20" width="74" height="4" rx="2" fill="#D97757"/><circle cx="30" cy="40" r="3" fill="#10A37F"/><rect x="38" y="38" width="50" height="4" rx="2" fill="#10A37F"/>',
    rings: '<circle cx="45" cy="32" r="20" fill="none" stroke="#ffffff22" stroke-width="5"/><circle cx="45" cy="32" r="20" fill="none" stroke="#D97757" stroke-width="5" stroke-dasharray="90 126" transform="rotate(-90 45 32)" stroke-linecap="round"/><circle cx="95" cy="32" r="20" fill="none" stroke="#ffffff22" stroke-width="5"/><circle cx="95" cy="32" r="20" fill="none" stroke="#10A37F" stroke-width="5" stroke-dasharray="50 126" transform="rotate(-90 95 32)" stroke-linecap="round"/>',
    mini: '<rect x="14" y="24" width="112" height="16" rx="8" fill="#ffffff14"/><circle cx="24" cy="32" r="3" fill="#D97757"/><rect x="32" y="30" width="26" height="4" rx="2" fill="#D97757"/><circle cx="76" cy="32" r="3" fill="#10A37F"/><rect x="84" y="30" width="26" height="4" rx="2" fill="#10A37F"/>',
    graph: '<rect x="8" y="8" width="124" height="48" rx="6" fill="#ffffff10"/><path d="M16 44 L36 30 L46 40 L66 20 L78 34 L96 26 L124 18" fill="none" stroke="#D97757" stroke-width="2.5" stroke-linejoin="round"/><path d="M16 50 L50 46 L80 40 L124 36" fill="none" stroke="#10A37F" stroke-width="2" stroke-dasharray="4 3"/>',
  };
  const MODE_DESC = {
    th: { detailed: 'ครบทุกข้อมูล โมเดล เครดิต เวลารีเซ็ต', compact: 'แถบคู่ ประหยัดพื้นที่', rings: 'กราฟวงแหวนสวย ๆ', mini: 'แถบเล็กที่สุด วางขอบจอ', graph: 'กราฟเส้นย้อนหลัง' },
    en: { detailed: 'Everything: models, credits, resets', compact: 'Dual bars, space-saving', rings: 'Pretty radial gauges', mini: 'Smallest pill for screen edges', graph: 'History line chart' },
  };
  const THEME_SW = {
    midnight: ['#11131c', '#161925'], frost: ['#fafbfe', '#e9eef7'], neon: ['#0c071c', '#1a092e'],
    mono: ['#121212', '#1a1a1a'], sunset: ['#2e1234', '#5c222c'], ocean: ['#061e30', '#083e4e'],
  };

  function renderPickers() {
    const s = st.settings;
    document.getElementById('modes').innerHTML = ['detailed', 'compact', 'rings', 'mini', 'graph'].map((m) => `
      <button class="pick ${s.widget.mode === m ? 'active' : ''}" data-mode="${m}">
        <svg viewBox="0 0 140 64">${MODE_ART[m]}</svg><b>${esc(tt('m_' + m))}</b><small>${esc(MODE_DESC[lang][m])}</small></button>`).join('');
    document.getElementById('themes').innerHTML = Object.keys(THEME_SW).map((k) => {
      const [a, b] = THEME_SW[k];
      return `<button class="pick ${s.widget.theme === k ? 'active' : ''}" data-theme="${k}">
        <div class="swatch" style="background:linear-gradient(140deg,${a},${b})">
          <i style="top:18px;background:${k === 'mono' ? '#fff' : s.widget.accent.claude};width:60%"></i>
          <i style="top:34px;background:${k === 'mono' ? '#bbb' : s.widget.accent.chatgpt};width:40%"></i></div>
        <b>${esc(tt('t_' + k))}</b></button>`;
    }).join('');
  }
  const langSeg = document.getElementById('langSeg');
  langSeg.innerHTML = I18N.LANGUAGES.map((l) => `<button type="button" data-lang="${l.id}" lang="${l.id}">${esc(l.name)}</button>`).join('');
  langSeg.addEventListener('click', (e) => { const b = e.target.closest('[data-lang]'); if (b) update('language', b.dataset.lang); });

  document.getElementById('modes').addEventListener('click', (e) => { const b = e.target.closest('[data-mode]'); if (b) update('widget.mode', b.dataset.mode); });
  document.getElementById('themes').addEventListener('click', (e) => { const b = e.target.closest('[data-theme]'); if (b) update('widget.theme', b.dataset.theme); });
  document.getElementById('swapOrder').addEventListener('click', () => update('widget.order', [...st.settings.widget.order].reverse()));
  document.getElementById('resetColors').addEventListener('click', () => aqm.updateSettings({ widget: { accent: { claude: '#D97757', chatgpt: '#10A37F' } } }));
  document.getElementById('resetPos').addEventListener('click', () => aqm.updateSettings({ widget: { bounds: null } }).then(() => toast(lang === 'th' ? 'จะย้ายเมื่อเปิดโปรแกรมครั้งถัดไป' : 'Applied on next start')));
  document.getElementById('thresholds').addEventListener('change', (e) => {
    const vals = e.target.value.split(/[,\s]+/).map(Number).filter((n) => n > 0 && n < 100);
    update('alerts.thresholds', vals);
    toast(tx('saved'));
  });

  // -------------------------------------------------------------- accounts
  async function refreshAuth() {
    auth = await aqm.authStatus();
    renderAccounts();
  }
  aqm.onAuthChanged(() => refreshAuth());

  function statusBadge(sn) {
    if (!sn) return '';
    if (sn.status === 'ok') return `<span class="st ok">● ${esc(tx('signedIn'))}${sn.plan ? ' · ' + esc(sn.plan) : ''}</span>`;
    if (sn.status === 'auth') return `<span class="st auth">● ${esc(tx('notSigned'))}</span>`;
    if (sn.status === 'error') return `<span class="st err">● ${esc(tx('error'))}</span>`;
    return `<span class="st">● ${esc(tx('loading'))}</span>`;
  }

  function srcBox(title, ok, extra) {
    return `<div class="src"><b>${esc(title)}</b><span class="${ok ? 'yes' : 'no'}">${ok ? '✓ ' + esc(tx('found')) : '— ' + esc(tx('notFound'))}</span>${extra ? ` <span class="no">${esc(extra)}</span>` : ''}</div>`;
  }

  function renderAccounts() {
    if (!st || !auth) return;
    const s = st.settings;
    const cards = ['claude', 'chatgpt'].map((id) => {
      const sn = st.snapshots[id];
      const a = auth[id];
      const accent = s.widget.accent[id];
      const winList = sn && sn.windows && sn.windows.length
        ? sn.windows.map((w) => `${I18N.windowTitle(lang, w)} ${Math.round(100 - w.usedPercent)}%`).join(' · ') : '';
      const sources = id === 'claude'
        ? srcBox(tx('webSession'), a.web) + srcBox('Claude Code', a.claudeCode, a.claudeCodeExpired ? tx('expired') : '')
        : srcBox(tx('webSession'), a.web) + srcBox('Codex CLI', a.codex, a.codexExpired ? tx('expired') : a.codexEmail || '');
      const srcSelect = id === 'claude'
        ? `<select data-src="claude"><option value="auto">${esc(tx('auto'))}</option><option value="web">${esc(tx('webOnly'))}</option><option value="claude-code">${esc(tx('ccOnly'))}</option></select>`
        : `<select data-src="chatgpt"><option value="auto">${esc(tx('auto'))}</option><option value="codex">${esc(tx('codexOnly'))}</option><option value="web">${esc(tx('webOnly'))}</option></select>`;
      return `<div class="acard" style="--accent:${accent}">
        <header>${LOGOS[id]}<b>${NAMES[id]}</b>${statusBadge(sn)}</header>
        ${sn && sn.account ? `<div class="no" style="color:var(--muted);font-size:13px">${esc(sn.account)}${sn.source ? ' · ' + esc(tt('src_' + sn.source)) : ''}</div>` : ''}
        ${winList ? `<div style="font-size:13px"><b>${esc(tx('windows'))}:</b> ${esc(winList)}</div>` : ''}
        ${sn && sn.error && sn.status !== 'ok' ? `<div class="err">${esc(sn.error)}</div>` : ''}
        <div class="srcs">${sources}</div>
        <div class="field"><label>${esc(tx('source'))}</label>${srcSelect}</div>
        ${id === 'chatgpt' ? `<label class="tg"><input type="checkbox" data-feat ${s.sources.chatgptFeatureLimits ? 'checked' : ''}/><span>${esc(tx('featLimits'))}</span></label><small>${esc(tx('codexNote'))}</small>` : ''}
        <div class="row" style="margin-top:0">
          <button class="btn primary" data-login="${id}">${esc(tx('signIn'))}</button>
          ${id === 'claude' && (!st.platform || st.platform === 'win32') ? `<button class="btn" data-import>${esc(tx('importDesktop'))}</button>` : ''}
          ${a.web ? `<button class="btn danger" data-logout="${id}">${esc(tx('signOut'))}</button>` : ''}
        </div>
        <small>${esc(tx('googleNote'))}</small>
        <details><summary>${esc(tx('paste'))}</summary>
          <textarea data-cookie="${id}" placeholder="${esc(tx('pasteHint'))}"></textarea>
          <div class="row" style="margin-top:8px"><button class="btn small" data-savecookie="${id}">${esc(tx('save'))}</button></div>
        </details>
      </div>`;
    }).join('');
    const box = document.getElementById('accountCards');
    // Preserve an open <details> + typed text across re-renders.
    const keep = {};
    box.querySelectorAll('textarea[data-cookie]').forEach((ta) => { keep[ta.dataset.cookie] = { v: ta.value, open: ta.closest('details').open }; });
    box.innerHTML = cards;
    box.querySelectorAll('textarea[data-cookie]').forEach((ta) => {
      const k = keep[ta.dataset.cookie];
      if (k) { ta.value = k.v; ta.closest('details').open = k.open; }
    });
    box.querySelectorAll('select[data-src]').forEach((sel) => { sel.value = s.sources[sel.dataset.src]; });
  }

  document.getElementById('accountCards').addEventListener('click', async (e) => {
    const t = e.target;
    if (t.dataset.login) aqm.login(t.dataset.login);
    else if (t.dataset.logout) { await aqm.logout(t.dataset.logout); refreshAuth(); }
    else if (t.hasAttribute('data-import')) {
      t.disabled = true;
      const r = await aqm.importDesktop();
      t.disabled = false;
      toast(r.ok ? `${tx('imported')} (${r.imported})` : r.error);
      refreshAuth();
    } else if (t.dataset.savecookie) {
      const id = t.dataset.savecookie;
      const ta = document.querySelector(`textarea[data-cookie="${id}"]`);
      if (!ta.value.trim()) return;
      t.disabled = true;
      const r = await aqm.pasteCookie(id, ta.value);
      t.disabled = false;
      if (r.ok) { ta.value = ''; ta.closest('details').open = false; }
      toast(r.ok ? tx('saved') : r.error || 'Error');
      refreshAuth();
    }
  });
  document.getElementById('accountCards').addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.src) update('sources.' + t.dataset.src, t.value);
    if (t.hasAttribute('data-feat')) update('sources.chatgptFeatureLimits', t.checked);
  });

  // -------------------------------------------------------------- hotkeys
  function accelFromEvent(e) {
    const mods = [];
    if (e.ctrlKey) mods.push('Control');
    if (e.altKey) mods.push('Alt');
    if (e.shiftKey) mods.push('Shift');
    if (e.metaKey) mods.push('Super');
    let k = e.key;
    if (['Control', 'Alt', 'Shift', 'Meta'].includes(k)) return null;
    if (k === ' ') k = 'Space';
    else if (/^[a-z]$/i.test(k)) k = k.toUpperCase();
    else if (/^F\d{1,2}$/.test(k)) { /* function key */ }
    else if (/^Arrow/.test(k)) k = k.replace('Arrow', '');
    else if (/^\d$/.test(k)) { /* digit */ }
    else if (e.code && /^Key[A-Z]$/.test(e.code)) k = e.code.slice(3);
    else if (e.code && /^Digit\d$/.test(e.code)) k = e.code.slice(5);
    if (!mods.length && !/^F\d{1,2}$/.test(k)) return null;
    return [...mods, k].join('+');
  }
  document.querySelectorAll('.hk').forEach((el) => {
    el.addEventListener('focus', () => { el.classList.add('rec'); el.value = '…'; });
    el.addEventListener('blur', () => { el.classList.remove('rec'); syncInputs(); });
    el.addEventListener('keydown', async (e) => {
      e.preventDefault();
      if (e.key === 'Escape') { el.blur(); return; }
      if (e.key === 'Backspace' || e.key === 'Delete') { await update(el.dataset.key, ''); el.blur(); return; }
      const acc = accelFromEvent(e);
      if (!acc) return;
      await update(el.dataset.key, acc);
      el.blur();
      const failed = await aqm.testHotkeys();
      document.getElementById('hkStatus').textContent = failed.length ? `${tx('hkFail')} ${failed.join(', ')}` : tx('hkOk');
    });
  });

  // -------------------------------------------------------------- about
  function renderAbout() {
    document.getElementById('ver').textContent = 'v' + st.version;
    document.getElementById('aboutBox').innerHTML = `
      <b>AI Quota Monitor v${esc(st.version)}</b>
      <span>${esc(tx('aboutText'))}</span>
      <span style="color:var(--muted)">${esc(tx('privacy'))}</span>
      <span style="color:var(--muted)">${esc(tx('dataDir'))}</span>
      <span>Claude: <a data-url="https://claude.ai/settings/usage">claude.ai/settings/usage</a> · ChatGPT: <a data-url="https://chatgpt.com/codex/settings/usage">chatgpt.com/codex/settings/usage</a></span>`;
  }
  document.getElementById('aboutBox').addEventListener('click', (e) => { const u = e.target.dataset.url; if (u) aqm.openExternal(u); });
  document.getElementById('clearHistory').addEventListener('click', async () => { await aqm.clearHistory(); toast('OK'); });
  document.getElementById('resetAll').addEventListener('click', async () => { await aqm.resetSettings(); toast('OK'); });
  document.getElementById('quitApp').addEventListener('click', () => aqm.quit());

  // -------------------------------------------------------------- boot
  function onState(s) {
    const langChanged = !st || st.settings.language !== s.settings.language;
    st = s;
    lang = s.settings.language;
    if (langChanged) applyI18n();
    syncInputs();
    renderPickers();
    renderAccounts();
    renderAbout();
  }
  bindInputs();
  aqm.onState(onState);
  aqm.getState().then((s) => {
    onState(s);
    showTab((location.hash || '#display').slice(1) || 'display');
  });
})();

'use strict';
const {
  app, BrowserWindow, ipcMain, Menu, Tray, screen, nativeImage, globalShortcut,
  Notification, powerMonitor, shell, dialog, net,
} = require('electron');
const path = require('path');

const { Store } = require('./store');
const { History } = require('./history');
const { AlertTracker } = require('./alerts');
const { DesktopGuard } = require('./win32');
const macos = require('./macos');
const { demoSnapshots, demoHistory } = require('./demo');
const claude = require('./providers/claude');
const chatgpt = require('./providers/chatgpt');
const { getSession, CHROME_UA } = require('./providers/http');
const { importClaudeDesktopSession, importCookieString } = require('./providers/desktop-import');
const I18N = require('../shared/i18n');

const PROVIDERS = {
  claude: { name: 'Claude', fetch: (s) => claude.fetchClaude(s.sources.claude), partition: claude.PARTITION, origin: claude.ORIGIN, loginUrl: 'https://claude.ai/login' },
  chatgpt: { name: 'ChatGPT', fetch: (s) => chatgpt.fetchChatGPT(s.sources.chatgpt, { featureLimits: s.sources.chatgptFeatureLimits }), partition: chatgpt.PARTITION, origin: chatgpt.ORIGIN, loginUrl: 'https://chatgpt.com/auth/login' },
};

const ASSETS = path.join(__dirname, '..', 'assets');
const RENDERER = path.join(__dirname, '..', 'renderer');
const PRELOAD = path.join(__dirname, '..', 'preload', 'preload.js');

// ---------------------------------------------------------------- bootstrap
if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}
app.setAppUserModelId('com.aiquotamonitor.app');
const IS_MAC = process.platform === 'darwin';
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
if (process.env.AQM_NO_SANDBOX) app.commandLine.appendSwitch('no-sandbox');

let store; let history; const alerts = new AlertTracker();
let widget = null; let settingsWin = null; let tray = null; let guard = null;
const loginWindows = {};
let widgetVisible = true;
let quitting = false;

const snapshots = {
  claude: { id: 'claude', status: 'loading', windows: [], extras: [] },
  chatgpt: { id: 'chatgpt', status: 'loading', windows: [], extras: [] },
};
const backoff = { claude: 0, chatgpt: 0 };
const nextAllowed = { claude: 0, chatgpt: 0 };
const inflight = {};
let refreshTimer = null;

const S = () => store.get();
const tr = (k, v) => I18N.t(S().language, k, v);

// ---------------------------------------------------------------- state
function publicState() {
  const s = S();
  const range = s.widget.graphRange;
  return {
    settings: s,
    snapshots: s.demo ? demoSnapshots() : snapshots,
    history: s.demo ? demoHistory(Date.now(), range) : history.get(range),
    version: app.getVersion(),
    platform: process.platform,
    nativeGuard: guard ? guard.native : false,
    widgetVisible,
  };
}

function broadcast() {
  const st = publicState();
  for (const w of [widget, settingsWin]) {
    if (w && !w.isDestroyed()) w.webContents.send('state', st);
  }
  updateTray();
}

// ---------------------------------------------------------------- refresh
async function refreshProvider(id, { force = false } = {}) {
  const s = S();
  if (!s.widget.providers[id] || s.demo) return;
  if (inflight[id]) return inflight[id];
  if (!force && Date.now() < nextAllowed[id]) return;
  const prev = snapshots[id];
  if (prev.status !== 'ok') snapshots[id] = { ...prev, status: prev.windows && prev.windows.length ? prev.status : 'loading' };
  inflight[id] = (async () => {
    try {
      const r = await PROVIDERS[id].fetch(s);
      snapshots[id] = {
        id, status: 'ok', error: null, errorCode: null, stale: false, updatedAt: Date.now(),
        windows: r.windows || [], extras: r.extras || [], plan: r.plan || null, account: r.account || null,
        source: r.source || null, limitReached: Boolean(r.limitReached),
      };
      backoff[id] = 0;
      nextAllowed[id] = 0;
      history.add(id, snapshots[id].windows);
      runAlerts(id, snapshots[id].windows);
    } catch (err) {
      const code = err && err.code ? err.code : 'error';
      const msg = err && err.message ? err.message : String(err);
      const hasOld = prev.windows && prev.windows.length > 0;
      snapshots[id] = {
        ...prev, id,
        status: code === 'auth' || code === 'nocreds' ? 'auth' : 'error',
        error: msg, errorCode: code, stale: hasOld,
      };
      // Exponential backoff for transient failures (max 15 min).
      backoff[id] = Math.min(backoff[id] ? backoff[id] * 2 : 30_000, 15 * 60_000);
      nextAllowed[id] = Date.now() + (code === 'auth' || code === 'nocreds' ? 5 * 60_000 : backoff[id]);
      console.warn(`[${id}] refresh failed (${code}): ${msg}`);
    } finally {
      delete inflight[id];
      broadcast();
      writeStatusFile();
    }
  })();
  return inflight[id];
}

/** Diagnostics snapshot (no tokens/cookies): %APPDATA%\\AI Quota Monitor\\status.json */
function writeStatusFile() {
  try {
    const out = { at: new Date().toISOString(), version: app.getVersion(), nativeGuard: guard ? guard.native : null, providers: {} };
    for (const [id, sn] of Object.entries(snapshots)) {
      out.providers[id] = {
        status: sn.status, source: sn.source || null, plan: sn.plan || null, error: sn.error || null, errorCode: sn.errorCode || null,
        updatedAt: sn.updatedAt ? new Date(sn.updatedAt).toISOString() : null,
        windows: (sn.windows || []).map((w) => ({ id: w.id, kind: w.kind, used: w.usedPercent, resetsAt: w.resetsAt ? new Date(w.resetsAt).toISOString() : null })),
        extras: (sn.extras || []).map((e) => e.id),
      };
    }
    require('fs').writeFileSync(path.join(app.getPath('userData'), 'status.json'), JSON.stringify(out, null, 2));
  } catch (err) { console.warn('status file', err.message); }
}

function refreshAll(opts) {
  return Promise.all(Object.keys(PROVIDERS).map((id) => refreshProvider(id, opts)));
}

function scheduleRefresh() {
  clearInterval(refreshTimer);
  const sec = S().refresh.intervalSec;
  refreshTimer = setInterval(() => refreshAll(), sec * 1000);
}

function runAlerts(id, windows) {
  const s = S();
  if (!s.alerts.enabled || !Notification.isSupported()) return;
  const events = alerts.evaluate(id, windows, s.alerts);
  for (const ev of events) {
    const p = PROVIDERS[id].name;
    const wName = I18N.windowTitle(s.language, ev.window);
    const r = Math.round(ev.remaining);
    const title = ev.type === 'low' ? tr('lowTitle', { p, w: wName }) : tr('resetTitle', { p, w: wName });
    const body = ev.type === 'low'
      ? tr('lowBody', { r, t: I18N.duration(ev.window.resetsAt ? ev.window.resetsAt - Date.now() : null, s.language) })
      : tr('resetBody', { r });
    const n = new Notification({ title, body, silent: !s.alerts.sound, icon: path.join(ASSETS, 'icon.png') });
    n.on('click', () => showWidget());
    n.show();
  }
}

// ---------------------------------------------------------------- widget
function defaultPosition(size) {
  const wa = screen.getPrimaryDisplay().workArea;
  return { x: wa.x + wa.width - size.width - 24, y: wa.y + 24 };
}

function clampToScreen(b) {
  const d = screen.getDisplayMatching(b);
  const wa = d.workArea;
  const x = Math.min(Math.max(b.x, wa.x - b.width + 60), wa.x + wa.width - 60);
  const y = Math.min(Math.max(b.y, wa.y), wa.y + wa.height - 40);
  return { ...b, x, y };
}

function createWidget() {
  const s = S();
  const size = { width: 360, height: 220 };
  const pos = s.widget.bounds ? clampToScreen({ ...s.widget.bounds, ...size }) : defaultPosition(size);
  widget = new BrowserWindow({
    ...size, ...pos,
    frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false,
    // macOS: a non-activating panel floats above other apps (and full-screen spaces) like a widget.
    ...(IS_MAC ? { type: 'panel', roundedCorners: false } : {}),
    resizable: false, maximizable: false, minimizable: true, fullscreenable: false,
    skipTaskbar: true, alwaysOnTop: s.widget.alwaysOnTop, show: false, focusable: true,
    title: 'AI Quota Monitor', icon: path.join(ASSETS, 'icon.png'),
    webPreferences: {
      preload: PRELOAD, contextIsolation: true, nodeIntegration: false, sandbox: true,
      backgroundThrottling: false, spellcheck: false, devTools: !app.isPackaged,
    },
  });
  widget.setMenu(null);
  if (s.widget.alwaysOnTop) widget.setAlwaysOnTop(true, 'screen-saver');
  widget.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: IS_MAC, skipTransformProcessType: true });
  widget.loadFile(path.join(RENDERER, 'widget', 'index.html'));
  widget.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  widget.webContents.on('will-navigate', (e) => e.preventDefault());

  let shown = false;
  const firstShow = (why) => {
    if (shown || !widget || widget.isDestroyed()) return;
    shown = true;
    console.info(`[widget] first show (${why})`);
    applyWidgetSettings();
    if (!S().startup.startHidden || process.argv.includes('--show')) widget.showInactive();
    else widgetVisible = false;
    guard = new DesktopGuard(widget, () => {
      const w = S().widget;
      return { survive: w.surviveShowDesktop, alwaysOnTop: w.alwaysOnTop, hideOnFullscreen: w.hideOnFullscreen, wantVisible: widgetVisible };
    });
    guard.onFullscreenRestore = () => applyWidgetSettings();
    guard.start();
    broadcast();
    scheduleStartupReveal();
  };
  widget.once('ready-to-show', () => firstShow('ready-to-show'));
  // At Windows sign-in the GPU/compositor can be slow and ready-to-show may never fire.
  setTimeout(() => firstShow('timeout'), 4000);

  // Right-click on the draggable area → our menu, not the system menu.
  widget.on('system-context-menu', (e) => { e.preventDefault(); popupMenu(); });

  let moveTimer = null;
  widget.on('moved', () => {
    if (drag) return;
    clearTimeout(moveTimer);
    moveTimer = setTimeout(() => {
      if (!widget || widget.isDestroyed()) return;
      let b = widget.getBounds();
      if (S().widget.snapToEdges) b = snap(b);
      widget.setBounds(b);
      store.update({ widget: { bounds: { x: b.x, y: b.y } } });
    }, 150);
  });
  widget.on('close', (e) => {
    if (!quitting) { e.preventDefault(); hideWidget(); }
  });
  widget.on('closed', () => { if (guard) guard.dispose(); guard = null; widget = null; });
}

let drag = null;
function startDrag() {
  if (!widget || widget.isDestroyed() || S().widget.lockPosition) return;
  endDrag(false);
  const start = screen.getCursorScreenPoint();
  const b = widget.getBounds();
  const began = Date.now();
  if (guard) guard.dragging = true;
  drag = setInterval(() => {
    if (!widget || widget.isDestroyed() || Date.now() - began > 120_000) return endDrag();
    const p = screen.getCursorScreenPoint();
    widget.setBounds({ x: b.x + p.x - start.x, y: b.y + p.y - start.y, width: b.width, height: b.height });
  }, 8);
}

function endDrag(save = true) {
  if (!drag) return;
  clearInterval(drag);
  drag = null;
  if (guard) { guard.dragging = false; guard.lastGood = null; }
  if (!save || !widget || widget.isDestroyed()) return;
  let b = widget.getBounds();
  if (S().widget.snapToEdges) b = snap(b);
  widget.setBounds(b);
  store.update({ widget: { bounds: { x: b.x, y: b.y } } });
}

function snap(b) {
  const wa = screen.getDisplayMatching(b).workArea;
  const T = 24; // snap distance (px)
  const g = Math.max(0, Math.min(40, Number(S().widget.snapGap) || 0)); // gap left at the edge
  if (Math.abs(b.x - wa.x) < T) b.x = wa.x + g;
  if (Math.abs(b.y - wa.y) < T) b.y = wa.y + g;
  if (Math.abs(wa.x + wa.width - (b.x + b.width)) < T) b.x = wa.x + wa.width - b.width - g;
  if (Math.abs(wa.y + wa.height - (b.y + b.height)) < T) b.y = wa.y + wa.height - b.height - g;
  return b;
}

function applyWidgetSettings() {
  if (!widget || widget.isDestroyed()) return;
  const w = S().widget;
  widget.setOpacity(w.opacity);
  widget.setAlwaysOnTop(w.alwaysOnTop, 'screen-saver');
  widget.setMovable(!w.lockPosition);
  widget.setIgnoreMouseEvents(w.clickThrough, { forward: true });
  if (IS_MAC) {
    // Electron's setAlwaysOnTop/setVisibleOnAllWorkspaces can reset the native collection behaviour,
    // so (re)apply ours afterwards: stays put on Show Desktop / Mission Control, never hides on deactivate.
    widget.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
    macos.applyWidgetBehavior(widget, { stayOnShowDesktop: w.surviveShowDesktop });
  }
}

/**
 * Make sure the widget is really on screen: shown, on top, opaque and repainted.
 * Used after start-up (Windows sign-in starts Explorer, the taskbar and other apps
 * around us, which can leave a transparent window unpainted or behind) and after
 * display / session changes.
 */
function revealWidget(reason) {
  if (!widget || widget.isDestroyed() || !widgetVisible) return;
  if (guard && guard.hiddenForFullscreen) return;
  const b = clampToScreen(widget.getBounds());
  widget.setBounds(b);
  if (widget.isMinimized()) widget.restore();
  widget.showInactive();
  applyWidgetSettings();
  widget.webContents.invalidate();
  if (reason) console.info(`[widget] reveal (${reason})`);
}

function scheduleStartupReveal() {
  // Login is busy for the first ~30 s; re-assert a few times while the shell settles.
  for (const ms of [1500, 4000, 8000, 15000, 30000]) {
    setTimeout(() => revealWidget(ms <= 1500 ? 'startup' : null), ms).unref?.();
  }
}

function showWidget() {
  widgetVisible = true;
  if (!widget) createWidget();
  else { widget.showInactive(); applyWidgetSettings(); }
  broadcast();
}

function hideWidget() {
  widgetVisible = false;
  if (widget && !widget.isDestroyed()) widget.hide();
  broadcast();
}

function toggleWidget() { widgetVisible ? hideWidget() : showWidget(); }

// ---------------------------------------------------------------- menus / tray
const MODES = ['detailed', 'compact', 'rings', 'mini', 'graph'];
const THEMES = ['midnight', 'frost', 'neon', 'mono', 'sunset', 'ocean'];

function menuTemplate() {
  const s = S();
  return [
    { label: widgetVisible ? tr('hide') : tr('show'), click: toggleWidget },
    { label: tr('refresh'), click: () => refreshAll({ force: true }) },
    { type: 'separator' },
    { label: tr('mode'), submenu: MODES.map((m) => ({ label: tr('m_' + m), type: 'radio', checked: s.widget.mode === m, click: () => store.update({ widget: { mode: m } }) })) },
    { label: 'ภาษา / Language', submenu: I18N.LANGUAGES.map((l) => ({ label: l.name, type: 'radio', checked: s.language === l.id, click: () => store.update({ language: l.id }) })) },
    { label: tr('theme'), submenu: THEMES.map((m) => ({ label: tr('t_' + m), type: 'radio', checked: s.widget.theme === m, click: () => store.update({ widget: { theme: m } }) })) },
    { type: 'separator' },
    { label: tr('lock'), type: 'checkbox', checked: s.widget.lockPosition, click: (i) => store.update({ widget: { lockPosition: i.checked } }) },
    { label: tr('clickThrough'), type: 'checkbox', checked: s.widget.clickThrough, click: (i) => store.update({ widget: { clickThrough: i.checked } }) },
    { label: tr('alwaysOnTop'), type: 'checkbox', checked: s.widget.alwaysOnTop, click: (i) => store.update({ widget: { alwaysOnTop: i.checked } }) },
    { label: tr('demo'), type: 'checkbox', checked: s.demo, click: (i) => store.update({ demo: i.checked }) },
    { type: 'separator' },
    { label: tr('settings'), click: () => openSettings() },
    { label: tr('quit'), click: () => { quitting = true; app.quit(); } },
  ];
}

function popupMenu() {
  Menu.buildFromTemplate(menuTemplate()).popup({ window: widget || undefined });
}

function trayTooltip() {
  const s = S();
  const snaps = s.demo ? demoSnapshots() : snapshots;
  const parts = [];
  for (const id of s.widget.order) {
    const sn = snaps[id];
    const sess = sn && sn.windows && (sn.windows.find((w) => w.kind === 'session') || sn.windows[0]);
    const wk = sn && sn.windows && sn.windows.find((w) => w.kind === 'weekly');
    if (sess) parts.push(`${PROVIDERS[id].name}: ${Math.round(100 - sess.usedPercent)}%${wk ? ` · ${Math.round(100 - wk.usedPercent)}% wk` : ''}`);
    else parts.push(`${PROVIDERS[id].name}: ${sn && sn.status === 'auth' ? tr('notSignedIn') : '—'}`);
  }
  return `AI Quota Monitor\n${parts.join('\n')}`.slice(0, 127);
}

function createTray() {
  const img = nativeImage.createFromPath(path.join(ASSETS, process.platform === 'win32' ? 'tray.ico' : IS_MAC ? 'trayTemplate.png' : 'tray.png'));
  if (IS_MAC) img.setTemplateImage(true); // menu-bar icon follows light/dark menu bar
  tray = new Tray(img.isEmpty() ? nativeImage.createFromPath(path.join(ASSETS, 'icon.png')).resize({ width: 16, height: 16 }) : img);
  if (IS_MAC) {
    // Menu-bar icon: click brings the widget back if it is hidden, otherwise opens the menu.
    tray.on('click', () => {
      if (!widgetVisible || !widget || widget.isDestroyed() || !widget.isVisible()) { showWidget(); return; }
      revealWidget(null);
      tray.popUpContextMenu(Menu.buildFromTemplate(menuTemplate()));
    });
    tray.on('right-click', () => tray.popUpContextMenu(Menu.buildFromTemplate(menuTemplate())));
  } else {
    tray.on('click', toggleWidget);
  }
  tray.on('double-click', () => openSettings());
  updateTray();
}

function updateTray() {
  if (!tray || tray.isDestroyed()) return;
  tray.setToolTip(trayTooltip());
  if (!IS_MAC) tray.setContextMenu(Menu.buildFromTemplate(menuTemplate()));
}

// ---------------------------------------------------------------- settings window
const settingsTitle = () => `AI Quota Monitor — ${tr('settings').replace('…', '')}`;

function openSettings(tab) {
  if (settingsWin && !settingsWin.isDestroyed()) {
    settingsWin.show(); settingsWin.focus();
    if (tab) settingsWin.webContents.send('settings:tab', tab);
    return;
  }
  settingsWin = new BrowserWindow({
    width: 940, height: 700, minWidth: 760, minHeight: 560, show: false,
    title: settingsTitle(), icon: path.join(ASSETS, 'icon.png'),
    backgroundColor: '#0f1117', autoHideMenuBar: true,
    webPreferences: { preload: PRELOAD, contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, devTools: !app.isPackaged },
  });
  settingsWin.setMenu(null);
  settingsWin.on('page-title-updated', (e) => e.preventDefault());
  settingsWin.loadFile(path.join(RENDERER, 'settings', 'index.html'), tab ? { hash: tab } : undefined);
  settingsWin.webContents.setWindowOpenHandler(({ url }) => { safeOpenExternal(url); return { action: 'deny' }; });
  settingsWin.once('ready-to-show', () => settingsWin.show());
  settingsWin.on('closed', () => { settingsWin = null; });
}

function safeOpenExternal(url) {
  try {
    const u = new URL(url);
    if (u.protocol === 'https:') shell.openExternal(u.toString());
  } catch { /* ignore */ }
}

// ---------------------------------------------------------------- auth
async function authStatus() {
  const [cw, gw] = await Promise.all([claude.hasWebSession(), chatgpt.hasWebSession(), claude.refreshMacKeychain()]);
  const cc = claude.readClaudeCodeToken();
  const cx = chatgpt.readCodexAuth();
  return {
    claude: { web: cw, claudeCode: Boolean(cc), claudeCodeExpired: Boolean(cc && cc.expiresAt && cc.expiresAt < Date.now()) },
    chatgpt: { web: gw, codex: Boolean(cx), codexExpired: Boolean(cx && cx.expiresAt && cx.expiresAt < Date.now()), codexEmail: cx ? cx.email : null },
  };
}

function openLogin(id) {
  const p = PROVIDERS[id];
  if (!p) return;
  if (loginWindows[id] && !loginWindows[id].isDestroyed()) { loginWindows[id].show(); loginWindows[id].focus(); return; }
  getSession(p.partition);
  const win = new BrowserWindow({
    width: 1040, height: 800, show: true, autoHideMenuBar: true,
    title: `${tr('signInTo')} ${p.name}`, icon: path.join(ASSETS, 'icon.png'),
    webPreferences: { partition: p.partition, contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  loginWindows[id] = win;
  win.setMenu(null);
  win.webContents.setUserAgent(CHROME_UA);
  // OAuth popups (Google/Apple/Microsoft) open as child windows sharing the session.
  win.webContents.setWindowOpenHandler(() => ({
    action: 'allow',
    overrideBrowserWindowOptions: { autoHideMenuBar: true, width: 520, height: 700, webPreferences: { partition: p.partition, sandbox: true, contextIsolation: true } },
  }));
  win.webContents.on('did-create-window', (child) => child.webContents.setUserAgent(CHROME_UA));
  win.loadURL(p.loginUrl, { userAgent: CHROME_UA });

  const poll = setInterval(async () => {
    if (win.isDestroyed()) return clearInterval(poll);
    const signedIn = id === 'claude' ? await claude.hasWebSession() : await chatgpt.hasWebSession();
    const url = win.webContents.getURL();
    if (signedIn && !/\/(login|auth|log-in|signup)/i.test(new URL(url || 'https://x/').pathname)) {
      clearInterval(poll);
      setTimeout(() => { if (!win.isDestroyed()) win.close(); }, 1200);
    }
  }, 1500);
  win.on('closed', async () => {
    clearInterval(poll);
    delete loginWindows[id];
    if (id === 'claude') claude.resetClaudeCache();
    nextAllowed[id] = 0;
    await refreshProvider(id, { force: true });
    if (settingsWin && !settingsWin.isDestroyed()) settingsWin.webContents.send('auth:changed');
  });
}

async function signOut(id) {
  if (id === 'claude') await claude.signOutClaude();
  else await chatgpt.signOutChatGPT();
  snapshots[id] = { id, status: 'auth', windows: [], extras: [], error: null };
  broadcast();
  refreshProvider(id, { force: true });
}

// ---------------------------------------------------------------- hotkeys / startup
function registerHotkeys() {
  globalShortcut.unregisterAll();
  const hk = S().hotkeys;
  const actions = {
    toggleWidget,
    toggleClickThrough: () => store.update({ widget: { clickThrough: !S().widget.clickThrough } }),
    cycleMode: () => { const m = S().widget.mode; store.update({ widget: { mode: MODES[(MODES.indexOf(m) + 1) % MODES.length] } }); },
    refresh: () => refreshAll({ force: true }),
  };
  const failed = [];
  for (const [k, fn] of Object.entries(actions)) {
    const acc = (hk[k] || '').trim();
    if (!acc) continue;
    try { if (!globalShortcut.register(acc, fn)) failed.push(acc); } catch { failed.push(acc); }
  }
  return failed;
}

function applyLoginItem() {
  if (process.platform !== 'win32' && process.platform !== 'darwin') return;
  if (!app.isPackaged) return; // never register the dev electron.exe
  const exe = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
  try {
    if (IS_MAC) app.setLoginItemSettings({ openAtLogin: S().startup.launchAtLogin });
    else app.setLoginItemSettings({ openAtLogin: S().startup.launchAtLogin, path: exe, args: [] });
  } catch (err) { console.warn('login item', err); }
}

// ---------------------------------------------------------------- IPC
function registerIpc() {
  ipcMain.handle('state:get', () => publicState());
  ipcMain.handle('settings:update', (_e, patch) => store.update(patch || {}));
  ipcMain.handle('settings:reset', () => store.reset());
  ipcMain.handle('refresh:now', () => refreshAll({ force: true }));
  ipcMain.handle('auth:status', () => authStatus());
  ipcMain.handle('auth:login', (_e, id) => openLogin(id));
  ipcMain.handle('auth:logout', (_e, id) => signOut(id));
  ipcMain.handle('auth:import-desktop', async () => {
    try {
      const r = await importClaudeDesktopSession(getSession(claude.PARTITION));
      claude.resetClaudeCache();
      await refreshProvider('claude', { force: true });
      return { ok: true, imported: r.imported };
    } catch (err) {
      return { ok: false, error: err.message, code: err.code || null };
    }
  });
  ipcMain.handle('auth:paste-cookie', async (_e, { id, value }) => {
    try {
      const p = PROVIDERS[id];
      const n = await importCookieString(getSession(p.partition), p.origin, value, id === 'claude' ? 'sessionKey' : '__Secure-next-auth.session-token');
      if (id === 'claude') claude.resetClaudeCache();
      await refreshProvider(id, { force: true });
      return { ok: snapshots[id].status === 'ok', imported: n, error: snapshots[id].error || null };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });
  ipcMain.handle('history:clear', () => { history.clear(); broadcast(); });
  ipcMain.handle('hotkeys:test', () => registerHotkeys());
  ipcMain.on('widget:resize', (_e, { width, height }) => {
    if (!widget || widget.isDestroyed()) return;
    const w = Math.max(60, Math.min(2000, Math.ceil(width)));
    const h = Math.max(30, Math.min(2000, Math.ceil(height)));
    const b = widget.getBounds();
    if (b.width === w && b.height === h) return;
    widget.setBounds(clampToScreen({ x: b.x, y: b.y, width: w, height: h }));
  });
  ipcMain.on('widget:menu', () => popupMenu());
  ipcMain.on('widget:drag-start', () => startDrag());
  ipcMain.on('widget:drag-end', () => endDrag());
  ipcMain.on('widget:hide', () => hideWidget());
  ipcMain.on('open:settings', (_e, tab) => openSettings(tab));
  ipcMain.on('open:external', (_e, url) => safeOpenExternal(url));
  ipcMain.on('app:quit', () => { quitting = true; app.quit(); });
}

// ---------------------------------------------------------------- lifecycle
app.on('second-instance', () => { showWidget(); openSettings(); });

if (process.env.AQM_USER_DATA) app.setPath('userData', process.env.AQM_USER_DATA);

app.whenReady().then(async () => {
  require('./logger').installLogger(app.getPath('userData'));
  console.info(`AI Quota Monitor ${app.getVersion()} starting (electron ${process.versions.electron}, ${process.platform} ${require('os').release()})`);
  if (IS_MAC) {
    // Menu-bar app: no Dock icon. Keep an app menu so Cmd+C / Cmd+V / Cmd+Q work in text fields.
    if (app.dock) app.dock.hide();
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { role: 'appMenu', submenu: [{ role: 'about' }, { type: 'separator' }, { role: 'hide' }, { role: 'quit' }] },
      { role: 'editMenu' },
      { role: 'windowMenu' },
    ]));
  }
  store = new Store(app.getPath('userData'));
  history = new History(app.getPath('userData'));
  registerIpc();
  createWidget();
  createTray();
  const failed = registerHotkeys();
  if (failed.length) console.warn('hotkeys not registered:', failed.join(', '));
  applyLoginItem();

  let prev = S();
  store.on('change', (next) => {
    const p = prev; prev = next;
    applyWidgetSettings();
    if (p.refresh.intervalSec !== next.refresh.intervalSec) scheduleRefresh();
    if (p.language !== next.language && settingsWin && !settingsWin.isDestroyed()) settingsWin.setTitle(settingsTitle());
    if (JSON.stringify(p.hotkeys) !== JSON.stringify(next.hotkeys)) registerHotkeys();
    if (p.startup.launchAtLogin !== next.startup.launchAtLogin) applyLoginItem();
    if (JSON.stringify(p.sources) !== JSON.stringify(next.sources)) { nextAllowed.claude = nextAllowed.chatgpt = 0; refreshAll({ force: true }); }
    for (const id of Object.keys(PROVIDERS)) if (!p.widget.providers[id] && next.widget.providers[id]) refreshProvider(id, { force: true });
    if (p.demo && !next.demo) refreshAll({ force: true });
    broadcast();
  });

  scheduleRefresh();
  refreshAll({ force: true });

  powerMonitor.on('resume', () => { if (S().refresh.onResume) setTimeout(() => refreshAll({ force: true }), 5000); });
  powerMonitor.on('unlock-screen', () => setTimeout(() => refreshAll(), 3000));
  screen.on('display-removed', () => revealWidget('display-removed'));
  screen.on('display-added', () => setTimeout(() => revealWidget('display-added'), 1500));
  screen.on('display-metrics-changed', () => setTimeout(() => revealWidget(null), 800));
  powerMonitor.on('unlock-screen', () => setTimeout(() => revealWidget('unlock'), 1000));
  powerMonitor.on('resume', () => setTimeout(() => revealWidget('resume'), 2000));
  // Tick once a minute so "updated x min ago" and countdowns stay correct even if the renderer is throttled.
  setInterval(() => updateTray(), 60_000).unref();

  if (process.env.AQM_SCREENSHOT_DIR) return runScreenshots(process.env.AQM_SCREENSHOT_DIR);

  // First run: open settings so the user can sign in.
  const st = await authStatus();
  const nothing = !st.claude.web && !st.claude.claudeCode && !st.chatgpt.web && !st.chatgpt.codex;
  if (nothing && !S().demo) openSettings('accounts');
});

// Development aid: render every mode/theme in demo mode and save PNGs.
async function runScreenshots(dir) {
  const fs = require('fs');
  fs.mkdirSync(dir, { recursive: true });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const shots = (process.env.AQM_SHOTS || '').split(',').filter(Boolean);
  const combos = shots.length ? shots.map((x) => x.split(':')) : [
    ['detailed', 'midnight'], ['compact', 'midnight'], ['rings', 'midnight'], ['mini', 'midnight'], ['graph', 'midnight'],
    ['detailed', 'frost'], ['rings', 'neon'], ['compact', 'sunset'], ['graph', 'ocean'], ['mini', 'mono'],
  ];
  store.update({ demo: true, ...(process.env.AQM_SHOT_LANG ? { language: process.env.AQM_SHOT_LANG } : {}) });
  await wait(1500);
  for (const [mode, theme, extra] of combos) {
    store.update({ widget: { mode, theme, orientation: extra === 'h' ? 'horizontal' : 'vertical' } });
    await wait(900);
    const img = await widget.webContents.capturePage();
    fs.writeFileSync(path.join(dir, `${mode}-${theme}${extra ? '-' + extra : ''}.png`), img.toPNG());
  }
  if (process.env.AQM_SHOT_SETTINGS) {
    for (const tab of (process.env.AQM_SHOT_SETTINGS === '1' ? ['accounts', 'display', 'appearance'] : process.env.AQM_SHOT_SETTINGS.split(','))) {
      openSettings(tab);
      await wait(1500);
      const img = await settingsWin.webContents.capturePage();
      fs.writeFileSync(path.join(dir, `settings-${tab}.png`), img.toPNG());
    }
  }
  quitting = true;
  app.quit();
}

app.on('window-all-closed', (e) => e.preventDefault());
app.on('before-quit', () => {
  quitting = true;
  globalShortcut.unregisterAll();
  if (store) store.flush();
  if (history) history.flush();
});

let shownCrash = false;
process.on('uncaughtException', (err) => {
  console.error('uncaught', err);
  if (app.isReady() && !quitting && !shownCrash) {
    shownCrash = true;
    dialog.showErrorBox('AI Quota Monitor', String((err && err.stack) || err).slice(0, 2000));
  }
});
process.on('unhandledRejection', (err) => console.error('unhandled rejection', err));

module.exports = { net };

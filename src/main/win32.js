'use strict';
/**
 * Native Windows helpers (via koffi FFI — no compiler needed, prebuilt
 * binaries ship with the app). Everything degrades gracefully: if koffi
 * cannot load (non-Windows, missing binary), the functions become no-ops
 * and the app keeps working with Electron-only fallbacks.
 */

let koffi = null;
let api = null;

function load() {
  if (api !== null) return api;
  api = false;
  if (process.platform !== 'win32') return api;
  try {
    koffi = require('koffi');
    const user32 = koffi.load('user32.dll');
    const RECT = koffi.struct('AQM_RECT', { left: 'int32_t', top: 'int32_t', right: 'int32_t', bottom: 'int32_t' });
    const MONITORINFO = koffi.struct('AQM_MONITORINFO', {
      cbSize: 'uint32_t', rcMonitor: RECT, rcWork: RECT, dwFlags: 'uint32_t',
    });
    api = {
      RECT,
      MONITORINFO,
      GetForegroundWindow: user32.func('intptr_t __stdcall GetForegroundWindow()'),
      GetClassNameW: user32.func('int __stdcall GetClassNameW(intptr_t hWnd, void *buf, int n)'),
      IsIconic: user32.func('int __stdcall IsIconic(intptr_t hWnd)'),
      IsWindowVisible: user32.func('int __stdcall IsWindowVisible(intptr_t hWnd)'),
      ShowWindow: user32.func('int __stdcall ShowWindow(intptr_t hWnd, int cmd)'),
      SetWindowPos: user32.func('int __stdcall SetWindowPos(intptr_t hWnd, intptr_t after, int x, int y, int cx, int cy, uint32_t flags)'),
      FindWindowW: user32.func('intptr_t __stdcall FindWindowW(const char16_t *cls, const char16_t *name)'),
      SetWindowLongPtrW: user32.func('intptr_t __stdcall SetWindowLongPtrW(intptr_t hWnd, int idx, intptr_t val)'),
      GetWindowLongPtrW: user32.func('intptr_t __stdcall GetWindowLongPtrW(intptr_t hWnd, int idx)'),
      GetWindowRect: user32.func('int __stdcall GetWindowRect(intptr_t hWnd, _Out_ AQM_RECT *rect)'),
      MonitorFromWindow: user32.func('intptr_t __stdcall MonitorFromWindow(intptr_t hWnd, uint32_t flags)'),
      GetMonitorInfoW: user32.func('int __stdcall GetMonitorInfoW(intptr_t hMon, _Inout_ AQM_MONITORINFO *mi)'),
      GetAncestor: user32.func('intptr_t __stdcall GetAncestor(intptr_t hWnd, uint32_t flags)'),
    };
    console.info('[win32] native helpers loaded');
  } catch (err) {
    console.warn('[win32] native helpers unavailable:', err && err.message);
    api = false;
  }
  return api;
}

const HWND_TOPMOST = -1;
const HWND_NOTOPMOST = -2;
const SWP_NOSIZE = 0x0001;
const SWP_NOMOVE = 0x0002;
const SWP_NOACTIVATE = 0x0010;
const SWP_SHOWWINDOW = 0x0040;
const SWP_NOOWNERZORDER = 0x0200;
const SW_SHOWNOACTIVATE = 4;
const SW_SHOWNA = 8;
const GWLP_HWNDPARENT = -8;
const GWL_EXSTYLE = -20;
const WS_EX_TOOLWINDOW = 0x00000080;
const WS_EX_APPWINDOW = 0x00040000;
const MONITOR_DEFAULTTONEAREST = 2;
const GA_ROOT = 2;

const DESKTOP_CLASSES = new Set(['WorkerW', 'Progman']);
const SHELL_CLASSES = new Set(['Shell_TrayWnd', 'Shell_SecondaryTrayWnd', 'NotifyIconOverflowWindow', 'TopLevelWindowForOverflowXamlIsland', 'XamlExplorerHostIslandWindow', 'Windows.UI.Core.CoreWindow', 'ForegroundStaging', 'MultitaskingViewFrame', 'TaskSwitcherWnd']);

function hwndOf(win) {
  const buf = win.getNativeWindowHandle();
  return buf.length >= 8 ? Number(buf.readBigUInt64LE(0)) : buf.readUInt32LE(0);
}

function className(a, hwnd) {
  if (!hwnd) return '';
  const buf = Buffer.alloc(512);
  const n = a.GetClassNameW(hwnd, buf, 256);
  return n > 0 ? buf.toString('utf16le', 0, n * 2) : '';
}

function isFullscreenForeground(a, ownHwnd) {
  const fg = Number(a.GetForegroundWindow());
  if (!fg || fg === ownHwnd) return false;
  const cls = className(a, fg);
  if (DESKTOP_CLASSES.has(cls) || SHELL_CLASSES.has(cls)) return false;
  const r = {};
  if (!a.GetWindowRect(fg, r)) return false;
  const mon = a.MonitorFromWindow(fg, MONITOR_DEFAULTTONEAREST);
  const mi = { cbSize: koffi.sizeof(a.MONITORINFO), rcMonitor: {}, rcWork: {}, dwFlags: 0 };
  if (!a.GetMonitorInfoW(mon, mi)) return false;
  const m = mi.rcMonitor;
  return r.left <= m.left && r.top <= m.top && r.right >= m.right && r.bottom >= m.bottom;
}

/**
 * Keeps a widget window visible and on top, including through
 * Win+D / "Show desktop" and Win+M. Strategy:
 *   1. Electron 'minimize' event → immediately restore without focus.
 *   2. A light watchdog (250 ms; one GetForegroundWindow + class name)
 *      re-asserts HWND_TOPMOST whenever the desktop/shell takes the
 *      foreground, and un-minimises/re-shows the window if the shell hid it.
 *   3. Optional fullscreen auto-hide (games, videos, presentations).
 */
class DesktopGuard {
  constructor(win, getOptions) {
    this.win = win;
    this.getOptions = getOptions; // () => ({ survive, alwaysOnTop, hideOnFullscreen, wantVisible })
    this.timer = null;
    this.lastFg = 0;
    this.tick = 0;
    this.hiddenForFullscreen = false;
    this.a = load();
    this.hwnd = this.a ? hwndOf(win) : 0;
    this._onMinimize = (e) => this.onMinimize(e);
    win.on('minimize', this._onMinimize);
    if (this.a) this.applyToolWindowStyle();
  }

  get native() { return Boolean(this.a); }

  applyToolWindowStyle() {
    // Tool windows are skipped by Alt+Tab and are not part of the taskbar.
    try {
      const ex = Number(this.a.GetWindowLongPtrW(this.hwnd, GWL_EXSTYLE));
      const next = (ex | WS_EX_TOOLWINDOW) & ~WS_EX_APPWINDOW;
      if (next !== ex) this.a.SetWindowLongPtrW(this.hwnd, GWL_EXSTYLE, next);
    } catch { /* ignore */ }
  }

  onMinimize(e) {
    const o = this.getOptions();
    if (!o.survive || !o.wantVisible) return;
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    setImmediate(() => this.reshow('minimize-event'));
  }

  reshow(reason = 'watchdog') {
    const w = this.win;
    if (w.isDestroyed()) return;
    this.reshows = (this.reshows || 0) + 1;
    if (this.reshows <= 50 || this.reshows % 100 === 0) console.info(`[guard] re-show #${this.reshows} (${reason})`);
    const o = this.getOptions();
    const good = this.lastGood;
    this.settleUntil = Date.now() + 1500;
    const restorePos = () => {
      if (!good || w.isDestroyed() || this.dragging) return;
      const b = w.getBounds();
      if (b.x !== good.x || b.y !== good.y) w.setBounds({ x: good.x, y: good.y, width: b.width, height: b.height });
    };
    setTimeout(restorePos, 60);
    setTimeout(restorePos, 600);
    if (this.a) {
      this.a.ShowWindow(this.hwnd, SW_SHOWNOACTIVATE);
      this.a.SetWindowPos(this.hwnd, o.alwaysOnTop ? HWND_TOPMOST : HWND_NOTOPMOST, 0, 0, 0, 0,
        SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_SHOWWINDOW | SWP_NOOWNERZORDER);
    } else {
      if (w.isMinimized()) w.restore();
      w.showInactive();
      if (o.alwaysOnTop) w.setAlwaysOnTop(true, 'screen-saver');
    }
  }

  start() {
    this.stop();
    this.timer = setInterval(() => this.check(), 250);
    if (this.timer.unref) this.timer.unref();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  dispose() {
    this.stop();
    if (!this.win.isDestroyed()) this.win.removeListener('minimize', this._onMinimize);
  }

  check() {
    const w = this.win;
    if (w.isDestroyed()) return this.stop();
    const o = this.getOptions();
    this.tick++;

    // Fullscreen auto-hide (checked ~1x per second).
    if (this.a && o.hideOnFullscreen && o.wantVisible && this.tick % 4 === 0) {
      const fs = isFullscreenForeground(this.a, this.hwnd);
      if (fs && !this.hiddenForFullscreen) { this.hiddenForFullscreen = true; w.setOpacity(0); w.setIgnoreMouseEvents(true); }
      else if (!fs && this.hiddenForFullscreen) { this.hiddenForFullscreen = false; this.onFullscreenRestore && this.onFullscreenRestore(); }
    } else if (this.hiddenForFullscreen && (!o.hideOnFullscreen || !o.wantVisible)) {
      this.hiddenForFullscreen = false;
      this.onFullscreenRestore && this.onFullscreenRestore();
    }

    if (!o.wantVisible || !o.survive) return;
    // Remember the last good position so a shell restore can't shift the widget.
    if (!w.isMinimized() && w.isVisible() && (!this.a || !this.a.IsIconic(this.hwnd))) {
      if (!this.settleUntil || Date.now() > this.settleUntil) this.lastGood = w.getBounds();
    }
    if (!this.a) {
      if (w.isMinimized() || !w.isVisible()) this.reshow();
      return;
    }
    if (this.a.IsIconic(this.hwnd) || !this.a.IsWindowVisible(this.hwnd)) {
      this.reshow(this.a.IsIconic(this.hwnd) ? 'iconic' : 'hidden');
      return;
    }
    const fg = Number(this.a.GetForegroundWindow());
    if (fg !== this.lastFg) {
      this.lastFg = fg;
      const cls = className(this.a, fg);
      if (DESKTOP_CLASSES.has(cls) || SHELL_CLASSES.has(cls)) this.reshow('desktop-foreground:' + cls);
    } else if (o.alwaysOnTop && this.tick % 8 === 0) {
      // Periodically re-assert topmost in case another topmost window took over.
      this.a.SetWindowPos(this.hwnd, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_NOOWNERZORDER);
    }
  }
}

module.exports = { DesktopGuard, loadWin32: load };

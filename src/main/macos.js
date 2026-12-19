'use strict';
/**
 * Native macOS helpers (via koffi FFI into the Objective-C runtime — no
 * compiler needed). Electron has no API for some NSWindow settings a desktop
 * widget needs, so we set them directly:
 *
 *   - collectionBehavior |= Stationary   → "Show Desktop" (F11, gesture, hot
 *     corner) and Mission Control leave the widget where it is instead of
 *     sweeping it off-screen like normal windows.
 *   - collectionBehavior |= CanJoinAllSpaces | FullScreenAuxiliary | IgnoresCycle
 *     → visible on every Space and over full-screen apps, skipped by Cmd+`.
 *   - hidesOnDeactivate = NO             → a panel must not hide when another
 *     app becomes active (this made the widget "disappear" on click-away).
 *
 * Everything degrades gracefully: if koffi cannot load, the functions are
 * no-ops and Electron's own settings stay in effect.
 */

const NSWindowCollectionBehaviorCanJoinAllSpaces = 1 << 0;
const NSWindowCollectionBehaviorMoveToActiveSpace = 1 << 1;
const NSWindowCollectionBehaviorStationary = 1 << 4;
const NSWindowCollectionBehaviorIgnoresCycle = 1 << 6;
const NSWindowCollectionBehaviorFullScreenAuxiliary = 1 << 8;

let api = null;

function load() {
  if (api !== null) return api;
  api = false;
  if (process.platform !== 'darwin') return api;
  try {
    const koffi = require('koffi');
    const objc = koffi.load('/usr/lib/libobjc.A.dylib');
    api = {
      koffi,
      sel: objc.func('void *sel_registerName(const char *name)'),
      msgPtr: objc.func('objc_msgSend', 'void *', ['void *', 'void *']),
      msgGetU64: objc.func('objc_msgSend', 'uint64_t', ['void *', 'void *']),
      msgSetU64: objc.func('objc_msgSend', 'void', ['void *', 'void *', 'uint64_t']),
      msgSetBool: objc.func('objc_msgSend', 'void', ['void *', 'void *', 'bool']),
      msgResponds: objc.func('objc_msgSend', 'bool', ['void *', 'void *', 'void *']),
    };
    console.info('[macos] native helpers loaded');
  } catch (err) {
    console.warn('[macos] native helpers unavailable:', err.message);
    api = false;
  }
  return api;
}

function nsWindowOf(win) {
  const a = load();
  if (!a) return null;
  const view = a.koffi.decode(win.getNativeWindowHandle(), 'void *'); // NSView*
  if (!view) return null;
  return a.msgPtr(view, a.sel('window'));
}

/** Apply widget window behaviour. Safe to call repeatedly. */
function applyWidgetBehavior(win, { stayOnShowDesktop = true } = {}) {
  const a = load();
  if (!a || !win || win.isDestroyed()) return false;
  try {
    const w = nsWindowOf(win);
    if (!w) return false;
    let cb = Number(a.msgGetU64(w, a.sel('collectionBehavior')));
    cb |= NSWindowCollectionBehaviorCanJoinAllSpaces | NSWindowCollectionBehaviorFullScreenAuxiliary | NSWindowCollectionBehaviorIgnoresCycle;
    cb &= ~NSWindowCollectionBehaviorMoveToActiveSpace; // can't be combined with CanJoinAllSpaces
    if (stayOnShowDesktop) cb |= NSWindowCollectionBehaviorStationary;
    else cb &= ~NSWindowCollectionBehaviorStationary;
    a.msgSetU64(w, a.sel('setCollectionBehavior:'), BigInt(cb));
    const sHide = a.sel('setHidesOnDeactivate:');
    if (a.msgResponds(w, a.sel('respondsToSelector:'), sHide)) a.msgSetBool(w, sHide, false);
    return true;
  } catch (err) {
    console.warn('[macos] applyWidgetBehavior failed:', err.message);
    return false;
  }
}

module.exports = { applyWidgetBehavior, loadMacos: load };

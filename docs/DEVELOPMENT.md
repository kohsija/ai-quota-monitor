# Development notes

Working notes for maintaining AI Quota Monitor (Windows and macOS, one code base). User-facing docs are in the [README](../README.md);
release history is in the [CHANGELOG](../CHANGELOG.md).

## Stack

| Part | Choice | Why |
|---|---|---|
| Runtime | Electron 45 (Node 24) | Transparent always-on-top windows, web UI, one exe |
| Native | koffi 3.5 (FFI to user32/kernel32/crypt32) | Win32 calls with no C++ toolchain; prebuilt binary |
| Packaging | electron-builder 26 | NSIS installer + portable exe |
| Tests | `node --test` | Parser/settings/alerts tests, no extra deps |

## Repository layout

```
src/main/main.js          app lifecycle, windows, tray, IPC, refresh scheduler, alerts, screenshots mode
src/main/win32.js         DesktopGuard: Win+D/Win+M survival, topmost re-assert, full-screen detection
src/main/logger.js        console mirror to %APPDATA%\AI Quota Monitor\logs\main.log (1 MB rotation)
src/main/store.js         settings defaults, sanitizing, atomic save
src/main/history.js       8-day history (2-minute gap) for graph mode
src/main/alerts.js        threshold / reset notifications
src/main/demo.js          demo data for --demo and screenshots
src/main/providers/       claude.js, chatgpt.js, http.js, parse.js, desktop-import.js
src/preload/preload.js    window.aqm bridge (contextIsolation, sandbox)
src/renderer/widget/      widget UI: 5 modes, 6 themes, auto-size via ResizeObserver
src/renderer/settings/    settings UI: 7 tabs, TH/EN
src/shared/i18n.js        strings and duration formatting
test/parse.test.js        15 unit tests
scripts/prepare-native.js copies koffi win32_x64 binary to build/koffi
.github/workflows/build.yml  manual-only Windows build (workflow_dispatch); releases are built locally
```

## Data sources

| Provider | Endpoint | Auth |
|---|---|---|
| Claude | `GET claude.ai/api/organizations` → chat org → `/api/organizations/{uuid}/usage` | Web session (`persist:claude`) |
| Claude | `GET api.anthropic.com/api/oauth/usage` + `anthropic-beta: oauth-2025-04-20` | `~/.claude/.credentials.json` `claudeAiOauth` |
| ChatGPT | `GET chatgpt.com/backend-api/wham/usage` | `~/.codex/auth.json` bearer + `chatgpt-account-id`, or web session `/api/auth/session` |
| ChatGPT | `POST chatgpt.com/backend-api/conversation/init` → `limits_progress` | Same as above |

Rules: credentials of Codex CLI / Claude Code are read-only (never refreshed or rewritten);
tokens and cookies are never logged or written to `status.json`. These endpoints are unofficial
and can change; parsers in `parse.js` are defensive and covered by tests.

Refresh: every 120 s by default; on error back off 30 s → 15 min; auth errors retry every 5 min.
Cloudflare challenges fall back to a hidden BrowserWindow that reads the JSON body.

## Window behaviour (Windows)

- Widget: `frame:false`, `transparent:true`, `hasShadow:false`, `skipTaskbar`, `alwaysOnTop('screen-saver')`.
- `DesktopGuard` (win32.js): on minimize re-show; 250 ms watchdog re-shows with `SW_SHOWNOACTIVATE`
  when the window is iconic/hidden or the shell desktop (WorkerW/Progman/Shell_TrayWnd) takes focus;
  re-asserts `HWND_TOPMOST`; sets `WS_EX_TOOLWINDOW`; restores the last good position (skipped while dragging).
- Dragging is manual (pointer events → main polls cursor every 8 ms) so the window can stay non-resizable.
- Window size follows the widget via ResizeObserver → `widget:resize`.
- **Do not add CSS shadows outside the widget box.** The window is exactly the widget size;
  anything drawn outside is clipped to a rectangle (this was the 1.0.1 bug).

## Build

```bash
npm ci
npm test
npm run prepare:native          # copies koffi.node for win32_x64 into build/koffi
npx electron-builder --win --x64 --publish never
```

- koffi's binary ships through `extraResources` (`build/koffi` → `resources/koffi`); `@koromix/*`
  is excluded from the asar; keep `node_modules/koffi/src/koffi/src/static.cjs`.
- Build on Windows (Node 20+; tested with Node 24.20 / npm 11.19). On Linux only the portable
  target builds (wine64); the NSIS installer needs wine32.

## Release process

Releases are built on the developer's Windows PC, not on GitHub Actions.

1. Bump `version` in `package.json` (and `package-lock.json`), add a CHANGELOG entry, push to `main`.
2. On Windows: `npm ci`, `npm test`, `npm run prepare:native`, `npx electron-builder --win --x64 --publish never`.
3. `gh release create vX.Y.Z dist/AI-Quota-Monitor-X.Y.Z-setup.exe dist/AI-Quota-Monitor-X.Y.Z-portable.exe --target <sha> --notes-file <changelog section>`.
4. On a Mac: `npm ci`, `npm test`, `npm run dist:mac`, then
   `gh release upload vX.Y.Z dist/AI-Quota-Monitor-X.Y.Z-mac-*.dmg dist/AI-Quota-Monitor-X.Y.Z-mac-*.zip`.

`.github/workflows/build.yml` still exists but only runs when started by hand (workflow_dispatch).

## macOS

- Same source as Windows; platform code is guarded by `process.platform` (`IS_MAC` in main.js).
- Widget window uses `type: 'panel'` + `setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })`;
  the Dock icon is hidden (`LSUIElement` + `app.dock.hide()`); tray uses `trayTemplate.png` (+ `@2x`).
- `src/main/macos.js` (koffi → libobjc): sets NSWindow `collectionBehavior` to Stationary | CanJoinAllSpaces |
  FullScreenAuxiliary | IgnoresCycle and `hidesOnDeactivate = NO`, re-applied after every Electron
  always-on-top / workspace call. Stationary keeps the widget in place on Show Desktop, but only once the
  conflicting flags Electron sets (Managed, FullScreenPrimary) are cleared: value 337, not 469.
  It works at every window level, so "Always on top" can be off. With the option off, Managed is set instead.
- To check it: `open -a "Mission Control" --args 1` toggles Show Desktop; compare the widget's `kCGWindowBounds` from
  `CGWindowListCopyWindowInfo` before and during. An ordinary window must move, or the check proves nothing.
- koffi binaries for macOS are staged with `npm run prepare:native:mac` (darwin_arm64 + darwin_x64) and shipped as
  extra resources; `dist:mac` runs it automatically.
- Claude Code credentials: macOS Keychain service `Claude Code-credentials`, read with
  `/usr/bin/security find-generic-password -w` (only if `~/.claude` exists; cached 5 min).
- Build on a Mac: `npm ci && npm test && npm run dist:mac` → `dist/AI-Quota-Monitor-X.Y.Z-mac-{arm64,x64}.{dmg,zip}`.
  The app is not signed/notarized: first launch needs right-click → Open (or
  `xattr -dr com.apple.quarantine "/Applications/AI Quota Monitor.app"`).
- Logs: `~/Library/Application Support/AI Quota Monitor/logs/main.log`.

## Local diagnostics

- Logs: `%APPDATA%\AI Quota Monitor\logs\main.log` (`[guard] re-show #n (reason)` lines show Win+D handling).
- `status.json` next to the settings file: last result per provider, no secrets.
- `npm start -- --demo` runs with demo data; `AQM_SCREENSHOT_DIR` + `AQM_SHOTS="mode:theme[:h|v]"`
  renders screenshots headlessly (used for docs/screenshots).
- Launch the app via Explorer (not from a sandboxed shell) so `%APPDATA%` is the real one.

## Known limitations

- Claude Desktop from the Microsoft Store (MSIX) keeps cookies where they cannot be imported,
  so Claude needs a one-time sign-in inside the widget.
- Usage endpoints are undocumented; a provider change may need a parser update.

## Development log

Problems met during development and how they were solved, so they are not repeated.

| Date | Problem | Resolution |
|---|---|---|
| 2026-12-16 | Free-plan 30-day ChatGPT window was labelled as a session window | `kindForMinutes`: ≤ 720 min = session, else weekly |
| 2026-12-16 | Excluding koffi C sources also removed `static.cjs` → app failed to load koffi | Narrowed the exclusion to C sources only |
| 2026-12-16 | NSIS installer could not be built in the Linux container (needs wine32) | Installer built on Windows instead |
| 2026-12-16 | Claude Desktop is the Microsoft Store (MSIX) build: no cookie file to import; Claude Code creds only had `mcpOAuth` | One-time in-app Claude sign-in |
| 2026-12-16 | App started from a sandboxed shell got a redirected `%APPDATA%` | Always launch via Explorer |
| 2026-12-16 | Win+M shifted the widget ~98 px | DesktopGuard restores the last good position |
| 2026-12-17 | Faint dark rectangle behind the widget (clipped CSS shadow) | 1.0.1: shadows removed, window = widget size |
| 2026-12-17 | Snap left an 8 px gap from the screen edge | 1.0.2: flush snap + `snapGap` setting |
| 2026-12-17 | Widget did not appear after Windows sign-in until the tray icon was clicked | Root cause on Koh-ROG: `startup.startHidden` was on (set off). 1.0.3 also adds a show fallback and re-reveals during the first 30 s |
| 2026-12-19 | macOS: text black (theme colour only on body) | Set `color` on `.widget` |
| 2026-12-19 | macOS: widget vanished on click-away and on Show Desktop | Native NSWindow Stationary + hidesOnDeactivate NO (1.1.1); this fixed click-away only, see 2026-12-27 |
| 2026-12-26 | English existed but its switch was hard to find; ring caption overlapped in English | Bilingual Language submenu, labelled toggle in Settings, smaller long caption (1.2.0) |
| 2026-12-27 | macOS: Show Desktop still swept the widget to the screen edge | Managed and other mutually exclusive `collectionBehavior` flags conflicted with Stationary; they are now cleared first (1.2.1) |
| 2026-12-17 | User prefers not to use GitHub Actions | Workflow made manual-only; releases built locally and uploaded with `gh release create` |

## History

| Version | Date | Notes |
|---|---|---|
| 1.2.1 | 2026-12-27 | macOS: widget really stays in place on Show Desktop and in Mission Control |
| 1.2.0 | 2026-12-26 | Language submenu and toggle (Thai / English); tooltips and captions follow the language |
| 1.1.1 | 2026-12-19 | macOS: widget stays on Show Desktop / click-away; menu-bar click brings it back |
| 1.1.0 | 2026-12-19 | macOS version (menu-bar app, floating panel, Keychain for Claude Code) |
| 1.0.3 | 2026-12-17 | Reliable show after Windows sign-in; launch at start-up on by default |
| 1.0.2 | 2026-12-17 | Snap flush to screen edge; configurable snap gap |
| 1.0.1 | 2026-12-17 | Removed clipped shadow (faint rectangle) around the widget |
| 1.0.0 | 2026-12-16 | First release: 5 modes, 6 themes, Win+D survival, Claude + ChatGPT sources |

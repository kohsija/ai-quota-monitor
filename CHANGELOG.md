# Changelog

All notable changes to AI Quota Monitor are recorded here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [Semantic Versioning](https://semver.org/).

## [1.2.1] - 2026-12-27

### Fixed (macOS)
- The widget now stays in place on Show Desktop and in Mission Control, with "Always on top" on or off.
  Before, macOS swept it to the screen edge together with the other windows.

## [1.2.0] - 2026-12-26

### Added
- **ภาษา / Language** submenu in the widget right-click menu and the tray / menu-bar menu. The label is bilingual,
  so it can be found whichever language is active. The change applies immediately.
- The language switch in Settings is now a labelled ไทย / English toggle instead of a small globe drop-down.

### Fixed
- Rings mode: the "5-HOUR LEFT" caption no longer overlaps the inner ring in English.
- Widget toolbar tooltips and the Settings window title follow the chosen language.
- "Reset all settings" keeps the chosen language instead of switching back to Thai.

## [1.1.1] - 2026-12-19

### Fixed (macOS)
- Widget no longer disappears when you click another app: the panel is set not to hide on deactivate.
- "Show Desktop" (F11, trackpad spread, hot corner) and Mission Control no longer sweep the widget away:
  the window is marked stationary (native NSWindow collection behaviour via koffi + Objective-C runtime).
  Turning off "Stay visible on Show Desktop" restores the normal behaviour.
- Easier to bring back: clicking the menu-bar icon shows the widget if it is hidden; otherwise it opens the menu
  (right-click always opens the menu).

### Changed
- koffi native binaries are now packaged for macOS too (`npm run prepare:native:mac`).

## [1.1.0] - 2026-12-19

### Added
- **macOS version** (Apple Silicon and Intel, `.dmg` and `.zip`) from the same source code:
  - Menu-bar app (template icon that follows light/dark menu bar), no Dock icon.
  - Widget is a non-activating floating panel, visible on every Space and over full-screen apps.
  - Claude Code sign-in is read (read-only) from the macOS Keychain item "Claude Code-credentials";
    macOS asks once for permission. Codex CLI (`~/.codex/auth.json`) works as on Windows.
  - Start at login via macOS login items; Edit menu so copy/paste works in settings fields.
  - macOS fonts (San Francisco, Thonburi for Thai) and Mac wording in settings.
- `npm run dist:mac` builds the Mac app (must run on a Mac).

### Fixed
- Widget text could render black (unreadable) on macOS: the text colour is now set on the widget itself
  from the theme instead of relying on inheritance. Settings window uses dark native controls.

### Changed
- The "Import from Claude Desktop" button is shown on Windows only.
- koffi native files are packaged for Windows builds only.

## [1.0.3] - 2026-12-17

### Fixed
- Widget now reliably appears after Windows sign-in without having to click the tray icon:
  it is shown even if Electron's ready-to-show never fires (4 s fallback), and is re-shown,
  re-asserted on top and repainted a few times during the first 30 s while Explorer starts.
- Widget is re-shown and kept on screen after display changes, screen unlock and resume from sleep.

### Changed
- "Launch at Windows start-up" is now on by default for new installs
  (existing settings are kept; turn it on in Settings → Behavior).
- Development runs never register themselves as a start-up app.

## [1.0.2] - 2026-12-17

### Changed
- Snap to screen edges now puts the widget flush against the edge (gap 0 px instead of 8 px).
  Snap distance widened from 18 px to 24 px so it catches more easily.

### Added
- Setting "Gap from screen edge when snapped" (Settings → Behavior, 0–40 px, default 0).

## [1.0.1] - 2026-12-17

### Fixed
- Removed the faint dark rectangle around the widget. The CSS drop shadow was wider than the
  10 px transparent margin of the window, so Windows clipped it into a visible square halo.
  All six themes now render without a shadow and the window hugs the rounded widget exactly
  (`#stage` padding 0). The neon theme keeps its 1 px glow line via the outline instead.

### Changed
- Version bumped to 1.0.1 (`package.json`).

## [1.0.0] - 2026-12-16

First public release.

### Added
- Floating, frameless, transparent widget that stays on top of other windows and survives
  **Win+D** / **Win+M** (Show desktop / Minimize all) through a native Win32 watchdog (koffi FFI).
- One-click always-on-top toggle (pin button on the toolbar, tray menu, Settings → Behavior).
- Data for **Claude** (5-hour session, weekly, Opus/Sonnet weekly, extra usage, per-product breakdown)
  and **ChatGPT** (5-hour and weekly Codex/ChatGPT limits, credits, feature limits such as
  Deep research and Agent mode).
- Data sources, chosen automatically: in-app web sign-in (separate session per service),
  Codex CLI credentials (`~/.codex/auth.json`, read-only), Claude Code credentials
  (`~/.claude/.credentials.json`, read-only), Claude Desktop cookie import (non-MSIX installs).
- Five display modes: Detailed, Compact, Rings, Mini, Graph (8-day history); horizontal or vertical.
- Six themes: Midnight, Frost, Neon, Mono, Sunset, Ocean; scale, opacity, background opacity, fonts,
  per-provider accent colors, provider order and visibility.
- Pace marker (are you using quota faster than the window elapses), live reset countdowns.
- Notifications at configurable thresholds (default 25 % and 10 % left) and on quota reset.
- Global hotkeys (show/hide, lock, cycle mode, refresh), click-through, lock position, snap to edges,
  auto-hide over full-screen apps, start with Windows, start hidden.
- Thai / English UI.
- Logs in `%APPDATA%\AI Quota Monitor\logs\main.log` and a secret-free `status.json` for diagnostics.
- Windows installer (NSIS, per-user) and portable exe built by GitHub Actions.

[1.1.1]: https://github.com/kohsija/ai-quota-monitor/releases/tag/v1.1.1
[1.1.0]: https://github.com/kohsija/ai-quota-monitor/releases/tag/v1.1.0
[1.0.3]: https://github.com/kohsija/ai-quota-monitor/releases/tag/v1.0.3
[1.0.2]: https://github.com/kohsija/ai-quota-monitor/releases/tag/v1.0.2
[1.0.1]: https://github.com/kohsija/ai-quota-monitor/releases/tag/v1.0.1
[1.0.0]: https://github.com/kohsija/ai-quota-monitor/releases/tag/v1.0.0

# AI Quota Monitor

วิดเจ็ตลอยบนจอสำหรับ **Windows และ macOS** ที่แสดง **โควต้าคงเหลือของ ChatGPT และ Claude** แบบเรียลไทม์ อยู่บนสุดเสมอ และ **ไม่หายเมื่อกด Show desktop (Win+D / Win+M)**

A floating, always-on-top widget for **Windows and macOS** that shows your remaining **ChatGPT** and **Claude** usage quotas in real time, and stays visible through **Win+D / Win+M** on Windows and on every Space / full-screen app on macOS.

<p>
<img src="docs/screenshots/detailed-midnight.png" height="420" alt="Detailed mode">
<img src="docs/screenshots/rings-neon-h.png" height="200" alt="Rings mode">
<img src="docs/screenshots/graph-ocean.png" height="300" alt="Graph mode">
</p>
<p>
<img src="docs/screenshots/compact-sunset-h.png" height="120" alt="Compact mode">
<img src="docs/screenshots/mini-midnight-h.png" height="34" alt="Mini mode">
</p>
<p>
<img src="docs/screenshots/settings-accounts.png" width="420" alt="Settings: accounts">
<img src="docs/screenshots/settings-behavior.png" width="420" alt="Settings: behaviour">
</p>

## ความสามารถ / Features

| | |
|---|---|
| **5 โหมดแสดงผล** | ละเอียด (Detailed) · กะทัดรัด (Compact) · วงแหวน (Rings) · แถบมินิ (Mini) · กราฟประวัติ (Graph) — ดับเบิลคลิกวิดเจ็ตเพื่อสลับ |
| **6 ธีม** | Midnight glass · Frost (สว่าง) · Neon · Monochrome · Sunset · Ocean + เลือกสีประจำบริการเองได้ |
| **ข้อมูลครบ** | Claude: Session 5 ชม., Weekly, Opus/Sonnet weekly, Extra usage, สัดส่วนการใช้รายสัปดาห์ · ChatGPT: 5 ชม., Weekly, โควต้ารายโมเดล, Credits, โควต้าฟีเจอร์ (Deep research, Agent ฯลฯ) |
| **Pace marker** | ขีดบอกว่าควรใช้ไปเท่าไรถ้าใช้สม่ำเสมอ — รู้ทันทีว่าใช้เร็วเกินไปหรือไม่ |
| **นับถอยหลังรีเซ็ต** | ทุกวินาที พร้อมเวลารีเซ็ตจริง |
| **ลอยบนจอเสมอ** | Always-on-top (ปิด/เปิดได้ด้วยปุ่มหมุด) · Windows: ไม่หายเมื่อ Win+D / Win+M, ซ่อนอัตโนมัติเมื่อเล่นเกม/ดูวิดีโอเต็มจอ (เลือกได้) · macOS: ลอยบนทุก Space และเหนือแอปเต็มจอ |
| **Windows + macOS** | โค้ดชุดเดียว · Windows: ตัวติดตั้ง / portable · macOS: .dmg (Apple Silicon และ Intel) เป็นแอปบนแถบเมนู ไม่มีไอคอนใน Dock |
| **ปรับแต่งได้** | ขนาด (Ctrl+ล้อเมาส์), ความโปร่งใส, ความโค้งมุม, ฟอนต์, แนวตั้ง/แนวนอน, แสดง % ที่เหลือหรือที่ใช้, ล็อกตำแหน่ง, คลิกทะลุ, ดูดติดขอบจอ |
| **แจ้งเตือน** | การแจ้งเตือนของระบบ (Windows / macOS) เมื่อโควต้าต่ำกว่าเกณฑ์ (ค่าเริ่มต้น 25% และ 10%) และเมื่อโควต้ารีเซ็ต |
| **ปุ่มลัดทั้งระบบ** | Ctrl+Alt+Q แสดง/ซ่อน · Ctrl+Alt+L คลิกทะลุ · Ctrl+Alt+M เปลี่ยนโหมด · Ctrl+Alt+R รีเฟรช (ตั้งใหม่ได้) |
| **ภาษา / Language** | ไทย / English · right-click the widget (or the tray / menu-bar icon) → **ภาษา / Language**, or use the switch at the bottom left of Settings. Applies immediately, no restart. |
| **เบา เร็ว** | ไม่มีหน้าเว็บค้างไว้ในพื้นหลัง ดึงข้อมูลด้วย JSON API โดยตรงทุก 2 นาที (ปรับได้ 30 วิ–1 ชม.) พร้อม back-off อัตโนมัติ |

## ติดตั้ง / Install

ดาวน์โหลดจาก [Releases](../../releases) (เวอร์ชันล่าสุด: [releases/latest](../../releases/latest))

**Windows**

- `AI-Quota-Monitor-x.y.z-setup.exe` — ตัวติดตั้ง (ไม่ต้องใช้สิทธิ์ admin, เปิดเร็วที่สุด) **แนะนำ**
- `AI-Quota-Monitor-x.y.z-portable.exe` — ไฟล์เดียว ไม่ต้องติดตั้ง (เปิดช้ากว่าเล็กน้อยเพราะต้องแตกไฟล์ทุกครั้ง)

> Windows SmartScreen อาจเตือนเพราะไฟล์ยังไม่ได้ code-sign ให้กด **More info → Run anyway**

**macOS** (ตั้งแต่ 1.1.0)

- `AI-Quota-Monitor-x.y.z-mac-arm64.dmg` — Mac ชิป Apple (M1/M2/M3/M4)
- `AI-Quota-Monitor-x.y.z-mac-x64.dmg` — Mac ชิป Intel

เปิด .dmg แล้วลากไปที่ Applications ครั้งแรกให้คลิกขวาที่แอป → **Open** (แอปยังไม่ได้ sign กับ Apple)
โปรแกรมอยู่บนแถบเมนูด้านบน ไม่มีไอคอนใน Dock / Lives in the menu bar, no Dock icon.

## เชื่อมบัญชี / Connecting accounts

เปิด **Settings → บัญชีและแหล่งข้อมูล** (คลิกขวาที่วิดเจ็ต หรือไอคอนใน tray / แถบเมนูของ Mac)

| บริการ | วิธี (เลือกอัตโนมัติตามที่มี) |
|---|---|
| **ChatGPT** | 1) **Codex CLI** — ถ้าเคย `codex login` ไว้ (`%USERPROFILE%\.codex\auth.json` / `~/.codex/auth.json`) จะใช้ได้ทันทีโดยไม่ต้องล็อกอินซ้ำ · 2) ปุ่ม **เข้าสู่ระบบ** ในโปรแกรม (chatgpt.com) · 3) วาง Cookie เอง |
| **Claude** | 1) ปุ่ม **เข้าสู่ระบบ** ในโปรแกรม (claude.ai) · 2) **นำเข้าจากแอป Claude Desktop** (Windows เท่านั้น, ต้องปิด Claude Desktop ชั่วคราวระหว่างนำเข้า) · 3) **Claude Code** (Windows: `%USERPROFILE%\.claude\.credentials.json` · macOS: Keychain รายการ "Claude Code-credentials" ระบบจะถามอนุญาตครั้งแรก) · 4) วาง `sessionKey` เอง |

ถ้า Google ไม่ยอมให้ล็อกอินในหน้าต่างของโปรแกรม ให้ใช้การล็อกอินด้วยอีเมล หรือวิธีนำเข้า/วางคุกกี้แทน

### แหล่งข้อมูลที่ใช้ / Data sources

| บริการ | Endpoint | ข้อมูล |
|---|---|---|
| Claude (เว็บ) | `GET claude.ai/api/organizations/{org}/usage` | `five_hour`, `seven_day`, `seven_day_opus`, `seven_day_sonnet`, `extra_usage`, `seven_day_breakdown` |
| Claude (Claude Code) | `GET api.anthropic.com/api/oauth/usage` (`anthropic-beta: oauth-2025-04-20`) | เหมือนด้านบน |
| ChatGPT | `GET chatgpt.com/backend-api/wham/usage` | `rate_limit.primary_window` (5 ชม.), `secondary_window` (สัปดาห์), `additional_rate_limits`, `credits` |
| ChatGPT (ฟีเจอร์) | `POST chatgpt.com/backend-api/conversation/init` → `limits_progress` | Deep research, Agent mode ฯลฯ ที่เหลือ |

ข้อจำกัด: OpenAI ไม่เปิดเผยจำนวนข้อความแชทปกติที่เหลือ ตัวเลขของ ChatGPT จึงเป็นโควต้าแบบเปอร์เซ็นต์ (Codex/agent limits) และโควต้าฟีเจอร์ตามที่ระบบรายงาน API เหล่านี้เป็น API ภายในของเว็บ อาจเปลี่ยนได้ — ตัว parser ออกแบบให้ข้ามฟิลด์ที่ไม่รู้จักโดยไม่พัง

## ความเป็นส่วนตัว / Privacy

- ข้อมูลล็อกอินเก็บใน session ส่วนตัวของโปรแกรมในเครื่องเท่านั้น (Windows: `%APPDATA%\AI Quota Monitor` · macOS: `~/Library/Application Support/AI Quota Monitor`)
- เชื่อมต่อเฉพาะ `claude.ai`, `chatgpt.com`, `api.anthropic.com` ไม่มี telemetry
- โทเคนของ Codex/Claude Code ถูก **อ่านอย่างเดียว** ไม่มีการ refresh หรือเขียนทับไฟล์ของเครื่องมือเหล่านั้น
- Log (`logs\main.log`) และ `status.json` ไม่มีโทเคนหรือคุกกี้

## การใช้งาน / Usage

- **ลาก** ที่ใดก็ได้บนวิดเจ็ตเพื่อย้าย · **ดับเบิลคลิก** เปลี่ยนโหมด · **คลิกขวา** เมนู · **Ctrl + ล้อเมาส์** ปรับขนาด
- ชี้เมาส์ที่วิดเจ็ตเพื่อเห็นปุ่ม รีเฟรช / โหมด / ตั้งค่า / ซ่อน
- Windows: ไอคอนใน system tray: คลิก = แสดง/ซ่อน, ดับเบิลคลิก = ตั้งค่า, tooltip แสดง % คงเหลือ
- macOS: ไอคอนบนแถบเมนูด้านบน: คลิกเพื่อเปิดเมนู (แสดง/ซ่อน, ตั้งค่า, ออก)

## Troubleshooting

| อาการ | วิธีแก้ |
|---|---|
| ChatGPT ขึ้น "Codex token expired" | เปิด Codex CLI หนึ่งครั้ง (มันจะ refresh token เอง) หรือกดเข้าสู่ระบบในโปรแกรม |
| Claude ขึ้น Cloudflare | เปิดหน้าต่างเข้าสู่ระบบหนึ่งครั้งให้ผ่านการตรวจ แล้วปิด |
| นำเข้าจาก Claude Desktop ไม่ได้ (locked) | ปิด Claude Desktop จาก tray → Quit แล้วกดนำเข้าอีกครั้ง |
| ปุ่มลัดไม่ทำงาน | ชนกับโปรแกรมอื่น ตั้งใหม่ในแท็บ ปุ่มลัด |
| อยากดู log | Windows: `%APPDATA%\AI Quota Monitor\logs\main.log` · macOS: `~/Library/Application Support/AI Quota Monitor/logs/main.log` และ `status.json` |
| macOS แจ้งว่าเปิดแอปไม่ได้ (ไม่ทราบผู้พัฒนา) | คลิกขวาที่แอป → Open หรือรัน `xattr -dr com.apple.quarantine "/Applications/AI Quota Monitor.app"` |
| macOS ถามสิทธิ์ Keychain "Claude Code-credentials" | กด Always Allow เพื่อให้อ่านการล็อกอินของ Claude Code ได้ (อ่านอย่างเดียว) |

## พัฒนา / Development

See [CHANGELOG.md](CHANGELOG.md) for release history and [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for development notes (architecture, data sources, build, release process).

```bash
npm install
npm test            # unit tests (parsers, settings, alerts, i18n)
npm start           # run
npm run dist        # Windows: setup.exe + portable.exe (run on Windows)
npm run dist:mac    # macOS: .dmg + .zip for arm64 and x64 (run on a Mac)
```

Releases are built locally on Windows and on a Mac and uploaded to the same GitHub Release with `gh release upload` (see docs/DEVELOPMENT.md). The GitHub Actions workflow only runs when started by hand.

### Architecture

```
src/main/main.js            app lifecycle, widget/settings/login windows, tray, IPC, scheduler, alerts
src/main/win32.js           koffi FFI (Windows only): Win+D/Win+M survival watchdog, topmost, tool-window, fullscreen detection
src/main/providers/*.js     claude / chatgpt fetchers, Cloudflare-safe HTTP, Claude Desktop cookie import, parsers
src/main/store.js           validated JSON settings (atomic writes)
src/main/history.js         8-day usage history for graph mode
src/main/alerts.js          threshold + reset notification logic
src/renderer/widget/        widget UI (5 modes, 6 themes, auto-sizing)
src/renderer/settings/      settings UI (7 tabs, TH/EN)
```

Stack: Electron 45 · koffi 3 (Win32 FFI, Windows only, no native compile) · electron-builder (NSIS, portable, dmg, zip).

## License

MIT

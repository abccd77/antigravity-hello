---
name: antigravity-hello
version: "1.0.0"
description: Install, customize, preview, or uninstall Antigravity Hello v1.0 — an Apple-style 3D Liquid Glass frosted-glass welcome splash launcher and cold-launch companion for Google Antigravity on macOS & Windows (100% offline, zero risk-control). Use when the user wants an Apple "hello" cursive startup ritual for Antigravity, or wants to configure name, greeting, subtitle, animation style, palette, theme, speed, or glass chime.
---

# Antigravity Hello v1.0 — Apple-Style Welcome Experience for Google Antigravity

![Antigravity Hello v1.0 — Apple-Style 3D Liquid Glass Welcome Preview](assets/preview.png)

**Antigravity Hello (v1.0)** brings the iconic **Apple "hello" onboarding elegance** to Google Antigravity — rendered as volumetric **3D Liquid Glass** calligraphy and luminous antigravity motion floating seamlessly over your real frosted desktop, before dissolving directly into your Antigravity workspace.

- **Version**: `1.0.0` (macOS 13+ Apple Silicon/Intel & Windows 10/11 x64)
- **Repository**: https://github.com/abccd77/antigravity-hello
- **Live Browser Playground**: https://abccd77.github.io/antigravity-hello/?demo=1
- **Core Highlights (v1.0)**:
  - **Apple-Grade 3D Liquid Glass Calligraphy (`hello`)**: Iconic flowing Apple cursive strokes rendered as volumetric refractive glass tubes that organically morph into the official Antigravity emblem.
  - **3 Signature Motion Presets**: `hello` (Apple Liquid Glass cursive), `orbit` (four luminous antigravity wisps converging on the emblem), and `horizon` (minimalist prism beam + Apple Editorial Serif typography).
  - **4 Theme-Aware Palettes**: `google`, `monochrome` (Apple Silver / Graphite), `aurora`, and `sunset`, tuned independently for Dark and Light native frosted glass (`NSVisualEffectView` on macOS / DWM Acrylic on Windows).
  - **Cold-Launch Companion & Live Studio**: Lightweight background daemon (`--daemon`) plays only on true cold launch, paired with an unobtrusive bottom-right corner button for real-time customization, smart time-of-day greetings, curated offline taglines, and an optional offline Web Audio `Dmaj9` glass chime.
  - **100% Offline & Zero Google Risk-Control**: Standalone native app — zero modification to official Antigravity binaries, zero injection, zero account/credential access, and zero network requests.

This companion skill guides AI coding agents to safely install, configure, preview, and uninstall **Antigravity Hello v1.0** on macOS and Windows while strictly preserving all **Zero Google Risk-Control** guarantees.

## Safety & Zero Risk-Control Rules (Mandatory)

When assisting a user with Antigravity Hello:

1. **NEVER** modify, patch, unpack, or resign `/Applications/Antigravity.app`, `Antigravity.exe`, `app.asar`, or any official Google Antigravity directory.
2. **NEVER** inject environment variables (`DYLD_INSERT_LIBRARIES`, `NODE_OPTIONS`, etc.) or debugging flags (`--remote-debugging-port`, etc.) into Antigravity.
3. **NEVER** read or touch `~/.gemini`, `~/Library/Application Support/Antigravity`, Keychain, cookies, or auth tokens.
4. Only edit Antigravity Hello's own standalone user configuration file at:
   - **macOS**: `~/.config/antigravity-hello/config.json`
   - **Windows**: `%USERPROFILE%\.config\antigravity-hello\config.json`

---

## Quick Reference: Common User Tasks

### 1. Install Antigravity Hello

Run from the cloned `antigravity-hello` repository root:

**macOS (macOS 13+, Apple Silicon / Intel):**
```bash
./macos/install.sh
```
- Compiles `macos/build/AntigravityHello.app` via system `swiftc`, ad-hoc signs it, installs to `/Applications/AntigravityHello.app` (or `~/Applications` if `/Applications` is not writable), initializes `~/.config/antigravity-hello/config.json` without overwriting existing settings, and activates the lightweight LaunchAgent daemon (`~/Library/LaunchAgents/io.antigravity-hello.daemon.plist`).
- Optional flags: `--dir <path>`, `--skip-build`.

**Windows (Windows 10/11, x64):**
```powershell
.\windows\install.ps1
```
- Builds `windows\dist\AntigravityHello\AntigravityHello.exe` (requires .NET 8 SDK unless `-SkipBuild` is passed), installs to `%LOCALAPPDATA%\Programs\AntigravityHello`, creates a Start Menu shortcut, initializes `%USERPROFILE%\.config\antigravity-hello\config.json`, and registers & starts the lightweight Startup folder daemon (`Antigravity Hello Daemon.lnk` with `--daemon`).
- Optional flags: `-SelfContained`, `-SkipBuild`, `-DesktopShortcut`, `-InstallDir <path>`.

---

### 2. Configure Settings (CLI or Visual Studio)

#### Option A — Cross-Platform Python CLI (`scripts/configure.py`)

Works on macOS (also wrapped by `./macos/configure.sh`) and Windows (if Python 3 is installed):

```bash
# Inspect current resolved settings
python3 scripts/configure.py --show
python3 scripts/configure.py --show --json

# Update name, greeting, theme, speed, or click-to-skip
python3 scripts/configure.py --name "Alice" --greeting "auto" --theme dark --speed fast

# Fine-tune individual stage timings (in ms)
python3 scripts/configure.py --writing-ms 1900 --morph-ms 900 --enter-ms 950

# Reset to defaults
python3 scripts/configure.py --reset

# Save and immediately launch live frosted-glass preview
python3 scripts/configure.py --name "Alice" --preview
```

Supported `scripts/configure.py` flags:
- `--config <path>` — Target a specific `config.json`
- `--show` / `--json` — Display current configuration (human-readable or raw JSON)
- `--reset` — Reset to `config.example.json` defaults
- `--name <str>` — Set `userName` (ASCII / English cursive)
- `--greeting <str>` — Set `greeting` (e.g. `"hello"`, `"welcome"`, or `"auto"` for time-of-day)
- `--separator <str>` — Set `separator` (default `", "`)
- `--theme auto|light|dark` — Set appearance theme
- `--speed fast|normal|slow` — Apply timing preset
- `--writing-ms <int>` / `--morph-ms <int>` / `--enter-ms <int>` — Fine-tune stage durations
- `--click-skip true|false` — Allow clicking to skip
- `--preview` — Launch live preview after saving

#### Option B — Native Windows PowerShell CLI (`windows/configure.ps1`, zero Python required)

```powershell
# Interactive wizard
.\windows\configure.ps1

# One-liner flags
.\windows\configure.ps1 -Name "Alice" -Greeting "auto" -Theme dark -Speed fast

# Show or reset
.\windows\configure.ps1 -Show
.\windows\configure.ps1 -Reset

# Save and preview
.\windows\configure.ps1 -Name "Alice" -Preview
```

#### Option C — Editing `preset`, `palette`, `subtitle`, and `sound` in `config.json`

To set animation style, color palette, offline subtitle, or Web Audio glass chime directly in `~/.config/antigravity-hello/config.json` (or via the visual **Studio Settings** overlay):

- `preset`: `"hello"` (Apple cursive 3D Liquid Glass) | `"orbit"` (antigravity wisps) | `"horizon"` (prism beam + editorial serif)
- `palette`: `"google"` | `"monochrome"` (Silver/Graphite) | `"aurora"` | `"sunset"`
- `greeting`: custom string or `"auto"` (`good morning` / `good afternoon` / `good evening` / `late night`)
- `subtitle`: `""` (minimal), `"auto"` (curated offline quote), or custom string
- `sound`: `{ "enabled": true, "volume": 0.35 }` (offline Web Audio `Dmaj9` glass chime)

#### Option D — Open Live Visual Studio Settings

- **macOS**: Click the bottom-right corner button in Antigravity, hold `Option` + double-click `AntigravityHello.app`, press `⌘,` during splash, or run:
  ```bash
  /Applications/AntigravityHello.app/Contents/MacOS/AntigravityHello --settings
  ```
- **Windows**: Click the bottom-right corner button in Antigravity, hold `Shift` + double-click `AntigravityHello.exe`, press `Ctrl+,` during splash, or run:
  ```powershell
  & "$env:LOCALAPPDATA\Programs\AntigravityHello\AntigravityHello.exe" --settings
  ```

---

### 3. Safe Live Preview & Smoke Testing

Preview the frosted-glass animation directly over the desktop **without disrupting** an active Antigravity session:

**macOS:**
```bash
# Live frosted-glass demo
./macos/run-demo.sh --preset orbit --palette aurora --stay-open

# Fast non-interactive verification
macos/build/AntigravityHello.app/Contents/MacOS/AntigravityHello --smoke-test --preset hello
```

**Windows:**
```powershell
# Live DWM Acrylic demo
.\windows\run-demo.ps1 --preset horizon --palette sunset --stay-open
```

**Browser Playground (zero build required):**
```bash
python3 -m http.server 8765 --directory core
# Open http://127.0.0.1:8765/?demo=1&name=abccd&preset=hello&palette=google
```

---

### 4. Clean Uninstallation

Removes only Antigravity Hello's standalone files and background daemon. Official Antigravity is never touched.

**macOS:**
```bash
./macos/uninstall.sh          # Keeps ~/.config/antigravity-hello/config.json
./macos/uninstall.sh --purge  # Also removes ~/.config/antigravity-hello
```

**Windows:**
```powershell
.\windows\uninstall.ps1         # Keeps %USERPROFILE%\.config\antigravity-hello\config.json
.\windows\uninstall.ps1 -Purge  # Also removes %USERPROFILE%\.config\antigravity-hello
```

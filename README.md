<div align="center">

# Antigravity Hello

**A 100% offline, zero-risk-control native frosted-glass splash launcher & cold-launch companion for Google Antigravity.**

*Apple-grade 3D Liquid Glass calligraphy, antigravity luminous wisps, and seamless real-time desktop-to-Antigravity glass dissolve — on macOS and Windows.*

<p>
  <a href="#english"><strong>English</strong></a> &nbsp;·&nbsp; <a href="#简体中文"><strong>简体中文</strong></a>
</p>

<p>
  <img src="https://img.shields.io/badge/macOS-13%2B%20(Apple%20Silicon%20%26%20Intel)-000000?style=flat-square&logo=apple&logoColor=white" alt="macOS 13+" />
  <img src="https://img.shields.io/badge/Windows-10%20%2F%2011%20(x64)-0078D4?style=flat-square&logo=windows&logoColor=white" alt="Windows 10/11" />
  <img src="https://img.shields.io/badge/License-MIT-34A853?style=flat-square" alt="MIT License" />
  <img src="https://img.shields.io/badge/Google%20Risk--Control-Zero%20Touch-4285F4?style=flat-square" alt="Zero Risk-Control" />
  <img src="https://img.shields.io/badge/Network-100%25%20Offline-FBBC05?style=flat-square" alt="100% Offline" />
</p>

<p>
  <a href="https://abccd77.github.io/antigravity-hello/?demo=1">
    <img src="skills/antigravity-hello/assets/preview.png" alt="Antigravity Hello v1.0 — Apple-Style 3D Liquid Glass Welcome Preview" width="840" />
  </a>
</p>

</div>

---

<a id="english"></a>

## ✨ Live Browser Playground & Demo Preview

Try every animation style, color palette, theme, and timeline stage directly in your browser with **zero download** — the entire `core/` engine is 100% static HTML5/Canvas/WebGL/Web Audio.

- **GitHub Pages Live Playground**: Try it online right now at **[https://abccd77.github.io/antigravity-hello/?demo=1](https://abccd77.github.io/antigravity-hello/?demo=1)** (auto-deployed from `core/` via `.github/workflows/pages.yml`).
- **Local Instant Preview** (zero build tools required):
  ```bash
  python3 -m http.server 8765 --directory core
  # Open http://127.0.0.1:8765/?demo=1&name=abccd&preset=hello&palette=google&theme=dark
  ```

> **Preview Tip**: Add `?demo=1&preset=orbit&palette=aurora&theme=dark` (or `light`) to jump straight into any combination, use the bottom timeline scrubber to inspect every frame, and click **Customize** to open the Live Studio drawer.

---

## 🌟 Feature Highlights

### 3 Signature Animation Styles (`preset`)
| Style | Visual Experience |
| :--- | :--- |
| **`hello`** *(Default)* | Classic Apple cursive calligraphy rendered as volumetric **3D Liquid Glass** tubes that organically morph into the official Antigravity emblem (`98.71%` IoU vector trace). |
| **`orbit`** | Four weightless antigravity luminous wisps with tapered comet trails orbiting and condensing directly into the **4 exact spatial color anchors** of the Antigravity mark. |
| **`horizon`** | Minimalist luminous prism horizon beam paired with refined **Apple Editorial Serif** display typography (`New York` / `Iowan Old Style` / `Baskerville` / `Georgia`). |

### 4 Theme-Aware Color Palettes (`palette`)
Every palette automatically adapts its contrast and luminance between **Dark** and **Light** frosted glass:
- **`google`** — Official Google 4-Color (`#EA4335`, `#FBBC05`, `#34A853`, `#4285F4`).
- **`monochrome`** — **Apple Silver** on dark frosted glass, automatically switching to **Apple Graphite** (Obsidian Titanium) on light frosted glass for razor-crisp legibility.
- **`aurora`** — **Aurora Borealis** (emerald, cyan, indigo, violet — shifting to deeper jewel tones in light mode).
- **`sunset`** — **Warm Sunset** (coral, amber, gold, magenta — enriched for crisp contrast in light mode).

### Smart Greeting, Offline Taglines & Glass Chime
- **Smart Time-of-Day Greeting (`greeting: "auto"`)**: Resolves locally to `good morning` (05:00–11:59), `good afternoon` (12:00–17:59), `good evening` (18:00–22:59), or `late night` (23:00–04:59) — or set any custom greeting.
- **Curated Offline Taglines (`subtitle: "auto"`)**: Displays a subtle minimalist quote completely offline (or leave `""` for pure minimalism, or write your own).
- **Optional Crystalline Glass Chime (`sound.enabled`)**: Synthesized 100% offline via Web Audio API (`core/sound-engine.js`) — an airy `Dmaj9` crystalline glass chord timed with the emblem settling. Zero audio files, zero network calls. Disabled by default.

### Live Studio Settings & Unobtrusive Corner Button
- **Bottom-Right Corner Button**: A whisper-subtle `30×30` rounded frosted button with 4-color Google dots pinned to the bottom-right corner of Antigravity's live window — **visible ONLY when Antigravity is frontmost**, hiding immediately when you switch apps.
- **Live Studio Drawer**: Click the corner button to tweak your name, greeting, subtitle, animation style, palette, theme, speed, and glass chime with instant real-time preview and one-click **Save & Apply** to `~/.config/antigravity-hello/config.json`.

### True Cold-Launch Detection & Lightweight Footprint
- **Cold-Launch Only**: The background daemon (`--daemon`) watches official Antigravity via read-only OS notifications/polling and **only plays the welcome animation after a complete quit** (`⌘Q` on macOS / full exit on Windows). Warm window focus switching is never interrupted.
- **Seamless Glass Handoff**: Starts over your real live desktop (`NSVisualEffectView` `.behindWindow` on macOS / DWM Acrylic on Windows), launches official Antigravity underneath the floating translucent glass, and dissolves smoothly into your workspace.
- **Featherweight Native Footprint**: Pure Swift/AppKit on macOS and C#/.NET 8 WinForms + WebView2 on Windows. Zero Node/Electron runtime — **~43 MB RAM** idle daemon and **~0% CPU** when Antigravity is not frontmost.

---

## 🛡️ Zero Google Risk-Control Security Audit

Antigravity Hello is engineered from first principles to carry **zero risk** of triggering Google anti-tamper, binary integrity, session security, or account risk-control heuristics:

| Security Dimension | What Antigravity Hello DOES | What Antigravity Hello NEVER Touches |
| :--- | :--- | :--- |
| **Application Architecture** | Runs as a 100% standalone external OS app (`AntigravityHello.app` / `AntigravityHello.exe`) rendering a temporary translucent overlay window. | **NEVER** patches, unpacks, repacks, modifies, or resigns `Antigravity.app`, `Antigravity.exe`, `app.asar`, `Info.plist`, or any code signature. |
| **Process Launch** | Uses standard OS launch APIs only: `NSWorkspace.shared.openApplication` (empty `OpenConfiguration`) on macOS; `ShellExecuteW` (zero args) on Windows. | **NEVER** injects scripts, preload modules, `DYLD_INSERT_LIBRARIES`, `NODE_OPTIONS`, `ELECTRON_RUN_AS_NODE`, or debugging flags (`--remote-debugging-port`, `--inspect`). |
| **Account & Profile Data** | Reads/writes **only** its own JSON config at `~/.config/antigravity-hello/config.json`. | **NEVER** reads or touches `~/.gemini`, `~/Library/Application Support/Antigravity`, `%APPDATA%\Antigravity`, Keychain, cookies, or auth tokens. |
| **Window Tracking** | Uses read-only public OS APIs (`NSWorkspace` / `CGWindowListCopyWindowInfo` on macOS; `GetForegroundWindow` / `GetWindowRect` on Windows) to align the overlay & corner button. | **NEVER** uses Accessibility UI scripting, keystroke injection, DOM manipulation, or memory reading. |
| **Network & Telemetry** | **100% offline**. `WKWebView` / `WebView2` strictly confines loading to local bundled `core/` assets (`file://` on macOS, local virtual host `antigravity-hello.local` on Windows). | **ZERO** external `http://`/`https://` requests, zero CDN fonts/scripts, zero analytics, zero telemetry, zero update pings. |

---

## 🚀 Installation

### macOS (macOS 13+, Apple Silicon & Intel)

**Prerequisites**: Xcode Command Line Tools (`xcode-select --install`) for building from source — or download the prebuilt `AntigravityHello-macos-arm64.zip` from [GitHub Releases](../../releases).

```bash
git clone https://github.com/abccd77/antigravity-hello.git
cd antigravity-hello

# Build, ad-hoc sign, install to /Applications (or ~/Applications),
# initialize ~/.config/antigravity-hello/config.json, and start the LaunchAgent daemon
./macos/install.sh
```

<details>
<summary>Installer options (macOS)</summary>

```bash
./macos/install.sh --dir ~/Applications   # Custom install directory
./macos/install.sh --skip-build           # Install prebuilt bundle without recompiling
```

</details>

Once installed, simply **cold-launch official Antigravity** (after quitting with `⌘Q`) — or double-click `/Applications/AntigravityHello.app`!

---

### Windows (Windows 10 / 11, x64)

**Prerequisites**: Microsoft Edge WebView2 Runtime (pre-installed on Windows 11 & modern Windows 10) and [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0) when building from source — or download the self-contained `AntigravityHello-windows-x64.zip` from [GitHub Releases](../../releases) (zero .NET runtime needed).

```powershell
git clone https://github.com/abccd77/antigravity-hello.git
cd antigravity-hello

# Build, install to %LOCALAPPDATA%\Programs\AntigravityHello,
# create Start Menu shortcut, initialize config.json, and register the Startup daemon
.\windows\install.ps1
```

<details>
<summary>Installer options (Windows)</summary>

```powershell
.\windows\install.ps1 -SelfContained      # Bundle .NET 8 runtime (portable)
.\windows\install.ps1 -DesktopShortcut    # Also create a Desktop shortcut
.\windows\install.ps1 -SkipBuild          # Install prebuilt package from Releases
.\windows\install.ps1 -InstallDir "C:\Tools\AntigravityHello"
```

</details>

---

## 🎨 Customization

Open **Live Studio Settings** or configure via CLI at any time:

| Method | macOS | Windows |
| :--- | :--- | :--- |
| **Corner Button** *(Recommended)* | Click the subtle 4-dot frosted button in the bottom-right corner of Antigravity | Click the subtle 4-dot frosted button in the bottom-right corner of Antigravity |
| **Modifier + Double-Click** | Hold **`Option (⌥)`** + Double-Click `AntigravityHello.app` | Hold **`Shift`** + Double-Click `AntigravityHello.exe` |
| **During Splash Playback** | Press **`⌘,`** (or hover top-right `⚙` gear) | Press **`Ctrl+,`** (or hover top-right `⚙` gear) |
| **Open Studio via CLI** | `/Applications/AntigravityHello.app/Contents/MacOS/AntigravityHello --settings` | `& "$env:LOCALAPPDATA\Programs\AntigravityHello\AntigravityHello.exe" --settings` |
| **Interactive CLI Wizard** | `./macos/configure.sh` (or `python3 scripts/configure.py`) | `.\windows\configure.ps1` (zero Python required) |

### CLI Examples

**macOS / Cross-Platform Python (`scripts/configure.py`):**
```bash
# Show current configuration
python3 scripts/configure.py --show

# Customize name, time-of-day greeting, theme, speed, and launch live preview
python3 scripts/configure.py --name "Alice" --greeting "auto" --theme dark --speed fast --preview

# Reset to defaults
python3 scripts/configure.py --reset
```

**Windows Native PowerShell (`windows/configure.ps1`):**
```powershell
.\windows\configure.ps1 -Name "Alice" -Greeting "auto" -Theme dark -Speed fast -Preview
.\windows\configure.ps1 -Show
.\windows\configure.ps1 -Reset
```

---

## ⚙️ Configuration Reference (`config.json`)

User configuration lives at `~/.config/antigravity-hello/config.json` (macOS) or `%USERPROFILE%\.config\antigravity-hello\config.json` (Windows).

**Precedence (highest first)**: `CLI flags` > `--config <path>` > `~/.config/antigravity-hello/config.json` > bundled/repo `config.json` > built-in defaults.

```json
{
  "schemaVersion": "1.0.0",
  "greeting": "hello",
  "separator": ", ",
  "userName": "abccd",
  "subtitle": "",
  "preset": "hello",
  "palette": "google",
  "theme": "auto",
  "demoMode": false,
  "autoStart": true,
  "sound": {
    "enabled": false,
    "volume": 0.35
  },
  "launchTarget": {
    "enabled": true,
    "macos": {
      "bundleId": "com.google.antigravity",
      "appPath": "/Applications/Antigravity.app",
      "fallbackAppPaths": [
        "/Applications/Antigravity IDE.app",
        "~/Applications/Antigravity.app"
      ]
    },
    "windows": {
      "executableName": "Antigravity.exe",
      "installPaths": [
        "%LOCALAPPDATA%\\Programs\\Antigravity\\Antigravity.exe",
        "%PROGRAMFILES%\\Antigravity\\Antigravity.exe"
      ]
    }
  },
  "timings": {
    "desktopBlurMs": 350,
    "writingMs": 2150,
    "writeHoldMs": 300,
    "morphMs": 1000,
    "logoHoldMs": 450,
    "enterAntigravityMs": 1050
  },
  "glass": {
    "nativeBlurMaterial": "hudWindow",
    "backdropOpacity": 0.78,
    "enterBackdropOpacity": 0.38,
    "specularIntensity": 1.0
  },
  "behavior": {
    "allowEscToCancel": true,
    "allowClickToSkip": false,
    "reducedMotion": "system",
    "failsafeTimeoutMs": 15000
  }
}
```

<details>
<summary>Key configuration options explained</summary>

- **`greeting`**: Custom string (e.g. `"hello"`, `"welcome"`) or `"auto"` for local time-of-day greetings (`good morning` / `good afternoon` / `good evening` / `late night`).
- **`userName`**: Display name rendered in cursive or editorial serif (ASCII/English recommended for cursive paths).
- **`subtitle`**: `""` (minimal), `"auto"` (curated offline quote), or custom text.
- **`preset`**: `"hello"` | `"orbit"` | `"horizon"`.
- **`palette`**: `"google"` | `"monochrome"` | `"aurora"` | `"sunset"`.
- **`theme`**: `"auto"` (follows OS appearance live) | `"dark"` | `"light"`.
- **`sound`**: `{ "enabled": false, "volume": 0.35 }` — 100% offline Web Audio `Dmaj9` glass chime.
- **`timings`**: Stage durations in ms (`fast` ≈ 4.23s, `normal` ≈ 5.30s, `slow` ≈ 6.85s).

</details>

---

## 🏗️ Architecture Overview

Both macOS and Windows native shells share the **exact same zero-dependency `core/` animation engine** and **normative JS ↔ Native bridge protocol** (documented in [`ARCHITECTURE.md`](ARCHITECTURE.md)):

```text
┌─────────────────────────────────────────────────────────────────────────┐
│  Layer 3 (Top): Transparent WKWebView / WebView2 (core/index.html)      │
│  • 60/120fps 3D Liquid Glass WebGL, Orbit wisps, Horizon prism, Chime   │
│  • Strict local-only asset loading; emits stage events over JS Bridge   │
├─────────────────────────────────────────────────────────────────────────┤
│  Layer 2 (Middle): Native Real-Time Frosted Blur Surface                │
│  • macOS: NSVisualEffectView (.behindWindow, .active)                   │
│  • Windows: DWM Acrylic backdrop (SetWindowCompositionAttribute)        │
├─────────────────────────────────────────────────────────────────────────┤
│  Layer 1 (Behind): Live Desktop  ──▶  Official Antigravity Workspace    │
│  • Stages 1–4: Real desktop blurred live behind the floating glass      │
│  • Stage 5 (enter-antigravity): Antigravity launches cleanly underneath │
│    as click-through engages and frosted glass dissolves seamlessly      │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 🤖 Companion Agent Skill

This repository also bundles an optional **Agent Skill** at [`skills/antigravity-hello/SKILL.md`](skills/antigravity-hello/SKILL.md) so AI coding agents (Antigravity, Claude Code, Codex, Cursor, etc.) can safely help users install, customize, preview, or uninstall Antigravity Hello via its native scripts.

---

## 🧹 Clean Uninstallation

Uninstalling removes only Antigravity Hello's standalone app, shortcuts, and background daemon. Official Google Antigravity is never touched.

**macOS:**
```bash
./macos/uninstall.sh          # Removes app + LaunchAgent daemon (keeps config.json)
./macos/uninstall.sh --purge  # Also deletes ~/.config/antigravity-hello
```

**Windows:**
```powershell
.\windows\uninstall.ps1         # Removes app + shortcuts + Startup daemon (keeps config.json)
.\windows\uninstall.ps1 -Purge  # Also deletes %USERPROFILE%\.config\antigravity-hello
```

---
---

<a id="简体中文"></a>

<div align="center">

## 🇨🇳 Antigravity Hello（简体中文）

**专为 Google Antigravity 打造的 100% 离线、零风控原生毛玻璃启动动画与冷启动伴侣（macOS & Windows）**

<p>
  <a href="#english">Back to English ↑</a>
</p>

</div>

### ✨ 在线浏览器体验（Live Playground）

整个 `core/` 动画引擎采用 100% 纯静态零依赖 HTML5/Canvas/WebGL/Web Audio 构建，无需下载即可在浏览器中预览所有动画风格、配色与时间轴阶段：

- **GitHub Pages 在线体验**：立即点击在线试玩 **[https://abccd77.github.io/antigravity-hello/?demo=1](https://abccd77.github.io/antigravity-hello/?demo=1)**（由 `.github/workflows/pages.yml` 自动部署 `core/`）。
- **本地零构建一键预览**：
  ```bash
  python3 -m http.server 8765 --directory core
  # 浏览器打开 http://127.0.0.1:8765/?demo=1&name=abccd&preset=hello&palette=google&theme=dark
  ```

---

### 🌟 核心亮点

- **3 种旗舰级动画风格（`preset`）**：
  - **`hello`（默认）**：经典 Apple 手写花体，采用 3D 液态玻璃（Liquid Glass）管道渲染，书写完成后丝滑形变为官方 Antigravity 徽标（`98.71%` IoU 矢量精度）。
  - **`orbit`**：四道轻盈失重的反重力流光拖尾环绕旋转，并精准汇聚坍缩至官方 Logo 的 4 个空间色彩锚点。
  - **`horizon`**：极简棱镜地平线光束搭配精致的 Apple 编辑衬线体（`New York` / `Iowan Old Style` / `Baskerville` / `Georgia`）。
- **4 套明暗自适应配色方案（`palette`）**：
  - **`google`**（Google 经典四色）、**`monochrome`**（暗色下为 Apple 液态银，亮色毛玻璃下自动切换为高对比石墨钛灰）、**`aurora`**（极光绿蓝紫）、**`sunset`**（暖日落珊瑚金紫），全部针对深色/浅色毛玻璃独立调优对比度。
- **智能时段问候与离线极简标语**：
  - `greeting: "auto"` 根据本地时间自动切换 `good morning` / `good afternoon` / `good evening` / `late night`。
  - `subtitle: "auto"` 支持 100% 离线精选极简标语（也可留空或自定义）。
- **可选 100% 离线 Web Audio 玻璃风铃（`sound.enabled`）**：
  - 纯 Web Audio API 实时合成的空灵 `Dmaj9` 水晶玻璃和弦，无外部音频文件、零网络请求（默认关闭）。
- **可视化 Live Studio 设置与隐形右下角按钮**：
  - 仅在 Antigravity 处于前台窗口时，于窗口右下角浮现一枚极简 `30×30` 磨砂圆角四色点按钮，切换其他应用立即隐藏。
  - 点击即可打开实时毛玻璃 **Live Studio** 面板，所见即所得调整名称、问候语、风格、配色、主题、速度与音效，一键保存至 `config.json`。
- **精准冷启动检测（Cold-Launch Only）**：
  - 轻量后台守护进程（`--daemon`）仅在官方 Antigravity **彻底退出后重新启动**时播放欢迎动画，绝不打扰日常窗口切换。
- **极致轻量化原生占用**：
  - macOS 原生 Swift/AppKit + `NSVisualEffectView`，Windows 原生 C#/.NET 8 + DWM Acrylic + WebView2；零 Node/Electron 运行时，后台守护进程仅占约 **~43 MB 内存**，非 Antigravity 前台时 **~0% CPU**。

---

### 🛡️ 零 Google 风控安全审计表

Antigravity Hello 从底层架构上确保**绝对不会触发** Google 的反篡改、二进制完整性校验、会话安全或账号风控机制：

| 安全维度 | Antigravity Hello 做的事 | Antigravity Hello **绝不**触碰的事 |
| :--- | :--- | :--- |
| **应用形态** | 100% 独立外部原生应用（`AntigravityHello.app` / `AntigravityHello.exe`），仅在桌面之上渲染临时透明毛玻璃覆盖层。 | **绝不**修改、解包、重打包或重签名 `Antigravity.app`、`Antigravity.exe`、`app.asar`、`Info.plist` 或任何代码签名。 |
| **进程启动** | 仅调用操作系统标准启动 API：macOS 使用 `NSWorkspace.shared.openApplication`（空配置）；Windows 使用 `ShellExecuteW`（无任何参数）。 | **绝不**注入脚本、Preload 模块、`DYLD_INSERT_LIBRARIES`、`NODE_OPTIONS`、`ELECTRON_RUN_AS_NODE` 或调试参数（如 `--remote-debugging-port`）。 |
| **账号与配置** | 仅读写自身的独立配置文件 `~/.config/antigravity-hello/config.json`。 | **绝不**读取或触碰 `~/.gemini`、`~/Library/Application Support/Antigravity`、`%APPDATA%\Antigravity`、钥匙串、Cookie 或任何 Token。 |
| **窗口跟随** | 仅通过操作系统只读公开 API 读取前台窗口位置以对齐覆盖层与右下角按钮。 | **绝不**使用辅助功能 UI 注入、按键模拟、DOM 篡改或进程内存读取。 |
| **网络与遥测** | **100% 纯离线**。WebView 严格限制仅加载本地打包的 `core/` 静态资源。 | **零**外部 `http://`/`https://` 请求、零 CDN 字体/脚本、零埋点、零遥测、零联网更新检查。 |

---

### 🚀 安装指南

#### macOS（macOS 13+，Apple Silicon 与 Intel）

可直接从 [GitHub Releases](../../releases) 下载预编译包，或从源码一键编译安装（仅需 Xcode Command Line Tools）：

```bash
git clone https://github.com/abccd77/antigravity-hello.git
cd antigravity-hello

# 编译、本地签名、安装至 /Applications（或 ~/Applications），
# 初始化 config.json 并启动轻量 LaunchAgent 后台守护进程
./macos/install.sh
```

安装完成后，**彻底退出官方 Antigravity（`⌘Q`）再重新打开**即可自动触发毛玻璃欢迎动画！

#### Windows（Windows 10 / 11，x64）

可直接从 [GitHub Releases](../../releases) 下载自包含便携版（免安装 .NET 运行时），或使用 .NET 8 SDK 从源码一键安装：

```powershell
git clone https://github.com/abccd77/antigravity-hello.git
cd antigravity-hello

# 编译、安装至 %LOCALAPPDATA%\Programs\AntigravityHello，
# 创建开始菜单快捷方式、初始化 config.json 并注册开机轻量守护进程
.\windows\install.ps1
```

可选参数：`-SelfContained`（自包含 .NET 运行时）、`-DesktopShortcut`（创建桌面快捷方式）、`-SkipBuild`（跳过编译直接安装）。

---

### 🎨 自定义配置方式

随时可通过以下任意方式打开 **Live Studio** 可视化设置或命令行配置：

| 打开方式 | macOS | Windows |
| :--- | :--- | :--- |
| **右下角隐形按钮**（推荐） | 点击 Antigravity 窗口右下角的四色点磨砂按钮 | 点击 Antigravity 窗口右下角的四色点磨砂按钮 |
| **快捷键双击启动** | 按住 **`Option (⌥)`** 双击 `AntigravityHello.app` | 按住 **`Shift`** 双击 `AntigravityHello.exe` |
| **动画播放期间** | 按下 **`⌘,`**（或悬停右上角隐藏的 `⚙` 齿轮） | 按下 **`Ctrl+,`**（或悬停右上角隐藏的 `⚙` 齿轮） |
| **命令行打开设置面板** | `/Applications/AntigravityHello.app/Contents/MacOS/AntigravityHello --settings` | `& "$env:LOCALAPPDATA\Programs\AntigravityHello\AntigravityHello.exe" --settings` |
| **命令行交互式向导** | `./macos/configure.sh` 或 `python3 scripts/configure.py` | `.\windows\configure.ps1`（无需 Python） |

**常用命令行示例：**
```bash
# macOS / Python 跨平台 CLI
python3 scripts/configure.py --name "Alice" --greeting "auto" --theme dark --speed fast --preview
python3 scripts/configure.py --show
python3 scripts/configure.py --reset
```
```powershell
# Windows 原生 PowerShell CLI
.\windows\configure.ps1 -Name "Alice" -Greeting "auto" -Theme dark -Speed fast -Preview
.\windows\configure.ps1 -Show
.\windows\configure.ps1 -Reset
```

---

### 🧹 彻底卸载

卸载脚本仅清理 Antigravity Hello 自身的独立文件与守护进程，绝不触碰官方 Google Antigravity：

```bash
# macOS
./macos/uninstall.sh          # 移除应用与 LaunchAgent 守护进程（保留 config.json）
./macos/uninstall.sh --purge  # 同时删除 ~/.config/antigravity-hello
```

```powershell
# Windows
.\windows\uninstall.ps1         # 移除应用、快捷方式与启动项守护进程（保留 config.json）
.\windows\uninstall.ps1 -Purge  # 同时删除 %USERPROFILE%\.config\antigravity-hello
```

---

### 📄 License & Contributing

- Licensed under the [MIT License](LICENSE).
- Interested in contributing? Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`ARCHITECTURE.md`](ARCHITECTURE.md) first — all PRs must pass our strict **Zero Google Risk-Control** and **100% Offline** checks.

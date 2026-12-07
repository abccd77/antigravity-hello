# Antigravity Hello — System Architecture & Bridge Specification

> **Project**: `antigravity-hello` (Open-Source Cross-Platform Splash Screen Launcher)  
> **Phase 1 Scope**: Native macOS frosted-glass overlay launcher (`AntigravityHello.app`) + shared zero-dependency web animation engine (`core/`) + standalone browser preview HUD for user acceptance.  
> **Phase 2 Scope**: Native Windows shell (`windows/`, Win32/C# or Rust + DWM Acrylic/Mica + transparent WebView2) sharing the exact same `core/` engine and bridge protocol.

---

## 1. Local macOS Environment Snapshot (Verified Read-Only)

| Component | Observed Value |
| :--- | :--- |
| OS | macOS 26.7.2 (Build `25G332`), `arm64` (Apple Silicon) |
| Swift / Clang | Apple Swift `6.3.3` (`/usr/bin/swiftc`, target `arm64-apple-macosx26.0`), `/usr/bin/clang`, `/usr/bin/xcodebuild` |
| Utilities | `/usr/bin/python3`, `/usr/bin/sips`, `/usr/bin/iconutil` (`node`/`npm` not in default PATH — zero Node runtime dependency!) |
| Installed Antigravity | `/Applications/Antigravity.app` — Bundle ID `com.google.antigravity`, Version `2.38.0` |
| Fallback Antigravity | `/Applications/Antigravity IDE.app` — Bundle ID `com.google.antigravity-ide` |
| Official Icon Resource | `/Applications/Antigravity.app/Contents/Resources/icon.icns` (read-only traced into `core/logo-spec.json`, IoU `98.71%`) |

---

## 2. Strict Zero Google Risk-Control Guarantees

`Antigravity Hello` is designed from first principles to carry **zero risk** of triggering Google anti-tamper, binary integrity, session security, or account risk-control heuristics:

1. **100% External Standalone Launcher**:
   - Runs as a completely independent OS application (`AntigravityHello.app` on macOS, `AntigravityHello.exe` on Windows) that renders a temporary translucent OS overlay window on top of the desktop and then exits.
2. **Zero File Modification / Zero Binary Touch**:
   - **NEVER** modifies, patches, unpacks, repacks, or resigns `/Applications/Antigravity.app`, `app.asar`, Electron binaries, `Info.plist`, or any code signature.
   - `core/logo-spec.json` is generated offline at build/design time via clean vector tracing; the runtime launcher never reads inside `Antigravity.app`.
3. **Zero Injection / Zero Flag Manipulation**:
   - **NEVER** injects scripts, preload modules, `DYLD_INSERT_LIBRARIES`, `NODE_OPTIONS`, `ELECTRON_RUN_AS_NODE`, Accessibility UI scripting, or debugging/automation flags (`--remote-debugging-port`, `--inspect`, `--disable-web-security`, etc.).
4. **Zero Auth / Profile / Network Access**:
   - **NEVER** reads or touches `~/Library/Application Support/Antigravity`, `~/.gemini`, Keychain, cookies, or tokens.
   - **ZERO** external network, CDN, font, or telemetry requests in `core/` or `macos/`. The native `WKWebView` navigation delegate MUST allow only local `file://` URLs inside the bundled `core/` directory and block all external `http://`/`https://` navigation.
5. **Standard OS Launch API Only**:
   - **macOS**: Uses `NSWorkspace.shared.openApplication(at:configuration:completionHandler:)` (resolving `com.google.antigravity` via `NSWorkspace.shared.urlForApplication(withBundleIdentifier:)` with fallback to `/Applications/Antigravity.app`), passing an empty default `NSWorkspace.OpenConfiguration()` (zero custom arguments, zero custom env vars).
   - **Windows (Phase 2)**: Uses standard `ShellExecuteW(NULL, L"open", targetExePath, NULL, NULL, SW_SHOWNORMAL)` on the official `Antigravity.exe` with zero arguments.

---

## 3. Cross-Platform Architecture & Directory Layout

```text
antigravity-hello/
├── ARCHITECTURE.md            # Single source of truth (this document)
├── config.example.json        # Documented user/launcher configuration schema
├── core/                      # Shared zero-dependency HTML5/Canvas/SVG/WebGL animation engine
│   ├── index.html             # Entry point loaded by WKWebView / WebView2 / Browser Preview
│   ├── logo-spec.json         # Exact Antigravity official mark vectors, centerline & colors
│   └── ...                    # Typography engine, 3D Liquid Glass renderer, morph & bridge modules
├── macos/                     # Phase 1: Native Swift + AppKit frosted overlay & launcher
│   ├── Sources/               # Swift sources (NSWindow + NSVisualEffectView + WKWebView + Bridge)
│   ├── Info.plist             # Bundle metadata (LSUIElement / clean presentation)
│   ├── build.sh               # Compiles macos/build/AntigravityHello.app via swiftc
│   ├── run-demo.sh            # One-command live translucent desktop demo launcher
│   └── build/
│       └── AntigravityHello.app
└── windows/                   # Phase 2: Win32/C# or Rust + DWM Acrylic/Mica + transparent WebView2
```

### Layered Rendering Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│  Layer 3 (Top): Transparent WKWebView / WebView2 (core/index.html)     │
│  - Transparent canvas (background: transparent; drawsBackground=false) │
│  - Renders 60/120fps Apple "Hello" cursive + 3D Liquid Glass +         │
│    Google 4-color stroke-to-Antigravity-logo morph + subtle sheen      │
│  - Emits ordered stage events over JS <-> Native Bridge                │
├─────────────────────────────────────────────────────────────────────────┤
│  Layer 2 (Middle): Native Real-Time Frosted Blur Surface               │
│  - macOS: NSVisualEffectView (.behindWindow blendingMode, .hudWindow   │
│    or .fullScreenUI material, active state) with animated alpha        │
│  - Windows (P2): DWM Acrylic / Mica backdrop brush                     │
├─────────────────────────────────────────────────────────────────────────┤
│  Layer 1 (Behind OS Window): Real Live Desktop -> Real Antigravity     │
│  - Stages 1–3: Live desktop / apps behind the overlay are blurred in   │
│    real time (Antigravity is NOT launched yet!)                        │
│  - Stage 4 ("stage:enter-antigravity"): Antigravity launches/activates │
│    underneath the still-translucent frosted glass; user watches the    │
│    blurred backdrop transition seamlessly into Antigravity before the  │
│    glass eases cleanly away.                                           │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Antigravity Official Logo Geometry (`core/logo-spec.json`)

The official Antigravity icon (traced read-only from `/Applications/Antigravity.app/Contents/Resources/icon.icns`, verified `98.71%` IoU against `icon_512x512.png`) is a **bilaterally symmetric organic arch / flared-"A" silhouette** in `viewBox="0 0 100 100"`:

- **`fillPath`**: Exact 12-segment closed cubic Bezier silhouette (`M 50.00 11.27 ... Z`), symmetric around `x = 50.00`, bounds `x ∈ [8.00, 92.00]`, `y ∈ [11.27, 88.73]`, inner arch apex at `(50.00, 52.86)`.
- **`sampledOutline`**: 96 arc-length-uniform closed boundary points for direct polygon/spline morphing.
- **`morphCenterline`**: Single continuous 4-segment cubic Bezier spine sweeping from bottom-left teardrop tip `(10.80, 87.10)` over the rounded crown `(50.00, 32.06)` to bottom-right teardrop tip `(89.20, 87.10)`, paired with `64` arc-length samples containing exact inscribed `halfWidth` (`1.61` at tips -> `6.42` mid-leg -> `16.64` at crown).
  - **Recommended Morph Strategy**: Deform the cursive `"hello, abccd"` strokes seamlessly onto `morphCenterline` while inflating each sample's volumetric glass tube thickness to `halfWidth`, then cross-refine seamlessly into the exact closed 3D Liquid Glass `fillPath`.
- **`colors`**: Uses Google's 4-color palette (`#4285F4` Blue, `#EA4335` Red, `#FBBC05` Yellow, `#34A853` Green) aligned to the real icon's exact spatial color anchors (Green upper-left -> Yellow/Amber top crown -> Coral/Red upper-right -> Vibrant Blue center core, inner arch, and both flared legs).

---

## 5. Normative JS <-> Native Bridge Protocol

Both `core/` and native shells (`macos/`, future `windows/`) MUST implement this exact contract.

### 5.1 Config Injection (Native -> JS at Startup)

Before `core/index.html` scripts execute, the native shell injects a `WKUserScript` (at `.atDocumentStart`, main frame only) defining two globals:

```js
window.__ANTIGRAVITY_HELLO_NATIVE__ = true;
window.__ANTIGRAVITY_HELLO_PLATFORM__ = "macos"; // or "windows"
window.__ANTIGRAVITY_HELLO_CONFIG__ = {
  greeting: "hello",
  separator: ", ",
  userName: "abccd",
  theme: "auto",              // "auto" | "light" | "dark"
  resolvedTheme: "dark",      // optional native OS appearance hint ("light" | "dark")
  demoMode: false,            // true in --demo / preview mode
  autoStart: true,
  timings: {
    desktopBlurMs: 450,
    writingMs: 2900,
    writeHoldMs: 450,
    morphMs: 1250,
    logoHoldMs: 650,
    enterAntigravityMs: 950
  },
  glass: {
    backdropOpacity: 0.78,
    enterBackdropOpacity: 0.38,
    specularIntensity: 1.0
  },
  behavior: {
    allowEscToCancel: true,
    allowClickToSkip: false,
    reducedMotion: "system"
  }
};
```

**Browser Preview Fallback**: When `window.__ANTIGRAVITY_HELLO_NATIVE__` is falsy, `core/` reads URL query parameters (`?name=abccd&greeting=hello&demo=1&theme=dark&stage=writing&t=0.5&paused=1`) and falls back to `config.example.json` defaults. In `?demo=1` (browser preview), `core/` renders a simulated blurred macOS wallpaper -> simulated blurred Antigravity workspace backdrop and exposes a subtle toggleable preview HUD (custom name input, Replay button, stage scrubber, Play/Pause). In native mode (`__ANTIGRAVITY_HELLO_NATIVE__ === true`), `core/` MUST keep `html, body` strictly `background: transparent` so the real OS blur shines through!

### 5.2 JS Public API (`window.AntigravityHello`)

`core/` exposes a global controller on `window.AntigravityHello`:

| Method / Property | Signature | Purpose |
| :--- | :--- | :--- |
| `version` | `string` (`"1.0.0"`) | Protocol version |
| `init(config)` | `(partialConfig) => void` | Merge config overrides and re-layout |
| `start()` | `() => void` | Start timeline from `stage:desktop-blur` |
| `replay(overrides?)` | `(partialConfig?) => void` | Reset and replay from `t = 0` |
| `seek(normalizedTime)` | `(t: number) => void` | Seek timeline `0.0 .. 1.0` (renders synchronously) |
| `seekStage(stage, progress?)` | `(stage: StageName, p?: number) => void` | Jump to a named stage (`"desktop-blur"`, `"writing"`, `"morphing"`, `"logo-hold"`, `"enter-antigravity"`, `"complete"`) at local progress `0..1` (default `0.5`) — used by Demo scrubber & QA |
| `setPaused(paused)` | `(paused: boolean) => void` | Pause or resume animation clock |
| `getState()` | `() => { stage, progress, stageProgress, paused, text }` | Query current playback state |
| `onNativeEvent(event)` | `(event: NativeToJsEvent) => void` | Entry point invoked by native shell via `evaluateJavaScript` |

#### Native -> JS Events (`window.AntigravityHello.onNativeEvent(event)`)

- `{ type: "native:antigravity-launched", payload: { alreadyRunning: boolean, demoMode: boolean } }` — Confirms `NSWorkspace` activation completed (or simulated in demo mode).
- `{ type: "native:theme-changed", payload: { theme: "light" | "dark" } }` — Live OS dark/light mode change.
- `{ type: "native:replay" }` — Triggers `replay()`.
- `{ type: "native:dismiss" }` — Triggers fast graceful fade-out (if needed before window close).

### 5.3 JS -> Native Events (`postMessage`)

`core/` sends every event through a single transport helper:

```js
function postToNative(type, payload = {}, stage = undefined) {
  const message = {
    type,
    ...(stage ? { stage } : {}),
    timestamp: Date.now(),
    payload
  };
  if (window.webkit?.messageHandlers?.antigravityHello) {
    window.webkit.messageHandlers.antigravityHello.postMessage(message);
  } else if (window.chrome?.webview) {
    window.chrome.webview.postMessage(message);
  }
  window.dispatchEvent(new CustomEvent("antigravity-hello:event", { detail: message }));
}
```

> **macOS Message Handler Name**: `antigravityHello` (registered via `userContentController.add(self, name: "antigravityHello")`).

#### Normative Event Types & Ordered Stage Lifecycle

| Order | `type` | `stage` | Payload | Native Shell Action |
| :--- | :--- | :--- | :--- | :--- |
| 0 | `"bridge:ready"` | — | `{ version, text, demoMode }` | Web engine & `logo-spec.json` ready, first transparent frame painted. Native shell reveals window smoothly (zero white flash). |
| 1 | `"stage:desktop-blur"` | `"desktop-blur"` | `{ durationMs, targetOpacity }` | Fade `NSVisualEffectView` alpha smoothly `0 -> backdropOpacity` (`~0.78`) over `durationMs`, blurring the real desktop/behind apps. **Do NOT launch Antigravity yet.** |
| 2 | `"stage:writing"` | `"writing"` | `{ text, durationMs, holdMs }` | Hold steady translucent frosted glass over live desktop while `"hello, abccd"` writes calligraphically in Google 4-color 3D glass. |
| 3 | `"stage:morphing"` | `"morphing"` | `{ durationMs }` | Hold steady frosted blur (optional subtle vibrancy polish) while cursive strokes deform into the Antigravity icon. |
| 4 | `"stage:logo-hold"` | `"logo-hold"` | `{ durationMs }` | Completed 3D glass Antigravity mark breathes gently over blurred desktop. |
| 5 | `"stage:enter-antigravity"` | `"enter-antigravity"` | `{ durationMs, targetOpacity }` | **Seamless Translucent Handoff** (see Section 6): launch/activate official Antigravity underneath the floating translucent window, ease glass alpha from `backdropOpacity` -> `enterBackdropOpacity` (`~0.38`) -> `0.0`, enable click-through (`ignoresMouseEvents = true`), hand focus cleanly to Antigravity. |
| 6 | `"stage:complete"` | `"complete"` | `{ totalElapsedMs, demoMode }` | Normal launcher mode: terminate cleanly (`NSApp.terminate(nil)`). Interactive demo mode (`--stay-open`): keep controls ready for Replay or ESC; standard `--demo`: cleanly finish & exit. |
| * | `"ui:backdrop"` | — | `{ opacity }` | Optional smooth alpha hint (`0.0 .. 1.0`) from web timeline if syncing backdrop dissolve. |
| * | `"ui:dismiss"` | — | `{ reason: "esc" \| "click" \| "button" }` | User requested immediate exit -> fast 180ms window fade-out and clean exit. |
| * | `"ui:error"` | — | `{ message }` | Log to stderr, launch Antigravity directly if in normal mode, and exit cleanly so user is never stuck. |

---

## 6. Seamless macOS Stage 4 Transition ("Translucent Desktop -> Translucent Antigravity")

The signature UX detail of `Antigravity Hello` is that Antigravity never pops in jarringly behind an opaque wall or cuts hard from black:

1. **Window Setup (`macos/`)**:
   - Borderless `NSWindow` (`styleMask: [.borderless, .fullSizeContentView]`) sized to the active screen (`NSScreen.main` / screen containing mouse cursor), `isOpaque = false`, `backgroundColor = .clear`, `hasShadow = false`.
   - Window level: `.floating` (or `.statusBar` initially so it stays cleanly above Antigravity when Antigravity activates!), `collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary]`.
   - Root view hosts `NSVisualEffectView` with:
     - `blendingMode = .behindWindow` (genuine real-time macOS GPU blur of whatever is behind the window)
     - `state = .active` (keeps blur active even when Antigravity becomes key/frontmost!)
     - `material = .hudWindow` (or `.fullScreenUI` / `.underWindowBackground` matching config & light/dark appearance)
     - `alphaValue` starts at `0.0` and animates via `NSAnimationContext` on `stage:desktop-blur`.
   - Child `WKWebView` fills bounds with `setValue(false, forKey: "drawsBackground")` and `wantsLayer = true`, `layer?.backgroundColor = NSColor.clear.cgColor`.
   - **Zero-Flash Guarantee**: Keep window `alphaValue = 0` until `"bridge:ready"` arrives (with a 600ms safety reveal fallback), then fade in cleanly.
2. **During Stages 1–3 (`desktop-blur` -> `writing` -> `morphing` -> `logo-hold`)**:
   - Antigravity is NOT activated yet. What sits behind the `.behindWindow` blur is the user's real desktop wallpaper and whatever windows were already open.
3. **On `"stage:enter-antigravity"`**:
   - **Normal Launcher Mode** (`launchTarget.enabled && !noLaunch`):
     1. Immediately set `window.ignoresMouseEvents = true` so the user can interact with Antigravity without delay.
     2. Keep `window.level = .statusBar` (floating cleanly above the activating Antigravity window) and `visualEffectView.state = .active`.
     3. Invoke `NSWorkspace.shared.openApplication(at: appURL, configuration: NSWorkspace.OpenConfiguration())` (zero flags!).
     4. As Antigravity's window rises right behind our floating translucent glass, the `.behindWindow` blur automatically transitions in real time from the blurred desktop into the blurred Antigravity workspace!
     5. Smoothly animate `visualEffectView.alphaValue` from `backdropOpacity` (`0.78`) down to `enterBackdropOpacity` (`0.38`) over the first ~40% of `enterAntigravityMs` (creating the brief, dreamy semi-transparent glass settle over Antigravity), then ease `window.alphaValue` smoothly to `0.0` over the remaining ~60% while `core/` gracefully dissolves the glowing Antigravity mark.
     6. Notify JS via `onNativeEvent({ type: "native:antigravity-launched", payload: { ... } })`.
   - **Demo Mode (`--demo`)**:
     - Plays the full live frosted translucent overlay directly over the user's real desktop and open apps.
     - By default in `--demo` (unless `--launch` is explicitly added), does NOT disrupt/steal focus from the user's active Antigravity session — instead smoothly performs the frosted glass translucent settle (`0.78 -> 0.38 -> 0.0`) revealing the real desktop/window behind it, and supports `ESC` to cancel immediately or `--stay-open` / `--replay` for repeated inspection.

---

## 7. Configuration & CLI Resolution Order

Highest precedence first:

1. **CLI Arguments** (native binary):
   - `--name "<name>"` (overrides `userName`, default `"abccd"`)
   - `--greeting "<word>"` (overrides `greeting`, default `"hello"`)
   - `--theme auto|light|dark`
   - `--demo` (enables safe live desktop demo mode without disrupting Antigravity)
   - `--no-launch` (runs animation without calling `NSWorkspace.openApplication`)
   - `--launch` (forces launching Antigravity even when `--demo` is set)
   - `--config <path>` (explicit JSON config file)
   - `--smoke-test` (optional quick automated verification flag: starts, verifies `bridge:ready`, exits cleanly with code `0` after short duration)
2. **User Config**: `~/.config/antigravity-hello/config.json`
3. **App / Project Config**: `<AppBundle>/Contents/Resources/config.json` or `<repo>/config.json`
4. **Built-in Defaults**: Matching `config.example.json` (`userName: "abccd"`, `greeting: "hello"`).

---

## 8. Phase 2 Windows Blueprint (Preview)

Phase 2 adds `windows/` with zero changes to `core/`:
- **Shell**: Lightweight Win32/C++ or C# (.NET 8 AOT) or Rust binary hosting a borderless layered fullscreen transparent window (`WS_EX_LAYERED | WS_EX_TOPMOST | WS_EX_TOOLWINDOW`).
- **Real-Time Blur**: DWM Acrylic (`DWMWA_SYSTEMBACKDROP_TYPE = DWMSBT_TRANSIENTWINDOW` / `SetWindowCompositionAttribute` `ACCENT_ENABLE_ACRYLICBLURBEHIND`) with smooth alpha fade.
- **Web Host**: `WebView2` with `DefaultBackgroundColor = Color.Transparent`, loading bundled `core/index.html` via virtual host mapping (zero network calls) and wiring `window.chrome.webview.postMessage` to the identical bridge contract in Section 5.
- **Safe Launch**: `ShellExecuteW` on official `Antigravity.exe` (zero flags, zero patching).

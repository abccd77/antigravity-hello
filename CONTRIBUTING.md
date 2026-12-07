# Contributing to Antigravity Hello

Thank you for your interest in contributing to **Antigravity Hello**! Before opening an issue or pull request, please review our non-negotiable security rules and local development workflow below.

---

## 1. Non-Negotiable Zero Google Risk-Control PR Rules

Every pull request is audited against these strict invariants. Any PR that violates them will be rejected immediately:

1. **Never modify official Antigravity files or binaries**
   - Do **not** patch, unpack, repack, resign, or write to `/Applications/Antigravity.app`, `Antigravity.exe`, `app.asar`, `Info.plist`, or any official installation directory.
2. **Zero injection & zero launch flag manipulation**
   - Do **not** inject scripts, preload modules, `DYLD_INSERT_LIBRARIES`, `NODE_OPTIONS`, `ELECTRON_RUN_AS_NODE`, Accessibility UI scripting, or debugging/automation flags (`--remote-debugging-port`, `--inspect`, `--disable-web-security`, etc.).
   - Always launch official Antigravity via standard OS APIs with **zero custom arguments** and **zero custom environment variables**:
     - macOS: `NSWorkspace.shared.openApplication(at:configuration:completionHandler:)` with default `NSWorkspace.OpenConfiguration()`.
     - Windows: `ShellExecuteW(NULL, L"open", targetExePath, NULL, NULL, SW_SHOWNORMAL)`.
3. **Zero authentication, profile, or credential access**
   - Never read or write `~/.gemini`, `~/Library/Application Support/Antigravity`, `%APPDATA%\Antigravity`, macOS Keychain, Windows Credential Manager, browser cookies, or auth tokens.
4. **100% offline — zero external network calls**
   - No `http://` or `https://` requests, external fonts, CDN scripts, analytics, update checkers, or telemetry anywhere in `core/`, `macos/`, or `windows/`.
   - The only permitted `https://` string in native code is Windows WebView2's local virtual host mapping (`https://antigravity-hello.local/`), which maps strictly to the local bundled `core/` directory.
   - CI enforces this automatically by scanning `core/` for external URLs.
5. **Preserve the shared `core/` bridge contract**
   - Any feature added to `core/` must remain zero-dependency (vanilla HTML5/Canvas/WebGL/JS) and adhere to the JS ↔ Native bridge specification in [`ARCHITECTURE.md`](ARCHITECTURE.md).

---

## 2. Project Structure

```text
antigravity-hello/
├── core/                     # Shared zero-dependency animation engine (HTML5/Canvas/WebGL/Web Audio)
├── macos/                    # Native Swift + AppKit + NSVisualEffectView + WKWebView launcher & daemon
├── windows/                  # Native C# (.NET 8) WinForms + DWM Acrylic + WebView2 launcher & daemon
├── scripts/                  # Cross-platform zero-dependency Python configuration CLI (configure.py)
├── skills/antigravity-hello/ # Optional companion Agent Skill for AI coding agents
├── config.example.json       # Documented user configuration schema
└── ARCHITECTURE.md           # System architecture & JS <-> Native bridge specification
```

---

## 3. Local Development & Testing

### Browser Playground (macOS / Windows / Linux)

Because `core/` is 100% static and zero-dependency, you can preview and iterate on animations directly in any modern browser:

```bash
# Serve core/ locally
python3 -m http.server 8765 --directory core
```

Then open in your browser:

```text
http://127.0.0.1:8765/?demo=1&name=abccd&preset=hello&palette=google&theme=dark
```

Supported query parameters: `demo=1`, `name`, `greeting`, `subtitle`, `preset` (`hello`|`orbit`|`horizon`), `palette` (`google`|`monochrome`|`aurora`|`sunset`), `theme` (`auto`|`dark`|`light`), `stage`, `t`, `paused=1`.

---

### macOS Development (macOS 13+, Apple Silicon or Intel)

**Prerequisites**: Xcode Command Line Tools (`swiftc`, `codesign`) and system `python3`. Zero Node/npm dependencies.

```bash
# 1. Build macos/build/AntigravityHello.app
./macos/build.sh

# 2. Verify ad-hoc code signature
codesign --verify --deep --strict macos/build/AntigravityHello.app

# 3. Run automated smoke tests across all 3 presets
macos/build/AntigravityHello.app/Contents/MacOS/AntigravityHello --smoke-test --preset hello
macos/build/AntigravityHello.app/Contents/MacOS/AntigravityHello --smoke-test --preset orbit
macos/build/AntigravityHello.app/Contents/MacOS/AntigravityHello --smoke-test --preset horizon

# 4. Run live frosted-glass desktop demo (does not disrupt Antigravity)
./macos/run-demo.sh --stay-open

# 5. Open live visual Studio Settings overlay
macos/build/AntigravityHello.app/Contents/MacOS/AntigravityHello --settings
```

---

### Windows Development (Windows 10/11, x64)

**Prerequisites**: [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0) and Microsoft Edge WebView2 Runtime (pre-installed on Windows 11 and modern Windows 10).

```powershell
# 1. Build windows/dist/AntigravityHello/AntigravityHello.exe (framework-dependent)
.\windows\build.ps1

# Or build a self-contained portable package
.\windows\build.ps1 -SelfContained

# 2. Run live DWM Acrylic desktop demo
.\windows\run-demo.ps1 --stay-open

# 3. Open live visual Studio Settings overlay
.\windows\dist\AntigravityHello\AntigravityHello.exe --settings

# 4. Test PowerShell configurator on a temporary path
.\windows\configure.ps1 -ConfigPath "$env:TEMP\ag-hello-test.json" -Show
```

---

## 4. Pull Request Checklist

Before submitting a PR, please verify:

- [ ] **Zero Risk-Control compliance**: No binary patching, no injection, no token/profile reads, no external network/CDN calls.
- [ ] **JSON validation**: `config.example.json` and `core/logo-spec.json` parse cleanly.
- [ ] **macOS verification** (if touching `macos/` or `core/`): `./macos/build.sh` compiles cleanly and `--smoke-test` passes for `hello`, `orbit`, and `horizon`.
- [ ] **Windows verification** (if touching `windows/` or `core/`): `.\windows\build.ps1` builds without warnings or errors.
- [ ] **Documentation**: Update `README.md`, `ARCHITECTURE.md`, or `skills/antigravity-hello/SKILL.md` if you added or changed CLI flags, config keys, or scripts.

import AppKit
import Foundation

// MARK: - Full Resolved Configuration

struct AppConfig: Codable {
    var schemaVersion: String
    var greeting: String
    var separator: String
    var userName: String
    var subtitle: String
    var preset: String
    var palette: String
    var theme: String
    var demoMode: Bool
    var settingsMode: Bool
    var autoStart: Bool
    var sound: SoundConfig
    var launchTarget: LaunchTargetConfig
    var timings: TimingsConfig
    var glass: GlassConfig
    var behavior: BehaviorConfig

    struct SoundConfig: Codable {
        var enabled: Bool
        var volume: Double
    }

    struct LaunchTargetConfig: Codable {
        var enabled: Bool
        var macos: MacOSLaunchTarget

        struct MacOSLaunchTarget: Codable {
            var bundleId: String
            var appPath: String
            var fallbackAppPaths: [String]
        }
    }

    struct TimingsConfig: Codable {
        var desktopBlurMs: Int
        var writingMs: Int
        var writeHoldMs: Int
        var morphMs: Int
        var logoHoldMs: Int
        var enterAntigravityMs: Int
    }

    struct GlassConfig: Codable {
        var nativeBlurMaterial: String
        var backdropOpacity: Double
        var enterBackdropOpacity: Double
        var specularIntensity: Double
    }

    struct BehaviorConfig: Codable {
        var allowEscToCancel: Bool
        var allowClickToSkip: Bool
        var reducedMotion: String
        var failsafeTimeoutMs: Int
    }

    static let `default` = AppConfig(
        schemaVersion: "1.0.0",
        greeting: "hello",
        separator: ", ",
        userName: "abccd",
        subtitle: "",
        preset: "hello",
        palette: "google",
        theme: "auto",
        demoMode: false,
        settingsMode: false,
        autoStart: true,
        sound: SoundConfig(enabled: false, volume: 0.35),
        launchTarget: LaunchTargetConfig(
            enabled: true,
            macos: LaunchTargetConfig.MacOSLaunchTarget(
                bundleId: "com.google.antigravity",
                appPath: "/Applications/Antigravity.app",
                fallbackAppPaths: [
                    "/Applications/Antigravity IDE.app",
                    "~/Applications/Antigravity.app"
                ]
            )
        ),
        timings: TimingsConfig(
            desktopBlurMs: 350,
            writingMs: 2150,
            writeHoldMs: 300,
            morphMs: 1000,
            logoHoldMs: 450,
            enterAntigravityMs: 1050
        ),
        glass: GlassConfig(
            nativeBlurMaterial: "fullScreenUI",
            backdropOpacity: 1.0,
            enterBackdropOpacity: 0.38,
            specularIntensity: 1.0
        ),
        behavior: BehaviorConfig(
            allowEscToCancel: true,
            allowClickToSkip: false,
            reducedMotion: "system",
            failsafeTimeoutMs: 15000
        )
    )
}

// MARK: - Partial Config for Layered JSON Merging

struct PartialAppConfig: Decodable {
    var schemaVersion: String?
    var greeting: String?
    var separator: String?
    var userName: String?
    var subtitle: String?
    var preset: String?
    var palette: String?
    var theme: String?
    var demoMode: Bool?
    var autoStart: Bool?
    var sound: PartialSound?
    var launchTarget: PartialLaunchTarget?
    var timings: PartialTimings?
    var glass: PartialGlass?
    var behavior: PartialBehavior?

    struct PartialSound: Decodable {
        var enabled: Bool?
        var volume: Double?
    }

    struct PartialLaunchTarget: Decodable {
        var enabled: Bool?
        var macos: PartialMacOSLaunchTarget?

        struct PartialMacOSLaunchTarget: Decodable {
            var bundleId: String?
            var appPath: String?
            var fallbackAppPaths: [String]?
        }
    }

    struct PartialTimings: Decodable {
        var desktopBlurMs: Int?
        var writingMs: Int?
        var writeHoldMs: Int?
        var morphMs: Int?
        var logoHoldMs: Int?
        var enterAntigravityMs: Int?
    }

    struct PartialGlass: Decodable {
        var nativeBlurMaterial: String?
        var backdropOpacity: Double?
        var enterBackdropOpacity: Double?
        var specularIntensity: Double?
    }

    struct PartialBehavior: Decodable {
        var allowEscToCancel: Bool?
        var allowClickToSkip: Bool?
        var reducedMotion: String?
        var failsafeTimeoutMs: Int?
    }
}

extension AppConfig {
    mutating func merge(from partial: PartialAppConfig) {
        if let v = partial.schemaVersion { schemaVersion = v }
        if let v = partial.greeting { greeting = v }
        if let v = partial.separator { separator = v }
        if let v = partial.userName { userName = v }
        if let v = partial.subtitle { subtitle = v }
        if let v = partial.preset { preset = v }
        if let v = partial.palette { palette = v }
        if let v = partial.theme { theme = v }
        if let v = partial.demoMode { demoMode = v }
        if let v = partial.autoStart { autoStart = v }
        if let s = partial.sound {
            if let v = s.enabled { sound.enabled = v }
            if let v = s.volume { sound.volume = max(0.0, min(1.0, v)) }
        }

        if let lt = partial.launchTarget {
            if let v = lt.enabled { launchTarget.enabled = v }
            if let m = lt.macos {
                if let v = m.bundleId { launchTarget.macos.bundleId = v }
                if let v = m.appPath { launchTarget.macos.appPath = v }
                if let v = m.fallbackAppPaths { launchTarget.macos.fallbackAppPaths = v }
            }
        }

        if let t = partial.timings {
            if let v = t.desktopBlurMs { timings.desktopBlurMs = v }
            if let v = t.writingMs { timings.writingMs = v }
            if let v = t.writeHoldMs { timings.writeHoldMs = v }
            if let v = t.morphMs { timings.morphMs = v }
            if let v = t.logoHoldMs { timings.logoHoldMs = v }
            if let v = t.enterAntigravityMs {
                // Upgrade legacy defaults (950ms / 1450ms) to 1050ms so core/ pure icon dissolve
                // and native frosted glass settle stay 100% locked-step synchronized.
                timings.enterAntigravityMs = (v == 950 || v == 1450) ? 1050 : v
            }
        }

        if let g = partial.glass {
            if let v = g.nativeBlurMaterial { glass.nativeBlurMaterial = v }
            if let v = g.backdropOpacity { glass.backdropOpacity = max(0.0, min(1.0, v)) }
            if let v = g.enterBackdropOpacity { glass.enterBackdropOpacity = max(0.0, min(1.0, v)) }
            if let v = g.specularIntensity { glass.specularIntensity = max(0.0, v) }
        }

        if let b = partial.behavior {
            if let v = b.allowEscToCancel { behavior.allowEscToCancel = v }
            if let v = b.allowClickToSkip { behavior.allowClickToSkip = v }
            if let v = b.reducedMotion { behavior.reducedMotion = v }
            if let v = b.failsafeTimeoutMs { behavior.failsafeTimeoutMs = v }
        }
    }

    /// Produces the exact payload injected into `window.__ANTIGRAVITY_HELLO_CONFIG__` per ARCHITECTURE.md §5.1.
    func bridgeJSONString(resolvedTheme: String) -> String {
        let payload: [String: Any] = [
            "greeting": greeting,
            "separator": separator,
            "userName": userName,
            "subtitle": subtitle,
            "preset": preset,
            "palette": palette,
            "theme": theme,
            "resolvedTheme": resolvedTheme,
            "demoMode": demoMode,
            "settingsMode": settingsMode,
            "autoStart": autoStart,
            "sound": [
                "enabled": sound.enabled,
                "volume": sound.volume
            ],
            "timings": [
                "desktopBlurMs": timings.desktopBlurMs,
                "writingMs": timings.writingMs,
                "writeHoldMs": timings.writeHoldMs,
                "morphMs": timings.morphMs,
                "logoHoldMs": timings.logoHoldMs,
                "enterAntigravityMs": timings.enterAntigravityMs
            ],
            "glass": [
                "backdropOpacity": glass.backdropOpacity,
                "enterBackdropOpacity": glass.enterBackdropOpacity,
                "specularIntensity": glass.specularIntensity
            ],
            "behavior": [
                "allowEscToCancel": behavior.allowEscToCancel,
                "allowClickToSkip": behavior.allowClickToSkip,
                "reducedMotion": behavior.reducedMotion
            ]
        ]

        guard
            let data = try? JSONSerialization.data(withJSONObject: payload, options: []),
            let json = String(data: data, encoding: .utf8)
        else {
            return "{}"
        }
        return json
    }
}

// MARK: - CLI Options & Precedence Resolver

struct RuntimeOptions {
    var config: AppConfig
    var noLaunch: Bool = false
    var forceLaunch: Bool = false
    var stayOpen: Bool = false
    var daemonMode: Bool = false
    var registerLoginItem: Bool = false
    var unregisterLoginItem: Bool = false
    var smokeTest: Bool = false
    var customCoreDir: URL? = nil
    var showHelp: Bool = false

    var shouldLaunchAntigravity: Bool {
        if smokeTest { return false }
        if config.settingsMode { return false }
        if noLaunch { return false }
        if forceLaunch { return true }
        if config.demoMode { return false }
        return config.launchTarget.enabled
    }

    static let helpText = """
    Antigravity Hello — Native macOS Translucent Overlay & Launcher

    USAGE:
      AntigravityHello [options]

    OPTIONS:
      --name <name>         Custom user name (default: "abccd")
      --greeting <word>     Greeting word or "auto" for time-of-day (default: "hello")
      --separator <str>     Separator between greeting and name (default: ", ")
      --subtitle <text>     Optional minimalist subtitle or "auto" for offline quote
      --preset <style>      Animation style: hello | orbit | horizon (default: hello)
      --palette <name>      Color palette: google | monochrome | aurora | sunset
      --theme <mode>        Theme mode: auto | light | dark (default: auto)
      --sound               Enable offline crystalline Web Audio glass chime
      --settings            Open live visual Studio Settings panel (saves to config.json)
      --demo                Run safe live desktop translucent demo (does not disrupt Antigravity)
      --stay-open           Keep overlay interactive after completion (press R to replay, ESC to exit)
      --no-launch           Play animation without launching Antigravity
      --launch              Force launching Antigravity even when --demo is set
      --config <path>       Load explicit JSON config file
      --core-dir <path>     Override path to core/ web engine directory
      --daemon              Run silently in background companion mode
      --register-login-item Register native macOS Login Item (SMAppService) and exit
      --unregister-login-item Unregister native macOS Login Item and exit
      --smoke-test          Verify bridge:ready and exit cleanly with code 0
      -h, --help            Print this help message

    CONFIG PRECEDENCE (highest first):
      1. CLI flags
      2. --config <path>
      3. ~/.config/antigravity-hello/config.json
      4. <AppBundle>/Contents/Resources/config.json or <repo>/config.json
      5. Built-in defaults
    """
}

enum ConfigLoader {
    static func resolve(arguments: [String]) -> RuntimeOptions {
        var explicitConfigPath: String?
        var cliName: String?
        var cliGreeting: String?
        var cliSeparator: String?
        var cliSubtitle: String?
        var cliPreset: String?
        var cliPalette: String?
        var cliTheme: String?
        var cliSound: Bool?
        var cliSettings = false
        var cliDemo = false
        var cliNoLaunch = false
        var cliForceLaunch = false
        var cliStayOpen = false
        var cliDaemon = false
        var cliRegisterLoginItem = false
        var cliUnregisterLoginItem = false
        var cliSmokeTest = false
        var cliCoreDir: URL?
        var showHelp = false

        var i = 1
        while i < arguments.count {
            let arg = arguments[i]
            switch arg {
            case "--name":
                if i + 1 < arguments.count { cliName = arguments[i + 1]; i += 1 }
            case "--greeting":
                if i + 1 < arguments.count { cliGreeting = arguments[i + 1]; i += 1 }
            case "--separator":
                if i + 1 < arguments.count { cliSeparator = arguments[i + 1]; i += 1 }
            case "--subtitle":
                if i + 1 < arguments.count { cliSubtitle = arguments[i + 1]; i += 1 }
            case "--preset":
                if i + 1 < arguments.count { cliPreset = arguments[i + 1]; i += 1 }
            case "--palette":
                if i + 1 < arguments.count { cliPalette = arguments[i + 1]; i += 1 }
            case "--theme":
                if i + 1 < arguments.count { cliTheme = arguments[i + 1]; i += 1 }
            case "--sound":
                cliSound = true
            case "--no-sound":
                cliSound = false
            case "--settings":
                cliSettings = true
            case "--config":
                if i + 1 < arguments.count { explicitConfigPath = arguments[i + 1]; i += 1 }
            case "--core-dir":
                if i + 1 < arguments.count {
                    let expanded = (arguments[i + 1] as NSString).expandingTildeInPath
                    cliCoreDir = URL(fileURLWithPath: expanded, isDirectory: true)
                    i += 1
                }
            case "--demo":
                cliDemo = true
            case "--no-launch":
                cliNoLaunch = true
            case "--launch":
                cliForceLaunch = true
            case "--stay-open":
                cliStayOpen = true
            case "--daemon":
                cliDaemon = true
            case "--register-login-item":
                cliRegisterLoginItem = true
            case "--unregister-login-item":
                cliUnregisterLoginItem = true
            case "--smoke-test":
                cliSmokeTest = true
            case "-h", "--help":
                showHelp = true
            default:
                // Ignore macOS LaunchServices arguments like -psn_0_12345
                break
            }
            i += 1
        }

        // Layer 5: Built-in defaults
        var resolved = AppConfig.default

        // Layer 4: Bundled / project config files (lowest file priority)
        let candidateFilePaths = discoverProjectConfigPaths()
        for url in candidateFilePaths {
            mergeJSON(at: url, into: &resolved)
        }

        // Layer 3: User config (~/.config/antigravity-hello/config.json)
        let userConfigPath = ("~/.config/antigravity-hello/config.json" as NSString).expandingTildeInPath
        mergeJSON(at: URL(fileURLWithPath: userConfigPath), into: &resolved)

        // Layer 2: Explicit --config <path>
        if let explicit = explicitConfigPath {
            let expanded = (explicit as NSString).expandingTildeInPath
            mergeJSON(at: URL(fileURLWithPath: expanded), into: &resolved)
        }

        // Layer 1: CLI overrides (highest priority)
        if let name = cliName { resolved.userName = name }
        if let greeting = cliGreeting { resolved.greeting = greeting }
        if let separator = cliSeparator { resolved.separator = separator }
        if let subtitle = cliSubtitle { resolved.subtitle = subtitle }
        if let preset = cliPreset, ["hello", "orbit", "horizon"].contains(preset.lowercased()) {
            resolved.preset = preset.lowercased()
        }
        if let palette = cliPalette, ["google", "monochrome", "aurora", "sunset"].contains(palette.lowercased()) {
            resolved.palette = palette.lowercased()
        }
        if let theme = cliTheme, ["auto", "light", "dark"].contains(theme) {
            resolved.theme = theme
        }
        if let sound = cliSound { resolved.sound.enabled = sound }
        if cliDemo { resolved.demoMode = true }
        if !cliSmokeTest && !cliDaemon && NSEvent.modifierFlags.contains(.option) {
            cliSettings = true
        }
        if cliSettings {
            resolved.settingsMode = true
            resolved.demoMode = true
            cliStayOpen = true
        }

        return RuntimeOptions(
            config: resolved,
            noLaunch: cliNoLaunch,
            forceLaunch: cliForceLaunch,
            stayOpen: cliStayOpen,
            daemonMode: cliDaemon,
            registerLoginItem: cliRegisterLoginItem,
            unregisterLoginItem: cliUnregisterLoginItem,
            smokeTest: cliSmokeTest,
            customCoreDir: cliCoreDir,
            showHelp: showHelp
        )
    }

    private static func discoverProjectConfigPaths() -> [URL] {
        var urls: [URL] = []

        // Repo-level config.example.json & config.json when running from macos/build/
        if let repoRoot = locateRepoRoot() {
            urls.append(repoRoot.appendingPathComponent("config.example.json"))
            urls.append(repoRoot.appendingPathComponent("config.json"))
        }

        // App bundle Resources/config.example.json & Resources/config.json
        if let resourceURL = Bundle.main.resourceURL {
            urls.append(resourceURL.appendingPathComponent("config.example.json"))
            urls.append(resourceURL.appendingPathComponent("config.json"))
        }

        return urls
    }

    static func locateRepoRoot() -> URL? {
        let fm = FileManager.default
        var dir = Bundle.main.bundleURL.deletingLastPathComponent()
        for _ in 0..<6 {
            let coreIndex = dir.appendingPathComponent("core/index.html")
            let archDoc = dir.appendingPathComponent("ARCHITECTURE.md")
            if fm.fileExists(atPath: coreIndex.path) || fm.fileExists(atPath: archDoc.path) {
                return dir
            }
            let parent = dir.deletingLastPathComponent()
            if parent.path == dir.path { break }
            dir = parent
        }
        return nil
    }

    static func resolveCoreDirectory(override: URL?) -> URL? {
        let fm = FileManager.default

        if let override = override {
            let index = override.appendingPathComponent("index.html")
            if fm.fileExists(atPath: index.path) {
                return override.standardizedFileURL
            }
        }

        if let bundledCore = Bundle.main.resourceURL?.appendingPathComponent("core", isDirectory: true) {
            let index = bundledCore.appendingPathComponent("index.html")
            if fm.fileExists(atPath: index.path) {
                return bundledCore.standardizedFileURL
            }
        }

        if let repoRoot = locateRepoRoot() {
            let repoCore = repoRoot.appendingPathComponent("core", isDirectory: true)
            let index = repoCore.appendingPathComponent("index.html")
            if fm.fileExists(atPath: index.path) {
                return repoCore.standardizedFileURL
            }
        }

        return nil
    }

    private static func mergeJSON(at url: URL, into config: inout AppConfig) {
        guard FileManager.default.fileExists(atPath: url.path) else { return }
        do {
            let data = try Data(contentsOf: url)
            let partial = try JSONDecoder().decode(PartialAppConfig.self, from: data)
            config.merge(from: partial)
        } catch {
            fputs("[antigravity-hello] Warning: failed to parse config at \(url.path): \(error.localizedDescription)\n", stderr)
        }
    }
}

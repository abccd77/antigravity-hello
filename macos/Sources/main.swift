import AppKit
import Carbon
import Foundation
import ServiceManagement

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate, WebHostControllerDelegate {
    private var options: RuntimeOptions
    private var coreDirURL: URL?
    private var overlayWindow: OverlayWindow?
    private var webHost: WebHostController?
    private var cornerCompanion: CornerCompanionController?
    private var isCompanionActive = false
    private var keyMonitor: Any?
    private var appearanceObservation: NSKeyValueObservation?

    private var safetyRevealTimer: Timer?
    private var failsafeExitTimer: Timer?
    private var smokeTestTimeoutTimer: Timer?
    private var stage4BoundsPollTimer: Timer?
    private var stage4BoundsPollTicks = 0
    private var lastAlignedTargetRect: NSRect?

    private var hasReceivedBridgeReady = false
    private var hasLaunchedAntigravity = false
    private var stage4AnimationInFlight = false
    private var pendingExitAfterStage4 = false
    private var isExiting = false

    init(options: RuntimeOptions) {
        self.options = options
        super.init()
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        guard let coreDir = ConfigLoader.resolveCoreDirectory(override: options.customCoreDir) else {
            fputs("[antigravity-hello] Error: Could not locate core/index.html.\n", stderr)
            if options.shouldLaunchAntigravity {
                launchAntigravityAndExit(exitCode: 0)
            } else {
                exit(1)
            }
            return
        }
        self.coreDirURL = coreDir

        // Background daemon mode (--daemon or launched automatically via native macOS Login Item):
        // Stays quietly alive, shows the subtle corner button whenever Antigravity is frontmost,
        // and automatically plays the splash animation on every cold launch of official Antigravity!
        if options.daemonMode || Self.wasLaunchedAsLoginItem() {
            options.daemonMode = true
            for inst in otherRunningHelloInstances() {
                inst.terminate()
            }
            enterCornerCompanionMode(stayAliveAfterQuit: true)
            return
        }

        // Normal launcher mode (not --demo, not --settings, not --smoke-test, not --no-launch):
        // On macOS, ONLY play the splash animation on a true cold launch (after Antigravity was completely quit).
        let isNormalLauncher = !options.smokeTest && !options.config.demoMode && !options.config.settingsMode && !options.noLaunch
        if isNormalLauncher {
            let targetRunning = !AntigravityLauncher.runningTargetPIDs(target: options.config.launchTarget.macos).isEmpty
            let otherInstances = otherRunningHelloInstances()

            if targetRunning {
                // Antigravity is already running (not completely quit): skip splash, bring Antigravity to front.
                AntigravityLauncher.launch(config: options.config) { [weak self] _ in
                    guard let self else { return }
                    if !otherInstances.isEmpty {
                        self.terminate(code: 0)
                    } else {
                        self.enterCornerCompanionMode(stayAliveAfterQuit: false)
                    }
                }
                return
            } else if !otherInstances.isEmpty {
                // Daemon is already watching didLaunchApplicationNotification: simply launch official Antigravity
                // and let the daemon play the splash animation once cleanly (zero duplicate overlays!).
                AntigravityLauncher.launch(config: options.config) { [weak self] _ in
                    self?.terminate(code: 0)
                }
                return
            }
        }

        presentOverlaySession(coreDir: coreDir)
    }

    private static func wasLaunchedAsLoginItem() -> Bool {
        guard let event = NSAppleEventManager.shared().currentAppleEvent else {
            return false
        }
        return event.eventID == kAEOpenApplication
            && event.paramDescriptor(forKeyword: keyAEPropData)?.enumCodeValue == keyAELaunchedAsLogInItem
    }

    private func otherRunningHelloInstances() -> [NSRunningApplication] {
        let ownPID = ProcessInfo.processInfo.processIdentifier
        let bid = Bundle.main.bundleIdentifier ?? "io.antigravity-hello.launcher"
        return NSRunningApplication.runningApplications(withBundleIdentifier: bid)
            .filter { $0.processIdentifier != ownPID }
    }

    private func presentOverlaySession(coreDir: URL) {
        teardownOverlayOnly()
        isExiting = false
        hasReceivedBridgeReady = false
        stage4AnimationInFlight = false
        pendingExitAfterStage4 = false

        let resolvedBounds = WindowBoundsTracker.resolveInitialOverlayBounds(
            target: options.config.launchTarget.macos
        )

        if options.smokeTest {
            let r = resolvedBounds.rect
            print("[smoke-test] started core=\(coreDir.path) name=\(options.config.userName) demo=\(options.config.demoMode)")
            print("[smoke-test] windowRect=(\(Int(r.origin.x)), \(Int(r.origin.y)), \(Int(r.width)), \(Int(r.height))) source=\(resolvedBounds.source.rawValue)")
            fflush(stdout)
        }

        let window = OverlayWindow(
            config: options.config,
            initialFrame: resolvedBounds.rect,
            isFullscreen: resolvedBounds.isFullscreen,
            stayOpen: options.stayOpen
        )
        if options.smokeTest {
            print("[smoke-test] windowChrome=\(window.windowChromeDescription)")
            print("[smoke-test] blurBackend=\(window.activeBlurBackendDescription)")
            fflush(stdout)
        }
        let resolvedTheme = window.resolvedThemeName()
        let host = WebHostController(
            config: options.config,
            resolvedTheme: resolvedTheme,
            coreDirectoryURL: coreDir,
            windowCornerRadius: window.resolvedCornerRadius
        )
        host.delegate = self

        window.attachWebView(host.webView)
        self.overlayWindow = window
        self.webHost = host

        installKeyboardMonitor()
        observeSystemAppearanceIfNeeded()

        // Order window front while alphaValue == 0.0 (zero white flash).
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)

        host.loadCoreEngine()

        // 600ms safety reveal fallback if bridge:ready is delayed (ARCHITECTURE.md §6.1).
        safetyRevealTimer = Timer.scheduledTimer(withTimeInterval: 0.6, repeats: false) { [weak self] _ in
            Task { @MainActor in
                self?.overlayWindow?.revealIfNeeded()
            }
        }

        if options.smokeTest {
            smokeTestTimeoutTimer = Timer.scheduledTimer(withTimeInterval: 5.0, repeats: false) { [weak self] _ in
                Task { @MainActor in
                    guard let self, !self.hasReceivedBridgeReady else { return }
                    fputs("[smoke-test] FAIL: timed out waiting for bridge:ready\n", stderr)
                    self.terminate(code: 1)
                }
            }
        } else if !options.stayOpen && options.config.behavior.failsafeTimeoutMs > 0 {
            let timeoutSec = Double(options.config.behavior.failsafeTimeoutMs) / 1000.0
            failsafeExitTimer = Timer.scheduledTimer(withTimeInterval: timeoutSec, repeats: false) { [weak self] _ in
                Task { @MainActor in
                    guard let self, !self.isExiting else { return }
                    fputs("[antigravity-hello] Failsafe timeout reached; exiting cleanly.\n", stderr)
                    if self.options.shouldLaunchAntigravity && !self.hasLaunchedAntigravity {
                        self.launchAntigravityAndExit(exitCode: 0)
                    } else {
                        self.finishSplashOrDismiss(code: 0)
                    }
                }
            }
        }
    }

    private func teardownOverlayOnly() {
        safetyRevealTimer?.invalidate()
        safetyRevealTimer = nil
        failsafeExitTimer?.invalidate()
        failsafeExitTimer = nil
        smokeTestTimeoutTimer?.invalidate()
        smokeTestTimeoutTimer = nil
        stage4BoundsPollTimer?.invalidate()
        stage4BoundsPollTimer = nil
        if let monitor = keyMonitor {
            NSEvent.removeMonitor(monitor)
            keyMonitor = nil
        }
        appearanceObservation?.invalidate()
        appearanceObservation = nil
        webHost?.teardown()
        webHost = nil
        overlayWindow?.orderOut(nil)
        overlayWindow = nil
    }

    private func enterCornerCompanionMode(stayAliveAfterQuit: Bool) {
        teardownOverlayOnly()
        isCompanionActive = true

        if cornerCompanion == nil {
            let companion = CornerCompanionController(
                target: options.config.launchTarget.macos,
                stayAliveAfterQuit: stayAliveAfterQuit
            )
            companion.onOpenStudio = { [weak self] in
                self?.openStudioFromCornerButton()
            }
            companion.onAntigravityColdLaunched = { [weak self] in
                self?.playSplashForColdLaunchedAntigravity()
            }
            companion.onAntigravityTerminated = { [weak self] in
                self?.terminate(code: 0)
            }
            self.cornerCompanion = companion
            companion.start()
        } else {
            cornerCompanion?.setStudioOpen(false)
        }
    }

    private func playSplashForColdLaunchedAntigravity() {
        guard let coreDir = coreDirURL, overlayWindow == nil else { return }
        // Reload latest user config saved from Studio/CLI so theme changes take effect on cold launch!
        var fresh = ConfigLoader.resolve(arguments: [CommandLine.arguments.first ?? "AntigravityHello", "--no-launch"])
        fresh.customCoreDir = options.customCoreDir
        fresh.daemonMode = options.daemonMode
        self.options = fresh
        self.hasLaunchedAntigravity = true // Already launched by macOS/user!
        cornerCompanion?.setStudioOpen(true)
        presentOverlaySession(coreDir: coreDir)
        startStage4WindowAlignmentPolling()
    }

    private func openStudioFromCornerButton() {
        guard let coreDir = coreDirURL else { return }
        // Reload fresh user config so Studio always reflects latest saved settings.
        var fresh = ConfigLoader.resolve(arguments: [CommandLine.arguments.first ?? "AntigravityHello", "--settings"])
        fresh.customCoreDir = options.customCoreDir
        fresh.daemonMode = options.daemonMode
        self.options = fresh
        cornerCompanion?.setStudioOpen(true)
        presentOverlaySession(coreDir: coreDir)
    }

    private func finishSplashOrDismiss(code: Int32) {
        if isCompanionActive {
            // Closing Studio or finishing cold-launch splash in daemon/companion mode:
            // return cleanly to Antigravity + corner button (freeing WebKit RAM).
            if let window = overlayWindow {
                window.fadeOutAndClose(duration: 0.16) { [weak self] in
                    self?.teardownOverlayOnly()
                    self?.cornerCompanion?.setStudioOpen(false)
                }
            } else {
                teardownOverlayOnly()
                cornerCompanion?.setStudioOpen(false)
            }
            return
        }

        // Normal launcher finished cold-launch splash: transition smoothly into the corner companion button!
        let shouldStayAsCompanion = code == 0 && !options.smokeTest && !options.config.demoMode && !options.config.settingsMode && !options.noLaunch
        if shouldStayAsCompanion {
            enterCornerCompanionMode(stayAliveAfterQuit: false)
        } else {
            dismissAndExit(code: code)
        }
    }

    func applicationWillTerminate(_ notification: Notification) {
        cleanup()
    }

    private func cleanup() {
        teardownOverlayOnly()
        cornerCompanion?.stop()
        cornerCompanion = nil
    }

    private func installKeyboardMonitor() {
        keyMonitor = NSEvent.addLocalMonitorForEvents(matching: [.keyDown, .leftMouseDown]) { [weak self] event in
            guard let self else { return event }

            if event.type == .leftMouseDown {
                if self.options.config.behavior.allowClickToSkip {
                    self.handleUserDismiss(reason: "click")
                    return nil
                }
                return event
            }

            // KeyDown handling (don't intercept typing keys while interactive Studio Settings is open)
            if self.options.config.settingsMode {
                if event.keyCode == 53 { // Escape
                    self.handleUserDismiss(reason: "esc")
                    return nil
                }
                return event
            }

            // Cmd + Comma (standard macOS Settings shortcut) opens live Studio Settings anytime
            if event.keyCode == 43 && event.modifierFlags.contains(.command) {
                self.enterStudioSettingsMode(notifyWeb: true)
                return nil
            }

            switch event.keyCode {
            case 53: // Escape
                if self.options.config.behavior.allowEscToCancel || self.options.config.demoMode || self.options.stayOpen {
                    self.handleUserDismiss(reason: "esc")
                    return nil
                }
            case 15: // R key (instant replay in demo or stay-open mode)
                if (self.options.config.demoMode || self.options.stayOpen) &&
                    event.modifierFlags.intersection([.command, .control, .option]).isEmpty {
                    self.triggerReplay()
                    return nil
                }
            case 49: // Space (pause/resume in demo or stay-open mode)
                if self.options.config.demoMode || self.options.stayOpen {
                    self.webHost?.togglePause()
                    return nil
                }
            default:
                break
            }
            return event
        }
    }

    private func observeSystemAppearanceIfNeeded() {
        guard options.config.theme.lowercased() == "auto" else { return }
        appearanceObservation = NSApp.observe(\.effectiveAppearance, options: [.new]) { [weak self] _, _ in
            Task { @MainActor in
                guard let self, let window = self.overlayWindow else { return }
                window.syncFrostTheme()
                let resolved = window.resolvedThemeName()
                self.webHost?.sendNativeEvent(type: "native:theme-changed", payload: ["theme": resolved])
            }
        }
    }

    private func triggerReplay() {
        overlayWindow?.resetForReplay()
        webHost?.sendNativeEvent(type: "native:replay")
    }

    private func enterStudioSettingsMode(notifyWeb: Bool) {
        failsafeExitTimer?.invalidate()
        failsafeExitTimer = nil
        options.config.settingsMode = true
        options.config.demoMode = true
        options.stayOpen = true
        options.noLaunch = true
        overlayWindow?.enableStayOpenMode()
        if notifyWeb {
            webHost?.sendNativeEvent(type: "native:open-settings")
        }
    }

    private func handleUserDismiss(reason: String) {
        webHost?.sendNativeEvent(type: "native:dismiss", payload: ["reason": reason])
        finishSplashOrDismiss(code: 0)
    }

    /// Merges Studio Settings JSON safely into `~/.config/antigravity-hello/config.json`
    /// while preserving existing launchTarget/glass/behavior fields.
    private func saveUserConfigFromStudio(jsonString: String) {
        let dirPath = ("~/.config/antigravity-hello" as NSString).expandingTildeInPath
        let fileURL = URL(fileURLWithPath: dirPath, isDirectory: true).appendingPathComponent("config.json")
        do {
            try FileManager.default.createDirectory(atPath: dirPath, withIntermediateDirectories: true)
            var existing: [String: Any] = [:]
            if let existingData = try? Data(contentsOf: fileURL),
               let obj = try? JSONSerialization.jsonObject(with: existingData) as? [String: Any] {
                existing = obj
            }
            if let incomingData = jsonString.data(using: .utf8),
               let incoming = try? JSONSerialization.jsonObject(with: incomingData) as? [String: Any] {
                for (k, v) in incoming {
                    existing[k] = v
                }
            }
            let outData = try JSONSerialization.data(withJSONObject: existing, options: [.prettyPrinted, .sortedKeys])
            try outData.write(to: fileURL, options: [.atomic])
            webHost?.sendNativeEvent(type: "native:config-saved", payload: ["path": fileURL.path])
        } catch {
            fputs("[antigravity-hello] Warning: failed to save Studio config: \(error.localizedDescription)\n", stderr)
        }
    }

    // MARK: - WebHostControllerDelegate

    func webHostDidReceiveMessage(_ message: BridgeMessage) {
        if options.smokeTest {
            var details = "[smoke-test] event=\(message.type)"
            if let stage = message.stage { details += " stage=\(stage)" }
            if let text = message.payload["text"]?.stringValue { details += " text=\"\(text)\"" }
            if let version = message.payload["version"]?.stringValue { details += " version=\(version)" }
            print(details)
            fflush(stdout)
        }

        switch message.type {
        case "bridge:ready":
            hasReceivedBridgeReady = true
            if !options.config.autoStart {
                safetyRevealTimer?.invalidate()
                overlayWindow?.revealIfNeeded()
            }

            if options.smokeTest {
                smokeTestTimeoutTimer?.invalidate()
                // Allow a brief moment to verify initial stage:desktop-blur fires cleanly, then exit 0.
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.65) { [weak self] in
                    guard let self else { return }
                    if let desc = self.overlayWindow?.activeBlurBackendDescription {
                        print("[smoke-test] postBlurBackend=\(desc)")
                    }
                    print("[smoke-test] PASS")
                    fflush(stdout)
                    self.terminate(code: 0)
                }
            }

        case "stage:desktop-blur":
            safetyRevealTimer?.invalidate()
            let durationMs = message.payload["durationMs"]?.intValue ?? options.config.timings.desktopBlurMs
            let targetOpacity = message.payload["targetOpacity"]?.doubleValue ?? options.config.glass.backdropOpacity
            overlayWindow?.animateDesktopBlur(durationMs: durationMs, targetOpacity: targetOpacity)

        case "stage:writing", "stage:morphing", "stage:logo-hold":
            // Hold steady real-time frosted blur over the live desktop.
            overlayWindow?.revealIfNeeded()

        case "stage:enter-antigravity":
            let durationMs = message.payload["durationMs"]?.intValue ?? options.config.timings.enterAntigravityMs
            let enterOpacity = message.payload["targetOpacity"]?.doubleValue ?? options.config.glass.enterBackdropOpacity
            handleEnterAntigravity(durationMs: durationMs, enterOpacity: enterOpacity)

        case "stage:complete":
            if options.smokeTest {
                print("[smoke-test] PASS (stage:complete)")
                fflush(stdout)
                terminate(code: 0)
            } else if !options.stayOpen {
                if stage4AnimationInFlight {
                    pendingExitAfterStage4 = true
                } else {
                    finishSplashOrDismiss(code: 0)
                }
            }

        case "ui:backdrop":
            if let opacity = message.payload["opacity"]?.doubleValue {
                overlayWindow?.setBackdropOpacity(opacity)
            }

        case "ui:dismiss":
            finishSplashOrDismiss(code: 0)

        case "ui:save-config":
            if let jsonStr = message.payload["configJson"]?.stringValue {
                saveUserConfigFromStudio(jsonString: jsonStr)
            }

        case "ui:open-settings":
            enterStudioSettingsMode(notifyWeb: false)

        case "ui:theme-preview":
            if let theme = message.payload["theme"]?.stringValue {
                options.config.theme = theme
                overlayWindow?.applyThemeAppearance(theme)
            }

        case "ui:error":
            let msg = message.payload["message"]?.stringValue ?? "Unknown web engine error"
            fputs("[antigravity-hello] Web engine error: \(msg)\n", stderr)
            if options.smokeTest {
                terminate(code: 1)
            } else if options.shouldLaunchAntigravity && !hasLaunchedAntigravity {
                launchAntigravityAndExit(exitCode: 0)
            } else {
                dismissAndExit(code: 1)
            }

        default:
            break
        }
    }

    func webHostDidFailLoad(error: String) {
        fputs("[antigravity-hello] WKWebView load error: \(error)\n", stderr)
        if options.smokeTest {
            terminate(code: 1)
        } else if options.shouldLaunchAntigravity && !hasLaunchedAntigravity {
            launchAntigravityAndExit(exitCode: 0)
        } else {
            dismissAndExit(code: 1)
        }
    }

    // MARK: - Stage 4 Translucent Handoff

    private func handleEnterAntigravity(durationMs: Int, enterOpacity: Double) {
        guard let window = overlayWindow else { return }
        stage4AnimationInFlight = true
        pendingExitAfterStage4 = false

        if options.shouldLaunchAntigravity && !hasLaunchedAntigravity {
            hasLaunchedAntigravity = true
            AntigravityLauncher.launch(config: options.config) { [weak self] result in
                guard let self else { return }
                self.webHost?.sendNativeEvent(
                    type: "native:antigravity-launched",
                    payload: [
                        "alreadyRunning": result.alreadyRunning,
                        "demoMode": self.options.config.demoMode
                    ]
                )
            }
            startStage4WindowAlignmentPolling()
        } else {
            webHost?.sendNativeEvent(
                type: "native:antigravity-launched",
                payload: [
                    "alreadyRunning": false,
                    "demoMode": options.config.demoMode
                ]
            )
        }

        window.animateEnterAntigravity(durationMs: durationMs, enterOpacity: enterOpacity) { [weak self] in
            guard let self else { return }
            self.stage4AnimationInFlight = false
            if self.pendingExitAfterStage4 && !self.options.stayOpen {
                self.finishSplashOrDismiss(code: 0)
            }
        }
    }

    /// Briefly polls read-only `CGWindowListCopyWindowInfo` (every 50ms up to 1.5s) after
    /// launching/activating official Antigravity so the rounded frosted overlay pixel-aligns
    /// onto Antigravity's real window if its bounds differ by >4pt, and persists the rect.
    private func startStage4WindowAlignmentPolling() {
        stage4BoundsPollTimer?.invalidate()
        stage4BoundsPollTicks = 0
        lastAlignedTargetRect = overlayWindow?.frame

        let maxTicks = 30 // 30 * 50ms = 1.5s
        stage4BoundsPollTimer = Timer.scheduledTimer(withTimeInterval: 0.05, repeats: true) { [weak self] timer in
            Task { @MainActor in
                guard let self, !self.isExiting, let window = self.overlayWindow else {
                    timer.invalidate()
                    return
                }

                self.stage4BoundsPollTicks += 1
                if let liveRect = WindowBoundsTracker.detectLiveAntigravityWindowRect(
                    target: self.options.config.launchTarget.macos
                ) {
                    WindowBoundsTracker.saveWindowRect(liveRect)
                    let referenceRect = self.lastAlignedTargetRect ?? window.frame
                    if WindowBoundsTracker.framesDifferSignificantly(liveRect, referenceRect, threshold: 4.0) {
                        self.lastAlignedTargetRect = liveRect
                        window.animateToWindowFrame(liveRect, duration: 0.25)
                    }
                }

                if self.stage4BoundsPollTicks >= maxTicks {
                    timer.invalidate()
                    self.stage4BoundsPollTimer = nil
                }
            }
        }
    }

    private func launchAntigravityAndExit(exitCode: Int32) {
        hasLaunchedAntigravity = true
        AntigravityLauncher.launch(config: options.config) { [weak self] _ in
            self?.dismissAndExit(code: exitCode)
        }
    }

    private func dismissAndExit(code: Int32) {
        guard !isExiting else { return }
        isExiting = true

        if let window = overlayWindow {
            window.fadeOutAndClose(duration: 0.18) { [weak self] in
                self?.terminate(code: code)
            }
        } else {
            terminate(code: code)
        }
    }

    private func terminate(code: Int32) {
        cleanup()
        if code == 0 {
            NSApp.terminate(nil)
        } else {
            exit(code)
        }
    }
}

// MARK: - Program Entry Point

@MainActor
func runMain() {
    let options = ConfigLoader.resolve(arguments: CommandLine.arguments)
    if options.showHelp {
        print(RuntimeOptions.helpText)
        exit(0)
    }

    if options.registerLoginItem {
        do {
            try SMAppService.mainApp.register()
            print("[antigravity-hello] Registered native macOS Login Item (status=\(SMAppService.mainApp.status.rawValue)).")
            exit(0)
        } catch {
            fputs("[antigravity-hello] Warning: Failed to register native Login Item: \(error.localizedDescription)\n", stderr)
            exit(1)
        }
    }

    if options.unregisterLoginItem {
        do {
            try SMAppService.mainApp.unregister()
            print("[antigravity-hello] Unregistered native macOS Login Item.")
            exit(0)
        } catch {
            // Ignore already-unregistered errors cleanly
            print("[antigravity-hello] Login Item unregister skipped: \(error.localizedDescription)")
            exit(0)
        }
    }

    let app = NSApplication.shared
    // Accessory policy: no Dock icon or menu bar flash during splash overlay.
    app.setActivationPolicy(.accessory)

    let delegate = AppDelegate(options: options)
    app.delegate = delegate
    app.run()
}

MainActor.assumeIsolated {
    runMain()
}

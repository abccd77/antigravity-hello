import AppKit
import CoreGraphics
import QuartzCore

// MARK: - Minimalist Luxury Satin Frosted Glass Surface

/// Whisper-clean architectural satin glass veil layered inside the rounded window on top
/// of native macOS `.fullScreenUI` behind-window blur (`NSVisualEffectView` + `maskImage`).
///
/// Keeps the frosted surface creamy, calm, and minimalist (zero muddy haze, zero noisy static):
/// pure obsidian/porcelain satin tint, delicate radial gallery vignette, and ultra-delicate
/// 1.6% fine silk micro-frost texture.
@MainActor
private final class MinimalistSatinGlassView: NSView {
    private let satinTintLayer = CALayer()
    private let vignetteLayer = CAGradientLayer()
    private let silkGrainLayer = CALayer()

    private static let cachedSilkGrainColor: NSColor? = {
        guard let image = makeProceduralSilkGrainImage(size: 128) else { return nil }
        return NSColor(patternImage: image)
    }()

    override init(frame frameRect: NSRect) {
        super.init(frame: frameRect)
        wantsLayer = true
        layer?.backgroundColor = NSColor.clear.cgColor

        vignetteLayer.type = .radial
        vignetteLayer.startPoint = CGPoint(x: 0.5, y: 0.5)
        vignetteLayer.endPoint = CGPoint(x: 1.08, y: 1.08)
        vignetteLayer.locations = [0.0, 0.58, 1.0]

        layer?.addSublayer(satinTintLayer)
        layer?.addSublayer(vignetteLayer)
        layer?.addSublayer(silkGrainLayer)

        if let grainColor = Self.cachedSilkGrainColor {
            silkGrainLayer.backgroundColor = grainColor.cgColor
        }
        applyTheme(isDark: true)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    override func hitTest(_ point: NSPoint) -> NSView? {
        nil
    }

    override func layout() {
        super.layout()
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        satinTintLayer.frame = bounds
        vignetteLayer.frame = bounds
        silkGrainLayer.frame = bounds
        CATransaction.commit()
    }

    func applyTheme(isDark: Bool) {
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        if isDark {
            // Solid Antigravity dark interior surface (#13151B) so desktop never bleeds through.
            satinTintLayer.backgroundColor = NSColor(
                calibratedRed: 19.0 / 255.0,
                green: 21.0 / 255.0,
                blue: 27.0 / 255.0,
                alpha: 1.0
            ).cgColor
            vignetteLayer.colors = [
                NSColor(calibratedWhite: 1.0, alpha: 0.024).cgColor,
                NSColor(calibratedRed: 0.05, green: 0.06, blue: 0.09, alpha: 0.0).cgColor,
                NSColor(calibratedRed: 0.025, green: 0.032, blue: 0.055, alpha: 0.16).cgColor
            ]
            // Ultra-delicate 1.4% fine silk matte micro-grain (never dirty static).
            silkGrainLayer.opacity = 0.014
        } else {
            // Solid Antigravity light interior surface (#F6F8FC) so desktop never bleeds through.
            satinTintLayer.backgroundColor = NSColor(
                calibratedRed: 246.0 / 255.0,
                green: 248.0 / 255.0,
                blue: 252.0 / 255.0,
                alpha: 1.0
            ).cgColor
            vignetteLayer.colors = [
                NSColor(calibratedWhite: 1.0, alpha: 0.08).cgColor,
                NSColor(calibratedWhite: 1.0, alpha: 0.0).cgColor,
                NSColor(calibratedRed: 0.80, green: 0.84, blue: 0.91, alpha: 0.08).cgColor
            ]
            silkGrainLayer.opacity = 0.011
        }
        CATransaction.commit()
    }

    /// Generates a 100% local, zero-dependency 128x128 fine silk micro-grain tile.
    private static func makeProceduralSilkGrainImage(size: Int) -> NSImage? {
        let byteCount = size * size * 4
        var pixels = [UInt8](repeating: 0, count: byteCount)

        var seed: UInt32 = 0x51A7F3C9
        var offset = 0
        while offset < byteCount {
            seed = seed &+ 0x6D2B79F5
            var t = (seed ^ (seed >> 15)) &* (1 | seed)
            t = (t &+ ((t ^ (t >> 7)) &* (61 | t))) ^ t
            let v = UInt8((t ^ (t >> 14)) & 0xFF)
            pixels[offset] = v
            pixels[offset + 1] = v
            pixels[offset + 2] = v
            pixels[offset + 3] = 255
            offset += 4
        }

        let colorSpace = CGColorSpaceCreateDeviceRGB()
        let bitmapInfo = CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue)
        guard let cgImage = pixels.withUnsafeMutableBytes({ rawBuffer -> CGImage? in
            guard let baseAddress = rawBuffer.baseAddress else { return nil }
            guard let ctx = CGContext(
                data: baseAddress,
                width: size,
                height: size,
                bitsPerComponent: 8,
                bytesPerRow: size * 4,
                space: colorSpace,
                bitmapInfo: bitmapInfo.rawValue
            ) else {
                return nil
            }
            return ctx.makeImage()
        }) else {
            return nil
        }

        return NSImage(cgImage: cgImage, size: NSSize(width: size, height: size))
    }
}

// MARK: - 0.75pt Translucent Hairline Specular Glass Rim Border

@MainActor
private final class GlassRimBorderView: NSView {
    private let cornerRadius: CGFloat
    private let rimLayer = CALayer()
    private let topHighlightLayer = CAGradientLayer()
    private let topHighlightMask = CALayer()

    init(frame frameRect: NSRect, cornerRadius: CGFloat) {
        self.cornerRadius = cornerRadius
        super.init(frame: frameRect)
        wantsLayer = true
        layer?.backgroundColor = NSColor.clear.cgColor

        // Continuous squircle border matching macOS 26 NSThemeFrame's exact corner curvature.
        rimLayer.backgroundColor = NSColor.clear.cgColor
        rimLayer.cornerRadius = cornerRadius
        rimLayer.cornerCurve = .continuous
        rimLayer.borderWidth = 0.75
        layer?.addSublayer(rimLayer)

        // Whisper-delicate top-edge specular catch along the exact continuous glass bezel.
        topHighlightLayer.startPoint = CGPoint(x: 0.5, y: 1.0)
        topHighlightLayer.endPoint = CGPoint(x: 0.5, y: 0.0)
        topHighlightLayer.locations = [0.0, 0.18, 1.0]
        topHighlightMask.backgroundColor = NSColor.clear.cgColor
        topHighlightMask.cornerRadius = cornerRadius
        topHighlightMask.cornerCurve = .continuous
        topHighlightMask.borderWidth = 0.9
        topHighlightMask.borderColor = NSColor.white.cgColor
        topHighlightLayer.mask = topHighlightMask
        layer?.addSublayer(topHighlightLayer)

        applyTheme(isDark: true)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    override func hitTest(_ point: NSPoint) -> NSView? {
        nil
    }

    override func layout() {
        super.layout()
        CATransaction.begin()
        CATransaction.setDisableActions(true)

        rimLayer.frame = bounds
        topHighlightLayer.frame = bounds
        topHighlightMask.frame = bounds

        CATransaction.commit()
    }

    func applyTheme(isDark: Bool) {
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        if isDark {
            rimLayer.borderColor = NSColor(calibratedWhite: 1.0, alpha: 0.13).cgColor
            topHighlightLayer.colors = [
                NSColor(calibratedWhite: 1.0, alpha: 0.28).cgColor,
                NSColor(calibratedWhite: 1.0, alpha: 0.04).cgColor,
                NSColor(calibratedWhite: 1.0, alpha: 0.0).cgColor
            ]
        } else {
            rimLayer.borderColor = NSColor(calibratedWhite: 1.0, alpha: 0.58).cgColor
            topHighlightLayer.colors = [
                NSColor(calibratedWhite: 1.0, alpha: 0.82).cgColor,
                NSColor(calibratedWhite: 1.0, alpha: 0.14).cgColor,
                NSColor(calibratedWhite: 1.0, alpha: 0.0).cgColor
            ]
        }
        CATransaction.commit()
    }
}

// MARK: - Window-Scoped 100% Rounded Native Frosted Glass Overlay Window

@MainActor
final class OverlayWindow: NSWindow {
    static let defaultCornerRadius: CGFloat = 16.0

    private(set) var resolvedCornerRadius: CGFloat = OverlayWindow.defaultCornerRadius
    private let isFullscreen: Bool
    private let visualEffectView: NSVisualEffectView
    private let satinGlassView: MinimalistSatinGlassView
    private let webContainerView: NSView
    private var glassRimView: GlassRimBorderView!
    private let config: AppConfig
    private var stayOpen: Bool
    private var hintPill: NSVisualEffectView?

    private var transitionTimer: Timer?
    private var hasRevealedWindow = false
    private var isInDesktopBlurFade = false
    private var isInStage4Transition = false
    private var isDismissing = false

    override var canBecomeKey: Bool { !ignoresMouseEvents }
    override var canBecomeMain: Bool { !ignoresMouseEvents }

    /// Preserve exact Antigravity window coordinates even if Antigravity sits near a screen edge.
    override func constrainFrameRect(_ frameRect: NSRect, to screen: NSScreen?) -> NSRect {
        frameRect
    }

    var activeBlurBackendDescription: String {
        "nsvisualeffect-masked(material=fullScreenUI,alpha=\(String(format: "%.2f", visualEffectView.alphaValue)),maskRadius=\(resolvedCornerRadius))"
    }

    var windowChromeDescription: String {
        let frameView = contentView?.superview
        let frameViewName = frameView.map { String(describing: type(of: $0)) } ?? "none"
        let hasCornerMask: Bool = {
            guard let tf = frameView else { return false }
            let sel = NSSelectorFromString("_cornerMask")
            guard tf.responds(to: sel) else { return false }
            typealias Fn = @convention(c) (AnyObject, Selector) -> AnyObject?
            return unsafeBitCast(tf.method(for: sel), to: Fn.self)(tf, sel) != nil
        }()
        let titlebarHidden = frameView?.subviews
            .filter { String(describing: type(of: $0)).contains("Titlebar") }
            .allSatisfy { $0.isHidden } ?? true
        return "frameView=\(frameViewName) cornerRadius=\(resolvedCornerRadius) hasCornerMask=\(hasCornerMask) titlebarHidden=\(titlebarHidden)"
    }

    init(config: AppConfig, initialFrame: NSRect, isFullscreen: Bool = false, stayOpen: Bool) {
        self.config = config
        self.isFullscreen = isFullscreen
        self.stayOpen = stayOpen

        let contentBounds = NSRect(origin: .zero, size: initialFrame.size)
        self.visualEffectView = NSVisualEffectView(frame: contentBounds)
        self.satinGlassView = MinimalistSatinGlassView(frame: contentBounds)
        self.webContainerView = NSView(frame: contentBounds)

        // Fullscreen uses a true edge-to-edge `.borderless` window above menu bar & dock;
        // Windowed mode uses native `[.titled, .fullSizeContentView]` matching macOS rounded chrome.
        let styleMask: NSWindow.StyleMask = isFullscreen ? [.borderless] : [.titled, .fullSizeContentView]
        super.init(
            contentRect: initialFrame,
            styleMask: styleMask,
            backing: .buffered,
            defer: false
        )

        configureWindow(frame: initialFrame)
        self.resolvedCornerRadius = isFullscreen ? 0.0 : detectSystemThemeFrameCornerRadius()
        self.glassRimView = GlassRimBorderView(frame: contentBounds, cornerRadius: self.resolvedCornerRadius)
        self.glassRimView.isHidden = isFullscreen
        configureViewHierarchy()
        if !isFullscreen {
            hideNativeTitlebarChrome()
        }
        applyThemeAppearance(config.theme)
    }

    deinit {
        transitionTimer?.invalidate()
    }

    private func detectSystemThemeFrameCornerRadius() -> CGFloat {
        guard let themeFrame = contentView?.superview else {
            return Self.defaultCornerRadius
        }
        for selectorName in ["cornerRadius", "_cornerRadius"] {
            let sel = NSSelectorFromString(selectorName)
            if themeFrame.responds(to: sel) {
                typealias Fn = @convention(c) (AnyObject, Selector) -> CGFloat
                let radius = unsafeBitCast(themeFrame.method(for: sel), to: Fn.self)(themeFrame, sel)
                if radius.isFinite && radius >= 6.0 && radius <= 40.0 {
                    return radius
                }
            }
        }
        return Self.defaultCornerRadius
    }

    private func hideNativeTitlebarChrome() {
        standardWindowButton(.closeButton)?.isHidden = true
        standardWindowButton(.miniaturizeButton)?.isHidden = true
        standardWindowButton(.zoomButton)?.isHidden = true
        if let themeFrame = contentView?.superview {
            for subview in themeFrame.subviews where String(describing: type(of: subview)).contains("Titlebar") {
                subview.isHidden = true
            }
        }
    }

    private func configureWindow(frame targetFrame: NSRect) {
        title = ""
        titleVisibility = .hidden
        titlebarAppearsTransparent = true
        titlebarSeparatorStyle = .none
        isMovable = false
        isMovableByWindowBackground = false
        setFrame(targetFrame, display: false)
        isOpaque = false
        backgroundColor = .clear
        hasShadow = !isFullscreen
        isReleasedWhenClosed = false
        ignoresMouseEvents = false
        hidesOnDeactivate = false

        // Float above menu bar & fullscreen spaces when fullscreen; above activating windows when windowed.
        level = isFullscreen ? .screenSaver : .statusBar
        collectionBehavior = [
            .canJoinAllSpaces,
            .fullScreenAuxiliary,
            .stationary,
            .ignoresCycle
        ]

        // Zero-flash guarantee: start invisible until stage:desktop-blur / bridge:ready arrives.
        alphaValue = 0.0
    }

    private func configureViewHierarchy() {
        let bounds = NSRect(origin: .zero, size: frame.size)
        let rootView = NSView(frame: bounds)
        rootView.wantsLayer = true
        rootView.layer?.backgroundColor = NSColor.clear.cgColor
        rootView.layer?.cornerRadius = resolvedCornerRadius
        rootView.layer?.cornerCurve = .continuous
        rootView.layer?.masksToBounds = true
        rootView.autoresizingMask = [.width, .height]

        // Layer 2a: 100% rounded-masked native macOS behind-window blur (`.fullScreenUI`).
        // CRITICAL: Keep alphaValue == 1.0 throughout Stages 1-3 so ZERO sharp pixels bleed through,
        // and apply explicit anti-aliased rounded `maskImage` so ALL 4 corners are strictly rounded!
        visualEffectView.frame = bounds
        visualEffectView.autoresizingMask = [.width, .height]
        visualEffectView.blendingMode = .behindWindow
        visualEffectView.state = .active
        visualEffectView.material = .fullScreenUI
        visualEffectView.isEmphasized = false
        visualEffectView.wantsLayer = true
        visualEffectView.layer?.cornerRadius = resolvedCornerRadius
        visualEffectView.layer?.cornerCurve = .continuous
        visualEffectView.layer?.masksToBounds = true
        visualEffectView.maskImage = resolvedCornerRadius > 0.5 ? Self.makeRoundedMaskImage(cornerRadius: resolvedCornerRadius) : nil
        visualEffectView.alphaValue = 1.0

        // Layer 2b: Whisper-clean minimalist satin glaze + radial gallery vignette + 1.6% silk grain.
        satinGlassView.frame = bounds
        satinGlassView.autoresizingMask = [.width, .height]
        satinGlassView.alphaValue = 1.0

        // Layer 3: Transparent container hosting WKWebView (core/ minimalist architectural glass engine).
        webContainerView.frame = bounds
        webContainerView.autoresizingMask = [.width, .height]
        webContainerView.wantsLayer = true
        webContainerView.layer?.backgroundColor = NSColor.clear.cgColor

        // Layer 4: Crisp 0.75pt translucent hairline specular glass rim matching native NSThemeFrame radius.
        glassRimView.frame = bounds
        glassRimView.autoresizingMask = [.width, .height]
        glassRimView.alphaValue = 1.0

        rootView.addSubview(visualEffectView)
        rootView.addSubview(satinGlassView)
        rootView.addSubview(webContainerView)
        rootView.addSubview(glassRimView)

        if stayOpen {
            let pill = buildStayOpenHintPill()
            rootView.addSubview(pill)
            NSLayoutConstraint.activate([
                pill.centerXAnchor.constraint(equalTo: rootView.centerXAnchor),
                pill.bottomAnchor.constraint(equalTo: rootView.bottomAnchor, constant: -28)
            ])
            self.hintPill = pill
        }

        contentView = rootView
        invalidateShadow()
    }

    /// Generates an anti-aliased stretchable rounded-rect mask image matching `cornerRadius`
    /// so WindowServer strictly clips behind-window blur and drop shadow at all 4 corners.
    private static func makeRoundedMaskImage(cornerRadius: CGFloat) -> NSImage {
        let edge = cornerRadius * 2.0 + 4.0
        let size = NSSize(width: edge, height: edge)
        let image = NSImage(size: size, flipped: false) { rect in
            NSGraphicsContext.current?.shouldAntialias = true
            NSColor.black.setFill()
            NSBezierPath(roundedRect: rect, xRadius: cornerRadius, yRadius: cornerRadius).fill()
            return true
        }
        image.capInsets = NSEdgeInsets(
            top: cornerRadius + 1.0,
            left: cornerRadius + 1.0,
            bottom: cornerRadius + 1.0,
            right: cornerRadius + 1.0
        )
        image.resizingMode = .stretch
        return image
    }

    private func buildStayOpenHintPill() -> NSVisualEffectView {
        let pill = NSVisualEffectView()
        pill.translatesAutoresizingMaskIntoConstraints = false
        pill.blendingMode = .withinWindow
        pill.material = .hudWindow
        pill.state = .active
        pill.wantsLayer = true
        pill.layer?.cornerRadius = 16
        pill.layer?.cornerCurve = .continuous
        pill.layer?.masksToBounds = true
        pill.alphaValue = 0.0

        let label = NSTextField(labelWithString: "Demo Mode  ·  Press R to Replay  ·  ESC to Dismiss")
        label.translatesAutoresizingMaskIntoConstraints = false
        label.font = NSFont.systemFont(ofSize: 12, weight: .medium)
        label.textColor = NSColor.labelColor.withAlphaComponent(0.88)

        pill.addSubview(label)
        NSLayoutConstraint.activate([
            label.leadingAnchor.constraint(equalTo: pill.leadingAnchor, constant: 16),
            label.trailingAnchor.constraint(equalTo: pill.trailingAnchor, constant: -16),
            label.topAnchor.constraint(equalTo: pill.topAnchor, constant: 7),
            label.bottomAnchor.constraint(equalTo: pill.bottomAnchor, constant: -7)
        ])
        return pill
    }

    private func stopTransitionTimer() {
        transitionTimer?.invalidate()
        transitionTimer = nil
    }

    private func startTransitionAnimation(
        duration: TimeInterval,
        tick: @escaping @MainActor (Double) -> Void,
        completion: (@MainActor () -> Void)? = nil
    ) {
        stopTransitionTimer()
        let safeDuration = max(0.05, duration)
        let startTime = CACurrentMediaTime()

        tick(0.0)

        let timer = Timer(timeInterval: 1.0 / 60.0, repeats: true) { [weak self] t in
            Task { @MainActor in
                guard let self else {
                    t.invalidate()
                    return
                }
                let elapsed = CACurrentMediaTime() - startTime
                let progress = min(1.0, max(0.0, elapsed / safeDuration))
                tick(progress)
                if progress >= 1.0 {
                    t.invalidate()
                    if self.transitionTimer === t {
                        self.transitionTimer = nil
                    }
                    completion?()
                }
            }
        }
        RunLoop.main.add(timer, forMode: .common)
        transitionTimer = timer
    }

    /// Apple ease-out curve approximating `cubic-bezier(0.22, 1, 0.36, 1)`.
    private static func easeOutExpoSoft(_ t: Double) -> Double {
        let clamped = min(1.0, max(0.0, t))
        return 1.0 - pow(1.0 - clamped, 3.2)
    }

    private static func easeInOutSine(_ t: Double) -> Double {
        let clamped = min(1.0, max(0.0, t))
        return -(cos(.pi * clamped) - 1.0) * 0.5
    }

    func applyThemeAppearance(_ theme: String) {
        switch theme.lowercased() {
        case "dark":
            appearance = NSAppearance(named: .darkAqua)
            visualEffectView.appearance = NSAppearance(named: .vibrantDark)
        case "light":
            appearance = NSAppearance(named: .aqua)
            visualEffectView.appearance = NSAppearance(named: .vibrantLight)
        default:
            appearance = nil
            visualEffectView.appearance = nil
        }
        syncFrostTheme()
    }

    func syncFrostTheme() {
        let isDark = resolvedThemeName() == "dark"
        satinGlassView.applyTheme(isDark: isDark)
        glassRimView.applyTheme(isDark: isDark)
    }

    func resolvedThemeName() -> String {
        switch config.theme.lowercased() {
        case "dark":
            return "dark"
        case "light":
            return "light"
        default:
            let effective = appearance ?? NSApp.effectiveAppearance
            let match = effective.bestMatch(from: [.darkAqua, .aqua])
            return match == .darkAqua ? "dark" : "light"
        }
    }

    func attachWebView(_ webView: NSView) {
        webView.frame = webContainerView.bounds
        webView.autoresizingMask = [.width, .height]
        webContainerView.addSubview(webView)
    }

    /// Reveals the window cleanly when needed (e.g. paused mode or 600ms safety fallback)
    /// with behind-window blur locked at `1.0`.
    func revealIfNeeded() {
        guard !hasRevealedWindow, !isDismissing else { return }
        hasRevealedWindow = true
        visualEffectView.state = .active
        visualEffectView.alphaValue = 1.0
        satinGlassView.alphaValue = 1.0
        glassRimView.alphaValue = 1.0

        startTransitionAnimation(duration: 0.20, tick: { [weak self] p in
            guard let self, !self.isDismissing else { return }
            self.alphaValue = CGFloat(Self.easeOutExpoSoft(p))
        }, completion: { [weak self] in
            self?.invalidateShadow()
        })
    }

    /// Stage 1 ("stage:desktop-blur"): smoothly materialize the 100% rounded frosted glass window
    /// over Antigravity's exact window bounds while keeping `visualEffectView.alphaValue == 1.0`
    /// so ZERO sharp unblurred pixels bleed through during Stages 1–3.
    func animateDesktopBlur(durationMs: Int, targetOpacity: Double) {
        guard !isDismissing else { return }
        hasRevealedWindow = true
        isInStage4Transition = false
        isInDesktopBlurFade = true
        visualEffectView.state = .active
        visualEffectView.alphaValue = 1.0
        satinGlassView.alphaValue = 1.0
        glassRimView.alphaValue = 1.0

        let seconds = max(0.18, Double(durationMs) / 1000.0)
        startTransitionAnimation(duration: seconds, tick: { [weak self] p in
            guard let self, !self.isDismissing else { return }
            self.alphaValue = CGFloat(Self.easeOutExpoSoft(p))
        }, completion: { [weak self] in
            guard let self, !self.isDismissing else { return }
            self.isInDesktopBlurFade = false
            self.alphaValue = 1.0
            self.invalidateShadow()
        })
    }

    /// Keeps rock-steady `1.0` behind-window blur throughout Stages 1–3 (never lets sharp pixels bleed).
    func setBackdropOpacity(_ opacity: Double) {
        guard !isDismissing, !isInDesktopBlurFade, !isInStage4Transition else { return }
        visualEffectView.alphaValue = 1.0
    }

    /// Smoothly animates our rounded overlay window frame to pixel-align onto Antigravity's real
    /// on-screen window during Stage 4 if its bounds differ by >4pt.
    func animateToWindowFrame(_ targetRect: NSRect, duration: TimeInterval = 0.25) {
        guard !isDismissing else { return }
        NSAnimationContext.runAnimationGroup({ ctx in
            ctx.duration = duration
            ctx.timingFunction = CAMediaTimingFunction(controlPoints: 0.22, 1.0, 0.36, 1.0)
            self.animator().setFrame(targetRect, display: true)
        }, completionHandler: { [weak self] in
            Task { @MainActor in
                self?.invalidateShadow()
            }
        })
    }

    /// Stage 4 ("stage:enter-antigravity"):
    /// Pure, natural, single-curve Apple ease-out dissolve (~1050ms) synchronized with core/'s
    /// restrained Antigravity icon lift-and-melt — stays gently semi-transparent while official
    /// Antigravity rises underneath our exact rounded window bounds, then dissolves seamlessly
    /// to `0.0` with zero cut, zero flicker, and zero seam.
    func animateEnterAntigravity(durationMs: Int, enterOpacity: Double, completion: @escaping @MainActor () -> Void) {
        guard !isDismissing else { return }
        isInStage4Transition = true
        visualEffectView.state = .active
        level = isFullscreen ? .screenSaver : .statusBar

        if !stayOpen {
            ignoresMouseEvents = true
        }

        let totalSeconds = max(1.05, Double(durationMs) / 1000.0)

        startTransitionAnimation(duration: totalSeconds, tick: { [weak self] p in
            guard let self, !self.isDismissing else { return }

            if self.stayOpen {
                // Stay-open demo mode keeps Antigravity's calm interior surface (no desktop bleed-through).
                self.satinGlassView.alphaValue = 1.0
                self.glassRimView.alphaValue = 1.0
                self.visualEffectView.alphaValue = 1.0
                self.hintPill?.alphaValue = CGFloat(0.92 * Self.easeInOutSine(max(0.0, (p - 0.25) / 0.75)))
                self.alphaValue = 1.0
            } else {
                // Single continuous cross-dissolve directly from Antigravity's interior surface into
                // the live Antigravity workspace — never drops satinGlassView first to expose desktop.
                let windowFade = Self.easeInOutSine(max(0.0, (p - 0.10) / 0.90))
                self.satinGlassView.alphaValue = 1.0
                self.glassRimView.alphaValue = 1.0
                self.visualEffectView.alphaValue = 1.0
                self.alphaValue = CGFloat(1.0 - windowFade)
            }
        }, completion: { [weak self] in
            guard let self, !self.isDismissing else { return }
            self.isInStage4Transition = false
            if !self.stayOpen {
                self.satinGlassView.alphaValue = 0.0
                self.glassRimView.alphaValue = 0.0
                self.visualEffectView.alphaValue = 0.0
                self.alphaValue = 0.0
            }
            completion()
        })
    }

    func enableStayOpenMode() {
        stayOpen = true
        ignoresMouseEvents = false
        alphaValue = 1.0
        visualEffectView.alphaValue = 1.0
        satinGlassView.alphaValue = 1.0
        glassRimView.alphaValue = 1.0
        makeKeyAndOrderFront(nil)
    }

    func resetForReplay() {
        stopTransitionTimer()
        isDismissing = false
        isInDesktopBlurFade = false
        isInStage4Transition = false
        hasRevealedWindow = true
        ignoresMouseEvents = false
        level = isFullscreen ? .screenSaver : .statusBar
        visualEffectView.state = .active
        visualEffectView.alphaValue = 1.0
        satinGlassView.alphaValue = 1.0
        glassRimView.alphaValue = 1.0
        hintPill?.alphaValue = 0.0
        alphaValue = 0.0
        if !isFullscreen {
            hideNativeTitlebarChrome()
        }
        makeKeyAndOrderFront(nil)
    }

    func fadeOutAndClose(duration: TimeInterval = 0.18, completion: @escaping @MainActor () -> Void) {
        guard !isDismissing else { return }
        isDismissing = true
        ignoresMouseEvents = true

        let startWindowAlpha = Double(alphaValue)
        let startSatinAlpha = Double(satinGlassView.alphaValue)
        let startRimAlpha = Double(glassRimView.alphaValue)

        startTransitionAnimation(duration: duration, tick: { [weak self] p in
            guard let self else { return }
            let inv = 1.0 - Self.easeOutExpoSoft(p)
            self.satinGlassView.alphaValue = CGFloat(startSatinAlpha * inv)
            self.glassRimView.alphaValue = CGFloat(startRimAlpha * inv)
            self.alphaValue = CGFloat(startWindowAlpha * inv)
        }, completion: { [weak self] in
            self?.orderOut(nil)
            completion()
        })
    }
}

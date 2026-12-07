import AppKit
import CoreGraphics
import Foundation

/// Minimalist 4-color Antigravity sparkle/theme icon drawn natively in CoreGraphics (zero assets).
@MainActor
private final class CornerGlyphView: NSView {
    override func draw(_ dirtyRect: NSRect) {
        super.draw(dirtyRect)
        guard let ctx = NSGraphicsContext.current?.cgContext else { return }

        let cx = bounds.midX
        let cy = bounds.midY
        let dots: [(dx: CGFloat, dy: CGFloat, color: NSColor)] = [
            (-3.8,  3.8, NSColor(calibratedRed: 0.259, green: 0.522, blue: 0.957, alpha: 0.95)), // Blue
            ( 3.8,  3.8, NSColor(calibratedRed: 0.918, green: 0.263, blue: 0.208, alpha: 0.95)), // Red
            (-3.8, -3.8, NSColor(calibratedRed: 0.204, green: 0.659, blue: 0.325, alpha: 0.95)), // Green
            ( 3.8, -3.8, NSColor(calibratedRed: 0.984, green: 0.737, blue: 0.020, alpha: 0.95))  // Yellow
        ]

        ctx.setAllowsAntialiasing(true)
        ctx.setShouldAntialias(true)
        for d in dots {
            ctx.setFillColor(d.color.cgColor)
            let rect = CGRect(x: cx + d.dx - 2.35, y: cy + d.dy - 2.35, width: 4.7, height: 4.7)
            ctx.fillEllipse(in: rect)
        }
    }
}

/// Interactive clickable button container with subtle hover elevation.
@MainActor
private final class CornerPillButtonView: NSView {
    var onClick: (() -> Void)?
    var onHoverChanged: ((Bool) -> Void)?

    private var trackingArea: NSTrackingArea?

    override func updateTrackingAreas() {
        super.updateTrackingAreas()
        if let existing = trackingArea {
            removeTrackingArea(existing)
        }
        let area = NSTrackingArea(
            rect: bounds,
            options: [.mouseEnteredAndExited, .activeAlways, .inVisibleRect],
            owner: self,
            userInfo: nil
        )
        addTrackingArea(area)
        trackingArea = area
    }

    override func mouseEntered(with event: NSEvent) {
        super.mouseEntered(with: event)
        NSCursor.pointingHand.set()
        onHoverChanged?(true)
    }

    override func mouseExited(with event: NSEvent) {
        super.mouseExited(with: event)
        NSCursor.arrow.set()
        onHoverChanged?(false)
    }

    override func mouseUp(with event: NSEvent) {
        super.mouseUp(with: event)
        let loc = convert(event.locationInWindow, from: nil)
        if bounds.contains(loc) {
            onClick?()
        }
    }
}

/// Safe, zero-injection floating frosted corner button pinned to the bottom-right corner
/// of Antigravity's live window (only visible while Antigravity is the frontmost active app).
@MainActor
final class CornerButtonWindow: NSPanel {
    static let buttonSize: CGFloat = 30.0

    var onOpenStudio: (() -> Void)?

    private let effectView: NSVisualEffectView
    private let pillContainer: CornerPillButtonView
    private var isHovered = false

    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }

    init() {
        let size = NSSize(width: Self.buttonSize, height: Self.buttonSize)
        let rect = NSRect(origin: .zero, size: size)
        self.effectView = NSVisualEffectView(frame: rect)
        self.pillContainer = CornerPillButtonView(frame: rect)

        super.init(
            contentRect: rect,
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )

        isOpaque = false
        backgroundColor = .clear
        hasShadow = true
        isReleasedWhenClosed = false
        hidesOnDeactivate = false
        level = .floating
        collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle]
        alphaValue = 0.84

        let radius = Self.buttonSize * 0.5

        effectView.blendingMode = .behindWindow
        effectView.material = .hudWindow
        effectView.state = .active
        effectView.wantsLayer = true
        effectView.layer?.cornerRadius = radius
        effectView.layer?.masksToBounds = true
        effectView.layer?.borderWidth = 1.0
        effectView.layer?.borderColor = NSColor.white.withAlphaComponent(0.32).cgColor

        let glyph = CornerGlyphView(frame: rect)
        glyph.autoresizingMask = [.width, .height]

        pillContainer.wantsLayer = true
        pillContainer.layer?.backgroundColor = NSColor.clear.cgColor
        pillContainer.toolTip = "Antigravity Hello — Switch Animation & Theme"
        pillContainer.addSubview(effectView)
        pillContainer.addSubview(glyph)

        pillContainer.onHoverChanged = { [weak self] hovered in
            guard let self else { return }
            self.isHovered = hovered
            NSAnimationContext.runAnimationGroup { ctx in
                ctx.duration = 0.16
                self.animator().alphaValue = hovered ? 1.0 : 0.84
            }
        }
        pillContainer.onClick = { [weak self] in
            self?.onOpenStudio?()
        }

        contentView = pillContainer
    }

    func positionInBottomRight(of targetRect: NSRect) {
        let marginRight: CGFloat = 18.0
        let marginBottom: CGFloat = 18.0
        let x = round(targetRect.maxX - Self.buttonSize - marginRight)
        let y = round(targetRect.minY + marginBottom)
        setFrameOrigin(NSPoint(x: x, y: y))
    }
}

/// Tracks official Antigravity via strictly read-only NSWorkspace notifications and
/// CGWindowListCopyWindowInfo, showing the subtle corner button ONLY while Antigravity
/// is frontmost and automatically terminating when Antigravity completely quits.
@MainActor
final class CornerCompanionController {
    private let target: AppConfig.LaunchTargetConfig.MacOSLaunchTarget
    private let stayAliveAfterQuit: Bool
    private let cornerWindow = CornerButtonWindow()
    private var trackingTimer: Timer?
    private var observers: [NSObjectProtocol] = []
    private var isStudioOpen = false

    var onOpenStudio: (() -> Void)?
    var onAntigravityColdLaunched: (() -> Void)?
    var onAntigravityTerminated: (() -> Void)?

    init(target: AppConfig.LaunchTargetConfig.MacOSLaunchTarget, stayAliveAfterQuit: Bool = false) {
        self.target = target
        self.stayAliveAfterQuit = stayAliveAfterQuit
        cornerWindow.onOpenStudio = { [weak self] in
            self?.onOpenStudio?()
        }
    }

    func start() {
        let nc = NSWorkspace.shared.notificationCenter

        observers.append(
            nc.addObserver(
                forName: NSWorkspace.didLaunchApplicationNotification,
                object: nil,
                queue: .main
            ) { [weak self] note in
                Task { @MainActor in
                    guard let self else { return }
                    guard let app = note.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication else { return }
                    if self.isTargetApp(app) {
                        self.onAntigravityColdLaunched?()
                    }
                }
            }
        )

        observers.append(
            nc.addObserver(
                forName: NSWorkspace.didActivateApplicationNotification,
                object: nil,
                queue: .main
            ) { [weak self] _ in
                Task { @MainActor in self?.refreshVisibilityAndPosition() }
            }
        )

        observers.append(
            nc.addObserver(
                forName: NSWorkspace.didDeactivateApplicationNotification,
                object: nil,
                queue: .main
            ) { [weak self] _ in
                Task { @MainActor in self?.refreshVisibilityAndPosition() }
            }
        )

        observers.append(
            nc.addObserver(
                forName: NSWorkspace.didTerminateApplicationNotification,
                object: nil,
                queue: .main
            ) { [weak self] _ in
                Task { @MainActor in self?.checkIfAntigravityTerminated() }
            }
        )

        refreshVisibilityAndPosition()
    }

    func stop() {
        trackingTimer?.invalidate()
        trackingTimer = nil
        let nc = NSWorkspace.shared.notificationCenter
        for obs in observers {
            nc.removeObserver(obs)
        }
        observers.removeAll()
        cornerWindow.orderOut(nil)
    }

    func setStudioOpen(_ open: Bool) {
        isStudioOpen = open
        if open {
            stopTrackingTimer()
            cornerWindow.orderOut(nil)
        } else {
            refreshVisibilityAndPosition()
        }
    }

    private func isTargetApp(_ app: NSRunningApplication) -> Bool {
        if let bid = app.bundleIdentifier {
            if bid == target.bundleId || bid == "com.google.antigravity" || bid == "com.google.antigravity-ide" {
                return true
            }
        }
        let targetPIDs = AntigravityLauncher.runningTargetPIDs(target: target)
        return targetPIDs.contains(app.processIdentifier)
    }

    private func isAntigravityFrontmost() -> Bool {
        guard let front = NSWorkspace.shared.frontmostApplication else { return false }
        return isTargetApp(front)
    }

    private func checkIfAntigravityTerminated() {
        let running = AntigravityLauncher.runningTargetPIDs(target: target)
        if running.isEmpty {
            stopTrackingTimer()
            cornerWindow.orderOut(nil)
            if !stayAliveAfterQuit && !isStudioOpen {
                stop()
                onAntigravityTerminated?()
            }
        }
    }

    private func refreshVisibilityAndPosition() {
        guard !isStudioOpen else {
            cornerWindow.orderOut(nil)
            return
        }

        if !isAntigravityFrontmost() {
            stopTrackingTimer()
            cornerWindow.orderOut(nil)
            return
        }

        updateCornerPosition()
        startTrackingTimerIfNeeded()
    }

    private func updateCornerPosition() {
        guard !isStudioOpen, isAntigravityFrontmost() else {
            cornerWindow.orderOut(nil)
            return
        }
        if let rect = WindowBoundsTracker.detectLiveAntigravityWindowRect(target: target) {
            WindowBoundsTracker.saveWindowRect(rect)
            cornerWindow.positionInBottomRight(of: rect)
            // CRITICAL: Accessory apps must call orderFrontRegardless() when Antigravity is frontmost!
            cornerWindow.orderFrontRegardless()
        } else {
            cornerWindow.orderOut(nil)
        }
    }

    private func startTrackingTimerIfNeeded() {
        guard trackingTimer == nil else { return }
        trackingTimer = Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { [weak self] _ in
            Task { @MainActor in
                self?.updateCornerPosition()
            }
        }
    }

    private func stopTrackingTimer() {
        trackingTimer?.invalidate()
        trackingTimer = nil
    }
}

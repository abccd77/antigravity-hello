import AppKit
import CoreGraphics
import Foundation

/// Read-only window bounds discovery & persistence for Antigravity Hello.
///
/// Uses strictly public CoreGraphics `CGWindowListCopyWindowInfo` (no Accessibility
/// permissions, no Screen Recording permissions, no private APIs, zero modification
/// to Antigravity.app).
@MainActor
enum WindowBoundsTracker {
    enum BoundsSource: String, Sendable {
        case liveAntigravity = "live-antigravity"
        case cachedState = "cached-window-state"
        case defaultCentered = "default-centered"
    }

    struct ResolvedBounds {
        let rect: NSRect
        let source: BoundsSource
        let isFullscreen: Bool
    }

    private struct PersistedWindowState: Codable {
        let schemaVersion: Int
        let x: Double
        let y: Double
        let width: Double
        let height: Double
        let updatedAt: String

        var nsRect: NSRect {
            NSRect(x: x, y: y, width: width, height: height)
        }
    }

    static let stateDirectoryURL: URL = {
        let path = ("~/.config/antigravity-hello" as NSString).expandingTildeInPath
        return URL(fileURLWithPath: path, isDirectory: true)
    }()

    static let stateFileURL: URL = {
        stateDirectoryURL.appendingPathComponent("window-state.json", isDirectory: false)
    }()

    /// Minimum sensible main-window dimensions to ignore hidden Electron helper windows.
    private static let minimumWindowWidth: CGFloat = 320
    private static let minimumWindowHeight: CGFloat = 240

    /// Returns the primary display height used by CoreGraphics top-left window coordinates.
    private static func primaryScreenHeight() -> CGFloat {
        if let primary = NSScreen.screens.first(where: { $0.frame.origin == .zero }) {
            return primary.frame.height
        }
        return NSScreen.screens.first?.frame.height ?? 900.0
    }

    /// Returns the screen currently containing the mouse cursor, falling back to main/first screen.
    static func activeScreen() -> NSScreen? {
        let mouseLocation = NSEvent.mouseLocation
        if let screenWithMouse = NSScreen.screens.first(where: { NSMouseInRect(mouseLocation, $0.frame, false) }) {
            return screenWithMouse
        }
        return NSScreen.main ?? NSScreen.screens.first
    }

    /// Converts a CoreGraphics window bounds rect (top-left origin of primary display)
    /// into an AppKit/Cocoa screen-space `NSRect` (bottom-left origin of primary display).
    static func convertCGRectToCocoa(_ cgRect: CGRect) -> NSRect {
        let primaryHeight = primaryScreenHeight()
        let cocoaY = primaryHeight - (cgRect.origin.y + cgRect.size.height)
        return NSRect(
            x: cgRect.origin.x,
            y: cocoaY,
            width: cgRect.size.width,
            height: cgRect.size.height
        )
    }

    /// Queries public read-only `CGWindowListCopyWindowInfo` for Antigravity's largest
    /// on-screen layer-0 window, accurately converted to Cocoa bottom-left `NSRect`.
    static func detectLiveAntigravityWindowRect(
        target: AppConfig.LaunchTargetConfig.MacOSLaunchTarget
    ) -> NSRect? {
        let options: CGWindowListOption = [.optionOnScreenOnly, .excludeDesktopElements]
        guard let windowList = CGWindowListCopyWindowInfo(options, kCGNullWindowID) as? [[String: Any]] else {
            return nil
        }

        let ownPID = ProcessInfo.processInfo.processIdentifier
        let targetPIDs = AntigravityLauncher.runningTargetPIDs(target: target)
        let allowedOwnerNames: Set<String> = ["Antigravity", "Antigravity IDE"]

        var bestCGRect: CGRect?
        var bestArea: CGFloat = 0

        for entry in windowList {
            let pid = (entry[kCGWindowOwnerPID as String] as? NSNumber)?.int32Value ?? 0
            if pid == ownPID { continue }

            let ownerName = (entry[kCGWindowOwnerName as String] as? String) ?? ""
            let matchesPID = targetPIDs.contains(pid)
            let matchesOwner = allowedOwnerNames.contains(ownerName)
            guard matchesPID || matchesOwner else { continue }

            let layer = (entry[kCGWindowLayer as String] as? NSNumber)?.intValue ?? -1
            guard layer == 0 else { continue }

            let alpha = (entry[kCGWindowAlpha as String] as? NSNumber)?.doubleValue ?? 1.0
            guard alpha > 0.01 else { continue }

            guard
                let boundsDict = entry[kCGWindowBounds as String] as? NSDictionary,
                let cgRect = CGRect(dictionaryRepresentation: boundsDict)
            else {
                continue
            }

            guard cgRect.width >= minimumWindowWidth, cgRect.height >= minimumWindowHeight else {
                continue
            }

            let area = cgRect.width * cgRect.height
            if area > bestArea {
                bestArea = area
                bestCGRect = cgRect
            }
        }

        guard let cgRect = bestCGRect else { return nil }
        let cocoaRect = convertCGRectToCocoa(cgRect)
        // Guard against a window temporarily dragged mostly off-screen (e.g. pushed to edge to click Desktop):
        // require at least 25% visible overlap with a display, otherwise ignore as non-visible live bounds.
        guard visibleScreenCoverageRatio(of: cocoaRect) >= 0.25 else {
            return nil
        }
        return cocoaRect
    }

    private static func visibleScreenCoverageRatio(of rect: NSRect) -> CGFloat {
        let totalArea = rect.width * rect.height
        guard totalArea > 0 else { return 0 }
        var maxIntersectionArea: CGFloat = 0
        for screen in NSScreen.screens {
            let inter = screen.frame.intersection(rect)
            if !inter.isNull {
                maxIntersectionArea = max(maxIntersectionArea, inter.width * inter.height)
            }
        }
        return maxIntersectionArea / totalArea
    }

    /// Returns true if `rect` covers effectively the entire display frame (native macOS Fullscreen).
    static func isFullscreenRect(_ rect: NSRect) -> Bool {
        guard let screen = bestScreen(for: rect) ?? activeScreen() else { return false }
        let frame = screen.frame
        guard frame.width > 0, frame.height > 0 else { return false }
        return rect.width >= frame.width * 0.96 && rect.height >= frame.height * 0.96
    }

    /// Resolves the initial overlay bounds:
    /// 1. Live on-screen Antigravity window -> exact NSRect (and saved to `window-state.json`).
    /// 2. Cached `window-state.json` rect -> snapped to full `screen.frame` if fullscreen, else clamped to `visibleFrame`.
    /// 3. Default sleek centered macOS app window (~76% x ~80% of `visibleFrame`, ~1240x800).
    static func resolveInitialOverlayBounds(
        target: AppConfig.LaunchTargetConfig.MacOSLaunchTarget
    ) -> ResolvedBounds {
        if let liveRect = detectLiveAntigravityWindowRect(target: target) {
            saveWindowRect(liveRect)
            let fullscreen = isFullscreenRect(liveRect)
            let finalRect = fullscreen ? (bestScreen(for: liveRect)?.frame ?? liveRect) : liveRect
            return ResolvedBounds(rect: finalRect, source: .liveAntigravity, isFullscreen: fullscreen)
        }

        if let cachedRect = loadCachedWindowRect() {
            let fullscreen = isFullscreenRect(cachedRect)
            let clamped = clampToVisibleScreen(cachedRect)
            return ResolvedBounds(rect: clamped, source: .cachedState, isFullscreen: fullscreen)
        }

        return ResolvedBounds(rect: defaultCenteredWindowRect(), source: .defaultCentered, isFullscreen: false)
    }

    /// Sleek centered macOS application window rect (~76% x ~80% of active screen `visibleFrame`,
    /// never full-screen).
    static func defaultCenteredWindowRect() -> NSRect {
        let visible = activeScreen()?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 875)
        let targetWidth = min(max(round(visible.width * 0.76), 720), min(visible.width - 40, 1400))
        let targetHeight = min(max(round(visible.height * 0.80), 500), min(visible.height - 40, 900))
        let originX = round(visible.minX + (visible.width - targetWidth) * 0.5)
        let originY = round(visible.minY + (visible.height - targetHeight) * 0.5)
        return NSRect(x: originX, y: originY, width: targetWidth, height: targetHeight)
    }

    /// Clamps a persisted window rect cleanly into the best-matching screen's `visibleFrame`,
    /// or snaps edge-to-edge to `screen.frame` when the cached window was in native Fullscreen.
    static func clampToVisibleScreen(_ rect: NSRect) -> NSRect {
        let targetScreen = bestScreen(for: rect) ?? activeScreen()
        guard let screen = targetScreen else { return rect }

        if isFullscreenRect(rect) {
            return screen.frame
        }

        let visible = screen.visibleFrame
        let clampedWidth = min(max(rect.width, minimumWindowWidth), visible.width)
        let clampedHeight = min(max(rect.height, minimumWindowHeight), visible.height)

        let maxX = visible.maxX - clampedWidth
        let maxY = visible.maxY - clampedHeight
        let clampedX = min(max(rect.origin.x, visible.minX), max(visible.minX, maxX))
        let clampedY = min(max(rect.origin.y, visible.minY), max(visible.minY, maxY))

        return NSRect(x: clampedX, y: clampedY, width: clampedWidth, height: clampedHeight)
    }

    private static func bestScreen(for rect: NSRect) -> NSScreen? {
        var best: NSScreen?
        var bestArea: CGFloat = 0
        for screen in NSScreen.screens {
            let inter = screen.frame.intersection(rect)
            if !inter.isNull {
                let area = inter.width * inter.height
                if area > bestArea {
                    bestArea = area
                    best = screen
                }
            }
        }
        return best
    }

    /// Returns true if any origin/size component differs by more than `threshold` points.
    static func framesDifferSignificantly(_ a: NSRect, _ b: NSRect, threshold: CGFloat = 4.0) -> Bool {
        abs(a.origin.x - b.origin.x) > threshold ||
        abs(a.origin.y - b.origin.y) > threshold ||
        abs(a.size.width - b.size.width) > threshold ||
        abs(a.size.height - b.size.height) > threshold
    }

    // MARK: - Persistence (~/.config/antigravity-hello/window-state.json)

    static func loadCachedWindowRect() -> NSRect? {
        guard FileManager.default.fileExists(atPath: stateFileURL.path) else { return nil }
        do {
            let data = try Data(contentsOf: stateFileURL)
            let decoded = try JSONDecoder().decode(PersistedWindowState.self, from: data)
            let rect = decoded.nsRect
            guard
                rect.origin.x.isFinite,
                rect.origin.y.isFinite,
                rect.size.width.isFinite,
                rect.size.height.isFinite,
                rect.size.width >= minimumWindowWidth,
                rect.size.height >= minimumWindowHeight,
                rect.size.width <= 12000,
                rect.size.height <= 12000
            else {
                return nil
            }
            return rect
        } catch {
            return nil
        }
    }

    static func saveWindowRect(_ rect: NSRect) {
        guard
            rect.origin.x.isFinite,
            rect.origin.y.isFinite,
            rect.size.width.isFinite,
            rect.size.height.isFinite,
            rect.size.width >= minimumWindowWidth,
            rect.size.height >= minimumWindowHeight
        else {
            return
        }

        let formatter = ISO8601DateFormatter()
        let state = PersistedWindowState(
            schemaVersion: 1,
            x: Double(rect.origin.x),
            y: Double(rect.origin.y),
            width: Double(rect.size.width),
            height: Double(rect.size.height),
            updatedAt: formatter.string(from: Date())
        )

        do {
            try FileManager.default.createDirectory(
                at: stateDirectoryURL,
                withIntermediateDirectories: true,
                attributes: nil
            )
            let encoder = JSONEncoder()
            encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
            let data = try encoder.encode(state)
            try data.write(to: stateFileURL, options: [.atomic])
        } catch {
            fputs("[antigravity-hello] Warning: could not persist window-state.json: \(error.localizedDescription)\n", stderr)
        }
    }
}

import AppKit
import Foundation

/// Launches the official Antigravity macOS application using strictly standard
/// NSWorkspace APIs with zero custom flags, zero environment manipulation, and
/// zero modification to Antigravity.app.
@MainActor
enum AntigravityLauncher {
    struct LaunchResult: Sendable {
        let launched: Bool
        let alreadyRunning: Bool
        let appURL: URL?
        let errorMessage: String?
    }

    static func runningTargetPIDs(target: AppConfig.LaunchTargetConfig.MacOSLaunchTarget) -> Set<pid_t> {
        var pids = Set<pid_t>()
        var bundleIDs: [String] = []
        if !target.bundleId.isEmpty {
            bundleIDs.append(target.bundleId)
        }
        if !bundleIDs.contains("com.google.antigravity-ide") {
            bundleIDs.append("com.google.antigravity-ide")
        }
        for bid in bundleIDs {
            for app in NSRunningApplication.runningApplications(withBundleIdentifier: bid) {
                pids.insert(app.processIdentifier)
            }
        }
        return pids
    }

    static func resolveApplicationURL(target: AppConfig.LaunchTargetConfig.MacOSLaunchTarget) -> URL? {
        let workspace = NSWorkspace.shared
        let fm = FileManager.default

        if !target.bundleId.isEmpty,
           let bundleURL = workspace.urlForApplication(withBundleIdentifier: target.bundleId) {
            return bundleURL
        }

        let primaryPath = (target.appPath as NSString).expandingTildeInPath
        if fm.fileExists(atPath: primaryPath) {
            return URL(fileURLWithPath: primaryPath)
        }

        for fallback in target.fallbackAppPaths {
            let expanded = (fallback as NSString).expandingTildeInPath
            if fm.fileExists(atPath: expanded) {
                return URL(fileURLWithPath: expanded)
            }
        }

        return nil
    }

    static func launch(
        config: AppConfig,
        completion: @escaping @MainActor (LaunchResult) -> Void
    ) {
        let target = config.launchTarget.macos
        let alreadyRunning = !target.bundleId.isEmpty &&
            !NSRunningApplication.runningApplications(withBundleIdentifier: target.bundleId).isEmpty

        guard let appURL = resolveApplicationURL(target: target) else {
            let msg = "Antigravity app not found (bundleId: \(target.bundleId), path: \(target.appPath))"
            fputs("[antigravity-hello] Warning: \(msg)\n", stderr)
            completion(LaunchResult(launched: false, alreadyRunning: alreadyRunning, appURL: nil, errorMessage: msg))
            return
        }

        // Strictly empty OpenConfiguration: zero custom arguments, zero custom environment variables.
        let openConfig = NSWorkspace.OpenConfiguration()
        openConfig.activates = true
        openConfig.createsNewApplicationInstance = false

        NSWorkspace.shared.openApplication(at: appURL, configuration: openConfig) { _, error in
            let errorMessage = error?.localizedDescription
            Task { @MainActor in
                if let errorMessage {
                    fputs("[antigravity-hello] Failed to open \(appURL.path): \(errorMessage)\n", stderr)
                    completion(LaunchResult(launched: false, alreadyRunning: alreadyRunning, appURL: appURL, errorMessage: errorMessage))
                } else {
                    completion(LaunchResult(launched: true, alreadyRunning: alreadyRunning, appURL: appURL, errorMessage: nil))
                }
            }
        }
    }
}

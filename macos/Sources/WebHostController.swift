import AppKit
import Foundation
import WebKit

struct BridgeMessage: Sendable {
    let type: String
    let stage: String?
    let timestamp: Double?
    let payload: [String: AnySendable]
}

/// Lightweight Sendable wrapper for JSON dictionary values passed across bridge callbacks.
enum AnySendable: Sendable {
    case string(String)
    case number(Double)
    case bool(Bool)
    case null

    static func convert(_ raw: Any) -> AnySendable {
        if let b = raw as? Bool { return .bool(b) }
        if let n = raw as? NSNumber {
            // Distinguish CFBoolean from numeric NSNumber.
            if CFGetTypeID(n) == CFBooleanGetTypeID() {
                return .bool(n.boolValue)
            }
            return .number(n.doubleValue)
        }
        if let s = raw as? String { return .string(s) }
        return .null
    }

    var stringValue: String? {
        if case let .string(s) = self { return s }
        return nil
    }

    var doubleValue: Double? {
        if case let .number(d) = self { return d }
        return nil
    }

    var intValue: Int? {
        if case let .number(d) = self { return Int(d.rounded()) }
        return nil
    }

    var boolValue: Bool? {
        if case let .bool(b) = self { return b }
        return nil
    }
}

@MainActor
protocol WebHostControllerDelegate: AnyObject {
    func webHostDidReceiveMessage(_ message: BridgeMessage)
    func webHostDidFailLoad(error: String)
}

/// Breaks the strong retain cycle between WKUserContentController and WebHostController.
private final class WeakScriptMessageProxy: NSObject, WKScriptMessageHandler {
    weak var target: WebHostController?

    init(target: WebHostController) {
        self.target = target
    }

    func userContentController(
        _ userContentController: WKUserContentController,
        didReceive message: WKScriptMessage
    ) {
        target?.handleScriptMessage(message)
    }
}

@MainActor
final class WebHostController: NSObject, WKNavigationDelegate {
    nonisolated static let messageHandlerName = "antigravityHello"

    let webView: WKWebView
    private let coreDirectoryURL: URL
    private let userContentController: WKUserContentController
    weak var delegate: WebHostControllerDelegate?

    init(
        config: AppConfig,
        resolvedTheme: String,
        coreDirectoryURL: URL,
        windowCornerRadius: CGFloat = 16.0
    ) {
        self.coreDirectoryURL = coreDirectoryURL.standardizedFileURL

        let contentController = WKUserContentController()
        self.userContentController = contentController

        // Inject startup config before any page scripts run (ARCHITECTURE.md §5.1).
        let configJSON = config.bridgeJSONString(resolvedTheme: resolvedTheme)
        let bootstrapSource = """
        window.__ANTIGRAVITY_HELLO_NATIVE__ = true;
        window.__ANTIGRAVITY_HELLO_PLATFORM__ = "macos";
        window.__ANTIGRAVITY_HELLO_CONFIG__ = \(configJSON);
        """
        let userScript = WKUserScript(
            source: bootstrapSource,
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        )
        contentController.addUserScript(userScript)

        // Sync WebView inner glass border-radius to exact native NSThemeFrame corner radius (e.g. 16px on macOS 26).
        let radiusPx = Int(round(windowCornerRadius))
        let cornerSyncSource = """
        (function() {
          var style = document.createElement('style');
          style.textContent = 'body.native-window-mode #stage-root, body.native-window-mode #glass-sheen, body.native-window-mode #frost-grain { border-radius: \(radiusPx)px !important; }';
          (document.head || document.documentElement).appendChild(style);
        })();
        """
        let cornerSyncScript = WKUserScript(
            source: cornerSyncSource,
            injectionTime: .atDocumentEnd,
            forMainFrameOnly: true
        )
        contentController.addUserScript(cornerSyncScript)

        let wkConfig = WKWebViewConfiguration()
        wkConfig.userContentController = contentController
        wkConfig.websiteDataStore = .nonPersistent()
        wkConfig.suppressesIncrementalRendering = false

        // Allow local core/index.html to read sibling local files (e.g. logo-spec.json) offline.
        wkConfig.preferences.setValue(true, forKey: "allowFileAccessFromFileURLs")

        let webView = WKWebView(frame: .zero, configuration: wkConfig)
        webView.setValue(false, forKey: "drawsBackground")
        webView.wantsLayer = true
        webView.layer?.backgroundColor = NSColor.clear.cgColor
        if #available(macOS 12.0, *) {
            webView.underPageBackgroundColor = .clear
        }

        self.webView = webView
        super.init()

        let proxy = WeakScriptMessageProxy(target: self)
        contentController.add(proxy, name: Self.messageHandlerName)
        webView.navigationDelegate = self
    }

    func teardown() {
        userContentController.removeScriptMessageHandler(forName: Self.messageHandlerName)
        webView.navigationDelegate = nil
    }

    func loadCoreEngine() {
        let indexURL = coreDirectoryURL.appendingPathComponent("index.html")
        webView.loadFileURL(indexURL, allowingReadAccessTo: coreDirectoryURL)
    }

    func sendNativeEvent(type: String, payload: [String: Any] = [:]) {
        var eventObj: [String: Any] = ["type": type]
        if !payload.isEmpty {
            eventObj["payload"] = payload
        }

        guard
            let data = try? JSONSerialization.data(withJSONObject: eventObj, options: []),
            let json = String(data: data, encoding: .utf8)
        else { return }

        let js = """
        (function() {
          if (window.AntigravityHello && typeof window.AntigravityHello.onNativeEvent === 'function') {
            window.AntigravityHello.onNativeEvent(\(json));
          }
        })();
        """
        webView.evaluateJavaScript(js, completionHandler: nil)
    }

    func togglePause() {
        let js = """
        (function() {
          if (window.AntigravityHello && typeof window.AntigravityHello.getState === 'function' && typeof window.AntigravityHello.setPaused === 'function') {
            var st = window.AntigravityHello.getState();
            window.AntigravityHello.setPaused(!st.paused);
          }
        })();
        """
        webView.evaluateJavaScript(js, completionHandler: nil)
    }

    fileprivate func handleScriptMessage(_ message: WKScriptMessage) {
        guard message.name == Self.messageHandlerName else { return }

        guard let body = message.body as? [String: Any],
              let type = body["type"] as? String else {
            return
        }

        let stage = body["stage"] as? String
        let timestamp = (body["timestamp"] as? NSNumber)?.doubleValue
        var payload: [String: AnySendable] = [:]
        if let rawPayload = body["payload"] as? [String: Any] {
            for (k, v) in rawPayload {
                payload[k] = AnySendable.convert(v)
            }
        }

        let parsed = BridgeMessage(type: type, stage: stage, timestamp: timestamp, payload: payload)
        delegate?.webHostDidReceiveMessage(parsed)
    }

    // MARK: - WKNavigationDelegate (Strict Zero-Network Local-Only Policy)

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }

        if url.absoluteString == "about:blank" {
            decisionHandler(.allow)
            return
        }

        // Strictly allow ONLY local file:// URLs inside coreDirectoryURL; block all http/https/external URLs.
        if url.isFileURL {
            let targetPath = url.standardizedFileURL.path
            let allowedRoot = coreDirectoryURL.path
            let isInsideCore = targetPath == allowedRoot || targetPath.hasPrefix(allowedRoot + "/")
            decisionHandler(isInsideCore ? .allow : .cancel)
            return
        }

        fputs("[antigravity-hello] Blocked non-local navigation request: \(url.absoluteString)\n", stderr)
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        delegate?.webHostDidFailLoad(error: error.localizedDescription)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        delegate?.webHostDidFailLoad(error: error.localizedDescription)
    }
}

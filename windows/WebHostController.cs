using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace AntigravityHello;

public sealed record BridgeMessage(
    string Type,
    string? Stage,
    double? Timestamp,
    Dictionary<string, JsonElement> Payload)
{
    public string? GetString(string key) =>
        Payload.TryGetValue(key, out var el) && el.ValueKind == JsonValueKind.String ? el.GetString() : null;

    public int? GetInt(string key) =>
        Payload.TryGetValue(key, out var el) && el.ValueKind == JsonValueKind.Number
            ? (int)Math.Round(el.GetDouble())
            : null;

    public double? GetDouble(string key) =>
        Payload.TryGetValue(key, out var el) && el.ValueKind == JsonValueKind.Number ? el.GetDouble() : null;
}

/// <summary>
/// Hosts a strictly offline, transparent WebView2 control running core/index.html
/// via a local virtual host mapping (https://antigravity-hello.local/) and wires
/// window.chrome.webview.postMessage to the normative Antigravity Hello bridge protocol.
/// </summary>
public sealed class WebHostController : IDisposable
{
    private const string VirtualHostName = "antigravity-hello.local";

    private readonly AppConfig _config;
    private readonly string _resolvedTheme;
    private readonly string _coreDirectory;
    private readonly int _cornerRadiusPx;

    public WebView2 WebView { get; }
    public event Action<BridgeMessage>? MessageReceived;
    public event Action<string>? LoadFailed;

    public WebHostController(
        AppConfig config,
        string resolvedTheme,
        string coreDirectory,
        int cornerRadiusPx = 8)
    {
        _config = config;
        _resolvedTheme = resolvedTheme;
        _coreDirectory = Path.GetFullPath(coreDirectory);
        _cornerRadiusPx = cornerRadiusPx;

        WebView = new WebView2
        {
            Dock = DockStyle.Fill,
            DefaultBackgroundColor = Color.Transparent
        };
    }

    public async Task InitializeAndLoadAsync()
    {
        try
        {
            string userDataFolder = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "AntigravityHello",
                "WebView2");

            var env = await CoreWebView2Environment.CreateAsync(
                browserExecutableFolder: null,
                userDataFolder: userDataFolder);

            await WebView.EnsureCoreWebView2Async(env);
            var core = WebView.CoreWebView2;

            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.Settings.IsBuiltInErrorPageEnabled = false;

            // Map local core/ folder to a virtual local origin so fetch('./logo-spec.json') works 100% offline.
            core.SetVirtualHostNameToFolderMapping(
                VirtualHostName,
                _coreDirectory,
                CoreWebView2HostResourceAccessKind.Allow);

            // Strict zero-network policy: block all external navigation & network subresources.
            core.NavigationStarting += OnNavigationStarting;
            core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += OnWebResourceRequested;
            core.WebMessageReceived += OnWebMessageReceived;
            core.NavigationCompleted += OnNavigationCompleted;

            // Inject startup config before any page scripts execute (ARCHITECTURE.md §5.1).
            string configJson = _config.ToBridgeJson(_resolvedTheme);
            string bootstrapScript = $$"""
                window.__ANTIGRAVITY_HELLO_NATIVE__ = true;
                window.__ANTIGRAVITY_HELLO_PLATFORM__ = "windows";
                window.__ANTIGRAVITY_HELLO_CONFIG__ = {{configJson}};
                (function() {
                  function injectCornerStyle() {
                    if (!document.head && !document.documentElement) return;
                    var style = document.createElement('style');
                    style.textContent = 'body.native-window-mode #stage-root, body.native-window-mode #glass-sheen, body.native-window-mode #frost-grain { border-radius: {{_cornerRadiusPx}}px !important; }';
                    (document.head || document.documentElement).appendChild(style);
                  }
                  if (document.readyState === 'loading') {
                    document.addEventListener('DOMContentLoaded', injectCornerStyle, { once: true });
                  } else {
                    injectCornerStyle();
                  }
                })();
                """;
            await core.AddScriptToExecuteOnDocumentCreatedAsync(bootstrapScript);

            core.Navigate($"https://{VirtualHostName}/index.html");
        }
        catch (Exception ex)
        {
            LoadFailed?.Invoke(ex.Message);
        }
    }

    public void SendNativeEvent(string type, object? payload = null)
    {
        if (WebView.CoreWebView2 is null) return;

        object eventObj = payload is null
            ? new { type }
            : new { type, payload };

        string json = JsonSerializer.Serialize(eventObj);
        string js = $"if (window.AntigravityHello && typeof window.AntigravityHello.onNativeEvent === 'function') {{ window.AntigravityHello.onNativeEvent({json}); }}";
        _ = WebView.CoreWebView2.ExecuteScriptAsync(js);
    }

    public void TogglePause()
    {
        if (WebView.CoreWebView2 is null) return;
        const string js = """
            (function() {
              if (window.AntigravityHello && typeof window.AntigravityHello.getState === 'function' && typeof window.AntigravityHello.setPaused === 'function') {
                var st = window.AntigravityHello.getState();
                window.AntigravityHello.setPaused(!st.paused);
              }
            })();
            """;
        _ = WebView.CoreWebView2.ExecuteScriptAsync(js);
    }

    private void OnNavigationStarting(object? sender, CoreWebView2NavigationStartingEventArgs e)
    {
        if (!IsAllowedLocalUri(e.Uri))
        {
            Console.Error.WriteLine($"[antigravity-hello] Blocked non-local navigation request: {e.Uri}");
            e.Cancel = true;
        }
    }

    private void OnWebResourceRequested(object? sender, CoreWebView2WebResourceRequestedEventArgs e)
    {
        if (!IsAllowedLocalUri(e.Request.Uri))
        {
            Console.Error.WriteLine($"[antigravity-hello] Blocked non-local resource request: {e.Request.Uri}");
            e.Response = WebView.CoreWebView2.Environment.CreateWebResourceResponse(
                Stream.Null, 403, "Forbidden", "Content-Type: text/plain");
        }
    }

    private void OnNavigationCompleted(object? sender, CoreWebView2NavigationCompletedEventArgs e)
    {
        if (!e.IsSuccess && e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled)
        {
            LoadFailed?.Invoke($"WebView2 navigation failed: {e.WebErrorStatus}");
        }
    }

    private void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        try
        {
            using var doc = JsonDocument.Parse(e.WebMessageAsJson);
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object) return;
            if (!root.TryGetProperty("type", out var typeProp) || typeProp.ValueKind != JsonValueKind.String) return;

            string type = typeProp.GetString()!;
            string? stage = root.TryGetProperty("stage", out var stageProp) && stageProp.ValueKind == JsonValueKind.String
                ? stageProp.GetString()
                : null;
            double? timestamp = root.TryGetProperty("timestamp", out var tsProp) && tsProp.ValueKind == JsonValueKind.Number
                ? tsProp.GetDouble()
                : null;

            var payload = new Dictionary<string, JsonElement>(StringComparer.Ordinal);
            if (root.TryGetProperty("payload", out var payloadProp) && payloadProp.ValueKind == JsonValueKind.Object)
            {
                foreach (var prop in payloadProp.EnumerateObject())
                {
                    payload[prop.Name] = prop.Value.Clone();
                }
            }

            MessageReceived?.Invoke(new BridgeMessage(type, stage, timestamp, payload));
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[antigravity-hello] Failed to parse WebView2 bridge message: {ex.Message}");
        }
    }

    private static bool IsAllowedLocalUri(string? uriString)
    {
        if (string.IsNullOrEmpty(uriString)) return false;
        if (uriString.Equals("about:blank", StringComparison.OrdinalIgnoreCase)) return true;
        if (!Uri.TryCreate(uriString, UriKind.Absolute, out var uri)) return false;
        return uri.Scheme.Equals("https", StringComparison.OrdinalIgnoreCase) &&
               uri.Host.Equals(VirtualHostName, StringComparison.OrdinalIgnoreCase);
    }

    public void Dispose()
    {
        WebView.Dispose();
    }
}

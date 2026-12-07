using System.Text.Json;
using System.Text.Json.Nodes;

namespace AntigravityHello;

internal sealed class SplashApplicationContext : ApplicationContext
{
    private RuntimeOptions _options;
    private readonly string _coreDir;

    private OverlayForm? _overlayForm;
    private WebHostController? _webHost;
    private CornerCompanionController? _cornerCompanion;

    private System.Windows.Forms.Timer? _safetyRevealTimer;
    private System.Windows.Forms.Timer? _failsafeExitTimer;
    private System.Windows.Forms.Timer? _smokeTestTimeoutTimer;
    private System.Windows.Forms.Timer? _stage4BoundsPollTimer;

    private int _stage4BoundsPollTicks;
    private Rectangle _lastAlignedTargetRect;
    private bool _hasReceivedBridgeReady;
    private bool _hasLaunchedAntigravity;
    private bool _stage4AnimationInFlight;
    private bool _pendingExitAfterStage4;
    private bool _isCompanionActive;
    private bool _isTearingDownOverlay;
    private bool _isExiting;

    public int ExitCode { get; private set; } = 0;

    public SplashApplicationContext(RuntimeOptions options, string coreDir, bool startInCompanionMode = false)
    {
        _options = options;
        _coreDir = coreDir;

        if (_options.DaemonMode)
        {
            EnterCornerCompanionMode(stayAliveAfterQuit: true);
            return;
        }

        if (startInCompanionMode)
        {
            EnterCornerCompanionMode(stayAliveAfterQuit: false);
            return;
        }

        PresentOverlaySession();
    }

    private void PresentOverlaySession()
    {
        TeardownOverlayOnly();

        _isExiting = false;
        _hasReceivedBridgeReady = false;
        _stage4AnimationInFlight = false;
        _pendingExitAfterStage4 = false;

        var resolvedBounds = WindowBoundsTracker.ResolveInitialOverlayBounds(
            _options.Config.LaunchTarget.Windows);

        if (_options.SmokeTest)
        {
            var r = resolvedBounds.Bounds;
            Console.WriteLine($"[smoke-test] started core={_coreDir} name={_options.Config.UserName} demo={_options.Config.DemoMode}");
            Console.WriteLine($"[smoke-test] windowRect=({r.X}, {r.Y}, {r.Width}, {r.Height}) source={resolvedBounds.Source}");
        }

        var overlayForm = new OverlayForm(
            _options.Config,
            resolvedBounds.Bounds,
            _options.StayOpen,
            resolvedBounds.IsFullscreen);
        overlayForm.UserDismissRequested += HandleUserDismiss;
        overlayForm.ReplayRequested += TriggerReplay;
        overlayForm.PauseToggleRequested += () => _webHost?.TogglePause();
        overlayForm.OpenSettingsRequested += () => EnterStudioSettingsMode(notifyWeb: true);
        overlayForm.FormClosed += (_, _) =>
        {
            if (!_isTearingDownOverlay && !_isExiting)
            {
                FinishSplashOrDismiss(0);
            }
        };

        string resolvedTheme = _options.Config.ResolveThemeName();
        var webHost = new WebHostController(
            _options.Config,
            resolvedTheme,
            _coreDir,
            overlayForm.ResolvedCornerRadiusPx);
        webHost.MessageReceived += OnBridgeMessage;
        webHost.LoadFailed += OnWebLoadFailed;

        overlayForm.Controls.Add(webHost.WebView);
        _overlayForm = overlayForm;
        _webHost = webHost;

        var safetyTimer = new System.Windows.Forms.Timer { Interval = 600 };
        safetyTimer.Tick += (_, _) =>
        {
            safetyTimer.Stop();
            _overlayForm?.RevealIfNeeded();
        };
        _safetyRevealTimer = safetyTimer;

        var stage4Timer = new System.Windows.Forms.Timer { Interval = 50 };
        stage4Timer.Tick += OnStage4BoundsPollTick;
        _stage4BoundsPollTimer = stage4Timer;

        if (_options.SmokeTest)
        {
            var smokeTimer = new System.Windows.Forms.Timer { Interval = 5000 };
            smokeTimer.Tick += (_, _) =>
            {
                smokeTimer.Stop();
                if (!_hasReceivedBridgeReady)
                {
                    Console.Error.WriteLine("[smoke-test] FAIL: timed out waiting for bridge:ready");
                    Terminate(1);
                }
            };
            _smokeTestTimeoutTimer = smokeTimer;
            smokeTimer.Start();
        }
        else if (!_options.StayOpen && _options.Config.Behavior.FailsafeTimeoutMs > 0)
        {
            var failsafeTimer = new System.Windows.Forms.Timer
            {
                Interval = _options.Config.Behavior.FailsafeTimeoutMs
            };
            failsafeTimer.Tick += (_, _) =>
            {
                failsafeTimer.Stop();
                if (_isExiting) return;
                Console.Error.WriteLine("[antigravity-hello] Failsafe timeout reached; exiting cleanly.");
                if (_options.ShouldLaunchAntigravity && !_hasLaunchedAntigravity)
                {
                    LaunchAntigravityAndExit(0);
                }
                else
                {
                    FinishSplashOrDismiss(0);
                }
            };
            _failsafeExitTimer = failsafeTimer;
            failsafeTimer.Start();
        }

        overlayForm.Shown += async (_, _) =>
        {
            if (_overlayForm != overlayForm || _webHost != webHost || _isExiting) return;
            if (_options.SmokeTest)
            {
                Console.WriteLine($"[smoke-test] blurBackend={overlayForm.ActiveBlurBackendDescription}");
            }
            _safetyRevealTimer?.Start();
            await webHost.InitializeAndLoadAsync();
        };

        overlayForm.Show();
        overlayForm.Activate();
    }

    private void TeardownOverlayOnly()
    {
        _isTearingDownOverlay = true;
        try
        {
            _safetyRevealTimer?.Stop();
            _safetyRevealTimer?.Dispose();
            _safetyRevealTimer = null;

            _failsafeExitTimer?.Stop();
            _failsafeExitTimer?.Dispose();
            _failsafeExitTimer = null;

            _smokeTestTimeoutTimer?.Stop();
            _smokeTestTimeoutTimer?.Dispose();
            _smokeTestTimeoutTimer = null;

            _stage4BoundsPollTimer?.Stop();
            _stage4BoundsPollTimer?.Dispose();
            _stage4BoundsPollTimer = null;

            if (_webHost is { } host)
            {
                host.MessageReceived -= OnBridgeMessage;
                host.LoadFailed -= OnWebLoadFailed;
                _webHost = null;
                host.Dispose();
            }

            if (_overlayForm is { } form)
            {
                _overlayForm = null;
                if (!form.IsDisposed)
                {
                    form.Hide();
                    form.Dispose();
                }
            }
        }
        finally
        {
            _isTearingDownOverlay = false;
        }
    }

    private void EnterCornerCompanionMode(bool stayAliveAfterQuit)
    {
        TeardownOverlayOnly();
        _isCompanionActive = true;

        if (_cornerCompanion is null)
        {
            var companion = new CornerCompanionController(
                _options.Config.LaunchTarget.Windows,
                stayAliveAfterQuit: stayAliveAfterQuit);
            companion.OpenStudioRequested += OpenStudioFromCornerButton;
            companion.AntigravityColdLaunched += PlaySplashForColdLaunchedAntigravity;
            companion.AntigravityTerminated += () => Terminate(0);
            _cornerCompanion = companion;
            companion.Start();
        }
        else
        {
            _cornerCompanion.SetStudioOpen(false);
        }
    }

    private void PlaySplashForColdLaunchedAntigravity()
    {
        if (_overlayForm is not null || _isExiting) return;

        // Reload latest user config saved from Studio/CLI so theme & preset changes apply immediately.
        var fresh = ConfigLoader.Resolve(["--no-launch"], allowShiftShortcut: false);
        fresh.CustomCoreDir = _options.CustomCoreDir;
        fresh.DaemonMode = _options.DaemonMode;
        fresh.NoLaunch = true;
        _options = fresh;
        _hasLaunchedAntigravity = true; // Already cold-launched by user/Windows.

        _cornerCompanion?.SetStudioOpen(true);
        PresentOverlaySession();
        StartStage4BoundsPolling();
    }

    private void OpenStudioFromCornerButton()
    {
        if (_isExiting) return;

        // Reload fresh config.json so Studio Settings always reflects latest saved preferences.
        var fresh = ConfigLoader.Resolve(["--settings"], allowShiftShortcut: false);
        fresh.CustomCoreDir = _options.CustomCoreDir;
        fresh.DaemonMode = _options.DaemonMode;
        fresh.NoLaunch = true;
        _options = fresh;

        _cornerCompanion?.SetStudioOpen(true);
        PresentOverlaySession();
    }

    private void FinishSplashOrDismiss(int code)
    {
        if (_isCompanionActive)
        {
            // Closing Studio or finishing cold-launch splash in daemon/companion mode:
            // fade out, free WebView2 RAM, and return cleanly to the corner button without exiting.
            if (_overlayForm is { } form && !form.IsDisposed)
            {
                form.FadeOutAndClose(0.16, () =>
                {
                    TeardownOverlayOnly();
                    _cornerCompanion?.SetStudioOpen(false);
                });
            }
            else
            {
                TeardownOverlayOnly();
                _cornerCompanion?.SetStudioOpen(false);
            }
            return;
        }

        // Normal launcher finished cold-launch splash: transition smoothly into the corner companion button.
        bool shouldStayAsCompanion =
            code == 0 &&
            !_options.SmokeTest &&
            !_options.Config.DemoMode &&
            !_options.Config.SettingsMode &&
            !_options.NoLaunch;

        if (shouldStayAsCompanion)
        {
            EnterCornerCompanionMode(stayAliveAfterQuit: false);
        }
        else
        {
            DismissAndExit(code);
        }
    }

    private void OnBridgeMessage(BridgeMessage message)
    {
        if (_overlayForm is null || _webHost is null) return;

        if (_options.SmokeTest)
        {
            string details = $"[smoke-test] event={message.Type}";
            if (message.Stage is not null) details += $" stage={message.Stage}";
            if (message.GetString("text") is { } text) details += $" text=\"{text}\"";
            if (message.GetString("version") is { } version) details += $" version={version}";
            Console.WriteLine(details);
        }

        switch (message.Type)
        {
            case "bridge:ready":
                _hasReceivedBridgeReady = true;
                if (!_options.Config.AutoStart)
                {
                    _safetyRevealTimer?.Stop();
                    _overlayForm.RevealIfNeeded();
                }

                if (_options.SmokeTest)
                {
                    _smokeTestTimeoutTimer?.Stop();
                    var passTimer = new System.Windows.Forms.Timer { Interval = 650 };
                    passTimer.Tick += (_, _) =>
                    {
                        passTimer.Stop();
                        passTimer.Dispose();
                        Console.WriteLine("[smoke-test] PASS");
                        Terminate(0);
                    };
                    passTimer.Start();
                }
                break;

            case "stage:desktop-blur":
                _safetyRevealTimer?.Stop();
                int blurMs = message.GetInt("durationMs") ?? _options.Config.Timings.DesktopBlurMs;
                _overlayForm.AnimateDesktopBlur(blurMs);
                break;

            case "stage:writing":
            case "stage:morphing":
            case "stage:logo-hold":
                _overlayForm.RevealIfNeeded();
                break;

            case "stage:enter-antigravity":
                int enterMs = message.GetInt("durationMs") ?? _options.Config.Timings.EnterAntigravityMs;
                HandleEnterAntigravity(enterMs);
                break;

            case "stage:complete":
                if (_options.SmokeTest)
                {
                    Console.WriteLine("[smoke-test] PASS (stage:complete)");
                    Terminate(0);
                }
                else if (!_options.StayOpen)
                {
                    if (_stage4AnimationInFlight)
                    {
                        _pendingExitAfterStage4 = true;
                    }
                    else
                    {
                        FinishSplashOrDismiss(0);
                    }
                }
                break;

            case "ui:dismiss":
                FinishSplashOrDismiss(0);
                break;

            case "ui:save-config":
                if (message.GetString("configJson") is { } jsonStr)
                {
                    SaveUserConfigFromStudio(jsonStr);
                }
                break;

            case "ui:open-settings":
                EnterStudioSettingsMode(notifyWeb: false);
                break;

            case "ui:theme-preview":
                if (message.GetString("theme") is { } themeStr)
                {
                    _options.Config.Theme = themeStr;
                    _overlayForm.RefreshThemeAppearance();
                }
                break;

            case "ui:error":
                string errMsg = message.GetString("message") ?? "Unknown web engine error";
                Console.Error.WriteLine($"[antigravity-hello] Web engine error: {errMsg}");
                if (_options.SmokeTest)
                {
                    Terminate(1);
                }
                else if (_isCompanionActive)
                {
                    FinishSplashOrDismiss(0);
                }
                else if (_options.ShouldLaunchAntigravity && !_hasLaunchedAntigravity)
                {
                    LaunchAntigravityAndExit(0);
                }
                else
                {
                    DismissAndExit(1);
                }
                break;
        }
    }

    private void OnWebLoadFailed(string error)
    {
        Console.Error.WriteLine($"[antigravity-hello] WebView2 load error: {error}");
        if (_options.SmokeTest)
        {
            Terminate(1);
        }
        else if (_isCompanionActive)
        {
            FinishSplashOrDismiss(0);
        }
        else if (_options.ShouldLaunchAntigravity && !_hasLaunchedAntigravity)
        {
            LaunchAntigravityAndExit(0);
        }
        else
        {
            DismissAndExit(1);
        }
    }

    private void HandleEnterAntigravity(int durationMs)
    {
        if (_overlayForm is null || _webHost is null) return;

        _stage4AnimationInFlight = true;
        _pendingExitAfterStage4 = false;

        if (_options.ShouldLaunchAntigravity && !_hasLaunchedAntigravity)
        {
            _hasLaunchedAntigravity = true;
            var result = AntigravityLauncher.Launch(_options.Config);
            _webHost.SendNativeEvent("native:antigravity-launched", new
            {
                alreadyRunning = result.AlreadyRunning,
                demoMode = _options.Config.DemoMode
            });
            StartStage4BoundsPolling();
        }
        else
        {
            _webHost.SendNativeEvent("native:antigravity-launched", new
            {
                alreadyRunning = false,
                demoMode = _options.Config.DemoMode
            });
        }

        _overlayForm.AnimateEnterAntigravity(durationMs, () =>
        {
            _stage4AnimationInFlight = false;
            if (_pendingExitAfterStage4 && !_options.StayOpen)
            {
                FinishSplashOrDismiss(0);
            }
        });
    }

    private void StartStage4BoundsPolling()
    {
        if (_stage4BoundsPollTimer is null || _overlayForm is null) return;
        _stage4BoundsPollTimer.Stop();
        _stage4BoundsPollTicks = 0;
        _lastAlignedTargetRect = _overlayForm.Bounds;
        _stage4BoundsPollTimer.Start();
    }

    private void OnStage4BoundsPollTick(object? sender, EventArgs e)
    {
        if (_isExiting || _overlayForm is null || _stage4BoundsPollTimer is null)
        {
            _stage4BoundsPollTimer?.Stop();
            return;
        }

        _stage4BoundsPollTicks++;
        if (WindowBoundsTracker.DetectLiveAntigravityWindowRect(_options.Config.LaunchTarget.Windows) is { } liveRect)
        {
            WindowBoundsTracker.SaveWindowRect(liveRect);
            if (WindowBoundsTracker.BoundsDifferSignificantly(liveRect, _lastAlignedTargetRect, 4))
            {
                _lastAlignedTargetRect = liveRect;
                _overlayForm.AnimateToWindowBounds(liveRect, 0.25);
            }
        }

        if (_stage4BoundsPollTicks >= 30) // 30 * 50ms = 1.5s
        {
            _stage4BoundsPollTimer.Stop();
        }
    }

    private void TriggerReplay()
    {
        _overlayForm?.ResetForReplay();
        _webHost?.SendNativeEvent("native:replay");
    }

    private void EnterStudioSettingsMode(bool notifyWeb)
    {
        _failsafeExitTimer?.Stop();
        _options.Config.SettingsMode = true;
        _options.Config.DemoMode = true;
        _options.StayOpen = true;
        _options.NoLaunch = true;
        _overlayForm?.EnableStayOpenMode();
        if (notifyWeb)
        {
            _webHost?.SendNativeEvent("native:open-settings");
        }
    }

    private void HandleUserDismiss(string reason)
    {
        _webHost?.SendNativeEvent("native:dismiss", new { reason });
        FinishSplashOrDismiss(0);
    }

    private void SaveUserConfigFromStudio(string jsonString)
    {
        try
        {
            Directory.CreateDirectory(ConfigLoader.UserConfigDirectory);
            JsonObject existing = File.Exists(ConfigLoader.UserConfigFilePath)
                ? (JsonNode.Parse(File.ReadAllText(ConfigLoader.UserConfigFilePath)) as JsonObject ?? new JsonObject())
                : new JsonObject();

            if (JsonNode.Parse(jsonString) is JsonObject incoming)
            {
                foreach (var kv in incoming)
                {
                    existing[kv.Key] = kv.Value?.DeepClone();
                }
            }

            string tempPath = ConfigLoader.UserConfigFilePath + ".tmp";
            File.WriteAllText(tempPath, existing.ToJsonString(new JsonSerializerOptions { WriteIndented = true }));
            File.Move(tempPath, ConfigLoader.UserConfigFilePath, overwrite: true);
            _webHost?.SendNativeEvent("native:config-saved", new { path = ConfigLoader.UserConfigFilePath });
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[antigravity-hello] Warning: failed to save Studio config: {ex.Message}");
        }
    }

    private void LaunchAntigravityAndExit(int exitCode)
    {
        _hasLaunchedAntigravity = true;
        _ = AntigravityLauncher.Launch(_options.Config);
        DismissAndExit(exitCode);
    }

    private void DismissAndExit(int code)
    {
        if (_isExiting) return;
        _isExiting = true;

        if (_overlayForm is { } form && !form.IsDisposed)
        {
            form.FadeOutAndClose(0.18, () => Terminate(code));
        }
        else
        {
            Terminate(code);
        }
    }

    private void Terminate(int code)
    {
        ExitCode = code;
        _isExiting = true;
        TeardownOverlayOnly();
        _cornerCompanion?.Dispose();
        _cornerCompanion = null;
        ExitThread();
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            TeardownOverlayOnly();
            _cornerCompanion?.Dispose();
            _cornerCompanion = null;
        }
        base.Dispose(disposing);
    }
}

internal static class Program
{
    private const string DaemonMutexName = @"Local\AntigravityHelloDaemon";

    [STAThread]
    private static int Main(string[] args)
    {
        // Attach to parent console when invoked from terminal (for --help / --smoke-test output).
        bool wantsConsole = args.Any(a => a is "-h" or "--help" or "--smoke-test");
        if (wantsConsole)
        {
            NativeMethods.AttachConsole(NativeMethods.ATTACH_PARENT_PROCESS);
        }

        var options = ConfigLoader.Resolve(args);
        if (options.ShowHelp)
        {
            Console.WriteLine(RuntimeOptions.HelpText);
            return 0;
        }

        // Background daemon mode (--daemon): enforce single-instance safety via named Mutex.
        if (options.DaemonMode)
        {
            using var daemonMutex = new Mutex(initiallyOwned: true, name: DaemonMutexName, out bool createdNew);
            if (!createdNew)
            {
                return 0;
            }

            string? daemonCoreDir = ConfigLoader.ResolveCoreDirectory(options.CustomCoreDir);
            if (string.IsNullOrEmpty(daemonCoreDir))
            {
                Console.Error.WriteLine("[antigravity-hello] Error: Could not locate core/index.html.");
                return 1;
            }

            ApplicationConfiguration.Initialize();
            using var daemonContext = new SplashApplicationContext(options, daemonCoreDir);
            Application.Run(daemonContext);
            GC.KeepAlive(daemonMutex);
            return daemonContext.ExitCode;
        }

        bool isNormalLauncher = !options.SmokeTest && !options.Config.DemoMode && !options.Config.SettingsMode && !options.NoLaunch;
        bool startInCompanionMode = false;

        if (isNormalLauncher)
        {
            bool targetRunning = AntigravityLauncher.IsAlreadyRunning(options.Config.LaunchTarget.Windows);
            bool daemonRunning = IsDaemonAlreadyRunning();

            if (targetRunning)
            {
                // Antigravity is already running (not a cold launch): skip splash and focus Antigravity.
                _ = AntigravityLauncher.Launch(options.Config);
                if (daemonRunning)
                {
                    return 0;
                }
                startInCompanionMode = true;
            }
            else if (daemonRunning)
            {
                // Background daemon is already watching for cold launches: launch official Antigravity
                // and let the daemon play the splash animation once cleanly (zero duplicate overlays).
                _ = AntigravityLauncher.Launch(options.Config);
                return 0;
            }
        }

        string? coreDir = ConfigLoader.ResolveCoreDirectory(options.CustomCoreDir);
        if (string.IsNullOrEmpty(coreDir))
        {
            Console.Error.WriteLine("[antigravity-hello] Error: Could not locate core/index.html.");
            if (options.ShouldLaunchAntigravity && !startInCompanionMode)
            {
                _ = AntigravityLauncher.Launch(options.Config);
                return 0;
            }
            return 1;
        }

        ApplicationConfiguration.Initialize();
        using var context = new SplashApplicationContext(options, coreDir, startInCompanionMode);
        Application.Run(context);
        return context.ExitCode;
    }

    private static bool IsDaemonAlreadyRunning()
    {
        if (Mutex.TryOpenExisting(DaemonMutexName, out var existing))
        {
            existing.Dispose();
            return true;
        }
        return false;
    }
}

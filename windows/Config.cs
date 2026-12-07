using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Win32;

namespace AntigravityHello;

public sealed class AppConfig
{
    public string SchemaVersion { get; set; } = "1.0.0";
    public string Greeting { get; set; } = "hello";
    public string Separator { get; set; } = ", ";
    public string UserName { get; set; } = "abccd";
    public string Subtitle { get; set; } = "";
    public string Preset { get; set; } = "hello";
    public string Palette { get; set; } = "google";
    public string Theme { get; set; } = "auto";
    public bool DemoMode { get; set; } = false;
    public bool SettingsMode { get; set; } = false;
    public bool AutoStart { get; set; } = true;
    public SoundConfig Sound { get; set; } = new();
    public LaunchTargetConfig LaunchTarget { get; set; } = new();

    public sealed class SoundConfig
    {
        public bool Enabled { get; set; } = false;
        public double Volume { get; set; } = 0.35;
    }
    public TimingsConfig Timings { get; set; } = new();
    public GlassConfig Glass { get; set; } = new();
    public BehaviorConfig Behavior { get; set; } = new();

    public sealed class LaunchTargetConfig
    {
        public bool Enabled { get; set; } = true;
        public WindowsLaunchTarget Windows { get; set; } = new();

        public sealed class WindowsLaunchTarget
        {
            public string ExecutableName { get; set; } = "Antigravity.exe";
            public List<string> InstallPaths { get; set; } =
            [
                @"%LOCALAPPDATA%\Programs\Antigravity\Antigravity.exe",
                @"%PROGRAMFILES%\Antigravity\Antigravity.exe",
                @"%LOCALAPPDATA%\Antigravity\Antigravity.exe"
            ];
        }
    }

    public sealed class TimingsConfig
    {
        public int DesktopBlurMs { get; set; } = 350;
        public int WritingMs { get; set; } = 2150;
        public int WriteHoldMs { get; set; } = 300;
        public int MorphMs { get; set; } = 1000;
        public int LogoHoldMs { get; set; } = 450;
        public int EnterAntigravityMs { get; set; } = 1050;
    }

    public sealed class GlassConfig
    {
        public string NativeBlurMaterial { get; set; } = "acrylic";
        public double BackdropOpacity { get; set; } = 1.0;
        public double EnterBackdropOpacity { get; set; } = 0.38;
        public double SpecularIntensity { get; set; } = 1.0;
    }

    public sealed class BehaviorConfig
    {
        public bool AllowEscToCancel { get; set; } = true;
        public bool AllowClickToSkip { get; set; } = false;
        public string ReducedMotion { get; set; } = "system";
        public int FailsafeTimeoutMs { get; set; } = 15000;
    }

    public void MergeFrom(PartialAppConfig partial)
    {
        if (partial.SchemaVersion is not null) SchemaVersion = partial.SchemaVersion;
        if (partial.Greeting is not null) Greeting = partial.Greeting;
        if (partial.Separator is not null) Separator = partial.Separator;
        if (partial.UserName is not null) UserName = partial.UserName;
        if (partial.Subtitle is not null) Subtitle = partial.Subtitle;
        if (partial.Preset is not null) Preset = partial.Preset;
        if (partial.Palette is not null) Palette = partial.Palette;
        if (partial.Theme is not null) Theme = partial.Theme;
        if (partial.DemoMode.HasValue) DemoMode = partial.DemoMode.Value;
        if (partial.AutoStart.HasValue) AutoStart = partial.AutoStart.Value;
        if (partial.Sound is { } snd)
        {
            if (snd.Enabled.HasValue) Sound.Enabled = snd.Enabled.Value;
            if (snd.Volume.HasValue) Sound.Volume = Math.Clamp(snd.Volume.Value, 0.0, 1.0);
        }

        if (partial.LaunchTarget is { } lt)
        {
            if (lt.Enabled.HasValue) LaunchTarget.Enabled = lt.Enabled.Value;
            if (lt.Windows is { } w)
            {
                if (w.ExecutableName is not null) LaunchTarget.Windows.ExecutableName = w.ExecutableName;
                if (w.InstallPaths is not null) LaunchTarget.Windows.InstallPaths = new List<string>(w.InstallPaths);
            }
        }

        if (partial.Timings is { } t)
        {
            if (t.DesktopBlurMs.HasValue) Timings.DesktopBlurMs = t.DesktopBlurMs.Value;
            if (t.WritingMs.HasValue) Timings.WritingMs = t.WritingMs.Value;
            if (t.WriteHoldMs.HasValue) Timings.WriteHoldMs = t.WriteHoldMs.Value;
            if (t.MorphMs.HasValue) Timings.MorphMs = t.MorphMs.Value;
            if (t.LogoHoldMs.HasValue) Timings.LogoHoldMs = t.LogoHoldMs.Value;
            if (t.EnterAntigravityMs.HasValue)
            {
                var v = t.EnterAntigravityMs.Value;
                // Upgrade legacy defaults (950ms / 1450ms) to 1050ms so core/ pure icon dissolve
                // and native frosted glass settle stay 100% locked-step synchronized.
                Timings.EnterAntigravityMs = (v == 950 || v == 1450) ? 1050 : v;
            }
        }

        if (partial.Glass is { } g)
        {
            if (g.NativeBlurMaterial is not null) Glass.NativeBlurMaterial = g.NativeBlurMaterial;
            if (g.BackdropOpacity.HasValue) Glass.BackdropOpacity = Math.Clamp(g.BackdropOpacity.Value, 0.0, 1.0);
            if (g.EnterBackdropOpacity.HasValue) Glass.EnterBackdropOpacity = Math.Clamp(g.EnterBackdropOpacity.Value, 0.0, 1.0);
            if (g.SpecularIntensity.HasValue) Glass.SpecularIntensity = Math.Max(0.0, g.SpecularIntensity.Value);
        }

        if (partial.Behavior is { } b)
        {
            if (b.AllowEscToCancel.HasValue) Behavior.AllowEscToCancel = b.AllowEscToCancel.Value;
            if (b.AllowClickToSkip.HasValue) Behavior.AllowClickToSkip = b.AllowClickToSkip.Value;
            if (b.ReducedMotion is not null) Behavior.ReducedMotion = b.ReducedMotion;
            if (b.FailsafeTimeoutMs.HasValue) Behavior.FailsafeTimeoutMs = b.FailsafeTimeoutMs.Value;
        }
    }

    public string ResolveThemeName()
    {
        var lower = (Theme ?? "auto").Trim().ToLowerInvariant();
        if (lower is "dark" or "light") return lower;
        return IsWindowsDarkMode() ? "dark" : "light";
    }

    public static bool IsWindowsDarkMode()
    {
        try
        {
            using var key = Registry.CurrentUser.OpenSubKey(
                @"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize");
            if (key?.GetValue("AppsUseLightTheme") is int value)
            {
                return value == 0;
            }
        }
        catch
        {
            // Default to dark theme if registry read is unavailable.
        }
        return true;
    }

    /// <summary>
    /// Produces the exact payload injected into window.__ANTIGRAVITY_HELLO_CONFIG__ per ARCHITECTURE.md §5.1.
    /// </summary>
    public string ToBridgeJson(string resolvedTheme)
    {
        var payload = new
        {
            greeting = Greeting,
            separator = Separator,
            userName = UserName,
            subtitle = Subtitle,
            preset = Preset,
            palette = Palette,
            theme = Theme,
            resolvedTheme,
            demoMode = DemoMode,
            settingsMode = SettingsMode,
            autoStart = AutoStart,
            sound = new
            {
                enabled = Sound.Enabled,
                volume = Sound.Volume
            },
            timings = new
            {
                desktopBlurMs = Timings.DesktopBlurMs,
                writingMs = Timings.WritingMs,
                writeHoldMs = Timings.WriteHoldMs,
                morphMs = Timings.MorphMs,
                logoHoldMs = Timings.LogoHoldMs,
                enterAntigravityMs = Timings.EnterAntigravityMs
            },
            glass = new
            {
                backdropOpacity = Glass.BackdropOpacity,
                enterBackdropOpacity = Glass.EnterBackdropOpacity,
                specularIntensity = Glass.SpecularIntensity
            },
            behavior = new
            {
                allowEscToCancel = Behavior.AllowEscToCancel,
                allowClickToSkip = Behavior.AllowClickToSkip,
                reducedMotion = Behavior.ReducedMotion
            }
        };

        return JsonSerializer.Serialize(payload);
    }
}

public sealed class PartialAppConfig
{
    public string? SchemaVersion { get; set; }
    public string? Greeting { get; set; }
    public string? Separator { get; set; }
    public string? UserName { get; set; }
    public string? Subtitle { get; set; }
    public string? Preset { get; set; }
    public string? Palette { get; set; }
    public string? Theme { get; set; }
    public bool? DemoMode { get; set; }
    public bool? AutoStart { get; set; }
    public PartialSound? Sound { get; set; }
    public PartialLaunchTarget? LaunchTarget { get; set; }

    public sealed class PartialSound
    {
        public bool? Enabled { get; set; }
        public double? Volume { get; set; }
    }
    public PartialTimings? Timings { get; set; }
    public PartialGlass? Glass { get; set; }
    public PartialBehavior? Behavior { get; set; }

    public sealed class PartialLaunchTarget
    {
        public bool? Enabled { get; set; }
        public PartialWindowsLaunchTarget? Windows { get; set; }

        public sealed class PartialWindowsLaunchTarget
        {
            public string? ExecutableName { get; set; }
            public List<string>? InstallPaths { get; set; }
        }
    }

    public sealed class PartialTimings
    {
        public int? DesktopBlurMs { get; set; }
        public int? WritingMs { get; set; }
        public int? WriteHoldMs { get; set; }
        public int? MorphMs { get; set; }
        public int? LogoHoldMs { get; set; }
        public int? EnterAntigravityMs { get; set; }
    }

    public sealed class PartialGlass
    {
        public string? NativeBlurMaterial { get; set; }
        public double? BackdropOpacity { get; set; }
        public double? EnterBackdropOpacity { get; set; }
        public double? SpecularIntensity { get; set; }
    }

    public sealed class PartialBehavior
    {
        public bool? AllowEscToCancel { get; set; }
        public bool? AllowClickToSkip { get; set; }
        public string? ReducedMotion { get; set; }
        public int? FailsafeTimeoutMs { get; set; }
    }
}

public sealed class RuntimeOptions
{
    public AppConfig Config { get; init; } = new();
    public bool NoLaunch { get; set; }
    public bool ForceLaunch { get; init; }
    public bool StayOpen { get; set; }
    public bool SmokeTest { get; init; }
    public bool DaemonMode { get; set; }
    public string? CustomCoreDir { get; set; }
    public bool ShowHelp { get; init; }

    public bool ShouldLaunchAntigravity
    {
        get
        {
            if (SmokeTest) return false;
            if (DaemonMode) return false;
            if (Config.SettingsMode) return false;
            if (NoLaunch) return false;
            if (ForceLaunch) return true;
            if (Config.DemoMode) return false;
            return Config.LaunchTarget.Enabled;
        }
    }

    public const string HelpText = """
Antigravity Hello — Native Windows Translucent Overlay & Launcher

USAGE:
  AntigravityHello.exe [options]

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
  --daemon              Run quietly in background (corner button + auto-splash on cold launch)
  --config <path>       Load explicit JSON config file
  --core-dir <path>     Override path to core/ web engine directory
  --smoke-test          Verify bridge:ready and exit cleanly with code 0
  -h, --help            Print this help message

CONFIG PRECEDENCE (highest first):
  1. CLI flags
  2. --config <path>
  3. %USERPROFILE%\.config\antigravity-hello\config.json
  4. <ExeDir>\config.json or <repo>\config.json
  5. Built-in defaults
""";
}

public static class ConfigLoader
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        ReadCommentHandling = JsonCommentHandling.Skip,
        AllowTrailingCommas = true
    };

    public static string UserConfigDirectory =>
        Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
            ".config",
            "antigravity-hello");

    public static string UserConfigFilePath => Path.Combine(UserConfigDirectory, "config.json");

    public static RuntimeOptions Resolve(string[] args, bool allowShiftShortcut = true)
    {
        string? explicitConfigPath = null;
        string? cliName = null;
        string? cliGreeting = null;
        string? cliSeparator = null;
        string? cliSubtitle = null;
        string? cliPreset = null;
        string? cliPalette = null;
        string? cliTheme = null;
        bool? cliSound = null;
        bool cliSettings = false;
        bool cliDemo = false;
        bool cliNoLaunch = false;
        bool cliForceLaunch = false;
        bool cliStayOpen = false;
        bool cliSmokeTest = false;
        bool cliDaemon = false;
        string? cliCoreDir = null;
        bool showHelp = false;

        for (int i = 0; i < args.Length; i++)
        {
            switch (args[i])
            {
                case "--name" when i + 1 < args.Length:
                    cliName = args[++i];
                    break;
                case "--greeting" when i + 1 < args.Length:
                    cliGreeting = args[++i];
                    break;
                case "--separator" when i + 1 < args.Length:
                    cliSeparator = args[++i];
                    break;
                case "--subtitle" when i + 1 < args.Length:
                    cliSubtitle = args[++i];
                    break;
                case "--preset" when i + 1 < args.Length:
                    cliPreset = args[++i];
                    break;
                case "--palette" when i + 1 < args.Length:
                    cliPalette = args[++i];
                    break;
                case "--theme" when i + 1 < args.Length:
                    cliTheme = args[++i];
                    break;
                case "--sound":
                    cliSound = true;
                    break;
                case "--no-sound":
                    cliSound = false;
                    break;
                case "--settings":
                    cliSettings = true;
                    break;
                case "--config" when i + 1 < args.Length:
                    explicitConfigPath = Environment.ExpandEnvironmentVariables(args[++i]);
                    break;
                case "--core-dir" when i + 1 < args.Length:
                    cliCoreDir = Environment.ExpandEnvironmentVariables(args[++i]);
                    break;
                case "--demo":
                    cliDemo = true;
                    break;
                case "--no-launch":
                    cliNoLaunch = true;
                    break;
                case "--launch":
                    cliForceLaunch = true;
                    break;
                case "--stay-open":
                    cliStayOpen = true;
                    break;
                case "--smoke-test":
                    cliSmokeTest = true;
                    break;
                case "--daemon":
                    cliDaemon = true;
                    break;
                case "-h":
                case "--help":
                    showHelp = true;
                    break;
            }
        }

        // Layer 5: Built-in defaults
        var resolved = new AppConfig();

        // Layer 4: Bundled / project config files
        foreach (var path in DiscoverProjectConfigPaths())
        {
            MergeJsonFile(path, resolved);
        }

        // Layer 3: User config (%USERPROFILE%\.config\antigravity-hello\config.json)
        MergeJsonFile(UserConfigFilePath, resolved);

        // Layer 2: Explicit --config <path>
        if (!string.IsNullOrWhiteSpace(explicitConfigPath))
        {
            MergeJsonFile(explicitConfigPath, resolved);
        }

        // Layer 1: CLI overrides (highest priority)
        if (cliName is not null) resolved.UserName = cliName;
        if (cliGreeting is not null) resolved.Greeting = cliGreeting;
        if (cliSeparator is not null) resolved.Separator = cliSeparator;
        if (cliSubtitle is not null) resolved.Subtitle = cliSubtitle;
        if (cliPreset is not null)
        {
            var lp = cliPreset.ToLowerInvariant();
            if (lp is "hello" or "orbit" or "horizon") resolved.Preset = lp;
        }
        if (cliPalette is not null)
        {
            var lpal = cliPalette.ToLowerInvariant();
            if (lpal is "google" or "monochrome" or "aurora" or "sunset") resolved.Palette = lpal;
        }
        if (cliTheme is "auto" or "light" or "dark") resolved.Theme = cliTheme;
        if (cliSound.HasValue) resolved.Sound.Enabled = cliSound.Value;
        if (cliDemo) resolved.DemoMode = true;
        if (allowShiftShortcut && !cliSmokeTest && !cliDaemon && (Control.ModifierKeys & Keys.Shift) != 0)
        {
            cliSettings = true;
        }
        if (cliSettings)
        {
            resolved.SettingsMode = true;
            resolved.DemoMode = true;
            cliStayOpen = true;
        }

        return new RuntimeOptions
        {
            Config = resolved,
            NoLaunch = cliNoLaunch,
            ForceLaunch = cliForceLaunch,
            StayOpen = cliStayOpen,
            SmokeTest = cliSmokeTest,
            DaemonMode = cliDaemon,
            CustomCoreDir = cliCoreDir,
            ShowHelp = showHelp
        };
    }

    public static string? LocateRepoRoot()
    {
        var dir = AppContext.BaseDirectory;
        for (int depth = 0; depth < 6 && !string.IsNullOrEmpty(dir); depth++)
        {
            var coreIndex = Path.Combine(dir, "core", "index.html");
            var archDoc = Path.Combine(dir, "ARCHITECTURE.md");
            if (File.Exists(coreIndex) || File.Exists(archDoc))
            {
                return dir;
            }
            dir = Directory.GetParent(dir.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar))?.FullName;
        }
        return null;
    }

    public static string? ResolveCoreDirectory(string? overrideDir)
    {
        if (!string.IsNullOrWhiteSpace(overrideDir))
        {
            var full = Path.GetFullPath(overrideDir);
            if (File.Exists(Path.Combine(full, "index.html"))) return full;
        }

        var bundled = Path.Combine(AppContext.BaseDirectory, "core");
        if (File.Exists(Path.Combine(bundled, "index.html"))) return Path.GetFullPath(bundled);

        if (LocateRepoRoot() is { } repoRoot)
        {
            var repoCore = Path.Combine(repoRoot, "core");
            if (File.Exists(Path.Combine(repoCore, "index.html"))) return Path.GetFullPath(repoCore);
        }

        return null;
    }

    private static IEnumerable<string> DiscoverProjectConfigPaths()
    {
        var paths = new List<string>();
        if (LocateRepoRoot() is { } repoRoot)
        {
            paths.Add(Path.Combine(repoRoot, "config.example.json"));
            paths.Add(Path.Combine(repoRoot, "config.json"));
        }

        var exeDir = AppContext.BaseDirectory;
        paths.Add(Path.Combine(exeDir, "config.example.json"));
        paths.Add(Path.Combine(exeDir, "config.json"));
        return paths;
    }

    private static void MergeJsonFile(string path, AppConfig target)
    {
        if (!File.Exists(path)) return;
        try
        {
            var json = File.ReadAllText(path);
            var partial = JsonSerializer.Deserialize<PartialAppConfig>(json, JsonOptions);
            if (partial is not null)
            {
                target.MergeFrom(partial);
            }
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[antigravity-hello] Warning: failed to parse config at {path}: {ex.Message}");
        }
    }
}

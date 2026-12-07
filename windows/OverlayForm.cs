using System.Diagnostics;
using System.Runtime.InteropServices;

namespace AntigravityHello;

/// <summary>
/// Window-scoped native Windows frosted-glass overlay window (NON-fullscreen):
///   - Matches Antigravity's exact window bounds (via WindowBoundsTracker)
///   - Native Windows 11 rounded corners (DWMWA_WINDOW_CORNER_PREFERENCE = DWMWCP_ROUND)
///   - Native DWM Acrylic backdrop (DWMSBT_TRANSIENTWINDOW on Win11 22H2+,
///     falling back to SetWindowCompositionAttribute ACCENT_ENABLE_ACRYLICBLURBEHIND on Win10)
///   - Smooth 60fps Apple ease-out opacity fade-in and Stage 4 translucent dissolve
///   - Click-through handoff (WS_EX_TRANSPARENT) during Stage 4
/// </summary>
public sealed class OverlayForm : Form
{
    private readonly AppConfig _config;
    private bool _stayOpen;
    private readonly Stopwatch _animClock = new();
    private readonly System.Windows.Forms.Timer _animTimer;

    private double _animDurationSec = 0.45;
    private Action<double>? _animTick;
    private Action? _animComplete;

    private readonly Stopwatch _boundsClock = new();
    private readonly System.Windows.Forms.Timer _boundsTimer;
    private Rectangle _boundsStart;
    private Rectangle _boundsTarget;
    private double _boundsDurationSec = 0.25;

    private bool _hasRevealed;
    private bool _isInDesktopBlurFade;
    private bool _isInStage4Transition;
    private bool _isDismissing;
    private bool _isClickThrough;

    public string ActiveBlurBackendDescription { get; private set; } = "uninitialized";
    public int ResolvedCornerRadiusPx { get; private set; } = 8;

    public event Action<string>? UserDismissRequested;
    public event Action? ReplayRequested;
    public event Action? PauseToggleRequested;
    public event Action? OpenSettingsRequested;

    public OverlayForm(AppConfig config, Rectangle initialBounds, bool stayOpen)
    {
        _config = config;
        _stayOpen = stayOpen;

        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        Bounds = initialBounds;
        ShowInTaskbar = false;
        TopMost = true;
        KeyPreview = true;
        DoubleBuffered = true;
        BackColor = Color.Black;

        // Zero-flash guarantee: start invisible until bridge:ready / stage:desktop-blur.
        Opacity = 0.0;

        _animTimer = new System.Windows.Forms.Timer { Interval = 16 };
        _animTimer.Tick += OnAnimationTick;

        _boundsTimer = new System.Windows.Forms.Timer { Interval = 16 };
        _boundsTimer.Tick += OnBoundsAnimationTick;
    }

    protected override CreateParams CreateParams
    {
        get
        {
            var cp = base.CreateParams;
            // Hide from Alt-Tab switcher and enable layered opacity composition.
            cp.ExStyle |= NativeMethods.WS_EX_TOOLWINDOW | NativeMethods.WS_EX_LAYERED;
            return cp;
        }
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        ApplyDwmBackdropAndCorners();
    }

    protected override void OnKeyDown(KeyEventArgs e)
    {
        base.OnKeyDown(e);

        if (_config.SettingsMode)
        {
            if (e.KeyCode == Keys.Escape)
            {
                e.Handled = true;
                UserDismissRequested?.Invoke("esc");
            }
            return;
        }

        if (e.Control && e.KeyCode == Keys.Oemcomma)
        {
            e.Handled = true;
            OpenSettingsRequested?.Invoke();
            return;
        }

        if (e.KeyCode == Keys.Escape)
        {
            if (_config.Behavior.AllowEscToCancel || _config.DemoMode || _stayOpen)
            {
                e.Handled = true;
                UserDismissRequested?.Invoke("esc");
            }
        }
        else if (e.KeyCode == Keys.R && e.Modifiers == Keys.None && (_config.DemoMode || _stayOpen))
        {
            e.Handled = true;
            ReplayRequested?.Invoke();
        }
        else if (e.KeyCode == Keys.Space && (_config.DemoMode || _stayOpen))
        {
            e.Handled = true;
            PauseToggleRequested?.Invoke();
        }
    }

    protected override void OnMouseDown(MouseEventArgs e)
    {
        base.OnMouseDown(e);
        if (e.Button == MouseButtons.Left && _config.Behavior.AllowClickToSkip)
        {
            UserDismissRequested?.Invoke("click");
        }
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            _animTimer.Stop();
            _animTimer.Dispose();
            _boundsTimer.Stop();
            _boundsTimer.Dispose();
        }
        base.Dispose(disposing);
    }

    public void RefreshThemeAppearance()
    {
        if (IsHandleCreated)
        {
            ApplyDwmBackdropAndCorners();
        }
    }

    private void ApplyDwmBackdropAndCorners()
    {
        bool isDark = _config.ResolveThemeName() == "dark";
        int darkFlag = isDark ? 1 : 0;
        _ = NativeMethods.DwmSetWindowAttribute(
            Handle,
            NativeMethods.DWMWA_USE_IMMERSIVE_DARK_MODE,
            ref darkFlag,
            sizeof(int));

        // Extend DWM glass frame into the entire client area so Acrylic/Mica renders behind transparent WebView2.
        var margins = new NativeMethods.MARGINS
        {
            LeftWidth = -1,
            RightWidth = -1,
            TopHeight = -1,
            BottomHeight = -1
        };
        _ = NativeMethods.DwmExtendFrameIntoClientArea(Handle, ref margins);

        // Windows 11 native rounded corners (8px continuous corner preference).
        int cornerPref = NativeMethods.DWMWCP_ROUND;
        int cornerHr = NativeMethods.DwmSetWindowAttribute(
            Handle,
            NativeMethods.DWMWA_WINDOW_CORNER_PREFERENCE,
            ref cornerPref,
            sizeof(int));
        ResolvedCornerRadiusPx = cornerHr == 0 ? 8 : 0;

        // Subtle translucent glass border matching theme (Windows 11 22000+).
        int borderColor = isDark ? 0x0033302B : 0x00E8E2DC; // COLORREF (0x00BBGGRR)
        _ = NativeMethods.DwmSetWindowAttribute(
            Handle,
            NativeMethods.DWMWA_BORDER_COLOR,
            ref borderColor,
            sizeof(int));

        // Windows 11 22H2+ (Build 22621+): DWMWA_SYSTEMBACKDROP_TYPE
        int backdropType = (_config.Glass.NativeBlurMaterial ?? "acrylic").ToLowerInvariant() switch
        {
            "mica" => NativeMethods.DWMSBT_MAINWINDOW,
            "tabbed" => NativeMethods.DWMSBT_TABBEDWINDOW,
            _ => NativeMethods.DWMSBT_TRANSIENTWINDOW // Acrylic frosted glass
        };

        int backdropHr = NativeMethods.DwmSetWindowAttribute(
            Handle,
            NativeMethods.DWMWA_SYSTEMBACKDROP_TYPE,
            ref backdropType,
            sizeof(int));

        if (backdropHr == 0)
        {
            ActiveBlurBackendDescription = $"dwm-systembackdrop(type={backdropType},cornerPref={cornerPref},dark={isDark})";
            return;
        }

        // Fallback for Windows 10 / Windows 11 21H2: SetWindowCompositionAttribute Acrylic
        ApplyWin10AcrylicFallback(isDark);
    }

    private void ApplyWin10AcrylicFallback(bool isDark)
    {
        try
        {
            // ABGR tint: subtle dark obsidian or light porcelain frosted glaze
            uint tint = isDark ? 0x9916100Eu : 0xB8FCF8F6u;
            var accent = new NativeMethods.AccentPolicy
            {
                AccentState = NativeMethods.AccentState.ACCENT_ENABLE_ACRYLICBLURBEHIND,
                AccentFlags = 2,
                GradientColor = tint,
                AnimationId = 0
            };

            int size = Marshal.SizeOf<NativeMethods.AccentPolicy>();
            IntPtr ptr = Marshal.AllocHGlobal(size);
            try
            {
                Marshal.StructureToPtr(accent, ptr, false);
                var data = new NativeMethods.WindowCompositionAttributeData
                {
                    Attribute = NativeMethods.WindowCompositionAttribute.WCA_ACCENT_POLICY,
                    SizeOfData = size,
                    Data = ptr
                };
                _ = NativeMethods.SetWindowCompositionAttribute(Handle, ref data);
                ActiveBlurBackendDescription = $"wca-acrylic-fallback(dark={isDark})";
            }
            finally
            {
                Marshal.FreeHGlobal(ptr);
            }
        }
        catch
        {
            ActiveBlurBackendDescription = "solid-translucent-fallback";
        }
    }

    public void SetClickThrough(bool enabled)
    {
        if (_isClickThrough == enabled || !IsHandleCreated) return;
        _isClickThrough = enabled;

        long exStyle = NativeMethods.GetWindowLongPtr(Handle, NativeMethods.GWL_EXSTYLE).ToInt64();
        if (enabled)
            exStyle |= NativeMethods.WS_EX_TRANSPARENT;
        else
            exStyle &= ~NativeMethods.WS_EX_TRANSPARENT;

        NativeMethods.SetWindowLongPtr(Handle, NativeMethods.GWL_EXSTYLE, new IntPtr(exStyle));
    }

    public void RevealIfNeeded()
    {
        if (_hasRevealed || _isDismissing) return;
        _hasRevealed = true;
        StartAnimation(0.20, p =>
        {
            if (!_isDismissing) Opacity = EaseOutExpoSoft(p);
        });
    }

    public void AnimateDesktopBlur(int durationMs)
    {
        if (_isDismissing) return;
        _hasRevealed = true;
        _isInStage4Transition = false;
        _isInDesktopBlurFade = true;

        double seconds = Math.Max(0.18, durationMs / 1000.0);
        StartAnimation(seconds,
            p =>
            {
                if (!_isDismissing) Opacity = EaseOutExpoSoft(p);
            },
            () =>
            {
                if (_isDismissing) return;
                _isInDesktopBlurFade = false;
                Opacity = 1.0;
            });
    }

    public void AnimateEnterAntigravity(int durationMs, Action onComplete)
    {
        if (_isDismissing) return;
        _isInStage4Transition = true;
        TopMost = true;

        if (!_stayOpen)
        {
            SetClickThrough(true);
        }

        double totalSeconds = Math.Max(1.05, durationMs / 1000.0);
        StartAnimation(totalSeconds,
            p =>
            {
                if (_isDismissing) return;
                if (_stayOpen)
                {
                    Opacity = 1.0 - 0.12 * EaseOutExpoSoft(p);
                }
                else
                {
                    // Synchronized with core/'s pure icon lift-and-melt dissolve.
                    double windowFade = EaseInOutSine(Math.Max(0.0, (p - 0.14) / 0.86));
                    Opacity = Math.Clamp(1.0 - windowFade, 0.0, 1.0);
                }
            },
            () =>
            {
                if (_isDismissing) return;
                _isInStage4Transition = false;
                if (!_stayOpen)
                {
                    Opacity = 0.0;
                }
                onComplete();
            });
    }

    public void AnimateToWindowBounds(Rectangle targetBounds, double durationSec = 0.25)
    {
        if (_isDismissing) return;
        _boundsStart = Bounds;
        _boundsTarget = targetBounds;
        _boundsDurationSec = Math.Max(0.05, durationSec);
        _boundsClock.Restart();
        _boundsTimer.Start();
    }

    public void EnableStayOpenMode()
    {
        _stayOpen = true;
        SetClickThrough(false);
        Opacity = 1.0;
        Show();
        Activate();
    }

    public void ResetForReplay()
    {
        _animTimer.Stop();
        _isDismissing = false;
        _isInDesktopBlurFade = false;
        _isInStage4Transition = false;
        _hasRevealed = true;
        SetClickThrough(false);
        TopMost = true;
        Opacity = 0.0;
        Show();
        Activate();
    }

    public void FadeOutAndClose(double durationSec, Action onComplete)
    {
        if (_isDismissing) return;
        _isDismissing = true;
        SetClickThrough(true);

        double startOpacity = Opacity;
        StartAnimation(durationSec,
            p => Opacity = Math.Clamp(startOpacity * (1.0 - EaseOutExpoSoft(p)), 0.0, 1.0),
            () =>
            {
                Hide();
                onComplete();
            });
    }

    private void StartAnimation(double durationSec, Action<double> tick, Action? onComplete = null)
    {
        _animTimer.Stop();
        _animDurationSec = Math.Max(0.05, durationSec);
        _animTick = tick;
        _animComplete = onComplete;
        _animClock.Restart();
        _animTick(0.0);
        _animTimer.Start();
    }

    private void OnAnimationTick(object? sender, EventArgs e)
    {
        double p = Math.Clamp(_animClock.Elapsed.TotalSeconds / _animDurationSec, 0.0, 1.0);
        _animTick?.Invoke(p);
        if (p >= 1.0)
        {
            _animTimer.Stop();
            var cb = _animComplete;
            _animComplete = null;
            cb?.Invoke();
        }
    }

    private void OnBoundsAnimationTick(object? sender, EventArgs e)
    {
        double p = Math.Clamp(_boundsClock.Elapsed.TotalSeconds / _boundsDurationSec, 0.0, 1.0);
        double eased = EaseOutExpoSoft(p);

        int x = (int)Math.Round(_boundsStart.X + (_boundsTarget.X - _boundsStart.X) * eased);
        int y = (int)Math.Round(_boundsStart.Y + (_boundsTarget.Y - _boundsStart.Y) * eased);
        int w = (int)Math.Round(_boundsStart.Width + (_boundsTarget.Width - _boundsStart.Width) * eased);
        int h = (int)Math.Round(_boundsStart.Height + (_boundsTarget.Height - _boundsStart.Height) * eased);
        Bounds = new Rectangle(x, y, w, h);

        if (p >= 1.0)
        {
            _boundsTimer.Stop();
        }
    }

    private static double EaseOutExpoSoft(double t)
    {
        double c = Math.Clamp(t, 0.0, 1.0);
        return 1.0 - Math.Pow(1.0 - c, 3.2);
    }

    private static double EaseInOutSine(double t)
    {
        double c = Math.Clamp(t, 0.0, 1.0);
        return -(Math.Cos(Math.PI * c) - 1.0) * 0.5;
    }
}

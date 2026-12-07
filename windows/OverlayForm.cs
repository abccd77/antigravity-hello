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
    private readonly bool _isFullscreen;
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
    private bool _isDismissing;
    private bool _isClickThrough;

    public string ActiveBlurBackendDescription { get; private set; } = "uninitialized";
    public int ResolvedCornerRadiusPx { get; private set; } = 8;

    public event Action<string>? UserDismissRequested;
    public event Action? ReplayRequested;
    public event Action? PauseToggleRequested;
    public event Action? OpenSettingsRequested;

    public OverlayForm(AppConfig config, Rectangle initialBounds, bool stayOpen, bool isFullscreen = false)
    {
        _config = config;
        _isFullscreen = isFullscreen;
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

        // Use Antigravity's native interior surface color (#13151B dark / #F6F8FC light)
        // instead of desktop-bleeding Acrylic so the transition into Antigravity is seamless.
        BackColor = isDark
            ? Color.FromArgb(19, 21, 27)
            : Color.FromArgb(246, 248, 252);

        // Windows 11 native rounded corners for windowed mode; sharp edge-to-edge for fullscreen.
        int cornerPref = _isFullscreen ? NativeMethods.DWMWCP_DONOTROUND : NativeMethods.DWMWCP_ROUND;
        int cornerHr = NativeMethods.DwmSetWindowAttribute(
            Handle,
            NativeMethods.DWMWA_WINDOW_CORNER_PREFERENCE,
            ref cornerPref,
            sizeof(int));
        ResolvedCornerRadiusPx = (!_isFullscreen && cornerHr == 0) ? 8 : 0;

        // Subtle hairline border matching theme in windowed mode (Windows 11 22000+).
        if (!_isFullscreen)
        {
            int borderColor = isDark ? 0x002D2824 : 0x00E8E2DC; // COLORREF (0x00BBGGRR)
            _ = NativeMethods.DwmSetWindowAttribute(
                Handle,
                NativeMethods.DWMWA_BORDER_COLOR,
                ref borderColor,
                sizeof(int));
        }

        // Disable behind-window desktop Acrylic so the desktop never bleeds through.
        int backdropType = NativeMethods.DWMSBT_NONE;
        _ = NativeMethods.DwmSetWindowAttribute(
            Handle,
            NativeMethods.DWMWA_SYSTEMBACKDROP_TYPE,
            ref backdropType,
            sizeof(int));

        ActiveBlurBackendDescription = $"antigravity-surface(cornerPref={cornerPref},dark={isDark})";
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

        double seconds = Math.Max(0.18, durationMs / 1000.0);
        StartAnimation(seconds,
            p =>
            {
                if (!_isDismissing) Opacity = EaseOutExpoSoft(p);
            },
            () =>
            {
                if (_isDismissing) return;
                Opacity = 1.0;
            });
    }

    public void AnimateEnterAntigravity(int durationMs, Action onComplete)
    {
        if (_isDismissing) return;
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
                    // Keep solid Antigravity interior surface in stay-open mode (no desktop bleed-through).
                    Opacity = 1.0;
                }
                else
                {
                    // Single continuous cross-dissolve directly into Antigravity's live workspace.
                    double windowFade = EaseInOutSine(Math.Max(0.0, (p - 0.10) / 0.90));
                    Opacity = Math.Clamp(1.0 - windowFade, 0.0, 1.0);
                }
            },
            () =>
            {
                if (_isDismissing) return;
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

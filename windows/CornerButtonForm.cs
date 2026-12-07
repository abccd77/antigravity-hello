using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;

namespace AntigravityHello;

/// <summary>
/// Safe, zero-injection 30x30 rounded frosted floating corner button pinned to the bottom-right
/// corner of Antigravity's live window ONLY while Antigravity.exe is the foreground window.
/// Mirrors macOS CornerButtonWindow.swift (4-color Google dots glyph, subtle hover opacity,
/// non-activating topmost tool window).
/// </summary>
public sealed class CornerButtonForm : Form
{
    public const int ButtonSize = 30;
    private const double IdleOpacity = 0.84;
    private const double HoverOpacity = 1.0;
    private const int MarginRightPx = 18;
    private const int MarginBottomPx = 18;

    private readonly System.Windows.Forms.Timer _hoverAnimTimer;
    private readonly ToolTip _toolTip;
    private Region? _circleRegion;
    private bool _isHovered;
    private double _targetOpacity = IdleOpacity;
    private Point _lastPosition = new(int.MinValue, int.MinValue);

    public event Action? OpenStudioRequested;

    public CornerButtonForm()
    {
        AutoScaleMode = AutoScaleMode.None;
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        ClientSize = new Size(ButtonSize, ButtonSize);
        MinimumSize = new Size(ButtonSize, ButtonSize);
        MaximumSize = new Size(ButtonSize, ButtonSize);
        ShowInTaskbar = false;
        TopMost = true;
        DoubleBuffered = true;
        Cursor = Cursors.Hand;
        BackColor = AppConfig.IsWindowsDarkMode()
            ? Color.FromArgb(24, 24, 28)
            : Color.FromArgb(246, 244, 242);
        Opacity = IdleOpacity;

        ApplyCircularRegion();

        _toolTip = new ToolTip
        {
            ShowAlways = true,
            InitialDelay = 350,
            ReshowDelay = 120
        };
        _toolTip.SetToolTip(this, "Antigravity Hello — Switch Animation & Theme");

        _hoverAnimTimer = new System.Windows.Forms.Timer { Interval = 16 };
        _hoverAnimTimer.Tick += OnHoverAnimTick;
    }

    protected override bool ShowWithoutActivation => true;

    protected override CreateParams CreateParams
    {
        get
        {
            var cp = base.CreateParams;
            cp.ExStyle |= NativeMethods.WS_EX_TOOLWINDOW
                        | NativeMethods.WS_EX_NOACTIVATE
                        | NativeMethods.WS_EX_LAYERED;
            return cp;
        }
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == NativeMethods.WM_MOUSEACTIVATE)
        {
            m.Result = (IntPtr)NativeMethods.MA_NOACTIVATE;
            return;
        }

        base.WndProc(ref m);
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        ApplyDwmFrost();
    }

    protected override void OnMouseEnter(EventArgs e)
    {
        base.OnMouseEnter(e);
        _isHovered = true;
        _targetOpacity = HoverOpacity;
        _hoverAnimTimer.Start();
        Invalidate();
    }

    protected override void OnMouseLeave(EventArgs e)
    {
        base.OnMouseLeave(e);
        _isHovered = false;
        _targetOpacity = IdleOpacity;
        _hoverAnimTimer.Start();
        Invalidate();
    }

    protected override void OnMouseUp(MouseEventArgs e)
    {
        base.OnMouseUp(e);
        if (e.Button == MouseButtons.Left && ClientRectangle.Contains(e.Location))
        {
            OpenStudioRequested?.Invoke();
        }
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        base.OnPaint(e);

        var g = e.Graphics;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.PixelOffsetMode = PixelOffsetMode.HighQuality;

        bool isDark = AppConfig.IsWindowsDarkMode();

        // Frosted circular pill surface
        var pillRect = new RectangleF(0.5f, 0.5f, ButtonSize - 1f, ButtonSize - 1f);
        Color fill = isDark
            ? Color.FromArgb(_isHovered ? 235 : 210, 28, 28, 34)
            : Color.FromArgb(_isHovered ? 245 : 225, 250, 248, 246);
        using (var bgBrush = new SolidBrush(fill))
        {
            g.FillEllipse(bgBrush, pillRect);
        }

        // Subtle 1px rim matching macOS white(0.32) border
        Color rim = isDark
            ? Color.FromArgb(_isHovered ? 120 : 82, 255, 255, 255)
            : Color.FromArgb(_isHovered ? 96 : 60, 0, 0, 0);
        using (var borderPen = new Pen(rim, 1.0f))
        {
            g.DrawEllipse(borderPen, pillRect);
        }

        // Minimalist 4-color Google dots glyph (zero external assets)
        float cx = ButtonSize * 0.5f;
        float cy = ButtonSize * 0.5f;
        const float dotDiameter = 4.7f;
        const float dotRadius = dotDiameter * 0.5f;

        (float dx, float dy, Color color)[] dots =
        [
            (-3.8f, -3.8f, Color.FromArgb(242, 66, 133, 244)), // Blue (top-left)
            ( 3.8f, -3.8f, Color.FromArgb(242, 234, 67, 53)),  // Red (top-right)
            (-3.8f,  3.8f, Color.FromArgb(242, 52, 168, 83)),  // Green (bottom-left)
            ( 3.8f,  3.8f, Color.FromArgb(242, 251, 188, 5))   // Yellow (bottom-right)
        ];

        foreach (var (dx, dy, color) in dots)
        {
            using var dotBrush = new SolidBrush(color);
            g.FillEllipse(
                dotBrush,
                cx + dx - dotRadius,
                cy + dy - dotRadius,
                dotDiameter,
                dotDiameter);
        }
    }

    public void PositionInBottomRight(Rectangle targetRect)
    {
        int x = targetRect.Right - ButtonSize - MarginRightPx;
        int y = targetRect.Bottom - ButtonSize - MarginBottomPx;
        var next = new Point(x, y);

        if (!Visible)
        {
            Location = next;
            _lastPosition = next;
            Show();
        }
        else if (_lastPosition != next)
        {
            _lastPosition = next;
            Location = next;
        }

        if (IsHandleCreated)
        {
            NativeMethods.SetWindowPos(
                Handle,
                NativeMethods.HWND_TOPMOST,
                x,
                y,
                0,
                0,
                NativeMethods.SWP_NOSIZE | NativeMethods.SWP_NOACTIVATE | NativeMethods.SWP_SHOWWINDOW);
        }
    }

    public void HideImmediately()
    {
        if (Visible)
        {
            Hide();
        }
        _isHovered = false;
        _targetOpacity = IdleOpacity;
        _hoverAnimTimer.Stop();
        Opacity = IdleOpacity;
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            _hoverAnimTimer.Stop();
            _hoverAnimTimer.Dispose();
            _toolTip.Dispose();
            _circleRegion?.Dispose();
            _circleRegion = null;
        }
        base.Dispose(disposing);
    }

    private void ApplyCircularRegion()
    {
        using var path = new GraphicsPath();
        path.AddEllipse(0, 0, ButtonSize, ButtonSize);
        _circleRegion?.Dispose();
        _circleRegion = new Region(path);
        Region = _circleRegion;
    }

    private void ApplyDwmFrost()
    {
        bool isDark = AppConfig.IsWindowsDarkMode();
        int darkFlag = isDark ? 1 : 0;
        _ = NativeMethods.DwmSetWindowAttribute(
            Handle,
            NativeMethods.DWMWA_USE_IMMERSIVE_DARK_MODE,
            ref darkFlag,
            sizeof(int));

        var margins = new NativeMethods.MARGINS
        {
            LeftWidth = -1,
            RightWidth = -1,
            TopHeight = -1,
            BottomHeight = -1
        };
        _ = NativeMethods.DwmExtendFrameIntoClientArea(Handle, ref margins);

        int backdropType = NativeMethods.DWMSBT_TRANSIENTWINDOW;
        int hr = NativeMethods.DwmSetWindowAttribute(
            Handle,
            NativeMethods.DWMWA_SYSTEMBACKDROP_TYPE,
            ref backdropType,
            sizeof(int));

        if (hr != 0)
        {
            ApplyWin10AcrylicFallback(isDark);
        }
    }

    private void ApplyWin10AcrylicFallback(bool isDark)
    {
        try
        {
            uint tint = isDark ? 0xAA18181Eu : 0xCCF6F4F2u;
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
            }
            finally
            {
                Marshal.FreeHGlobal(ptr);
            }
        }
        catch
        {
            // Solid GDI+ translucent pill fallback remains active.
        }
    }

    private void OnHoverAnimTick(object? sender, EventArgs e)
    {
        double diff = _targetOpacity - Opacity;
        if (Math.Abs(diff) <= 0.015)
        {
            Opacity = _targetOpacity;
            _hoverAnimTimer.Stop();
            return;
        }
        Opacity = Math.Clamp(Opacity + diff * 0.35, IdleOpacity, HoverOpacity);
    }
}

/// <summary>
/// Tracks official Antigravity.exe via strictly read-only Win32 queries
/// (GetForegroundWindow + GetWindowThreadProcessId + EnumWindows/DWM bounds + Process polling),
/// showing the subtle 30x30 corner button ONLY while Antigravity is the foreground window
/// and firing AntigravityColdLaunched strictly on a NOT-running -> running transition.
/// </summary>
public sealed class CornerCompanionController : IDisposable
{
    private readonly AppConfig.LaunchTargetConfig.WindowsLaunchTarget _target;
    private readonly bool _stayAliveAfterQuit;
    private readonly CornerButtonForm _cornerForm;
    private readonly System.Windows.Forms.Timer _trackingTimer;
    private readonly System.Windows.Forms.Timer _processWatchTimer;

    private bool _isStarted;
    private bool _isStudioOpen;
    private bool _wasAntigravityRunning;
    private Rectangle _lastSavedRect;
    private bool _disposed;

    public event Action? OpenStudioRequested;
    public event Action? AntigravityColdLaunched;
    public event Action? AntigravityTerminated;

    public CornerCompanionController(
        AppConfig.LaunchTargetConfig.WindowsLaunchTarget target,
        bool stayAliveAfterQuit = false)
    {
        _target = target;
        _stayAliveAfterQuit = stayAliveAfterQuit;

        _cornerForm = new CornerButtonForm();
        _cornerForm.OpenStudioRequested += () => OpenStudioRequested?.Invoke();

        // Foreground + live window position tracking (250ms, matching macOS CornerCompanionController).
        _trackingTimer = new System.Windows.Forms.Timer { Interval = 250 };
        _trackingTimer.Tick += (_, _) => UpdateVisibilityAndPosition();

        // Read-only cold-launch & termination watch (600ms).
        _processWatchTimer = new System.Windows.Forms.Timer { Interval = 600 };
        _processWatchTimer.Tick += (_, _) => PollAntigravityLifecycle();
    }

    public void Start()
    {
        if (_disposed || _isStarted) return;
        _isStarted = true;

        // Snapshot current running state so already-running Antigravity NEVER triggers a cold-launch splash.
        _wasAntigravityRunning = AntigravityLauncher.IsAlreadyRunning(_target);

        _processWatchTimer.Start();
        _trackingTimer.Start();
        UpdateVisibilityAndPosition();
    }

    public void Stop()
    {
        if (!_isStarted) return;
        _isStarted = false;
        _trackingTimer.Stop();
        _processWatchTimer.Stop();
        _cornerForm.HideImmediately();
    }

    public void SetStudioOpen(bool open)
    {
        _isStudioOpen = open;
        if (open)
        {
            _trackingTimer.Stop();
            _cornerForm.HideImmediately();
        }
        else if (_isStarted && !_disposed)
        {
            _trackingTimer.Start();
            UpdateVisibilityAndPosition();
        }
    }

    private void PollAntigravityLifecycle()
    {
        if (_disposed) return;

        bool isRunningNow = AntigravityLauncher.IsAlreadyRunning(_target);

        if (!_wasAntigravityRunning && isRunningNow)
        {
            // Transitioned from NOT running -> running: fresh cold launch!
            _wasAntigravityRunning = true;
            AntigravityColdLaunched?.Invoke();
            return;
        }

        if (_wasAntigravityRunning && !isRunningNow)
        {
            // Antigravity completely quit.
            _wasAntigravityRunning = false;
            _cornerForm.HideImmediately();

            if (!_stayAliveAfterQuit && !_isStudioOpen)
            {
                Stop();
                AntigravityTerminated?.Invoke();
            }
            return;
        }

        _wasAntigravityRunning = isRunningNow;
    }

    private bool IsAntigravityForeground()
    {
        IntPtr fgHwnd = NativeMethods.GetForegroundWindow();
        if (fgHwnd == IntPtr.Zero) return false;

        _ = NativeMethods.GetWindowThreadProcessId(fgHwnd, out uint fgPid);
        return WindowBoundsTracker.IsProcessMatchingTarget(fgPid, _target);
    }

    private void UpdateVisibilityAndPosition()
    {
        if (_disposed || _isStudioOpen)
        {
            _cornerForm.HideImmediately();
            return;
        }

        if (!IsAntigravityForeground())
        {
            _cornerForm.HideImmediately();
            return;
        }

        if (WindowBoundsTracker.DetectLiveAntigravityWindowRect(_target) is { } rect)
        {
            if (_lastSavedRect.IsEmpty || WindowBoundsTracker.BoundsDifferSignificantly(rect, _lastSavedRect, 2))
            {
                _lastSavedRect = rect;
                WindowBoundsTracker.SaveWindowRect(rect);
            }

            _cornerForm.PositionInBottomRight(rect);
        }
        else
        {
            _cornerForm.HideImmediately();
        }
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        Stop();
        _trackingTimer.Dispose();
        _processWatchTimer.Dispose();
        _cornerForm.Dispose();
    }
}

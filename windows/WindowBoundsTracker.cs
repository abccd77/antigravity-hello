using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;

namespace AntigravityHello;

/// <summary>
/// Read-only Windows window bounds discovery & persistence for Antigravity Hello.
///
/// Uses strictly public Win32 EnumWindows + DwmGetWindowAttribute (DWMWA_EXTENDED_FRAME_BOUNDS),
/// zero UI Automation, zero Accessibility hooks, zero process injection, and zero modification
/// to Antigravity.exe.
/// </summary>
public static class WindowBoundsTracker
{
    public enum BoundsSource
    {
        LiveAntigravity,
        CachedState,
        DefaultCentered
    }

    public readonly record struct ResolvedBounds(Rectangle Bounds, BoundsSource Source, bool IsFullscreen);

    private sealed class PersistedWindowState
    {
        public int schemaVersion { get; set; } = 1;
        public double x { get; set; }
        public double y { get; set; }
        public double width { get; set; }
        public double height { get; set; }
        public string updatedAt { get; set; } = string.Empty;
    }

    private const int MinimumWindowWidth = 320;
    private const int MinimumWindowHeight = 240;

    private static readonly JsonSerializerOptions WriteJsonOptions = new()
    {
        WriteIndented = true
    };

    public static string StateFilePath =>
        Path.Combine(ConfigLoader.UserConfigDirectory, "window-state.json");

    /// <summary>
    /// Returns true if the given window rectangle covers effectively the entire display (fullscreen).
    /// </summary>
    public static bool IsFullscreenRect(Rectangle rect)
    {
        var nativeRect = new NativeMethods.RECT
        {
            Left = rect.Left,
            Top = rect.Top,
            Right = rect.Right,
            Bottom = rect.Bottom
        };
        IntPtr hMonitor = NativeMethods.MonitorFromRect(ref nativeRect, NativeMethods.MONITOR_DEFAULTTONEAREST);
        Rectangle full = GetMonitorFullBounds(hMonitor);
        if (full.Width <= 0 || full.Height <= 0) return false;
        return rect.Width >= full.Width * 0.96 && rect.Height >= full.Height * 0.96;
    }

    /// <summary>
    /// Resolves initial overlay bounds (supports both windowed and full-screen Antigravity):
    ///   1. Live on-screen Antigravity window -> exact pixel bounds (saved to window-state.json)
    ///   2. Cached window-state.json -> full monitor bounds if fullscreen, else clamped to monitor work area
    ///   3. Sleek centered desktop app window (~76% x ~80% of active monitor work area)
    /// </summary>
    public static ResolvedBounds ResolveInitialOverlayBounds(
        AppConfig.LaunchTargetConfig.WindowsLaunchTarget target)
    {
        if (DetectLiveAntigravityWindowRect(target) is { } liveRect)
        {
            SaveWindowRect(liveRect);
            bool fullscreen = IsFullscreenRect(liveRect);
            Rectangle finalRect = fullscreen ? ClampToVisibleMonitor(liveRect) : liveRect;
            return new ResolvedBounds(finalRect, BoundsSource.LiveAntigravity, fullscreen);
        }

        if (LoadCachedWindowRect() is { } cachedRect)
        {
            bool fullscreen = IsFullscreenRect(cachedRect);
            return new ResolvedBounds(ClampToVisibleMonitor(cachedRect), BoundsSource.CachedState, fullscreen);
        }

        return new ResolvedBounds(DefaultCenteredWindowRect(), BoundsSource.DefaultCentered, false);
    }

    public static bool IsProcessMatchingTarget(
        uint pid,
        AppConfig.LaunchTargetConfig.WindowsLaunchTarget target)
    {
        if (pid == 0 || pid == NativeMethods.GetCurrentProcessId())
            return false;

        string targetExeName = Path.GetFileName(string.IsNullOrWhiteSpace(target.ExecutableName)
            ? "Antigravity.exe"
            : target.ExecutableName);

        string? processExe = TryGetProcessExecutableName(pid);
        return !string.IsNullOrEmpty(processExe) &&
               processExe.Equals(targetExeName, StringComparison.OrdinalIgnoreCase);
    }

    public static Rectangle? DetectLiveAntigravityWindowRect(
        AppConfig.LaunchTargetConfig.WindowsLaunchTarget target)
    {
        uint ownPid = NativeMethods.GetCurrentProcessId();
        string targetExeName = Path.GetFileName(string.IsNullOrWhiteSpace(target.ExecutableName)
            ? "Antigravity.exe"
            : target.ExecutableName);

        Rectangle? bestRect = null;
        long bestArea = 0;

        NativeMethods.EnumWindows((hwnd, _) =>
        {
            if (!NativeMethods.IsWindowVisible(hwnd) || NativeMethods.IsIconic(hwnd))
                return true;

            NativeMethods.GetWindowThreadProcessId(hwnd, out uint pid);
            if (pid == 0 || pid == ownPid)
                return true;

            string? processExe = TryGetProcessExecutableName(pid);
            if (string.IsNullOrEmpty(processExe) ||
                !processExe.Equals(targetExeName, StringComparison.OrdinalIgnoreCase))
            {
                return true;
            }

            if (!TryGetVisibleWindowRect(hwnd, out Rectangle rect))
                return true;

            if (rect.Width < MinimumWindowWidth || rect.Height < MinimumWindowHeight)
                return true;

            long area = (long)rect.Width * rect.Height;
            if (area > bestArea)
            {
                bestArea = area;
                bestRect = rect;
            }

            return true;
        }, IntPtr.Zero);

        if (bestRect is not { } candidate)
            return null;

        // Require at least 25% visible overlap with a display to ignore off-screen helper windows.
        return VisibleMonitorCoverageRatio(candidate) >= 0.25 ? candidate : null;
    }

    public static Rectangle DefaultCenteredWindowRect()
    {
        Rectangle work = GetActiveMonitorWorkArea();
        int targetWidth = Math.Clamp((int)Math.Round(work.Width * 0.76), 720, Math.Max(720, Math.Min(work.Width - 40, 1400)));
        int targetHeight = Math.Clamp((int)Math.Round(work.Height * 0.80), 500, Math.Max(500, Math.Min(work.Height - 40, 900)));
        int x = work.Left + (work.Width - targetWidth) / 2;
        int y = work.Top + (work.Height - targetHeight) / 2;
        return new Rectangle(x, y, targetWidth, targetHeight);
    }

    public static Rectangle ClampToVisibleMonitor(Rectangle rect)
    {
        var nativeRect = new NativeMethods.RECT
        {
            Left = rect.Left,
            Top = rect.Top,
            Right = rect.Right,
            Bottom = rect.Bottom
        };

        IntPtr hMonitor = NativeMethods.MonitorFromRect(ref nativeRect, NativeMethods.MONITOR_DEFAULTTONEAREST);

        // Preserve full edge-to-edge monitor bounds when Antigravity was fullscreen.
        if (IsFullscreenRect(rect))
        {
            return GetMonitorFullBounds(hMonitor);
        }

        Rectangle work = GetMonitorWorkArea(hMonitor);

        int width = Math.Clamp(rect.Width, MinimumWindowWidth, work.Width);
        int height = Math.Clamp(rect.Height, MinimumWindowHeight, work.Height);
        int maxX = Math.Max(work.Left, work.Right - width);
        int maxY = Math.Max(work.Top, work.Bottom - height);
        int x = Math.Clamp(rect.X, work.Left, maxX);
        int y = Math.Clamp(rect.Y, work.Top, maxY);

        return new Rectangle(x, y, width, height);
    }

    public static bool BoundsDifferSignificantly(Rectangle a, Rectangle b, int thresholdPx = 4)
    {
        return Math.Abs(a.X - b.X) > thresholdPx ||
               Math.Abs(a.Y - b.Y) > thresholdPx ||
               Math.Abs(a.Width - b.Width) > thresholdPx ||
               Math.Abs(a.Height - b.Height) > thresholdPx;
    }

    public static Rectangle? LoadCachedWindowRect()
    {
        try
        {
            if (!File.Exists(StateFilePath)) return null;
            var json = File.ReadAllText(StateFilePath);
            var state = JsonSerializer.Deserialize<PersistedWindowState>(json);
            if (state is null) return null;
            if (!double.IsFinite(state.x) || !double.IsFinite(state.y) ||
                !double.IsFinite(state.width) || !double.IsFinite(state.height))
            {
                return null;
            }
            if (state.width < MinimumWindowWidth || state.height < MinimumWindowHeight ||
                state.width > 12000 || state.height > 12000)
            {
                return null;
            }

            return new Rectangle(
                (int)Math.Round(state.x),
                (int)Math.Round(state.y),
                (int)Math.Round(state.width),
                (int)Math.Round(state.height));
        }
        catch
        {
            return null;
        }
    }

    public static void SaveWindowRect(Rectangle rect)
    {
        if (rect.Width < MinimumWindowWidth || rect.Height < MinimumWindowHeight) return;

        try
        {
            Directory.CreateDirectory(ConfigLoader.UserConfigDirectory);
            var state = new PersistedWindowState
            {
                schemaVersion = 1,
                x = rect.X,
                y = rect.Y,
                width = rect.Width,
                height = rect.Height,
                updatedAt = DateTime.UtcNow.ToString("O")
            };

            string tempPath = StateFilePath + ".tmp";
            File.WriteAllText(tempPath, JsonSerializer.Serialize(state, WriteJsonOptions));
            File.Move(tempPath, StateFilePath, overwrite: true);
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"[antigravity-hello] Warning: could not persist window-state.json: {ex.Message}");
        }
    }

    private static bool TryGetVisibleWindowRect(IntPtr hwnd, out Rectangle rect)
    {
        int hr = NativeMethods.DwmGetWindowAttribute(
            hwnd,
            NativeMethods.DWMWA_EXTENDED_FRAME_BOUNDS,
            out NativeMethods.RECT dwmRect,
            Marshal.SizeOf<NativeMethods.RECT>());

        if (hr == 0 && dwmRect.Width > 0 && dwmRect.Height > 0)
        {
            rect = dwmRect.ToRectangle();
            return true;
        }

        if (NativeMethods.GetWindowRect(hwnd, out NativeMethods.RECT winRect) &&
            winRect.Width > 0 && winRect.Height > 0)
        {
            rect = winRect.ToRectangle();
            return true;
        }

        rect = Rectangle.Empty;
        return false;
    }

    private static string? TryGetProcessExecutableName(uint pid)
    {
        IntPtr handle = NativeMethods.OpenProcess(NativeMethods.PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
        if (handle == IntPtr.Zero) return null;

        try
        {
            var sb = new StringBuilder(1024);
            int size = sb.Capacity;
            if (NativeMethods.QueryFullProcessImageNameW(handle, 0, sb, ref size))
            {
                return Path.GetFileName(sb.ToString());
            }
            return null;
        }
        finally
        {
            NativeMethods.CloseHandle(handle);
        }
    }

    private static Rectangle GetActiveMonitorWorkArea()
    {
        if (NativeMethods.GetCursorPos(out NativeMethods.POINT pt))
        {
            IntPtr hMonitor = NativeMethods.MonitorFromPoint(pt, NativeMethods.MONITOR_DEFAULTTONEAREST);
            return GetMonitorWorkArea(hMonitor);
        }

        return Screen.PrimaryScreen?.WorkingArea ?? new Rectangle(0, 0, 1440, 860);
    }

    private static Rectangle GetMonitorWorkArea(IntPtr hMonitor)
    {
        var info = new NativeMethods.MONITORINFO { cbSize = Marshal.SizeOf<NativeMethods.MONITORINFO>() };
        if (hMonitor != IntPtr.Zero && NativeMethods.GetMonitorInfoW(hMonitor, ref info))
        {
            return info.rcWork.ToRectangle();
        }
        return Screen.PrimaryScreen?.WorkingArea ?? new Rectangle(0, 0, 1440, 860);
    }

    private static Rectangle GetMonitorFullBounds(IntPtr hMonitor)
    {
        var info = new NativeMethods.MONITORINFO { cbSize = Marshal.SizeOf<NativeMethods.MONITORINFO>() };
        if (hMonitor != IntPtr.Zero && NativeMethods.GetMonitorInfoW(hMonitor, ref info))
        {
            return info.rcMonitor.ToRectangle();
        }
        return Screen.PrimaryScreen?.Bounds ?? new Rectangle(0, 0, 1920, 1080);
    }

    private static double VisibleMonitorCoverageRatio(Rectangle rect)
    {
        double totalArea = (double)rect.Width * rect.Height;
        if (totalArea <= 0) return 0;

        double maxOverlap = 0;
        foreach (var screen in Screen.AllScreens)
        {
            var inter = Rectangle.Intersect(screen.Bounds, rect);
            if (!inter.IsEmpty)
            {
                maxOverlap = Math.Max(maxOverlap, (double)inter.Width * inter.Height);
            }
        }
        return maxOverlap / totalArea;
    }
}

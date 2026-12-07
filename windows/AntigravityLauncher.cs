using System.Diagnostics;

namespace AntigravityHello;

/// <summary>
/// Launches the official Antigravity Windows application using strictly standard
/// ShellExecuteW with zero custom arguments, zero environment manipulation,
/// zero process injection, and zero modification to Antigravity.exe.
/// </summary>
public static class AntigravityLauncher
{
    public readonly record struct LaunchResult(
        bool Launched,
        bool AlreadyRunning,
        string? ExecutablePath,
        string? ErrorMessage);

    public static bool IsAlreadyRunning(AppConfig.LaunchTargetConfig.WindowsLaunchTarget target)
    {
        try
        {
            string procName = Path.GetFileNameWithoutExtension(
                string.IsNullOrWhiteSpace(target.ExecutableName) ? "Antigravity.exe" : target.ExecutableName);
            var procs = Process.GetProcessesByName(procName);
            try
            {
                return procs.Length > 0;
            }
            finally
            {
                foreach (var p in procs)
                {
                    p.Dispose();
                }
            }
        }
        catch
        {
            return false;
        }
    }

    public static string? ResolveExecutablePath(AppConfig.LaunchTargetConfig.WindowsLaunchTarget target)
    {
        foreach (string rawPath in target.InstallPaths)
        {
            if (string.IsNullOrWhiteSpace(rawPath)) continue;
            string expanded = Environment.ExpandEnvironmentVariables(rawPath);
            if (File.Exists(expanded))
            {
                return expanded;
            }
        }

        // Check PATH as a safe read-only fallback
        string exeName = string.IsNullOrWhiteSpace(target.ExecutableName)
            ? "Antigravity.exe"
            : target.ExecutableName;

        string? pathEnv = Environment.GetEnvironmentVariable("PATH");
        if (!string.IsNullOrEmpty(pathEnv))
        {
            foreach (string dir in pathEnv.Split(Path.PathSeparator, StringSplitOptions.RemoveEmptyEntries))
            {
                try
                {
                    string candidate = Path.Combine(dir.Trim(), exeName);
                    if (File.Exists(candidate))
                    {
                        return candidate;
                    }
                }
                catch
                {
                    // Ignore malformed PATH entries
                }
            }
        }

        return null;
    }

    public static LaunchResult Launch(AppConfig config)
    {
        var target = config.LaunchTarget.Windows;
        bool alreadyRunning = IsAlreadyRunning(target);
        string? exePath = ResolveExecutablePath(target);

        if (string.IsNullOrEmpty(exePath))
        {
            string msg = $"Antigravity executable not found (expected {target.ExecutableName})";
            Console.Error.WriteLine($"[antigravity-hello] Warning: {msg}");
            return new LaunchResult(false, alreadyRunning, null, msg);
        }

        // Strictly standard ShellExecuteW("open", exePath, NULL, workingDir, SW_SHOWNORMAL):
        // zero flags, zero environment injection, zero modification.
        IntPtr result = NativeMethods.ShellExecuteW(
            IntPtr.Zero,
            "open",
            exePath,
            null,
            Path.GetDirectoryName(exePath),
            NativeMethods.SW_SHOWNORMAL);

        long code = result.ToInt64();
        if (code > 32)
        {
            return new LaunchResult(true, alreadyRunning, exePath, null);
        }

        string err = $"ShellExecuteW failed with code {code} for {exePath}";
        Console.Error.WriteLine($"[antigravity-hello] {err}");
        return new LaunchResult(false, alreadyRunning, exePath, err);
    }
}

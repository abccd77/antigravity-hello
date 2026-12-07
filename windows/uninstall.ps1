<#
.SYNOPSIS
    Clean Windows uninstaller for Antigravity Hello.
    Strictly removes only AntigravityHello (never touches Antigravity.exe).
.EXAMPLE
    .\windows\uninstall.ps1
    .\windows\uninstall.ps1 -Purge
#>
[CmdletBinding()]
param(
    [string]$InstallDir = (Join-Path $env:LOCALAPPDATA "Programs\AntigravityHello"),
    [switch]$Purge
)

$ErrorActionPreference = "Stop"

# Stop running AntigravityHello daemon/launcher processes cleanly before removing files
$RunningProcs = Get-Process -Name "AntigravityHello" -ErrorAction SilentlyContinue
if ($RunningProcs) {
    Write-Host "[uninstall] Stopping running AntigravityHello process(es)..."
    $RunningProcs | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Milliseconds 300
}

$StartupLnk = Join-Path ([Environment]::GetFolderPath("Startup")) "Antigravity Hello Daemon.lnk"
if (Test-Path $StartupLnk) {
    Write-Host "[uninstall] Removing Startup daemon shortcut..."
    Remove-Item -Force $StartupLnk
}

if (Test-Path $InstallDir) {
    Write-Host "[uninstall] Removing $InstallDir..."
    Remove-Item -Recurse -Force $InstallDir
} else {
    Write-Host "[uninstall] Install directory not found: $InstallDir"
}

$StartMenuLnk = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\Antigravity Hello.lnk"
if (Test-Path $StartMenuLnk) {
    Write-Host "[uninstall] Removing Start Menu shortcut..."
    Remove-Item -Force $StartMenuLnk
}

$DesktopLnk = Join-Path ([Environment]::GetFolderPath("Desktop")) "Antigravity Hello.lnk"
if (Test-Path $DesktopLnk) {
    Write-Host "[uninstall] Removing Desktop shortcut..."
    Remove-Item -Force $DesktopLnk
}

$WebViewDataDir = Join-Path $env:LOCALAPPDATA "AntigravityHello"
if (Test-Path $WebViewDataDir) {
    Write-Host "[uninstall] Removing local WebView2 cache ($WebViewDataDir)..."
    Remove-Item -Recurse -Force $WebViewDataDir
}

$ConfigDir = Join-Path $env:USERPROFILE ".config\antigravity-hello"
if ($Purge) {
    if (Test-Path $ConfigDir) {
        Write-Host "[uninstall] Removing config directory $ConfigDir..."
        Remove-Item -Recurse -Force $ConfigDir
    }
} elseif (Test-Path $ConfigDir) {
    Write-Host "[uninstall] Preserved user config at $ConfigDir (pass -Purge to remove)."
}

Write-Host "[uninstall] Done."

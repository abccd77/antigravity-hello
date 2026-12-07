<#
.SYNOPSIS
    Safe standalone Windows installer for Antigravity Hello.
    NEVER touches or modifies Antigravity.exe or its installation directory.
.EXAMPLE
    .\windows\install.ps1
    .\windows\install.ps1 -DesktopShortcut
    .\windows\install.ps1 -SkipBuild -InstallDir "C:\Tools\AntigravityHello"
#>
[CmdletBinding()]
param(
    [string]$InstallDir = (Join-Path $env:LOCALAPPDATA "Programs\AntigravityHello"),
    [switch]$SkipBuild,
    [switch]$SelfContained,
    [switch]$DesktopShortcut,
    [switch]$NoDaemon
)

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $ScriptDir
$PortableDistDir = Join-Path $ScriptDir "AntigravityHello"
$ConfigDir = Join-Path $env:USERPROFILE ".config\antigravity-hello"
$ConfigFile = Join-Path $ConfigDir "config.json"

# 1. Locate prebuilt portable package (release ZIP) or build from source if needed
if (Test-Path (Join-Path $PortableDistDir "AntigravityHello.exe")) {
    $DistDir = $PortableDistDir
    Write-Host "[install] Using prebuilt portable package at $DistDir"
} else {
    $DistDir = Join-Path $ScriptDir "dist\AntigravityHello"
    if (-not $SkipBuild -or -not (Test-Path (Join-Path $DistDir "AntigravityHello.exe"))) {
        $BuildScript = Join-Path $ScriptDir "build.ps1"
        if (-not (Test-Path $BuildScript)) {
            throw "Prebuilt package not found at $PortableDistDir or $DistDir, and build.ps1 is missing."
        }
        $buildParams = @{}
        if ($SelfContained) { $buildParams.SelfContained = $true }
        & $BuildScript @buildParams
    }
}

if (-not (Test-Path (Join-Path $DistDir "AntigravityHello.exe"))) {
    throw "Built package not found at $DistDir"
}

# 2. Stop any running AntigravityHello instance before replacing files
$RunningProcs = Get-Process -Name "AntigravityHello" -ErrorAction SilentlyContinue
if ($RunningProcs) {
    Write-Host "[install] Stopping existing AntigravityHello background instance..."
    $RunningProcs | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Milliseconds 300
}

# 3. Copy to InstallDir
Write-Host "[install] Installing to $InstallDir..."
if (Test-Path $InstallDir) {
    Remove-Item -Recurse -Force $InstallDir
}
New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
Copy-Item -Recurse -Force (Join-Path $DistDir "*") $InstallDir

$InstalledExe = Join-Path $InstallDir "AntigravityHello.exe"

# 4. Create Start Menu shortcut, optional Desktop shortcut, and Startup daemon shortcut
$WshShell = New-Object -ComObject WScript.Shell

$StartMenuDir = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs"
$StartMenuLnk = Join-Path $StartMenuDir "Antigravity Hello.lnk"
$Shortcut = $WshShell.CreateShortcut($StartMenuLnk)
$Shortcut.TargetPath = $InstalledExe
$Shortcut.WorkingDirectory = $InstallDir
$Shortcut.Description = "Antigravity Hello — Frosted Glass Splash Launcher"
$Shortcut.Save()

if ($DesktopShortcut) {
    $DesktopLnk = Join-Path ([Environment]::GetFolderPath("Desktop")) "Antigravity Hello.lnk"
    $DShortcut = $WshShell.CreateShortcut($DesktopLnk)
    $DShortcut.TargetPath = $InstalledExe
    $DShortcut.WorkingDirectory = $InstallDir
    $DShortcut.Description = "Antigravity Hello — Frosted Glass Splash Launcher"
    $DShortcut.Save()
}

$StartupDir = [Environment]::GetFolderPath("Startup")
$DaemonLnk = Join-Path $StartupDir "Antigravity Hello Daemon.lnk"
if (-not $NoDaemon) {
    $DaemonShortcut = $WshShell.CreateShortcut($DaemonLnk)
    $DaemonShortcut.TargetPath = $InstalledExe
    $DaemonShortcut.Arguments = "--daemon"
    $DaemonShortcut.WorkingDirectory = $InstallDir
    $DaemonShortcut.Description = "Antigravity Hello Background Daemon — Corner Button & Cold-Launch Splash"
    $DaemonShortcut.Save()
    Write-Host "[install] Registered Startup daemon shortcut: $DaemonLnk"
}

# 5. Initialize user config without overwriting existing settings
New-Item -ItemType Directory -Force -Path $ConfigDir | Out-Null
if (-not (Test-Path $ConfigFile)) {
    $RepoExampleConfig = Join-Path $RepoRoot "config.example.json"
    $BundledExampleConfig = Join-Path $DistDir "config.example.json"
    if (Test-Path $RepoExampleConfig) {
        Copy-Item -Force $RepoExampleConfig $ConfigFile
    } elseif (Test-Path $BundledExampleConfig) {
        Copy-Item -Force $BundledExampleConfig $ConfigFile
    } else {
        '{"greeting":"hello","separator":", ","userName":"abccd","theme":"auto"}' | Set-Content -Encoding UTF8 $ConfigFile
    }
    Write-Host "[install] Created default user config: $ConfigFile"
} else {
    Write-Host "[install] Preserved existing user config: $ConfigFile"
}

if (-not $NoDaemon) {
    Write-Host "[install] Starting Antigravity Hello background daemon (--daemon)..."
    Start-Process -FilePath $InstalledExe -ArgumentList "--daemon" -WorkingDirectory $InstallDir
}

Write-Host ""
Write-Host "[install] Antigravity Hello installed successfully!"
Write-Host "  App:        $InstalledExe"
Write-Host "  Start Menu: $StartMenuLnk"
if (-not $NoDaemon) {
    Write-Host "  Startup:    $DaemonLnk"
}
Write-Host "  Config:     $ConfigFile"
Write-Host "  Configure:  .\windows\configure.ps1"

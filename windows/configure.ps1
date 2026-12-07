<#
.SYNOPSIS
    Native PowerShell configurator for Antigravity Hello (zero Python required).
    Reads and writes %USERPROFILE%\.config\antigravity-hello\config.json.
.EXAMPLE
    .\windows\configure.ps1
    .\windows\configure.ps1 -Name "Alice" -Theme dark -Speed fast
    .\windows\configure.ps1 -Show
    .\windows\configure.ps1 -Reset
#>
[CmdletBinding()]
param(
    [string]$ConfigPath = (Join-Path $env:USERPROFILE ".config\antigravity-hello\config.json"),
    [string]$Name,
    [string]$Greeting,
    [string]$Separator,
    [ValidateSet("auto", "light", "dark")]
    [string]$Theme,
    [ValidateSet("fast", "normal", "slow")]
    [string]$Speed,
    [switch]$Show,
    [switch]$Reset,
    [switch]$Preview
)

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $ScriptDir
$ExampleConfig = Join-Path $RepoRoot "config.example.json"

$SpeedPresets = @{
    fast   = @{ desktopBlurMs = 280; writingMs = 1700; writeHoldMs = 220; morphMs = 820;  logoHoldMs = 360; enterAntigravityMs = 850 }
    normal = @{ desktopBlurMs = 350; writingMs = 2150; writeHoldMs = 300; morphMs = 1000; logoHoldMs = 450; enterAntigravityMs = 1050 }
    slow   = @{ desktopBlurMs = 450; writingMs = 2900; writeHoldMs = 450; morphMs = 1250; logoHoldMs = 650; enterAntigravityMs = 1150 }
}

function Get-DefaultConfig {
    if (Test-Path $ExampleConfig) {
        $cfg = Get-Content -Raw -Encoding UTF8 $ExampleConfig | ConvertFrom-Json
        if ($cfg.timings.enterAntigravityMs -eq 950) {
            $cfg.timings.enterAntigravityMs = 1050
        }
        return $cfg
    }
    return [PSCustomObject]@{
        schemaVersion = "1.0.0"
        greeting      = "hello"
        separator     = ", "
        userName      = "abccd"
        theme         = "auto"
        demoMode      = $false
        autoStart     = $true
        timings       = [PSCustomObject]$SpeedPresets["normal"]
        behavior      = [PSCustomObject]@{ allowEscToCancel = $true; allowClickToSkip = $false; reducedMotion = "system"; failsafeTimeoutMs = 15000 }
    }
}

function Save-Config($Path, $Cfg) {
    $dir = Split-Path -Parent $Path
    if (-not (Test-Path $dir)) {
        New-Item -ItemType Directory -Force -Path $dir | Out-Null
    }
    $Cfg | ConvertTo-Json -Depth 10 | Set-Content -Encoding UTF8 $Path
}

function Show-Summary($Path, $Cfg) {
    $phrase = "$($Cfg.greeting)$($Cfg.separator)$($Cfg.userName)"
    Write-Host ""
    Write-Host "Antigravity Hello Configuration"
    Write-Host "-------------------------------"
    Write-Host "  Config file : $Path"
    Write-Host "  Display text: $phrase"
    Write-Host "  Theme       : $($Cfg.theme)"
    Write-Host "  Writing ms  : $($Cfg.timings.writingMs)"
    Write-Host "  Morph ms    : $($Cfg.timings.morphMs)"
    Write-Host "  Enter ms    : $($Cfg.timings.enterAntigravityMs)"
    Write-Host ""
}

if ($Reset) {
    $cfg = Get-DefaultConfig
    Save-Config $ConfigPath $cfg
    Write-Host "[configure] Reset configuration to defaults: $ConfigPath"
    Show-Summary $ConfigPath $cfg
    exit 0
}

$cfg = if (Test-Path $ConfigPath) {
    Get-Content -Raw -Encoding UTF8 $ConfigPath | ConvertFrom-Json
} else {
    Get-DefaultConfig
}

if ($Show) {
    Show-Summary $ConfigPath $cfg
    exit 0
}

$hasFlags = ($PSBoundParameters.ContainsKey("Name") -or
             $PSBoundParameters.ContainsKey("Greeting") -or
             $PSBoundParameters.ContainsKey("Separator") -or
             $PSBoundParameters.ContainsKey("Theme") -or
             $PSBoundParameters.ContainsKey("Speed"))

if (-not $hasFlags) {
    Show-Summary $ConfigPath $cfg
    Write-Host "Press Enter to keep the current value."
    Write-Host ""

    $inName = Read-Host "  Your name [$($cfg.userName)]"
    if ($inName) { $cfg.userName = $inName }

    $inGreeting = Read-Host "  Greeting word [$($cfg.greeting)]"
    if ($inGreeting) { $cfg.greeting = $inGreeting }

    $inTheme = Read-Host "  Theme (auto/light/dark) [$($cfg.theme)]"
    if ($inTheme -in @("auto", "light", "dark")) { $cfg.theme = $inTheme }

    $inSpeed = Read-Host "  Animation speed (fast/normal/slow/keep) [keep]"
    if ($inSpeed -in @("fast", "normal", "slow")) {
        $cfg.timings = [PSCustomObject]$SpeedPresets[$inSpeed]
    }
} else {
    if ($PSBoundParameters.ContainsKey("Name")) { $cfg.userName = $Name }
    if ($PSBoundParameters.ContainsKey("Greeting")) { $cfg.greeting = $Greeting }
    if ($PSBoundParameters.ContainsKey("Separator")) { $cfg.separator = $Separator }
    if ($PSBoundParameters.ContainsKey("Theme")) { $cfg.theme = $Theme }
    if ($PSBoundParameters.ContainsKey("Speed")) {
        $cfg.timings = [PSCustomObject]$SpeedPresets[$Speed]
    }
}

Save-Config $ConfigPath $cfg
Write-Host "[configure] Saved to $ConfigPath"
Show-Summary $ConfigPath $cfg

if ($Preview) {
    & (Join-Path $ScriptDir "run-demo.ps1") --config $ConfigPath
}

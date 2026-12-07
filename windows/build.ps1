<#
.SYNOPSIS
    Builds AntigravityHello.exe and bundles core/ assets into windows/dist/AntigravityHello/.
.EXAMPLE
    .\windows\build.ps1
    .\windows\build.ps1 -SelfContained
#>
[CmdletBinding()]
param(
    [string]$Runtime = "win-x64",
    [switch]$SelfContained
)

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $ScriptDir
$ProjectFile = Join-Path $ScriptDir "AntigravityHello.csproj"
$DistDir = Join-Path $ScriptDir "dist\AntigravityHello"

if (-not (Get-Command dotnet -ErrorAction SilentlyContinue)) {
    throw "dotnet SDK 8.0+ was not found in PATH. Install it from https://dotnet.microsoft.com/download/dotnet/8.0"
}

Write-Host "[build] Publishing AntigravityHello ($Runtime, SelfContained=$SelfContained)..."

if (Test-Path $DistDir) {
    Remove-Item -Recurse -Force $DistDir
}

$scFlag = if ($SelfContained) { "true" } else { "false" }

& dotnet publish $ProjectFile `
    -c Release `
    -r $Runtime `
    --self-contained $scFlag `
    -o $DistDir

if ($LASTEXITCODE -ne 0) {
    throw "dotnet publish failed with exit code $LASTEXITCODE"
}

# Ensure core/ and config.example.json are present alongside AntigravityHello.exe
$CoreSrc = Join-Path $RepoRoot "core"
$CoreDst = Join-Path $DistDir "core"
if (Test-Path $CoreSrc) {
    if (Test-Path $CoreDst) { Remove-Item -Recurse -Force $CoreDst }
    Copy-Item -Recurse -Force $CoreSrc $CoreDst
}

$ConfigExample = Join-Path $RepoRoot "config.example.json"
if (Test-Path $ConfigExample) {
    Copy-Item -Force $ConfigExample (Join-Path $DistDir "config.example.json")
}

$ExePath = Join-Path $DistDir "AntigravityHello.exe"
if (-not (Test-Path $ExePath)) {
    throw "Expected output binary not found at $ExePath"
}

Write-Host "[build] Built Windows package: $DistDir"

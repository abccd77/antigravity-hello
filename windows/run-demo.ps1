<#
.SYNOPSIS
    Builds (if needed) and runs AntigravityHello.exe in safe live desktop --demo mode.
.EXAMPLE
    .\windows\run-demo.ps1
    .\windows\run-demo.ps1 --name "Alice" --theme dark --stay-open
#>
[CmdletBinding()]
param(
    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$ExtraArgs
)

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ExePath = Join-Path $ScriptDir "dist\AntigravityHello\AntigravityHello.exe"

if (-not (Test-Path $ExePath)) {
    & (Join-Path $ScriptDir "build.ps1")
}

& $ExePath --demo @ExtraArgs

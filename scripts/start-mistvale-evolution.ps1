#requires -Version 7.0
[CmdletBinding()]
param(
    [ValidatePattern('^[A-Za-z0-9][A-Za-z0-9_-]{0,47}$')][string]$Name='river',
    [ValidateRange(1,16)][int]$Threads=8,
    [switch]$Resume,
    [switch]$Upgrade
)
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$logDir=Join-Path $root 'test-results-mistvale'
[void](New-Item -ItemType Directory -Path $logDir -Force)
$prefix=Join-Path $logDir ("evolution-{0}-{1}" -f $Name,(Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
$arguments=@('--import','./scripts/mistvale-v13-fast.mjs','scripts/train-mistvale-evolution.mjs','--name',$Name,'--threads',"$Threads")
if ($Resume -or $Upgrade) { $arguments+='--resume' }
if ($Upgrade) { $arguments+='--upgrade' }
$node=(Get-Command node -CommandType Application | Select-Object -First 1).Source
$process=Start-Process -FilePath $node -ArgumentList $arguments -WorkingDirectory $root -WindowStyle Hidden -PassThru -RedirectStandardOutput "$prefix.log" -RedirectStandardError "$prefix.err"
if ($process.WaitForExit(2000)) {
    if ($process.ExitCode) { throw (Get-Content -Raw -LiteralPath "$prefix.err") }
    Get-Content -LiteralPath "$prefix.log"
} else {
    [pscustomobject]@{PID=$process.Id;Log="$prefix.log";Errors="$prefix.err"}
}

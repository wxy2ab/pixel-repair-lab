# Run upstream commands without changing the caller's directory, PATH or Conda environment.
$ErrorActionPreference = 'Stop'
$homeDir = if ($env:GAMEFACTORY_HOME) { $env:GAMEFACTORY_HOME } else { Join-Path $HOME '.codex/gamefactory' }
$repo = Join-Path $homeDir 'a2eb3cc465876e9669945d22fee979a9aadac293'
$prefix = Join-Path $homeDir 'cpython311'
$python = Join-Path $prefix 'python.exe'
if (!(Test-Path -LiteralPath "$repo/agent_skills/setting_overview.md") -or !(Test-Path -LiteralPath $python)) {
    throw "Missing GameFactory runtime at $homeDir. See $PSScriptRoot/SOURCE.md"
}
if (!$args.Count -or $args[0] -eq 'root') {
    Write-Output $repo
    return
}

$start = [System.Diagnostics.ProcessStartInfo]::new()
$start.FileName = $python
$start.WorkingDirectory = $repo
$start.UseShellExecute = $false
$start.Environment['PATH'] = "$homeDir/bin;$prefix;$prefix/Scripts;$prefix/Library/bin;$env:PATH"
$start.Environment['PYTHONUTF8'] = '1'
$start.Environment['PYTHONNOUSERSITE'] = '1'
$start.Environment['PYTHONPATH'] = $repo
$start.Environment['CONDA_PREFIX'] = $prefix
$start.Environment['A3GF_RETARGET_BPY_PYTHON'] = $python
$start.Environment.Remove('PYTHONHOME') | Out-Null
if (Test-Path "$homeDir/bin/fonts.conf") {
    $start.Environment['FONTCONFIG_FILE'] = "$homeDir/bin/fonts.conf"
}
if (!$env:CHROMIUM_EXECUTABLE) {
    foreach ($browser in @("$env:ProgramFiles/Google/Chrome/Application/chrome.exe", "$env:ProgramFiles/Microsoft/Edge/Application/msedge.exe", "${env:ProgramFiles(x86)}/Microsoft/Edge/Application/msedge.exe")) {
        if (Test-Path -LiteralPath $browser) {
            $start.Environment['CHROMIUM_EXECUTABLE'] = $browser
            break
        }
    }
}
if ($args[0] -eq 'motion-check') {
    $out = if ($args.Count -gt 1) { $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($args[1]) }
           else { Join-Path ([IO.Path]::GetTempPath()) ("gf-motion-" + [guid]::NewGuid()) }
    $args = @("$PSScriptRoot/../gamefactory-motion/scripts/smoke.py", $repo, $out)
} elseif ($args[0] -eq 'vibe') {
    $start.WorkingDirectory = $PWD.ProviderPath
    $args[0] = "$PSScriptRoot/../gamefactory-motion/scripts/vibe.py"
}
foreach ($arg in $args) { $start.ArgumentList.Add([string]$arg) }
$process = [System.Diagnostics.Process]::Start($start)
try {
    $process.WaitForExit()
    if ($process.ExitCode -ne 0) { throw "GameFactory Python exited with code $($process.ExitCode)" }
} finally {
    $process.Dispose()
}

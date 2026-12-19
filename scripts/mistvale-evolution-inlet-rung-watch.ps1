# Attach to four existing SEARCH producers. Neither inactivity nor a lock
# is evidence of process death. A held Windows process handle is required.
[CmdletBinding()]
param([ValidateSet('Status','Follow','Test')][string]$Mode='Status')
$ErrorActionPreference='Stop'
$project=Split-Path -Parent $PSScriptRoot
$homeDir=Join-Path $project 'training/mistvale/evolution/inlet'
$monitorDir=Join-Path $homeDir 'rung-watch'
$nodePath=(Get-Command node.exe).Source
$lanes=@('ladder-loop','ladder-climb','rung-loop','rung-stop')
function Get-MistvaleRetryCause([bool]$Ended,[int]$Code,[string]$Body,[int]$Count) {
  if (!$Ended -or $Code -ne 1 -or $Count -ge 2 -or !$Body -or $Body.Length -gt 131072) {return}
  if ($Body -match 'assertion|interrupt|cancelled|aborted|ENOSPC|corrupt|syntaxerror|SIGTERM|SIGINT|SIGBREAK') {return}
  if ($Body -notmatch '(?m)^Error: (EBUSY|EAGAIN|EMFILE|ENFILE|ETIMEDOUT):') {return}
  $cause=$Matches[1]
  if ($Body.Contains("code: '$cause'") -and $Body -match 'at .*mistvale-.*\.mjs:\d+') {return $cause}
}
function Test-MistvaleHold($Task) {
  foreach ($dir in @($Task.Dir,(Split-Path -Parent $Task.Dir),$homeDir,$monitorDir)) {
    foreach ($flag in @('STOP','pause')) {
      if (Test-Path -LiteralPath (Join-Path $dir $flag)) {return $true}
    }
  }
  return $false
}
function Get-MistvaleApplication($Lane) {
  if ($Lane -notin $lanes) {throw 'Unknown lane'}
  return "scripts/mistvale-evolution-inlet-$Lane.mjs"
}
function Get-MistvaleObserver($Lane) {
  $script=Get-MistvaleApplication $Lane
  $argsList=@('--import','./scripts/mistvale-evolution-input-cache.mjs',$script,'--follow')
  $prefix=$Lane+'-'
  $parent=Join-Path $homeDir $Lane
  $found=@()
  foreach ($dir in Get-ChildItem -LiteralPath $parent -Directory) {
    if ($dir.Name -notmatch '^[0-9a-f]{64}$') {continue}
    $file=Join-Path $dir.FullName 'trainer.pid'
    if (!(Test-Path -LiteralPath $file)) {continue}
    $number=[int](Get-Content -LiteralPath $file -Raw)
    $osProcess=Get-Process -Id $number -ErrorAction SilentlyContinue
    if (!$osProcess -or $osProcess.Path -ne $nodePath) {continue}
    $null=$osProcess.Handle
    $info=Get-CimInstance Win32_Process -Filter "ProcessId=$number"
    if (!$info -or $osProcess.HasExited) {continue}
    $expected=$argsList -join ' '
    if ($info.CommandLine -ne ('"'+$nodePath+'" '+$expected) -and $info.CommandLine -ne ($nodePath+' '+$expected)){continue}
    if ([math]::Abs(($info.CreationDate-$osProcess.StartTime).TotalSeconds) -gt 1){continue}
    $logs=@(Get-ChildItem -LiteralPath $homeDir -File -Filter "$prefix*.err" | Where-Object {
      [math]::Abs(($_.CreationTime-$osProcess.StartTime).TotalSeconds) -lt 3
    })
    if ($logs.Count -ne 1) {continue}
    $found+=[pscustomobject]@{Lane=$Lane; Dir=$dir.FullName; App=$script; Arguments=$argsList; Process=$osProcess; Started=$osProcess.StartTime.ToString('o');
      Log=$logs[0].FullName; Retries=0; State='attached'; Next=$null; Cause=$null; Last=-1}
  }
  if ($found.Count -eq 1) {return $found[0]}
}
function Get-MistvaleSnapshot($Task) {
  $files=@(Get-ChildItem -LiteralPath $Task.Dir -File -Filter 'closed-*.json')
  $n=$files.Count
  $info=if ($n) { Get-Content -LiteralPath (Join-Path $Task.Dir ('closed-'+($n-1)+'.json')) -Raw | ConvertFrom-Json }
  $flag=if ($Task.Lane -eq 'ladder-climb') {$info.dry} else {$info.diag.dry}
  [pscustomobject]@{lane=$Task.Lane; owner=$Task.Process.Id; start=$Task.Started;
    maps=$n; dry=$flag; state=$Task.State; retries=$Task.Retries; cause=$Task.Cause}
}
function Write-MistvaleEvent($Value) {
  Add-Content -LiteralPath $journal -Encoding utf8 -Value (@{at=(Get-Date).ToString('o');record=$Value} | ConvertTo-Json -Depth 5 -Compress)
}
function Test-MistvaleFree($Task) {
  if (Test-MistvaleHold $Task) {return $false}
  $file=Join-Path $Task.Dir 'trainer.pid'
  if ((Test-Path -LiteralPath $file) -and [int](Get-Content -LiteralPath $file -Raw) -ne $Task.Process.Id){return $false}
  if (Get-Process -Id $Task.Process.Id -ErrorAction SilentlyContinue) {return $false}
  if ([System.IO.DriveInfo]::new([System.IO.Path]::GetPathRoot($Task.Dir)).AvailableFreeSpace -lt 5GB) {return $false}
  foreach ($proc in (Get-CimInstance Win32_Process -Filter "Name='node.exe'")) {
    if ($proc.CommandLine -and $proc.CommandLine.Contains($Task.App) -and $proc.CommandLine -match ' --(run|follow)( |$)') {return $false}
  }
  return $true
}
function Invoke-MistvaleCheck($Task) {
  $view=Get-MistvaleSnapshot $Task
  if (!$Task.Process.HasExited) {
    if ($view.maps -ne $Task.Last) {Write-MistvaleEvent $view; $Task.Last=$view.maps}
    return
  }
  if ($Task.State -eq 'attached') {
    $Task.Process.WaitForExit()
    $rc=$Task.Process.ExitCode
    $body=if ((Get-Item -LiteralPath $Task.Log).Length -le 131072) {Get-Content -LiteralPath $Task.Log -Raw}
    $Task.Cause=Get-MistvaleRetryCause $true $rc $body $Task.Retries
    $Task.State=if ($rc -eq 0) {'ended'} elseif (!$Task.Cause) {'review'} else {'backoff'}
    $Task.Next=(Get-Date).AddMinutes(@(2,10)[$Task.Retries % 2])
    Write-MistvaleEvent @{lane=$Task.Lane; owner=$Task.Process.Id; state=$Task.State; code=$rc; cause=$Task.Cause}
  }
  if ($Task.State -ne 'backoff' -or (Get-Date) -lt $Task.Next) {return}
  $Task.State='review'
  if (!$view.maps -or !(Test-MistvaleFree $Task)) {Write-MistvaleEvent (Get-MistvaleSnapshot $Task);return}
  # Pin the complete transitive source directory and verify the previous
  # map prefix with the original engine before admitting another writer.
  $tag=$Task.Lane+'-'+(Get-Date -Format 'yyyyMMdd-HHmmss-fff')
  $proof=Join-Path $monitorDir ($tag+'.verify')
  $validation=Start-Process -FilePath $nodePath -ArgumentList @('--import','./scripts/mistvale-evolution-input-cache.mjs',
    'scripts/mistvale-evolution-inlet-rung-preflight.mjs',$Task.Lane,(Split-Path -Leaf $Task.Dir),$view.maps) -WorkingDirectory $project -WindowStyle Hidden -RedirectStandardOutput $proof -RedirectStandardError ($proof+'.err') -Wait -PassThru
  if ($validation.ExitCode -ne 0 -or !(Test-MistvaleFree $Task)) {Write-MistvaleEvent (Get-MistvaleSnapshot $Task);return}
  $out=Join-Path $homeDir ($tag+'.log')
  $Task.Log=Join-Path $homeDir ($tag+'.err')
  $child=Start-Process -FilePath $nodePath -ArgumentList $Task.Arguments -WorkingDirectory $project -WindowStyle Hidden -RedirectStandardOutput $out -RedirectStandardError $Task.Log -PassThru
  $Task.Process=$child; $Task.Started=$child.StartTime.ToString('o')
  $Task.Retries++;$Task.State='attached';$Task.Last=-1
  Write-MistvaleEvent @{lane=$Task.Lane; owner=$child.Id; state='retry'; cause=$Task.Cause; proof=$proof}
}
if ($Mode -eq 'Test') {
  $sample="Error: EBUSY: test`n    at mistvale-test.mjs:10`n code: 'EBUSY'"
  if ((Get-MistvaleRetryCause $true 1 $sample 0) -ne 'EBUSY') {throw 'missed recoverable failure'}
  if ((Get-MistvaleRetryCause $false 1 $sample 0) -or (Get-MistvaleRetryCause $true 0 $sample 0) -or
      (Get-MistvaleRetryCause $true 1 $sample 2) -or (Get-MistvaleRetryCause $true 1 ($sample+' AssertionError') 0) -or
      (Get-MistvaleRetryCause $true 1 'Error: ENOSPC: no space' 0)) {throw 'unwanted retry'}
  Write-Output 'transient test passed'
  return
}
$tasks=@(foreach ($lane in $lanes) {Get-MistvaleObserver $lane})
if ($Mode -eq 'Status') {foreach ($task in $tasks) {Get-MistvaleSnapshot $task};return}
if (!$tasks.Count) {throw 'No active training processes identified'}
$null=[System.IO.Directory]::CreateDirectory($monitorDir)
$guard=[System.IO.File]::Open((Join-Path $monitorDir 'watch.lock'),'OpenOrCreate','ReadWrite','None')
try {
  $journal=Join-Path $monitorDir ('events-'+$PID+'.jsonl')
  Write-MistvaleEvent @{observer=$PID;lanes=$tasks.Lane}
  while (!(Test-Path -LiteralPath (Join-Path $monitorDir 'STOP'))) {
    $open=@($tasks | Where-Object {$_.State -in @('attached','backoff')})
    if (!$open.Count){break}
    foreach ($task in $open) {
      try {Invoke-MistvaleCheck $task}
      catch {Write-MistvaleEvent @{lane=$task.Lane;warning=$_.Exception.Message}}
    }
    Start-Sleep -Seconds 60
  }
} finally {$guard.Dispose()}

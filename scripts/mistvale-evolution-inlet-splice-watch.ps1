# Existing SEARCH follow workers only. A held Windows process handle, not
# a lock, an observation timeout or output age, determines process exit.
[CmdletBinding()]
param([ValidateSet('Status','Follow','Test')][string]$Mode='Status')
$ErrorActionPreference='Stop'
$project=Split-Path -Parent $PSScriptRoot
$inlet=Join-Path $project 'training/mistvale/evolution/inlet'
$watch=Join-Path $inlet 'splice-watch'
$nodePath=(Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
$cache='./scripts/mistvale-evolution-input-cache.mjs'
$checker='scripts/mistvale-evolution-inlet-splice-preflight.mjs'
$lanes=@('splice-budget','splice-cut','splice-lab','splice-forward','splice-timing-series')

function Get-SpliceRetryCause([bool]$Ended,[int]$Code,[string]$Body,[int]$Attempts) {
  if (!$Ended -or $Code -ne 1 -or $Attempts -ge 2 -or !$Body -or $Body.Length -gt 131072) {return}
  if ($Body -match 'assertion|interrupt|cancelled|aborted|ENOSPC|corrupt|SIGTERM|SIGINT|SIGBREAK|SyntaxError|TypeError|RangeError|ReferenceError|ERR_ASSERTION') {return}
  if ([regex]::Matches($Body,'(?m)^\w*Error[: ]').Count -ne 1) {return}
  if ($Body -cnotmatch '(?m)^Error: (EBUSY|EAGAIN|EMFILE|ENFILE|ETIMEDOUT):') {return}
  $cause=$Matches[1]
  if ($Body.Contains("code: '$cause'") -and $Body -match '(?m)^\s+at .*mistvale-.*\.mjs:\d+') {return $cause}
}
function Get-SpliceArguments($Lane) {
  if ($Lane -cnotin $lanes) {throw 'Unknown SEARCH worker'}
  return '--import',$cache,"scripts/mistvale-evolution-inlet-$Lane.mjs",'--follow'
}
function Get-SpliceLocks($Folder) {
  $base=Join-Path $inlet $Folder
  foreach ($dir in Get-ChildItem -LiteralPath $base -Directory -Force) {
    $file=Join-Path $dir.FullName 'trainer.pid'
    if (!(Test-Path -LiteralPath $file)) {continue}
    if ($dir.Name -cnotmatch '^[0-9a-f]{64}$' -or $dir.LinkType) {throw 'Unexpected lock directory'}
    [pscustomobject]@{Path=$dir.FullName;Key=$dir.Name;Owner=[int](Get-Content -LiteralPath $file -Raw)}
  }
}
function Get-SpliceCount($Lane,$Dir) {
  $step=if ($Lane -eq 'splice-lab') {6} else {1}
  $step*([System.IO.Directory]::GetFiles($Dir,'closed-*.json').Length)
}
function Get-SpliceOffset($Lane) {
  if ($Lane -eq 'splice-forward') {return 48}
  if ($Lane -eq 'splice-timing-series') {return 72}
  return 0
}
function Get-SpliceHold($Task) {
  foreach ($dir in @($watch,$inlet)+$Task.Dirs) {
    foreach ($flag in @('STOP','pause')) {
      if (Test-Path -LiteralPath (Join-Path $dir $flag)) {return $true}
    }
  }
  return $false
}
function Get-SpliceHash($File) {
  (Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash.ToLowerInvariant()
}
function Get-SplicePins {
  foreach ($file in @($nodePath,$PSCommandPath,(Join-Path $project $cache),(Join-Path $project $checker),
    (Join-Path $PSScriptRoot 'train-mistvale-v13-auto.mjs'))) {Get-SpliceHash $file}
  # The workers' revision keys hash JS imports under scripts. The engine
  # modules in games/mistvale are loaded separately.
  $engine=Join-Path $project 'games/mistvale'
  foreach ($file in Get-ChildItem -LiteralPath $engine -File -Filter '*.js' | Sort-Object Name) {
    if ($file.Name -notin @('game.js','v13-auto-weights.js')) {
      $file.Name; Get-SpliceHash $file.FullName
    }
  }
}
function Get-SpliceObserver($Lane,$Nodes) {
  $argv=@(Get-SpliceArguments $Lane)
  $locks=@(Get-SpliceLocks $Lane)
  if ($locks.Count -ne 1) {return}
  $primary=$locks[0]
  $owner=$primary.Owner
  if ($owner -le 0) {return}
  $info=@($Nodes | Where-Object {$_.ProcessId -eq $owner})
  if ($info.Count -ne 1) {return}
  $command=$argv -join ' '
  if ($info[0].CommandLine -cnotin @(('"'+$nodePath+'" '+$command),($nodePath+' '+$command))) {return}
  $proc=Get-Process -Id $owner -ErrorAction SilentlyContinue
  if (!$proc -or $proc.Path -ne $nodePath) {return}
  $null=$proc.Handle
  if ($proc.HasExited -or [Math]::Abs(($info[0].CreationDate-$proc.StartTime).TotalSeconds) -gt 1) {return}
  $logs=@(Get-ChildItem -LiteralPath $inlet -File -Filter "$Lane-*.err" | Where-Object {
    $_.BaseName -cmatch ('^'+$Lane+'-\d{8}-\d{6}(-\d{3})?$') -and
    [Math]::Abs(($_.CreationTime-$proc.StartTime).TotalSeconds) -le 3
  })
  if ($logs.Count -ne 1 -or $logs[0].LinkType -or $logs[0].Length) {return}
  $stdout=Get-Item -LiteralPath ([IO.Path]::ChangeExtension($logs[0].FullName,'log'))
  if ($stdout.LinkType -or [Math]::Abs(($stdout.CreationTime-$proc.StartTime).TotalSeconds) -gt 3) {return}
  if ((Get-Content -LiteralPath $stdout.FullName -TotalCount 1) -cne $primary.Path) {return}
  $plan=Join-Path $primary.Path 'plan.json'
  $meta=Get-Content -LiteralPath $plan -Raw | ConvertFrom-Json
  if ($meta.revision -cne $primary.Key -or $meta.split -cne 'search') {return}
  $begin=Get-SpliceOffset $Lane
  $size=if ($Lane -eq 'splice-lab') {6} else {1}
  $limit=if ($Lane -eq 'splice-timing-series') {36} else {36000-$begin}
  if (($meta.begin -as [int]) -ne $begin -or $meta.limit -ne $limit -or
      ($size -eq 6 -and $meta.size -ne $size)) {return}
  $key=$primary.Key
  $stem=Join-Path $watch "$Lane-$key"
  $attempts=if (Test-Path -LiteralPath "$stem-2.json") {2} elseif (Test-Path -LiteralPath "$stem-1.json") {1} else {0}
  $n=Get-SpliceCount $Lane $primary.Path
  $task=[pscustomobject]@{
    Lane=$Lane;Dir=$primary.Path;Dirs=@($primary.Path,(Split-Path -Parent $primary.Path));Key=$key;Begin=$begin;Limit=$limit;Plan=(Get-SpliceHash $plan)
    Arguments=$argv;Process=$proc;Log=$logs[0].FullName;Created=$logs[0].CreationTimeUtc.Ticks
    Stem=$stem;Attempts=$attempts;State='attached';Next=$null;Cause=$null;Maps=$n
  }
  if (!(Get-SpliceHold $task) -and !$proc.HasExited) {return $task}
}
function Get-SpliceView($Task) {
  [pscustomobject]@{lane=$Task.Lane;owner=$Task.Process.Id;started=$Task.Process.StartTime.ToString('o');
    state=$Task.State;maps=$Task.Maps;nextMap=$Task.Begin+$Task.Maps;attempts=$Task.Attempts;cause=$Task.Cause}
}
function Write-SpliceEvent($Data) {
  Add-Content -LiteralPath $journal -Encoding utf8 -Value (@{at=(Get-Date).ToString('o');record=$Data} | ConvertTo-Json -Depth 4 -Compress)
}
function Test-SpliceFree($Task) {
  if (!$Task.Process.HasExited -or (Get-SpliceHold $Task)) {return $false}
  if ($env:NODE_OPTIONS -or $env:NODE_PATH -or (Get-Process -Id $Task.Process.Id -ErrorAction SilentlyContinue)) {return $false}
  if ([IO.DriveInfo]::new([IO.Path]::GetPathRoot($Task.Dir)).AvailableFreeSpace -lt 5GB) {return $false}
  if (@(Get-SpliceLocks $Task.Lane).Count) {return $false}
  $scriptPattern=[regex]::Escape($Task.Arguments[2].Split('/')[-1])+'\b'
  foreach ($proc in Get-CimInstance Win32_Process -Filter "Name='node.exe'") {
    if (!$proc.CommandLine -or $proc.CommandLine -match $scriptPattern) {return $false}
  }
  if ((Get-SpliceHash (Join-Path $Task.Dir 'plan.json')) -cne $Task.Plan -or
      (Get-SpliceCount $Task.Lane $Task.Dir) -ne $Task.Maps -or ((Get-SplicePins) -join ' ') -cne $pins) {return $false}
  return $true
}
function Invoke-SpliceRetry($Task) {
  # Any failed proof, ambiguous result, exception or new hold ends recovery.
  $Task.State='review'
  if ((!$Task.Maps -and $Task.Lane -ne 'splice-timing-series') -or $Task.Maps -ge $Task.Limit -or
      $Task.Attempts -ge 2 -or !(Test-SpliceFree $Task)) {return}
  $tag=$Task.Lane+'-'+(Get-Date -Format 'yyyyMMdd-HHmmss-fff')
  $proof=Join-Path $watch "$tag.verify"
  $parameters=@($Task.Lane,$Task.Key,$Task.Maps,$Task.Plan)
  $verify=Start-Process -FilePath $nodePath -ArgumentList (@('--import',$cache,$checker)+$parameters) -WorkingDirectory $project -WindowStyle Hidden -RedirectStandardOutput $proof -RedirectStandardError "$proof.err" -Wait -PassThru
  if ($verify.ExitCode -ne 0 -or (Get-Item -LiteralPath "$proof.err").Length -or
      (Get-Content -LiteralPath $proof -Tail 1) -cne ('verified '+($parameters -join ' ')) -or !(Test-SpliceFree $Task)) {return}
  # Consume a persistent slot before launch. A new observer cannot reset it.
  $Task.Attempts++
  $slot=$Task.Stem+'-'+$Task.Attempts+'.json'
  $writer=[System.IO.StreamWriter]::new([IO.File]::Open($slot,'CreateNew','Write','None'))
  try {$writer.WriteLine((@{lane=$Task.Lane;previous=$Task.Process.Id;cause=$Task.Cause;proof=$proof} | ConvertTo-Json -Compress))}
  finally {$writer.Dispose()}
  if (Get-SpliceHold $Task) {return}
  $stderr=Join-Path $inlet "$tag.err"
  $stdout=Join-Path $inlet "$tag.log"
  $child=Start-Process -FilePath $nodePath -ArgumentList $Task.Arguments -WorkingDirectory $project -WindowStyle Hidden -RedirectStandardOutput $stdout -RedirectStandardError $stderr -PassThru
  $null=$child.Handle
  $Task.Log=$stderr
  $Task.Created=(Get-Item -LiteralPath $stderr).CreationTimeUtc.Ticks
  $Task.Process=$child
  $Task.State='attached'
  Write-SpliceEvent @{lane=$Task.Lane;owner=$child.Id;state='retry';cause=$Task.Cause;proof=$proof}
}
function Update-SpliceObserver($Task) {
  if (!$Task.Process.HasExited) {return}
  if ($Task.State -eq 'attached') {
    $Task.State='review'
    $Task.Process.WaitForExit()
    $code=$Task.Process.ExitCode
    $file=Get-Item -LiteralPath $Task.Log
    $body=if (!$file.LinkType -and $file.CreationTimeUtc.Ticks -eq $Task.Created -and $file.Length -le 131072) {
      Get-Content -LiteralPath $Task.Log -Raw
    }
    $count=Get-SpliceCount $Task.Lane $Task.Dir
    if ($count -lt $Task.Maps) {throw 'Missing commits since attachment'}
    $Task.Maps=$count
    $Task.Cause=Get-SpliceRetryCause $true $code $body $Task.Attempts
    if ($code -eq 0) {$Task.State='ended'}
    elseif ($Task.Cause -and !(Get-SpliceHold $Task)) {
      $Task.State='backoff'
      $Task.Next=(Get-Date).AddMinutes(@(2,10)[$Task.Attempts])
    }
    Write-SpliceEvent @{task=(Get-SpliceView $Task);code=$code;log=$Task.Log;next=$Task.Next}
  }
  if ($Task.State -ne 'backoff') {return}
  if (Get-SpliceHold $Task) {$Task.State='review'}
  elseif ((Get-Date) -lt $Task.Next) {return}
  else {Invoke-SpliceRetry $Task}
  Write-SpliceEvent (Get-SpliceView $Task)
}

if ($Mode -eq 'Test') {
  $sample=@"
Error: EBUSY: file is busy
    at read (file:///D:/work/warrior/scripts/mistvale-evolution-inlet-purse-data.mjs:5:1)
  code: 'EBUSY'
"@
  foreach ($cause in @('EBUSY','EAGAIN','EMFILE','ENFILE','ETIMEDOUT')) {
    if ((Get-SpliceRetryCause $true 1 ($sample.Replace('EBUSY',$cause)) 1) -cne $cause) {throw 'Missed recoverable error'}
  }
  if ((Get-SpliceRetryCause $false 1 $sample 0) -or (Get-SpliceRetryCause $true 0 $sample 0) -or
      (Get-SpliceRetryCause $true 1 $sample 2) -or (Get-SpliceRetryCause $true 130 $sample 0) -or
      (Get-SpliceRetryCause $true 1 ($sample+' AssertionError') 0) -or
      (Get-SpliceRetryCause $true 1 ($sample.Replace('mistvale-','other-')) 0) -or
      (Get-SpliceRetryCause $true 1 ($sample.Replace("code: 'EBUSY'","code: 'ENOENT'")) 0) -or
      (Get-SpliceRetryCause $true 1 ($sample.Replace('EBUSY','ENOSPC')) 0)) {throw 'Unsafe retry'}
  if ((Get-SpliceOffset 'splice-forward') -ne 48 -or (Get-SpliceOffset 'splice-timing-series') -ne 72 -or
      (Get-SpliceOffset 'splice-lab') -ne 0) {throw 'Bad prefix mapping'}
  foreach ($bad in @('rung-stop','duet-loop','splice-check','splice-timing','ladder-arena','../splice-lab')) {
    $denied=$false
    try {$null=Get-SpliceArguments $bad} catch {$denied=$true}
    if (!$denied) {throw 'Unexpected worker'}
  }
  & $nodePath --test (Join-Path $project 'tests/mistvale-evolution-inlet-splice-preflight.test.mjs')
  if ($LASTEXITCODE -ne 0) {throw 'Failed preflight tests'}
  Write-Output 'Splice watcher safety tests passed'
  return
}
if ($env:NODE_OPTIONS -or $env:NODE_PATH) {throw 'Unexpected Node environment'}
$nodes=@(Get-CimInstance Win32_Process -Filter "Name='node.exe'")
$tasks=@(foreach ($lane in $lanes) {Get-SpliceObserver $lane $nodes})
if ($Mode -eq 'Status') {
  foreach ($task in $tasks) {Get-SpliceView $task}
  return
}
if (!$tasks.Count) {throw 'No matching live SEARCH jobs'}
$null=[IO.Directory]::CreateDirectory($watch)
if ((Get-Item -LiteralPath $watch).LinkType) {throw 'Invalid monitor root'}
$guard=[IO.File]::Open((Join-Path $watch 'watch.lock'),'OpenOrCreate','ReadWrite','None')
try {
  $journal=Join-Path $watch ('events-'+$PID+'.jsonl')
  $pins=(Get-SplicePins) -join ' '
  Write-SpliceEvent @{observer=$PID;lanes=$tasks.Lane}
  foreach ($task in $tasks) {Write-SpliceEvent (Get-SpliceView $task)}
  while (!(Test-Path -LiteralPath (Join-Path $watch 'STOP'))) {
    $active=@($tasks | Where-Object {$_.State -in @('attached','backoff')})
    if (!$active.Count) {break}
    foreach ($task in $active) {
      try {Update-SpliceObserver $task}
      catch {
        $task.State='review'
        Write-SpliceEvent @{lane=$task.Lane;state='review';warning=$_.Exception.Message}
      }
    }
    Start-Sleep -Seconds 60
  }
} finally {$guard.Dispose()}

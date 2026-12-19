# Existing SEARCH follow workers only. A held Windows process handle, not
# a lock, an observation timeout or output age, determines process exit.
[CmdletBinding()]
param([ValidateSet('Status','Follow','Test')][string]$Mode='Status')
$ErrorActionPreference='Stop'
$project=Split-Path -Parent $PSScriptRoot
$inlet=Join-Path $project 'training/mistvale/evolution/inlet'
$watch=Join-Path $inlet 'duet-watch'
$nodePath=(Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
$cache='./scripts/mistvale-evolution-input-cache.mjs'
$checker='scripts/mistvale-evolution-inlet-duet-preflight.mjs'
$lanes=@('stance-loop','stance-space-train','duet-loop','duet-second-loop','duet-recall',
  'duet-guard','duet-caution','duet-survival','rung-credit','rung-retain','rung-budget')

function Get-DuetRetryCause([bool]$Ended,[int]$Code,[string]$Body,[int]$Attempts) {
  if (!$Ended -or $Code -ne 1 -or $Attempts -ge 2 -or !$Body -or $Body.Length -gt 131072) {return}
  if ($Body -match 'assertion|interrupt|cancelled|aborted|ENOSPC|corrupt|SIGTERM|SIGINT|SIGBREAK|SyntaxError|TypeError|RangeError|ReferenceError|ERR_ASSERTION') {return}
  if ([regex]::Matches($Body,'(?m)^\w*Error[: ]').Count -ne 1) {return}
  if ($Body -cnotmatch '(?m)^Error: (EBUSY|EAGAIN|EMFILE|ENFILE|ETIMEDOUT):') {return}
  $cause=$Matches[1]
  if ($Body.Contains("code: '$cause'") -and $Body -match '(?m)^\s+at .*mistvale-.*\.mjs:\d+') {return $cause}
}
function Get-DuetFolders($Lane) {
  if ($Lane -cnotin $lanes) {throw 'Unknown SEARCH worker'}
  if ($Lane -eq 'stance-space-train') {return 'stance-space'}
  if ($Lane -eq 'stance-loop') {return 'stance-loop','stance-play'}
  return $Lane
}
function Get-DuetArguments($Lane) {
  if ($Lane -cnotin $lanes) {throw 'Unknown SEARCH worker'}
  return '--import',$cache,"scripts/mistvale-evolution-inlet-$Lane.mjs",'--follow'
}
function Get-DuetLocks($Folder) {
  $base=Join-Path $inlet $Folder
  foreach ($dir in Get-ChildItem -LiteralPath $base -Directory -Force) {
    $file=Join-Path $dir.FullName 'trainer.pid'
    if (!(Test-Path -LiteralPath $file)) {continue}
    if ($dir.Name -cnotmatch '^[0-9a-f]{64}$' -or $dir.LinkType) {throw 'Unexpected lock directory'}
    [pscustomobject]@{Path=$dir.FullName;Key=$dir.Name;Owner=[int](Get-Content -LiteralPath $file -Raw)}
  }
}
function Get-DuetCount($Lane,$Dir) {
  $step=if ($Lane -in @('duet-guard','duet-recall')) {10} else {1}
  $pattern=if ($step -eq 10) {'checked-*.json'} else {'closed-*.json'}
  $step*([System.IO.Directory]::GetFiles($Dir,$pattern).Length)
}
function Get-DuetHold($Task) {
  foreach ($dir in @($watch,$inlet)+$Task.Dirs) {
    foreach ($flag in @('STOP','pause')) {
      if (Test-Path -LiteralPath (Join-Path $dir $flag)) {return $true}
    }
  }
  return $false
}
function Get-DuetHash($File) {
  (Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash.ToLowerInvariant()
}
function Get-DuetPins {
  foreach ($file in @($nodePath,$PSCommandPath,(Join-Path $project $cache),(Join-Path $project $checker),
    (Join-Path $PSScriptRoot 'train-mistvale-v13-auto.mjs'))) {Get-DuetHash $file}
}
function Get-DuetObserver($Lane,$Nodes) {
  $argv=@(Get-DuetArguments $Lane)
  $folders=@(Get-DuetFolders $Lane)
  $locks=@(foreach ($folder in $folders) {
    $files=@(Get-DuetLocks $folder)
    if ($files.Count -ne 1) {return}
    $files[0]
  })
  $owner=$locks[0].Owner
  if ($owner -le 0 -or @($locks | Where-Object {$_.Owner -ne $owner}).Count) {return}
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
  $primary=$locks[0]
  $plan=Join-Path $primary.Path 'plan.json'
  $meta=Get-Content -LiteralPath $plan -Raw | ConvertFrom-Json
  if ($meta.revision -cne $primary.Key -or $meta.split -cne 'search') {return}
  $dirs=@(foreach ($item in $locks) {$item.Path; Split-Path -Parent $item.Path})
  $key=$primary.Key
  $store=if ($Lane -eq 'stance-loop') {$locks[1].Key} else {'-'}
  $stem=Join-Path $watch "$Lane-$key"
  $attempts=if (Test-Path -LiteralPath "$stem-2.json") {2} elseif (Test-Path -LiteralPath "$stem-1.json") {1} else {0}
  $n=Get-DuetCount $Lane $primary.Path
  $task=[pscustomobject]@{
    Lane=$Lane;Folders=$folders;Dir=$primary.Path;Dirs=$dirs;Key=$key;Store=$store;Plan=(Get-DuetHash $plan)
    Arguments=$argv;Process=$proc;Log=$logs[0].FullName;Created=$logs[0].CreationTimeUtc.Ticks
    Stem=$stem;Attempts=$attempts;State='attached';Next=$null;Cause=$null;Maps=$n
  }
  if (!(Get-DuetHold $task) -and !$proc.HasExited) {return $task}
}
function Get-DuetView($Task) {
  [pscustomobject]@{lane=$Task.Lane;owner=$Task.Process.Id;started=$Task.Process.StartTime.ToString('o');
    state=$Task.State;through=$Task.Maps;attempts=$Task.Attempts;cause=$Task.Cause}
}
function Write-DuetEvent($Data) {
  Add-Content -LiteralPath $journal -Encoding utf8 -Value (@{at=(Get-Date).ToString('o');record=$Data} | ConvertTo-Json -Depth 4 -Compress)
}
function Test-DuetFree($Task) {
  if (!$Task.Process.HasExited -or (Get-DuetHold $Task)) {return $false}
  if ($env:NODE_OPTIONS -or $env:NODE_PATH -or (Get-Process -Id $Task.Process.Id -ErrorAction SilentlyContinue)) {return $false}
  if ([IO.DriveInfo]::new([IO.Path]::GetPathRoot($Task.Dir)).AvailableFreeSpace -lt 5GB) {return $false}
  foreach ($folder in $Task.Folders) {if (@(Get-DuetLocks $folder).Count) {return $false}}
  $apps=@($Task.Lane)
  if ($Task.Lane -eq 'stance-loop') {$apps+='stance-play'}
  foreach ($proc in Get-CimInstance Win32_Process -Filter "Name='node.exe'") {
    if (!$proc.CommandLine) {return $false}
    foreach ($name in $apps) {
      if ($proc.CommandLine -match ("mistvale-evolution-inlet-$name"+'\.mjs\b')) {return $false}
    }
  }
  if ((Get-DuetHash (Join-Path $Task.Dir 'plan.json')) -cne $Task.Plan -or
      (Get-DuetCount $Task.Lane $Task.Dir) -ne $Task.Maps -or ((Get-DuetPins) -join ' ') -cne $pins) {return $false}
  return $true
}
function Invoke-DuetRetry($Task) {
  # Any failed proof, ambiguous result, exception or new hold ends recovery.
  $Task.State='review'
  if (!$Task.Maps -or $Task.Attempts -ge 2 -or !(Test-DuetFree $Task)) {return}
  $tag=$Task.Lane+'-'+(Get-Date -Format 'yyyyMMdd-HHmmss-fff')
  $proof=Join-Path $watch "$tag.verify"
  $parameters=@($Task.Lane,$Task.Key,$Task.Maps,$Task.Plan,$Task.Store)
  $verify=Start-Process -FilePath $nodePath -ArgumentList (@('--import',$cache,$checker)+$parameters) -WorkingDirectory $project -WindowStyle Hidden -RedirectStandardOutput $proof -RedirectStandardError "$proof.err" -Wait -PassThru
  if ($verify.ExitCode -ne 0 -or (Get-Item -LiteralPath "$proof.err").Length -or
      (Get-Content -LiteralPath $proof -Tail 1) -cne ('verified '+($parameters -join ' ')) -or !(Test-DuetFree $Task)) {return}
  # Consume a persistent slot before launch. A new observer cannot reset it.
  $Task.Attempts++
  $slot=$Task.Stem+'-'+$Task.Attempts+'.json'
  $writer=[System.IO.StreamWriter]::new([IO.File]::Open($slot,'CreateNew','Write','None'))
  try {$writer.WriteLine((@{lane=$Task.Lane;previous=$Task.Process.Id;cause=$Task.Cause;proof=$proof} | ConvertTo-Json -Compress))}
  finally {$writer.Dispose()}
  if (Get-DuetHold $Task) {return}
  $stderr=Join-Path $inlet "$tag.err"
  $stdout=Join-Path $inlet "$tag.log"
  $child=Start-Process -FilePath $nodePath -ArgumentList $Task.Arguments -WorkingDirectory $project -WindowStyle Hidden -RedirectStandardOutput $stdout -RedirectStandardError $stderr -PassThru
  $null=$child.Handle
  $Task.Log=$stderr
  $Task.Created=(Get-Item -LiteralPath $stderr).CreationTimeUtc.Ticks
  $Task.Process=$child
  $Task.State='attached'
  Write-DuetEvent @{lane=$Task.Lane;owner=$child.Id;state='retry';cause=$Task.Cause;proof=$proof}
}
function Update-DuetObserver($Task) {
  if (!$Task.Process.HasExited) {return}
  if ($Task.State -eq 'attached') {
    $Task.State='review'
    $Task.Process.WaitForExit()
    $code=$Task.Process.ExitCode
    $file=Get-Item -LiteralPath $Task.Log
    $body=if (!$file.LinkType -and $file.CreationTimeUtc.Ticks -eq $Task.Created -and $file.Length -le 131072) {
      Get-Content -LiteralPath $Task.Log -Raw
    }
    $Task.Maps=Get-DuetCount $Task.Lane $Task.Dir
    $Task.Cause=Get-DuetRetryCause $true $code $body $Task.Attempts
    if ($code -eq 0) {$Task.State='ended'}
    elseif ($Task.Cause -and !(Get-DuetHold $Task)) {
      $Task.State='backoff'
      $Task.Next=(Get-Date).AddMinutes(@(2,10)[$Task.Attempts])
    }
    Write-DuetEvent @{task=(Get-DuetView $Task);code=$code;log=$Task.Log;next=$Task.Next}
  }
  if ($Task.State -ne 'backoff') {return}
  if (Get-DuetHold $Task) {$Task.State='review'}
  elseif ((Get-Date) -lt $Task.Next) {return}
  else {Invoke-DuetRetry $Task}
  Write-DuetEvent (Get-DuetView $Task)
}

if ($Mode -eq 'Test') {
  $sample=@"
Error: EBUSY: file is busy
    at read (file:///D:/work/warrior/scripts/mistvale-evolution-inlet-purse-data.mjs:5:1)
  code: 'EBUSY'
"@
  foreach ($cause in @('EBUSY','EAGAIN','EMFILE','ENFILE','ETIMEDOUT')) {
    if ((Get-DuetRetryCause $true 1 ($sample.Replace('EBUSY',$cause)) 1) -cne $cause) {throw 'Missed recoverable error'}
  }
  if ((Get-DuetRetryCause $false 1 $sample 0) -or (Get-DuetRetryCause $true 0 $sample 0) -or
      (Get-DuetRetryCause $true 1 $sample 2) -or (Get-DuetRetryCause $true 130 $sample 0) -or
      (Get-DuetRetryCause $true 1 ($sample+' AssertionError') 0) -or
      (Get-DuetRetryCause $true 1 ($sample.Replace('mistvale-','other-')) 0) -or
      (Get-DuetRetryCause $true 1 ($sample.Replace("code: 'EBUSY'","code: 'ENOENT'")) 0) -or
      (Get-DuetRetryCause $true 1 ($sample.Replace('EBUSY','ENOSPC')) 0)) {throw 'Unsafe retry'}
  if ((@(Get-DuetFolders 'stance-loop') -join '/') -ne 'stance-loop/stance-play' -or
      (Get-DuetFolders 'stance-space-train') -ne 'stance-space') {throw 'Bad path mapping'}
  foreach ($bad in @('ladder-climb','ladder-loop','rung-stop','rung-loop','ladder-arena','../duet-loop')) {
    $denied=$false
    try {$null=Get-DuetArguments $bad} catch {$denied=$true}
    if (!$denied) {throw 'Unexpected worker'}
  }
  & $nodePath (Join-Path $project $checker) --test
  if ($LASTEXITCODE -ne 0) {throw 'Failed preflight tests'}
  Write-Output 'Duet watcher safety tests passed'
  return
}
if ($env:NODE_OPTIONS -or $env:NODE_PATH) {throw 'Unexpected Node environment'}
$nodes=@(Get-CimInstance Win32_Process -Filter "Name='node.exe'")
$tasks=@(foreach ($lane in $lanes) {Get-DuetObserver $lane $nodes})
if ($Mode -eq 'Status') {
  foreach ($task in $tasks) {Get-DuetView $task}
  return
}
if (!$tasks.Count) {throw 'No matching live SEARCH jobs'}
$null=[IO.Directory]::CreateDirectory($watch)
if ((Get-Item -LiteralPath $watch).LinkType) {throw 'Invalid monitor root'}
$guard=[IO.File]::Open((Join-Path $watch 'watch.lock'),'OpenOrCreate','ReadWrite','None')
try {
  $journal=Join-Path $watch ('events-'+$PID+'.jsonl')
  $pins=(Get-DuetPins) -join ' '
  Write-DuetEvent @{observer=$PID;lanes=$tasks.Lane}
  foreach ($task in $tasks) {Write-DuetEvent (Get-DuetView $task)}
  while (!(Test-Path -LiteralPath (Join-Path $watch 'STOP'))) {
    $active=@($tasks | Where-Object {$_.State -in @('attached','backoff')})
    if (!$active.Count) {break}
    foreach ($task in $active) {
      try {Update-DuetObserver $task}
      catch {
        $task.State='review'
        Write-DuetEvent @{lane=$task.Lane;state='review';warning=$_.Exception.Message}
      }
    }
    Start-Sleep -Seconds 60
  }
} finally {$guard.Dispose()}

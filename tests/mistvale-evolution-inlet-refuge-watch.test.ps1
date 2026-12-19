# Run directly or through the watcher's -Mode Test entry point.
$ErrorActionPreference='Stop'
if ($Mode -ne 'Test' -or !$preflight) {
  & (Join-Path $PSScriptRoot '../scripts/mistvale-evolution-inlet-refuge-watch.ps1') -Mode Test
  return
}

  $sample=@"
Error: EBUSY: file is busy
    at read (file:///D:/work/warrior/scripts/mistvale-evolution-inlet-purse-data.mjs:5:1)
  code: 'EBUSY'
"@
  foreach ($cause in @('EBUSY','EAGAIN','EMFILE','ENFILE','ETIMEDOUT')) {
    if ((Get-RefugeRetryCause $true 1 ($sample.Replace('EBUSY',$cause)) 1) -cne $cause) {throw 'Missed recoverable error'}
  }
  if ((Get-RefugeRetryCause $false 1 $sample 0) -or (Get-RefugeRetryCause $true 0 $sample 0) -or
      (Get-RefugeRetryCause $true 1 $sample 2) -or (Get-RefugeRetryCause $true 130 $sample 0) -or
      (Get-RefugeRetryCause $true 1 ($sample+' AssertionError') 0) -or
      (Get-RefugeRetryCause $true 1 ($sample.Replace('mistvale-','other-')) 0) -or
      (Get-RefugeRetryCause $true 1 ($sample.Replace("code: 'EBUSY'","code: 'ENOENT'")) 0) -or
      (Get-RefugeRetryCause $true 1 ($sample.Replace('EBUSY','ENOSPC')) 0)) {throw 'Unsafe retry'}

foreach ($lane in $lanes) {
  $argsForLane=Get-RefugeArguments $lane
  $flag=if ($lane -ceq 'chance-run') {'--run'} else {'--follow'}
  if (($argsForLane -join ' ') -cne "--import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-$lane.mjs $flag") {
    throw 'Wrong worker arguments'
  }
}
foreach ($bad in @('chance-merge','splice-forward','selfplay-loop','refuge-ALL','../refuge-run','refuge-retry --run')) {
  $denied=$false
  try {$null=Get-RefugeArguments $bad} catch {$denied=$true}
  if (!$denied) {throw 'Unexpected worker'}
}
if ((Get-RefugeRetryCause $true 1 ($sample+$sample) 0) -or
    (Get-RefugeRetryCause $true 1 ('x'*131073+$sample) 0)) {throw 'Mixed/oversize log accepted'}

# Test the exact embedded verifier with in-memory plans. No job is imported.
$checks=@'
const key='a'.repeat(64)
const base={split:'search',revision:key,unseen:72},files=['closed-0.json','closed-1.json']
const chance={...base,draws:4,jobs:Array.from({length:71},()=>({j:51}))}
const retry={...base,order:[54,18,27,...Array.from({length:360},(_,j)=>j).filter(j=>![54,18,27].includes(j))]}
const series={...base,begin:66,end:108},sfiles=['closed-66.json','closed-67.json']
const standard={...base,limit:360}
eq(next('chance-run',key,2,chance,files),{first:0,j:51})
eq(next('chance-series',key,2,series,sfiles),{first:66,j:68})
eq(next('refuge-retry',key,2,retry,files),{first:0,j:27})
eq(next('refuge-retry',key,3,retry,[...files,'closed-2.json']),{first:0,j:0})
for(const lane of ['refuge-run','refuge-all']){
  eq(next(lane,key,2,standard,files),{first:0,j:2})
  for(const extra of ['trainer.pid','summary.json','STOP','pause','plan.tmp','closed-3.json']){
    assert.throws(()=>next(lane,key,2,standard,[...files,extra]))
  }
  for(const invalid of [{split:'dev'},{limit:2},{revision:'b'.repeat(64)},{unseen:3}]){
    assert.throws(()=>next(lane,key,2,{...standard,...invalid},files))
  }
}
for(const n of [0,42,-1,1.5,NaN])assert.throws(()=>next('chance-series',key,n,series,sfiles))
assert.throws(()=>next('chance-run',key,2,{...chance,draws:5},files))
assert.throws(()=>next('refuge-retry',key,2,{...retry,order:retry.order.toSorted()},files))
assert.throws(()=>next('chance-series',key,2,series,files))
assert.throws(()=>next('chance-series',key,2,series,[sfiles[0],'closed-68.json']))
assert.throws(()=>next('splice-forward',key,2,standard,files))
'@
($preflight+[Environment]::NewLine+$checks) | & $nodePath --input-type=module -
if ($LASTEXITCODE -ne 0) {throw 'Failed synthetic proof tests'}

# Simulate exits and backoff transitions without touching locks or the file system.
function Start-Process {throw 'Test attempted to launch a process'}
function Write-RefugeEvent($Data) {}
function Get-RefugeCount($Dir) {$records}
function Get-Item { [pscustomobject]@{Length=$sample.Length;CreationTimeUtc=$now} }
function Get-Content {$sample}
function Test-Path([string]$LiteralPath,[string]$PathType) {
  if ($LiteralPath.EndsWith('summary.json')) {return $summary}
  if ($LiteralPath.EndsWith('STOP')) {return $stop}
  return $ready -and $LiteralPath.EndsWith('closed-18.json')
}
function New-RefugeFake([int]$code) {
  $proc=[pscustomobject]@{Id=123;StartTime=$now;HasExited=$true;ExitCode=$code}
  Add-Member -InputObject $proc -MemberType ScriptMethod -Name WaitForExit -Value {}
  [pscustomobject]@{
    Lane='refuge-retry';Dir=$project;Dirs=@($project);Order=@(54,18,27);Count=1
    Process=$proc;Log='sample';Created=$now.Ticks;Attempts=0;State='attached'
    Phase='running';Next=$null;Cause=$null
  }
}
$records=1
$now=[DateTime]::UtcNow
$summary=$stop=$ready=$false
$t=New-RefugeFake 1
$t.Process.HasExited=$false
Update-RefugeObserver $t
if ($t.Phase -ne 'waiting' -or $t.State -ne 'attached' -or (Test-RefugeFree $t)) {throw 'Live waiter mistaken for failure'}
$t.Process.HasExited=$true
Update-RefugeObserver $t
if ($t.State -ne 'backoff' -or $t.Cause -ne 'EBUSY' -or $t.Next -lt (Get-Date).AddSeconds(110)) {throw 'Expected backoff'}
$t.Next=(Get-Date).AddMinutes(-1)
Update-RefugeObserver $t
if ($t.Phase -ne 'waiting' -or $t.State -ne 'backoff') {throw 'Restart despite missing parent'}
$stop=$true
Update-RefugeObserver $t
if ($t.State -ne 'held') {throw 'Ignored STOP'}
$stop=$false
$ready=$true
$t=New-RefugeFake 1
$t.Attempts=1
Update-RefugeObserver $t
if ($t.State -ne 'backoff' -or $t.Next -lt (Get-Date).AddMinutes(9)) {throw 'Wrong second delay'}
foreach ($code in @(0,1,130)) {
  $t=New-RefugeFake $code
  $t.Attempts=2
  Update-RefugeObserver $t
  if ($t.State -notin @('review','ended')) {throw 'Retried unknown error, clean exit or exhausted budget'}
}
$summary=$true
$records=3
$t=New-RefugeFake 0
Update-RefugeObserver $t
if ($t.State -ne 'completed') {throw 'Missed completion'}
$t=New-RefugeFake 1
Update-RefugeObserver $t
if ($t.State -ne 'review') {throw 'Retried completed work'}
Write-Output 'Refuge watch synthetic tests passed'

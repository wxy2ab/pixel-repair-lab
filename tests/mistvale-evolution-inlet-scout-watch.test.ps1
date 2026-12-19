# Run directly or through the watcher's -Mode Test entry point.
$ErrorActionPreference='Stop'
if ($Mode -ne 'Test' -or !$preflight) {
  & (Join-Path $PSScriptRoot '../scripts/mistvale-evolution-inlet-scout-watch.ps1') -Mode Test
  return
}

  $sample=@"
Error: EBUSY: file is busy
    at read (file:///D:/work/warrior/scripts/mistvale-evolution-inlet-purse-data.mjs:5:1)
  code: 'EBUSY'
"@
  foreach ($cause in @('EBUSY','EAGAIN','EMFILE','ENFILE','ETIMEDOUT')) {
    if ((Get-ScoutRetryCause $true 1 ($sample.Replace('EBUSY',$cause)) 1) -cne $cause) {throw 'Missed recoverable error'}
  }
  if ((Get-ScoutRetryCause $false 1 $sample 0) -or (Get-ScoutRetryCause $true 0 $sample 0) -or
      (Get-ScoutRetryCause $true 1 $sample 2) -or (Get-ScoutRetryCause $true 130 $sample 0) -or
      (Get-ScoutRetryCause $true 1 ($sample+' AssertionError') 0) -or
      (Get-ScoutRetryCause $true 1 ($sample.Replace('mistvale-','other-')) 0) -or
      (Get-ScoutRetryCause $true 1 ($sample.Replace("code: 'EBUSY'","code: 'ENOENT'")) 0) -or
      (Get-ScoutRetryCause $true 1 ($sample.Replace('EBUSY','ENOSPC')) 0)) {throw 'Unsafe retry'}

foreach ($lane in $lanes) {
  $argsForLane=Get-ScoutArguments $lane
  $flag='--follow'
  if (($argsForLane -join ' ') -cne "--import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-$lane.mjs $flag") {
    throw 'Wrong worker arguments'
  }
}
foreach ($bad in @('scout-audit','scout-integrity','selfplay-loop','scout-BOOK','../scout-feed','scout-lab --run','refuge-retry')) {
  $denied=$false
  try {$null=Get-ScoutArguments $bad} catch {$denied=$true}
  if (!$denied) {throw 'Unexpected worker'}
}
if ((Get-ScoutRetryCause $true 1 ($sample+$sample) 0) -or
    (Get-ScoutRetryCause $true 1 ('x'*131073+$sample) 0)) {throw 'Mixed/oversize log accepted'}

# Test the exact embedded verifier with in-memory plans. No job is imported.
$checks=@'
const p={split:'search',limit:360}
const commits=(...ids)=>ids.map(i=>'closed-'+i+'.json')
for(const lane of paged){
  eq(layout(lane,p,1,commits(0)),{ids:[0],n:72,j:72})
  eq(layout(lane,p,3,commits(0,72,73)),{ids:[0,72,73],n:74,j:74})
  assert.throws(()=>layout(lane,p,2,commits(0,1)))
  assert.throws(()=>layout(lane,p,2,commits(0,73)))
  const first={begin:0,end:72,chain:digest(p)}
  const second={begin:72,end:73,chain:digest(first)}
  eq(chainOf(lane,p,[0,72],k=>k?second:first),digest(second))
  second.chain=digest(p)
  assert.throws(()=>chainOf(lane,p,[0,72],k=>k?second:first))
  first.end=1
  assert.throws(()=>chainOf(lane,p,[0],()=>first))
}
const pool={...p,pilot:72,forward:90}
eq(layout('scout-transfer',pool,2,commits(72,73)),{ids:[72,73],n:74,j:74})
assert.throws(()=>layout('scout-transfer',pool,2,commits(0,72)))
assert.throws(()=>layout('scout-transfer',{...pool,forward:84},1,commits(72)))
const fit={...p,pilot:72,forward:84},burst={split:'search',forward:90,order:sortie}
eq(layout('scout-fit',fit,1,commits(0)),{ids:[0],n:1,j:18})
eq(layout('scout-sortie',burst,1,commits(0)),{ids:[0],n:1,j:4})
assert.throws(()=>layout('scout-sortie',{...burst,order:retry},1,commits(0)))
assert.throws(()=>chainOf('scout-sortie',burst,[0],()=>({k:0,j:0,chain:digest(burst)})))
assert.throws(()=>chainOf('scout-fit',fit,[0],()=>({k:0,j:0,chain:digest(fit)})))
assert.throws(()=>layout('scout-fit',{...fit,forward:90},1,commits(0)))
for(const lane of lanes){
  const plan=lane==='scout-fit'?fit:lane==='scout-transfer'?pool:lane==='scout-sortie'?burst:p
  const files=commits(lane==='scout-transfer'?72:0)
  for(const flag of ['trainer.pid','summary.json','STOP','pause','orphan.tmp','closed-8.json'])
    assert.throws(()=>layout(lane,plan,1,[...files,flag]))
  assert.throws(()=>layout(lane,{...plan,split:'test'},1,files))
  assert.throws(()=>layout(lane,plan,0,[]))
  assert.throws(()=>layout(lane,plan,360,files))
}
assert.throws(()=>layout('scout-audit',p,1,commits(0)))
eq(plannedArms('scout-fit',{},1),['scout'])
eq(plannedArms('scout-sortie',{jobs:[{seat:1,order:['pursuit']}]},1),['pursuit'])
eq(plannedArms('scout-transfer',{decision:{live:'incumbent',test:'hunt2'}},0),['hunt2'])
eq(plannedArms('scout-relay',{jobs:[{seat:2,order:[{name:'hunt0'}]}]},2),['hunt0'])
assert.throws(()=>plannedArms('scout-lab',{jobs:[]},1))
'@
($preflight+[Environment]::NewLine+$checks) | & $nodePath --input-type=module -
if ($LASTEXITCODE -ne 0) {throw 'Failed synthetic proof tests'}

$pilot=@(60,4,18,9,45,66,30,27,1,0)
$sortieOrder=$pilot+@(0..359|Where-Object {$_ -notin $pilot})
$trialOrder=@(54,18,27)+@(0..359|Where-Object {$_ -notin @(54,18,27)})
$first=@(0,72,73)
if (!(Test-ScoutSequence scout-fit $trialOrder @('closed-1.json','closed-0.json')) -or
    (Test-ScoutSequence scout-fit $trialOrder @('closed-54.json')) -or
    !(Test-ScoutSequence scout-lab $first @('closed-72.json','closed-0.json')) -or
    (Test-ScoutSequence scout-relay $first @('closed-0.json','closed-1.json')) -or
    (Test-ScoutSequence scout-book $first @('closed-0.json','closed-73.json')) -or
    (Test-ScoutSequence scout-transfer @(72,73) @('closed-0.json'))) {throw 'Wrong committed page order'}
function Test-ScoutStep([string]$lane,[int]$count,$n,$j,$stage,$gates) {
  $task=[pscustomobject]@{Lane=$lane;Count=$count;Order=@(Get-ScoutOrder $lane @{order=$sortieOrder} $trialOrder)}
  $step=Get-ScoutStep $task
  if ($step.N -ne $n -or $step.J -ne $j -or $step.Stage -ne $stage -or
      ($step.Gates|ConvertTo-Json -Compress) -ne ($gates|ConvertTo-Json -Compress)) {throw "Bad progression $lane at $count"}
}
Test-ScoutStep scout-feed 0 0 0 rolling @{'selfplay-loop'=0}
Test-ScoutStep scout-lab 0 0 0 first-page @{'refuge-retry'=71}
Test-ScoutStep scout-relay 0 0 0 first-page @{'scout-lab'=0}
Test-ScoutStep scout-book 0 0 0 first-page ([ordered]@{'scout-relay'=0;'scout-fit'=71})
Test-ScoutStep scout-book 1 72 72 rolling ([ordered]@{'scout-relay'=72;'scout-fit'=72})
Test-ScoutStep scout-relay 15 86 86 rolling @{'scout-lab'=86}
Test-ScoutStep scout-fit 1 1 18 pilot ([ordered]@{'scout-feed'=18;'refuge-retry'=1})
Test-ScoutStep scout-fit 72 72 72 overlap ([ordered]@{'scout-feed'=72;'refuge-retry'=72})
Test-ScoutStep scout-fit 84 84 84 forward ([ordered]@{'scout-feed'=84;'refuge-retry'=84})
Test-ScoutStep scout-transfer 0 72 72 overlap @{'scout-book'=72}
Test-ScoutStep scout-transfer 18 90 90 forward @{'scout-book'=90}
Test-ScoutStep scout-sortie 9 9 0 pilot @{'selfplay-loop'=0}
Test-ScoutStep scout-sortie 10 10 2 history @{'selfplay-loop'=2}
Test-ScoutStep scout-sortie 90 90 90 forward @{'selfplay-loop'=90}
foreach ($lane in $lanes) {
  $limit=if ($lane -in $pages) {289} elseif ($lane -eq 'scout-transfer') {288} else {360}
  Test-ScoutStep $lane $limit 360 $null finish @{}
}

# Simulate exits and backoff transitions without touching locks or the file system.
function Start-Process {throw 'Test attempted to launch a process'}
function Write-ScoutEvent($Data) {}
function Get-ScoutCount($Dir) {$records}
function Get-Item { [pscustomobject]@{Length=$sample.Length;CreationTimeUtc=$now} }
function Get-Content {$sample}
function Test-Path([string]$LiteralPath,[string]$PathType) {
  if ($LiteralPath.EndsWith('summary.json')) {return $summary}
  if ($LiteralPath.EndsWith('STOP')) {return $stop}
  if ($LiteralPath.EndsWith('closed-1.json')) {return $labelsReady}
  return $ready -and $LiteralPath.EndsWith('closed-18.json')
}
function New-ScoutFake([int]$code) {
  $proc=[pscustomobject]@{Id=123;StartTime=$now;HasExited=$true;ExitCode=$code}
  Add-Member -InputObject $proc -MemberType ScriptMethod -Name WaitForExit -Value {}
  [pscustomobject]@{
    Lane='scout-fit';Dir=$project;Dirs=@($project);Order=@(54,18,27);Count=1
    Process=$proc;Log='sample';Created=$now.Ticks;Attempts=0;State='attached'
    Phase='running';Next=$null;Cause=$null
  }
}
$records=1
$now=[DateTime]::UtcNow
$summary=$stop=$ready=$labelsReady=$false
$t=New-ScoutFake 1
$t.Process.HasExited=$false
Update-ScoutObserver $t
if ($t.Phase -ne 'waiting' -or $t.State -ne 'attached' -or (Test-ScoutFree $t)) {throw 'Live waiter mistaken for failure'}
$t.Process.HasExited=$true
Update-ScoutObserver $t
if ($t.State -ne 'backoff' -or $t.Cause -ne 'EBUSY' -or $t.Next -lt (Get-Date).AddSeconds(110)) {throw 'Expected backoff'}
$t.Next=(Get-Date).AddMinutes(-1)
Update-ScoutObserver $t
if ($t.Phase -ne 'waiting' -or $t.State -ne 'backoff') {throw 'Restart despite missing parent'}
$ready=$true
Update-ScoutObserver $t
if ($t.Phase -ne 'pending-label' -or $t.State -ne 'backoff') {throw 'Missing label gate ignored'}
$stop=$true
Update-ScoutObserver $t
if ($t.State -ne 'held') {throw 'Ignored STOP'}
$stop=$false
$ready=$true
$t=New-ScoutFake 1
$t.Attempts=1
Update-ScoutObserver $t
if ($t.State -ne 'backoff' -or $t.Next -lt (Get-Date).AddMinutes(9)) {throw 'Wrong second delay'}
foreach ($code in @(0,1,130)) {
  $t=New-ScoutFake $code
  $t.Attempts=2
  Update-ScoutObserver $t
  if ($t.State -notin @('review','ended')) {throw 'Retried unknown error, clean exit or exhausted budget'}
}
$summary=$true
$records=3
$t=New-ScoutFake 0
Update-ScoutObserver $t
if ($t.State -ne 'completed') {throw 'Missed completion'}
$t=New-ScoutFake 1
Update-ScoutObserver $t
if ($t.State -ne 'review') {throw 'Retried completed work'}
Write-Output 'Scout watch synthetic tests passed'

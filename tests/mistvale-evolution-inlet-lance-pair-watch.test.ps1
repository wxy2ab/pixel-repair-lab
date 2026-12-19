# Run directly or through the watcher's -Mode Test entry point.
$ErrorActionPreference='Stop'
if ($Mode -ne 'Test' -or !$preflight) {
  & (Join-Path $PSScriptRoot '../scripts/mistvale-evolution-inlet-lance-pair-watch.ps1') -Mode Test
  return
}

  $sample=@"
Error: EBUSY: file is busy
    at read (file:///D:/work/warrior/scripts/mistvale-evolution-inlet-purse-data.mjs:5:1)
  code: 'EBUSY'
"@
  foreach ($cause in @('EBUSY','EAGAIN','EMFILE','ENFILE','ETIMEDOUT')) {
    if ((Get-LancePairRetryCause $true 1 ($sample.Replace('EBUSY',$cause)) 1) -cne $cause) {throw 'Missed recoverable error'}
  }
  if ((Get-LancePairRetryCause $false 1 $sample 0) -or (Get-LancePairRetryCause $true 0 $sample 0) -or
      (Get-LancePairRetryCause $true 1 $sample 2) -or (Get-LancePairRetryCause $true 130 $sample 0) -or
      (Get-LancePairRetryCause $true 1 ($sample+' AssertionError') 0) -or
      (Get-LancePairRetryCause $true 1 ($sample.Replace('mistvale-','other-')) 0) -or
      (Get-LancePairRetryCause $true 1 ($sample.Replace("code: 'EBUSY'","code: 'ENOENT'")) 0) -or
      (Get-LancePairRetryCause $true 1 ($sample.Replace('EBUSY','ENOSPC')) 0)) {throw 'Unsafe retry'}

foreach ($lane in @('lance-control','lance-pair-direct','lance-fork')) {
  if (((Get-LancePairArguments $lane) -join ' ') -cne "--import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-$lane.mjs --follow 360") {
    throw 'Wrong arguments'
  }
}
foreach ($bad in @('lance-pair-study','lance-depth-study','lance-market-loop','LancePair-fork','../lance-control')) {
  $denied=$false
  try {$null=Get-LancePairArguments $bad} catch {$denied=$true}
  if (!$denied) {throw 'Unexpected worker'}
}
if ((Get-LancePairRetryCause $true 1 ($sample+$sample) 0) -or
    (Get-LancePairRetryCause $true 1 ('x'*131073+$sample) 0)) {throw 'Mixed/oversize log accepted'}
$checks=@'
const key='b'.repeat(64),files=['plan.json','closed-37.json','closed-38.json']
const plan={revision:key,split:'search',start:37,limit:360}
for(const lane of lanes){
  layout(lane,key,39,plan,[...files,'map-39'])
  for(const bad of ['STOP','pause','trainer.pid','summary.json','closed-39.json','closed-40.tmp','map-36','map-40','other.json'])
    assert.throws(()=>layout(lane,key,39,plan,[...files,bad]))
  for(const n of [0,36,37,38.5,360])assert.throws(()=>layout(lane,key,n,plan,files))
  for(const delta of [{split:'dev'},{start:0},{limit:323},{revision:'other'}])
    assert.throws(()=>layout(lane,key,39,{...plan,...delta},files))
  const a={j:37,chain:digest(plan)},b={j:38,chain:digest(a),state:digest([])}
  const src={'closed-37':a,'closed-38':b}
  const check=()=>prefix(plan,39,k=>src[k])
  const last=check()
  eq(last,{chain:digest(b),state:b.state})
  b.j++
  assert.throws(check)
  b.j--
  b.chain='bad'
  assert.throws(check)
  const m={config:{townLimits:{actions:1}}},up={m,link:key}
  const t={j:39,m,chain:last.chain,parent:key,stamp:key,prior:last.state,up:key,state:last.state}
  ticket(lane,t,39,last,up)
  assert.throws(()=>ticket(lane,{...t,j:2},39,last,up))
  assert.throws(()=>ticket(lane,{...t,chain:'stale'},39,last,up))
  assert.throws(()=>ticket(lane,t,39,last,{...up,link:'bad'}))
  if(lane!==lanes[0])assert.throws(()=>ticket(lane,t,39,{...last,state:key},up))
}
'@
($preflight+[Environment]::NewLine+$checks) | & $nodePath --input-type=module -
if ($LASTEXITCODE -ne 0) {throw 'Failed synthetic proof tests'}
if (!(Test-LancePairSequence @('closed-38.json','closed-37.json')) -or
    (Test-LancePairSequence @('closed-0.json')) -or (Test-LancePairSequence @('closed-37.json','closed-39.json'))) {
  throw 'Invalid contiguous commit check'
}
# Simulate exits and backoff transitions without touching locks or the file system.
function Start-Process {throw 'Test attempted to launch a process'}
function Write-LancePairEvent($Data) {}
function Get-LancePairCount($Dir) {$records}
function Get-Item { [pscustomobject]@{Length=$sample.Length;CreationTimeUtc=$now} }
function Get-Content {$sample}
function Test-Path([string]$LiteralPath,[string]$PathType) {
  if ($LiteralPath.EndsWith('summary.json')) {return $summary}
  if ($LiteralPath.EndsWith('STOP')) {return $stop}
  if ($LiteralPath.EndsWith('closed-38.json')) {return $labelsReady}
  return $false
}
function New-LancePairFake([int]$code) {
  $proc=[pscustomobject]@{Id=123;StartTime=$now;HasExited=$true;ExitCode=$code}
  Add-Member -InputObject $proc -MemberType ScriptMethod -Name WaitForExit -Value {}
  [pscustomobject]@{
    Lane='lance-control';Dir=$project;Dirs=@($project);Limit=3;Count=1
    Process=$proc;Log='sample';Created=$now.Ticks;Attempts=0;State='attached'
    Phase='running';Next=$null;Cause=$null
  }
}
$records=1
$now=[DateTime]::UtcNow
$summary=$stop=$ready=$labelsReady=$false
$t=New-LancePairFake 1
$t.Process.HasExited=$false
Update-LancePairObserver $t
if ($t.Phase -ne 'waiting' -or $t.State -ne 'attached' -or (Test-LancePairFree $t)) {throw 'Live waiter mistaken for failure'}
$t.Process.HasExited=$true
Update-LancePairObserver $t
if ($t.State -ne 'backoff' -or $t.Cause -ne 'EBUSY' -or $t.Next -lt (Get-Date).AddSeconds(110)) {throw 'Expected backoff'}
$t.Next=(Get-Date).AddMinutes(-1)
Update-LancePairObserver $t
if ($t.Phase -ne 'waiting' -or $t.State -ne 'backoff') {throw 'Restart despite missing parent'}
$stop=$true
Update-LancePairObserver $t
if ($t.State -ne 'held') {throw 'Ignored STOP'}
$stop=$false
$ready=$true
$t=New-LancePairFake 1
$t.Attempts=1
Update-LancePairObserver $t
if ($t.State -ne 'backoff' -or $t.Next -lt (Get-Date).AddMinutes(9)) {throw 'Wrong second delay'}
foreach ($code in @(0,1,130)) {
  $t=New-LancePairFake $code
  $t.Attempts=2
  Update-LancePairObserver $t
  if ($t.State -notin @('review','ended')) {throw 'Retried unknown error, clean exit or exhausted budget'}
}
$summary=$true
$records=3
$t=New-LancePairFake 0
Update-LancePairObserver $t
if ($t.State -ne 'completed') {throw 'Missed completion'}
$t=New-LancePairFake 1
Update-LancePairObserver $t
if ($t.State -ne 'review') {throw 'Retried completed work'}

$labelsReady=$true
foreach ($lane in $lanes) {
  $probe=@{Count=1;Limit=323;Lane=$lane}
  if ((Get-LancePairPhase $probe) -ne 'running') {throw 'Missed sealed original map 38'}
  $probe.Count=2
  if ((Get-LancePairPhase $probe) -ne 'waiting') {throw 'Skipped an unsealed source'}
  $probe.Count=323
  if ((Get-LancePairPhase $probe) -ne 'finishing') {throw 'Waited beyond map 359'}
}
Write-Output 'LancePair watch synthetic tests passed'

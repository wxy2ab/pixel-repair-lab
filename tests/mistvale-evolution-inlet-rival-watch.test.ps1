# Run directly or through the watcher's -Mode Test entry point.
$ErrorActionPreference='Stop'
if ($Mode -ne 'Test' -or !$preflight) {
  & (Join-Path $PSScriptRoot '../scripts/mistvale-evolution-inlet-rival-watch.ps1') -Mode Test
  return
}

  $sample=@"
Error: EBUSY: file is busy
    at read (file:///D:/work/warrior/scripts/mistvale-evolution-inlet-purse-data.mjs:5:1)
  code: 'EBUSY'
"@
  foreach ($cause in @('EBUSY','EAGAIN','EMFILE','ENFILE','ETIMEDOUT')) {
    if ((Get-RivalRetryCause $true 1 ($sample.Replace('EBUSY',$cause)) 1) -cne $cause) {throw 'Missed recoverable error'}
  }
  if ((Get-RivalRetryCause $false 1 $sample 0) -or (Get-RivalRetryCause $true 0 $sample 0) -or
      (Get-RivalRetryCause $true 1 $sample 2) -or (Get-RivalRetryCause $true 130 $sample 0) -or
      (Get-RivalRetryCause $true 1 ($sample+' AssertionError') 0) -or
      (Get-RivalRetryCause $true 1 ($sample.Replace('mistvale-','other-')) 0) -or
      (Get-RivalRetryCause $true 1 ($sample.Replace("code: 'EBUSY'","code: 'ENOENT'")) 0) -or
      (Get-RivalRetryCause $true 1 ($sample.Replace('EBUSY','ENOSPC')) 0)) {throw 'Unsafe retry'}

foreach ($lane in $lanes) {
  $argsForLane=Get-RivalArguments $lane
  $flag='--follow'
  if (($argsForLane -join ' ') -cne "--import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-$lane.mjs $flag") {
    throw 'Wrong worker arguments'
  }
}
foreach ($bad in @('rival-hunt','rival-fit','rival-data','rival-LOOP','../rival-factor','rival-loop --run','scout-fit')) {
  $denied=$false
  try {$null=Get-RivalArguments $bad} catch {$denied=$true}
  if (!$denied) {throw 'Unexpected worker'}
}
if ((Get-RivalRetryCause $true 1 ($sample+$sample) 0) -or
    (Get-RivalRetryCause $true 1 ('x'*131073+$sample) 0)) {throw 'Mixed/oversize log accepted'}

# Test the exact embedded verifier with in-memory plans. No job is imported.
$checks=@'
const key='b'.repeat(64),plan={revision:key,split:'search',limit:360,forward:108}
const files=['plan.json','closed-0.json','closed-1.json']
for(const lane of lanes){
  layout(lane,key,2,plan,files)
  for(const bad of ['STOP','pause','trainer.pid','summary.json','closed-2.json','closed-3.tmp','map-3','other.json'])
    assert.throws(()=>layout(lane,key,2,plan,[...files,bad]))
  for(const n of [0,-1,1.2,360])assert.throws(()=>layout(lane,key,n,plan,files))
  assert.throws(()=>layout(lane,key,2,{...plan,split:'dev'},files))
  assert.throws(()=>layout(lane,key,2,{...plan,revision:'new'},files))
  assert.throws(()=>layout(lane,key,2,plan,['closed-0.json','closed-2.json']))
}
assert.throws(()=>layout('rival-hunt',key,2,plan,files))
assert.throws(()=>layout('rival-loop',key,2,{...plan,forward:109},files))
layout('rival-distill',key,2,plan,[...files,'choice-2.json','weights-1.json'])
assert.throws(()=>layout('rival-distill',key,2,plan,[...files,'weights-2.json']))
assert.throws(()=>layout('rival-lessons',key,2,plan,[...files,'choice-2.json']))
eq(order.slice(0,5),[54,18,27,0,1])
eq(order.indexOf(4),7)
eq(order.indexOf(91),91)
const a={j:0,chain:digest(plan),ticket:null,next:digest([])}
const c={j:1,chain:digest(a),maps:0,weights:[]}
const b={j:1,chain:digest(a),ticket:digest(c),next:digest([3])}
const state={'closed-0':a,'closed-1':b,'choice-1':c,'weights-1':[3]}
const verify=()=>prefix('rival-distill',plan,2,k=>{assert.ok(k in state);return state[k]})
eq(verify(),{chain:digest(b),maps:1,next:b.next})
delete state['weights-1']
assert.throws(verify)
state['weights-1']=[4]
assert.throws(verify)
state['weights-1']=[3]
c.maps++
assert.throws(verify)
c.maps--
b.chain='broken'
assert.throws(verify)
const lesson={j:0,chain:digest(plan),stats:{forks:2},rows:digest([1,2])}
assert.throws(()=>prefix('rival-lessons',plan,1,k=>k==='closed-0'?lesson:[3,4]))
const map={i:12,players:3,config:{victory:'leaders'}},ticket={
  arm:'marksman',view:{rows:[{seat:0,choices:[{},{}]}]},picks:[{seat:0}],decision:{queue:['wait','hunt0','focus']}}
assert.ok(eligible(map))
assert.ok(!eligible({...map,players:2}))
assert.ok(!eligible({...map,config:{victory:'leaders',townLimits:{actions:1}}}))
const ok=(lane,j,name,side=0)=>!!allowed(lane,j,ticket,map,side,name)
assert.ok(ok('rival-panel',4,'marksman-rank1'))
assert.ok(!ok('rival-panel',4,'marksman-rank0')&&!ok('rival-panel',4,'marksman-rank2'))
assert.ok(ok('rival-loop',4,'rival')&&ok('rival-loop',11,'rival')&&ok('rival-loop',108,'rival'))
assert.ok(!ok('rival-loop',107,'rival')&&!ok('rival-loop',108,'rival',1))
assert.ok(!ok('rival-factor',90,'hunt0')&&ok('rival-factor',91,'hunt0'))
assert.ok(!ok('rival-factor',91,'v5')&&ok('rival-factor',91,'wait'))
'@
($preflight+[Environment]::NewLine+$checks) | & $nodePath --input-type=module -
if ($LASTEXITCODE -ne 0) {throw 'Failed synthetic proof tests'}

if (!(Test-RivalSequence @('closed-1.json','closed-0.json')) -or
    (Test-RivalSequence @('closed-1.json')) -or (Test-RivalSequence @('closed-0.json','closed-2.json'))) {
  throw 'Invalid contiguous commit check'
}
$lines=@{
  'rival-panel'='rotation 4 0 1 1 15'
  'rival-loop'='checked 4 1 6 3674 original original 3'
  'rival-factor'='seat 4 0 1 1 0 0 1 0 1'
  'rival-lessons'='4 {"forks":8,"supervised":7,"win":5,"quality":2,"mixed":3}'
  'rival-distill'='4 {"n":3,"base":1,"column":3,"wins":1,"gained":0,"lost":2,"steps":6}'
}
foreach ($lane in $lanes) {
  foreach ($key in $lines.Keys) {
    if ((Test-RivalFirstLine $lane $lines[$key]) -ne ($lane -ceq $key)) {throw "Unexpected first line for $lane"}
  }
}
foreach ($tag in @('loop:4:probe','loop:11:probe','loop:7:history','factor:90:pilot','factor:91:history',
                   'factor:108:forward','distill:107:history','distill:108:forward','distill:360:finish')) {
  $kind,$j,$stage=$tag.Split(':')
  if ((Get-RivalStage @{Lane="rival-$kind";Count=[int]$j;Limit=360}) -ne $stage) {throw "Wrong stage $tag"}
}

# Simulate exits and backoff transitions without touching locks or the file system.
function Start-Process {throw 'Test attempted to launch a process'}
function Write-RivalEvent($Data) {}
function Get-RivalCount($Dir) {$records}
function Get-Item { [pscustomobject]@{Length=$sample.Length;CreationTimeUtc=$now} }
function Get-Content {$sample}
function Test-Path([string]$LiteralPath,[string]$PathType) {
  if ($LiteralPath.EndsWith('summary.json')) {return $summary}
  if ($LiteralPath.EndsWith('STOP')) {return $stop}
  if ($LiteralPath.EndsWith('closed-1.json')) {return $labelsReady}
  return $ready -and $LiteralPath.EndsWith('ticket.json')
}
function New-RivalFake([int]$code) {
  $proc=[pscustomobject]@{Id=123;StartTime=$now;HasExited=$true;ExitCode=$code}
  Add-Member -InputObject $proc -MemberType ScriptMethod -Name WaitForExit -Value {}
  [pscustomobject]@{
    Lane='rival-loop';Dir=$project;Dirs=@($project);Limit=3;Count=1
    Process=$proc;Log='sample';Created=$now.Ticks;Attempts=0;State='attached'
    Phase='running';Next=$null;Cause=$null
  }
}
$records=1
$now=[DateTime]::UtcNow
$summary=$stop=$ready=$labelsReady=$false
$t=New-RivalFake 1
$t.Process.HasExited=$false
Update-RivalObserver $t
if ($t.Phase -ne 'waiting' -or $t.State -ne 'attached' -or (Test-RivalFree $t)) {throw 'Live waiter mistaken for failure'}
$t.Process.HasExited=$true
Update-RivalObserver $t
if ($t.State -ne 'backoff' -or $t.Cause -ne 'EBUSY' -or $t.Next -lt (Get-Date).AddSeconds(110)) {throw 'Expected backoff'}
$t.Next=(Get-Date).AddMinutes(-1)
Update-RivalObserver $t
if ($t.Phase -ne 'waiting' -or $t.State -ne 'backoff') {throw 'Restart despite missing parent'}
$ready=$true
Update-RivalObserver $t
if ($t.Phase -ne 'pending-panel' -or $t.State -ne 'backoff') {throw 'Missing label gate ignored'}
$stop=$true
Update-RivalObserver $t
if ($t.State -ne 'held') {throw 'Ignored STOP'}
$stop=$false
$ready=$true
$t=New-RivalFake 1
$t.Attempts=1
Update-RivalObserver $t
if ($t.State -ne 'backoff' -or $t.Next -lt (Get-Date).AddMinutes(9)) {throw 'Wrong second delay'}
foreach ($code in @(0,1,130)) {
  $t=New-RivalFake $code
  $t.Attempts=2
  Update-RivalObserver $t
  if ($t.State -notin @('review','ended')) {throw 'Retried unknown error, clean exit or exhausted budget'}
}
$summary=$true
$records=3
$t=New-RivalFake 0
Update-RivalObserver $t
if ($t.State -ne 'completed') {throw 'Missed completion'}
$t=New-RivalFake 1
Update-RivalObserver $t
if ($t.State -ne 'review') {throw 'Retried completed work'}

# For map 4 the reordered Scout reference is closed-7, not closed-4.
function Test-RivalClosed($Lane,[int]$Index) {
  if ($Lane -eq 'selfplay-loop') {return $Index -eq 4}
  if ($Lane -eq 'scout-fit') {return $Index -eq $referenceReady}
  throw 'Unexpected upstream'
}
function Get-Content([string]$LiteralPath,[switch]$Raw) {
  if (!$LiteralPath.EndsWith('ticket.json')) {throw 'Unexpected read'}
  return '{"m":{"players":3,"config":{"victory":"leaders"}}}'
}
$panel=@{Lane='rival-panel';Count=4;Limit=360}
$referenceReady=4
if ((Get-RivalPhase $panel) -ne 'pending-reference') {throw 'Used physical map number as Scout index'}
$referenceReady=7
if ((Get-RivalPhase $panel) -ne 'running') {throw 'Failed to recognize reordered Scout reference'}
Write-Output 'Rival watch synthetic tests passed'

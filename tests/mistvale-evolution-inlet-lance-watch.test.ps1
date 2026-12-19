# Run directly or through the watcher's -Mode Test entry point.
$ErrorActionPreference='Stop'
if ($Mode -ne 'Test' -or !$preflight) {
  & (Join-Path $PSScriptRoot '../scripts/mistvale-evolution-inlet-lance-watch.ps1') -Mode Test
  return
}

  $sample=@"
Error: EBUSY: file is busy
    at read (file:///D:/work/warrior/scripts/mistvale-evolution-inlet-purse-data.mjs:5:1)
  code: 'EBUSY'
"@
  foreach ($cause in @('EBUSY','EAGAIN','EMFILE','ENFILE','ETIMEDOUT')) {
    if ((Get-LanceRetryCause $true 1 ($sample.Replace('EBUSY',$cause)) 1) -cne $cause) {throw 'Missed recoverable error'}
  }
  if ((Get-LanceRetryCause $false 1 $sample 0) -or (Get-LanceRetryCause $true 0 $sample 0) -or
      (Get-LanceRetryCause $true 1 $sample 2) -or (Get-LanceRetryCause $true 130 $sample 0) -or
      (Get-LanceRetryCause $true 1 ($sample+' AssertionError') 0) -or
      (Get-LanceRetryCause $true 1 ($sample.Replace('mistvale-','other-')) 0) -or
      (Get-LanceRetryCause $true 1 ($sample.Replace("code: 'EBUSY'","code: 'ENOENT'")) 0) -or
      (Get-LanceRetryCause $true 1 ($sample.Replace('EBUSY','ENOSPC')) 0)) {throw 'Unsafe retry'}

foreach ($line in @('convoy panel convoy leaders','stride panel stride leaders','bank run bank leaders','volley window volley leaders','market market-loop 360')) {
  $lane,$main,$extra=$line.Split(' ',3)
  $expected="--import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-$main.mjs --follow $extra"
  if (((Get-LanceArguments $lane) -join ' ') -cne $expected) {throw 'Wrong arguments'}
}
foreach ($bad in @('rung-loop','flank','Convoy','../stride','bank --run','lance-panel')) {
  $denied=$false
  try {$null=Get-LanceArguments $bad} catch {$denied=$true}
  if (!$denied) {throw 'Unexpected worker'}
}
if ((Get-LanceRetryCause $true 1 ($sample+$sample) 0) -or
    (Get-LanceRetryCause $true 1 ('x'*131073+$sample) 0)) {throw 'Mixed/oversize log accepted'}
$checks=@'
const key='b'.repeat(64),files=['plan.json','closed-0.json','closed-1.json']
for(const lane of lanes){
  const p={revision:key,split:'search',order:order(lane),name:lane,rule:'leaders',boundary:36,forward:36,stamp:{model:'warm'}}
  const [j,k,next]=p.order
  eq(p.order.slice(0,4),lane==='market'?[10,21,26,0]:[9,10,14,0])
  eq(new Set(p.order).size,360)
  eq(p.order[36],36)
  layout(lane,key,2,p,[...files,'map-'+next])
  for(const bad of ['STOP','pause','trainer.pid','summary.json','closed-2.json','closed-3.tmp','map-0','other.json'])
    assert.throws(()=>layout(lane,key,2,p,[...files,bad]))
  for(const n of [0,-1,1.2,360])assert.throws(()=>layout(lane,key,n,p,files))
  assert.throws(()=>layout(lane,key,2,{...p,split:'dev'},files))
  assert.throws(()=>layout(lane,key,2,{...p,order:[...p.order].reverse()},files))
  const a={i:0,j,chain:digest(p),state:'warm'}
  const b={i:1,j:k,chain:digest(a),state:'warm'}
  const src={'closed-0':a,'closed-1':b}
  const check=()=>prefix(lane,p,2,k=>src[k])
  eq(check().chain,digest(b))
  b.j++
  assert.throws(check)
  b.j--
  if(lane==='market'){
    b.state=digest('new')
    assert.throws(check)
    b.data={player:digest('student'),rows:digest([])}
    src['map-'+k+'/player']='student'
    src['map-'+k+'/state']='new'
    src['map-'+k+'/rows']=[]
    eq(check().last,k)
    src['map-'+k+'/player']='broken'
    assert.throws(check)
  }
  b.chain='bad'
  assert.throws(check)
  const config={victory:'eliminate',townLimits:{actions:1}}
  eq(eligible(lane,{config}),lane==='market')
  config.victory='leaders'
  assert.ok(eligible(lane,{config}))
  config.townLimits.actions=0
  assert.ok(!eligible(lane,{config}))
}
'@
($preflight+[Environment]::NewLine+$checks) | & $nodePath --input-type=module -
if ($LASTEXITCODE -ne 0) {throw 'Failed synthetic proof tests'}
if (!(Test-LanceSequence @('closed-1.json','closed-0.json')) -or
    (Test-LanceSequence @('closed-1.json')) -or (Test-LanceSequence @('closed-0.json','closed-2.json'))) {
  throw 'Invalid contiguous commit check'
}
function Get-LanceLocks($Lane) {
  [pscustomobject]@{Path=(Get-LancePath $Lane);Owner=123}
}
$sibling=@{ProcessId=123;CommandLine=('"'+$nodePath+'" '+((Get-LanceArguments 'stride') -join ' '))}
if (!(Test-LanceSibling convoy $sibling) -or (Test-LanceSibling stride $sibling)) {throw 'Invalid panel isolation'}
$sibling.ProcessId=122
if (Test-LanceSibling convoy $sibling) {throw 'Ignored sibling lock'}
$sibling.ProcessId=123
$sibling.CommandLine+=' 2'
if (Test-LanceSibling convoy $sibling) {throw 'Accepted nonstandard command'}
# Simulate exits and backoff transitions without touching locks or the file system.
function Start-Process {throw 'Test attempted to launch a process'}
function Write-LanceEvent($Data) {}
function Get-LanceCount($Dir) {$records}
function Get-Item { [pscustomobject]@{Length=$sample.Length;CreationTimeUtc=$now} }
function Get-Content {$sample}
function Test-Path([string]$LiteralPath,[string]$PathType) {
  if ($LiteralPath.EndsWith('summary.json')) {return $summary}
  if ($LiteralPath.EndsWith('STOP')) {return $stop}
  if ($LiteralPath.EndsWith('closed-10.json')) {return $labelsReady}
  return $false
}
function New-LanceFake([int]$code) {
  $proc=[pscustomobject]@{Id=123;StartTime=$now;HasExited=$true;ExitCode=$code}
  Add-Member -InputObject $proc -MemberType ScriptMethod -Name WaitForExit -Value {}
  [pscustomobject]@{
    Lane='convoy';Order=@(9,10,14);Dir=$project;Dirs=@($project);Limit=3;Count=1
    Process=$proc;Log='sample';Created=$now.Ticks;Attempts=0;State='attached'
    Phase='running';Next=$null;Cause=$null
  }
}
$records=1
$now=[DateTime]::UtcNow
$summary=$stop=$ready=$labelsReady=$false
$t=New-LanceFake 1
$t.Process.HasExited=$false
Update-LanceObserver $t
if ($t.Phase -ne 'waiting' -or $t.State -ne 'attached' -or (Test-LanceFree $t)) {throw 'Live waiter mistaken for failure'}
$t.Process.HasExited=$true
Update-LanceObserver $t
if ($t.State -ne 'backoff' -or $t.Cause -ne 'EBUSY' -or $t.Next -lt (Get-Date).AddSeconds(110)) {throw 'Expected backoff'}
$t.Next=(Get-Date).AddMinutes(-1)
Update-LanceObserver $t
if ($t.Phase -ne 'waiting' -or $t.State -ne 'backoff') {throw 'Restart despite missing parent'}
$stop=$true
Update-LanceObserver $t
if ($t.State -ne 'held') {throw 'Ignored STOP'}
$stop=$false
$ready=$true
$t=New-LanceFake 1
$t.Attempts=1
Update-LanceObserver $t
if ($t.State -ne 'backoff' -or $t.Next -lt (Get-Date).AddMinutes(9)) {throw 'Wrong second delay'}
foreach ($code in @(0,1,130)) {
  $t=New-LanceFake $code
  $t.Attempts=2
  Update-LanceObserver $t
  if ($t.State -notin @('review','ended')) {throw 'Retried unknown error, clean exit or exhausted budget'}
}
$summary=$true
$records=3
$t=New-LanceFake 0
Update-LanceObserver $t
if ($t.State -ne 'completed') {throw 'Missed completion'}
$t=New-LanceFake 1
Update-LanceObserver $t
if ($t.State -ne 'review') {throw 'Retried completed work'}

$labelsReady=$true
$probe=@{Count=1;Limit=360;Order=@(9,10,14)}
if ((Get-LancePhase $probe) -ne 'running') {throw 'Missed Rung source'}
$probe.Order=@(10,21,26)
if ((Get-LancePhase $probe) -ne 'waiting') {throw 'Mixed pilot orders'}
foreach ($i in @(2,3,35,36,359,360)) {
  $expected=if ($i -lt 3) {'pilot'} elseif ($i -lt 36) {'history'} elseif ($i -lt 360) {'forward'} else {'finish'}
  if ((Get-LanceStage @{Count=$i;Order=@(0..359);Limit=360}) -ne $expected) {throw 'Wrong stage'}
}
Write-Output 'Lance watch synthetic tests passed'

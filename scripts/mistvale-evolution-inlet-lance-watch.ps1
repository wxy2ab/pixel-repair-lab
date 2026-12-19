# Existing SEARCH workers only. A held Windows process handle, not
# a lock, an observation timeout or output age, determines process exit.
[CmdletBinding()]
param([ValidateSet('Status','Follow','Test')][string]$Mode='Status')
$ErrorActionPreference='Stop'
$project=Split-Path -Parent $PSScriptRoot
$inlet=Join-Path $project 'training/mistvale/evolution/inlet'
$watch=Join-Path $inlet 'lance-watch'
$nodePath=(Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
$cache='./scripts/mistvale-evolution-input-cache.mjs'

$lanes=@('convoy','stride','bank','volley','market')
$folders=@{convoy='lance-panel';stride='lance-panel';bank='lance-run';volley='lance-window';market='lance-market-loop';'rung-loop'='rung-loop'}
$panel='6446fc19bdcbe20442b8416639f6f9a0deedc2bdda6dc7e552a2b9576661e9cb'
$manifest=@{
  convoy=@($panel,'1059adbaa41ca42a5d0bb32c3dea469796d2b770d054593c212c8a476925274c')
  stride=@($panel,'db6e3ad04503ef162d245243366897120774e91ee54a2a789d13d85a0f660925')
  bank=@('1da94f00273d4935c994b80e7351a4260ee038598a333b20ef651ea0b1195261',
    'e6f6a58c7685fce6baf0af9ccf59c0fc9eb5fb06bcdbaab8d883cec92a28cdbf')
  volley=@('f83ce6614d059a84d0a476d673d605cf116ad3b26d449961aeee88d9214a7990',
    '1133790c523ce01c12f27406b8c626add58d55182b5cfcbb6a134959a953144f')
  market=@('7916daca65034de61ae999194b2f7776bd347cdd0c48f8859ab65e62b5fd1a79',
    '26c021d913adef10fe3b9ba372e6022fb6028ffca96d662d8ce6c377f9b5f2c4')
  'rung-loop'=@('06272e6f8e0d5918be4f4e5cc5b113fbe22b6f9f3faafbefebfbc72850974823',
    'b0b94d2f0e1b5a3b07515feea814a979eb7dd66d8863e69dfa637f6921bfd7b6')
}
# Only a confirmed, recoverable exit runs prove(). Status hashes source text.
$preflight=@'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {join,dirname,basename} from 'node:path'
import {readFileSync,readdirSync,lstatSync,existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {gunzipSync} from 'node:zlib'
const eq=assert.deepEqual
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
function get(dir,name){
  const path=join(dir,name+'.json')
  assert.ok(lstatSync(dir).isDirectory()&&lstatSync(path).isFile())
  return JSON.parse(readFileSync(path))
}
const folders={convoy:'lance-panel',stride:'lance-panel',bank:'lance-run',volley:'lance-window',market:'lance-market-loop'}
const lanes=Object.keys(folders)
function order(lane){
  const first=lane==='market'?[10,21,26]:[9,10,14]
  return [...first,...Array.from({length:360},(_,i)=>i).filter(j=>!first.includes(j))]
}
// Reproduce sources() and version() without running any watched code.
const texts=new Map()
function revision(lane){
  const seen=new Set()
  function visit(name){
    if(seen.has(name))return
    seen.add(name)
    if(!texts.has(name))texts.set(name,readFileSync(join('scripts',name),'utf8').replaceAll('\r\n','\n'))
    for(const m of texts.get(name).matchAll(/(?:from\s*|import\s*)['"]\.\/(mistvale-[a-z0-9-]+\.mjs)['"]/g))visit(m[1])
  }
  visit('mistvale-evolution-inlet-'+(folders[lane]??lane)+'.mjs')
  const names=[...seen]
  names.sort()
  return digest(names.map(name=>texts.get(name)))
}
function layout(lane,key,n,p,files){
  assert.ok(lanes.includes(lane)&&Number.isSafeInteger(n)&&n>0&&n<360)
  eq([p.revision,p.split,p.order],[key,'search',order(lane)])
  if(lane==='market')eq(p.boundary,36)
  else eq([p.name,p.rule,p.forward],[lane,'leaders',36])
  eq(files.filter(f=>/^closed-/i.test(f)).sort(),Array.from({length:n},(_,i)=>'closed-'+i+'.json').sort())
  const maps=new Set(p.order.slice(0,n+1).map(j=>'map-'+j))
  for(const f of files)assert.ok(f==='plan.json'||f.startsWith('closed-')||maps.has(f),'Unexpected '+f)
}
function prefix(lane,p,n,read){
  let chain=digest(p),state=p.stamp?.model,last=null
  for(let i=0;i<n;i++){
    const j=p.order[i],s=read('closed-'+i)
    eq([s.chain,s.j,s.i],[chain,j,i])
    if(lane==='market'){
      if(s.data){
        eq(digest(read('map-'+j+'/state')),s.state)
        eq(digest(read('map-'+j+'/player')),s.data.player)
        eq(digest(read('map-'+j+'/rows')),s.data.rows)
        last=j
      }else eq(s.state,state)
      state=s.state
    }
    chain=digest(s)
  }
  return {chain,state,last}
}
function input(home,p,j){
  const d=join(home,'rung-loop',revision('rung-loop')),src=get(d,'plan')
  eq([src.split,src.release,digest(src)],['search',p.release,p.parent])
  const s=get(d,'closed-'+j),map=join(d,'map-'+j)
  const t=get(map,'ticket'),r=get(map,'rows'),m=t.m
  eq([s.j,s.chain,s.ticket,s.rows],[j,digest(j?get(d,'closed-'+(j-1)):src),digest(t),digest(r)])
  eq([t.j,t.chain,m.i,m.seats],[j,s.chain,468000+j,r.map(t=>t.seat)])
  assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
  return {m,stamp:digest(s),wins:r.map(t=>t.b.win)}
}
function eligible(lane,m){
  return !!m.config.townLimits?.actions&&(lane==='market'||m.config.victory==='leaders')
}
function pending(root,lane,i,j,state,up,market){
  const d=join(root,'map-'+j),{m,stamp}=up
  if(!existsSync(d))return null
  assert.ok(eligible(lane,m)&&lstatSync(d).isDirectory())
  const t=get(d,'ticket'),key=digest(t)
  eq([t.i,t.j,t.m,t.stamp,t.chain],[i,j,m,stamp,state.chain])
  let arms
  if(lane==='market'){
    eq(t.prior,state.state)
    arms=market(t,up,state)
  }else eq(t.name,lane)
  const links=[key]
  // Market saves retry before further games and then rows/player/state.
  // Once any of these exists, require manual verification of partial updates.
  for(const f of readdirSync(d)){
    if(f==='ticket.json')continue
    eq(f,'games')
    const games=join(d,f)
    assert.ok(lstatSync(games).isDirectory())
    for(const name of readdirSync(games).sort()){
      const path=join(games,name),match=/^([1-9]\d*)-([0-3])-([a-z]+)\.json\.gz$/.exec(name)
      assert.ok(match&&lstatSync(path).isFile())
      const [,id,k,arm]=match,seat=Number(k)
      assert.ok(+id===m.i&&m.seats.includes(seat)&&(arms?arms[seat].includes(arm):arm===lane))
      const {request,one,receipt,link}=JSON.parse(gunzipSync(readFileSync(path)))
      eq([request,link,receipt.hash,receipt.repairs,one.data.terrain,one.data.repairs],
        [digest([key,m.i,m.terrain,seat,arm]),digest([request,one,receipt]),one.data.hash,0,m.terrain,[]])
      if(arms){
        const {c,x,incumbent}=t.views[seat]
        eq(one.market,{seat,c,x,arm,incumbent})
      }
      links.push(link)
    }
  }
  return links
}
function inspect(root,home,lane,key,n,hash,market){
  for(let d=root;d!==dirname(home);d=dirname(d)){
    assert.ok(lstatSync(d).isDirectory())
    for(const flag of ['STOP','pause'])assert.ok(!existsSync(join(d,flag)))
  }
  const p=get(root,'plan')
  eq(createHash('sha256').update(readFileSync(join(root,'plan.json'))).digest('hex'),hash)
  const files=readdirSync(root)
  layout(lane,key,n,p,files)
  for(const file of files.filter(f=>f.startsWith('map-'))){
    const d=join(root,file)
    assert.ok(lstatSync(d).isDirectory())
    for(const f of readdirSync(d)){
      const path=join(d,f)
      if(f==='games'){
        assert.ok(lstatSync(path).isDirectory())
        for(const g of readdirSync(path))assert.ok(/^\d+-[0-3]-[a-z]+\.json\.gz$/.test(g)&&lstatSync(join(path,g)).isFile())
      }else assert.ok(lstatSync(path).isFile()&&(f==='ticket.json'||lane==='market'&&/^(retry|rows|player|state)\.json$/.test(f)))
    }
  }
  const state=prefix(lane,p,n,k=>get(root,k)),j=p.order[n],up=input(home,p,j)
  return {state,up,pending:pending(root,lane,n,j,state,up,market)}
}
async function prove(lane,key,count,hash){
  setPriority(0,constants.priority.PRIORITY_LOW)
  assert.ok(lanes.includes(lane)&&/^[a-f0-9]{64}$/.test(key)&&/^[a-f0-9]{64}$/.test(hash))
  eq(revision(lane),key)
  const n=Number(count),home=join(process.cwd(),'training/mistvale/evolution/inlet')
  const base=join(home,folders[lane],key),root=lane==='market'?base:join(base,lane,'leaders')
  const worker=await import('./scripts/mistvale-evolution-inlet-'+folders[lane]+'.mjs')
  let market
  if(lane==='market'){
    eq(worker.root,root)
    const {commit,schedule}=await import('./scripts/mistvale-evolution-inlet-lance-market-schedule.mjs')
    const {warm}=await import('./scripts/mistvale-evolution-inlet-lance-market-warm.mjs')
    const {player}=await import('./scripts/mistvale-evolution-inlet-lance-market-learn.mjs')
    market=(t,up,state)=>{
      const data=warm(),prior=state.last===null?data.state:get(join(root,'map-'+state.last),'state')
      eq(digest(prior),state.state)
      eq(t.weights,player(prior))
      eq(t.choices,commit(data.network,prior,t.views))
      eq(t.choices.length,up.m.seats.length)
      return t.choices.map((v,k)=>schedule(prior,v,up.wins[k]).trials)
    }
  }else eq(lane==='stride'||lane==='convoy'?worker.setup(lane,'leaders').dir:worker.root(lane,'leaders'),root)
  const before=inspect(root,home,lane,key,n,hash,market)
  if(market)await worker.run('verify',n)
  else await worker.run('verify',lane,'leaders',n)
  eq(inspect(root,home,lane,key,n,hash,market),before)
  console.log(['verified',lane,key,count,hash].join(' '))
}
if(process.argv.length>2)await prove(...process.argv.slice(2))
'@

function Get-LanceRetryCause([bool]$Ended,[int]$Code,[string]$Body,[int]$Attempts) {
  if (!$Ended -or $Code -ne 1 -or $Attempts -ge 2 -or !$Body -or $Body.Length -gt 131072) {return}
  if ($Body -match 'assertion|interrupt|cancelled|aborted|ENOSPC|corrupt|SIGTERM|SIGINT|SIGBREAK|SyntaxError|TypeError|RangeError|ReferenceError|ERR_ASSERTION') {return}
  if ([regex]::Matches($Body,'\b\w*Error:').Count -ne 1) {return}
  if ($Body -cnotmatch '(?m)^Error: (EBUSY|EAGAIN|EMFILE|ENFILE|ETIMEDOUT):') {return}
  $cause=$Matches[1]
  if ([regex]::Matches($Body,"(?m)^\s*code: '[A-Z_]+',?\s*$").Count -eq 1 -and
      $Body.Contains("code: '$cause'") -and $Body -cmatch '(?m)^\s+at .*mistvale-.*\.mjs:\d+') {return $cause}
}
function Get-LanceArguments($Lane) {
  if ($Lane -cnotin $lanes) {throw 'Unknown SEARCH worker'}
  $main="scripts/mistvale-evolution-inlet-$($folders[$Lane]).mjs"
  if ($Lane -eq 'market') {return '--import',$cache,$main,'--follow','360'}
  return '--import',$cache,$main,'--follow',$Lane,'leaders'
}
function Get-LanceLocks($Lane) {
  $base=Join-Path $inlet $folders[$Lane]
  foreach ($dir in Get-ChildItem -LiteralPath $base -Directory -Force) {
    if ($dir.LinkType) {throw 'Unexpected link'}
    $path=if ($Lane -eq 'market') {$dir.FullName} else {Join-Path $dir.FullName $Lane 'leaders'}
    $file=Join-Path $path 'trainer.pid'
    if (!(Test-Path -LiteralPath $file)) {continue}
    if ((Get-Item -LiteralPath $file -Force).LinkType) {throw 'Lock link'}
    if ($dir.Name -cnotmatch '^[0-9a-f]{64}$') {throw 'Unexpected lock directory'}
    [pscustomobject]@{Path=$path;Key=$dir.Name;Owner=[int](Get-Content -LiteralPath $file -Raw)}
  }
}
function Get-LanceCount($Dir) {
  [System.IO.Directory]::GetFiles($Dir,'closed-*.json').Length
}
function Test-LanceSequence($Files) {
  if ($Files.Count -gt 360) {return $false}
  $ids=[Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
  foreach ($f in $Files) {if (!$ids.Add([IO.Path]::GetFileName($f))) {return $false}}
  for ($i=0;$i -lt $Files.Count;$i++) {
    if (!$ids.Contains("closed-$i.json")) {return $false}
  }
  return $true
}
function Get-LancePath($Lane) {
  if (!$manifest.ContainsKey($Lane)) {throw 'Unknown SEARCH source'}
  $base=Join-Path $inlet $folders[$Lane] $manifest[$Lane][0]
  if ($Lane -in @('market','rung-loop')) {return $base}
  Join-Path $base $Lane 'leaders'
}
function Get-LanceDirs($Lane) {
  $base=Join-Path $inlet $folders[$Lane]
  $dir=Get-LancePath $Lane
  while ($dir -ne $base) {
    $dir
    $dir=Split-Path -Parent $dir
  }
  $base
}
function Test-LancePlan($Lane) {
  $plan=Join-Path (Get-LancePath $Lane) 'plan.json'
  foreach ($file in @($inlet,$plan)+@(Get-LanceDirs $Lane)) {
    if ((Get-Item -LiteralPath $file -Force).LinkType) {return $false}
  }
  (Get-LanceHash $plan) -ceq $manifest[$Lane][1]
}
function Get-LanceStage($Task) {
  $i=$Task.Count
  if ($i -lt 0 -or $i -gt $Task.Limit) {throw 'Invalid Lance progress'}
  if ($i -eq $Task.Limit) {return 'finish'}
  if ($i -lt 3) {return 'pilot'}
  if ($Task.Order[$i] -lt 36) {return 'history'}
  return 'forward'
}
function Get-LancePhase($Task) {
  if ((Get-LanceStage $Task) -eq 'finish') {return 'finishing'}
  $j=$Task.Order[$Task.Count]
  if (!(Test-Path -LiteralPath (Join-Path (Get-LancePath 'rung-loop') "closed-$j.json") -PathType Leaf)) {return 'waiting'}
  return 'running'
}
function Test-LanceSibling($Lane,$Proc) {
  if ($Lane -notin @('convoy','stride')) {return $false}
  $other=if ($Lane -eq 'convoy') {'stride'} else {'convoy'}
  $command=(Get-LanceArguments $other) -join ' '
  if ($Proc.CommandLine -cnotin @(('"'+$nodePath+'" '+$command),($nodePath+' '+$command))) {return $false}
  $locks=@(Get-LanceLocks $other)
  return $locks.Count -eq 1 -and $locks[0].Owner -eq $Proc.ProcessId -and $locks[0].Path -ceq (Get-LancePath $other)
}
function Get-LanceHold($Task) {
  foreach ($dir in @($watch,$inlet)+$Task.Dirs) {
    foreach ($flag in @('STOP','pause')) {
      if (Test-Path -LiteralPath (Join-Path $dir $flag)) {return $true}
    }
  }
  return $false
}
function Get-LanceHash($File) {
  (Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash.ToLowerInvariant()
}
function Test-LanceCode($Names) {
  $expected=@{}
  foreach ($name in $Names) {$expected[$name]=$manifest[$name][0]}
  $inputCode=$preflight+[Environment]::NewLine+'for(const [name,key] of Object.entries('+
    ($expected | ConvertTo-Json -Compress)+'))eq(revision(name),key,name);console.log("matched")'
  Push-Location -LiteralPath $project
  try {
    $message=$inputCode | & $nodePath --input-type=module -
    return ($LASTEXITCODE -eq 0 -and $message -ceq 'matched')
  } finally {Pop-Location}
}
function Get-LancePins {
  foreach ($file in @($nodePath,$PSCommandPath,(Join-Path $project $cache),
    (Join-Path $PSScriptRoot 'train-mistvale-v13-auto.mjs'))) {Get-LanceHash $file}
  # The workers' revision keys hash JS imports under scripts. The engine
  # modules in games/mistvale are loaded separately.
  $engine=Join-Path $project 'games/mistvale'
  foreach ($file in Get-ChildItem -LiteralPath $engine -File -Filter '*.js' | Sort-Object Name) {
    if ($file.Name -notin @('game.js','v13-auto-weights.js')) {
      $file.Name; Get-LanceHash $file.FullName
    }
  }
}
function Get-LanceObserver($Lane,$Nodes) {
  $argv=@(Get-LanceArguments $Lane)
  $locks=@(Get-LanceLocks $Lane)
  if ($locks.Count -ne 1) {return}
  $primary=$locks[0]
  if ($primary.Path -cne (Get-LancePath $Lane) -or !(Test-LancePlan $Lane)) {return}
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
  $folder=$folders[$Lane]
  $logs=@(Get-ChildItem -LiteralPath $inlet -File -Filter "ch-$folder-*.err" | Where-Object {
    $_.BaseName -cmatch ('^ch-'+$folder+'-\d{17}$') -and
    [Math]::Abs(($_.CreationTime-$proc.StartTime).TotalSeconds) -le 3
  })
  if ($logs.Count -ne 1 -or $logs[0].LinkType -or $logs[0].Length) {return}
  $stdout=Get-Item -LiteralPath ([IO.Path]::ChangeExtension($logs[0].FullName,'log'))
  if ($stdout.LinkType -or [Math]::Abs(($stdout.CreationTime-$proc.StartTime).TotalSeconds) -gt 3) {return}
  if ((Get-Content -LiteralPath $stdout.FullName -TotalCount 1) -cne $primary.Path) {return}
  $lock=Get-Item -LiteralPath (Join-Path $primary.Path 'trainer.pid')
  if ($lock.LinkType -or ($lock.CreationTime-$proc.StartTime).TotalSeconds -lt -1 -or
      ($lock.LastWriteTime-$proc.StartTime).TotalSeconds -gt 180 -or
      (Get-Content -LiteralPath $lock.FullName -Raw) -cne [string]$owner) {return}
  $plan=Join-Path $primary.Path 'plan.json'
  $meta=Get-Content -LiteralPath $plan -Raw | ConvertFrom-Json
  if ($meta.revision -cne $primary.Key -or $meta.split -cne 'search') {return}
  $dirs=@(Get-LanceDirs $Lane)+@(Get-LanceDirs 'rung-loop')
  $sources=@('rung-loop')
  if (!(Test-LancePlan 'rung-loop') -or $meta.order.Count -ne 360) {return}
  if ($Lane -ne 'market' -and ($meta.name -cne $Lane -or $meta.rule -cne 'leaders')) {return}
  $key=$primary.Key
  $stem=Join-Path $watch "$Lane-$key"
  $attempts=if (Test-Path -LiteralPath "$stem-2.json") {2} elseif (Test-Path -LiteralPath "$stem-1.json") {1} else {0}
  $files=[IO.Directory]::GetFiles($primary.Path,'closed-*.json')
  if (!(Test-LanceSequence $files)) {return}
  $n=$files.Length
  $task=[pscustomobject]@{
    Lane=$Lane;Dir=$primary.Path;Dirs=$dirs;Sources=$sources;Key=$key;Limit=360;Order=$meta.order;Plan=$manifest[$Lane][1]
    Arguments=$argv;Process=$proc;Log=$logs[0].FullName;Created=$logs[0].CreationTimeUtc.Ticks
    Stem=$stem;Attempts=$attempts;State='attached';Next=$null;Cause=$null;Count=$n;Phase=$null
  }
  $task.Phase=Get-LancePhase $task
  if (!(Get-LanceHold $task) -and !$proc.HasExited) {return $task}
}
function Get-LanceView($Task) {
  [pscustomobject]@{lane=$Task.Lane;owner=$Task.Process.Id;started=$Task.Process.StartTime.ToString('o')
    state=$Task.State;phase=$Task.Phase;closed=$Task.Count;limit=$Task.Limit
    stage=(Get-LanceStage $Task);map=$Task.Order[$Task.Count];attempts=$Task.Attempts;cause=$Task.Cause}
}
function Write-LanceEvent($Data) {
  Add-Content -LiteralPath $journal -Encoding utf8 -Value (@{at=(Get-Date).ToString('o');record=$Data} | ConvertTo-Json -Depth 4 -Compress)
}
function Test-LanceFree($Task) {
  if (!$Task.Process.HasExited -or (Get-LanceHold $Task)) {return $false}
  if ($env:NODE_OPTIONS -or $env:NODE_PATH -or (Get-Process -Id $Task.Process.Id -ErrorAction SilentlyContinue)) {return $false}
  if ([IO.DriveInfo]::new([IO.Path]::GetPathRoot($Task.Dir)).AvailableFreeSpace -lt 5GB) {return $false}
  if (@(Get-LanceLocks $Task.Lane).Count) {return $false}
  $scriptPattern=[regex]::Escape($Task.Arguments[2].Split('/')[-1])+'\b'
  foreach ($proc in Get-CimInstance Win32_Process -Filter "Name='node.exe'") {
    if (!$proc.CommandLine -or ($proc.CommandLine -match $scriptPattern -and !(Test-LanceSibling $Task.Lane $proc))) {return $false}
  }
  foreach ($name in @($Task.Lane)+$Task.Sources) {if (!(Test-LancePlan $name)) {return $false}}
  if (!(Test-LanceCode (@($Task.Lane)+$Task.Sources))) {return $false}
  if ((Test-Path -LiteralPath (Join-Path $Task.Dir 'summary.json')) -or
      (Get-LanceCount $Task.Dir) -ne $Task.Count -or ((Get-LancePins) -join ' ') -cne $pins) {return $false}
  return $true
}
function Invoke-LanceRetry($Task) {
  # Any failed proof, ambiguous result, exception or new hold ends recovery.
  $Task.State='review'
  $Task.Phase='exited'
  if ($Mode -ne 'Follow' -or !$Task.Count -or $Task.Count -ge $Task.Limit -or
      $Task.Attempts -ge 2 -or !(Test-LanceFree $Task)) {return}
  $tag='ch-'+$folders[$Task.Lane]+'-'+(Get-Date -Format 'yyyyMMddHHmmssfff')
  $proof=Join-Path $watch "$tag.verify"
  $parameters=@($Task.Lane,$Task.Key,$Task.Count,$Task.Plan)
  Push-Location -LiteralPath $project
  try {
    $preflight | & $nodePath --import $cache --input-type=module - @parameters 1> $proof 2> "$proof.err"
    $result=$LASTEXITCODE
  } finally {Pop-Location}
  if ($result -ne 0 -or (Get-Item -LiteralPath "$proof.err").Length -or
      (Get-Content -LiteralPath $proof -Tail 1) -cne ('verified '+($parameters -join ' ')) -or !(Test-LanceFree $Task)) {return}
  # Consume a persistent slot before launch. A new observer cannot reset it.
  $Task.Attempts++
  $slot=$Task.Stem+'-'+$Task.Attempts+'.json'
  $writer=[System.IO.StreamWriter]::new([IO.File]::Open($slot,'CreateNew','Write','None'))
  try {$writer.WriteLine((@{lane=$Task.Lane;previous=$Task.Process.Id;cause=$Task.Cause;proof=$proof} | ConvertTo-Json -Compress))}
  finally {$writer.Dispose()}
  if (Get-LanceHold $Task) {return}
  $tag='ch-'+$folders[$Task.Lane]+'-'+(Get-Date -Format 'yyyyMMddHHmmssfff')
  $stderr=Join-Path $inlet "$tag.err"
  $stdout=Join-Path $inlet "$tag.log"
  if ((Test-Path -LiteralPath $stderr) -or (Test-Path -LiteralPath $stdout)) {return}
  $child=Start-Process -FilePath $nodePath -ArgumentList $Task.Arguments -WorkingDirectory $project -WindowStyle Hidden -RedirectStandardOutput $stdout -RedirectStandardError $stderr -PassThru
  $null=$child.Handle
  $Task.Log=$stderr
  $Task.Created=(Get-Item -LiteralPath $stderr).CreationTimeUtc.Ticks
  $Task.Process=$child
  $Task.State='attached'
  $Task.Phase='starting'
  Write-LanceEvent @{lane=$Task.Lane;owner=$child.Id;state='retry';cause=$Task.Cause;proof=$proof}
}
function Update-LanceObserver($Task) {
  if (Get-LanceHold $Task) {
    $Task.State='held'
    Write-LanceEvent (Get-LanceView $Task)
    return
  }
  $count=Get-LanceCount $Task.Dir
  if ($count -lt $Task.Count) {throw 'Missing commits since attachment'}
  if ($Task.State -eq 'backoff' -and $count -ne $Task.Count) {throw 'Another writer advanced the run'}
  $Task.Count=$count
  if (!$Task.Process.HasExited) {
    $Task.Phase=Get-LancePhase $Task
    return
  }
  if ($Task.State -eq 'attached') {
    $Task.State='review'
    $Task.Process.WaitForExit()
    $code=$Task.Process.ExitCode
    $file=Get-Item -LiteralPath $Task.Log
    $body=if (!$file.LinkType -and $file.CreationTimeUtc.Ticks -eq $Task.Created -and $file.Length -le 131072) {
      Get-Content -LiteralPath $Task.Log -Raw
    }
    $Task.Phase='exited'
    $Task.Cause=Get-LanceRetryCause $true $code $body $Task.Attempts
    $done=Test-Path -LiteralPath (Join-Path $Task.Dir 'summary.json') -PathType Leaf
    if ($code -eq 0) {
      $Task.State=if ($done -and $Task.Count -eq $Task.Limit) {'completed'} else {'ended'}
    }
    elseif ($Task.Cause -and !$done -and $Task.Count -gt 0 -and $Task.Count -lt $Task.Limit) {
      $Task.State='backoff'
      $Task.Next=(Get-Date).AddMinutes(@(2,10)[$Task.Attempts])
    }
    Write-LanceEvent @{task=(Get-LanceView $Task);code=$code;log=$Task.Log;next=$Task.Next}
  }
  if ($Task.State -ne 'backoff') {return}
  if (Get-LanceHold $Task) {$Task.State='review'}
  elseif ((Get-Date) -lt $Task.Next) {return}
  elseif ((Get-LancePhase $Task) -ne 'running') {
    $phase=Get-LancePhase $Task
    if ($phase -eq $Task.Phase) {return}
    $Task.Phase=$phase
  }
  else {Invoke-LanceRetry $Task}
  Write-LanceEvent (Get-LanceView $Task)
}

if ($env:NODE_OPTIONS -or $env:NODE_PATH) {throw 'Unexpected Node environment'}
if ($Mode -eq 'Test') {
  & (Join-Path $project 'tests/mistvale-evolution-inlet-lance-watch.test.ps1')
  return
}
if (!(Test-LanceCode $manifest.Keys)) {throw 'Worker revision changed'}
$nodes=@(Get-CimInstance Win32_Process -Filter "Name='node.exe'")
$tasks=@(foreach ($lane in $lanes) {Get-LanceObserver $lane $nodes})
if ($Mode -eq 'Status') {
  foreach ($task in $tasks) {Get-LanceView $task}
  return
}
if (!$tasks.Count) {throw 'No matching live SEARCH jobs'}
$null=[IO.Directory]::CreateDirectory($watch)
if ((Get-Item -LiteralPath $watch).LinkType) {throw 'Invalid monitor root'}
$guard=[IO.File]::Open((Join-Path $watch 'watch.lock'),'OpenOrCreate','ReadWrite','None')
try {
  $journal=Join-Path $watch ('events-'+$PID+'.jsonl')
  $pins=(Get-LancePins) -join ' '
  Write-LanceEvent @{observer=$PID;lanes=$tasks.Lane}
  foreach ($task in $tasks) {Write-LanceEvent (Get-LanceView $task)}
  while (!(Test-Path -LiteralPath (Join-Path $watch 'STOP'))) {
    $active=@($tasks | Where-Object {$_.State -in @('attached','backoff')})
    if (!$active.Count) {break}
    foreach ($task in $active) {
      try {Update-LanceObserver $task}
      catch {
        $task.State='review'
        Write-LanceEvent @{lane=$task.Lane;state='review';warning=$_.Exception.Message}
      }
    }
    Start-Sleep -Seconds 60
  }
} finally {$guard.Dispose()}

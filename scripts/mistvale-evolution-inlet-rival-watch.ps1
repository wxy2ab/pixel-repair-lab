# Existing SEARCH workers only. A held Windows process handle, not
# a lock, an observation timeout or output age, determines process exit.
[CmdletBinding()]
param([ValidateSet('Status','Follow','Test')][string]$Mode='Status')
$ErrorActionPreference='Stop'
$project=Split-Path -Parent $PSScriptRoot
$inlet=Join-Path $project 'training/mistvale/evolution/inlet'
$watch=Join-Path $inlet 'rival-watch'
$nodePath=(Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
$cache='./scripts/mistvale-evolution-input-cache.mjs'

$lanes=@('rival-panel','rival-loop','rival-factor','rival-lessons','rival-distill')
# Fixed SEARCH revisions and their exact plan.json SHA256 digests.
$manifest=@{
  'rival-panel'=@('2c9dee48f51be27c52b41c46579f85220c33c01f09efeeee9e5cb069a9b4dcd0',
    'bd57c4280e4a1730f0ae6c634ad9f1351ba56d5fa1f6b8a3cbaa7b6f564cf30d')
  'rival-loop'=@('9506c59b5a88bedce11e136b18836ac560b7194db6d6a4ead753128a832e6e73',
    'd5c2fda7cea7a89ea21fa7f6d4d4943bc21b35d8b6d07651f799a8e8104a8218')
  'rival-factor'=@('8b6bf2322fac6c4c2825c368bca62135334118c97915b41b9cb31dc691e0552e',
    '8fa60bdc93bf6258e86771e69937356b923e6260f17c3c9da23938b0421387d3')
  'rival-lessons'=@('f64ee98de130635105b13a2d3731f852461df457c3767095cf3a5db992a5225f',
    'd91e709d090fb732c915812e1155a072b7e061cf32632437d1c6e0780fa83801')
  'rival-distill'=@('c1742b76702c037bcd6b969e1b1db690a189193fb9f00b3e0ea053830101c87b',
    '1cfc68e4ed152ccb48ec239953480bd3990c963fe49f32b1e5b3d0ae9cd7a354')
  'selfplay-loop'=@('f6c04fa122154b2b3aef1c4e855d08239b37d232b559e537a20d20d5d2ebbacd',
    '9ab6ec41fe6535e731350e58157d1b9b011994b45a389c803f57d9b937bdf4cc')
  'refuge-all'=@('ac45e96d0cb703e371005ca702f2e08a2fdf9cadd9695a3bd3df4b93d69a88ea',
    '5367f6c86f55802f9026baa0bcff9a4cd2fd2e90b756c7912bb5d3295326f26d')
  'refuge-retry'=@('3b33e794795b145b9127360e8c6b55239d103b705ab5ab99109a6a4fdb983427',
    '6a0202642b1ae9f90a20b7d7db914d51cbc7473cc97ee71ddf85f3d23d9efe1d')
  'scout-fit'=@('d72e9420f381373c09b4ed2b83ba6108ca0dd19930152a725713703e377c7bec',
    '5c5b7f3459005e45a6b1ef256ad2340f3d8c5e856180f02dbb0e12e210167a3e')
  'rival-hunt'=@('ad2d48db3f5d1b7cd60f549facdc3e0ce2b76442f20a67d4fd3a3e7b8e9fd390',
    '0ef010a6810006c603892d0a2ef4bf099245828c0a2dea28272c050c20534c26')
  'rival-fit'=@('5735deaecfaccc64be730f3465f14851c41c1395de461dd0471926ae6d23f5d3',
    '40da2cb0b4cb6482f035798802e1cb5fb96e96f8ac57e7d471e1f3a6214737f5')
  'rival-data'=@('72940b6a657525f8f09318c3f636059cbd6ad92f05d929bee02215ff653226ff',
    '09f3f542ab1ef085b69edac82bdbfb3c6e617a83fa3079a4eba910a33b443dc6')
}
$trialOrder=@(54,18,27)+@(0..359 | Where-Object {$_ -notin @(54,18,27)})
$panelInputs=@('scout-fit','refuge-all')
$loopInputs=$panelInputs+@('rival-panel','rival-fit','rival-data')
$factorInputs=$loopInputs+@('rival-loop','refuge-retry','rival-hunt')
$sourcesByLane=@{
  'rival-panel'=$panelInputs
  'rival-loop'=$loopInputs
  'rival-factor'=$factorInputs
  'rival-lessons'=$factorInputs+@('rival-factor')
  'rival-distill'=$factorInputs+@('rival-factor','rival-lessons')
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
const lanes=["rival-panel","rival-loop","rival-factor","rival-lessons","rival-distill"]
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
  visit('mistvale-evolution-inlet-'+lane+'.mjs')
  const names=[...seen]
  if(lane!=='selfplay-loop')names.sort()
  return digest(names.map(name=>texts.get(name)))
}
const early=[54,18,27]
const order=[...early,...Array.from({length:360},(_,i)=>i).filter(j=>!early.includes(j))]
const closed=(dir,j)=>get(dir,'closed-'+j)
const eligible=m=>m.players>=3&&m.config.victory==='leaders'&&!m.config.townLimits?.actions
const role=lane=>lane.slice('rival-'.length)
const linked=(dir,name,hash)=>{
  const item=get(dir,name)
  eq(digest(item),hash,'Bad '+name+' link')
  return item
}
function layout(lane,key,n,p,files){
  assert.ok(lanes.includes(lane)&&Number.isSafeInteger(n)&&n>0&&n<360)
  eq([p.revision,p.split,p.limit],[key,'search',360])
  if(['loop','factor','distill'].includes(role(lane)))eq(p.forward,108)
  eq(files.filter(f=>/^closed-/i.test(f)).sort(),Array.from({length:n},(_,j)=>'closed-'+j+'.json').sort())
  for(const file of files){
    if(file==='plan.json'||file.startsWith('closed-'))continue
    const match=/^(map|rows|choice|weights)-(0|[1-9]\d*)(\.json)?$/.exec(file)
    assert.ok(match,'Unexpected or incomplete entry: '+file)
    const [,kind,index,ext]=match
    assert.ok(+index<=n&&!!ext===(kind!=='map'))
    if(lane==='rival-lessons')eq(kind,'rows')
    else if(lane==='rival-distill')assert.ok(kind==='choice'||kind==='weights'&&+index<n)
    else eq(kind,'map')
  }
}
function prefix(lane,p,n,read){
  let chain=digest(p),next,maps=0
  for(let j=0;j<n;j++){
    const s=read('closed-'+j)
    eq([s.chain,s.j],[chain,j])
    if(lane==='rival-lessons'&&s.stats.forks)eq(digest(read('rows-'+j)),s.rows)
    if(lane==='rival-distill'){
      if(s.ticket){
        const c=read('choice-'+j)
        eq([c.j,c.chain,c.maps,digest(c)],[j,chain,maps++,s.ticket])
        if(next)eq(digest(c.weights),next)
        // closed-j precedes weights-j on this lane. Missing weights cannot
        // be repaired safely by --follow once the commit exists.
        eq(digest(read('weights-'+j)),s.next,'Distill commit missing its matching weights')
      }else if(next)eq(s.next,next)
      next=s.next
    }
    chain=digest(s)
  }
  return {chain,maps,next}
}
function dependency(home,name){
  const root=join(home,name,revision(name)),plan=get(root,'plan')
  eq([plan.revision,plan.split],[basename(root),'search'])
  return {root,plan}
}
function item(home,name,j){
  const {root,plan}=dependency(home,name),s=closed(root,j)
  eq([s.j,s.chain],[j,digest(j?closed(root,j-1):plan)])
  return {root,s,plan}
}
function reference(home,name,j,m){
  const k=order.indexOf(j),{root,plan}=dependency(home,name),s=closed(root,k)
  eq([s.k,s.j,s.chain],[k,j,digest(k?closed(root,k-1):plan)])
  const d=join(root,'map-'+j),t=linked(d,'ticket',s.key),rows=linked(d,'rows',s.rows)
  eq([t.j,t.k,t.chain,t.m,rows.map(t=>t.seat)],[j,k,s.chain,m,m.seats])
  return {hash:digest(s),rows}
}
function inputs(home,lane,p,j){
  const source=item(home,'selfplay-loop',j),d=join(source.root,'map-'+j)
  const header=linked(d,'ticket',source.s.ticket),{m}=header
  eq([header.chain,header.j],[source.s.chain,j])
  assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
  const rows=linked(d,'rows',source.s.rows)
  eq(rows.map(t=>[t.seat,t.i,t.terrain]),m.seats.map(seat=>[seat,m.i,m.terrain]))
  const up={m,source:digest(source.s),active:eligible(m)}
  if(lane==='rival-panel'){
    eq(p.source,revision('scout-fit'))
    if(up.active){
      const scout=reference(home,'scout-fit',j,m)
      eq(scout.rows.map(t=>t.b),rows.map(t=>t.b))
      up.scout=scout.hash
    }
    return up
  }
  const panel=item(home,'rival-panel',j)
  eq([panel.s.source,!!panel.s.page],[up.source,up.active])
  up.parent=digest(panel.s)
  if(up.active){
    const t=linked(join(panel.root,'map-'+j),'ticket',panel.s.key)
    eq([t.m,t.j,t.chain,t.source],[m,j,panel.s.chain,up.source])
    eq({...panel.s.page,rows:panel.s.page.rows.map(({ys,base,links,...r})=>r)},t.view)
    up.input=digest(t.view.rows.map(({seat,choices})=>({seat,choices})))
  }
  if(lane==='rival-loop'){
    const fit=dependency(home,'rival-fit'),s=linked(fit.root,'summary',p.fit)
    eq([p.source,s.plan],[digest(panel.plan),digest(fit.plan)])
    for(const k of ['model','initial','report'])linked(fit.root,k,s[k])
    eq(get(dependency(home,'rival-data').root,'summary').chain,s.source)
    return up
  }
  const loop=item(home,'rival-loop',j)
  eq(loop.s.parent,up.parent)
  up.loop=digest(loop.s)
  if(lane==='rival-factor'){
    eq([p.source,p.pilot],[digest(panel.plan),revision('rival-hunt')])
    if(up.active){
      eq(panel.s.page.rows.map(t=>t.seat),m.seats)
      const trials=reference(home,'refuge-retry',j,m)
      eq(trials.rows.map(t=>t.b),rows.map(t=>t.b))
      up.retry=trials.hash
      if(j<91){
        const {root,plan}=dependency(home,'rival-hunt'),k=plan.maps.indexOf(j)
        assert.ok(k>=0)
        const s=closed(root,j)
        eq([s.j,s.chain],[j,digest(k?closed(root,plan.maps[k-1]):plan)])
        up.pilot=digest(s)
      }
    }
    return up
  }
  const factor=item(home,'rival-factor',j)
  eq([factor.s.parent,!!factor.s.result],[up.parent,up.active])
  if(up.active){
    const t=linked(join(factor.root,'map-'+j),'ticket',factor.s.key)
    eq([t.m,t.j,t.chain,t.source],[m,j,factor.s.chain,up.source])
    eq(factor.s.result.rows.map(t=>t.seat),m.seats)
  }
  up.factor=digest(factor.s)
  if(lane==='rival-lessons')eq(p.source,digest(factor.plan))
  else{
    const labels=item(home,'rival-lessons',j)
    eq([p.source,labels.s.source],[digest(labels.plan),up.factor])
    if(up.active)linked(labels.root,'rows-'+j,labels.s.rows)
    up.labels=digest(labels.s)
  }
  return up
}
function allowed(lane,j,t,m,seat,name){
  if(lane==='rival-panel'){
    const r=t.view.rows.find(r=>r.seat===seat)
    return r?.choices.some((_,k)=>k>0&&name===t.arm+'-rank'+k)
  }
  if(lane==='rival-loop')return (j>=108||j===4||j===11)&&name==='rival'&&t.picks.some(q=>q.seat===seat)
  return lane==='rival-factor'&&['wait','wing3','rally','hunt0','focus'].includes(name)&&
    t.decision.queue.includes(name)&&(name!=='hunt0'||j>=91)
}
function pending(root,lane,j,state,up){
  const {m,active,source}=up
  if(lane==='rival-lessons'||lane==='rival-distill'){
    const file=(lane==='rival-lessons'?'rows-':'choice-')+j
    if(!existsSync(join(root,file+'.json')))return null
    assert.ok(active)
    const v=get(root,file)
    if(lane==='rival-lessons'){
      assert.ok(Array.isArray(v))
      for(const r of v)assert.ok(m.seats.includes(r.seat)&&r.public&&r.moves.length>=2&&r.prefix.length===64)
    }else{
      eq([v.j,v.chain,v.maps,digest(v.weights),v.picks.map(r=>r.seat)],
        [j,state.chain,state.maps,state.next,m.seats])
    }
    return digest(v)
  }
  const d=join(root,'map-'+j)
  if(!existsSync(d))return null
  assert.ok(active&&lstatSync(d).isDirectory())
  const t=get(d,'ticket'),key=digest(t)
  eq([t.j,t.chain,t.source],[j,state.chain,source])
  if(lane==='rival-loop')eq([t.terrain,t.input],[m.terrain,up.input])
  else eq(t.m,m)
  if(lane==='rival-panel')eq(t.arm,m.players===3?'marksman':'pair')
  const links=[key]
  for(const file of readdirSync(d)){
    if(file==='ticket.json')continue
    eq(file,'games')
    const games=join(d,file)
    assert.ok(lstatSync(games).isDirectory())
    for(const f of readdirSync(games).sort()){
      const path=join(games,f),match=/^(\d+)-(\d+)-([\w-]+)\.json\.gz$/.exec(f)
      assert.ok(match&&lstatSync(path).isFile())
      const [,id,k,name]=match,seat=Number(k)
      assert.ok(+id===m.i&&m.seats.includes(seat)&&allowed(lane,j,t,m,seat,name))
      const {request,one,receipt,link}=JSON.parse(gunzipSync(readFileSync(path)))
      eq([request,link,receipt.hash,receipt.repairs,one.data.terrain,one.data.repairs],
        [digest([key,m.i,m.terrain,seat,name]),digest([request,one,receipt]),one.data.hash,0,m.terrain,[]])
      links.push(link)
    }
  }
  return links
}
function inspect(root,lane,key,n,hash){
  const base=dirname(root),home=dirname(base)
  for(const d of [root,base,home,join(home,'rival-watch')]){
    assert.ok(lstatSync(d).isDirectory())
    for(const flag of ['STOP','pause'])assert.ok(!existsSync(join(d,flag)))
  }
  const p=get(root,'plan')
  eq(createHash('sha256').update(readFileSync(join(root,'plan.json'))).digest('hex'),hash)
  layout(lane,key,n,p,readdirSync(root))
  const state=prefix(lane,p,n,k=>get(root,k)),up=inputs(home,lane,p,n)
  return {state,up,pending:pending(root,lane,n,state,up)}
}
async function prove(lane,key,count,hash){
  setPriority(0,constants.priority.PRIORITY_LOW)
  assert.ok(lanes.includes(lane)&&/^[a-f0-9]{64}$/.test(key)&&/^[a-f0-9]{64}$/.test(hash))
  eq(revision(lane),key)
  const n=Number(count),home=join(process.cwd(),'training/mistvale/evolution/inlet')
  const root=join(home,lane,key),before=inspect(root,lane,key,n,hash)
  const worker=await import('./scripts/mistvale-evolution-inlet-'+lane+'.mjs')
  eq(worker.root,root)
  await worker.run('verify',n)
  eq(inspect(root,lane,key,n,hash),before)
  console.log(['verified',lane,key,count,hash].join(' '))
}
if(process.argv.length>2)await prove(...process.argv.slice(2))
'@

function Get-RivalRetryCause([bool]$Ended,[int]$Code,[string]$Body,[int]$Attempts) {
  if (!$Ended -or $Code -ne 1 -or $Attempts -ge 2 -or !$Body -or $Body.Length -gt 131072) {return}
  if ($Body -match 'assertion|interrupt|cancelled|aborted|ENOSPC|corrupt|SIGTERM|SIGINT|SIGBREAK|SyntaxError|TypeError|RangeError|ReferenceError|ERR_ASSERTION') {return}
  if ([regex]::Matches($Body,'\b\w*Error:').Count -ne 1) {return}
  if ($Body -cnotmatch '(?m)^Error: (EBUSY|EAGAIN|EMFILE|ENFILE|ETIMEDOUT):') {return}
  $cause=$Matches[1]
  if ([regex]::Matches($Body,"(?m)^\s*code: '[A-Z_]+',?\s*$").Count -eq 1 -and
      $Body.Contains("code: '$cause'") -and $Body -cmatch '(?m)^\s+at .*mistvale-.*\.mjs:\d+') {return $cause}
}
function Get-RivalArguments($Lane) {
  if ($Lane -cnotin $lanes) {throw 'Unknown SEARCH worker'}
  return '--import',$cache,"scripts/mistvale-evolution-inlet-$Lane.mjs",'--follow'
}
function Get-RivalLocks($Folder) {
  $base=Join-Path $inlet $Folder
  foreach ($dir in Get-ChildItem -LiteralPath $base -Directory -Force) {
    $file=Join-Path $dir.FullName 'trainer.pid'
    if (!(Test-Path -LiteralPath $file)) {continue}
    if ((Get-Item -LiteralPath $file -Force).LinkType) {throw 'Lock link'}
    if ($dir.Name -cnotmatch '^[0-9a-f]{64}$' -or $dir.LinkType) {throw 'Unexpected lock directory'}
    [pscustomobject]@{Path=$dir.FullName;Key=$dir.Name;Owner=[int](Get-Content -LiteralPath $file -Raw)}
  }
}
function Get-RivalCount($Dir) {
  [System.IO.Directory]::GetFiles($Dir,'closed-*.json').Length
}
function Test-RivalSequence($Files) {
  if ($Files.Count -gt 360) {return $false}
  $ids=[Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
  foreach ($f in $Files) {if (!$ids.Add([IO.Path]::GetFileName($f))) {return $false}}
  for ($i=0;$i -lt $Files.Count;$i++) {
    if (!$ids.Contains("closed-$i.json")) {return $false}
  }
  return $true
}
function Get-RivalPath($Lane) {
  if (!$manifest.ContainsKey($Lane)) {throw 'Unknown SEARCH source'}
  Join-Path $inlet $Lane $manifest[$Lane][0]
}
function Test-RivalPlan($Lane) {
  $dir=Get-RivalPath $Lane
  $plan=Join-Path $dir 'plan.json'
  foreach ($file in @($dir,(Split-Path -Parent $dir),$plan)) {
    if ((Get-Item -LiteralPath $file -Force).LinkType) {return $false}
  }
  (Get-RivalHash $plan) -ceq $manifest[$Lane][1]
}
function Get-RivalStage($Task) {
  $j=$Task.Count
  if ($j -lt 0 -or $j -gt $Task.Limit) {throw 'Invalid Rival progress'}
  if ($j -eq $Task.Limit) {return 'finish'}
  switch ($Task.Lane) {
    'rival-panel' {return 'rotation'}
    'rival-lessons' {return 'labels'}
    'rival-factor' {if ($j -lt 91) {return 'pilot'}}
    'rival-loop' {if ($j -in @(4,11)) {return 'probe'}}
    'rival-distill' {}
    default {throw 'Invalid Rival worker'}
  }
  if ($j -lt 108) {return 'history'}
  return 'forward'
}
function Test-RivalClosed($Lane,[int]$Index) {
  Test-Path -LiteralPath (Join-Path (Get-RivalPath $Lane) "closed-$Index.json") -PathType Leaf
}
function Get-RivalPhase($Task) {
  if ((Get-RivalStage $Task) -eq 'finish') {return 'finishing'}
  $j=[int]$Task.Count
  switch ($Task.Lane) {
    'rival-panel' {
      if (!(Test-RivalClosed selfplay-loop $j)) {return 'waiting'}
      # Scout seals by its own issue index, including an early permutation.
      $source=Join-Path (Get-RivalPath selfplay-loop) "map-$j" 'ticket.json'
      $m=(Get-Content -LiteralPath $source -Raw | ConvertFrom-Json -Depth 100).m
      if ($m.players -ge 3 -and $m.config.victory -eq 'leaders' -and !$m.config.townLimits.actions) {
        $k=[array]::IndexOf($trialOrder,$j)
        if ($k -lt 0) {throw 'Unknown reference index'}
        if (!(Test-RivalClosed scout-fit $k)) {return 'pending-reference'}
      }
    }
    'rival-loop' {
      if (!(Test-RivalClosed rival-panel $j)) {
        # The public ticket can precede the label page by several games.
        $ticket=Join-Path (Get-RivalPath rival-panel) "map-$j" 'ticket.json'
        if (Test-Path -LiteralPath $ticket -PathType Leaf) {return 'pending-panel'}
        return 'waiting'
      }
    }
    'rival-factor' {if (!(Test-RivalClosed rival-loop $j)) {return 'waiting'}}
    'rival-lessons' {if (!(Test-RivalClosed rival-factor $j)) {return 'waiting'}}
    'rival-distill' {if (!(Test-RivalClosed rival-lessons $j)) {return 'waiting'}}
  }
  return 'running'
}
# Rival does not print the output directory. Validate each worker's own
# output grammar, plus the revision lock, process start and both log times.
function Test-RivalFirstLine([string]$Lane,[string]$Line) {
  switch -CaseSensitive ($Lane) {
    'rival-panel' {return $Line -cmatch '^(rotation \d+ [0-3] [12] [01] \d+|closed \d+ \d+ [01/]+)$'}
    'rival-loop' {return $Line -cmatch '^checked \d+ \d+ \d+ \d+ [a-z]+ [a-z]+ \d+$'}
    'rival-factor' {return $Line -cmatch '^(seat \d+ [0-3]( [01]){7}|closed \d+ \d+ \w+ \{"column":\d+,.*\})$'}
    'rival-lessons' {return $Line -cmatch '^\d+ \{"forks":\d+,"supervised":\d+,"win":\d+,"quality":\d+,"mixed":\d+\}$'}
    'rival-distill' {return $Line -cmatch '^\d+ \{"n":\d+,"base":\d+,"column":\d+,"wins":\d+,"gained":\d+,"lost":\d+,"steps":\d+\}$'}
  }
  return $false
}
function Get-RivalHold($Task) {
  foreach ($dir in @($watch,$inlet)+$Task.Dirs) {
    foreach ($flag in @('STOP','pause')) {
      if (Test-Path -LiteralPath (Join-Path $dir $flag)) {return $true}
    }
  }
  return $false
}
function Get-RivalHash($File) {
  (Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash.ToLowerInvariant()
}
function Test-RivalCode($Names) {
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
function Get-RivalPins {
  foreach ($file in @($nodePath,$PSCommandPath,(Join-Path $project $cache),
    (Join-Path $PSScriptRoot 'train-mistvale-v13-auto.mjs'))) {Get-RivalHash $file}
  # The workers' revision keys hash JS imports under scripts. The engine
  # modules in games/mistvale are loaded separately.
  $engine=Join-Path $project 'games/mistvale'
  foreach ($file in Get-ChildItem -LiteralPath $engine -File -Filter '*.js' | Sort-Object Name) {
    if ($file.Name -notin @('game.js','v13-auto-weights.js')) {
      $file.Name; Get-RivalHash $file.FullName
    }
  }
}
function Get-RivalObserver($Lane,$Nodes) {
  $argv=@(Get-RivalArguments $Lane)
  $locks=@(Get-RivalLocks $Lane)
  if ($locks.Count -ne 1) {return}
  $primary=$locks[0]
  if ($primary.Path -cne (Get-RivalPath $Lane) -or !(Test-RivalPlan $Lane)) {return}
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
  $logs=@(Get-ChildItem -LiteralPath $inlet -File -Filter "ch-$Lane-*.err" | Where-Object {
    $_.BaseName -cmatch ('^ch-'+$Lane+'-\d{17}$') -and
    [Math]::Abs(($_.CreationTime-$proc.StartTime).TotalSeconds) -le 3
  })
  if ($logs.Count -ne 1 -or $logs[0].LinkType -or $logs[0].Length) {return}
  $stdout=Get-Item -LiteralPath ([IO.Path]::ChangeExtension($logs[0].FullName,'log'))
  if ($stdout.LinkType -or [Math]::Abs(($stdout.CreationTime-$proc.StartTime).TotalSeconds) -gt 3) {return}
  if (!(Test-RivalFirstLine $Lane (Get-Content -LiteralPath $stdout.FullName -TotalCount 1))) {return}
  $lock=Get-Item -LiteralPath (Join-Path $primary.Path 'trainer.pid')
  if ($lock.LinkType -or ($lock.CreationTime-$proc.StartTime).TotalSeconds -lt -1 -or
      ($lock.LastWriteTime-$proc.StartTime).TotalSeconds -gt 180 -or
      (Get-Content -LiteralPath $lock.FullName -Raw) -cne [string]$owner) {return}
  $plan=Join-Path $primary.Path 'plan.json'
  $meta=Get-Content -LiteralPath $plan -Raw | ConvertFrom-Json
  if ($meta.revision -cne $primary.Key -or $meta.split -cne 'search') {return}
  $dirs=@($primary.Path,(Split-Path -Parent $primary.Path))
  $sources=@('selfplay-loop')+$sourcesByLane[$Lane]
  foreach ($name in $sources) {
    if (!(Test-RivalPlan $name)) {return}
    $src=Get-RivalPath $name
    $dirs+=$src,(Split-Path -Parent $src)
  }
  if ($meta.limit -ne 360) {return}
  $key=$primary.Key
  $stem=Join-Path $watch "$Lane-$key"
  $attempts=if (Test-Path -LiteralPath "$stem-2.json") {2} elseif (Test-Path -LiteralPath "$stem-1.json") {1} else {0}
  $files=[IO.Directory]::GetFiles($primary.Path,'closed-*.json')
  if (!(Test-RivalSequence $files)) {return}
  $n=$files.Length
  $task=[pscustomobject]@{
    Lane=$Lane;Dir=$primary.Path;Dirs=$dirs;Sources=$sources;Key=$key;Limit=$meta.limit;Plan=$manifest[$Lane][1]
    Arguments=$argv;Process=$proc;Log=$logs[0].FullName;Created=$logs[0].CreationTimeUtc.Ticks
    Stem=$stem;Attempts=$attempts;State='attached';Next=$null;Cause=$null;Count=$n;Phase=$null
  }
  $task.Phase=Get-RivalPhase $task
  if (!(Get-RivalHold $task) -and !$proc.HasExited) {return $task}
}
function Get-RivalView($Task) {
  [pscustomobject]@{lane=$Task.Lane;owner=$Task.Process.Id;started=$Task.Process.StartTime.ToString('o')
    state=$Task.State;phase=$Task.Phase;closed=$Task.Count;limit=$Task.Limit
    stage=(Get-RivalStage $Task);attempts=$Task.Attempts;cause=$Task.Cause}
}
function Write-RivalEvent($Data) {
  Add-Content -LiteralPath $journal -Encoding utf8 -Value (@{at=(Get-Date).ToString('o');record=$Data} | ConvertTo-Json -Depth 4 -Compress)
}
function Test-RivalFree($Task) {
  if (!$Task.Process.HasExited -or (Get-RivalHold $Task)) {return $false}
  if ($env:NODE_OPTIONS -or $env:NODE_PATH -or (Get-Process -Id $Task.Process.Id -ErrorAction SilentlyContinue)) {return $false}
  if ([IO.DriveInfo]::new([IO.Path]::GetPathRoot($Task.Dir)).AvailableFreeSpace -lt 5GB) {return $false}
  if (@(Get-RivalLocks $Task.Lane).Count) {return $false}
  $scriptPattern=[regex]::Escape($Task.Arguments[2].Split('/')[-1])+'\b'
  foreach ($proc in Get-CimInstance Win32_Process -Filter "Name='node.exe'") {
    if (!$proc.CommandLine -or $proc.CommandLine -match $scriptPattern) {return $false}
  }
  foreach ($name in @($Task.Lane)+$Task.Sources) {if (!(Test-RivalPlan $name)) {return $false}}
  if (!(Test-RivalCode (@($Task.Lane)+$Task.Sources))) {return $false}
  if ((Test-Path -LiteralPath (Join-Path $Task.Dir 'summary.json')) -or
      (Get-RivalCount $Task.Dir) -ne $Task.Count -or ((Get-RivalPins) -join ' ') -cne $pins) {return $false}
  return $true
}
function Invoke-RivalRetry($Task) {
  # Any failed proof, ambiguous result, exception or new hold ends recovery.
  $Task.State='review'
  $Task.Phase='exited'
  if ($Mode -ne 'Follow' -or !$Task.Count -or $Task.Count -ge $Task.Limit -or
      $Task.Attempts -ge 2 -or !(Test-RivalFree $Task)) {return}
  $tag='ch-'+$Task.Lane+'-'+(Get-Date -Format 'yyyyMMddHHmmssfff')
  $proof=Join-Path $watch "$tag.verify"
  $parameters=@($Task.Lane,$Task.Key,$Task.Count,$Task.Plan)
  Push-Location -LiteralPath $project
  try {
    $preflight | & $nodePath --import $cache --input-type=module - @parameters 1> $proof 2> "$proof.err"
    $result=$LASTEXITCODE
  } finally {Pop-Location}
  if ($result -ne 0 -or (Get-Item -LiteralPath "$proof.err").Length -or
      (Get-Content -LiteralPath $proof -Tail 1) -cne ('verified '+($parameters -join ' ')) -or !(Test-RivalFree $Task)) {return}
  # Consume a persistent slot before launch. A new observer cannot reset it.
  $Task.Attempts++
  $slot=$Task.Stem+'-'+$Task.Attempts+'.json'
  $writer=[System.IO.StreamWriter]::new([IO.File]::Open($slot,'CreateNew','Write','None'))
  try {$writer.WriteLine((@{lane=$Task.Lane;previous=$Task.Process.Id;cause=$Task.Cause;proof=$proof} | ConvertTo-Json -Compress))}
  finally {$writer.Dispose()}
  if (Get-RivalHold $Task) {return}
  $tag='ch-'+$Task.Lane+'-'+(Get-Date -Format 'yyyyMMddHHmmssfff')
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
  Write-RivalEvent @{lane=$Task.Lane;owner=$child.Id;state='retry';cause=$Task.Cause;proof=$proof}
}
function Update-RivalObserver($Task) {
  if (Get-RivalHold $Task) {
    $Task.State='held'
    Write-RivalEvent (Get-RivalView $Task)
    return
  }
  $count=Get-RivalCount $Task.Dir
  if ($count -lt $Task.Count) {throw 'Missing commits since attachment'}
  if ($Task.State -eq 'backoff' -and $count -ne $Task.Count) {throw 'Another writer advanced the run'}
  $Task.Count=$count
  if (!$Task.Process.HasExited) {
    $Task.Phase=Get-RivalPhase $Task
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
    $Task.Cause=Get-RivalRetryCause $true $code $body $Task.Attempts
    $done=Test-Path -LiteralPath (Join-Path $Task.Dir 'summary.json') -PathType Leaf
    if ($code -eq 0) {
      $Task.State=if ($done -and $Task.Count -eq $Task.Limit) {'completed'} else {'ended'}
    }
    elseif ($Task.Cause -and !$done -and $Task.Count -gt 0 -and $Task.Count -lt $Task.Limit) {
      $Task.State='backoff'
      $Task.Next=(Get-Date).AddMinutes(@(2,10)[$Task.Attempts])
    }
    Write-RivalEvent @{task=(Get-RivalView $Task);code=$code;log=$Task.Log;next=$Task.Next}
  }
  if ($Task.State -ne 'backoff') {return}
  if (Get-RivalHold $Task) {$Task.State='review'}
  elseif ((Get-Date) -lt $Task.Next) {return}
  elseif ((Get-RivalPhase $Task) -ne 'running') {
    $phase=Get-RivalPhase $Task
    if ($phase -eq $Task.Phase) {return}
    $Task.Phase=$phase
  }
  else {Invoke-RivalRetry $Task}
  Write-RivalEvent (Get-RivalView $Task)
}

if ($env:NODE_OPTIONS -or $env:NODE_PATH) {throw 'Unexpected Node environment'}
if ($Mode -eq 'Test') {
  & (Join-Path $project 'tests/mistvale-evolution-inlet-rival-watch.test.ps1')
  return
}
if (!(Test-RivalCode $manifest.Keys)) {throw 'Worker revision changed'}
$nodes=@(Get-CimInstance Win32_Process -Filter "Name='node.exe'")
$tasks=@(foreach ($lane in $lanes) {Get-RivalObserver $lane $nodes})
if ($Mode -eq 'Status') {
  foreach ($task in $tasks) {Get-RivalView $task}
  return
}
if (!$tasks.Count) {throw 'No matching live SEARCH jobs'}
$null=[IO.Directory]::CreateDirectory($watch)
if ((Get-Item -LiteralPath $watch).LinkType) {throw 'Invalid monitor root'}
$guard=[IO.File]::Open((Join-Path $watch 'watch.lock'),'OpenOrCreate','ReadWrite','None')
try {
  $journal=Join-Path $watch ('events-'+$PID+'.jsonl')
  $pins=(Get-RivalPins) -join ' '
  Write-RivalEvent @{observer=$PID;lanes=$tasks.Lane}
  foreach ($task in $tasks) {Write-RivalEvent (Get-RivalView $task)}
  while (!(Test-Path -LiteralPath (Join-Path $watch 'STOP'))) {
    $active=@($tasks | Where-Object {$_.State -in @('attached','backoff')})
    if (!$active.Count) {break}
    foreach ($task in $active) {
      try {Update-RivalObserver $task}
      catch {
        $task.State='review'
        Write-RivalEvent @{lane=$task.Lane;state='review';warning=$_.Exception.Message}
      }
    }
    Start-Sleep -Seconds 60
  }
} finally {$guard.Dispose()}

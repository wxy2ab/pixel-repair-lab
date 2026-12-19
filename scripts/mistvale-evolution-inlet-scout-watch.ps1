# Existing SEARCH workers only. A held Windows process handle, not
# a lock, an observation timeout or output age, determines process exit.
[CmdletBinding()]
param([ValidateSet('Status','Follow','Test')][string]$Mode='Status')
$ErrorActionPreference='Stop'
$project=Split-Path -Parent $PSScriptRoot
$inlet=Join-Path $project 'training/mistvale/evolution/inlet'
$watch=Join-Path $inlet 'scout-watch'
$nodePath=(Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
$cache='./scripts/mistvale-evolution-input-cache.mjs'

$lanes=@('scout-feed','scout-fit','scout-lab','scout-relay','scout-book','scout-transfer','scout-sortie')
# Only these fixed SEARCH versions and exact plan.json bytes may be used.
$manifest=@{
  'scout-feed'=@('f035dc833c7526a842c3cc16ec49f0f64b78024d5bab19fd8cfc07e4a6c498c5',
    '3cb08048ee22fcf58be4adc8cd5a2c83e8acc020577e4100e2bdddb008f642c5')
  'scout-fit'=@('d72e9420f381373c09b4ed2b83ba6108ca0dd19930152a725713703e377c7bec',
    '5c5b7f3459005e45a6b1ef256ad2340f3d8c5e856180f02dbb0e12e210167a3e')
  'scout-lab'=@('fac5e7cc954e1d8cfff032db34769baa2ad583da3db2f77c8c588a575ab73d86',
    '2c112bc4578953ea27b8ad8cec44fdaa26d9163c8167738e63b50347f7d3ded6')
  'scout-relay'=@('e3d6bc1d22dd9774147e5d67fb6555118666e20b2849dc7ea09f37e68bcf1659',
    '2a3f9eed4481bf3d71266b5716ad9a943e60dfc70286f7d8ae984206284a81bd')
  'scout-book'=@('e2d1e2de7a121a20bb91b4cc59713663bcc4c4bfe008a82e2d22b169ab5c5bee',
    'bfbca45c087d28ac694143c4b63a9bb662bfeadcbfeced1e60d49e7a500d3d5f')
  'scout-transfer'=@('3d6a6ac47cd37b46c0fde509ce65b3cf084bcd93b99da829950d7c11e387bbf1',
    '376ccc0cf44bc65b4e3437d804499aa827f1f2f2c6557b411f4c29f2fdaa6738')
  'scout-sortie'=@('33341ced153733a7ad9a6936478ef7c754f16410cdcfbe184bfb5a700d502718',
    '84ef377e010a8d641628eb1345b9cbb648f03048849612f486aaa56551c40c06')
  'selfplay-loop'=@('f6c04fa122154b2b3aef1c4e855d08239b37d232b559e537a20d20d5d2ebbacd',
    '9ab6ec41fe6535e731350e58157d1b9b011994b45a389c803f57d9b937bdf4cc')
  'refuge-run'=@('cc0b241445aaff936f083c180cd881bf5b0431c0f4dd57bdb69b9718f7934fb0',
    'b06abf309734511ad439d037995713d08f25e26bf7dba645422513f7b9d6c186')
  'refuge-all'=@('ac45e96d0cb703e371005ca702f2e08a2fdf9cadd9695a3bd3df4b93d69a88ea',
    '5367f6c86f55802f9026baa0bcff9a4cd2fd2e90b756c7912bb5d3295326f26d')
  'refuge-retry'=@('3b33e794795b145b9127360e8c6b55239d103b705ab5ab99109a6a4fdb983427',
    '6a0202642b1ae9f90a20b7d7db914d51cbc7473cc97ee71ddf85f3d23d9efe1d')
  'scout-audit'=@('deb75365f8b2557e2bde5b6d8a1247e94aac6973da2bc19b253fc33f177ef1e4',
    '849fa9f638b35dc31bcb097355a7065cf38f5ba465f997803a1a03667a670a24')
}
$pages=@('scout-lab','scout-relay','scout-book')
$fitInputs=@('scout-feed','refuge-retry','refuge-all','refuge-run','scout-audit')
$bookInputs=$fitInputs+@('scout-fit','scout-lab','scout-relay')
$sourcesByLane=@{
  'scout-feed'=@();'scout-sortie'=@();'scout-fit'=$fitInputs
  'scout-lab'=@('refuge-retry');'scout-relay'=@('refuge-retry','scout-lab')
  'scout-book'=$bookInputs;'scout-transfer'=$bookInputs+@('scout-book')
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
const get=(dir,name)=>JSON.parse(readFileSync(join(dir,name+'.json')))
const lanes=["scout-feed","scout-fit","scout-lab","scout-relay","scout-book","scout-transfer","scout-sortie"]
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
const paged=new Set(['scout-lab','scout-relay','scout-book'])
const pilot=early=>[...early,...Array.from({length:360},(_,j)=>j).filter(j=>!early.includes(j))]
const retry=pilot([54,18,27]),sortie=pilot([60,4,18,9,45,66,30,27,1,0])
function layout(lane,p,count,files){
  assert.ok(lanes.includes(lane))
  eq(p.split,'search')
  if(lane==='scout-sortie')eq([p.order,p.forward],[sortie,90])
  else eq(p.limit,360)
  if(lane==='scout-transfer')eq([p.pilot,p.forward],[72,90])
  if(lane==='scout-fit')eq([p.pilot,p.forward],[72,84])
  // n is the exclusive CLI endpoint, not necessarily the number of seals.
  const n=count+(paged.has(lane)?71:lane==='scout-transfer'?72:0)
  assert.ok(Number.isSafeInteger(count)&&count>0&&n<360)
  const ids=Array.from({length:count},(_,k)=>paged.has(lane)?(k?k+71:0):lane==='scout-transfer'?k+72:k)
  eq(files.filter(f=>/^closed-/i.test(f)).sort(),ids.map(k=>'closed-'+k+'.json').sort())
  assert.ok(!files.some(f=>/^(summary\.json|trainer\.pid|pause|STOP)$|\.tmp$/i.test(f)))
  return {ids,n,j:lane==='scout-sortie'?sortie[n]:lane==='scout-fit'?retry[n]:n}
}
function chainOf(lane,p,ids,read){
  let chain=digest(p)
  for(const id of ids){
    const s=read(id)
    eq(s.chain,chain)
    if(paged.has(lane))eq([s.begin,s.end],[id,id?id+1:72])
    else if(lane==='scout-fit'||lane==='scout-sortie')eq([s.k,s.j],[id,(lane==='scout-fit'?retry:sortie)[id]])
    else eq(s.j,id)
    chain=digest(s)
  }
  return chain
}
const closed=(d,k)=>get(d,'closed-'+k)
const linked=(d,file,hash)=>{
  const value=get(d,file)
  eq(digest(value),hash)
  return value
}
function inspect(root,lane,key,count,hash){
  const base=dirname(root),inlet=dirname(base)
  for(const dir of [root,base,inlet,join(inlet,'scout-watch')]){
    assert.ok(lstatSync(dir).isDirectory())
    for(const flag of ['STOP','pause'])assert.ok(!existsSync(join(dir,flag)))
  }
  const bytes=readFileSync(join(root,'plan.json')),p=JSON.parse(bytes)
  eq(createHash('sha256').update(bytes).digest('hex'),hash)
  eq(p.revision,key)
  const {ids,n,j}=layout(lane,p,count,readdirSync(root))
  const chain=chainOf(lane,p,ids,k=>closed(root,k))
  return {p,chain,n,j}
}
const worker=name=>import('./scripts/mistvale-evolution-inlet-'+name+'.mjs')
async function dependency(name,id,previous=id-1){
  const {root}=await worker(name)
  const p=get(root,'plan'),s=closed(root,id)
  eq([p.revision,p.split,s.chain],[basename(root),'search',digest(previous<0?p:closed(root,previous))])
  return {root,p,s}
}
async function readPage(name,n){
  const {root,s}=await dependency(name,n,n===72?0:n-1)
  eq([s.begin,s.end],[n,n?n+1:72])
  const d=join(root,'page-'+n)
  if(name==='scout-book')linked(root,'rows-'+n,s.rows)
  else{
    const t=linked(d,'ticket',s.key)
    eq([t.begin,t.end,t.chain,t.prev],[s.begin,s.end,s.chain,s.prev])
    linked(d,'rows',s.rows)
  }
  return s
}
async function upstream(lane,{p,n,j}){
  const {root,p:teacher,s}=await dependency('selfplay-loop',j)
  const {header}=await worker('selfplay-loop')
  eq(teacher,header())
  const d=join(root,'map-'+j),t=linked(d,'ticket',s.ticket),{m}=t
  eq([s.j,t.j,t.chain],[j,j,s.chain])
  assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
  const rows=linked(d,'rows',s.rows)
  eq(rows.map(r=>[r.seat,r.i,r.terrain]),m.seats.map(seat=>[seat,m.i,m.terrain]))
  const out={m,source:digest(s)}
  if(lane==='scout-feed'||lane==='scout-sortie'){
    eq(p.source,digest(teacher))
    return out
  }
  const {root:trials,p:labels,s:label}=await dependency('refuge-retry',n)
  eq([labels.order,label.k,label.j],[retry,n,j])
  if(label.key){
    const q=join(trials,'map-'+j),ticket=linked(q,'ticket',label.key),candidates=linked(q,'rows',label.rows)
    eq([ticket.j,ticket.k,ticket.m,ticket.chain],[j,n,m,label.chain])
    eq(candidates.map(r=>[r.seat,r.b]),rows.map(r=>[r.seat,r.b]))
  }else eq(label.rows,digest([]))
  out.prev=digest(label)
  if(lane==='scout-fit'){
    const {p:observed,s:frame}=await dependency('scout-feed',j)
    eq([p.observed,p.trials,frame.j,frame.terrain,frame.source],
      [digest(observed),digest(labels),j,m.terrain,digest(s)])
    out.input=digest(frame)
  }else if(lane==='scout-lab'||lane==='scout-relay'){
    eq(p.parent,digest(labels))
    if(lane==='scout-relay'){
      const lab=await readPage('scout-lab',n)
      eq(lab.prev,out.prev)
      out.firstPass=digest(lab)
    }
  }else{
    const lab=await readPage('scout-lab',n),relay=await readPage('scout-relay',n)
    eq([lab.prev,relay.prev],[out.prev,out.prev])
    const {root:r}=await worker('scout-relay')
    eq(get(join(r,'page-'+n),'ticket').firstPass,digest(lab))
    if(lane==='scout-transfer'){
      const book=await readPage('scout-book',n)
      eq([book.lab,book.relay],[digest(lab),digest(relay)])
      out.prev=book.chain
    }
  }
  return out
}
function plannedArms(lane,t,seat){
  if(lane==='scout-fit')return ['scout']
  if(lane==='scout-sortie')return t.jobs.find(job=>job.seat===seat).order
  if(lane==='scout-transfer')return [t.decision?.live,t.decision?.test].filter(k=>k&&k!=='incumbent')
  if(paged.has(lane))return t.jobs.find(job=>job.seat===seat).order.map(x=>x.name)
  throw Error('No pending games in this lane')
}
// The worker never reuses a completed row for a partially written map.
// Validate the partial ticket and game envelopes before the normal resume
// path checks their commands, computes missing trials and seals the map.
function partial(root,lane,{chain,n,j},up){
  if(lane==='scout-feed')return []
  if(lane==='scout-book'){
    const path=join(root,'rows-'+n+'.json')
    if(!existsSync(path))return []
    assert.ok(lstatSync(path).isFile())
    const rows=get(root,'rows-'+n)
    for(const r of rows)eq([r.j,r.i,r.terrain],[j,up.m.i,up.m.terrain])
    return [digest(rows)]
  }
  const dir=join(root,(paged.has(lane)?'page-':'map-')+j)
  if(!existsSync(dir))return []
  assert.ok(lstatSync(dir).isDirectory())
  const t=get(dir,'ticket'),key=digest(t),hashes=[]
  eq(t.chain,chain)
  if(paged.has(lane)){
    eq([t.begin,t.end,t.prev,t.firstPass],[n,n+1,up.prev,up.firstPass])
    for(const job of t.jobs)eq([job.j,job.m],[j,up.m])
  }else{
    eq([t.j,t.m],[j,up.m])
    if(lane==='scout-fit')eq([t.k,t.input],[n,up.input])
    if(lane==='scout-sortie')eq([t.k,t.source],[n,up.source])
    if(lane==='scout-transfer')eq(t.prev,up.prev)
  }
  function visit(d){
    for(const file of readdirSync(d).sort()){
      const path=join(d,file),stat=lstatSync(path)
      if(stat.isDirectory()){
        assert.ok(file==='games'||(d===dir&&paged.has(lane)&&file==='map-'+j))
        visit(path)
      }else if(file.endsWith('.json.gz')){
        const match=/^(\d+)-(\d+)-([\w-]+)\.json\.gz$/.exec(file)
        assert.ok(match&&stat.isFile()&&basename(d)==='games')
        const [,id,seat,arm]=match,{m}=up
        assert.ok(+id===m.i&&m.seats.includes(+seat)&&plannedArms(lane,t,+seat).includes(arm))
        const {request,link,one,receipt}=JSON.parse(gunzipSync(readFileSync(path)))
        eq([request,link,receipt.hash,receipt.repairs,one.data.terrain,one.data.repairs],
          [digest([key,m.i,m.terrain,+seat,arm]),digest([request,one,receipt]),one.data.hash,0,m.terrain,[]])
        hashes.push(link)
      }else{
        assert.ok(stat.isFile()&&/^(ticket|rows|seat-\d+|trial-\d+-\d+|hunt\d+|wing\d+)\.json$/.test(file))
        const item=JSON.parse(readFileSync(path))
        const trial=/^trial-(\d+)-(\d+)\.json$/.exec(file)
        if(trial){
          const seat=+trial[1],name=plannedArms(lane,t,seat)[+trial[2]]
          assert.ok(name)
          eq([item.key,item.i,item.seat,item.name],[key,up.m.i,seat,name])
        }
        hashes.push(digest(item))
      }
    }
  }
  visit(dir)
  return hashes
}
async function prove(lane,key,count,hash){
  setPriority(0,constants.priority.PRIORITY_LOW)
  assert.ok(lanes.includes(lane)&&/^[a-f0-9]{64}$/.test(key)&&/^[a-f0-9]{64}$/.test(hash))
  eq(revision(lane),key)
  const {home}=await worker('purse-data'),{root,run}=await worker(lane)
  eq(root,join(home,lane,key))
  const state=inspect(root,lane,key,Number(count),hash)
  const up=await upstream(lane,state),pending=partial(root,lane,state,up)
  if(['scout-fit','scout-book','scout-transfer'].includes(lane)){
    const {integrity}=await worker('scout-integrity')
    await integrity(lane==='scout-fit'?state.n:state.n+1)
  }
  await run('verify',state.n)
  eq(inspect(root,lane,key,Number(count),hash),state)
  eq(await upstream(lane,state),up)
  eq(partial(root,lane,state,up),pending)
  console.log(['verified',lane,key,count,hash].join(' '))
}
if(process.argv.length>2)await prove(...process.argv.slice(2))
'@

function Get-ScoutRetryCause([bool]$Ended,[int]$Code,[string]$Body,[int]$Attempts) {
  if (!$Ended -or $Code -ne 1 -or $Attempts -ge 2 -or !$Body -or $Body.Length -gt 131072) {return}
  if ($Body -match 'assertion|interrupt|cancelled|aborted|ENOSPC|corrupt|SIGTERM|SIGINT|SIGBREAK|SyntaxError|TypeError|RangeError|ReferenceError|ERR_ASSERTION') {return}
  if ([regex]::Matches($Body,'\b\w*Error:').Count -ne 1) {return}
  if ($Body -cnotmatch '(?m)^Error: (EBUSY|EAGAIN|EMFILE|ENFILE|ETIMEDOUT):') {return}
  $cause=$Matches[1]
  if ([regex]::Matches($Body,"(?m)^\s*code: '[A-Z_]+',?\s*$").Count -eq 1 -and
      $Body.Contains("code: '$cause'") -and $Body -cmatch '(?m)^\s+at .*mistvale-.*\.mjs:\d+') {return $cause}
}
function Get-ScoutArguments($Lane) {
  if ($Lane -cnotin $lanes) {throw 'Unknown SEARCH worker'}
  return '--import',$cache,"scripts/mistvale-evolution-inlet-$Lane.mjs",'--follow'
}
function Get-ScoutLocks($Folder) {
  $base=Join-Path $inlet $Folder
  foreach ($dir in Get-ChildItem -LiteralPath $base -Directory -Force) {
    $file=Join-Path $dir.FullName 'trainer.pid'
    if (!(Test-Path -LiteralPath $file)) {continue}
    if ((Get-Item -LiteralPath $file -Force).LinkType) {throw 'Lock link'}
    if ($dir.Name -cnotmatch '^[0-9a-f]{64}$' -or $dir.LinkType) {throw 'Unexpected lock directory'}
    [pscustomobject]@{Path=$dir.FullName;Key=$dir.Name;Owner=[int](Get-Content -LiteralPath $file -Raw)}
  }
}
function Get-ScoutCount($Dir) {
  [System.IO.Directory]::GetFiles($Dir,'closed-*.json').Length
}
function Test-ScoutSequence($Lane,$Order,$Files) {
  if ($Files.Count -gt $Order.Count) {return $false}
  $ids=[Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
  foreach ($f in $Files) {if (!$ids.Add([IO.Path]::GetFileName($f))) {return $false}}
  for ($i=0;$i -lt $Files.Count;$i++) {
    $id=if ($Lane -in $pages -or $Lane -eq 'scout-transfer') {$Order[$i]} else {$i}
    if (!$ids.Contains("closed-$id.json")) {return $false}
  }
  return $true
}
function Get-ScoutPath($Lane) {
  if (!$manifest.ContainsKey($Lane)) {throw 'Unknown SEARCH source'}
  Join-Path $inlet $Lane $manifest[$Lane][0]
}
function Test-ScoutPlan($Lane) {
  $dir=Get-ScoutPath $Lane
  $plan=Join-Path $dir 'plan.json'
  foreach ($file in @($dir,(Split-Path -Parent $dir),$plan)) {
    if ((Get-Item -LiteralPath $file -Force).LinkType) {return $false}
  }
  (Get-ScoutHash $plan) -ceq $manifest[$Lane][1]
}
function Get-ScoutOrder($Lane,$Meta,$TrialOrder) {
  if ($Lane -in $pages) {return @(0)+(72..359)}
  switch ($Lane) {
    'scout-feed' {0..359}
    'scout-fit' {$TrialOrder}
    'scout-sortie' {$Meta.order}
    'scout-transfer' {72..359}
    default {throw 'Invalid Scout lane'}
  }
}
function Get-ScoutStep($Task) {
  $lane=$Task.Lane
  $k=$Task.Count
  if ($k -lt 0 -or $k -gt $Task.Order.Count) {throw 'Invalid commit count'}
  $n=if ($lane -in $pages -and $k) {$k+71} elseif ($lane -eq 'scout-transfer') {$k+72} else {$k}
  if ($k -eq $Task.Order.Count) {
    return [pscustomobject]@{N=$n;J=$null;Stage='finish';Gates=@{}}
  }
  $j=$Task.Order[$k]
  $stage='rolling'
  $gates=[ordered]@{}
  switch ($lane) {
    'scout-feed' {$gates['selfplay-loop']=$j}
    'scout-fit' {
      $stage=if ($j -lt 72) {'pilot'} elseif ($j -lt 84) {'overlap'} else {'forward'}
      $gates['scout-feed']=$j
      $gates['refuge-retry']=$k
    }
    'scout-sortie' {
      $stage=if ($k -lt 10) {'pilot'} elseif ($j -lt 90) {'history'} else {'forward'}
      $gates['selfplay-loop']=$j
    }
    'scout-lab' {$gates['refuge-retry']=if ($n) {$n} else {71}}
    'scout-relay' {$gates['scout-lab']=$n}
    'scout-book' {
      $gates['scout-relay']=$n
      $gates['scout-fit']=if ($n) {$n} else {71}
    }
    'scout-transfer' {
      $stage=if ($j -lt 90) {'overlap'} else {'forward'}
      $gates['scout-book']=$j
    }
    default {throw 'Unknown lane'}
  }
  if ($lane -in $pages -and !$k) {$stage='first-page'}
  [pscustomobject]@{N=$n;J=$j;Stage=$stage;Gates=$gates}
}
function Get-ScoutPhase($Task) {
  $step=Get-ScoutStep $Task
  if ($step.Stage -eq 'finish') {return 'finishing'}
  foreach ($name in $step.Gates.Keys) {
    $id=$step.Gates[$name]
    if (!(Test-Path -LiteralPath (Join-Path (Get-ScoutPath $name) "closed-$id.json") -PathType Leaf)) {
      # Fit can start the live probe once the observation exists, while
      # the current map's eventual training labels are still pending.
      if ($Task.Lane -eq 'scout-fit' -and $name -eq 'refuge-retry') {return 'pending-label'}
      return 'waiting'
    }
  }
  return 'running'
}
function Get-ScoutHold($Task) {
  foreach ($dir in @($watch,$inlet)+$Task.Dirs) {
    foreach ($flag in @('STOP','pause')) {
      if (Test-Path -LiteralPath (Join-Path $dir $flag)) {return $true}
    }
  }
  return $false
}
function Get-ScoutHash($File) {
  (Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash.ToLowerInvariant()
}
function Test-ScoutCode($Names) {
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
function Get-ScoutPins {
  foreach ($file in @($nodePath,$PSCommandPath,(Join-Path $project $cache),
    (Join-Path $PSScriptRoot 'train-mistvale-v13-auto.mjs'),(Join-Path $PSScriptRoot 'mistvale-evolution-inlet-scout-integrity.mjs'))) {Get-ScoutHash $file}
  # The workers' revision keys hash JS imports under scripts. The engine
  # modules in games/mistvale are loaded separately.
  $engine=Join-Path $project 'games/mistvale'
  foreach ($file in Get-ChildItem -LiteralPath $engine -File -Filter '*.js' | Sort-Object Name) {
    if ($file.Name -notin @('game.js','v13-auto-weights.js')) {
      $file.Name; Get-ScoutHash $file.FullName
    }
  }
}
function Get-ScoutObserver($Lane,$Nodes) {
  $argv=@(Get-ScoutArguments $Lane)
  $locks=@(Get-ScoutLocks $Lane)
  if ($locks.Count -ne 1) {return}
  $primary=$locks[0]
  if ($primary.Path -cne (Get-ScoutPath $Lane) -or !(Test-ScoutPlan $Lane)) {return}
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
  if ((Get-Content -LiteralPath $stdout.FullName -TotalCount 1) -cne $primary.Path) {return}
  $plan=Join-Path $primary.Path 'plan.json'
  $meta=Get-Content -LiteralPath $plan -Raw | ConvertFrom-Json
  if ($meta.revision -cne $primary.Key -or $meta.split -cne 'search') {return}
  $dirs=@($primary.Path,(Split-Path -Parent $primary.Path))
  $sources=@('selfplay-loop')+$sourcesByLane[$Lane]
  foreach ($name in $sources) {
    if (!(Test-ScoutPlan $name)) {return}
    $src=Get-ScoutPath $name
    $dirs+=$src,(Split-Path -Parent $src)
  }
  $trialOrder=if ($Lane -eq 'scout-fit') {
    (Get-Content -LiteralPath (Join-Path (Get-ScoutPath 'refuge-retry') 'plan.json') -Raw | ConvertFrom-Json).order
  }
  $order=@(Get-ScoutOrder $Lane $meta $trialOrder)
  $key=$primary.Key
  $stem=Join-Path $watch "$Lane-$key"
  $attempts=if (Test-Path -LiteralPath "$stem-2.json") {2} elseif (Test-Path -LiteralPath "$stem-1.json") {1} else {0}
  $files=[IO.Directory]::GetFiles($primary.Path,'closed-*.json')
  if (!(Test-ScoutSequence $Lane $order $files)) {return}
  $n=$files.Length
  $task=[pscustomobject]@{
    Lane=$Lane;Dir=$primary.Path;Dirs=$dirs;Sources=$sources;Key=$key;Order=$order;Plan=$manifest[$Lane][1]
    Arguments=$argv;Process=$proc;Log=$logs[0].FullName;Created=$logs[0].CreationTimeUtc.Ticks
    Stem=$stem;Attempts=$attempts;State='attached';Next=$null;Cause=$null;Count=$n;Phase=$null
  }
  $task.Phase=Get-ScoutPhase $task
  if (!(Get-ScoutHold $task) -and !$proc.HasExited) {return $task}
}
function Get-ScoutView($Task) {
  $step=Get-ScoutStep $Task
  [pscustomobject]@{lane=$Task.Lane;owner=$Task.Process.Id;started=$Task.Process.StartTime.ToString('o');
    state=$Task.State;phase=$Task.Phase;closed=$Task.Count;limit=$Task.Order.Count
    endpoint=$step.N;nextMap=$step.J;stage=$step.Stage;attempts=$Task.Attempts;cause=$Task.Cause}
}
function Write-ScoutEvent($Data) {
  Add-Content -LiteralPath $journal -Encoding utf8 -Value (@{at=(Get-Date).ToString('o');record=$Data} | ConvertTo-Json -Depth 4 -Compress)
}
function Test-ScoutFree($Task) {
  if (!$Task.Process.HasExited -or (Get-ScoutHold $Task)) {return $false}
  if ($env:NODE_OPTIONS -or $env:NODE_PATH -or (Get-Process -Id $Task.Process.Id -ErrorAction SilentlyContinue)) {return $false}
  if ([IO.DriveInfo]::new([IO.Path]::GetPathRoot($Task.Dir)).AvailableFreeSpace -lt 5GB) {return $false}
  if (@(Get-ScoutLocks $Task.Lane).Count) {return $false}
  $scriptPattern=[regex]::Escape($Task.Arguments[2].Split('/')[-1])+'\b'
  foreach ($proc in Get-CimInstance Win32_Process -Filter "Name='node.exe'") {
    if (!$proc.CommandLine -or $proc.CommandLine -match $scriptPattern) {return $false}
  }
  foreach ($name in @($Task.Lane)+$Task.Sources) {if (!(Test-ScoutPlan $name)) {return $false}}
  if (!(Test-ScoutCode (@($Task.Lane)+$Task.Sources))) {return $false}
  if ((Test-Path -LiteralPath (Join-Path $Task.Dir 'summary.json')) -or
      (Get-ScoutCount $Task.Dir) -ne $Task.Count -or ((Get-ScoutPins) -join ' ') -cne $pins) {return $false}
  return $true
}
function Invoke-ScoutRetry($Task) {
  # Any failed proof, ambiguous result, exception or new hold ends recovery.
  $Task.State='review'
  $Task.Phase='exited'
  if ($Mode -ne 'Follow' -or !$Task.Count -or $Task.Count -ge $Task.Order.Count -or
      $Task.Attempts -ge 2 -or !(Test-ScoutFree $Task)) {return}
  $tag='ch-'+$Task.Lane+'-'+(Get-Date -Format 'yyyyMMddHHmmssfff')
  $proof=Join-Path $watch "$tag.verify"
  $parameters=@($Task.Lane,$Task.Key,$Task.Count,$Task.Plan)
  Push-Location -LiteralPath $project
  try {
    $preflight | & $nodePath --import $cache --input-type=module - @parameters 1> $proof 2> "$proof.err"
    $result=$LASTEXITCODE
  } finally {Pop-Location}
  if ($result -ne 0 -or (Get-Item -LiteralPath "$proof.err").Length -or
      (Get-Content -LiteralPath $proof -Tail 1) -cne ('verified '+($parameters -join ' ')) -or !(Test-ScoutFree $Task)) {return}
  # Consume a persistent slot before launch. A new observer cannot reset it.
  $Task.Attempts++
  $slot=$Task.Stem+'-'+$Task.Attempts+'.json'
  $writer=[System.IO.StreamWriter]::new([IO.File]::Open($slot,'CreateNew','Write','None'))
  try {$writer.WriteLine((@{lane=$Task.Lane;previous=$Task.Process.Id;cause=$Task.Cause;proof=$proof} | ConvertTo-Json -Compress))}
  finally {$writer.Dispose()}
  if (Get-ScoutHold $Task) {return}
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
  Write-ScoutEvent @{lane=$Task.Lane;owner=$child.Id;state='retry';cause=$Task.Cause;proof=$proof}
}
function Update-ScoutObserver($Task) {
  if (Get-ScoutHold $Task) {
    $Task.State='held'
    Write-ScoutEvent (Get-ScoutView $Task)
    return
  }
  $count=Get-ScoutCount $Task.Dir
  if ($count -lt $Task.Count) {throw 'Missing commits since attachment'}
  if ($Task.State -eq 'backoff' -and $count -ne $Task.Count) {throw 'Another writer advanced the run'}
  $Task.Count=$count
  if (!$Task.Process.HasExited) {
    $Task.Phase=Get-ScoutPhase $Task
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
    $Task.Cause=Get-ScoutRetryCause $true $code $body $Task.Attempts
    $done=Test-Path -LiteralPath (Join-Path $Task.Dir 'summary.json') -PathType Leaf
    if ($code -eq 0) {
      $Task.State=if ($done -and $Task.Count -eq $Task.Order.Count) {'completed'} else {'ended'}
    }
    elseif ($Task.Cause -and !$done -and $Task.Count -gt 0 -and $Task.Count -lt $Task.Order.Count) {
      $Task.State='backoff'
      $Task.Next=(Get-Date).AddMinutes(@(2,10)[$Task.Attempts])
    }
    Write-ScoutEvent @{task=(Get-ScoutView $Task);code=$code;log=$Task.Log;next=$Task.Next}
  }
  if ($Task.State -ne 'backoff') {return}
  if (Get-ScoutHold $Task) {$Task.State='review'}
  elseif ((Get-Date) -lt $Task.Next) {return}
  elseif ((Get-ScoutPhase $Task) -in @('waiting','pending-label')) {
    $phase=Get-ScoutPhase $Task
    if ($phase -eq $Task.Phase) {return}
    $Task.Phase=$phase
  }
  else {Invoke-ScoutRetry $Task}
  Write-ScoutEvent (Get-ScoutView $Task)
}

if ($env:NODE_OPTIONS -or $env:NODE_PATH) {throw 'Unexpected Node environment'}
if ($Mode -eq 'Test') {
  & (Join-Path $project 'tests/mistvale-evolution-inlet-scout-watch.test.ps1')
  return
}
if (!(Test-ScoutCode $manifest.Keys)) {throw 'Worker revision changed'}
$nodes=@(Get-CimInstance Win32_Process -Filter "Name='node.exe'")
$tasks=@(foreach ($lane in $lanes) {Get-ScoutObserver $lane $nodes})
if ($Mode -eq 'Status') {
  foreach ($task in $tasks) {Get-ScoutView $task}
  return
}
if (!$tasks.Count) {throw 'No matching live SEARCH jobs'}
$null=[IO.Directory]::CreateDirectory($watch)
if ((Get-Item -LiteralPath $watch).LinkType) {throw 'Invalid monitor root'}
$guard=[IO.File]::Open((Join-Path $watch 'watch.lock'),'OpenOrCreate','ReadWrite','None')
try {
  $journal=Join-Path $watch ('events-'+$PID+'.jsonl')
  $pins=(Get-ScoutPins) -join ' '
  Write-ScoutEvent @{observer=$PID;lanes=$tasks.Lane}
  foreach ($task in $tasks) {Write-ScoutEvent (Get-ScoutView $task)}
  while (!(Test-Path -LiteralPath (Join-Path $watch 'STOP'))) {
    $active=@($tasks | Where-Object {$_.State -in @('attached','backoff')})
    if (!$active.Count) {break}
    foreach ($task in $active) {
      try {Update-ScoutObserver $task}
      catch {
        $task.State='review'
        Write-ScoutEvent @{lane=$task.Lane;state='review';warning=$_.Exception.Message}
      }
    }
    Start-Sleep -Seconds 60
  }
} finally {$guard.Dispose()}

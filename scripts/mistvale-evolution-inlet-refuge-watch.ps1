# Existing SEARCH workers only. A held Windows process handle, not
# a lock, an observation timeout or output age, determines process exit.
[CmdletBinding()]
param([ValidateSet('Status','Follow','Test')][string]$Mode='Status')
$ErrorActionPreference='Stop'
$project=Split-Path -Parent $PSScriptRoot
$inlet=Join-Path $project 'training/mistvale/evolution/inlet'
$watch=Join-Path $inlet 'refuge-watch'
$nodePath=(Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
$cache='./scripts/mistvale-evolution-input-cache.mjs'

$lanes=@('chance-run','chance-series','refuge-run','refuge-all','refuge-retry')
# Immutable SEARCH revisions and SHA256 of their exact plan.json bytes.
$manifest=@{
  'chance-run'=@('d9a568506a251298caf0c03b8f513b013b72fc55b406c4adcc86b71290604f96',
    '53bad1cca2657e6a254886cc184196c467c2aa5b847185711b8aa1e6c9f4f129')
  'chance-series'=@('8d64bbd4d9085aad048e5f4c7ec40f2f8408abb5a90554d1893ca810a03bdd80',
    'b13ccb8958d6c6e3f5448116629d11daaa66d009890396556fda3b6134944b7d')
  'refuge-run'=@('cc0b241445aaff936f083c180cd881bf5b0431c0f4dd57bdb69b9718f7934fb0',
    'b06abf309734511ad439d037995713d08f25e26bf7dba645422513f7b9d6c186')
  'refuge-all'=@('ac45e96d0cb703e371005ca702f2e08a2fdf9cadd9695a3bd3df4b93d69a88ea',
    '5367f6c86f55802f9026baa0bcff9a4cd2fd2e90b756c7912bb5d3295326f26d')
  'refuge-retry'=@('3b33e794795b145b9127360e8c6b55239d103b705ab5ab99109a6a4fdb983427',
    '6a0202642b1ae9f90a20b7d7db914d51cbc7473cc97ee71ddf85f3d23d9efe1d')
  'splice-forward'=@('48d12690f52bc9f4eeee09804921f0f1662ba794155cd06c8ef9035d6339aba5',
    'de6a44585577e69dfe4add4f553754a74b20dd935ba02c142af887afffb334e1')
  'selfplay-loop'=@('f6c04fa122154b2b3aef1c4e855d08239b37d232b559e537a20d20d5d2ebbacd',
    '9ab6ec41fe6535e731350e58157d1b9b011994b45a389c803f57d9b937bdf4cc')
}
$parents=@{'chance-series'='splice-forward';'refuge-run'='selfplay-loop';'refuge-all'='refuge-run';'refuge-retry'='refuge-all'}

# This read-only verifier is inlined so that the observer pins its own verifier.
# Status checks source text only. Only prove() imports a worker on recovery.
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
const lanes=['chance-run','chance-series','refuge-run','refuge-all','refuge-retry']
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
function next(lane,key,n,p,files){
  assert.ok(lanes.includes(lane)&&/^[a-f0-9]{64}$/.test(key))
  eq([p.revision,p.split],[key,'search'])
  let limit=360,first=0
  if(lane==='chance-run'){
    eq([p.draws,p.jobs.length],[4,71])
    limit=p.jobs.length
  }else if(lane==='chance-series'){
    eq([p.begin,p.unseen,p.end],[66,72,108])
    first=p.begin;limit=p.end-first
  }else if(lane==='refuge-retry'){
    const early=[54,18,27]
    eq(p.unseen,72)
    eq(p.order,early.concat(Array.from({length:limit},(_,j)=>j).filter(j=>!early.includes(j))))
  }else eq([p.limit,p.unseen],[360,72])
  assert.ok(Number.isSafeInteger(n)&&n>0&&n<limit)
  const commits=new Set(files.filter(x=>/^closed-/i.test(x)))
  eq(commits.size,n)
  for(let i=0;i<n;i++)assert.ok(commits.has('closed-'+(first+i)+'.json'))
  assert.ok(!files.some(x=>/^(summary\.json|trainer\.pid|STOP|pause)$|\.tmp$/i.test(x)))
  const j=lane==='chance-run'?p.jobs[n].j:lane==='refuge-retry'?p.order[n]:first+n
  assert.ok(Number.isSafeInteger(j)&&j>=0&&j<(lane==='chance-run'?60:360))
  return {first,j}
}
function remnants(dir,ticket,files){
  const key=digest(ticket),hashes=[]
  for(const f of files){
    const path=join(dir,f)
    if(f==='games'){
      assert.ok(lstatSync(path).isDirectory())
      for(const name of readdirSync(path).sort()){
        const game=join(path,name),match=/^(\d+)-(\d+)-([\w-]+)\.json\.gz$/.exec(name)
        assert.ok(match&&lstatSync(game).isFile())
        const [,i,seat,arm]=match,{m}=ticket
        assert.ok(+i===m.i&&m.seats.includes(+seat))
        const {one,receipt,request,link}=JSON.parse(gunzipSync(readFileSync(game)))
        eq([request,link,receipt.repairs,one.data.terrain,one.data.hash],
          [digest([key,m.i,m.terrain,+seat,arm]),digest([request,one,receipt]),0,m.terrain,receipt.hash])
        hashes.push(link)
      }
    }else{
      assert.ok(lstatSync(path).isFile()&&/^(ticket|seat-\d+|rows|(edit|base)-[0-4])\.json$/.test(f))
      const value=JSON.parse(readFileSync(path)),pair=/^(edit|base)-([0-4])/.exec(f)
      if(pair)eq([value.key,value.trial,value.change],[key,+pair[2],pair[1]==='edit'])
      hashes.push(digest(value))
    }
  }
  return hashes
}
function inspect(root,lane,key,n,hash){
  const base=dirname(root),inlet=dirname(base)
  for(const dir of [root,base,inlet,join(inlet,'refuge-watch')]){
    assert.ok(!lstatSync(dir).isSymbolicLink())
    for(const flag of ['STOP','pause'])assert.ok(!existsSync(join(dir,flag)))
  }
  const bytes=readFileSync(join(root,'plan.json'))
  eq(createHash('sha256').update(bytes).digest('hex'),hash)
  const plan=JSON.parse(bytes),{first,j}=next(lane,key,n,plan,readdirSync(root))
  let chain=digest(plan)
  for(let k=0;k<n;k++){
    const seal=get(root,'closed-'+(first+k))
    eq(seal.chain,chain)
    if(lane==='chance-run')eq(seal.i,k)
    else if(lane==='refuge-retry')eq([seal.k,seal.j],[k,plan.order[k]])
    else eq(seal.j,first+k)
    chain=digest(seal)
  }
  const dir=join(root,lane==='chance-run'?'case-'+n:'map-'+j)
  const files=existsSync(dir)?readdirSync(dir).sort():[]
  let ticket=null
  if(files.length){
    assert.ok(lstatSync(dir).isDirectory())
    ticket=get(dir,'ticket')
    eq(ticket.chain,chain)
    if(lane==='chance-run')eq([ticket.i,ticket.draws],[n,4])
    else eq(ticket.j,j)
    if(lane==='refuge-retry')eq(ticket.k,n)
  }
  return {plan,j,chain,ticket,files,hashes:ticket?remnants(dir,ticket,files):[]}
}
const worker=name=>import('./scripts/mistvale-evolution-inlet-'+name+'.mjs')
async function upstream(lane,n,{plan,j,ticket}){
  const self=await worker('selfplay-loop'),teacher=get(self.root,'plan')
  eq(teacher,self.header())
  eq([teacher.revision,teacher.split],[basename(self.root),'search'])
  const source=get(self.root,'closed-'+j),header=get(join(self.root,'map-'+j),'ticket')
  eq([source.j,source.chain,source.ticket],
    [j,digest(j?get(self.root,'closed-'+(j-1)):teacher),digest(header)])
  if(lane==='chance-run'){
    const {jobAt}=await worker('chance-jobs'),{job,m}=jobAt(plan.jobs[n])
    eq(m,header.m)
    if(ticket)eq([ticket.job,ticket.terrain],[job,m.terrain])
    return
  }
  if(ticket)eq(ticket.m,header.m)
  if(lane==='refuge-run'||lane==='refuge-all'){
    eq(plan.source,digest(teacher))
    if(ticket)eq(ticket.base,digest(source))
    if(lane==='refuge-run')return
  }
  const parent=lane==='chance-series'?'splice-forward':lane==='refuge-all'?'refuge-run':'refuge-all'
  const {root}=await worker(parent)
  const p=get(root,'plan'),s=get(root,'closed-'+j)
  eq([p.split,p.revision,s.j,s.source,s.chain],
    ['search',basename(root),j,digest(source),digest(j?get(root,'closed-'+(j-1)):p)])
  if(lane==='refuge-retry')eq(plan.source,digest(p))
  if(ticket)eq(lane==='refuge-all'?ticket.defense:ticket.upstream,digest(s))
  const link=lane==='chance-series'?s.ticket:s.link
  if(link!==null){
    const dir=join(root,'map-'+j),t=get(dir,'ticket')
    eq([link,s.rows,t.m],[digest(t),digest(get(dir,'rows')),header.m])
  }else eq(s.rows,digest([]))
}
async function prove(lane,key,count,hash){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const n=Number(count)
  assert.ok(lanes.includes(lane)&&/^[a-f0-9]{64}$/.test(key)&&/^[a-f0-9]{64}$/.test(hash))
  eq(revision(lane),key)
  const {home}=await worker('purse-data'),{root,run}=await worker(lane)
  eq(root,join(home,lane,key))
  const original=inspect(root,lane,key,n,hash)
  await upstream(lane,n,original)
  await run('verify',n)
  eq(inspect(root,lane,key,n,hash),original)
  await upstream(lane,n,original)
  console.log(['verified',lane,key,n,hash].join(' '))
}
if(process.argv.length>2)await prove(...process.argv.slice(2))
'@

function Get-RefugeRetryCause([bool]$Ended,[int]$Code,[string]$Body,[int]$Attempts) {
  if (!$Ended -or $Code -ne 1 -or $Attempts -ge 2 -or !$Body -or $Body.Length -gt 131072) {return}
  if ($Body -match 'assertion|interrupt|cancelled|aborted|ENOSPC|corrupt|SIGTERM|SIGINT|SIGBREAK|SyntaxError|TypeError|RangeError|ReferenceError|ERR_ASSERTION') {return}
  if ([regex]::Matches($Body,'\b\w*Error:').Count -ne 1) {return}
  if ($Body -cnotmatch '(?m)^Error: (EBUSY|EAGAIN|EMFILE|ENFILE|ETIMEDOUT):') {return}
  $cause=$Matches[1]
  if ([regex]::Matches($Body,"(?m)^\s*code: '[A-Z_]+',?\s*$").Count -eq 1 -and
      $Body.Contains("code: '$cause'") -and $Body -cmatch '(?m)^\s+at .*mistvale-.*\.mjs:\d+') {return $cause}
}
function Get-RefugeArguments($Lane) {
  if ($Lane -cnotin $lanes) {throw 'Unknown SEARCH worker'}
  $flag=if ($Lane -ceq 'chance-run') {'--run'} else {'--follow'}
  return '--import',$cache,"scripts/mistvale-evolution-inlet-$Lane.mjs",$flag
}
function Get-RefugeLocks($Folder) {
  $base=Join-Path $inlet $Folder
  foreach ($dir in Get-ChildItem -LiteralPath $base -Directory -Force) {
    $file=Join-Path $dir.FullName 'trainer.pid'
    if (!(Test-Path -LiteralPath $file)) {continue}
    if ((Get-Item -LiteralPath $file -Force).LinkType) {throw 'Lock link'}
    if ($dir.Name -cnotmatch '^[0-9a-f]{64}$' -or $dir.LinkType) {throw 'Unexpected lock directory'}
    [pscustomobject]@{Path=$dir.FullName;Key=$dir.Name;Owner=[int](Get-Content -LiteralPath $file -Raw)}
  }
}
function Get-RefugeCount($Dir) {
  [System.IO.Directory]::GetFiles($Dir,'closed-*.json').Length
}
function Get-RefugePath($Lane) {
  if (!$manifest.ContainsKey($Lane)) {throw 'Unknown SEARCH source'}
  Join-Path $inlet $Lane $manifest[$Lane][0]
}
function Test-RefugePlan($Lane) {
  $dir=Get-RefugePath $Lane
  $plan=Join-Path $dir 'plan.json'
  foreach ($file in @($dir,(Split-Path -Parent $dir),$plan)) {
    if ((Get-Item -LiteralPath $file -Force).LinkType) {return $false}
  }
  (Get-RefugeHash $plan) -ceq $manifest[$Lane][1]
}
function Get-RefugePhase($Task) {
  if ($Task.Count -gt $Task.Order.Count) {throw 'More commits than requested'}
  if ($Task.Count -eq $Task.Order.Count) {return 'finishing'}
  $parent=$parents[$Task.Lane]
  $j=$Task.Order[$Task.Count]
  if ($parent -and !(Test-Path -LiteralPath (Join-Path (Get-RefugePath $parent) "closed-$j.json") -PathType Leaf)) {
    return 'waiting'
  }
  return 'running'
}
function Get-RefugeHold($Task) {
  foreach ($dir in @($watch,$inlet)+$Task.Dirs) {
    foreach ($flag in @('STOP','pause')) {
      if (Test-Path -LiteralPath (Join-Path $dir $flag)) {return $true}
    }
  }
  return $false
}
function Get-RefugeHash($File) {
  (Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash.ToLowerInvariant()
}
function Test-RefugeCode($Names) {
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
function Get-RefugePins {
  foreach ($file in @($nodePath,$PSCommandPath,(Join-Path $project $cache),
    (Join-Path $PSScriptRoot 'train-mistvale-v13-auto.mjs'))) {Get-RefugeHash $file}
  # The workers' revision keys hash JS imports under scripts. The engine
  # modules in games/mistvale are loaded separately.
  $engine=Join-Path $project 'games/mistvale'
  foreach ($file in Get-ChildItem -LiteralPath $engine -File -Filter '*.js' | Sort-Object Name) {
    if ($file.Name -notin @('game.js','v13-auto-weights.js')) {
      $file.Name; Get-RefugeHash $file.FullName
    }
  }
}
function Get-RefugeObserver($Lane,$Nodes) {
  $argv=@(Get-RefugeArguments $Lane)
  $locks=@(Get-RefugeLocks $Lane)
  if ($locks.Count -ne 1) {return}
  $primary=$locks[0]
  if ($primary.Path -cne (Get-RefugePath $Lane) -or !(Test-RefugePlan $Lane)) {return}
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
  $order=switch -CaseSensitive ($Lane) {
    'chance-run' {$meta.jobs | ForEach-Object {$_.j}}
    'chance-series' {$meta.begin..($meta.end-1)}
    'refuge-retry' {$meta.order}
    default {0..($meta.limit-1)}
  }
  $dirs=@($primary.Path,(Split-Path -Parent $primary.Path))
  $sources=@('selfplay-loop')
  if ($parents[$Lane] -and $parents[$Lane] -ne 'selfplay-loop') {$sources+=$parents[$Lane]}
  if ($Lane -eq 'chance-series') {$sources+='chance-run'}
  foreach ($name in $sources) {
    if (!(Test-RefugePlan $name)) {return}
    $src=Get-RefugePath $name
    $dirs+=$src,(Split-Path -Parent $src)
  }
  $key=$primary.Key
  $stem=Join-Path $watch "$Lane-$key"
  $attempts=if (Test-Path -LiteralPath "$stem-2.json") {2} elseif (Test-Path -LiteralPath "$stem-1.json") {1} else {0}
  $n=Get-RefugeCount $primary.Path
  $task=[pscustomobject]@{
    Lane=$Lane;Dir=$primary.Path;Dirs=$dirs;Sources=$sources;Key=$key;Order=$order;Plan=$manifest[$Lane][1]
    Arguments=$argv;Process=$proc;Log=$logs[0].FullName;Created=$logs[0].CreationTimeUtc.Ticks
    Stem=$stem;Attempts=$attempts;State='attached';Next=$null;Cause=$null;Count=$n;Phase=$null
  }
  $task.Phase=Get-RefugePhase $task
  if (!(Get-RefugeHold $task) -and !$proc.HasExited) {return $task}
}
function Get-RefugeView($Task) {
  [pscustomobject]@{lane=$Task.Lane;owner=$Task.Process.Id;started=$Task.Process.StartTime.ToString('o');
    state=$Task.State;phase=$Task.Phase;closed=$Task.Count;limit=$Task.Order.Count
    nextMap=$Task.Order[$Task.Count];attempts=$Task.Attempts;cause=$Task.Cause}
}
function Write-RefugeEvent($Data) {
  Add-Content -LiteralPath $journal -Encoding utf8 -Value (@{at=(Get-Date).ToString('o');record=$Data} | ConvertTo-Json -Depth 4 -Compress)
}
function Test-RefugeFree($Task) {
  if (!$Task.Process.HasExited -or (Get-RefugeHold $Task)) {return $false}
  if ($env:NODE_OPTIONS -or $env:NODE_PATH -or (Get-Process -Id $Task.Process.Id -ErrorAction SilentlyContinue)) {return $false}
  if ([IO.DriveInfo]::new([IO.Path]::GetPathRoot($Task.Dir)).AvailableFreeSpace -lt 5GB) {return $false}
  if (@(Get-RefugeLocks $Task.Lane).Count) {return $false}
  $scriptPattern=[regex]::Escape($Task.Arguments[2].Split('/')[-1])+'\b'
  foreach ($proc in Get-CimInstance Win32_Process -Filter "Name='node.exe'") {
    if (!$proc.CommandLine -or $proc.CommandLine -match $scriptPattern) {return $false}
  }
  foreach ($name in @($Task.Lane)+$Task.Sources) {if (!(Test-RefugePlan $name)) {return $false}}
  if (!(Test-RefugeCode (@($Task.Lane)+$Task.Sources))) {return $false}
  if ((Test-Path -LiteralPath (Join-Path $Task.Dir 'summary.json')) -or
      (Get-RefugeCount $Task.Dir) -ne $Task.Count -or ((Get-RefugePins) -join ' ') -cne $pins) {return $false}
  return $true
}
function Invoke-RefugeRetry($Task) {
  # Any failed proof, ambiguous result, exception or new hold ends recovery.
  $Task.State='review'
  $Task.Phase='exited'
  if ($Mode -ne 'Follow' -or !$Task.Count -or $Task.Count -ge $Task.Order.Count -or
      $Task.Attempts -ge 2 -or !(Test-RefugeFree $Task)) {return}
  $tag='ch-'+$Task.Lane+'-'+(Get-Date -Format 'yyyyMMddHHmmssfff')
  $proof=Join-Path $watch "$tag.verify"
  $parameters=@($Task.Lane,$Task.Key,$Task.Count,$Task.Plan)
  Push-Location -LiteralPath $project
  try {
    $preflight | & $nodePath --import $cache --input-type=module - @parameters 1> $proof 2> "$proof.err"
    $result=$LASTEXITCODE
  } finally {Pop-Location}
  if ($result -ne 0 -or (Get-Item -LiteralPath "$proof.err").Length -or
      (Get-Content -LiteralPath $proof -Tail 1) -cne ('verified '+($parameters -join ' ')) -or !(Test-RefugeFree $Task)) {return}
  # Consume a persistent slot before launch. A new observer cannot reset it.
  $Task.Attempts++
  $slot=$Task.Stem+'-'+$Task.Attempts+'.json'
  $writer=[System.IO.StreamWriter]::new([IO.File]::Open($slot,'CreateNew','Write','None'))
  try {$writer.WriteLine((@{lane=$Task.Lane;previous=$Task.Process.Id;cause=$Task.Cause;proof=$proof} | ConvertTo-Json -Compress))}
  finally {$writer.Dispose()}
  if (Get-RefugeHold $Task) {return}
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
  Write-RefugeEvent @{lane=$Task.Lane;owner=$child.Id;state='retry';cause=$Task.Cause;proof=$proof}
}
function Update-RefugeObserver($Task) {
  if (Get-RefugeHold $Task) {
    $Task.State='held'
    Write-RefugeEvent (Get-RefugeView $Task)
    return
  }
  $count=Get-RefugeCount $Task.Dir
  if ($count -lt $Task.Count) {throw 'Missing commits since attachment'}
  if ($Task.State -eq 'backoff' -and $count -ne $Task.Count) {throw 'Another writer advanced the run'}
  $Task.Count=$count
  if (!$Task.Process.HasExited) {
    $Task.Phase=Get-RefugePhase $Task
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
    $Task.Cause=Get-RefugeRetryCause $true $code $body $Task.Attempts
    $done=Test-Path -LiteralPath (Join-Path $Task.Dir 'summary.json') -PathType Leaf
    if ($code -eq 0) {
      $Task.State=if ($done -and $Task.Count -eq $Task.Order.Count) {'completed'} else {'ended'}
    }
    elseif ($Task.Cause -and !$done -and $Task.Count -gt 0 -and $Task.Count -lt $Task.Order.Count) {
      $Task.State='backoff'
      $Task.Next=(Get-Date).AddMinutes(@(2,10)[$Task.Attempts])
    }
    Write-RefugeEvent @{task=(Get-RefugeView $Task);code=$code;log=$Task.Log;next=$Task.Next}
  }
  if ($Task.State -ne 'backoff') {return}
  if (Get-RefugeHold $Task) {$Task.State='review'}
  elseif ((Get-Date) -lt $Task.Next) {return}
  elseif ((Get-RefugePhase $Task) -eq 'waiting') {
    if ($Task.Phase -eq 'waiting') {return}
    $Task.Phase='waiting'
  }
  else {Invoke-RefugeRetry $Task}
  Write-RefugeEvent (Get-RefugeView $Task)
}

if ($env:NODE_OPTIONS -or $env:NODE_PATH) {throw 'Unexpected Node environment'}
if ($Mode -eq 'Test') {
  & (Join-Path $project 'tests/mistvale-evolution-inlet-refuge-watch.test.ps1')
  return
}
if (!(Test-RefugeCode $manifest.Keys)) {throw 'Worker revision changed'}
$nodes=@(Get-CimInstance Win32_Process -Filter "Name='node.exe'")
$tasks=@(foreach ($lane in $lanes) {Get-RefugeObserver $lane $nodes})
if ($Mode -eq 'Status') {
  foreach ($task in $tasks) {Get-RefugeView $task}
  return
}
if (!$tasks.Count) {throw 'No matching live SEARCH jobs'}
$null=[IO.Directory]::CreateDirectory($watch)
if ((Get-Item -LiteralPath $watch).LinkType) {throw 'Invalid monitor root'}
$guard=[IO.File]::Open((Join-Path $watch 'watch.lock'),'OpenOrCreate','ReadWrite','None')
try {
  $journal=Join-Path $watch ('events-'+$PID+'.jsonl')
  $pins=(Get-RefugePins) -join ' '
  Write-RefugeEvent @{observer=$PID;lanes=$tasks.Lane}
  foreach ($task in $tasks) {Write-RefugeEvent (Get-RefugeView $task)}
  while (!(Test-Path -LiteralPath (Join-Path $watch 'STOP'))) {
    $active=@($tasks | Where-Object {$_.State -in @('attached','backoff')})
    if (!$active.Count) {break}
    foreach ($task in $active) {
      try {Update-RefugeObserver $task}
      catch {
        $task.State='review'
        Write-RefugeEvent @{lane=$task.Lane;state='review';warning=$_.Exception.Message}
      }
    }
    Start-Sleep -Seconds 60
  }
} finally {$guard.Dispose()}

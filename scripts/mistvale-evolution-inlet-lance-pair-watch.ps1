# Existing SEARCH workers only. A held Windows process handle, not
# a lock, an observation timeout or output age, determines process exit.
[CmdletBinding()]
param([ValidateSet('Status','Follow','Test')][string]$Mode='Status')
$ErrorActionPreference='Stop'
$project=Split-Path -Parent $PSScriptRoot
$inlet=Join-Path $project 'training/mistvale/evolution/inlet'
$watch=Join-Path $inlet 'lance-pair-watch'
$nodePath=(Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
$cache='./scripts/mistvale-evolution-input-cache.mjs'

$lanes=@('lance-control','lance-pair-direct','lance-fork')
$parents=@{'lance-control'='ladder-loop';'lance-pair-direct'='lance-control';'lance-fork'='lance-pair-direct'}
$manifest=@{
  'lance-control'=@('42e5261893ea81b5d99c5f571e2218cdfb11cf3679c895cc48438a98841dee1b', '8b9c2c1648474686169022e0f2218c64e9f6a1fd21ee72713dc9917641b750fc')
  'lance-pair-direct'=@('c41288cbda211f22db598be7dc14fb7aacf40cc0f19b23fac69f800c79afb00c', '7b8d5568e7a3216d86cea09cde4da5c6753a1ef771c3d8d190ea87b0b6ae604d')
  'lance-fork'=@('7a9843c9d1a118d7a9c4d93c34ac6667843806dba71f1fbabce8e9f8523f5449', 'b05cff6492c99df05aa9ba28ad66f1498f920caa18b0b5e63b3d0fd19acfffe6')
  'ladder-loop'=@('293200d1abd10f4ee89555a86d13a49aafd805aca3e5d32193b8d3242cc72d80', 'aad273248d681dde575b02739f1ccb71f31fce3d104e7a61dba9d4ab7886793f')
  'rung-loop'=@('06272e6f8e0d5918be4f4e5cc5b113fbe22b6f9f3faafbefebfbc72850974823', 'b0b94d2f0e1b5a3b07515feea814a979eb7dd66d8863e69dfa637f6921bfd7b6')
  'lance-market-loop'=@('7916daca65034de61ae999194b2f7776bd347cdd0c48f8859ab65e62b5fd1a79', '26c021d913adef10fe3b9ba372e6022fb6028ffca96d662d8ce6c377f9b5f2c4')
  'lance-pair-study'=@('51cdac6156a8d1f790e0eac150035d2cfc4c02005e46ee04d0ffadaf257c9207', 'bf6cf2a7ca3d18eba78b6b552a85d8b92969f2b78edfb6df18f208c6b425b486')
  'lance-pool-study'=@('3a88613a345a24b5a921db8e56b38aa557c70bb2744f8f1f89f8063c0f625f1a', '4303ed0202b87b582823cd6edfe1cb16fd6b68db20cd07101edeacaa921fd641')
}
$deps=@{
  'lance-control'=@('ladder-loop','rung-loop')
  'lance-pair-direct'=@('ladder-loop','rung-loop','lance-control','lance-market-loop','lance-pair-study','lance-pool-study')
  'lance-fork'=@('ladder-loop','rung-loop','lance-control','lance-market-loop','lance-pair-study','lance-pool-study','lance-pair-direct')
}
# Only a confirmed, recoverable exit runs prove(). Status hashes source text.
$preflight=@'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {join,dirname,basename} from 'node:path'
import {readFileSync,readdirSync,lstatSync,existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
const eq=assert.deepEqual
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
function get(dir,name){
  const path=join(dir,name+'.json')
  assert.ok(lstatSync(dir).isDirectory()&&lstatSync(path).isFile())
  return JSON.parse(readFileSync(path))
}
const lanes=['lance-control','lance-pair-direct','lance-fork']
const start=37,end=360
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
  if(lane!=='ladder-loop')names.sort()
  return digest(names.map(name=>texts.get(name)))
}
function layout(lane,key,n,p,files){
  assert.ok(lanes.includes(lane)&&Number.isSafeInteger(n)&&start<n&&n<end)
  eq([p.revision,p.split,p.start,p.limit],[key,'search',start,end])
  eq(files.filter(f=>/^closed-/i.test(f)).sort(),Array.from({length:n-start},(_,k)=>'closed-'+(start+k)+'.json').sort())
  for(const f of files){
    if(f==='plan.json'||f.startsWith('closed-'))continue
    const match=/^map-([1-9]\d*)$/.exec(f)
    assert.ok(match&&+match[1]>=start&&+match[1]<=n,'Unexpected file '+f)
  }
}
function prefix(p,n,read){
  let chain=digest(p),state
  for(let j=start;j<n;j++){
    const s=read('closed-'+j)
    eq([s.chain,s.j],[chain,j])
    chain=digest(s)
    state=s.state
  }
  return {chain,state}
}
function ticket(lane,t,n,last,up){
  eq([t.j,t.m,t.chain],[n,up.m,last.chain])
  if(lane===lanes[0])eq(t.parent,up.link)
  else{
    assert.ok(t.m.config.townLimits?.actions)
    assert.match(last.state,/^[0-9a-f]{64}$/)
    if(lane===lanes[1])eq([t.stamp,t.prior],[up.link,last.state])
    else eq([t.up,t.state],[up.link,last.state])
  }
}
function inspect(root,lane,key,n,hash){
  const home=dirname(dirname(root))
  const input=name=>join(home,name,revision(name))
  const parent=lane===lanes[0]?'ladder-loop':lanes[lanes.indexOf(lane)-1]
  const prev=input(parent)
  const p=get(root,'plan'),files=readdirSync(root)
  eq(createHash('sha256').update(readFileSync(join(root,'plan.json'))).digest('hex'),hash)
  eq(lane===lanes[1]?p.control:p.parent,digest(get(prev,'plan')))
  layout(lane,key,n,p,files)
  const last=prefix(p,n,k=>get(root,k))
  const pending=join(root,'map-'+n)
  // Never guess which adaptive branch is safe to resume. The only
  // uncommitted file allowed is the immutable, pre-decision ticket.
  const fp=[]
  for(const f of files.filter(f=>f.startsWith('map-')).sort()){
    const d=join(root,f)
    assert.ok(lstatSync(d).isDirectory())
    const names=readdirSync(d).sort()
    if(d===pending)eq(names,['ticket.json'])
    for(const name of names){
      const path=join(d,name)
      if(name==='games'){
        assert.ok(lstatSync(path).isDirectory())
        for(const g of readdirSync(path).sort()){
          const q=join(path,g)
          assert.ok(/^\d+-(all|[0-3])-[\w-]+\.json\.gz$/.test(g)&&lstatSync(q).isFile())
          fp.push([f,g,createHash('sha256').update(readFileSync(q)).digest('hex')])
        }
      }else{
        assert.ok(/^(ticket|rows|model|seat-[0-3])\.json$/.test(name)&&lstatSync(path).isFile())
        fp.push([f,name,createHash('sha256').update(readFileSync(path)).digest('hex')])
      }
    }
  }
  const upstream=get(prev,'closed-'+n)
  eq([upstream.j,upstream.chain],[n,digest(get(prev,'closed-'+(n-1)))])
  const ladder=input('ladder-loop'),board=get(join(ladder,'map-'+n),'ticket')
  const s=get(ladder,'closed-'+n)
  eq([s.j,s.chain,s.ticket,board.j,board.chain,s.source],
    [n,digest(get(ladder,'closed-'+(n-1))),digest(board),n,s.chain,board.source])
  const up={link:digest(upstream),m:board.m}
  if(existsSync(pending))ticket(lane,get(pending,'ticket'),n,last,up)
  return {last,up,fp:digest(fp)}
}
async function prove(lane,key,count,hash){
  setPriority(0,constants.priority.PRIORITY_LOW)
  assert.ok(lanes.includes(lane)&&/^[a-f0-9]{64}$/.test(key)&&/^[a-f0-9]{64}$/.test(hash))
  eq(revision(lane),key)
  const n=Number(count),home=join(process.cwd(),'training/mistvale/evolution/inlet')
  const root=join(home,lane,key),before=inspect(root,lane,key,n,hash)
  // Each verifier uses an exclusive original map bound. Prove every
  // ancestor up to and including the next input before the failed lane.
  for(const name of lanes.slice(0,lanes.indexOf(lane)+1)){
    const worker=await import('./scripts/mistvale-evolution-inlet-'+name+'.mjs')
    eq(worker.root,join(home,name,revision(name)))
    await worker.run('verify',name===lane?n:n+1)
    if(name===lanes[0]){
      const ladder=join(home,'ladder-loop',revision('ladder-loop'))
      const {m}=worker.input(n,digest(get(ladder,'closed-'+(n-1))),get(ladder,'closed-'+n),get(join(ladder,'map-'+n),'ticket'))
      eq(m,before.up.m)
    }
  }
  eq(inspect(root,lane,key,n,hash),before)
  console.log(['verified',lane,key,count,hash].join(' '))
}
if(process.argv.length>2)await prove(...process.argv.slice(2))
'@

function Get-LancePairRetryCause([bool]$Ended,[int]$Code,[string]$Body,[int]$Attempts) {
  if (!$Ended -or $Code -ne 1 -or $Attempts -ge 2 -or !$Body -or $Body.Length -gt 131072) {return}
  if ($Body -match 'assertion|interrupt|cancelled|aborted|ENOSPC|corrupt|SIGTERM|SIGINT|SIGBREAK|SyntaxError|TypeError|RangeError|ReferenceError|ERR_ASSERTION') {return}
  if ([regex]::Matches($Body,'\b\w*Error:').Count -ne 1) {return}
  if ($Body -cnotmatch '(?m)^Error: (EBUSY|EAGAIN|EMFILE|ENFILE|ETIMEDOUT):') {return}
  $cause=$Matches[1]
  if ([regex]::Matches($Body,"(?m)^\s*code: '[A-Z_]+',?\s*$").Count -eq 1 -and
      $Body.Contains("code: '$cause'") -and $Body -cmatch '(?m)^\s+at .*mistvale-.*\.mjs:\d+') {return $cause}
}
function Get-LancePairArguments($Lane) {
  if ($Lane -cnotin $lanes) {throw 'Unknown SEARCH worker'}
  $main="scripts/mistvale-evolution-inlet-$($Lane).mjs"
  return '--import',$cache,$main,'--follow','360'
}
function Get-LancePairLocks($Lane) {
  $base=Join-Path $inlet $Lane
  foreach ($dir in Get-ChildItem -LiteralPath $base -Directory -Force) {
    if ($dir.LinkType) {throw 'Unexpected link'}
    $path=$dir.FullName
    $file=Join-Path $path 'trainer.pid'
    if (!(Test-Path -LiteralPath $file)) {continue}
    if ((Get-Item -LiteralPath $file -Force).LinkType) {throw 'Lock link'}
    if ($dir.Name -cnotmatch '^[0-9a-f]{64}$') {throw 'Unexpected lock directory'}
    [pscustomobject]@{Path=$path;Key=$dir.Name;Owner=[int](Get-Content -LiteralPath $file -Raw)}
  }
}
function Get-LancePairCount($Dir) {
  [System.IO.Directory]::GetFiles($Dir,'closed-*.json').Length
}
function Test-LancePairSequence($Files) {
  if ($Files.Count -gt 323) {return $false}
  $ids=[Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
  foreach ($f in $Files) {if (!$ids.Add([IO.Path]::GetFileName($f))) {return $false}}
  for ($i=37;$i -lt (37+$Files.Count);$i++) {
    if (!$ids.Contains("closed-$i.json")) {return $false}
  }
  return $true
}
function Get-LancePairPath($Lane) {
  if (!$manifest.ContainsKey($Lane)) {throw 'Unknown SEARCH source'}
  $base=Join-Path $inlet $Lane $manifest[$Lane][0]
  return $base
}
function Get-LancePairDirs($Lane) {
  $base=Join-Path $inlet $Lane
  $dir=Get-LancePairPath $Lane
  while ($dir -ne $base) {
    $dir
    $dir=Split-Path -Parent $dir
  }
  $base
}
function Test-LancePairPlan($Lane) {
  $plan=Join-Path (Get-LancePairPath $Lane) 'plan.json'
  foreach ($file in @($inlet,$plan)+@(Get-LancePairDirs $Lane)) {
    if ((Get-Item -LiteralPath $file -Force).LinkType) {return $false}
  }
  (Get-LancePairHash $plan) -ceq $manifest[$Lane][1]
}
function Get-LancePairStage($Task) {
  $i=$Task.Count
  if ($i -lt 0 -or $i -gt $Task.Limit) {throw 'Invalid LancePair progress'}
  if ($i -eq $Task.Limit) {return 'finish'}
  return 'forward'
}
function Get-LancePairPhase($Task) {
  if ((Get-LancePairStage $Task) -eq 'finish') {return 'finishing'}
  $j=37+$Task.Count
  $parent=Get-LancePairPath $parents[$Task.Lane]
  if (!(Test-Path -LiteralPath (Join-Path $parent "closed-$j.json") -PathType Leaf)) {return 'waiting'}
  return 'running'
}
function Get-LancePairHold($Task) {
  foreach ($dir in @($watch,$inlet)+$Task.Dirs) {
    foreach ($flag in @('STOP','pause')) {
      if (Test-Path -LiteralPath (Join-Path $dir $flag)) {return $true}
    }
  }
  return $false
}
function Get-LancePairHash($File) {
  (Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash.ToLowerInvariant()
}
function Test-LancePairCode($Names) {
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
function Get-LancePairPins {
  foreach ($file in @($nodePath,$PSCommandPath,(Join-Path $project $cache),
    (Join-Path $PSScriptRoot 'train-mistvale-v13-auto.mjs'))) {Get-LancePairHash $file}
  # The workers' revision keys hash JS imports under scripts. The engine
  # modules in games/mistvale are loaded separately.
  $engine=Join-Path $project 'games/mistvale'
  foreach ($file in Get-ChildItem -LiteralPath $engine -File -Filter '*.js' | Sort-Object Name) {
    if ($file.Name -notin @('game.js','v13-auto-weights.js')) {
      $file.Name; Get-LancePairHash $file.FullName
    }
  }
}
function Get-LancePairObserver($Lane,$Nodes) {
  $argv=@(Get-LancePairArguments $Lane)
  $locks=@(Get-LancePairLocks $Lane)
  if ($locks.Count -ne 1) {return}
  $primary=$locks[0]
  if ($primary.Path -cne (Get-LancePairPath $Lane) -or !(Test-LancePairPlan $Lane)) {return}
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
  $folder=$Lane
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
  $dirs=@(Get-LancePairDirs $Lane)
  $sources=$deps[$Lane]
  foreach ($name in $sources) {
    if (!(Test-LancePairPlan $name)) {return}
    $dirs+=@(Get-LancePairDirs $name)
  }
  if ($meta.start -ne 37 -or $meta.limit -ne 360) {return}
  $key=$primary.Key
  $stem=Join-Path $watch "$Lane-$key"
  $attempts=if (Test-Path -LiteralPath "$stem-2.json") {2} elseif (Test-Path -LiteralPath "$stem-1.json") {1} else {0}
  $files=[IO.Directory]::GetFiles($primary.Path,'closed-*.json')
  if (!(Test-LancePairSequence $files)) {return}
  $n=$files.Length
  $task=[pscustomobject]@{
    Lane=$Lane;Dir=$primary.Path;Dirs=$dirs;Sources=$sources;Key=$key;Limit=323;Plan=$manifest[$Lane][1]
    Arguments=$argv;Process=$proc;Log=$logs[0].FullName;Created=$logs[0].CreationTimeUtc.Ticks
    Stem=$stem;Attempts=$attempts;State='attached';Next=$null;Cause=$null;Count=$n;Phase=$null
  }
  $task.Phase=Get-LancePairPhase $task
  if (!(Get-LancePairHold $task) -and !$proc.HasExited) {return $task}
}
function Get-LancePairView($Task) {
  [pscustomobject]@{lane=$Task.Lane;owner=$Task.Process.Id;started=$Task.Process.StartTime.ToString('o')
    state=$Task.State;phase=$Task.Phase;closed=$Task.Count;limit=$Task.Limit
    stage=(Get-LancePairStage $Task);map=$(if ($Task.Count -lt $Task.Limit) {37+$Task.Count});attempts=$Task.Attempts;cause=$Task.Cause}
}
function Write-LancePairEvent($Data) {
  Add-Content -LiteralPath $journal -Encoding utf8 -Value (@{at=(Get-Date).ToString('o');record=$Data} | ConvertTo-Json -Depth 4 -Compress)
}
function Test-LancePairFree($Task) {
  if (!$Task.Process.HasExited -or (Get-LancePairHold $Task)) {return $false}
  if ($env:NODE_OPTIONS -or $env:NODE_PATH -or (Get-Process -Id $Task.Process.Id -ErrorAction SilentlyContinue)) {return $false}
  if ([IO.DriveInfo]::new([IO.Path]::GetPathRoot($Task.Dir)).AvailableFreeSpace -lt 5GB) {return $false}
  if (@(Get-LancePairLocks $Task.Lane).Count) {return $false}
  $scriptPattern=[regex]::Escape($Task.Arguments[2].Split('/')[-1])+'\b'
  foreach ($proc in Get-CimInstance Win32_Process -Filter "Name='node.exe'") {
    if (!$proc.CommandLine -or $proc.CommandLine -match $scriptPattern) {return $false}
  }
  foreach ($name in @($Task.Lane)+$Task.Sources) {if (!(Test-LancePairPlan $name)) {return $false}}
  if (!(Test-LancePairCode (@($Task.Lane)+$Task.Sources))) {return $false}
  if ((Test-Path -LiteralPath (Join-Path $Task.Dir 'summary.json')) -or
      (Get-LancePairCount $Task.Dir) -ne $Task.Count -or ((Get-LancePairPins) -join ' ') -cne $pins) {return $false}
  return $true
}
function Invoke-LancePairRetry($Task) {
  # Any failed proof, ambiguous result, exception or new hold ends recovery.
  $Task.State='review'
  $Task.Phase='exited'
  if ($Mode -ne 'Follow' -or !$Task.Count -or $Task.Count -ge $Task.Limit -or
      $Task.Attempts -ge 2 -or !(Test-LancePairFree $Task)) {return}
  $tag='ch-'+$Task.Lane+'-'+(Get-Date -Format 'yyyyMMddHHmmssfff')
  $proof=Join-Path $watch "$tag.verify"
  $parameters=@($Task.Lane,$Task.Key,(37+$Task.Count),$Task.Plan)
  Push-Location -LiteralPath $project
  try {
    $preflight | & $nodePath --import $cache --input-type=module - @parameters 1> $proof 2> "$proof.err"
    $result=$LASTEXITCODE
  } finally {Pop-Location}
  if ($result -ne 0 -or (Get-Item -LiteralPath "$proof.err").Length -or
      (Get-Content -LiteralPath $proof -Tail 1) -cne ('verified '+($parameters -join ' ')) -or !(Test-LancePairFree $Task)) {return}
  # Consume a persistent slot before launch. A new observer cannot reset it.
  $Task.Attempts++
  $slot=$Task.Stem+'-'+$Task.Attempts+'.json'
  $writer=[System.IO.StreamWriter]::new([IO.File]::Open($slot,'CreateNew','Write','None'))
  try {$writer.WriteLine((@{lane=$Task.Lane;previous=$Task.Process.Id;cause=$Task.Cause;proof=$proof} | ConvertTo-Json -Compress))}
  finally {$writer.Dispose()}
  if (Get-LancePairHold $Task) {return}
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
  Write-LancePairEvent @{lane=$Task.Lane;owner=$child.Id;state='retry';cause=$Task.Cause;proof=$proof}
}
function Update-LancePairObserver($Task) {
  if (Get-LancePairHold $Task) {
    $Task.State='held'
    Write-LancePairEvent (Get-LancePairView $Task)
    return
  }
  $count=Get-LancePairCount $Task.Dir
  if ($count -lt $Task.Count) {throw 'Missing commits since attachment'}
  if ($Task.State -eq 'backoff' -and $count -ne $Task.Count) {throw 'Another writer advanced the run'}
  $Task.Count=$count
  if (!$Task.Process.HasExited) {
    $Task.Phase=Get-LancePairPhase $Task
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
    $Task.Cause=Get-LancePairRetryCause $true $code $body $Task.Attempts
    $done=Test-Path -LiteralPath (Join-Path $Task.Dir 'summary.json') -PathType Leaf
    if ($code -eq 0) {
      $Task.State=if ($done -and $Task.Count -eq $Task.Limit) {'completed'} else {'ended'}
    }
    elseif ($Task.Cause -and !$done -and $Task.Count -gt 0 -and $Task.Count -lt $Task.Limit) {
      $Task.State='backoff'
      $Task.Next=(Get-Date).AddMinutes(@(2,10)[$Task.Attempts])
    }
    Write-LancePairEvent @{task=(Get-LancePairView $Task);code=$code;log=$Task.Log;next=$Task.Next}
  }
  if ($Task.State -ne 'backoff') {return}
  if (Get-LancePairHold $Task) {$Task.State='review'}
  elseif ((Get-Date) -lt $Task.Next) {return}
  elseif ((Get-LancePairPhase $Task) -ne 'running') {
    $phase=Get-LancePairPhase $Task
    if ($phase -eq $Task.Phase) {return}
    $Task.Phase=$phase
  }
  else {Invoke-LancePairRetry $Task}
  Write-LancePairEvent (Get-LancePairView $Task)
}

if ($env:NODE_OPTIONS -or $env:NODE_PATH) {throw 'Unexpected Node environment'}
if ($Mode -eq 'Test') {
  & (Join-Path $project 'tests/mistvale-evolution-inlet-lance-pair-watch.test.ps1')
  return
}
if (!(Test-LancePairCode $manifest.Keys)) {throw 'Worker revision changed'}
$nodes=@(Get-CimInstance Win32_Process -Filter "Name='node.exe'")
$tasks=@(foreach ($lane in $lanes) {Get-LancePairObserver $lane $nodes})
if ($Mode -eq 'Status') {
  foreach ($task in $tasks) {Get-LancePairView $task}
  return
}
if (!$tasks.Count) {throw 'No matching live SEARCH jobs'}
$null=[IO.Directory]::CreateDirectory($watch)
if ((Get-Item -LiteralPath $watch).LinkType) {throw 'Invalid monitor root'}
$guard=[IO.File]::Open((Join-Path $watch 'watch.lock'),'OpenOrCreate','ReadWrite','None')
try {
  $journal=Join-Path $watch ('events-'+$PID+'.jsonl')
  $pins=(Get-LancePairPins) -join ' '
  Write-LancePairEvent @{observer=$PID;lanes=$tasks.Lane}
  foreach ($task in $tasks) {Write-LancePairEvent (Get-LancePairView $task)}
  while (!(Test-Path -LiteralPath (Join-Path $watch 'STOP'))) {
    $active=@($tasks | Where-Object {$_.State -in @('attached','backoff')})
    if (!$active.Count) {break}
    foreach ($task in $active) {
      try {Update-LancePairObserver $task}
      catch {
        $task.State='review'
        Write-LancePairEvent @{lane=$task.Lane;state='review';warning=$_.Exception.Message}
      }
    }
    Start-Sleep -Seconds 60
  }
} finally {$guard.Dispose()}

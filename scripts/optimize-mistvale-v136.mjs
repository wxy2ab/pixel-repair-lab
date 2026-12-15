// Continue a verified sequence, one completed search pass per checkpoint.
//   node scripts/optimize-mistvale-v136.mjs camp --passes 6 --workers 6 --tries 6 --patience 2 --archive --write
// Run the same command with --verify for read-only verification. Patience
// counts consecutive rounds with no strict per-game gain. Zero disables it.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {existsSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {path,read,json,lines,reference,digest,opp,schedule} from './arena-mistvale-v136.mjs'
import {sha,src} from './mistvale-parallel.mjs'

const file=name=>new URL('./'+name,import.meta.url)
const search=file('search-mistvale-v136.mjs'),replay=file('replay-mistvale-v136.mjs')
const fingerprint=()=>sha(src(search)+digest('column')+src(file('mistvale-v136-forks.mjs')))
const validSets=['camp','league','advanced','dev']
export function options([set,...args]){
  assert.ok(validSets.includes(set),'Expected an optimization panel: '+validSets.join(', '))
  const settings={set,passes:2,workers:4,tries:6,patience:2,archive:false,write:false}
  const seen=new Set()
  while(args.length){
    const flag=args.shift()
    assert.ok(!seen.has(flag),'Duplicate option '+flag)
    seen.add(flag)
    if(flag==='--archive')settings.archive=true
    else if(flag==='--write')settings.write=true
    else if(flag!=='--verify'){
      assert.ok(['--passes','--workers','--tries','--patience'].includes(flag),'Unknown option '+flag)
      const key=flag.slice(2),value=args.shift()
      assert.ok(/^\d+$/.test(value)&&Number.isSafeInteger(+value)&&+value>=(key==='patience'?0:1),
        'Invalid '+flag)
      settings[key]=+value
    }
  }
  assert.ok(settings.workers<=16&&settings.tries<=8,'At most 16 workers and 8 tries')
  assert.ok(settings.write!==seen.has('--verify'),'Specify exactly one of --write and --verify')
  return settings
}

function invoke(script,args){
  const child=spawnSync(process.execPath,['--import',file('mistvale-v13-fast.mjs').href,
    fileURLToPath(script),...args.map(String)],{stdio:'inherit',windowsHide:true})
  if(child.error)throw child.error
  assert.equal(child.status,0,'Failed '+fileURLToPath(script)+' '+args.join(' '))
}

// Require both files before accepting a pass. Refuse partial files or
// holes, including a future pass left behind by a different sequence.
export function inventory(set,searchNames,replayNames){
  const collect=(files,ext)=>{
    const halves=new Map()
    for(const f of files){
      if(!f.startsWith(set+'-'))continue
      const suffix=f.endsWith(ext)?ext:f.endsWith('.json')?'.json':null
      if(!suffix)continue
      const raw=f.slice(set.length+1,-suffix.length)
      assert.ok(/^[1-9]\d*$/.test(raw)&&Number.isSafeInteger(+raw),'Unexpected pass '+f)
      halves.set(+raw,(halves.get(+raw)??0)+(suffix===ext?1:2))
    }
    for(const [pass,bits] of halves)assert.equal(bits,3,'Incomplete '+set+' pass '+pass+' ('+ext+')')
    return new Set(halves.keys())
  }
  const done=collect(searchNames,'.jsonl'),archives=collect(replayNames,'.jsonl.gz')
  for(let pass=1;pass<=done.size;pass++)assert.ok(done.has(pass),'Missing pass '+pass)
  for(const pass of archives)assert.ok(done.has(pass),'Archive without search '+pass)
  return {completed:done.size,archives}
}

const names=dir=>existsSync(path(dir))?readdirSync(path(dir)):[]
function disk({set,workers}){
  const base=reference(set),expected=fingerprint()
  const panel=json(base),initial=read(base),jobs=schedule(set)
  assert.equal(panel.id,base)
  assert.equal(panel.rival,opp(set))
  assert.equal(panel.digest,digest('base'),'Baseline policy changed')
  assert.equal(panel.sha,sha(lines(initial)),'Baseline data changed')
  assert.equal(panel.games,jobs.length)
  assert.equal(initial.length,jobs.length)
  for(const [j,{i,config,seat}] of initial.entries())assert.deepEqual({i,config,seat},jobs[j])
  return {
    inventory:()=>inventory(set,names('search/'),names('replays/')),
    run(pass,tries){
      assert.equal(fingerprint(),expected,'Search policy changed while optimizing')
      assert.equal(sha(src(path(base+'.jsonl'))),panel.sha,'Baseline changed while optimizing')
      invoke(search,[set,pass,workers,tries,'--write'])
    },
    load(pass,existing){
      const key='search/'+set+'-'+pass,meta=json(key),rows=read(key)
      assert.equal(meta.set,set)
      assert.equal(meta.pass,pass)
      assert.equal(meta.games,jobs.length)
      assert.equal(rows.length,jobs.length)
      assert.equal(meta.digest,expected,'Search policy changed for '+key)
      assert.equal(meta.base,panel.sha,'Baseline mismatch for '+key)
      assert.equal(meta.sha,sha(lines(rows)),'Pass fingerprint mismatch for '+key)
      assert.ok(Number.isSafeInteger(meta.tries)&&meta.tries>=1&&meta.tries<=8)
      // The original summary verifier checks the parent, accepted edits,
      // inherited history, retained wins and exact labels of every game.
      if(existing)invoke(search,[set,pass,workers,meta.tries,'--summary','--verify'])
      return rows
    },
    archive(pass,existing){
      invoke(replay,[set,pass,workers,...(existing?['--summary','--verify']:['--write'])])
    },
    log:console.log
  }
}

export function gains(rows,previous){
  if(previous)assert.equal(previous.length,rows.length)
  let improved=0
  for(const [j,t] of rows.entries()){
    const prior=previous?.[j]
    if(prior){
      assert.equal(t.initialHash,prior.initialHash)
      assert.equal(t.baseline,prior.baseline)
    }
    const before=prior?.score??t.baseline
    assert.ok(Number.isFinite(t.score)&&Number.isFinite(before)&&t.score>=before,'Score regression at game '+j)
    if(t.score>before)improved++
    else assert.equal(t.hash,prior?.hash??t.initialHash,'Route changed without improving at game '+j)
  }
  return improved
}

export function optimize(options,io=disk(options)){
  const {set,passes,patience,write,tries,archive}=options
  const {completed}=io.inventory()
  const progress=[]
  let previous,stale=0
  for(let pass=1;pass<=passes;pass++){
    const existing=pass<=completed
    if(!existing){
      if(patience&&stale>=patience)break
      assert.ok(write,'Missing search pass '+pass+' in read-only mode')
      assert.equal(io.inventory().completed,pass-1,'Pass already exists, restart to verify it')
      io.run(pass,tries)
    }
    const rows=io.load(pass,existing)
    const improved=gains(rows,previous)
    stale=improved?0:stale+1
    progress.push({pass,existing,improved,stale})
    previous=rows
    io.log(set,'pass',pass,existing?'verified':'completed',improved,'strict gains,',stale,'unchanged passes')
  }
  const last=progress.length
  if(archive){
    const {archives}=io.inventory()
    const existing=archives.has(last)
    assert.ok(existing||write,'Missing replay archive in read-only mode')
    io.archive(last,existing)
  }
  return {set,last,stopped:last<passes,progress}
}

if(import.meta.main){
  const {set,last,stopped}=optimize(options(process.argv.slice(2)))
  console.log(set,'through pass',last,stopped?'(patience reached)':'(target reached)')
}

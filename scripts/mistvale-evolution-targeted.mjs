// Collect the first strategy change that the fixed refit actually makes.
// No arena data, alternate action picked after the result, or trial retries.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {M,empty,score} from './mistvale-v13-auto-search.mjs'
import {digest,read,save,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {evaluate} from './mistvale-v13-auto-gate.mjs'
import {lock,runDir} from './train-mistvale-v13-auto.mjs'
import {archived,compress,packed,environment,root,version} from './mistvale-evolution-jobs.mjs'
import {history} from './mistvale-evolution-pilot.mjs'
import {strategyMenu} from './mistvale-evolution-support.mjs'
import './mistvale-evolution-limit.mjs'

const baseDir=join(root,'training/mistvale/evolution/targeted')
const old=(k,file)=>join(stagePath(runDir('main'),k),file)
const gameFile=(dir,i)=>join(dir,'games',String(i).padStart(5,'0')+'.json.gz')
const worker='evolution-targeted/'
const source=legacy=>digest([environment(legacy),version([legacy?archived('mistvale-evolution-targeted'):'mistvale-evolution-targeted.mjs',
  'mistvale-evolution-limit.mjs','mistvale-evolution-support.mjs','mistvale-parallel.mjs',
  'mistvale-v13-auto-gate.mjs'])])
const clean=x=>JSON.parse(JSON.stringify(x))
const round=x=>Math.round(x*1e7)/1e7
function validStage(stage){
  assert.ok(Number.isSafeInteger(stage)&&stage>=1&&stage<=5,'Expected stage 1..5')
}
function training(seed){
  assert.ok(Number.isSafeInteger(seed)&&seed>0&&seed<0x80000000,'Expected a training seed')
}
export function setup(stage=5){
  validStage(stage)
  const book=read(old(stage,'summary.json'))
  assert.equal(book.champion,0)
  const previous=stage===1?empty():read(old(stage-1,'model.json'))
  if(stage>1){
    const prev=read(old(stage-1,'summary.json'))
    assert.equal(prev.champion,0)
    assert.equal(prev.hashes.model,digest(previous))
    assert.equal(book.hashes.prev,digest(prev))
  }
  const warm=join(root,'training/mistvale/evolution/warmup')
  const original=read(join(warm,'model.json'))
  assert.equal(digest(original),read(join(warm,'summary.json')).hashes.model)
  assert.ok(original.heads.strategy?.trees.length)
  const weights={...empty(),stage:original.stage,heads:{strategy:original.heads.strategy},strategyLimit:1}
  const path=join(stagePath(baseDir,stage),'config.json')
  const legacy=existsSync(path)&&read(path).source===source(true)
  return {stage,source:source(legacy),search:book.hashes.search,weights,previous}
}
function opponent(v,rival,memory,previous){
  if(rival==='previous'||rival==='champion')
    return M.v1313Turn(v,{weights:rival==='previous'?previous:empty(),memory})
  assert.ok(['v1312','v1311','v1310'].includes(rival))
  return M[rival+'Turn'](v,{...M[rival+'Model'],memory})
}

export function measure(archive,{weights,previous}){
  const {config,seat,rival,i,original}=archive
  training(config.seed)
  assert.deepEqual(Object.keys(weights.heads),['strategy'])
  assert.equal(weights.strategyLimit,1)
  const game=open(config),nodes=[]
  let fork=null,at=0
  try{
    const map=M.mapOf(game.view())
    assert.equal(digest(map.tiles),archive.terrain)
    function run(ref){
      if(ref)game.restore(ref.point)
      const memories=ref?.memories??config.races.map(()=>({}))
      const hash=ref?.hash??createHash('sha256')
      const trace=ref?.trace??[]
      let turns=ref?.turns??0,attacks=ref?.attacks??0,cursor=ref?.cursor??0
      function decide(kind,plans,pick){
        if(fork||kind!=='strategy'){
          assert.equal(pick,0,'Unexpected additional intervention')
          if(!fork)at++
          return pick
        }
        const options=clean(plans.map(({name,x})=>({name,x})))
        assert.deepEqual(options,strategyMenu(options[0].x))
        assert.equal(pick,M.v13AutoPick(kind,options,weights))
        const missing=options.flatMap((_,j)=>j&&j!==pick?[j]:[])
        nodes.push({at:at++,round:game.s.round,offset:trace.length,prefix:hash.copy().digest('hex'),
          options,choice:pick,missing})
        if(pick){
          // The strategic decision happens at turn entry, before any order.
          // The old player's archived orders supply its exact continuation.
          // The other seats independently decide and maintain their memories.
          fork={point:game.snapshot(),memories:structuredClone(memories),hash:hash.copy(),
            trace:trace.slice(),turns,attacks,cursor}
        }
        return pick
      }
      const players=memories.map((memory,k)=>v=>{
        if(k!==seat)return opponent(v,rival,memory,previous)
        if(ref)return {next:()=>original[cursor][1]}
        return M.v1313Turn(v,{memory,weights,decide})
      })
      const result=play(game,players,(_,k)=>{if(k===seat)turns++},(v,k,a)=>{
        const entry=[k,v.round,a]
        trace.push(entry)
        hash.update(JSON.stringify(entry)+'\n')
        if(k===seat){
          if(ref||!fork)assert.equal(digest([v.round,a]),digest(original[cursor]),'Wrong original prefix')
          cursor++
          if(M.v1311Strike(a))attacks++
        }
      })
      const outcome={win:result.winner===seat,timeout:result.reason==='timeout',
        score:score(result,seat,map.limit),turns,attacks,rounds:result.rounds,winner:result.winner,
        reason:result.reason,hp:result.hp,losses:result.losses,hash:hash.digest('hex')}
      return {outcome,trace,result}
    }
    const candidate=run(null)
    const base=fork?run(fork):candidate
    const row=clean({i,config,seat,rival,terrain:archive.terrain,nodes,base,candidate})
    verifyTrial(row,archive,weights)
    return row
  }finally{game.dispose()}
}

function hashTrace(trace,stop=trace.length){
  const hash=createHash('sha256')
  for(let i=0;i<stop;i++)hash.update(JSON.stringify(trace[i])+'\n')
  return hash.digest('hex')
}
export function verifyTrial(row,archive,weights){
  const {i,seat,config,rival,terrain,nodes,base,candidate}=row
  training(config.seed)
  assert.deepEqual({i,seat,config,rival,terrain},{i:archive.i,seat:archive.seat,config:archive.config,
    rival:archive.rival,terrain:archive.terrain})
  assert.deepEqual(base.outcome,archive.root,'Original full game changed')
  assert.deepEqual(base.trace.filter(([k])=>k===seat).map(([,r,a])=>[r,a]),archive.original)
  for(const run of [base,candidate]){
    assert.equal(hashTrace(run.trace),run.outcome.hash)
    assert.equal(run.trace.length,run.result.commands.reduce((a,b)=>a+b,0))
    assert.equal(run.outcome.win,run.result.winner===seat)
    for(const key of ['winner','reason','rounds','hp','losses'])assert.deepEqual(run.outcome[key],run.result[key])
  }
  let last=-1
  for(const node of nodes){
    const {at,round,offset,prefix,options,choice,missing}=node
    assert.ok(at>last&&Number.isSafeInteger(offset)&&offset>=0)
    last=at
    assert.deepEqual(options,strategyMenu(options[0].x))
    assert.equal(choice,M.v13AutoPick('strategy',options,weights))
    assert.deepEqual(missing,options.flatMap((_,j)=>j&&j!==choice?[j]:[]))
    for(const run of [base,candidate]){
      assert.deepEqual(run.trace[offset].slice(0,2),[seat,round])
      assert.equal(hashTrace(run.trace,offset),prefix)
    }
    if(choice)assert.equal(node,nodes.at(-1))
  }
  if(!nodes.at(-1)?.choice)assert.deepEqual(candidate,base)
}

// A null label represents no intervention. Never use untested alternatives
// as zero-reward labels. The per-map file still contains every visited menu.
export function label(row){
  const node=row.nodes.at(-1)
  if(!node?.choice)return null
  const {at,choice,options}=node
  const {outcome:a}=row.candidate,{outcome:b}=row.base
  return {seed:row.config.seed,seat:row.seat,kind:'strategy',at,choice,naturalIndex:0,
    rooted:true,a:options[choice].x,b:options[0].x,gain:round(a.score-b.score),swing:+a.win-+b.win}
}

function filename(i){return 'search/'+String(i).padStart(5,'0')+'.json.gz'}
if(workerData?.startsWith?.(worker)){
  const {stage,key}=JSON.parse(workerData.slice(worker.length))
  const settings=setup(stage),dir=stagePath(baseDir,stage)
  assert.equal(digest(settings),key,'Changed sampler or opponent')
  await batch(new URL(import.meta.url),workerData,null,({i,origin})=>{
    const {row:archive}=packed(old(stage,filename(i)))
    assert.equal(digest(archive),origin)
    const row=measure(archive,settings),hash=digest(row)
    compress(gameFile(dir,i),{key,origin,hash,row})
    return hash
  })
}

export async function targeted({stage=5,threads=2,verify=false,jobs}={}){
  validStage(stage)
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=16,'Expected threads 1..16')
  if(jobs!=null)assert.ok(Number.isSafeInteger(jobs)&&jobs>0&&!verify,'Expected positive job count outside verification')
  const dir=stagePath(baseDir,stage),settings=setup(stage),key=digest(settings)
  const unlock=verify?()=>{}:lock(dir)
  try{
    function record(file,data,load=read,write=save){
      const path=join(dir,file)
      if(verify||existsSync(path))assert.equal(digest(load(path)),digest(data),'Changed '+file)
      else write(path,data)
    }
    record('config.json',settings)
    const rows=history(stage),waiting=[],results=[]
    assert.equal(digest(rows),settings.search)
    const inspect=({i,origin})=>{
      const t=packed(gameFile(dir,i))
      assert.equal(t.key,key)
      assert.equal(t.origin,origin)
      assert.equal(t.hash,digest(t.row))
      verifyTrial(t.row,rows[i],settings.weights)
      const {base,candidate,nodes}=t.row
      results[i]={hash:t.hash,sample:label(t.row),menus:nodes.length,
        missing:nodes.reduce((s,n)=>s+n.missing.length,0),
        pair:{seed:rows[i].config.seed,seat:rows[i].seat,base:base.outcome,candidate:candidate.outcome}}
      return t.hash
    }
    for(const [i,row] of rows.entries()){
      assert.equal(row.i,i)
      training(row.config.seed)
      const task={i,origin:digest(row)}
      if(existsSync(gameFile(dir,i)))inspect(task)
      else waiting.push(task)
    }
    if(waiting.length){
      assert.ok(!verify&&!existsSync(join(dir,'summary.json')),'Missing training trial')
      assert.equal(settings.source,source(false),'Legacy training trials are read-only')
      const work=waiting.slice(0,jobs??waiting.length)
      const hashes=await batch(new URL(import.meta.url),worker+JSON.stringify({stage,key}),work,null,threads)
      for(const [j,t] of work.entries())assert.equal(inspect(t),hashes[j])
      if(work.length<waiting.length)return {complete:false,stage,total:rows.length,done:rows.length-waiting.length+work.length}
    }
    const samples=results.flatMap(t=>t.sample?[t.sample]:[])
    const pairs=results.map(t=>t.pair)
    const summary={complete:true,stage,key,maps:rows.length,edits:samples.length,
      noEdit:rows.length-samples.length,noMenu:results.filter(t=>!t.menus).length,
      unchanged:pairs.filter(t=>t.candidate.hash===t.base.hash).length,
      menus:results.reduce((s,t)=>s+t.menus,0),missingAlternatives:results.reduce((s,t)=>s+t.missing,0),
      gate:evaluate(pairs),bySides:[2,3,4].map(n=>evaluate(pairs.filter((_,i)=>rows[i].config.sides===n))),
      hashes:{games:digest(results.map(t=>t.hash)),examples:digest(samples)}}
    record('examples.json.gz',samples,packed,compress)
    record('summary.json',summary)
    return summary
  }finally{unlock()}
}

if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{stage:{type:'string'},threads:{type:'string'},jobs:{type:'string'},verify:{type:'boolean'}}})
  const result=await targeted({stage:Number(v.stage??5),threads:Number(v.threads??2),verify:v.verify,
    jobs:v.jobs==null?undefined:Number(v.jobs)})
  console.log(JSON.stringify(result,null,2))
}

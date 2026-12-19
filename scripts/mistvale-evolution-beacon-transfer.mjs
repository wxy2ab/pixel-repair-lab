// Independent training half of the opponent transfer test. All boards are
// fixed by map order before reading any legacy episode. Run BOTH arms even
// on boards where rally never triggers. Opponents never share memory.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,packed,compress,root} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {selectPolicy} from './mistvale-evolution-campaign-gate.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {parent} from './mistvale-evolution-council-games.mjs'
import {dependencies} from './mistvale-evolution-compass-games.mjs'
import {rally} from './mistvale-evolution-compass-muster.mjs'
import {result} from './mistvale-evolution-compass-muster-games.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-v13-auto-search.mjs',
  ...[...dependencies,'compass-muster','compass-muster-games','compass-zones','council-games','routing-boards',
    'compass-games','adaptive-driver','pressure-hold','campaign-trials','campaign-gate','reactive-format']
    .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='beacon-transfer/'+revision
export const blocks=Object.freeze([12,8,9])
export const opponent='c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f'
export const home=join(root,'training/mistvale/evolution/beacon-transfer')
export function select(index,tasks){
  assert.ok(blocks.includes(index))
  const maps=Map.groupBy(tasks,t=>t.i),out=[]
  assert.equal(maps.size,36)
  for(const n of [2,3,4]){
    const ids=[...maps].filter(([,a])=>a[0].players===n).map(([i])=>i).sort((a,b)=>a-b)
    assert.equal(ids.length,12)
    for(const i of ids.slice(0,2)){
      assert.ok(i>=index*36&&i<(index+1)*36)
      const seats=maps.get(i).map(t=>t.seat).sort((a,b)=>a-b)
      assert.deepEqual(seats,Array.from({length:n},(_,j)=>j))
      assert.ok(maps.get(i).every(t=>t.players===n))
      for(const seat of seats)out.push({index,i,seat,players:n})
    }
  }
  return out.sort((a,b)=>a.i-b.i||a.seat-b.seat)
}
function controllers(){
  const {shared:policy,source}=core(),fit=frozen()
  assert.equal(digest(policy),opponent)
  return {policy,source,intent:fit.model.x,seal:fit.seal.key}
}
export function proofOf(source,t){
  const proof=source.load(t),{row,pool}=proof
  assert.equal(row.split,'search')
  assert.equal(row.rival,'v1312')
  assert.deepEqual(pool.champion,empty())
  assert.equal(row.i,t.i)
  assert.equal(row.seat,t.seat)
  assert.equal(row.config.sides,t.players)
  assert.ok(row.config.seed>0&&row.config.seed<0x80000000)
  row.rival='shared'
  return proof
}
export function setup(){
  const {source,seal}=controllers(),jobs=[],inputs=[]
  for(const index of blocks){
    const raw=trainingBoards(index,{worker:true})
    inputs.push(raw.hash)
    for(const t of select(index,raw.tasks)){
      const proof=proofOf(raw,t),{row:{config,terrain}}=proof
      jobs.push({...t,terrain,seed:config.seed,proof:digest(proof)})
    }
  }
  assert.equal(new Set(jobs.map(t=>t.seed)).size,18)
  assert.equal(new Set(jobs.map(t=>t.terrain)).size,18)
  const plan={revision,blocks,inputs,opponent,source,seal,stream:0,selection:'first two i per block and size, every seat',
    split:'search',target:['staged','rally'],jobs}
  const key=digest(plan),dir=join(home,key)
  const tasks=jobs.map(job=>({job,key:digest([key,job]),file:join(dir,'games',job.i+'-'+job.seat+'.json.gz')}))
  return {key,plan,dir,tasks}
}
export function playOne(M,{row,pool},{policy,intent},arm){
  const {config,seat}=row
  assert.ok(arm==='staged'||arm==='rally')
  assert.equal(row.split,'search')
  assert.equal(row.rival,'shared')
  assert.equal(digest(policy),opponent)
  assert.deepEqual(pool.champion,empty())
  const game=open(config)
  try{
    const combat=game.s.rng=game.s.rng>>>0
    const terrain=digest(M.mapOf(game.view()).tiles)
    assert.equal(terrain,row.terrain)
    const trace=[],events=[],moves=[],view=game.view
    game.view=()=>{const v=view();v.config.seed=0;return v}
    const players=config.races.map((_,k)=>{
      const memory={},model={memory,weights:empty()}
      if(k!==seat){
        const choose=selectPolicy({gate:true},shared(policy))
        return v=>adaptiveDriver(M,M.v1313Turn,v,model,choose)
      }
      const fallback=(v,decide=()=>0)=>adaptiveDriver(M,M.v1313Turn,v,model,decide)
      const ctx=parent({fallback,notify:t=>events.push({offset:trace.length,...t})},policy)
      return arm==='rally'?rally(M,ctx,intent,m=>moves.push(m)):staged(M,ctx,intent,'both')
    })
    const outcome=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {terrain,combat,trace,events,moves,hash:traceHash(trace),result:outcome}
  }finally{game.dispose()}
}
export function inspect({job,key},record){
  const {base,trial,link}=record,{seat,terrain,players}=job
  assert.equal(link,digest([key,base,trial]))
  assert.equal(base.combat,trial.combat)
  assert.equal(base.combat,base.combat>>>0)
  for(const data of [base,trial]){
    assert.equal(data.terrain,terrain)
    assert.equal(data.result.commands.length,players)
    let last=-1
    for(const {offset,round,action} of data.events){
      assert.ok(offset>last)
      assert.deepEqual(data.trace[offset],[seat,round,action])
      last=offset
    }
  }
  assert.equal(base.moves.length,0)
  result(base,trial,trial.moves,seat)
  if(!trial.moves.length)assert.deepEqual(base,trial)
  return {...job,link,combat:base.combat,before:terminal(base,seat),after:terminal(trial,seat),moves:trial.moves}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),weights=controllers(),sources=new Map(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,task=>{
    const {file,job,key}=task
    if(!sources.has(job.index))sources.set(job.index,trainingBoards(job.index,{worker:true}))
    const proof=proofOf(sources.get(job.index),job)
    assert.equal(job.proof,digest(proof))
    const base=playOne(M,proof,weights,'staged')
    const trial=playOne(M,proof,weights,'rally')
    const link=digest([key,base,trial]),data={base,trial,link}
    inspect(task,data)
    if(repeat)assert.equal(link,packed(file).link)
    else{assert.ok(!existsSync(file));compress(file,data)}
    return link
  })
}
export function book(db=setup()){
  const {key,dir,tasks,plan}=db
  write(dir,'plan',plan,true)
  const rows=tasks.map(t=>inspect(t,packed(t.file)))
  const summary=read(join(dir,'summary.json'))
  assert.equal(summary.key,key)
  assert.equal(summary.hash,digest(rows))
  write(dir,'rows',rows,true)
  return {rows,summary,db}
}
export async function run({threads=2,repeat=false,verify=false}={}){
  assert.ok([1,2].includes(threads))
  if(repeat)assert.doesNotMatch([...process.execArgv,process.env.NODE_OPTIONS].join(' '),/mistvale-v13-fast/)
  const db=setup(),{key,dir,tasks,plan}=db
  const sealed=verify||repeat||existsSync(join(dir,'summary.json')),release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const load=t=>inspect(t,packed(t.file))
    const todo=tasks.filter(t=>{
      if(sealed)assert.ok(existsSync(t.file))
      if(!repeat)return !existsSync(t.file)
      const r=load(t)
      return r.before.win!==r.after.win
    })
    console.log(JSON.stringify({key,dir,repeat,todo:todo.length}))
    const links=todo.length?await batch(url,tag+(repeat?'/repeat':'/play'),todo,null,threads):[]
    const rows=tasks.map(load),count=f=>rows.filter(f).length
    const summary={key,hash:digest(rows),n:rows.length,changed:count(t=>t.moves.length),
      old:count(t=>t.before.win),wins:count(t=>t.after.win),
      gained:count(t=>!t.before.win&&t.after.win),lost:count(t=>t.before.win&&!t.after.win),
      timeout:[count(t=>t.before.timeout),count(t=>t.after.timeout)]}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    if(repeat)write(dir,'verified',{hash:digest(summary),links})
    console.log(JSON.stringify(summary))
    return {dir,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},repeat:{type:'boolean'},verify:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}

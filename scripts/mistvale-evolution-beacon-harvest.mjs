// New SEARCH blocks vs Shared. All seats use the same legal order check.
// Generate a full parent before deriving interventions. Never query a
// development outcome or let the live player rank actions by later results.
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
import {parent} from './mistvale-evolution-council-games.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {files,home,validate as pivot} from './mistvale-evolution-beacon-data.mjs'
import {beacon} from './mistvale-evolution-beacon-policy.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {rules,proposal as contact,boundary} from './mistvale-evolution-circuit-games.mjs'
import {circuit} from './mistvale-evolution-circuit-policy.mjs'
import {proposal as rear,prefix} from './mistvale-evolution-compass-games.mjs'
import {compass} from './mistvale-evolution-compass-policy.mjs'
import {start,arms} from './mistvale-evolution-beacon-search.mjs'
import {frozen} from './mistvale-evolution-beacon-cycle.mjs'

const url=new URL(import.meta.url)
export const revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-v13-auto-search.mjs',
  ...[...files,'beacon-data','beacon-cycle','beacon-search','beacon-orders','routing-boards','circuit-policy',
    'compass-policy','circuit-games','campaign-trials','campaign-gate','reactive-format'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const folder=join(home,'streams',revision)
const tag='harvest/'+revision
export const opponent='c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f'
const gate=use=>({groups:{2:use,3:use,4:use},head:0,cut:0})
function context(index){
  const {shared:policy}=core(),{model,maps}=rules(index)
  assert.equal(digest(policy),opponent)
  return {policy,model,maps}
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
export function setup(index){
  assert.ok(Number.isSafeInteger(index)&&index>=14&&index<=24)
  const source=trainingBoards(index),{model,maps:prior}=context(index)
  const original=frozen(6),maps=[]
  assert.deepEqual(original.model.intent,model.intent)
  const jobs=source.tasks.map(t=>{
    const proof=proofOf(source,t),{terrain,config}=proof.row
    if(!t.seat)maps.push(terrain)
    assert.equal(terrain,maps.at(-1))
    return {...t,index,proof:digest(proof),terrain,rule:config.victory}
  })
  assert.ok(maps.every(k=>!prior.includes(k)&&!original.maps.includes(k)))
  assert.equal(new Set(maps).size,36)
  const spec={revision,index,split:'search',stream:0,source:source.hash,maps,opponent,
    model:digest(model),arms,jobs}
  const key=digest(spec),dir=join(folder,String(index))
  const tasks=jobs.map(job=>({...job,key:digest([key,job]),file:join(dir,'games',job.i+'-'+job.seat+'.json.gz')}))
  return {source,spec,dir,key,tasks}
}
function playOne(M,{row,pool},{policy,model:configModel},arm){
  const {config,seat}=row,undo=installKnownForts(M)
  assert.ok(arm==='staged'||arms.includes(arm))
  assert.equal(row.split,'search')
  assert.equal(row.rival,'shared')
  const game=open(config)
  try{
    const combat=game.s.rng=game.s.rng>>>0
    const terrain=digest(M.mapOf(game.view()).tiles)
    assert.equal(terrain,row.terrain)
    const trace=[],events=[],moves=[],view=game.view,replans=[]
    game.view=()=>{const v=view();v.config.seed=0;return v}
    const players=config.races.map((_,k)=>{
      const memory={},model={memory,weights:empty()}
      const guard=(team,start)=>checked(M,team,start,t=>replans.push({...t,seat:k,offset:trace.length}))
      if(k!==seat){
        const choose=selectPolicy({gate:true},shared(policy))
        const fallback=v=>adaptiveDriver(M,M.v1313Turn,v,model,choose)
        return guard({fallback},fallback)
      }
      const fallback=(v,decide=()=>0)=>adaptiveDriver(M,M.v1313Turn,v,model,decide)
      const ctx=parent({fallback,notify:t=>events.push({offset:trace.length,...t})},policy)
      const {intent}=configModel
      if(arm==='safer')return guard(ctx,circuit(M,ctx,configModel))
      if(arm==='march'||arm==='group')return guard(ctx,compass(M,ctx,{intent,rule:arm}))
      return guard(ctx,beacon(M,ctx,{intent,rule:gate(+(arm==='muster'))},t=>moves.push({...t,offset:trace.length})))
    })
    const result=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {terrain,combat,trace,events,moves,replans,hash:traceHash(trace),result}
  }finally{undo();game.dispose()}
}
export function discover(M,proof,base,model){
  const e=contact(M,proof,base,model),l=rear(M,proof,base)
  let d=null
  if(base.moves.length){
    assert.equal(base.moves.length,1)
    const {accepted,...p}=base.moves[0]
    assert.equal(accepted,false)
    d=p
  }
  return {muster:d,safer:e,march:l,group:l}
}
export function make(t,seatBase,decisions){
  return start({...t,results:{staged:seatBase}},decisions.muster,decisions.safer,decisions.march)
}
export function inspect(t,proof,record){
  const {i,seat,index,terrain,players}=t,{base,decisions,variants,link}=record
  assert.equal(t.proof,digest(proof))
  assert.equal(link,digest([t.key,base,decisions,variants]))
  assert.equal(base.terrain,terrain)
  assert.equal(base.hash,traceHash(base.trace))
  const prior=terminal(base,seat),results={}
  const request=make(t,prior,decisions)
  assert.deepEqual(Object.keys(variants),request?.options??[])
  for(const k of arms){
    if(!decisions[k]){results[k]=prior;continue}
    const data=variants[k]
    assert.equal(traceHash(data.trace),data.hash)
    if(k==='safer')boundary(base,data,decisions[k],seat)
    else if(k==='muster'){
      assert.deepEqual(data.moves,[{...decisions[k],accepted:true}])
      pivot(base,data,seat,decisions[k])
    }else prefix(base,data,seat,decisions[k])
    results[k]=check({proof,base},data)
  }
  const policy={i,seat,index,terrain,players,base:prior,decision:decisions.muster,alternative:results.muster}
  return {key:terrain,link,policy,request,results,repairs:[base,...Object.values(variants)].reduce((n,t)=>n+t.replans.length,0)}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),cache=new Map(),repeat=workerData.endsWith('/repeat')
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>{
    if(!cache.has(t.index))cache.set(t.index,{source:trainingBoards(t.index,{worker:true}),ctx:context(t.index)})
    const {source,ctx}=cache.get(t.index),proof=proofOf(source,t)
    const base=playOne(M,proof,ctx,'staged'),variants={}
    const decisions=discover(M,proof,base,ctx.model)
    for(const k of arms)if(decisions[k])variants[k]=playOne(M,proof,ctx,k)
    const link=digest([t.key,base,decisions,variants]),record={link,base,decisions,variants}
    inspect(t,proof,record)
    if(repeat)assert.equal(link,packed(t.file).link)
    else{assert.ok(!existsSync(t.file));compress(t.file,record)}
    return link
  })
}
export function validate(db){
  const {source,spec,dir,key,tasks}=db
  write(dir,'plan',spec,true)
  const rows=tasks.map(t=>inspect(t,proofOf(source,t),packed(t.file)))
  const summary=read(join(dir,'summary.json'))
  assert.equal(summary.key,key)
  assert.equal(summary.hash,digest(rows))
  return rows
}
export function audit(rows){
  return rows.filter(t=>Object.values(t.results).some(v=>v.win!==t.policy.base.win)||t.repairs>0).map(t=>t.link)
}
export async function run({index=14,threads=2,verify=false,repeat=false,probe=false}={}){
  if(repeat)assert.doesNotMatch([...process.execArgv,process.env.NODE_OPTIONS].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=4)
  const db=setup(index),{source,spec,dir,key,tasks}=db
  const sealed=verify||repeat||existsSync(join(dir,'summary.json')),release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',spec,sealed)
    const load=t=>inspect(t,proofOf(source,t),packed(t.file))
    const todo=tasks.filter(t=>{
      if(sealed)assert.ok(existsSync(t.file))
      return repeat?audit([load(t)]).length:!existsSync(t.file)
    })
    const work=probe?todo.slice(0,4):todo
    console.log(JSON.stringify({key,dir,index,repeat,todo:work.length}))
    const links=work.length?await batch(url,tag+(repeat?'/repeat':'/play'),work,null,threads):[]
    if(probe)return
    const rows=tasks.map(load),summary={key,hash:digest(rows),n:rows.length,
      matches:rows.reduce((n,t)=>n+1+(t.request?.options.length??0),0),
      base:rows.filter(t=>t.policy.base.win).length,repairs:rows.reduce((n,t)=>n+t.repairs,0)}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    if(repeat){
      assert.deepEqual(links,audit(rows))
      write(dir,'verified',{hash:digest(summary),links})
    }
    if(verify)assert.deepEqual(read(join(dir,'verified.json')),{hash:digest(summary),links:audit(rows)})
    console.log(JSON.stringify(summary))
    return summary
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{index:{type:'string'},threads:{type:'string'},repeat:{type:'boolean'},
    probe:{type:'boolean'},verify:{type:'boolean'}}})
  await run({...v,index:Number(v.index??14),threads:Number(v.threads??2)})
}

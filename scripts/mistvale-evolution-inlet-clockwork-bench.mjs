// Finite, one-process test. Every pass starts a new real arena. Compare
// actions, native receipts, per-command RNG, sight checks and final memory.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open,play} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {home,grid,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {fixtures} from './mistvale-evolution-inlet-junction-replay.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {controller} from './mistvale-evolution-inlet-contact-policy.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {observer,modes} from './mistvale-evolution-inlet-clockwork-view.mjs'

const output=join(home,'../inlet-clockwork')
function cases(){
  const all=fixtures()
  const pick=(i,arm)=>{
    const {map,seat,items}=all.find(t=>t.map.i===i)
    return {map,seat,arm,ref:items[arm],build:arm==='base'?null:controller(arm)}
  }
  const key='1b7218b4ebb2e4d85093ebc2b6ad33297c0d5c1d68d49a49fcf852ede3d1ff69'
  const dir=join(grid,'184',key),plan=get(dir,'plan'),map=plan.maps.find(t=>t.i===6651)
  validate([map],'search')
  assert.deepEqual([digest(plan),plan.config.split,plan.config.engine,plan.config.opponent],
    [key,'search',environment(),opponent])
  const ref=artifact({grid:key,plan,dir},81,'caravan')
  assert.equal(ref.link,'9c647d98ed594b8ed8b7ec2cf99c8f4c91ba3c6716b53e4b9efbc2da48cf34c2')
  const merchant={map,seat:0,arm:'caravan',ref,build:actor('leaders/limited/2','caravan',plan.config)}
  return [pick(7515,'base'),pick(7420,'paired'),merchant,pick(7155,'early')]
}
const clock=()=>{
  const c=process.cpuUsage(),t=performance.now()
  return ()=>{
    const {user,system}=process.cpuUsage(c)
    return {cpu:(user+system)/1000,wall:Math.round(performance.now()-t)}
  }
}
function playOne(M,mask,{map,seat,build}){
  const g=open(map.config),rng=[]
  try{
    const combat=g.s.rng=g.s.rng>>>0,raw=g.view,terrain=digest(M.mapOf(raw()).tiles)
    assert.equal(terrain,map.terrain)
    g.view=()=>{const v=raw();v.config.seed=0;return v}
    const trace=[],orders=map.seats.map(()=>[]),observations=[],memory=map.seats.map(()=>({}))
    const players=map.seats.map(k=>{
      const model={...M.v1312Model,memory:memory[k]},base=v=>M.v1312Turn(v,model)
      if(k!==seat||!build)return mask.wrap(base)
      const ctx={fallback:base,notify:e=>{
        assert.ok(e.stage&&e.action)
        orders[k].push({...structuredClone(e),stage:'command/'+e.stage,offset:trace.length})
      }}
      const record=value=>observations.push({offset:trace.length,value})
      return mask.wrap(checked(M,ctx,build(M,ctx,base,record),()=>assert.fail('Unexpected order repair')))
    })
    const observe=()=>rng.push([g.s.rng,g.s.eco?.rng])
    const result=play(g,players,undefined,(v,k,a)=>{observe();trace.push([k,v.round,a])})
    observe()
    const one={data:{terrain,combat,trace,hash:traceHash(trace),result,repairs:[]},
      orders,calls:orders.map(()=>null),observations}
    return {one,rng,memory}
  }finally{g.dispose()}
}
function trial(M,c,mode){
  const blocked=[],start=clock(),mask=observer(M,mode,e=>blocked.push(e))
  let state,cache
  try{
    state=playOne(M,mask,c)
    cache=mask.report?.()??null
  }finally{mask.close()}
  const elapsed=start()
  const {one,rng,memory}=state
  assert.deepEqual(one.data.trace,c.ref.one.data.trace)
  assert.equal(digest(one),digest(c.ref.one))
  const verify=clock(),receipt=check(M,c.map,one,c.build?c.seat:null),validation=verify()
  assert.deepEqual(receipt,c.ref.receipt)
  assert.equal(receipt.repairs,0)
  return {mode,elapsed,validation,cache,
    proof:{one:digest(one),receipt:digest(receipt),rng:digest(rng),memory:digest(memory),blocked:digest(blocked)}}
}
export function summarize(rows){
  const out={}
  for(const mode of modes){
    const trials=rows.filter(t=>!t.warmup).flatMap(t=>t.passes).filter(t=>t.mode===mode)
    const sum=f=>trials.reduce((s,t)=>s+f(t),0)
    out[mode]={games:trials.length,cpu:sum(t=>t.elapsed.cpu),wall:sum(t=>t.elapsed.wall),
      checkedCPU:sum(t=>t.elapsed.cpu+t.validation.cpu),checkedWall:sum(t=>t.elapsed.wall+t.validation.wall)}
  }
  return out
}
export function run(){
  const revision=version([...sources('mistvale-evolution-inlet-clockwork-bench.mjs')])
  const M=native(),items=cases(),undo=installKnownForts(M),rows=[]
  try{
    for(const [n,c] of items.entries()){
      const {map,seat,arm,ref}=c
      const order=modes.map((_,j)=>modes[(n+j)%modes.length])
      const warmup=n===0
      const row={i:map.i,seat,arm,players:map.players,fog:map.config.fog,link:ref.link,
        actions:ref.one.data.trace.length,warmup,passes:[]}
      for(const mode of warmup?order:[...order,...order.toReversed()]){
        const {proof,...t}=trial(M,c,mode)
        if(row.proof)assert.deepEqual(proof,row.proof)
        else row.proof=proof
        row.passes.push(t)
        console.log(JSON.stringify({i:map.i,arm,mode,cpu:t.elapsed.cpu,wall:t.elapsed.wall}))
      }
      rows.push(row)
    }
    const summary=summarize(rows)
    const result={revision,engine:environment(),opponent,split:'search',rows,summary}
    const label='benchmark-'+digest(result)
    save(output,label,result)
    console.log(JSON.stringify({label,summary}))
    return result
  }finally{undo()}
}
if(import.meta.main)run()

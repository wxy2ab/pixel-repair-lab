import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {empty,score} from './mistvale-v13-auto-search.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {publicVolley} from './mistvale-evolution-relief-public.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {selectPolicy} from './mistvale-evolution-campaign-gate.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'

// Each isolated worker has a private engine. Restore all wrappers on exit.
export function environment(fast=false){
  const M=runtime()
  const undo=installKnownForts(M),base=M.v12Orders
  M.v12Orders=Object.freeze({...base,volley:(c,v)=>c.s.fog?publicVolley(M,c,v):base.volley(c,v)})
  const cache=fast?installRankCache(M):null
  return {M,restore(){cache?.uninstall();M.v12Orders=base;undo()}}
}
export function playArm(M,plan,task,arm){
  assert.ok(arm==='control'||arm==='candidate')
  const {map,opponent,seat}=task
  const {config,terrain}=plan.maps[map],{models}=plan
  assert.ok(config.seed>=0x80000000&&config.seed<0xc0000000)
  const g=open(config),trace=[],repairs=[],edits=[]
  let turns=0,attacks=0,decisions=0
  try{
    const view=g.view
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const detail=M.mapOf(g.view())
    assert.equal(digest(detail.tiles),terrain)
    const combat=g.s.rng>>>0
    const players=config.races.map((_,k)=>{
      const memory={}
      let fallback,driver
      if(k===seat){
        const model={weights:models[arm],memory,decide(kind,options,pick){
          if(pick)edits.push({kind,offset:trace.length,before:options[0].name,after:options[pick].name})
          return pick
        }}
        fallback=v=>M.v1313Turn(v,model)
      }else if(opponent==='v1312')fallback=v=>M.v1312Turn(v,{...M.v1312Model,memory})
      else{
        assert.ok(opponent==='shared'||opponent==='staged')
        const choose=selectPolicy({gate:true},shared(models.policy)),brain={weights:empty(),memory}
        fallback=v=>adaptiveDriver(M,M.v1313Turn,v,brain,choose)
        if(opponent==='staged')driver=staged(M,{fallback},models.intent,'both',[])
      }
      return checked(M,{fallback},driver??fallback,e=>repairs.push({k,offset:trace.length,...e}))
    })
    const result=play(g,players,(_,k)=>{if(k===seat)turns++},(v,k,a)=>{
      trace.push([k,v.round,a])
      if(k===seat){decisions++;if(M.v1311Strike(a))attacks++}
    })
    const outcome={hash:traceHash(trace),win:result.winner===seat,timeout:result.reason==='timeout',
      score:score(result,seat,detail.limit),attacks,turns,decisions,rounds:result.rounds,
      losses:result.losses[seat],repairs:repairs.length}
    return {terrain,combat,result,trace,edits,repairs,outcome}
  }finally{g.dispose()}
}
export function validateArm(M,plan,task,arm,r,replay=false){
  const {seat}=task,{terrain,config}=plan.maps[task.map]
  const {trace,outcome,result}=r
  assert.equal(terrain,r.terrain)
  assert.equal(traceHash(trace),outcome.hash)
  assert.equal(result.commands.reduce((s,n)=>s+n,0),trace.length)
  assert.equal(result.commands[seat],outcome.decisions)
  assert.equal(trace.filter(([k,,a])=>k===seat&&M.v1311Strike(a)).length,outcome.attacks)
  assert.equal(result.winner===seat,outcome.win)
  assert.equal(result.reason==='timeout',outcome.timeout)
  assert.equal(r.repairs.length,outcome.repairs)
  assert.ok(r.edits.length<=(arm==='control'?0:1))
  for(const e of r.edits){
    assert.equal(e.kind,'strategy')
    assert.equal(e.before,'levy');assert.equal(e.after,'battery')
    assert.equal(trace[e.offset]?.[0],seat)
  }
  for(const repair of r.repairs)assert.deepEqual(trace[repair.offset],[repair.k,repair.round,repair.action])
  if(!replay)return
  const g=open(config)
  try{
    const m=M.mapOf(g.view())
    assert.equal(terrain,digest(m.tiles))
    assert.equal(g.s.rng>>>0,r.combat)
    let orphan=false,last=-1,turns=0
    for(const [k,round,a] of trace){
      assert.ok(g.side===k&&g.s.round===round&&g.s.phase==='playing')
      if(k===seat&&last!==round){turns++;last=round}
      // The FFA board rotates every roster. Its active physical seat k
      // always has relative side zero, including a mid-turn leader loss.
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        g.remnantTurns[k]++;orphan=true
      }
      assert.ok(g.act(structuredClone(a)))
      if(a.kind==='end'||g.side!==k)orphan=false
    }
    assert.equal(turns,outcome.turns)
    assert.notEqual(g.s.phase,'playing')
    assert.deepEqual(JSON.parse(JSON.stringify(g.result())),result)
    assert.equal(score(result,seat,m.limit),outcome.score)
  }finally{g.dispose()}
}
export function pair(plan,task,control,candidate){
  assert.equal(control.terrain,candidate.terrain)
  assert.equal(control.combat,candidate.combat)
  const {map,opponent,seat}=task
  const {config,terrain}=plan.maps[map]
  const a=control.trace,b=candidate.trace
  let first=null
  if(control.outcome.hash!==candidate.outcome.hash){
    const index=a.findIndex((row,i)=>JSON.stringify(row)!==JSON.stringify(b[i]))
    assert.ok(index>=0&&b[index])
    assert.equal(a[index][0],seat)
    assert.deepEqual(a[index].slice(0,2),b[index].slice(0,2))
    assert.ok(candidate.edits.length===1&&candidate.edits[0].offset<=index)
    first={index,round:a[index][1],before:a[index][2],after:b[index][2]}
  }else assert.deepEqual(control.result,candidate.result)
  return {map,opponent,seat,sides:config.sides,seed:config.seed,terrain,control:digest(control),
    intervention:digest(candidate),base:control.outcome,candidate:candidate.outcome,first,edits:candidate.edits}
}

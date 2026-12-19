// Search-only interface. Checkpoints include engine state, every seat's
// private controller memory and the public history used by the planner.
// Branches start strictly between turns, with no pending driver to clone.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {remnant} from './mistvale-v136-forks.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'

export function simulator(M,{proof,base},policy=null){
  const {row:{config,rival,seat},pool}=proof
  const g=open(config),{s}=g
  const combat=s.rng=s.rng>>>0,terrain=digest(M.mapOf(g.view()).tiles)
  assert.equal(combat,base.combat)
  assert.equal(terrain,base.terrain)
  assert.equal(traceHash(base.trace),base.hash)
  const select=policy?shared(policy):null
  function view(){const v=g.view();v.config.seed=0;return v}
  let memory=config.races.map(()=>({})),history=[],trace=[],events=[]
  const playing=()=>s.phase==='playing'
  const counters={turns:0,commands:0,skips:0}
  const snapshot=()=>({state:g.snapshot(),memory:structuredClone(memory),
    history:history.slice(),trace:trace.slice(),events:events.slice()})
  function restore(point){
    g.restore(point.state)
    memory=structuredClone(point.memory)
    history=point.history.slice()
    trace=point.trace.slice()
    events=point.events.slice()
  }
  function regular(k,v){
    if(k===seat){
      const m={memory:memory[k],weights:pool.champion}
      return select?adaptiveDriver(M,M.v1313Turn,v,m,select):M.v1313Turn(v,m)
    }
    if(rival==='champion'||rival==='previous')return M.v1313Turn(v,{memory:memory[k],weights:pool[rival]})
    return M[rival+'Turn'](v,{...M[rival+'Model'],memory:memory[k]})
  }
  const alive=v=>v.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0)
  const skip={}
  function turn(start,prune=false){
    const k=g.side,live=view(),ours=k===seat
    let orphan=!alive(live),driver
    const before=events.length,offset=trace.length
    if(ours)history=[...history.slice(-2),sighting(M,live)]
    if(orphan){
      if(prune)throw skip
      driver=remnant();g.remnantTurns[k]++
    }else if(start){
      assert.ok(ours)
      const notify=({action,stage,round})=>{
        assert.ok(stage&&action&&round===live.round)
        events.push({offset:trace.length,round,action,stage})
      }
      const fallback=v=>{
        // This attempt has no role-specific order. The default child is
        // already in the tree, so do not simulate its replies again.
        if(prune&&events.length===before){assert.equal(trace.length,offset);throw skip}
        return regular(k,v)
      }
      driver=start(live,{notify,fallback,memory:memory[k]},history)
    }else driver=regular(k,live)
    counters.turns++
    for(let i=0;;i++){
      assert.ok(i<512,'Unbounded player turn')
      const v=i?view():live
      const a=driver.next(v)
      assert.ok(a?.kind)
      if(start&&i===0&&prune&&events.length===before)throw skip
      trace.push([k,v.round,a])
      counters.commands++
      g.act(a)
      if(!playing()||g.side!==k||a.kind==='end')break
      if(!orphan&&!alive(s)){
        orphan=true;g.remnantTurns[k]++
        driver=remnant()
      }
    }
  }
  function seek(round){
    assert.ok(Number.isSafeInteger(round)&&round>=1)
    while(playing()&&(g.side!==seat||s.round<round))turn()
    assert.ok(playing()&&g.side===seat&&s.round===round,'Seat not available')
    assert.deepEqual(base.trace[trace.length]?.slice(0,2),[seat,round])
    assert.equal(traceHash(trace),traceHash(base.trace.slice(0,trace.length)),'Changed root prefix')
    return snapshot()
  }
  function cycle(parent,start=null,prune=false){
    restore(parent)
    assert.ok(playing()&&g.side===seat)
    const round=s.round
    try{turn(start,prune)}catch(e){
      if(e!==skip)throw e
      counters.skips++
      return null
    }
    while(playing()&&g.side!==seat&&g.result().outAt[seat]==null)turn()
    if(playing()&&g.side===seat)assert.equal(s.round,round+1)
    return snapshot()
  }
  function finish(point){
    restore(point)
    while(playing())turn()
    return {combat,terrain,trace,hash:traceHash(trace),events,result:g.result()}
  }
  return {g,seat,view,seek,restore,snapshot,cycle,finish,counters,dispose:()=>g.dispose()}
}

// At a historical FIRST legal proposal, only change the combat RNG
// going forward. Preserve the map, prior decisions, other random streams,
// seat rotation, private agent memories and the last three observations.
import assert from 'node:assert/strict'
import {simulator} from './mistvale-evolution-joint-sim.mjs'
import {context} from './mistvale-evolution-joint-search.mjs'
import {decision,ranking} from './mistvale-evolution-joint-brain.mjs'
import {admission} from './mistvale-evolution-entry-policy.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {offsetCombat} from './mistvale-evolution-duty-flank-check.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'

export function continuation(M,env,root,model,brain,action){
  let point=root,started=null
  const memory={}
  while(action&&point.state.s.phase==='playing'&&point.state.outAt[env.seat]==null){
    const r=point.state.s.round
    if(started==null?r>24:r>=started+5)break
    if(action===2&&r===root.state.s.round){
      point=env.cycle(point)
      continue
    }
    point=env.cycle(point,(live,ctx,history)=>{
      const scene=context(M,live,history.slice(0,-1),model)
      const {nearby,pressure,chance}=scene.x
      if(!nearby&&!pressure&&chance<.45)return ctx.fallback(live)
      const options=ranking(scene.x,brain).filter(t=>t.score>brain.margin).slice(0,brain.budget)
      return decision(M,live,{...ctx,memory},model,scene,options,()=>{started??=r})
    })
  }
  return env.finish(point)
}
export function shifted(point,stream){
  const saved=point.state.s
  const rng=offsetCombat(saved.rng>>>0,stream)
  return {...point,state:{...point.state,s:{...saved,rng}}}
}
export function prefix(M,job,view,history,model){
  const {opening}=job
  const scene=context(M,view,history,model)
  assert.equal(digest(scene.x),digest(opening.x))
  const input=admission(M,scene,[...history.slice(-2),sighting(M,view)],opening.proposal,opening.action)
  assert.ok(input.every(Number.isFinite))
  return input
}
export function counterfactual(M,job,model,brain){
  const {record,policy,opening,streams}=job
  const env=simulator(M,record,policy)
  try{
    const root=env.seek(opening.round)
    assert.equal(root.trace.length,opening.offset)
    const initial=root.state.s.rng>>>0
    const input=prefix(M,job,env.view(),root.history,model)
    const evidence=[]
    for(const stream of streams){
      const snapshot=shifted(root,stream)
      const games=[0,1,2].map(a=>continuation(M,env,snapshot,model,brain,a))
      for(const [j,g] of games.entries()){
        assert.equal(g.terrain,record.base.terrain)
        assert.equal(traceHash(g.trace.slice(0,opening.offset)),traceHash(root.trace))
        if(!stream&&j<2)assert.equal(g.hash,j?job.now.hash:record.base.hash)
        if(j===1)assert.deepEqual(g.trace[opening.offset],[env.seat,opening.round,opening.action])
        if(j===2&&g.events.length)assert.ok(g.events[0].round>opening.round)
      }
      evidence.push({stream,rng:snapshot.state.s.rng,games,results:games.map(g=>terminal(g,env.seat))})
    }
    return {input,offset:opening.offset,initial,evidence}
  }finally{env.dispose()}
}

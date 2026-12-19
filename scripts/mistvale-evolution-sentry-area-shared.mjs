// One prospective transfer check on the separately sealed search block.
// A packed record contains both continuations. Only feed game state up
// to the pivot to sighting(), then write predictions before extracting hits.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {setup,proofOf,validate,audit} from './mistvale-evolution-beacon-harvest.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {clashes} from './mistvale-evolution-rendezvous-labels.mjs'
import {intentions} from './mistvale-evolution-maneuver-intent.mjs'
import {frozen as intent} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {predict as reference} from './mistvale-evolution-compass-zones.mjs'
import {impact} from './mistvale-evolution-beacon-forecast.mjs'
import {inputs,test} from './mistvale-evolution-beacon-area-source.mjs'
import {disjoint} from './mistvale-evolution-beacon-area.mjs'
import {frozen,commit,predictAll,evaluate,compact,prior} from './mistvale-evolution-sentry-area.mjs'

const original='9225e6aed2f354167a6833016d83c72f3a784de5e416825a1a877d33d8726099'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['sentry-area','beacon-harvest',
  'beacon-forecast','rendezvous-sight','rendezvous-labels','known-forts','runtime','maneuver-intent']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const index=14
export function snapshot(M,proof,trace,offset,model){
  const {config,seat,terrain}=proof.row
  const g=open(config),frames=[]
  function view(){
    const v=g.view()
    v.config.seed=0
    return sighting(M,v)
  }
  try{
    g.s.rng=g.s.rng>>>0
    assert.equal(digest(M.mapOf(g.view()).tiles),terrain)
    assert.equal(offset,trace.length)
    let start=true
    for(const [actor,round,action] of trace){
      assert.equal(g.side,actor)
      assert.equal(g.s.round,round)
      if(start&&actor===seat){
        frames.push(view())
        if(frames.length>3)frames.shift()
      }
      g.act(action)
      start=action.kind==='end'||g.side!==actor
    }
    assert.equal(g.side,seat)
    const frame=view()
    if(start){
      frames.push(frame)
      if(frames.length>3)frames.shift()
    }
    assert.equal(frame.round,frames.at(-1).round)
    const teams=intentions(model,frames)
    return {frame,frames,teams}
  }finally{g.dispose()}
}
function publicInputs(M,db,model){
  const rows=[]
  for(const t of db.tasks){
    const proof=proofOf(db.source,t)
    const {decisions,base}=packed(t.file)
    if(!decisions.muster)continue
    const {offset,round,prior}=decisions.muster
    assert.deepEqual(base.trace[offset],[t.seat,round,prior])
    const x=snapshot(M,proof,base.trace.slice(0,offset),offset,model)
    assert.equal(x.frame.round,round)
    const {i,seat,terrain}=t
    rows.push({i,seat,terrain,x})
  }
  return {rows,hash:digest(rows),maps:db.spec.maps,index,key:digest([revision,db.key])}
}
function truth(M,db,publicDB){
  const all=validate(db)
  const summary=read(join(db.dir,'summary.json'))
  assert.deepEqual(read(join(db.dir,'verified.json')),{hash:digest(summary),links:audit(all)})
  const rows=[]
  for(const [j,t] of db.tasks.entries()){
    const {policy}=all[j],{decision}=policy
    if(!decision)continue
    const {i,seat,terrain,players}=t
    const proof=proofOf(db.source,t)
    const {base,variants,link}=packed(t.file)
    assert.equal(link,all[j].link)
    const pub=publicDB.rows[rows.length],{x}=pub
    assert.deepEqual([i,seat,terrain],[pub.i,pub.seat,pub.terrain])
    const zone=reference(M,x.frames.at(-1),x.teams),actor=(seat+x.teams[0].side)%players
    const {round}=decision
    assert.equal(zone.warning,true)
    // The original gate recorded its public geometry at the same decision.
    assert.equal(decision.x.round,round)
    assert.equal(decision.x.offset,M.distance(zone.fixed,zone.meeting))
    assert.equal(decision.x.press,x.teams[0].press)
    const [a,b]=[base,variants.muster].map(trace=>{
      const events=clashes(M,{proof,base:{...trace,win:trace.result.winner===seat}})
      return impact(M,events,decision,seat,{zone,actor})
    })
    rows.push({index,i,seat,terrain,players,round,zone,actor,a,b})
  }
  return {rows,hash:digest(rows),summary:digest(summary)}
}
export function run(verify=false){
  const fit=frozen(original),upstream=intent()
  assert.deepEqual(fit.plan.specification.unseen,[index])
  const db=setup(index)
  assert.equal(db.spec.split,'search')
  assert.equal(db.tasks.length,108)
  const previous=test.map(i=>inputs(i,{seal:prior,verify:true}).maps)
  const distinct=disjoint([fit.plan.maps,upstream.plan.terrains,...previous,db.spec.maps])
  assert.equal(distinct,360)
  const M=runtime(),undo=installKnownForts(M)
  try{
    const pub=publicInputs(M,db,upstream.model.x)
    const run=predictAll(fit,[pub],'shared',verify)
    const proof={revision,source:db.key,opponent:db.spec.opponent,index,distinct,maps:db.spec.maps}
    commit(run.dir,'source',proof,run.locked)
    commit(run.dir,'public',pub.rows,run.locked)
    const result=truth(M,db,pub)
    commit(run.dir,'events',result,run.locked)
    return evaluate(run,[result])
  }finally{undo()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'}}})
  const {dir,results}=run(v.verify)
  console.log(JSON.stringify({dir,...compact(results)}))
}

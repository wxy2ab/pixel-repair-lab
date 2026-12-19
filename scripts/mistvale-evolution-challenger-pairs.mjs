// These checks run only after both games have finished. They never select
// an intervention and the challenger is never given a control trajectory.
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {inspect} from './mistvale-evolution-challenger-games.mjs'

export function pair(proof,control,candidate){
  const {i,seat,terrain,config}=proof.row
  const entry=inspect(proof,control),vanguard=inspect(proof,candidate)
  assert.equal(control.combat,candidate.combat,'Different initial combat stream')
  const edit=candidate.events.find(t=>t.stage==='vanguard')
  let change=null
  if(!edit){
    assert.equal(candidate.hash,control.hash,'Changed commands without a replacement')
    assert.deepEqual(candidate.trace,control.trace)
    assert.deepEqual(candidate.result,control.result)
    assert.deepEqual(candidate.events,control.events)
  }else{
    const {offset,round,original,action,opening}=edit
    assert.ok(opening&&round>=1&&round<=7)
    assert.equal(candidate.events[0],edit)
    assert.ok(candidate.events.slice(1).every(e=>!e.opening&&e.stage!=='vanguard'))
    assert.ok(control.events.every(e=>e.offset>offset),'Prior intervention on control branch')
    assert.deepEqual(control.trace[offset],[seat,round,original])
    assert.equal(original.kind,'recruit')
    assert.notEqual(original.type,action.type)
    assert.deepEqual(action,{...original,type:action.type},'Replacement must retain the original cell')
    const prefix=traceHash(control.trace.slice(0,offset))
    assert.equal(traceHash(candidate.trace.slice(0,offset)),prefix,'Different orders before replacement')
    assert.notEqual(entry.hash,vanguard.hash)
    change={offset,round,from:original.type,to:action.type,prefix}
  }
  return {i,players:config.races.length,seat,terrain,combat:control.combat,change,results:{entry,vanguard}}
}

export function aggregate(rows,key){
  const maps=Map.groupBy(rows,t=>t.i)
  assert.equal(rows.length,108)
  assert.equal(maps.size,36)
  assert.equal(new Set(rows.map(t=>t.terrain)).size,36)
  for(const [i,list] of maps){
    assert.ok(i>=26*36&&i<27*36)
    assert.ok(list.every(t=>t.terrain===list[0].terrain&&t.combat===list[0].combat))
  }
  const result=report(rows,['entry','vanguard'])
  for(const n of [2,3,4])assert.equal(result.byPlayers[n].maps,12)
  const edits=rows.filter(t=>t.change)
  assert.equal(result.all.pairs.vanguardVsEntry.changed,edits.length)
  const ids=f=>edits.filter(t=>f(t.results)).map(t=>t.i+'/'+t.seat)
  return {key,hash:digest(rows),count:rows.length,changed:edits.length,identical:rows.length-edits.length,
    gained:ids(r=>r.vanguard.win&&!r.entry.win),lost:ids(r=>!r.vanguard.win&&r.entry.win),result}
}

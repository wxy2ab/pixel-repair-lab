import assert from 'node:assert/strict'
import test from 'node:test'
import {replay} from '../scripts/mistvale-evolution-sequence-report.mjs'
import {book} from '../scripts/mistvale-evolution-sequence-games.mjs'
import {design,decide,fit} from '../scripts/mistvale-evolution-sequence-stop.mjs'
import {decision} from '../scripts/mistvale-evolution-sequence-stop-fit.mjs'
import {kernel,weights} from '../scripts/mistvale-evolution-sequence-port.mjs'
const won={win:true,actions:200,rounds:12,losses:4}
const lost={win:false,actions:230}
const row={x:[1],order:{first:'team',hit:'hunt',miss:'solo'},
  available:{team:true,hunt:true,solo:true},results:{base:lost,team:won,hunt:{...won,rounds:11},solo:lost}}
test('retries spend at most their command allowance and never read an unfinished result',()=>{
  assert.deepEqual(replay(row,'learned',2,400),{best:'hunt',used:['team','hunt'],cost:400,partial:null})
  assert.deepEqual(replay(row,'learned',2,399),{best:'team',used:['team'],cost:399,partial:'hunt'})
  const incomplete={actions:200,get win(){throw Error('Result leak')}}
  const t={...row,results:{...row.results,team:incomplete}}
  assert.deepEqual(replay(t,'learned',2,199),{best:'base',used:[],cost:199,partial:'team'})
  assert.equal(replay(row,'learned',1,500).best,'team')
})
test('the second experiment depends on whether the first improved the incumbent',()=>{
  const t={...row,results:{base:won,team:{...won,losses:6},hunt:won,solo:{...won,losses:3}}}
  const result=replay(t,'learned',2,400)
  assert.deepEqual(result.used,['team','solo'])
  assert.equal(result.best,'solo')
})
test('new real information is required before a post-shot handoff',()=>{
  const db=book(33),t=db.rows.find(t=>t.i===1194&&t.seat===1)
  const row=decision(db,t)
  assert.ok(row.offset>t.point.offset)
  const [a,b]=t.trials.team.info.steps
  assert.equal(row.choice,'solo')
  assert.deepEqual(row.x,design(a,b))
  assert.equal(decide(fit({},[row]).after,a,b),'solo')
  assert.throws(()=>decide({w:[0]},a,b))
  const same=db.rows.find(t=>t.trials.solo&&!t.trials.solo.info.changed)
  assert.equal(decision(db,same).eligible,false)
})
test('portable model contains only the two public action heads',()=>{
  assert.deepEqual(Object.keys(weights().head),['play/team','play/solo'])
  assert.doesNotMatch(kernel(),/node:|\.rng|\.seed|rescue\/|polish\/|rollout|trainingRows|traceHash/)
})

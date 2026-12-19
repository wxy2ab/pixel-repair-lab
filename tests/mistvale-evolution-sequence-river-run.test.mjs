import {test} from 'node:test'
import assert from 'node:assert/strict'
import {schedule} from '../scripts/mistvale-evolution-arena.mjs'
import {settings,opponents,panel,rotation,smoke,specification} from '../scripts/mistvale-evolution-sequence-river-plan.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {pair,environment} from '../scripts/mistvale-evolution-sequence-river-game.mjs'
import {describe,complete} from '../scripts/mistvale-evolution-sequence-river-report.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'

const maps=panel().map((t,i)=>({...t,terrain:digest([i])})),pairs=rotation(maps)
test('fixed map portfolio only uses the development namespace and no training or final reservations',()=>{
  assert.equal(settings.split,'dev')
  assert.equal(specification.blind,false)
  assert.equal(specification.training,false)
  assert.equal(specification.promotion,false)
  assert.equal(settings.seed,15971)
  assert.equal(maps.length,108)
  assert.equal(new Set(maps.map(t=>t.config.seed)).size,108)
  assert.ok(maps.every(t=>t.config.seed>>>30===2))
  assert.deepEqual(maps.map(t=>t.config),schedule(settings).filter(t=>t.seat===0).map(t=>t.config))
  for(const n of [2,3,4])for(const fog of ['off','partial','all'])
    assert.equal(maps.filter(t=>t.config.sides===n&&t.config.fog===fog).length,12)
})
test('same maps and whole physical seat rotations for each frozen opponent; smoke is not extra data',()=>{
  assert.equal(pairs.length,972)
  assert.equal(pairs.filter(smoke).length,6)
  assert.deepEqual(opponents,['staged','shared','v1312'])
  for(const opponent of opponents)for(const [map,t] of maps.entries()){
    const seats=pairs.filter(p=>p.map===map&&p.opponent===opponent).map(p=>p.seat)
    assert.deepEqual(seats,Array.from({length:t.config.sides},(_,i)=>i))
  }
})
function arm(action='move'){
  return {terrain:'a',combat:5,trace:[[0,1,{kind:'end'}],[1,1,{kind:action}]],
    outcome:{hash:digest(action)},edits:action==='move'?[]:[{offset:1}]}
}
test('the first different command must be by the affected seat after its recorded intervention',()=>{
  const task={map:0,seat:1,opponent:'shared'},control=arm(),candidate=arm('skill')
  assert.equal(pair({maps},task,control,candidate).first.index,1)
  assert.throws(()=>pair({maps},{...task,seat:0},control,candidate))
  assert.throws(()=>pair({maps},task,control,{...candidate,combat:6}))
  assert.throws(()=>pair({maps},task,control,{...candidate,terrain:'different'}))
  assert.throws(()=>pair({maps},task,control,{...candidate,edits:[]}))
  assert.throws(()=>pair({maps},task,control,{...candidate,edits:[{offset:2}]}))
})
function outcome(win){return {win,timeout:false,score:win?1:0,attacks:5,turns:3,repairs:0}}
function sample(t){
  const {terrain,config}=maps[t.map]
  return {...t,seed:config.seed,sides:config.sides,terrain,edits:[],first:null,
    base:outcome(false),candidate:outcome(t.opponent==='staged')}
}
test('CI uses maps and rejects duplicate seats, partial samples or out-of-order swaps',()=>{
  const rows=pairs.map(sample),plan={maps,pairs}
  assert.throws(()=>describe([rows[0],rows[0]]))
  assert.throws(()=>complete(plan,rows.slice(0,-1)))
  assert.throws(()=>complete(plan,rows.toReversed()))
  const report=complete(plan,rows)
  assert.equal(report.primary,'staged')
  assert.equal(report.groups.staged.overall.maps,108)
  assert.equal(report.groups.staged.overall.games,324)
  assert.equal(report.groups.shared.byPlayers[4].games,144)
  assert.equal(report.metPrimary,true)
  assert.equal(report.groups.shared.overall.criteria,false)
  assert.equal(report.promotion,false)
})
test('more timeouts or reduced attacks cannot pass the primary win criteria',()=>{
  const rows=pairs.filter(t=>t.opponent==='staged').map(sample)
  rows[0].candidate={...outcome(false),timeout:true}
  assert.equal(describe(rows).criteria,false)
  rows[0].candidate=outcome(true)
  for(const t of rows)t.candidate.attacks=4
  assert.equal(describe(rows).criteria,false)
})
test('worker-local information guards restore the engine even in native mode',()=>{
  const M=runtime(),before=M.v12Orders,visible=M.v4Visible
  const guard=environment()
  try{
    assert.notEqual(M.v12Orders,before)
    assert.notEqual(M.v4Visible,visible)
    assert.equal(M.v12Orders.volley({s:{fog:true},ranked:[]},{}),undefined)
  }finally{guard.restore()}
  assert.equal(M.v12Orders,before)
  assert.equal(M.v4Visible,visible)
})

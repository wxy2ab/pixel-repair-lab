import {test} from 'node:test'
import assert from 'node:assert/strict'
import {names} from '../scripts/mistvale-evolution-delta-fit.mjs'
import {sample,describe} from '../scripts/mistvale-evolution-delta-port-learn.mjs'

const model={start:{arms:['spear'],bias:[1]},continue:[{arms:['spear','funded'],bias:[0,1]}],floor:0,threshold:0}
function row(i,players,changed=true){
  const reports={},results={}
  for(const name of names){
    reports[name]={plans:[4,5].map(round=>({x:{round,players},prefix:'r'+round}))}
    results[name]={hash:changed?name:'same',
      get win(){throw Error('Selection read the outcome')},
      get losses(){throw Error('Selection read losses')},
      get rounds(){throw Error('Selection read the duration')}}
  }
  return {i,seat:0,players,results,reports}
}
test('branch label and actual path changes are separate counts',()=>{
  const rows=[row(1,2,false),row(2,2),row(2,2),row(3,2),row(4,3,false)]
  const report=sample(rows,model)
  assert.deepEqual(report.summary.map(t=>[t.players,t.seats,t.switches,t.changed]),[[2,4,4,3],[3,1,1,0],[4,0,0,0]])
  assert.deepEqual(report.selected.map(t=>t.row.i),[2,3,4])
  assert.equal(report.selected[2].changed,false)
})
test('a blocked selector exposes unchanged examples without forcing a switch',()=>{
  const report=sample([row(2,2),row(3,3),row(4,4)],{...model,floor:2})
  assert.ok(report.summary.every(t=>!t.switches&&!t.changed&&!t.active))
  assert.equal(report.selected.length,3)
  assert.ok(report.selected.every(t=>t.first==='base'&&t.final==='base'))
})
test('a fifth-round change needs identical visible states and action histories',()=>{
  const t=row(1,3)
  assert.equal(describe(t,model).final,'funded')
  t.reports.funded.plans[1].prefix='other'
  assert.throws(()=>describe(t,model),/Different history/)
  t.reports.funded.plans[1].prefix='r5'
  t.reports.funded.plans[1].x.players=4
  assert.throws(()=>describe(t,model))
})
test('a late opening does not get an artificial fifth-round change',()=>{
  const t=row(1,4)
  for(const k of names)t.reports[k].plans.shift()
  const outcome=describe(t,model)
  assert.equal(outcome.first,'spear')
  assert.equal(outcome.final,'spear')
  assert.equal(outcome.switched,false)
})

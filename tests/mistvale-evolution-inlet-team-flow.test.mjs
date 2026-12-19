import test from 'node:test'
import assert from 'node:assert/strict'
import {schedule,select} from '../scripts/mistvale-evolution-inlet-team-flow.mjs'
import {plans} from '../scripts/mistvale-evolution-inlet-uncovered-team.mjs'

test('balanced seat queue reserves a single target per new terrain id',()=>{
  const rows=[]
  for(const players of [2,3,4])for(let j=0;j<2;j++)for(const seat of [1,0])
    rows.push({i:players*10+j,seat,players})
  assert.deepEqual(schedule(rows,2).map(x=>x.i),[20,30,40,21,31,41])
  assert.ok(schedule(rows,2).every(x=>x.seat===1))
  assert.throws(()=>schedule(rows,3))
})

test('two implementations of one family and an alternative are chosen before each result',()=>{
  const history=[]
  for(let i=0;i<3;i++){
    const job={i,players:3},selection=select(history,job)
    assert.equal(new Set(selection.arms).size,3)
    assert.ok(selection.arms.every(k=>plans[k]))
    assert.deepEqual(selection.arms.slice(0,2),selection.ratings[0].arms)
    history.push({job,selection,hits:i===1,repeated:i===2})
  }
  assert.equal(new Set(history.map(t=>t.selection.family)).size,3)
  assert.equal(select(history,{i:4,players:3}).family,history[1].selection.family)
  assert.deepEqual(select(history,{i:4,players:2}),select([],{i:4,players:2}))
  assert.throws(()=>select(history,history[1].job))
})

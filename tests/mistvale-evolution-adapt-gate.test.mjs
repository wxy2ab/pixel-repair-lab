import test from 'node:test'
import assert from 'node:assert/strict'
import {eligible} from '../scripts/mistvale-evolution-adapt-line.mjs'
import {fit,select} from '../scripts/mistvale-evolution-adapt-review.mjs'
import {validate} from '../scripts/mistvale-evolution-adapt-games.mjs'

test('only screening, front and recovering units are eligible for an early change of position',()=>{
  for(const role of ['guard','front','recover'])assert.ok(eligible(role))
  for(const role of ['ranged','medic','burst','harrier','leader','other'])assert.ok(!eligible(role))
})
test('offline estimates are separated from the public player and no label reveals a future arm',()=>{
  const good={win:true,rounds:12,losses:1},bad={win:false}
  const opening={live:['3','3/one'],offline:['3','3/one','combat=no']}
  const model={}
  const t={players:3,results:{base:bad,guard:bad,reserve:good}}
  fit(model,t,opening)
  assert.equal(select(model,t,opening).live,'reserve')
  assert.equal(select(model,t,opening).retry,'reserve')
  const other={...t,results:{base:good,get guard(){throw Error('Cannot consult alternative')}}}
  assert.equal(select(model,other,{...opening,offline:[]}).live,'reserve')
  assert.equal(select(model,other,opening).retry,'guard')
  assert.equal(select(model,{...t,players:2},opening).live,'base')
})
test('replay verification rejects missing turns and any divergence before first intervention',()=>{
  const trace=[[0,1,{kind:'end'}],[1,1,{kind:'end'}],[0,2,{kind:'end'}]]
  const t={terrain:'test',seat:0}
  const old={trace,combat:17},data={...old,terrain:'test',events:[]}
  const log=[{round:1,sent:[]},{round:2,sent:[],bank:true}]
  assert.throws(()=>validate(t,old,'reserve',{log:log.slice(1),data}),assert.AssertionError)
  assert.throws(()=>validate(t,old,'reserve',{log,data:{...data,trace:[[0,1,{kind:'other'}],...trace.slice(1)]}}),assert.AssertionError)
})

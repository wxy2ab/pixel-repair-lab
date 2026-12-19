import test from 'node:test'
import assert from 'node:assert/strict'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {validate} from '../scripts/mistvale-evolution-joint-reach-check.mjs'

function sample(){
  const use={kind:'use',item:'tailwind',id:1},end={kind:'end'}
  const trace=[[0,1,use],[0,1,end],[1,1,end],[0,2,use],[0,2,end]]
  const pick={n:1,wait:0,value:1,shooters:[3]}
  const plan={pick,plans:[{n:0,value:0},pick],held:1,goal:20}
  const turn=(offset,round,opening)=>({offset,round,opening,stage:'reach-tailwind',
    action:use,plan,team:[{id:3,need:1}]})
  const result={winner:0,rounds:2,losses:[0,0],commands:[4,1]}
  const data={combat:1,terrain:'map',trace,hash:traceHash(trace),result,events:[turn(0,1,true),turn(3,2,false)]}
  const base={...data,events:[]}
  const task={proof:{row:{seat:0,terrain:'map'}},info:{stream:0,origin:{combat:1}},base,previous:base}
  return {task,data}
}
test('a second turn is a new decision, not a second experiment opening',()=>{
  const {task,data}=sample()
  const row=validate(task,data)
  assert.deepEqual(row.uses,[1,2])
  assert.equal(row.decisions.length,2)
  data.events[1].opening=true
  assert.throws(()=>validate(task,data),assert.AssertionError)
})
test('reject scoring with a different stream, missing alternatives, or unreachable shooters',()=>{
  for(const alter of [
    d=>d.combat++,
    d=>d.events[0].plan.plans.shift(),
    d=>d.events[0].team[0].need++
  ]){
    const {task,data}=sample()
    alter(data)
    assert.throws(()=>validate(task,data),assert.AssertionError)
  }
})

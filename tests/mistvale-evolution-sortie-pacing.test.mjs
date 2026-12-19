import test from 'node:test'
import assert from 'node:assert/strict'
import {menu,history,paced} from '../scripts/mistvale-evolution-sortie-pacing.mjs'
import {contrast} from '../scripts/mistvale-evolution-sortie-transfer.mjs'

const option=(round,offset,cost,win)=>({round,offset,mode:'rally',cost:{actions:cost},outcome:{win}})
const game=()=>({i:7,actions:100,baseline:{turns:10},flags:{limited:true},
  indices:{squad:0,stock:1,advance:0,deployed:-1,rush:-1,supply:-1},
  attempts:[option(2,10,80,false),option(8,60,40,true)]})

test('Forecasts cannot inspect an untried result and only pay once for equivalent rules',()=>{
  const t=game(),data=history([game()])
  assert.equal(menu(t).length,2)
  assert.equal(data.length,2)
  const cold=paced(t,data,1)
  assert.deepEqual(cold.choices,[1])
  assert.equal(cold.win,true)
  Object.defineProperty(t.attempts[0],'outcome',{get(){throw Error('Inspected a future result')}})
  Object.defineProperty(t.attempts[0],'cost',{get(){throw Error('Inspected a future expense')}})
  assert.deepEqual(paced(t,data,1),cold)
  t.attempts[1].cost.actions=76
  const over=paced(t,data,1)
  assert.equal(over.win,false)
  assert.equal(over.over,true)
  assert.equal(over.spent,76)
})
test('The cost limit includes losses and does not grant wins across a failed branch',()=>{
  const t=game(),data=history([t])
  t.attempts[1].outcome.win=false
  t.attempts[0].outcome.win=true
  t.attempts[1].cost.actions=80
  const p=paced(t,data,2)
  assert.deepEqual(p.choices,[1,0])
  assert.equal(p.spent,160)
  assert.equal(p.win,false)
})
test('A trigger is credited only after checking the earlier all-seat path',()=>{
  const params={split:'all',yes:'squad',no:null},frame={flags:{all:true},events:{squad:'rally'}}
  const first=[1,1,{kind:'end'}]
  const ref={job:{seat:-1},orders:[first,[0,1,{kind:'end'}]],result:{winner:1}}
  const candidate={job:{seat:0},orders:[first,[0,1,{kind:'move'}]],result:{winner:0},
    trigger:{mode:'rally',round:1,frame}}
  const t=contrast(ref,candidate,params)
  assert.equal(t.sameBefore,true)
  assert.equal(t.gained,true)
  candidate.orders[0]=[1,1,{kind:'move'}]
  assert.equal(contrast(ref,candidate,params).sameBefore,false)
  candidate.trigger.mode='rush'
  assert.throws(()=>contrast(ref,candidate,params))
})

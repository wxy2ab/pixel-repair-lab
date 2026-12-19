import test from 'node:test'
import assert from 'node:assert/strict'
import {deferEnd,freeStep} from '../scripts/mistvale-evolution-inlet-harbor-shelter-policy.mjs'

test('Never intercept attacks or consume a second incumbent command after its end',()=>{
  const a=[{kind:'attack'},{kind:'use',item:'skyhorn'},{kind:'attack'},{kind:'end'}]
  const pending=[],log=[]
  let attempts=0,i=0
  const next=deferEnd(()=>{
    const action=a[i++]
    pending.push({action})
    return action
  },pending,e=>log.push(e.action),()=>{
    attempts++
    return {kind:'move'}
  })
  for(let n=0;n<3;n++)assert.equal(next(),a[n])
  assert.equal(attempts,0)
  assert.equal(next().kind,'move')
  assert.deepEqual(log,a.slice(0,3))
  assert.equal(next(),a[3])
  assert.deepEqual(log,a)
  assert.deepEqual([attempts,i],[1,4])
})
test('An unmodified end reaches the engine and event log at the original offset',()=>{
  const action={kind:'end'},log=[]
  const next=deferEnd(()=>action,[{action}],e=>log.push(e.action),()=>undefined)
  assert.equal(next(),action)
  assert.deepEqual(log,[action])
})
test('Free evasion respects an exhausted commander, clear positions and unseen paths',()=>{
  const s={fog:true},chief={x:2,mp:0,hp:50}
  const c={chief,line:[],foes:[]}
  const P={distance:(a,b)=>Math.abs(a.x-b.x),mapOf:()=>({spawns:[{type:'leader',side:0,x:0}]}),
    explored:(_,p)=>p.x!==6,evasion:()=>0,v11Orders:{move:(u,p)=>({kind:'move',x:p.x})},
    moves:()=>[{x:7,path:[{x:6},{x:7}]},{x:5,path:[{x:5}]}]}
  assert.equal(freeStep(P,{},s,c).reason,'spent')
  chief.mp=5
  assert.equal(freeStep(P,{},{fog:false},c).reason,'clear')
  assert.deepEqual(freeStep(P,{},s,c).action,{kind:'move',x:5})
})

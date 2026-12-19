import test from 'node:test'
import assert from 'node:assert/strict'
import {condition,returnToField} from '../scripts/mistvale-evolution-inlet-return-policy.mjs'

const ready={round:5,market:true,team:7,liquid:80,near:6,lines:0,waves:0}
test('opening never spends a conversion point prematurely',()=>{
  assert.equal(condition({...ready,round:3}),'invest')
  assert.equal(condition({...ready,round:4}),'invest')
  assert.equal(condition(ready),'convert')
  for(const t of [{liquid:79},{team:6},{market:false}])assert.equal(condition({...ready,...t}),'invest')
  assert.equal(condition({...ready,round:7,market:false}),'handoff')
})
test('direct defence wins priority over spending and two incoming lines accelerate the stop',()=>{
  for(const t of [{direct:true},{weak:true}])assert.equal(condition({...ready,waves:2,...t}),'defend')
  assert.equal(condition({...ready,round:4,lines:2,waves:1}),'guard')
  assert.equal(condition({...ready,round:4,lines:2,waves:2}),'guard')
  assert.equal(condition({...ready,round:4,lines:1,near:3}),'invest')
  assert.equal(condition({...ready,round:5,lines:1,near:3,liquid:70}),'guard')
  assert.equal(condition({...ready,round:5,lines:1,near:3}),'convert')
})

function demo(){
  const home={type:'leader',side:0,x:0,y:0,hp:50}
  const friends=Array.from({length:7},(_,i)=>({side:0,type:'bow',hp:24,x:i+1,y:0}))
  const s={round:5,units:[home,...friends],phase:'playing',gold:[42]}
  const end={kind:'end'},orders=[],observations=[]
  const M={
    townLimits:()=>({actions:1}),townBlocked:()=>false,v4Visible:v=>v,
    distance:(u,v)=>Math.abs(u.x-v.x)+Math.abs(u.y-v.y),
    stats:u=>({hp:u.type==='leader'?50:30,cost:15,reach:2,mp:6,attacks:[{damage:7,strikes:3,reach:2}]}),
    formation:u=>u.type==='guard'?'line':'ranged',
    v11Orders:{funds:()=>100,pay:(s,a,cost,keep)=>cost.gold+keep<=s.gold[0]?a:null},
    economy:{has:()=>true},recruitTypes:()=>['bow','guard'],twilightUnit:(s,t)=>t,
    recruitCells:()=>[{x:0,y:1,z:0}],v7Context:()=>({ranked:[]})
  }
  const controller=returnToField(M,{notify:t=>orders.push(t)},()=>({next:()=>end}),x=>observations.push(x))
  return {M,s,controller,end,orders,observations}
}
test('without a front line the one-shot purchase is a guard, never a second troop next turn',()=>{
  const {controller,s,end,observations,orders}=demo()
  const turn=controller(s)
  assert.deepEqual(turn.next(s),{kind:'recruit',type:'guard',x:0,y:1,z:0})
  assert.equal(turn.next(s),end)
  assert.equal(controller({...s,round:6}).next(),end)
  assert.deepEqual(observations.map(t=>t.mode),['convert'])
  assert.equal(orders.length,1)
})
test('do not bypass depleted funds, capacity, direct attack or an unrestricted economy',()=>{
  for(const reason of ['poor','full','under-fire','open']){
    const {controller,s,M,end,orders}=demo()
    if(reason==='poor')s.gold[0]=9
    if(reason==='full')M.atCapacity=()=>true
    if(reason==='under-fire')s.units.push({type:'bow',hp:19,x:4,y:2,side:1})
    if(reason==='open')M.townLimits=()=>({actions:0})
    assert.equal(controller(s).next(s),end)
    assert.equal(orders.length,0)
  }
})

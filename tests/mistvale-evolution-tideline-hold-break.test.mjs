import test from 'node:test'
import assert from 'node:assert/strict'
import {menu,retreat} from '../scripts/mistvale-evolution-tideline-hold-break.mjs'

const lord={x:4,y:0,z:0,id:1,mp:4}
const b={lord,s:{fog:true,get rng(){throw Error('hidden roll')}},foes:[],friends:[]}
const point=x=>({x,y:0,z:0})
const P={
  explored:(s,p)=>p.x<=6,
  mapOf:s=>({w:9,h:9,tiles:Array(9).fill('.........')}),
  distance:(a,p)=>Math.abs(p.x-a.x)+Math.abs(p.y-a.y),
  moves:()=>[1,2,6,7].map(x=>({...point(x),cost:Math.abs(x-4),path:[point(x)]})),
  evasion:(s,p)=>{assert.ok(p.x<=6);return 0},
  wildAt:(s,p)=>{assert.ok(p.x<=6);return p.x===1},
  v11Orders:{move:(u,p)=>({kind:'move',x:p.x,id:u.id})}
}
test('retreat checks surveyed routes and rejects wild encounters on either side',()=>{
  assert.equal(retreat(P,b,lord,{axis:1,reach:9}).x,6)
  assert.equal(retreat(P,b,lord,{axis:-1,reach:9}).x,2)
  assert.equal(retreat(P,b,lord,{axis:0,reach:0}),undefined)
  assert.equal(retreat(P,{...b,lord:{...lord,acted:true}},lord,{axis:1,reach:9}),undefined)
})
test('each time window pairs a stationary control with both distance and direction variants',()=>{
  const arms=menu([{n:1,report:{kills:1,own:[{removed:true,round:6}]}}])
  assert.equal(new Set(arms.map(t=>JSON.stringify(t))).size,15)
  for(const group of Map.groupBy(arms,t=>t.q.arm).values()){
    assert.deepEqual(group.map(t=>[t.q.axis,t.q.reach]),[[0,0],[1,9],[-1,9],[1,20],[-1,20]])
  }
})

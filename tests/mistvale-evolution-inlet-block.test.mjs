import test from 'node:test'
import assert from 'node:assert/strict'
import {pressure,retreat,modes} from '../scripts/mistvale-evolution-inlet-block-policy.mjs'
import {choose,split} from '../scripts/mistvale-evolution-inlet-block.mjs'

const lord={x:4,y:0,id:2,mp:2,hp:55,side:0}
const s={get rng(){throw Error('private')},get bag(){throw Error('no inventory in pressure estimates')},fog:false}
const P={
  mapOf:()=>({tiles:Array(9).fill('.........'),w:9,h:9,spawns:[{type:'leader',x:4,y:0,side:0}]}),
  distance:(u,v)=>Math.abs(u.x-v.x)+Math.abs(u.y-v.y),
  v7Context:()=>({ranked:[{goal:{x:1,y:0}}]})
}
const enemy=(x,mp)=>({u:{x,y:0},r:{reach:2,mp,attacks:[{damage:9,strikes:3}]}})
test('estimate several replenishments from visible movement without reading inventory',()=>{
  const p=pressure(P,{s,lord,foes:[enemy(36,5),enemy(120,5)]})
  assert.equal(p.runners.length,1)
  assert.equal(p.runners[0].cost,5)
  assert.equal(p.axes[0].x,36)
  const none=pressure(P,{s,lord,foes:[]})
  assert.equal(none.axes[0].x,1)
  assert.equal(new Set(modes).size,6)
})
test('a displacement only uses observed routes and excludes active hazards',()=>{
  const u={...P,evasion:()=>60,sight:()=>true,
    moves:()=>[1,2,3].map(x=>({x,y:0,path:[{x,y:0}],cost:1})),
    wildAt:(s,p)=>p.x===2,canScreen:()=>false,v11Orders:{move:(t,p)=>({kind:'move',x:p.x})}}
  const b={s,lord,foes:[enemy(6,4)],friends:[]}
  const p=pressure(u,b)
  p.field.safe=t=>t.x!==1&&t.x>=0&&t.y>=0&&t.x<=8&&t.y<=8
  const a=retreat(u,b,p,true)
  assert.equal(a.x,3)
})
test('the prefix keeps the lethal shot when contact and the attack are in the same round',()=>{
  const trace=[[0,5,{}],[1,5,{kind:'attack'}],[1,5,{}],[0,6,{}],[1,6,{kind:'attack'}],[1,6,{}],[0,7,{}]]
  const r={own:[{offset:1},{offset:4,removed:true}],incoming:[{offset:6}]}
  const p=split({trace},1,r)
  assert.equal(p.n,5)
  assert.equal(p.shots,2)
  const early=split({trace},1,{...r,own:[]})
  assert.equal(early.shots,0)
  assert.equal(early.n,1)
})
test('provider skips duplicates and keeps the best completed attack',()=>{
  const candidate=(kills,duplicate=false)=>({report:{kills,early:7,hit:6,own:[],alive:8},result:{losses:1},duplicate})
  const best=candidate(2)
  assert.equal(choose([candidate(3,true),candidate(0),best]),best)
})

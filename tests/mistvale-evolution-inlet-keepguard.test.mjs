import assert from 'node:assert/strict'
import test from 'node:test'
import {band,notice} from '../scripts/mistvale-evolution-inlet-keepguard-policy.mjs'
import {paths} from '../scripts/mistvale-evolution-inlet-keepguard-bridge.mjs'
import {reserve} from '../scripts/mistvale-evolution-inlet-keepguard-reserve.mjs'

function scene(){
  const spawn={side:1,type:'leader',x:30}
  const P={distance:(a,b)=>Math.abs(a.x-b.x),mapOf:()=>({spawns:[spawn]}),
    stats:u=>({mp:u.speed,reach:2,attacks:[{damage:7,strikes:4}]})}
  const b={s:{round:7,config:{victory:'leaders'},bag:{},fog:true},lord:{x:3},
    foes:[{u:{x:23,type:'archer'},r:{mp:6,reach:3}}],
    friends:[{id:1,hp:34,mp:1,speed:7,x:13},{id:2,hp:34,mp:5,speed:6,x:15}]}
  return {P,b,spawn}
}
test('count multiple refills without reading the opposing bag',()=>{
  const {P,b,spawn}=scene()
  assert.equal(notice(P,b).lines.length,1)
  assert.equal(notice(P,b).goal,spawn)
  assert.equal(notice(P,b).target,undefined)
  b.s.round=5
  assert.equal(notice(P,b),undefined)
})
test('in full fog the public castle may guide exploration but is not an attack target',()=>{
  const {P,b,spawn}=scene()
  b.foes=[]
  assert.equal(notice(P,b),undefined)
  b.s.bag.tailwind=1
  assert.equal(notice(P,b).goal,spawn)
  assert.equal(notice(P,b).target,undefined)
  b.s.config.victory='eliminate'
  assert.equal(notice(P,b),undefined)
})
test('only available own refills and unspent attackers count for a sortie',()=>{
  const {P,b,spawn}=scene()
  assert.deepEqual(band(P,b,spawn),[])
  b.s.bag.tailwind=1
  assert.deepEqual(band(P,b,spawn),[])
  b.s.bag.tailwind=2
  assert.equal(band(P,b,spawn).length,2)
  b.friends[1].acted=true
  assert.deepEqual(band(P,b,spawn).map(t=>t.u.id),[1])
})
test('full-map routes refuse fog and do not use enemy-occupied tiles as shot positions',()=>{
  const {P,b}=scene()
  const unit={x:0,y:0,hp:50,side:0},target={x:4,y:0,hp:50,side:1}
  assert.throws(()=>paths(P,b.s,unit,target),/Full map/)
  const foe={...target,x:3}
  P.canStand=()=>true
  P.mapOf=()=>({w:5,h:1,tiles:['.....']})
  P.sight=()=>true
  P.routes=(_,u,goals,traffic,pass)=>({goals,clear:pass(foe)})
  const result=paths(P,{fog:false,units:[unit,target,foe]},unit,target)
  assert.deepEqual(result,{goals:[{x:2,y:0,z:0}],clear:false})
})
test('a flask in stock does not suppress production of the second refill',()=>{
  const action={kind:'economy',op:'craft',type:'tailwind'},events=[]
  const M={moves(){},routes(){},explored(){},v4Visible:v=>v,economy:{quote:()=>true},v11Orders:{craft:()=>action}}
  const v={round:8,fog:false,bag:{tailwind:1}}
  const driver=reserve({until:3,radius:3,hire:'defend'},{depth:2,lead:'base'})(M,
    {notify:t=>events.push(t)},()=>assert.fail('premature delegation'),()=>{})
  assert.equal(driver(v).next(v),action)
  assert.equal(events[0].stock,1)
  assert.equal(v.bag.tailwind,1)
})

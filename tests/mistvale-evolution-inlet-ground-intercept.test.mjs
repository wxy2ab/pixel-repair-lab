import test from 'node:test'
import assert from 'node:assert/strict'
import {matrix,prepare} from '../scripts/mistvale-evolution-inlet-ground-intercept-policy.mjs'
import {ready} from '../scripts/mistvale-evolution-inlet-ground-intercept-team.mjs'

function scene(){
  const units=[
    {id:1,side:0,type:'leader',x:1,hp:50},
    {id:2,side:0,type:'falcon',x:3,hp:20,mp:8},
    {id:3,side:0,type:'sunwing',x:4,hp:32,mp:7},
    {id:4,side:1,type:'leader',x:17,hp:55}
  ]
  const v={units,phase:'playing',commands:[{used:false,points:3}],fog:true}
  const P={
    v4Visible:v=>v,explored:(_,u)=>!u.hidden,
    stats:u=>({mp:u.mp,reach:u.id===2?1:2,attacks:[{range:u.id===2?'melee':'ranged',reach:u.id===2?1:2,
      damage:u.id===4?15:8,strikes:u.id===2?5:4}]}),
    distance:(a,b)=>Math.abs(a.x-b.x),townLimits:()=>({actions:4}),
    usable:()=>true,v11Orders:{craft:()=>undefined},commandTypes:{charge:{cost:3}},
    recipients:(s,id)=>s.units.filter(u=>!u.side&&Math.abs(u.x-s.units.find(t=>t.id===id).x)<=1)
  }
  return {v,P}
}
test('the projected attack matrix discounts return fire and respects movement budgets',()=>{
  const {v,P}=scene(),friends=v.units.slice(1,3),u=v.units[3],t={u,r:P.stats(u)}
  assert.deepEqual(matrix(P,{friends},t,false),[])
  const rows=matrix(P,{friends},t,true)
  assert.equal(rows[0].bonus,10)
  assert.ok(rows[1].bonus<8)
  friends[0].acted=true
  assert.deepEqual(matrix(P,{friends},t,true).map(r=>r.id),[3])
})
test('order before dispersion, then reassess on the live board',()=>{
  const {v,P}=scene()
  const a=prepare(P,v,'squad')
  assert.deepEqual(a.ids,[2,3])
  assert.deepEqual(a.action,{kind:'order',order:'charge',id:2})
  v.units[2].x=6
  assert.equal(prepare(P,v,'squad'),undefined)
  assert.equal(prepare(P,v,'focus').action.id,2)
  assert.equal(prepare(P,v,'ranged').action.id,3)
})
test('no order with hidden target, spent pool, insufficient points or missing refill',()=>{
  for(const mutate of [
    v=>v.units[3].hidden=true,v=>v.commands[0].used=true,
    v=>v.commands[0].points=2,(_,P)=>P.usable=()=>false
  ]){
    const {v,P}=scene()
    mutate(v,P)
    assert.equal(prepare(P,v,'squad'),undefined)
  }
})
test('adjacent allies must both threaten the leader to launch the raid',()=>{
  const {v,P}=scene()
  assert.equal(ready(P,v),true)
  v.units[2].mp=1
  const proposal=prepare(P,v,'focus')
  assert.deepEqual(proposal.ids,[2,3])
  assert.equal(proposal.rows.length,1)
  assert.equal(ready(P,v),false)
})

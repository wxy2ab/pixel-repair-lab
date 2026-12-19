import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluateAttack,afterAttack,tally} from '../scripts/mistvale-evolution-expedition-audit.mjs'

test('Compare only legal modes on the actual square, with retaliation costs',()=>{
  const unit={id:1,training:{skill:'flurry'}},v={id:4}
  const M={stats:()=>({attacks:[{strikes:3},{strikes:4},{strikes:1}]}),
    economy:{has:()=>true},v11Orders:{lesson:()=>undefined},
    preview:(_,id,target,index)=>index===2?null:{attacker:index?10:9,defender:index?8:0},expected:x=>x}
  const a=evaluateAttack(M,{},unit,v,{attack:0})
  assert.ok(a.flurry&&a.direct)
  assert.equal(a.attacks.length,2)
  assert.equal(a.alternative,false)
  assert.equal(evaluateAttack(M,{},unit,v,{attack:1}).alternative,true)
})
test('A spent attack alone is insufficient evidence of a follow-up',()=>{
  const s={phase:'playing',units:[{id:1,hp:22,acted:true},{id:2,hp:3}]}
  const M={inReach:()=>true,stats:()=>({reach:3}),economy:{has:()=>true},usable:()=>false,
    v11Orders:{craft:()=>({op:'buy'})}}
  const reload=afterAttack(M,s,1,2)
  assert.equal(reload.available,'buy')
  const summary=tally([{flurry:0,horn:0,attacks:[{fromPolicy:true,assessment:{attacks:[{}]},reload}]}])
  assert.equal(summary.canRepeat,0)
  assert.equal(summary.canBuy,1)
  s.units[1].hp=0
  assert.equal(afterAttack(M,s,1,2),null)
})

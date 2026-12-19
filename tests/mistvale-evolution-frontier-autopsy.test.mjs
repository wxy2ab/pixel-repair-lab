import assert from 'node:assert/strict'
import test from 'node:test'
import {owner,flow,activity,compare,summarize,windowTotals,windows} from '../scripts/mistvale-evolution-frontier-autopsy.mjs'

function row(){
  const team=(n)=>({n,hp:n*20,face:n*10,local:n,localHP:n*20,losses:0,heal:1,ranged:2,screens:0,
    gold:40,needBuild:0,needProject:0,city:{complete:true}})
  const curve=Array.from({length:7},(_,i)=>({delta:i-3,teams:[team(10),team(5),team(8)],flows:[flow(),flow(),flow()]}))
  return {id:'1-2',players:3,seat:1,foe:0,killer:2,first:{k:1,actor:{type:'wolf'}},contact:[team(9),team(6),team(8)],curve}
}

test('回合轮转后识别物理席位，排除守卫和无目标',()=>{
  assert.equal(owner({side:2},2,3),1)
  assert.equal(owner({side:0},2,3),2)
  for(const u of [null,{side:-1},{guard:true,side:2}])assert.equal(owner(u,2,3),null)
})
test('招募、雇佣、合成和使用分别记账，时间段按左闭右开聚合',()=>{
  const r=row(),f=r.curve[3].flows[1]
  for(const a of [{kind:'hireHero',hero:'durn'},{kind:'recruit',type:'bow'},{kind:'economy',op:'craft',type:'cloak'},
    {kind:'equip',item:'cloak'},{kind:'use',item:'elixir'}])activity(a,f)
  f.losses=3
  f.incoming={0:4,2:1}
  r.curve[6].flows[1].hires=9
  const t=windowTotals(r,1,0,3)
  assert.deepEqual(t.newUnits,{durn:1,bow:1})
  assert.deepEqual([t.use.elixir,t.craft.cloak,t.equip.cloak,t.added,t.net,t.rounds],[1,1,1,2,-1,3])
  assert.equal(windows([r],0,3).own.multipleIncoming,1)
  assert.equal(windows([r],3,5).n,0)
})
test('首个交手方、击杀方和回合初、第一击前分别统计',()=>{
  const r=row(),s=summarize([r])
  assert.deepEqual(s.otherKiller,['1-2'])
  assert.equal(s.firstFoe[0].medianGap.n,-5)
  assert.equal(s.firstFoe.contact.medianGap.n,-3)
  assert.equal(s.eventualKiller.contact.medianGap.n,-2)
  assert.equal(compare([r])[0].own.rangedShare,0.4)
  assert.equal(s.firstFoe[5].own.healShare,null)
  assert.equal(s.firstFoe[5].medianGap.hp,null)
  assert.throws(()=>summarize([r,r]))
  r.curve.splice(1,1)
  assert.throws(()=>summarize([r]))
})

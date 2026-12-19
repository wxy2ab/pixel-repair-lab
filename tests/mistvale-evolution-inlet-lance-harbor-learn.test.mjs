import test from 'node:test'
import assert from 'node:assert/strict'
import {menu} from '../scripts/mistvale-evolution-inlet-lance-delay-policy.mjs'
import {decide,begin} from '../scripts/mistvale-evolution-inlet-lance-harbor-policy.mjs'
import {init,learn,teach,exportModel,leader,propose,options} from '../scripts/mistvale-evolution-inlet-lance-harbor-learn.mjs'
const eq=assert.deepEqual
const view=(n=2,incumbent='base')=>{
  const c={n,slots:2,trade:1,train:1,build:1,goal:'leaders',city:0,size:3,first:1,rich:1,race:2}
  const board=i=>new Proxy({army_hp:i*100,shop_gold:i*10,shop_income:i,contactCover:.15*i},{get:(t,k)=>t[k]??0})
  return {c,x:board(n),now:board(n+1),incumbent}
}
const initModel=()=>init([2,3,4].map(n=>view(n)))
const b={win:false,timeout:false,rounds:40,losses:6},y={win:true,timeout:false,rounds:23,losses:5}
const results={base:b,guild:y,line:b,foundry:y,caravan:b}
test('an early investment has no access to a future board or its commands',()=>{
  const model=exportModel(initModel(),'defer')
  const v={...view(),get now(){throw Error('read future')},get results(){throw Error('read labels')}}
  model.early.all.utility.caravan[0]=1
  eq(begin(model,v),'caravan')
  eq(decide(model,v),'caravan')
  eq(begin(model,{...view(),c:{slots:0}}),'base')
  eq(begin(model,{...view(),x:null}),'base')
  model.early.all.utility.caravan[0]=0
  model.early.all.utility.wait[0]=1
  eq(begin(model,v),'base')
  eq(decide(model,{...view(),now:null}),'base')
})
test('only the choice committed at R5 earns the wait target, including losses',()=>{
  const s=initModel(),v=view(),p=propose(s,v,'delay')
  eq(p.wait,'base')
  const frozen=exportModel(s,'defer')
  learn(s,v,p,results,true)
  const w=s.early.all.utility
  assert.ok(w.foundry[0]>w.wait[0])
  eq(w.wait,w.caravan)
  assert.ok(s.late.all.utility.guild[0]>s.late.all.utility.line[0])
  eq(frozen.early.all.utility.foundry[0],0)
  eq([s.early.count,s.late.count],[1,1])
})
test('full outcome contract and conditional probabilities distinguish flips and reversals',()=>{
  const s=initModel(),v=view()
  assert.throws(()=>learn(s,v,propose(s,v,'keep'),{...results,line:null}),/Incomplete/)
  assert.throws(()=>teach(s.late,menu,{},results,-1),/weight/)
  learn(s,v,propose(s,v,'keep'),results)
  assert.ok(s.late.lose.base.guild[0]>.19)
  assert.ok(s.late.win.guild.base[0]>.41)
  eq(s.late.win.base.guild[0],.41)
  eq(s.late.lose.guild.base[0],.19)
})
test('compact inference matches the training route, including an economic incumbent',()=>{
  const s=initModel(),vs=[view(2),view(3,'caravan'),view(4,'guild')]
  for(let i=0;i<28;i++)for(const v of vs)learn(s,v,propose(s,v,'keep'),results,true)
  for(const v of vs)for(const k of Object.keys(options)){
    const model=JSON.parse(JSON.stringify(exportModel(s,k)))
    eq(decide(model,v),propose(s,v,k).routes.auto)
    assert.ok(!('C' in model.early))
  }
  eq(leader({delay:{flips:4,lost:6,late:1}}),'keep')
})

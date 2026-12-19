import test from 'node:test'
import assert from 'node:assert/strict'
import {effects,decide} from '../scripts/mistvale-evolution-inlet-lance-harbor-effect.mjs'
import {init,exportPlayer,predict,teach} from '../scripts/mistvale-evolution-inlet-lance-harbor-fit.mjs'
import {audit} from '../scripts/mistvale-evolution-inlet-lance-harbor-shadow.mjs'
import {menu} from '../scripts/mistvale-evolution-inlet-lance-delay-policy.mjs'
const eq=assert.deepEqual
function fixture(n){
  const c={n,slots:1,trade:1,train:1,build:1,goal:'leaders',city:0,size:3,first:1,rich:1,race:2}
  const board=i=>new Proxy({army_hp:100*i,shop_income:4*i,army_ranged:3,enemy_n:i,eta:i},{get:(o,k)=>o[k]??0})
  const view={c,incumbent:'base',x:board(1),now:board(n)}
  const x=new Proxy({'line/guards':1,'line/paid':n,'guild/heroes':1,'guild/cost':20,'base/cash':n},{get:(o,k)=>o[k]??0})
  return {view,x}
}
const data=[2,3,4].map(fixture),b={win:false,losses:2,rounds:11,timeout:false},y={...b,win:true}
test('shared action effects are centered across plans and exclude replay labels',()=>{
  const {view,x}=data[0],q=effects(view,x)
  for(const k of Object.keys(q.base))assert.ok(Math.abs(menu.reduce((s,a)=>s+q[a][k],0))<1e-10)
  assert.ok(q.line.screen>q.guild.screen)
  eq(effects({...view,results:{base:y},seed:612,terrain:'unknown'},x),q)
  assert.throws(()=>effects(view,{}),/Missing/)
})
test('a projected action is only credited for a matching prefix, including the correct acting seat',()=>{
  const a={kind:'move',x:2},b={kind:'recruit'}
  const q={orders:[a,b],applied:1,stop:'unknown'}
  eq(audit(q,[[1,5,a],[1,5,b]],0,1).matched,2)
  eq(audit(q,[[1,5,a],[0,5,b]],0,1).matched,1)
  eq(audit(q,[[1,5,b],[1,5,a]],0,1).matched,0)
})
test('packed policy matches simulation, does not mutate, and cannot replace early buildings',()=>{
  const s=init(data),before=exportPlayer(s,'both')
  for(let j=0;j<36;j++)teach(s,data[j%3],{base:b,line:y,guild:b})
  const p=JSON.parse(JSON.stringify(exportPlayer(s,'both')))
  for(const {view,x} of data){
    const r=decide(p,view,x)
    eq(r,predict(p,{view,x}).routes.auto)
    eq(r,'line')
    eq(decide(before,view,x),'base')
    eq(decide(p,{...view,now:null},null),'base')
    eq(decide(p,{...view,incumbent:'foundry'},null),'foundry')
  }
  assert.throws(()=>teach(s,data[0],{base:y,guild:b}),/Missing alternative/)
})

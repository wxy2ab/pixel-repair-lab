import test from 'node:test'
import assert from 'node:assert/strict'
import {create,options,feedback,rank,replay} from '../scripts/mistvale-evolution-inlet-lance-harbor-optimizer.mjs'
import {init,exportPlayer} from '../scripts/mistvale-evolution-inlet-lance-harbor-fit.mjs'
import {chooseAll,compare} from '../scripts/mistvale-evolution-inlet-lance-harbor-strong.mjs'
const eq=assert.deepEqual
function fixture(n){
  const c={n,slots:1,trade:1,train:1,build:1,goal:'leaders',city:0,size:3,first:1,rich:1,race:2}
  const board=i=>new Proxy({army_hp:100*i,shop_income:4*i,army_ranged:3,enemy_n:i,eta:i},{get:(o,k)=>o[k]??0})
  const view={c,incumbent:'base',x:board(1),now:board(n)}
  const x=new Proxy({'line/guards':1,'line/paid':n,'guild/heroes':1,'guild/cost':20,'base/cash':n},{get:(o,k)=>o[k]??0})
  return {view,x}
}

const data=[2,3,4].map(fixture),player=init(data),policy=exportPlayer(player,'both')
const b={win:false,losses:6,rounds:11,timeout:false,actions:10,hash:'b'}
const win={...b,win:true,hash:'g'},fast={...win,losses:5,rounds:8,hash:'l'}
const ys={base:b,guild:win,line:fast},zero={base:0,guild:0,line:0}
const scores={both:zero,prior:zero}
test('player plans never look at results, parent or search order, even indirectly',()=>{
  const t={seat:0,...data[0],live:true,original:'base'}
  const s={player,search:create(policy.shared)}
  const p=chooseAll(s,policy,[t])
  const forbidden=()=>{throw Error('future outcome')}
  Object.defineProperties(t,{parent:{get:forbidden},outcome:{get:forbidden},results:{get:forbidden}})
  s.search.rescue.dry=20
  eq(chooseAll(s,policy,[t]),p)
})
test('search separates rescuing losses and improving wins, and rejects missing outcomes',()=>{
  const s=create(policy.shared),q=options(s,data[0]),before=structuredClone(s.polish)
  assert.throws(()=>feedback(s,q,b,{base:b,guild:win},null),/Incomplete/)
  eq(s,create(policy.shared))
  const labels={base:b,guild:b,line:win}
  const old=rank(s,q,scores,b)
  feedback(s,q,b,labels,old)
  eq(rank(s,q,scores,b).trained,'line')
  eq(s.polish,before)
  for(let i=0;i<4;i++)feedback(s,q,b,{base:b,guild:b,line:b},old)
  eq(rank(s,q,scores,b).explore,true)
  feedback(s,q,b,ys,old)
  eq(rank(s,q,scores,b).explore,false)
})
test('an incomplete attempt earns nothing and cannot serve as an improved parent',()=>{
  eq(replay('base',ys,'guild',9),{cap:9,spent:9,hit:0,rescue:0,polish:0,completed:0,twice:0,best:'b'})
  const a=replay('base',ys,'guild',19)
  eq([a.spent,a.completed,a.hit,a.twice,a.rescue,a.best],[19,1,1,0,1,'g'])
  const c=replay('base',ys,'guild',20)
  eq([c.spent,c.completed,c.hit,c.twice,c.rescue,c.best],[20,2,1,1,1,'l'])
  const d=replay('guild',ys,'line',20)
  eq([d.rescue,d.polish,d.twice,d.best],[0,1,0,'l'])
  assert.throws(()=>replay('base',ys,'base',31))
})
test('counterfactual economic openings never earn credit for a late change',()=>{
  const row={live:true,routes:{keep:'base',auto:'line'},ys,pick:{explore:false},arms:{line:{added:true}},
    runs:{trained:replay('base',ys,'guild',20)}}
  const t=compare([{...row,live:false},row])
  eq([t.trained,t.exposed,t.added,t.play.auto.wins,t.play.auto.rescue,t.search.trained.cap],[2,1,1,1,1,20])
})

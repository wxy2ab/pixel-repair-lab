import assert from 'node:assert/strict'
import test from 'node:test'
import {actions} from '../scripts/mistvale-evolution-inlet-ferry-lineup.mjs'
import {input,step} from '../scripts/mistvale-evolution-inlet-lance-breakwater-duel-policy.mjs'
import {create,player,lock,replay,learn} from '../scripts/mistvale-evolution-inlet-lance-breakwater-duel-search.mjs'
import {summarize} from '../scripts/mistvale-evolution-inlet-lance-breakwater-duel.mjs'

import {compare} from '../scripts/mistvale-evolution-inlet-lance-breakwater-forward.mjs'
import {pairedDifferences,playerSample} from '../scripts/mistvale-evolution-inlet-lance-breakwater-report.mjs'

const eq=assert.deepEqual,b={win:false,actions:10,timeout:false,rounds:5,losses:3}
const y={...b,win:true}
const make=k=>Object.fromEntries(actions.map((a,j)=>[a.name,k(j)]))
const board=new Proxy({city:0},{get:(o,k)=>o[k]??.1})
const x={1:board,4:board,6:board},offset={1:0,4:2,6:4}
test('duel option at each observation is independent of all later windows',()=>{
  const state=create(x),q=player(state)
  for(const r of [1,4,6]){
    const protectedView=new Proxy(x,{get:(x,k)=>{if(+k>r)throw Error('Too early');return x[k]}})
    eq(step(q.w,protectedView,r,'patient'),'base')
    eq(input(protectedView,r),input(x,r))
  }
  const t={b,x,trials:make(j=>({y:j?b:y}))}
  learn(state,t,lock(q,x))
  eq(player(state).pick,'base')
  eq(q,player(create(x)))
})
test('search order cannot read an unpaid label, reuse an alternative or exceed the cap',()=>{
  const history=[],ctx={x,b,offset,get trials(){throw Error('unpaid')}}
  const t={b,x,trials:make(j=>({y:j?b:y}))}
  const s=create(x)
  learn(s,t,lock(player(s),x))
  history.push(...s.data)
  for(const method of ['price','adaptive']){
    const calls=[]
    const usage=replay(history,ctx,method,(a,k,room)=>{
      assert.ok(!calls.includes(a))
      calls.push(a)
      if(calls.length===1)return {paid:10-k,y}
      return {paid:room}
    })
    eq([usage.spent,usage.best.length,usage.log.at(-1).status,calls.length],[20,1,'cap',2])
    const record=summarize([{results:{base:b},runs:{demo:usage}}])
    eq([record.cap,record.search.demo.completed,record.search.demo.rescue],[20,1,1])
  }
})
test('early wins can be strictly improved again after a paid comparison',()=>{
  const q=replay([],{x,b,offset},'adaptive',(_,k,room)=>{
    const paid=10-k
    if(room<paid)return {paid:room}
    return {paid,y:{...y,losses:room===20?3:1}}
  })
  eq(q.best.length,2)
  eq(q.spent,20)
})
test('paired differences resample whole maps and count each seat once',()=>{
  const hit={best:['a','b']},miss={best:[]}
  const rows=[
    {i:11,seat:0,results:{base:b},runs:{adaptive:hit,ferry:miss,table:hit}},
    {i:11,seat:1,results:{base:y},runs:{adaptive:miss,ferry:hit,table:miss}}
  ]
  const {ferry,table}=pairedDifferences([rows])
  eq(ferry.loss,{gained:1,lost:0,net:1,interval:[1,1]})
  eq(ferry.win,{gained:0,lost:1,net:-1,interval:[-1,-1]})
  eq(ferry.all,{gained:1,lost:1,net:0,interval:[0,0]})
  eq(table.all,{gained:0,lost:0,net:0,interval:[0,0]})
  assert.throws(()=>pairedDifferences([[rows[0],rows[0]]]))
})
test('forward split selects by the parent, even when a trial flips the outcome',()=>{
  const names=actions.map(a=>a.name).reverse()
  for(const parent of [b,y]){
    const runs=compare({b:parent,x,offset},[],{orders:{auto:names,table:names}},()=>({y}))
    assert.equal(runs.split,parent.win?runs.ferry:runs.adaptive)
    for(const r of Object.values(runs))assert.ok(r.spent<=2*parent.actions)
  }
})
test('player is measured only on the scheduled complete seat and never gets the best result for free',()=>{
  const routes={base:'base',direct:actions[0].name,patient:'base',safe:'base',auto:'base'}
  const ticket={full:0,choices:[{routes},{routes}]}
  const a={seat:0,full:true,trials:make(j=>({y:j?b:y})),results:{base:b}}
  const z={seat:1,full:false,trials:{},results:{base:y}}
  const r=playerSample(3,ticket,[a,z])
  eq([r.results.direct.win,r.results.auto.win],[true,false])
  eq(playerSample(2,{full:null},[{...a,full:false},z]),null)
  assert.throws(()=>playerSample(7,ticket,[a,z]))
  assert.throws(()=>playerSample(3,ticket,[{...a,trials:{}},z]))
})

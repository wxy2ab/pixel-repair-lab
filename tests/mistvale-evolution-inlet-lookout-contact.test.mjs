import assert from 'node:assert/strict'
import test from 'node:test'
import {pointAt,core,forecast,decide} from '../scripts/mistvale-evolution-inlet-lookout-contact-policy.mjs'

const eq=assert.deepEqual
const keys=['round','players']
const x={players:2,round:7,fog:'off',flags:'111',actions:1,early:0,own:10,visible:6,fronts:1,
  leader:1,exposure:0,screen:2,healer:1,ranged:4,ready:1,volley:2,againstLord:0,threat:0,boost:0,
  ratio:1,counter:0,order:1,distance:4}
const tree=(bias,nx=32)=>({bias,nx,trees:[]})
const option={won:tree([.4,0]),lost:tree([.35,0])}
const gate={base:tree([.8]),focus:option,paired:option}
const board={keys,forest:tree([.1],2)}

test('an observation before this very command is valid and no future vector is read',()=>{
  const a={offset:21,x:{round:4,players:2}},b={offset:44,x:{round:7,players:2}}
  const future={offset:65,get x(){throw Error('future board')}}
  eq(pointAt([a,b,future],44,keys),b)
  eq(pointAt([a,b,future],43,keys),a)
  eq(pointAt([a,b,future],20,keys),null)
  eq(pointAt([a,b,future],null,keys),null)
  assert.throws(()=>pointAt([b,a],44,keys))
})

test('a sealed alternative uses spent minus one and model key order',()=>{
  const p={round:7,spent:45,x:[7,2]}
  eq(pointAt([p],44,keys),{offset:44,x:{round:7,players:2}})
  eq(pointAt([p],43,keys),null)
  assert.throws(()=>pointAt([{...p,x:[7]}],44,keys))
  assert.throws(()=>pointAt([{...p,round:4}],44,keys))
})

test('substituting only the estimated continuation probability can reverse the decision',()=>{
  eq(core(x).length,32)
  const pred=forecast(gate,board,{...x,get results(){throw Error('future')}},
    {round:7,players:2,get win(){throw Error('terminal')}})
  eq(pred.p,{core:.8,lookout:.1})
  eq(pred.arms.map(a=>a.k),['focus','paired'])
  eq(decide(pred,'core',.10),'base')
  eq(decide(pred,'lookout',.10),'focus')
  eq(decide(pred,'lookout',.50),'base')
  assert.throws(()=>forecast(gate,board,x,{round:10,players:2}))
  assert.throws(()=>forecast(gate,board,x,{round:7,players:3}))
})

test('both policies preserve the chosen opening without a visible observation or contact',()=>{
  for(const name of ['core','lookout']){
    eq(decide(forecast(null,null,x,null),name,0),'base')
    eq(decide(forecast(null,null,null,{round:4,players:2}),name,0),'base')
  }
})

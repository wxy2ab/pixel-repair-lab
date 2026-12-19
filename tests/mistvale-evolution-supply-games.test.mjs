import test from 'node:test'
import assert from 'node:assert/strict'
import {prices,pair} from '../scripts/mistvale-evolution-supply-menu.mjs'
import {reviewed,summarize} from '../scripts/mistvale-evolution-supply-games.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'

test('budget uses actual liquid gold and owned ingredients at the public sale price',()=>{
  const M={ecoStock:()=>({wood:3}),economy:{prices:()=>({buy:7,sell:2})}},s={gold:[12,800]}
  assert.deepEqual(prices(M,s,{gold:5,wood:3}),{bill:{gold:5,wood:3},value:11,reserve:7})
  assert.equal(prices(M,s,{gold:13}),undefined)
  assert.equal(prices(M,s,{wood:4}),undefined)
})
test('choose two executable spending families before two variants of one purchase',()=>{
  const hero={mode:'hero',action:{kind:'hireHero',hero:'a'}}
  const mage={mode:'hero',action:{kind:'hireHero',hero:'b'}}
  const recruit={mode:'recruit',action:{kind:'recruit',type:'archer'}}
  assert.deepEqual(pair([hero,mage,recruit]),[hero,recruit])
  assert.deepEqual(pair([hero,hero,mage]),[hero,mage])
  assert.deepEqual(pair([]),[])
})
function sample(){
  const act={kind:'hireHero',hero:'a'},original={kind:'recruit',type:'archer'}
  const bill={gold:11,gem:1}
  const point={offset:1,round:5,original,picks:[{mode:'hero',action:act,bill,reserve:2}],
    context:{gold:13,stock:{gem:1}},options:[[act]]}
  function record(action,winner){
    const trace=[[0,5,{kind:'end'}],[1,5,action]]
    return {terrain:'map',combat:43,trace,hash:traceHash(trace),result:{
      commands:[1,1],winner,reason:'expedition',rounds:5,losses:[0,0]}}
  }
  const job={proof:{row:{seat:1}},base:record(original,0)}
  const event={offset:1,round:5,action:act,stage:'supply-hero',original,budget:{gold:13,bill,reserve:2}}
  return {job,point,data:{...record(act,1),issued:1,events:[event]}}
}
test('verify the seat, combat stream, prefix, actual price and exact fork command',()=>{
  const {job,point,data}=sample()
  assert.equal(reviewed(job,point,0,data).win,true)
  for(const alter of [
    x=>x.data.combat++,
    x=>x.job.proof.row.seat=0,
    x=>x.data.trace[0][1]++,
    x=>x.data.trace[1][2]={kind:'end'},
    x=>x.point.context.stock.gem=0,
    x=>x.data.events[0].budget.reserve++,
    x=>x.data.issued=0
  ]){
    const x=sample()
    alter(x)
    x.data.hash=traceHash(x.data.trace)
    assert.throws(()=>reviewed(x.job,x.point,0,x.data),assert.AssertionError)
  }
})
test('two winning alternative expenses count as one recovered assignment',()=>{
  const attempts=['hero','recruit'].map(mode=>({mode,result:{win:true,rounds:9}}))
  const rows=[{id:'one',players:2,victory:'leaders',original:{kind:'recruit'},attempts},
    {id:'two',attempts:[]}]
  const t=summarize('id',rows)
  assert.deepEqual(t.recovered,['one'])
  assert.equal(t.attempts,2)
  assert.equal(t.wins.length,2)
  assert.deepEqual(t.missing,['two'])
})

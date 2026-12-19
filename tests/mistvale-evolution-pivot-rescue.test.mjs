import test from 'node:test'
import assert from 'node:assert/strict'
import {learn,forecast,menu,bands,estimate,search,compare,runOrder} from '../scripts/mistvale-evolution-pivot-rescue.mjs'
const done=(name,win,rounds=22,timeout=false)=>({win,timeout,rounds,actions:800,hash:name})
const row={i:0,players:3,seat:0,state:{round:19,change:{byUs:true}},outcomes:{
  stay:done('s',false),pressure:done('p',false),flank:done('f',false),
  reinforce:done('r',true),drive:done('d',true)}}
const seen={players:3,state:row.state,source:row.outcomes.stay}
test('no branch on a successful first game, no phantom second enemy in a duel',()=>{
  assert.equal(forecast({}, {...seen,source:done('win',true)}),null)
  assert.deepEqual(menu({players:2,state:null}),['pressure'])
  assert.deepEqual(menu({players:4,state:null}),['pressure','flank'])
  assert.equal(forecast({},{...seen,players:2}).length,1)
})
test('a public pivot and loss timing select nested failure strata',()=>{
  assert.deepEqual(bands(seen),['contact','collapse','collapse/1'])
  assert.deepEqual(bands({...seen,source:done('a',false,36,true)}),['contact','limit','limit/1'])
  assert.deepEqual(bands({...seen,source:done('a',false,36)}),['contact','late','late/1'])
  assert.throws(()=>bands({...seen,source:done('a',true)}))
})
test('failures condition only the remaining legal alternatives and never double count an example',()=>{
  const net=learn({},[row])
  const before=estimate(net,seen,[],'reinforce')
  assert.equal(before.n,1)
  assert.equal(before.p,2/6)
  assert.equal(estimate(net,seen,['flank','pressure'],'reinforce').n,1)
  assert.deepEqual(estimate(net,seen,['flank','pressure'],'reinforce'),estimate(net,seen,['pressure','flank'],'reinforce'))
  assert.equal(estimate(net,seen,['drive'],'reinforce').n,0)
  assert.equal(estimate(net,seen,['pressure'],'pressure').n,0)
  assert.equal(learn(net,[row])['contact||drive'].n,2)
  assert.equal(net['contact||drive'].n,1)
})
test('older failed starts influence the order, unopened scores cannot be queried',()=>{
  const net=learn({},Array(12).fill(row))
  const blind={...seen,get outcomes(){throw Error('Future outcomes read')}}
  assert.equal(forecast(net,blind)[0].order[0],'reinforce')
  for(const [j,t] of forecast(net,blind).entries()){
    assert.equal(t.order.length,j+1)
    assert.equal(new Set(t.order).size,j+1)
    assert.ok(t.cost>0&&t.p>=0&&t.p<=1)
  }
  assert.throws(()=>search(net,blind,0))
})
test('all alternatives converge at complete coverage, charging attempts until the first win',()=>{
  const plans=forecast(learn({},Array(12).fill(row)),seen)
  const {results}=compare(row,plans,4)
  assert.ok(Object.values(results).every(t=>t.win))
  assert.equal(results.adaptive.actions,1600)
  assert.equal(results.pressure.actions,3200)
  assert.equal(results.local.actions,1600)
  assert.throws(()=>runOrder(row.outcomes,['pressure','pressure']))
  assert.throws(()=>runOrder(row.outcomes,['stay']))
  assert.throws(()=>compare(row,null,2))
})
test('conditioning on sparse classes borrows information but retains a local difference',()=>{
  const net=learn({},[row,{...row,outcomes:{...row.outcomes,stay:done('s',false,30,true),reinforce:done('r',false)}}])
  assert.equal(estimate(net,seen,[],'reinforce').n,2)
  assert.equal(estimate(net,seen,[],'reinforce').p,2/7)
  assert.throws(()=>estimate({'collapse/1||drive':{n:1,wins:0,actions:30}},seen,[],'drive'))
})

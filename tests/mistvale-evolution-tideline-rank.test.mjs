import test from 'node:test'
import assert from 'node:assert/strict'
import {fit,fixed,state,category,next,evaluate,arms} from '../scripts/mistvale-evolution-tideline-rank.mjs'
import {priority} from '../scripts/mistvale-evolution-tideline-growth.mjs'
import {value,enlist} from '../scripts/mistvale-evolution-tideline-draft.mjs'
import {prepare} from '../scripts/mistvale-evolution-tideline-march.mjs'

const game=(hash,win=false,rounds=11,losses=3)=>({hash,win,rounds,losses})
function seat(stage,gains,index=1,i=index){
  const results={prior:game('old')}
  for(const arm of arms)results[arm]=game(arm,gains.includes(arm))
  return {stage,players:4,i,index,seat:1,fog:'all',results}
}
test('retain distinct, complementary paths even within one execution family',()=>{
  const rows=[1,2,3,4,5,6].map(i=>seat('hit',i<=3?['early','stores']:['reserve'],i))
  const model=fit(rows)
  const pair=fixed(model.data)
  assert.ok(pair.includes('reserve'))
  assert.ok(pair.includes('early')||pair.includes('stores'))
  assert.equal(new Set(pair).size,2)
  assert.equal(model.data.length,6)
})
test('a target must fall before a chase can be a different path',()=>{
  assert.equal(state(2,{kills:1}),'duel')
  assert.equal(state(3,{kills:0,hit:5}),'hit')
  assert.equal(state(4,{kills:0}),'none')
  assert.equal(state(4,{kills:1}),'killed')
  const model=fit([seat('killed',['chase'])])
  for(const stage of ['hit','none','duel']){
    const tried=[],row=seat(stage,[])
    const result=evaluate(model,row,arm=>{tried.push(arm);return row.results[arm]})
    assert.equal(result.gain,false)
    assert.ok(tried.every(a=>!['chase','wheel'].includes(a)))
    assert.equal(new Set(tried).size,2)
  }
})
test('condition the second choice on the first result and count repeated play as paid',()=>{
  const rows=[1,2,3,4].map(i=>seat('hit',i%2?['stores','reserve']:['early'],i))
  const model=fit(rows),q={stage:'hit',players:4,fog:'all',won:false}
  assert.equal(next(model,q,{stores:'gain'}).arm,'reserve')
  assert.equal(next(model,q,{stores:'late'}).arm,'early')
  const row=seat('hit',[])
  const r=evaluate(model,row,()=>row.results.prior)
  assert.deepEqual([r.tried.length,r.duplicates,r.gain],[2,2,false])
})
test('one lucky batch cannot change the deployment model',()=>{
  const data=[1,2,3,4].map(i=>seat('killed',['wheel'],1,i))
  assert.equal(fit(data).policy[4].pick,'prior')
  const t=fit([...data,seat('killed',['wheel'],2,5)])
  assert.equal(t.policy[4].pick,'wheel')
  assert.equal(t.policy[3].pick,'prior')
})
test('do not reward a faster finish that cost extra troops',()=>{
  const b=game('a',true)
  assert.equal(category(b,b),'same')
  assert.equal(category(b,game('b',true,9,4)),'trade')
  assert.equal(category(b,game('c',true,11,2)),'gain')
  assert.equal(category(b,game('d',false,7,1)),'early')
})
test('a formation gap changes purchase value and pressure overrides investments',()=>{
  const r={attacks:[{strikes:2,damage:4,reach:2}],hp:27,mp:5}
  assert.ok(value(r,14,true,true)>value(r,14,false,true))
  assert.equal(value(r,14,true,false),value(r,14,false,false))
  assert.equal(priority({},{direct:true},{}),undefined)
  assert.equal(priority({townBlocked:()=>true},{direct:false,foes:[]},{}),undefined)
})
test('preserve the first four turns and respect the experiment boundary',()=>{
  const ref=()=>({x:1}),M={townLimits:v=>({actions:v.cap})}
  for(const q of ['company','hero']){
    const act=enlist(M,{},ref,()=>assert.fail(),{role:q,until:12})
    for(const v of [{cap:1,round:4},{cap:0,round:6},{cap:1,round:13}])assert.deepEqual(act(v),ref())
  }
  const act=prepare(M,{},ref,()=>assert.fail(),{},null)
  for(const v of [{config:{victory:'leaders'},cap:1},{config:{victory:'eliminate'},cap:0}])
    assert.deepEqual(act(v),ref())
})

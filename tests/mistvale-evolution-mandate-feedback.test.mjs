import test from 'node:test'
import assert from 'node:assert/strict'
import {assess,offers,prefix,promotes,replay,teach,warm} from '../scripts/mistvale-evolution-mandate-feedback.mjs'
import {compare} from '../scripts/mistvale-evolution-mandate-rehearse.mjs'

const g=(win=false,rounds=50,losses=12)=>({win,rounds,losses,actions:rounds*3,timeout:false})
const e=(arm,offset)=>({offset,arms:arm===1?[1,2]:[arm],x:Array(({1:64,3:55,4:69})[arm]).fill(1)})
const make=()=>({events:[e(3,9),e(1,12),e(4,12)],key:'a',games:[g(),g(),g(true),g(),g(true,38)]})
const model=(n,score)=>({n,trees:[[score,0,0]],mean:[score,0,0]})
const gate=pick=>({margin:0,risk:0,models:Object.fromEntries([1,2,3,4].map(arm=>[arm,model(e(arm===2?1:arm,0).x.length+3,+(arm===pick))]))})
function rank(first,second){
  return Object.fromEntries([0,1,2,3,4].map(arm=>[arm,model(25+(arm?e(arm===2?1:arm,0).x.length:69),
    arm===first?1:arm===second?.8:0)]))
}
test('a commitment hides even later offers at the same command offset',()=>{
  const r=make()
  assert.deepEqual(prefix(r,2),r.events.slice(0,2))
  assert.deepEqual(prefix(r,0),r.events)
  assert.throws(()=>prefix(r,5))
  Object.defineProperty(r.events,2,{get(){throw Error('future event')}})
  for(const arm of [2,4])Object.defineProperty(r.games,arm,{get(){throw Error('untried game')}})
  Object.defineProperty(r,'later',{get(){throw Error('future slot')}})
  const t=replay(r,1,rank(3,0))
  assert.deepEqual(t.history.map(t=>t.arm),[1,3,0])
  assert.deepEqual(teach(r.key,t).map(t=>t.arm),[3,1])
})
test('second retry sees only the already tried alternative and cannot repeat it',()=>{
  const r=make(),a={arm:0,game:r.games[0]},b={arm:4,game:r.games[4]}
  assert.deepEqual(offers(r.events,[a]).map(t=>t.arm),[1,3,4,2])
  const next=offers(r.events,[a,b])
  assert.deepEqual(next.map(t=>t.arm),[1,3,2])
  assert.equal(next[0].x[15],1)
  assert.equal(offers(r.events,[a])[0].x[15],0)
  assert.deepEqual(replay(r,0,rank(4,1)).history.map(t=>t.arm),[0,4,1])
})
test('do not assign a sign to the final decision until rollback is observed',()=>{
  const r=make(),t=replay(r,1,rank(3,2))
  assert.deepEqual(t.history.map(t=>t.arm),[1,3,2])
  assert.deepEqual(teach(r.key,t).map(t=>t.arm),[3])
  const compared=teach(r.key,replay(r,1,rank(0,2)))
  assert.deepEqual(compared.map(t=>[t.arm,...t.y.slice(1)]),[[1,0,0],[2,1,0]])
  assert.deepEqual(compared[0].x.slice(-3),[0,1,0])
})
test('equal attempt counts, no loss of a win and repeated improvements',()=>{
  const r=make()
  r.games[0]=g(true,51)
  const a=assess([r],gate(0),rank(2,4)),b=assess([r],gate(0),null)
  assert.deepEqual(a.result.cost,[1,1])
  assert.deepEqual(a.result.improved,[1,1])
  assert.deepEqual(a.result.solved,[1,1])
  assert.equal(replay(r,0,rank(2,4)).best.rounds,38)
  assert.equal(promotes(b.result,a.result),false)
  assert.throws(()=>promotes(b.result,{...a.result,cost:[1,2]}))
})
test('a missing window gives no retries and a single event may only allow rollback',()=>{
  const r=make()
  assert.equal(replay(r,3,null).history.length,2)
  r.events=[]
  const a=assess([r],gate(0),null)
  assert.deepEqual(a.decisions,[[0]])
  assert.deepEqual(a.result.cost,[0,0])
  assert.deepEqual(warm([r]),{policy:[],search:[]})
})
test('challenger labels never enter feedback and two search budgets are gated separately',()=>{
  const r=make(),old={gate:gate(0),ranker:null},trial={gate:gate(2),ranker:rank(4,2)}
  const {feedback,result}=compare([r],old,trial)
  assert.ok(result.live&&result.search)
  assert.deepEqual(feedback.search.map(t=>t.arm),[1,3])
  assert.deepEqual(feedback.policy.map(t=>t.arm),[3,1])
  assert.equal(promotes({...result.old,solved:[0,2]},result.trial),false)
  const data=warm([r])
  assert.equal(data.policy.length,4)
  assert.deepEqual([...new Set(data.search.filter(t=>t.arm===0).map(t=>t.x.length))],[94])
})

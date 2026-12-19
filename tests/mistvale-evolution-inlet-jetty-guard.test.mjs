import test from 'node:test'
import assert from 'node:assert/strict'
import {features,pick,example} from '../scripts/mistvale-evolution-inlet-jetty-guard.mjs'
import {study} from '../scripts/mistvale-evolution-inlet-jetty-coach.mjs'

const unit=(x,type,side=0)=>({type,side,hp:5,x})
test('R4 uses only explored foes and own supplies',()=>{
  const v={config:{sides:2,victory:'leaders',fog:'partial',richness:1,size:2},round:4,fog:true,
    bag:{tailwind:2},units:[unit(0,'leader'),unit(1,'bow')]}
  const M={v4Visible:v=>v,stats:()=>({mp:2,reach:2}),distance:(a,b)=>Math.abs(a.x-b.x),explored:(s,u)=>u.x<4}
  const x=features(M,v)
  assert.equal(x.length,16)
  v.units.push(unit(4,'leader',1))
  assert.deepEqual(features(M,v),x)
  v.units[2].x=3
  assert.notDeepEqual(features(M,v),x)
  v.round++
  assert.equal(features(M,v),null)
})
const outcome=(win,actions=10)=>({win,actions})
const success=(cost=10)=>({base:outcome(false),ring:outcome(true,cost),refuge:outcome(false),west:outcome(false),duel:outcome(false)})
test('two different maps must support a switch, costly wins do not count as rescues',()=>{
  const x=[1],a=example(x,success(12),2),b=example(x,success(13),2)
  assert.equal(pick([[a,a]],x),'base')
  assert.equal(pick([[a,a],[b,b]],x),'ring')
  assert.equal(pick([[a,a]],x,true),'ring')
  assert.equal(pick([[b,b]],x,true),'west')
  assert.equal(pick([[a,a],[b,b]],null),'base')
  const bad=example(x,{...success(),ring:outcome(false),base:outcome(true)},2)
  assert.equal(pick([[a,a],[b,b],[bad,bad]],x),'base')
})
function pair(i,cost){
  const results=success(cost)
  return [0,1].map(seat=>({i,terrain:'terrain'+i,seat,results,offset:2,sample:example([1],results,2)}))
}
test('cross validation removes the entire terrain, and each retry pays at most one reference length',()=>{
  const two=study([pair(1,12),pair(2,13)])
  assert.equal(two.summary.switches,0)
  assert.equal(two.summary.retry.ring.rescued,2)
  assert.equal(two.summary.retry.ring.paid,80)
  assert.equal(two.summary.retry.guard.rescued,0)
  const three=study([pair(1,12),pair(2,13),pair(3,13)])
  assert.equal(three.summary.switches,6)
  assert.throws(()=>study([pair(1,12),pair(1,12)]))
  assert.throws(()=>study([pair(1,12).slice(1)]))
})

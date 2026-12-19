import test from 'node:test'
import assert from 'node:assert/strict'
import {fit,label,promote,improves} from '../scripts/mistvale-evolution-inlet-purse-fit.mjs'
import {learn,retry,evaluate} from '../scripts/mistvale-evolution-inlet-purse-retry.mjs'
import {routes,driverFor,publicTerms,selectPlan} from '../scripts/mistvale-evolution-inlet-purse-policy.mjs'
import {stage} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {readModel,projected,terms} from '../scripts/mistvale-evolution-inlet-purse-frozen.mjs'
import {reserve,validate} from '../scripts/mistvale-evolution-inlet-purse-panel.mjs'

const x={players:3,actions:1,rich:1,full:1,fog:1,city:0}
const result=(hash,win)=>({hash,win,losses:15,rounds:20,timeout:false,actions:22})
const example=(index,race=4)=>({index,race,invest:x,enlist:x,rule:'leaders',grid:'base',continuation:'base',
  results:Object.fromEntries(routes.map(a=>[a,result(a,a==='guild')]))})
test('only admits earlier results, shrinks noisy rules and preserves wins',()=>{
  const past=Array.from({length:10},(_,j)=>example(j))
  assert.throws(()=>fit(past,9))
  assert.throws(()=>promote(past,9))
  assert.throws(()=>learn(past,9))
  const models=fit(past,10),t=example(10)
  assert.equal(label(t,models,promote([],10)).mixed,'guild')
  assert.equal(improves(result('a',true),{...result('b',true),losses:13,rounds:21}),false)
  assert.equal(improves(result('a',false),result('b',true)),true)
})
test('unavailable future views, opposing factions, seed and result cannot affect a committed decision',()=>{
  const model=fit([example(1)],2).army
  const t={invest:x,rule:'leaders',race:3,get enlist(){throw Error('round 5 read')},get results(){throw Error('terminal read')}}
  assert.equal(selectPlan(model,t),selectPlan(model,{...example(2,3),invest:{...x,seed:123,i:3}}))
  assert.deepEqual(publicTerms(x,'leaders',3,'army'),publicTerms({...x,seed:9,races:[2,5]},'leaders',3,'army'))
  assert.throws(()=>publicTerms(x,'leaders',9,'army'))
})
test('a deferred deployment retains the original controller until its actual R5',()=>{
  const model=fit([example(1)],2).joint
  model.open.weights={}
  const calls=[]
  const drive=driverFor(model,(v,w)=>{calls.push([v.round,w]);return x},a=>()=>a,()=> 'base',()=>{})
  const at=round=>drive({round,config:{race:4,victory:'leaders'}})
  assert.deepEqual([1,2,3,4].map(at),['base','base','base','base'])
  assert.deepEqual(calls,[[1,'invest']])
  assert.equal(at(5),'guild')
  assert.equal(at(6),'guild')
  assert.deepEqual(calls,[[1,'invest'],[5,'enlist']])
})
test('budget enforced even for identical games, restricted challenger cannot query the extra base',()=>{
  const m=learn([example(1),example(2)],3),r=example(3).results
  const s=evaluate(r,read=>retry(m,{active:'line',x,rule:'leaders',race:3},read,true))
  assert.equal(s.win,true)
  assert.equal(s.commands,66)
  assert.ok(!s.tried.includes('base'))
  assert.throws(()=>evaluate(r,read=>['base','base','guild'].map(read)))
  assert.throws(()=>evaluate(r,read=>routes.map(read)))
  assert.ok(evaluate({...r,line:r.base},read=>['base','line','guild'].map(read)).duplicate)
})
test('all first-round decision variables equal the public configuration on the archived seat',()=>{
  const m=readModel()
  for(const i of [184,199]){
    const {data,maps}=stage(i)
    assert.equal(data.length,72)
    for(const t of data){
      const c=maps.get(t.i).config
      for(const [k,v] of Object.entries(terms(c)))assert.equal(t.invest[k],v)
      assert.equal(selectPlan(t.invest.actions===1?m.quota:m.army,t),projected(m,c,t.seat))
    }
  }
})
test('sealed full rotations reject substitutions, partial panels and overlapping seed space',()=>{
  const {protocol:p,proof}=reserve(true)
  assert.deepEqual([proof.maps,proof.seats,proof.fresh],[648,1944,786])
  assert.throws(()=>validate(p.maps.slice(1)))
  for(const change of [t=>t.seats.pop(),t=>t.config.seed=12,t=>t.terrain=p.maps[1].terrain]){
    const sample=structuredClone(p.maps)
    change(sample[0])
    assert.throws(()=>validate(sample))
  }
})

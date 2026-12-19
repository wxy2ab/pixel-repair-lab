import test from 'node:test'
import assert from 'node:assert/strict'
import {train,commit,compare} from '../scripts/mistvale-evolution-inlet-purse-stream.mjs'
import {readModel} from '../scripts/mistvale-evolution-inlet-purse-frozen.mjs'
import {routes} from '../scripts/mistvale-evolution-inlet-purse-policy.mjs'

const config={mode:'war',sides:3,fog:'all',richness:2,townLimits:{actions:2},
  victory:'leaders',races:[3,1,2]}
const map={config,i:99,seats:[0,1,2]}
function sample(index){
  const blank=train([],index).heads
  return commit(map,blank,blank,index).map(t=>({...t,
    a:{...t.a,existing:'line'},results:Object.fromEntries(routes.map(a=>[a,
      {win:a==='guild',winner:a==='guild'?t.seat:null,rounds:20,
        losses:5,timeout:a!=='guild',hash:a,actions:50}]))}))
}
test('the next block reads only earlier outcomes, separates both models and keeps the reference frozen',()=>{
  const prior=sample(211)
  assert.throws(()=>train(prior,211))
  const fitted=train(prior,212)
  assert.equal(fitted.search.index,212)
  const blank=train([],211).heads
  const rows=commit(map,fitted.heads,blank,212)
  assert.ok(rows.every(r=>r.a.frozen==='base'&&r.a.mixed==='guild'))
  assert.equal(compare(prior).any,3)
  assert.equal(compare(prior).online,0)
  const report=compare(prior.map((t,j)=>({...t,a:{...t.a,...rows[j].a}})))
  assert.deepEqual([report.maps,report.online,report.gain,report.lost,report.timeout],[1,3,3,0,0])
})
test('predicting a seat requires only its own faction, no other seat or terrain information',()=>{
  const frozen=readModel()
  const sealed={...config,races:new Proxy([3,1,2],{get(a,k){
    assert.equal(k,'1')
    return a[k]
  }}),get seed(){throw Error('seed')}}
  const observed=commit({config:sealed,seats:[1],i:99,get terrain(){throw Error('terrain')}},
    frozen,frozen,211)
  assert.deepEqual(observed[0],commit(map,frozen,frozen,211)[1])
  assert.throws(()=>commit({...map,config:{...config,townLimits:null}},frozen,frozen,211))
})

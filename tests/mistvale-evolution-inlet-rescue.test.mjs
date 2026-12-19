import test from 'node:test'
import assert from 'node:assert/strict'
import {signals} from '../scripts/mistvale-evolution-inlet-film.mjs'
import {fit,materialize,attempt,mixture,experts} from '../scripts/mistvale-evolution-inlet-rescue-model.mjs'
import {compare,evaluate} from '../scripts/mistvale-evolution-inlet-rescue.mjs'

const result={survivors:[0,2],lordHP:[0,25],outAt:[9,null]}
const trace=[[1,5,{kind:'recruit'}],[0,6,{kind:'attack',id:4,target:9}],
  [0,6,{kind:'use',id:4,item:'skyhorn'}],[0,6,{kind:'attack',id:4,target:9}],
  [0,6,{kind:'attack',id:5,target:9}],[0,7,{kind:'order',order:'ward'}]]
const diag=signals(trace,result,0)
test('only own past tactics and own exit enter a paid profile',()=>{
  assert.deepEqual(diag,signals(trace.slice(1),{survivors:[0,100],lordHP:[0,5],outAt:[9,2]},0))
  assert.deepEqual([diag.peak,diag.focus,diag.burst,diag.horns,diag.fallen,diag.wards],[3,3,2,1,9,1])
  assert.equal(diag.recruits,0)
  assert.equal(signals(trace,result,1).fallen,0)
})
const make=(arm,win)=>materialize({hash:arm,win,timeout:false,rounds:15,losses:4},diag)
const g='eliminate/limited/3'
const query={group:g,index:185,active:'base',gate:null,arms:['guild','line','caravan','foundry'],opening:null}
const row=(index,won)=>({...query,index,outcomes:Object.fromEntries(['base',...query.arms].map(a=>[a,make(a,won.includes(a))]))})
const weights=experts.map(()=>.2)
test('no current outcomes in the fit, two distinct trials, reader stops before the second result',()=>{
  assert.throws(()=>fit([row(185,['line'])],185))
  const history=[row(184,['line','guild']),row(184,['line']),row(184,['foundry'])]
  const model=fit(history,185),paid=[]
  const test=row(185,[])
  const routes=attempt(model,query,a=>{
    paid.push(a)
    return test.outcomes[a]
  },weights)
  assert.deepEqual(paid,['base','line'])
  assert.deepEqual(routes,['line','foundry'])
  assert.equal(model.records[0].arms.base.hash,0)
  assert.throws(()=>attempt(model,{...query,index:190},()=>test.outcomes.base,weights))
})
test('known archive victories are retained separately even if both trials fail',()=>{
  const t={...row(185,['base']),active:'guild',arms:['line','caravan','foundry'],
    original:['line','foundry'],trained:['line','caravan']}
  const z=compare([evaluate(t,fit([],185),weights)])
  assert.deepEqual([z.kept,z.stats.mix.rescue,z.stats.mix.archive],[1,0,1])
})
test('shorten memory only after a measured deficit and preserve exploration',()=>{
  const evals=Object.fromEntries([...experts,'trained'].map(a=>[a,{hit:a!=='joint'}]))
  const history=[184,185,186].map(index=>({group:g,index,won:false,evals}))
  const a=mixture(history,187,g,false)
  assert.ok(a.miss&&a.weights.every(x=>x>=.04)&&a.weights[0]>a.weights.at(-1))
  assert.equal(mixture(history,187,g,true).miss,false)
  assert.throws(()=>mixture(history,186,g,false))
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {keys,assign,update,initial,extend,diagnosis,observation} from '../scripts/mistvale-evolution-bay-feedback.mjs'
import {families} from '../scripts/mistvale-evolution-harbor-family.mjs'
import {catalog} from '../scripts/mistvale-evolution-bay-policy.mjs'
import {combine} from '../scripts/mistvale-evolution-bay-complete.mjs'
import {profile,blind} from '../scripts/mistvale-evolution-bay-replay.mjs'
import {liveReport} from '../scripts/mistvale-evolution-bay-cycle.mjs'

function row(i=0,seat=0,index=43){
  const one=Object.fromEntries(keys.map(k=>[k,k==='duel'?1:0]))
  const results=Object.fromEntries(['base',...catalog].map(a=>[a,{hash:a+'-'+i,win:a==='column',
    timeout:false,losses:2,actions:101,rounds:7}]))
  return {index,i,seat,one,players:2,results}
}
const source=Array.from({length:20},(_,i)=>row(i))
const state=initial(source),trained=update(state,44)
test('same strategy can rescue with only one execution, missing simulations are not defeats',()=>{
  assert.deepEqual(Object.values(families).flat(),catalog)
  const q=profile(source,families.approach)
  assert.equal(q.mixed,20)
  assert.equal(q.extra,20)
  assert.equal(q.entries[1].only,20)
  const r=row()
  delete r.results.solo
  assert.throws(()=>observation(r,'approach',.5))
  assert.throws(()=>update(state,43))
})
test('known propensities cover all four families even with a clear favorite',()=>{
  const frequencies={}
  for(let j=0;j<80;j++){
    const t=blind(row(100,0,44))
    const d=assign(state,trained,trained.policy,t,(j+.5)/80)
    const f=d.plan.selected
    frequencies[f]=(frequencies[f]||0)+1
    assert.deepEqual(d.plan.probability,[.625,.125,.125,.125])
    assert.equal(d.plan.p,d.plan.estimates[0].family===f?.625:.125)
    assert.ok(families[f].every(a=>d.arms.includes(a)))
    assert.equal(d.current,'column')
    assert.equal(d.frozen,'column')
  }
  assert.deepEqual(Object.values(frequencies).sort((a,b)=>a-b),[10,10,10,50])
  const sample=blind(row(101,0,44))
  sample.results.base.win=true
  assert.equal(assign(state,trained,trained.policy,sample,.45).current,'column')
  assert.throws(()=>assign(state,trained,trained.policy,sample,1))
})
test('stage advances once and inverse weighting covers only the assigned strategy',()=>{
  const t=row(100,0,44)
  t.decision=assign(state,trained,trained.policy,blind(t),.99)
  const family=t.decision.plan.selected
  assert.notEqual(family,'approach')
  for(const a of catalog)if(!t.decision.arms.includes(a))delete t.results[a]
  const next=extend(state,[t],44),fit=update(next,45)
  assert.equal(state.evidence.length,80)
  assert.equal(next.evidence.length,81)
  assert.equal(next.evidence.at(-1).family,family)
  assert.equal(fit.coverage[0].weight,20)
  assert.equal(fit.coverage[Object.keys(families).indexOf(family)].weight,28)
  assert.throws(()=>extend(state,[t,t],44))
  assert.throws(()=>update(next,44))
  assert.throws(()=>liveReport([t]))
  const all=liveReport([t,{...t,seat:1}])
  assert.equal(all.all.arms.current.wins,2)
})
test('a three-batch stall increases exploration, regression raises the decision threshold',()=>{
  const stall={original:6,static:6,live:6},bad={...stall,live:4}
  assert.equal(diagnosis([bad,bad]).exploration,.5)
  assert.deepEqual(diagnosis([stall,stall,stall]),{stagnant:true,regression:false,exploration:.8,regularization:2.4,floor:.03})
  assert.equal(diagnosis([bad,bad,bad]).floor,.07)
  assert.equal(diagnosis([bad,bad,bad,stall,stall,{...stall,live:7}]).stagnant,false)
})
test('merge rejects stream changes, missing executions, duplicates and inconsistent results',()=>{
  const t=row(),base={...blind(t),links:{base:'id'},repairs:{base:0}}
  const parts=catalog.map(arm=>({i:0,seat:0,arm,link:'l'+arm,result:t.results[arm],combat:7,repairs:0}))
  const full=combine(base,parts,7)
  assert.deepEqual(full.results,t.results)
  assert.throws(()=>combine(base,parts,8))
  assert.throws(()=>combine(base,parts.slice(1),7))
  assert.throws(()=>combine(base,[...parts,parts[0]],7))
  parts[1].result.hash=parts[0].result.hash
  assert.throws(()=>combine(base,parts,7))
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {root} from '../scripts/mistvale-evolution-inlet-ground-index.mjs'
import {build} from '../scripts/mistvale-evolution-inlet-ground-index-intercept.mjs'
const key='ccaf6d7bc0a8a6b70bc4a903ca98c02e941516d667fd68efeee9918c0693e3be',dir=join(root,key)
const old=join(root,'b979d08887a46b1a0f5c1c25acbc2970519ab157b84a09648a4f9fbe33e008f8')
const eq=assert.deepEqual
test('rebuild corrected search set, retaining every previous loss and all six intercept aliases',()=>{
  const summary=build(key)
  eq(summary.streams['ground-intercept'],{attempts:6,newTraces:4,newWins:2})
  const records=get(dir,'records'),r=records[2],prior=get(old,'records')[2]
  eq([r.i,r.seat,r.original,r.rescued,r.improved],[432537,1,false,true,false])
  eq(r.attempts.slice(0,35),prior.attempts)
  eq(r.traces.slice(0,30),prior.traces)
  eq(r.traces.filter(t=>!t.win).length,32)
  const xs=r.attempts.slice(35)
  eq(xs.map(t=>t.weight),[1,1,1,1,0,0])
  eq(xs.filter(t=>t.liveEquivalent).map(t=>t.arm),['intercept-0','intercept-3'])
  eq(xs.filter(t=>t.recomputed).length,4)
  eq(new Set(xs.slice(3).map(t=>t.hash)).size,1)
  eq(new Set(xs.map(t=>t.link)).size,6)
  eq(r.traces.filter(t=>t.win).map(t=>[t.rounds,t.losses]),[[7,5],[7,2]])
  eq(r.frontier,[xs[3].hash])
  eq([r.coverage.intercept.variants,r.coverage.intercept.trajectories],[6,4])
  eq(summary.unresolved.some(([i])=>i===432537),false)
  eq(get(dir,'plan').records,digest(records))
})
test('counterfactuals share the pre-order observation of their actual parent',()=>{
  const r=get(dir,'records')[2],xs=r.attempts.slice(35)
  const signals=new Map(get(dir,'signals').map(t=>[t.id,t]))
  eq(xs[0].frames.fork,xs[1].frames.fork)
  eq(xs[3].frames.fork,xs[5].frames.fork)
  assert.notEqual(xs[0].frames.fork,xs[3].frames.fork)
  for(const t of xs){
    const ref=r.attempts.find(a=>a.link===t.control)
    eq(ref.arm,t.q.parent)
    eq(ref.stream,'ground-counter')
    const frame=signals.get(t.frames.fork)
    eq([frame.offset,frame.x.round],[t.signal.offset,t.signal.round])
    assert.ok(!['target','ids','action','hits','link','winner','result','seed'].some(k=>k in frame.x))
  }
})

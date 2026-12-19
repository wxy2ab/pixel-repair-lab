import test from 'node:test'
import assert from 'node:assert/strict'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {common,limit,order,paid,rotate,route,run,sequence} from '../scripts/mistvale-evolution-inlet-lance-harbor-fill.mjs'
const eq=assert.deepEqual

test('exact seal numbers for the pilot reorder and both direct ranges',()=>{
  eq(limit,96)
  eq([...order].sort((a,b)=>a-b),Array.from({length:96},(_,i)=>i))
  for(const idx of [0,17,18,19,20,21,54,55,95]){
    const {j,i,first}=route(idx)
    eq([j,i,first],idx<18?[37+idx,37+idx,37]:idx<55?[({18:10,19:21,20:26,21:0,54:36})[idx],idx-18,0]:[idx,idx,37])
  }
  for(const i of [-1,.1,96])assert.throws(()=>route(i))
})
test('physical seats rotate independently, unrestricted maps never consume a slot',()=>{
  const m=(n,actions=1)=>({players:n,seats:Array.from({length:n},(_,i)=>i),config:{townLimits:{actions}}})
  let counts={2:0,3:0,4:0}
  for(const [n,actions,expected] of [[3,1,0],[3,0,null],[2,1,0],[4,4,0],[3,2,1],[2,1,1],[3,1,2],[2,1,0],[3,1,0]]){
    const map=m(n,actions),q=rotate(counts,map)
    eq(q,rotate(counts,{...map,results:{win:true},incumbent:'foundry'}))
    eq(q.seat,expected)
    counts=q.counts
  }
  eq(counts,{2:3,3:4,4:1})
  assert.throws(()=>rotate(counts,{...m(2),seats:[1,0]}))
})
test('only physical trials back a reused label, with independent log and control checks',()=>{
  const b={win:true},y={win:false},r={b,control:'control'},entry={arm:'line',y,link:'real',off:45}
  const old=[{seat:0,...r,trials:[entry]}]
  const direct={inputs:[{seat:0,b,incumbent:'caravan'}],seen:[{caravan:b,line:y}],
    log:[{...entry,seat:1,arm:'base'},{...entry,seat:0}],runs:{villa:{arm:'guild'}}}
  eq(paid(false,old,0,'caravan',r),{line:entry})
  eq(paid(true,direct,0,'caravan',r),{line:entry})
  assert.throws(()=>paid(false,old,0,'line',r))
  assert.throws(()=>paid(false,old,0,'caravan',{...r,control:'other'}))
  assert.throws(()=>paid(true,direct,0,'foundry',r))
  assert.throws(()=>paid(true,{...direct,log:[]},0,'caravan',r))
  assert.throws(()=>paid(true,{...direct,log:direct.log.concat(direct.log)},0,'caravan',r))
  assert.throws(()=>paid(true,{...direct,seen:[{caravan:b,line:b}]},0,'caravan',r))
})
test('a first-turn build must not supply the delayed observation',()=>{
  const trace=[[0,1,'before'],[1,1,'start'],[0,5,'enemy'],[1,5,'late']]
  const data={combat:12,terrain:'T',trace}
  const early={...data,trace:[trace[0],[1,1,'build'],[1,5,'after build']]}
  const games={base:data,guild:{...data,trace:[...trace.slice(0,3),[1,5,'guild']]},line:data,caravan:early,foundry:early}
  const x={gold:3},opening={offset:1,prefix:digest(trace.slice(0,1))},point={offset:3,prefix:digest(trace.slice(0,3))}
  const check=(g,window={...point,x})=>common(g,1,opening,window)
  eq(check(games),{point,now:x})
  assert.throws(()=>check(games,{offset:2,prefix:digest(early.trace.slice(0,2)),x}))
  assert.throws(()=>check({...games,guild:early}))
  assert.throws(()=>check({...games,line:{...data,trace:[trace[0],trace[1],[0,5,'other'],trace[3]]}}))
  assert.throws(()=>check({...games,foundry:{...early,combat:13}}))
  assert.throws(()=>check({...games,caravan:{...early,trace:[[0,1,'different'],...early.trace.slice(1)]}}))
  const short={...data,trace:trace.slice(0,2)},skipped={...games,base:short,line:short,guild:short}
  eq(check(skipped,null),{point:null,now:null})
  assert.throws(()=>check({...skipped,guild:{...data,trace:early.trace.slice(0,2)}},null))
})
test('resume rejects missing seals, out-of-range work and premature summaries',async()=>{
  const names=['plan.json','closed-1.json','closed-0.json']
  sequence(names)
  for(const name of ['summary.json','closed-3.json','closed--1.json','closed-02.json'])assert.throws(()=>sequence([...names,name]))
  for(const n of [0,97,1.5,NaN])await assert.rejects(run('verify',n))
  await assert.rejects(run('invalid',1))
})

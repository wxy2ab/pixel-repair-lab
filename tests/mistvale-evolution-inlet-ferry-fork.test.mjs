import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const {prepare}=await import('../scripts/mistvale-evolution-inlet-ferry-fork.mjs')
const {native}=await import('../scripts/mistvale-evolution-toll-eval-control.mjs')
const {installKnownForts}=await import('../scripts/mistvale-evolution-known-forts.mjs')
const {protectedView}=await import('../scripts/mistvale-evolution-inlet-sight.mjs')
const {grid,get,digest}=await import('../scripts/mistvale-evolution-inlet-purse-data.mjs')
const {artifact}=await import('../scripts/mistvale-evolution-inlet-grid-snap.mjs')
const {game}=await import('../scripts/mistvale-evolution-estuary-series.mjs')
const eq=assert.deepEqual
const key=get(grid,'batch-202').grid,dir=join(grid,'202',key),plan=get(dir,'plan')
eq([digest(plan),plan.config.split],[key,'search'])
const map=plan.maps.find(t=>t.i===7296),j=plan.tasks.findIndex(t=>t.i===map.i&&t.seat===1)
const ref=artifact({plan,dir,grid:key},j,'base')
eq(ref.link,'ce15a2aeabff81ac7a8363f491d34b29961ee5749ce6590829baecbeb1716db7')

test('Mock V13.12 memory is checkpointed before turn construction and remains separate for both seats',()=>{
  const real=native(),calls=[]
  const mock={mapOf:q=>real.mapOf(q),v1312Turn(v,{memory}){
    eq(v.config.seed,0)
    memory.count=(memory.count??0)+1
    calls.push([v.seat,v.round,memory.count])
    return {next(){return {kind:'end',visit:memory.count}}}
  }}
  const mask={wrap:f=>f},requested=[8,4,2,4]
  const {prefix,offsets,run,close}=prepare(mock,mask,map,1,requested)
  try{
    eq(requested,[8,4,2,4])
    eq([...offsets],[[2,3],[4,7],[8,15]])
    eq([calls.length,prefix.length],[15,15])
    const overlay=(M,ctx,base,record)=>v=>{
      const fallback=base(v)
      return {next(s){
        const action=fallback.next(s)
        ctx.notify({stage:'test',action,round:s.round})
        record({visit:action.visit})
        return action
      }}
    }
    eq(run(8,assert.fail,0),{trace:[],orders:[],observations:[]})
    eq(calls.length,15)
    const first=run(4,overlay,3)
    eq(first.trace,[[1,4,{kind:'end',visit:4}],[0,5,{kind:'end',visit:5}],[1,5,{kind:'end',visit:5}]])
    eq(first.orders.map(t=>[t.offset,t.stage,t.round]),[[7,'command/test',4],[9,'command/test',5]])
    eq(first.observations,[{offset:7,value:{visit:4}},{offset:9,value:{visit:5}}])
    eq(calls.length,18)
    assert.ok(!('result' in first))
    eq(run(2,null,7).trace,prefix.slice(3,10))
    eq(run(8,null,1).trace,[[1,8,{kind:'end',visit:8}]])
    eq(run(4,overlay,3),first)
    assert.throws(()=>run(6,null,0))
    assert.throws(()=>run(4,null,-1))
    assert.throws(()=>run(4,null,1.1))
    assert.throws(()=>run(4,{},3))
  }finally{close();close()}
  assert.throws(()=>run(2,null,1))
  for(const rounds of [[1],[11],[3.5],[]])assert.throws(()=>prepare(mock,mask,map,1,rounds))
  assert.throws(()=>prepare(mock,mask,map,2,[2]))
})

test('SEARCH 7296/1 closes before R10. Truncated, full and reordered suffixes reproduce the sealed source',()=>{
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  const d=ref.one.data
  let fork
  try{
    fork=prepare(M,mask,map,1,[10,7,4,2])
    const {prefix,offsets,run}=fork
    eq(d.result.rounds,9)
    eq(digest(prefix),digest(d.trace))
    eq([...offsets.keys()],[2,4,7])
    assert.throws(()=>run(10,null))
    for(const [r,offset] of offsets)eq(offset,d.trace.findIndex(([k,n])=>k===1&&r===n))
    const offset=offsets.get(7),n=d.trace.length-offset
    const early=run(2,null,3)
    eq(digest(early.trace),digest(d.trace.slice(offsets.get(2),offsets.get(2)+3)))
    eq(early.result,undefined)
    const short=run(7,null,n-1)
    eq([short.trace.length,'result' in short],[n-1,false])
    const whole=run(7,null)
    eq(digest([...prefix.slice(0,offset),...whole.trace]),digest(d.trace))
    eq([whole.result,whole.orders,whole.observations],[d.result,[],[]])
    eq(run(7,null,n),whole)
    eq(run(2,null,3),early)
  }finally{fork?.close();mask.close();undo()}
})

test('Fresh estuary game and an R7 fork agree on the intervention, complete observations and global offsets',()=>{
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  const intervention=(P,ctx,base,record)=>{
    let used=false
    return v=>{
      if(used||v.round!==7)return base(v)
      used=true
      return {next(s){
        const action={kind:'end'}
        record({round:s.round,units:s.units.length})
        ctx.notify({stage:'pass',round:s.round,action})
        return action
      }}
    }
  }
  let fork
  try{
    fork=prepare(M,mask,map,1,new Set([2,7]))
    const {prefix,offsets,run}=fork
    eq(prefix.length,offsets.get(7))
    const short=run(7,intervention,1)
    eq(short.trace,[[1,7,{kind:'end'}]])
    eq(short.orders[0].offset,prefix.length)
    eq(short.observations[0].offset,prefix.length)
    assert.ok(!('result' in short))
    const full=run(7,intervention)
    const baseline=game(M,mask,map,1,intervention)
    eq([...prefix,...full.trace],baseline.data.trace)
    eq(full.result,baseline.data.result)
    eq(full.orders,baseline.orders[1])
    eq(full.observations,baseline.observations)
    eq(run(7,intervention,1),short)
    assert.notEqual(digest(baseline.data.trace),digest(ref.one.data.trace))
  }finally{fork?.close();mask.close();undo()}
})

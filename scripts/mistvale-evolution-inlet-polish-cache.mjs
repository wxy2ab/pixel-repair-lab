// Search only. Full engine state and all seats' memories remain private
// to one open game. Controllers see exactly the protected live view.
import assert from 'node:assert/strict'
import {open,play} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {controller} from './mistvale-evolution-inlet-roster.mjs'
import {methods,revised} from './mistvale-evolution-inlet-polish-play.mjs'
import {amend} from './mistvale-evolution-inlet-revisit-rank.mjs'

// These controllers have turn-local queues only. A new persistent policy
// needs its own state serializer before it can be added to this list.
export function supported(group,arm){
  return /^(leaders|eliminate)\/limited\/[234]$/.test(group)&&
    ['base','guild','line','caravan','foundry'].includes(arm)
}
export function history(edits,round=Infinity){
  let previous=4
  const prefix=[]
  for(const {round:r,method} of edits){
    assert.ok(Number.isSafeInteger(r)&&r>previous&&methods.includes(method),'Invalid edit history')
    if(r<round)prefix.push({round:r,method})
    previous=r
  }
  return prefix
}
export function prefix(one,offset){
  assert.ok(Number.isSafeInteger(offset)&&offset>=0&&offset<one.data.trace.length)
  return structuredClone({
    trace:one.data.trace.slice(0,offset),
    orders:one.orders.map(list=>list.filter(t=>t.offset<offset)),
    observations:one.observations.filter(t=>t.offset<offset)
  })
}
export function turnCache(M,mask,map,seat,group,arm){
  assert.ok(supported(group,arm),'Unsupported cross-turn policy')
  assert.ok(map.config.townLimits?.actions&&map.config.seed>0&&map.config.seed<0x80000000)
  assert.equal(group,map.config.victory+'/limited/'+map.config.sides)
  assert.ok(map.seats.includes(seat)&&mask?.wrap)
  const build=controller(group,arm,{}),g=open(map.config),view=g.view
  const combat=g.s.rng=g.s.rng>>>0
  const terrain=digest(M.mapOf(view()).tiles)
  if(terrain!==map.terrain){g.dispose();throw Error('Mismatched terrain')}
  g.view=()=>{const v=view();v.config.seed=0;return v}
  let cache=new WeakMap(),started=false
  function generate(edits,parent,checkpoint){
    const start=checkpoint?.offset??0
    const memories=checkpoint?structuredClone(checkpoint.memories):map.seats.map(()=>({}))
    const {trace,orders,observations}=checkpoint?prefix(parent.one,start):
      {trace:[],orders:map.seats.map(()=>[]),observations:[]}
    const points=new Map()
    if(checkpoint){
      g.restore(checkpoint.state)
      assert.deepEqual([g.side,g.s.round,trace.length],[seat,checkpoint.round,start])
      // The old suffix is invalid even if the new commands lead to a
      // superficially similar board. Its later memories also differ.
      for(const [r,c] of parent.points)if(c.offset<start)points.set(r,c)
    }
    const driver=revised(build,edits)
    const players=map.seats.map(k=>{
      const model={...M.v1312Model,memory:memories[k]},base=v=>M.v1312Turn(v,model)
      if(k!==seat)return mask.wrap(base)
      const ctx={fallback:base,notify:e=>{
        assert.ok(e?.stage&&e.action)
        orders[k].push({...structuredClone(e),stage:'command/'+e.stage,offset:trace.length})
      }}
      const record=value=>observations.push({offset:trace.length,value})
      const turn=driver(M,ctx,base,record)
      const guarded=mask.wrap(checked(M,ctx,turn,()=>assert.fail('Unexpected order repair')))
      return live=>{
        const round=live.round
        if(round>=5){
          assert.ok(!points.has(round))
          // Capture before invoking the turn constructor, which may update
          // the current strategic plan even before it returns its first action.
          const saved=checkpoint&&start===trace.length?checkpoint:
            {round,offset:trace.length,state:g.snapshot(),memories:structuredClone(memories)}
          points.set(round,saved)
        }
        return guarded(live)
      }
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    for(const {offset,round,action} of orders[seat])assert.deepEqual(trace[offset],[seat,round,action])
    const one={data:{terrain,combat,trace,hash:traceHash(trace),result,repairs:[]},
      orders,calls:orders.map(()=>null),observations}
    const report={one,edits:history(edits),offset:start,decisions:trace.length-start,checkpoints:points.size}
    cache.set(report,{one,points,edits:history(edits),hash:digest(one)})
    return report
  }
  function prime(reference,edits=[]){
    assert.ok(cache&&!started,'Prime a fresh cache only once')
    const rules=history(edits)
    assert.deepEqual([reference.data.terrain,reference.data.combat,reference.data.repairs],[terrain,combat,[]])
    started=true
    const root=generate(rules)
    assert.equal(digest(root.one),digest(reference),'Incumbent did not reproduce from opening')
    return root
  }
  function lookup(parent,round){
    const state=cache?.get(parent)
    assert.ok(state&&parent.one===state.one&&digest(state.one)===state.hash,'Foreign or modified parent')
    assert.deepEqual(parent.edits,state.edits)
    const point=state.points.get(round)
    assert.ok(point,'Missing complete live turn')
    return {state,point}
  }
  function resume(parent,round,edits=parent.edits){
    const {state,point}=lookup(parent,round)
    assert.deepEqual(history(edits,round),history(state.edits,round),'Changed prefix')
    return generate(history(edits),state,point)
  }
  function branch(parent,proposal){
    const {point:{round,offset},method,action}=proposal
    const {state,point}=lookup(parent,round)
    assert.equal(point.offset,offset,'Stale contact offset')
    const next=amend(state.edits,{round,method})
    const child=generate(history(next),state,point)
    assert.deepEqual(child.one.data.trace[offset],[seat,round,action])
    return child
  }
  function close(){
    if(cache){cache=null;g.dispose()}
  }
  return {prime,resume,branch,close}
}

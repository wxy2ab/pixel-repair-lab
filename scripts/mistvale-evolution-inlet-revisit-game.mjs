// Search-only. Keep simulator checkpoints inside their owning game. A
// policy sees only its live protected view. Memory is cloned for ALL seats.
import assert from 'node:assert/strict'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {salvo,firstRound} from './mistvale-evolution-inlet-salvo-policy.mjs'
import {position,override} from './mistvale-evolution-inlet-revisit-policy.mjs'
import {controller} from './mistvale-evolution-inlet-roster.mjs'

export function arena(M,mask,map,seat,group,arm){
  assert.ok(['guild','line','base'].includes(arm)&&group.includes('/limited/'))
  const g=open(map.config),view=g.view,P=masked(visible(M))
  const terrain=digest(M.mapOf(view()).tiles),combat=g.s.rng=g.s.rng>>>0
  assert.equal(terrain,map.terrain)
  g.view=()=>{const v=view();v.config.seed=0;return v}
  const initial=g.snapshot()
  const build=controller(group,arm,{})
  // The opening and salvo controllers keep only per-turn local variables.
  // Recreate them on each restore. Never resume an in-progress action queue.
  function rollout(parent=null,fork=null,edits=[]){
    const start=fork?.offset??0
    assert.ok(!fork||parent&&fork.round>=firstRound&&fork.offset>=0)
    g.restore(fork?.state??initial)
    const memories=fork?structuredClone(fork.memories):map.seats.map(()=>({}))
    const trace=parent?parent.one.data.trace.slice(0,start):[]
    const orders=map.seats.map(k=>parent?parent.one.orders[k].filter(t=>t.offset<start):[])
    const observations=parent?parent.one.observations.filter(t=>t.offset<start):[]
    const points=parent?parent.points.filter(t=>t.offset<start):[]
    const rules=new Map(edits.map(t=>[t.round,t.method]))
    assert.equal(rules.size,edits.length)
    const players=map.seats.map(k=>{
      const model={...M.v1312Model,memory:memories[k]},base=v=>M.v1312Turn(v,model)
      if(k!==seat)return mask.wrap(base)
      const ctx={fallback:base,notify:e=>{
        assert.ok(e?.stage&&e.action)
        orders[k].push({...structuredClone(e),stage:'command/'+e.stage,offset:trace.length})
      }}
      const record=value=>observations.push({offset:trace.length,value})
      const opening=build(M,ctx,base,record)
      const main=salvo(M,ctx,opening,record,'focus')
      let current
      const inner=mask.wrap(checked(M,ctx,live=>{
        const round=live.round
        if(round<firstRound)return main(live)
        const {x}=position(P,P.v4Visible(live))
        if(x.targets)points.push({...current,x})
        return rules.has(round)?override(M,ctx,opening,rules.get(round))(live):main(live)
      },()=>assert.fail('Unexpected order repair')))
      return live=>{
        current=live.round<firstRound?null:{round:live.round,offset:trace.length,
          state:g.snapshot(),memories:structuredClone(memories)}
        return inner(live)
      }
    })
    if(fork)assert.deepEqual([g.side,g.s.round,trace.length],[seat,fork.round,fork.offset])
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    for(const {offset,round,action} of orders[seat])assert.deepEqual(trace[offset],[seat,round,action])
    const one={data:{terrain,combat,trace,hash:traceHash(trace),result,repairs:[]},
      orders,calls:orders.map(()=>null),observations}
    if(fork){
      assert.deepEqual(trace.slice(0,start),parent.one.data.trace.slice(0,start))
      assert.deepEqual(trace[start].slice(0,2),[seat,fork.round])
    }
    return {one,points,edits,cost:trace.length-start}
  }
  return {rollout,close:()=>g.dispose()}
}

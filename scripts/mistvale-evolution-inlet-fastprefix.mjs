// Fast-forward a verified V13.12 training prefix, without exposing any
// recorded action to the policy. At a real turn boundary resume full play.
import assert from 'node:assert/strict'
import {open,play} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {controller} from './mistvale-evolution-inlet-roster.mjs'
import {revised,methods} from './mistvale-evolution-inlet-polish-play.mjs'
import {controller as contact,arms} from './mistvale-evolution-inlet-contact-policy.mjs'

// These overlays can intervene before handing off to the incumbent, never
// after it. Pending actions from V13.9–12 are private to a single turn.
export function supported(group,arm){
  return /^(leaders|eliminate)\/(open|limited)\/[234]$/.test(group)&&
    (arm==='base'||group.includes('/limited/')&&['caravan','guild','foundry','line'].includes(arm))
}
export function validate(map,seat,policy,data,offset){
  const c=map.config
  assert.ok(Number.isSafeInteger(c.seed)&&c.seed>0&&c.seed<0x80000000,'Training only')
  assert.ok(map.seats.includes(seat)&&data.terrain===map.terrain&&data.repairs.length===0)
  assert.equal(traceHash(data.trace),data.hash)
  assert.ok(Number.isSafeInteger(offset)&&offset>0&&offset<data.trace.length)
  const [k,r]=data.trace[offset],[p,t]=data.trace[offset-1]
  assert.ok(k===seat&&(p!==k||r!==t),'Expected the start of a complete target turn')
  if(policy.contact){
    assert.ok(arms.includes(policy.contact)&&policy.arm==='base'&&!policy.edits?.length)
  }else{
    const group=[c.victory,c.townLimits?.actions?'limited':'open',c.sides].join('/')
    assert.ok(group===policy.group&&supported(group,policy.arm),'Unvalidated policy')
    assert.ok(policy.edits.every(e=>methods.includes(e.method)&&Number.isSafeInteger(e.round)))
  }
  return r
}
const skip=Object.freeze({})
// Both the opening and the fast path use the exact same native engine,
// order checks and protected observation boundary. The caller must first
// authenticate the archived parent and its receipt. No policy sees data.
export function branch(M,mask,map,seat,policy,data,offset,{fast=true,audit=false,onCut}={}){
  const round=validate(map,seat,policy,data,offset)
  const build=policy.contact?contact(policy.contact):
    revised(controller(policy.group,policy.arm,{}),policy.edits)
  const g=open(map.config)
  try{
    const combat=g.s.rng=g.s.rng>>>0,view=g.view
    const terrain=digest(M.mapOf(view()).tiles)
    assert.deepEqual([terrain,combat],[map.terrain,data.combat])
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],orders=map.seats.map(()=>[]),observations=[]
    const memory=map.seats.map(()=>({})),calls=[],cut={},stats={reused:0,initialized:0}
    const players=map.seats.map(k=>{
      const model={...M.v1312Model,memory:memory[k]}
      function base(v){
        const early=trace.length<offset
        let driver
        if(fast&&early){
          // V13.12 -> 11 -> 10 -> 9 delegates all persistent memory to
          // V13.8. Observe at actual fallback, possibly after several
          // economic actions. Replaying only game.act misses this update.
          assert.ok(M.v138Turn(v,{...M.v138Model,memory:memory[k]}))
          driver={next:()=>skip}
        }else driver=M.v1312Turn(v,model)
        if(early)stats.initialized++
        if(audit)calls.push([k,v.round,trace.length,digest(memory[k])])
        return driver
      }
      let start=base
      if(k===seat){
        const ctx={fallback:base,notify:e=>{
          assert.ok(e?.stage&&e.action)
          orders[k].push({...structuredClone(e),stage:'command/'+e.stage,offset:trace.length})
        }}
        const record=value=>observations.push({offset:trace.length,value})
        start=checked(M,ctx,build(M,ctx,base,record),()=>assert.fail('Unexpected order repair'))
      }
      const guard=mask.wrap(start)
      return live=>{
        if(trace.length===offset){
          assert.deepEqual([k,live.round],[seat,round])
          cut.offset=offset
          if(audit){
            const state=g.snapshot()
            // Process-local native arena handle, never reused across games.
            delete state.s.ffaId
            cut.board=digest(state)
            cut.rng=state.s.rng>>>0
            cut.memories=memory.map(m=>digest(m))
            cut.rounds=memory.map(m=>m.round)
          }
          onCut?.()
        }
        const turn=guard(live)
        if(!fast||trace.length>=offset)return turn
        let deferred=false
        return {next(v=live){
          assert.ok(trace.length<offset,'Crossed the cut mid-turn')
          if(!deferred){
            const a=turn.next(v)
            if(a!==skip)return a
            deferred=true
          }
          // Outside the observation boundary. Never pass an earlier
          // action to a menu, evaluator or candidate factory.
          stats.reused++
          return structuredClone(data.trace[trace.length][2])
        }}
      }
    })
    const result=play(g,players,undefined,(v,k,a)=>{
      const step=[k,v.round,a]
      if(trace.length<offset)assert.deepEqual(step,data.trace[trace.length],'Changed archived prefix')
      trace.push(step)
    })
    assert.equal(cut.offset,offset,'Skipped target turn, possibly a remnant')
    for(const e of orders[seat])assert.deepEqual(trace[e.offset],[seat,e.round,e.action])
    const one={data:{terrain,combat,trace,hash:traceHash(trace),result,repairs:[]},
      orders,calls:orders.map(()=>null),observations}
    const proof=audit?{cut,updates:digest(calls),final:digest(memory)}:null
    return {one,stats,proof}
  }finally{g.dispose()}
}

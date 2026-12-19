// SEARCH only. Rebuild the saved game and the V13.8 strategic memory of
// each physical seat. A changed strike invalidates that player's remaining
// queue, so a new V13.12 driver starts immediately after the strike.
// No archived move, board snapshot or terminal is passed to a player.
import assert from 'node:assert/strict'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {decide,action} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {alternatives,features} from './mistvale-evolution-inlet-watchtower-choice.mjs'
import {verifyPrefix} from './mistvale-evolution-inlet-watchtower-trial.mjs'
const eq=assert.deepEqual

// Both counters are monotone. A winning parent can only be improved if
// at least one decreases and neither increases. Never prune a rescue.
export function dominated(parent,round,losses){
  return parent.win&&(round>parent.rounds||losses>parent.losses||
    round===parent.rounds&&losses===parent.losses)
}
function masked(mask,v,inspect){
  return mask.wrap(()=>({next:inspect}))(v).next(v)
}
export function prepare(M,mask,m,one,seat,plan){
  const {data:d}=one,last=plan.at(-1),cuts=new Map(),options=[]
  assert.ok(m.seats.includes(seat)&&m.config.seed>0&&m.config.seed<0x80000000)
  eq([d.terrain,d.hash,d.repairs],[m.terrain,traceHash(d.trace),[]])
  eq(one.orders[seat].map(t=>[t.stage,t.offset,t.why,t.action]),
    plan.map(t=>['command/watchtower',t.offset,t.k,t.action]))
  eq([one.observations,one.calls],[[],m.seats.map(()=>null)])
  const g=open(m.config),view=g.view
  try{
    const combat=g.s.rng=g.s.rng>>>0,terrain=digest(M.mapOf(view()).tiles)
    eq([combat,terrain],[d.combat,m.terrain])
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const memories=m.seats.map(()=>({}))
    let orphan=false,shot=-1,turnStart=-1
    for(const [offset,[s,r,a]] of d.trace.entries()){
      eq([g.side,g.s.round],[s,r])
      const prev=d.trace[offset-1]
      if(!prev||prev[0]!==s||prev[1]!==r){
        turnStart=offset
        orphan=false
      }
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true
        g.remnantTurns[s]++
      }
      if(!orphan&&turnStart===offset){
        masked(mask,g.view(),v=>{
          eq([v.side,v.seat,v.config.seed],[0,s,0])
          assert.ok(M.v138Turn(v,{...M.v138Model,memory:memories[s]}))
        })
      }
      if(!orphan&&s===seat&&a.kind==='attack'){
        shot++
        if(last&&offset===last.offset)eq([shot,a],[last.shot,last.action])
        if(!last||offset>last.offset){
          const e=masked(mask,g.view(),v=>decide(M,v,a))
          if(e){
            const eligible=alternatives(e)
            if(eligible.length){
              const losses=g.result().losses[seat]
              cuts.set(offset,{state:g.snapshot(),memories:structuredClone(memories),turnStart,e})
              for(const k of eligible){
                const edit={shot,offset,round:r,prior:a,k,action:action(e,k)}
                options.push({edit,losses,x:features(m.config,e,k)})
              }
            }
          }
        }
      }
      assert.ok(g.act(a))
    }
    eq(g.result(),d.result)
    const parent={win:d.result.winner===seat,rounds:d.result.rounds,losses:d.result.losses[seat]}
    const stopped={}
    function branch(edit,limit,{prune=true}={}){
      assert.ok(Number.isSafeInteger(limit)&&limit>0)
      const {offset,k,round}=edit,cut=cuts.get(offset)
      assert.ok(cut&&alternatives(cut.e).includes(k))
      eq([d.trace[offset],edit.action],[[seat,round,edit.prior],action(cut.e,k)])
      g.restore(cut.state)
      const memories=structuredClone(cut.memories)
      const trace=d.trace.slice(0,offset),orders=structuredClone(one.orders)
      const players=m.seats.map(i=>{
        const model={...M.v1312Model,memory:memories[i]}
        return mask.wrap(v=>M.v1312Turn(v,model))
      })
      const original=g.act
      let reason,state
      g.act=a=>{
        const result=original(a)
        if(!result)throw Error('Invalid branch command')
        if(g.s.phase==='playing'){
          if(prune&&parent.win&&dominated(parent,g.s.round,g.result().losses[seat]))reason='dominated'
          else if(trace.length-offset===limit)reason='budget'
          if(reason){
            state={round:g.s.round,losses:g.result().losses[seat]}
            throw stopped
          }
        }
        return result
      }
      try{
        const v=g.view(),event=masked(mask,v,live=>decide(M,live,edit.prior))
        eq(event,cut.e)
        const a=action(event,k)
        orders[seat].push({stage:'command/watchtower',why:k,round,action:a,event,offset})
        trace.push([seat,round,a])
        g.act(a)
        const result=play(g,players,undefined,(v,i,b)=>{
          if(i===seat&&v.round===round)assert.ok(trace.length-cut.turnStart<512)
          trace.push([i,v.round,b])
        })
        const data={terrain,combat,trace,hash:traceHash(trace),result,repairs:[]}
        verifyPrefix(d,data,seat,edit,a)
        return {cost:trace.length-offset,one:{data,orders,calls:one.calls,observations:[]}}
      }catch(e){
        if(e!==stopped)throw e
        return {cost:trace.length-offset,reason,state,partial:trace.slice(offset)}
      }finally{g.act=original}
    }
    return {options,branch,close:()=>g.dispose()}
  }catch(error){g.dispose();throw error}
}

// Per-command routing for the four V13.12 contact policies. Build once
// per seat and game, inside the usual protectedView + checked boundary.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {arms,controller,features} from './mistvale-evolution-inlet-contact-policy.mjs'

export const policies=Object.freeze(['base',...arms])

// Compare actual commands, including destination, weapon and target. An
// identical command is evidence for one shared step only, never a merger
// of the controllers' queues, memory, or subsequent decisions.
function key(a){
  if(!a||typeof a.kind!=='string')throw Error('Missing contact action')
  return JSON.stringify(a,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
    Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)
}
export function group(proposals){
  const groups=new Map()
  for(const {arm,action} of proposals){
    const k=key(action)
    if(!groups.has(k))groups.set(k,{arms:[],action})
    groups.get(k).arms.push(arm)
  }
  return [...groups.values()]
}
export function resolve(proposals,describe,choose){
  const groups=group(proposals)
  if(!groups.length)throw Error('No survivors')
  if(groups.length===1)return groups[0]
  const observation=describe(groups)
  const picked=choose(structuredClone(observation))
  const result=groups.find(g=>g.arms.includes(picked))
  if(!result)throw Error('Selector must choose an available contact policy')
  return {...result,decision:{stage:'junction',...observation,picked}}
}

// No live object, unit identifiers, RNG, location, seed, or archived
// action is passed to the selector. The same observer covers every next().
export function describe(P,v,proposals,groups){
  const active=Object.fromEntries(proposals.filter(t=>t.intervened).map(t=>[t.arm,true]))
  const x=features(P,v,active),s=P.v4Visible(v)
  const known=s.units.filter(t=>t.hp>0&&(!t.side||!s.fog||P.explored(s,t)))
  const options=groups.map(({arms,action:a})=>{
    const self=known.find(u=>u.id===a.id&&!u.side)
    const target=a.kind==='attack'&&known.find(u=>u.id===a.target&&u.side)
    const option={arms:[...arms],kind:a.kind,actor:self?.type??null}
    if(self&&target){
      option.target=target.type
      option.hp=target.hp
      option.distance=P.distance(self,target)
    }
    return option
  })
  return {x,options}
}

// Share V13.12 only when its previous memory and the exact handoff
// command match. Calling the incumbent earlier can change the next turn
// even if it happens to suggest the same physical action. Keep a separate
// memory for each distinct handoff history. Never merge equal-looking boards.
export function handoffs(M,share=true){
  const tickets=new Map()
  let step=0
  function attach(lane,view){
    const previous=lane.memory
    let t=share&&tickets.get(previous)
    if(!t||t.at!==step){
      const memory=structuredClone(previous)
      t={at:step,memory,driver:M.v1312Turn(view,{...M.v1312Model,memory}),last:-1}
      if(share)tickets.set(previous,t)
    }
    lane.memory=t.memory
    return {next(v=view){
      if(t.last!==step){
        t.action=t.driver.next(v)
        t.last=step
      }
      return t.action
    }}
  }
  return {attach,advance(){step++}}
}

export function player(choose,{routes=policies,share=true}={}){
  const names=[...routes]
  if(typeof choose!=='function'||!names.length||new Set(names).size!==names.length||
    names.some(a=>!policies.includes(a)))throw Error('Invalid contact policies')
  // Each surviving route needs its own fallback history, so a single
  // externally supplied stateful driver cannot serve as its fallback.
  return (M,ctx,_base,record)=>{
    const P=masked(visible(M)),initial={}
    let turn
    let lanes=names.map(arm=>{
      const lane={arm,memory:initial}
      const fallback=v=>turn.attach(lane,v)
      const events={fallback,notify(e){
        if(!e?.action||lane.event)throw Error('Invalid contact notification')
        lane.event=e
      }}
      lane.start=arm==='base'?fallback:controller(arm)(M,events,fallback,()=>{})
      return lane
    })
    return live=>{
      if(live.side!==0||live.config.seed!==0)throw Error('Expected protected seat view')
      turn=handoffs(M,share)
      for(const lane of lanes)lane.driver=lane.start(live)
      return {next(v=live){
        if(v.side!==0||v.config.seed!==0||v.round!==live.round)throw Error('Stale or unmasked seat view')
        const proposals=lanes.map(lane=>{
          const action=lane.driver.next(v)
          if(lane.event&&(lane.event.round!==v.round||key(lane.event.action)!==key(action)))
            throw Error('Contact command differs from its notification')
          return {arm:lane.arm,action,intervened:!!lane.event}
        })
        const result=resolve(proposals,groups=>describe(P,v,proposals,groups),choose)
        lanes=lanes.filter(lane=>result.arms.includes(lane.arm))
        if(result.decision)record(result.decision)
        // Emit one physical intervention even if several arms proposed it.
        // Do not forward notifications or observations from discarded arms.
        const actors=lanes.filter(t=>t.event).map(t=>t.arm)
        if(actors.length)ctx.notify({stage:'junction',round:v.round,actors,action:result.action})
        for(const lane of lanes)lane.event=null
        turn.advance()
        return result.action
      }}
    }
  }
}

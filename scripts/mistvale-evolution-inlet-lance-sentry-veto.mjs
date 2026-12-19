// Browser-side move filter. No enemy inventories, action history, map id or
// hidden movement menus. Evaluate the proposed landing on the live board.
const active=u=>u.hp>0&&!u.guard&&!u.transport&&!u.z
const eligible=v=>v.round>=4&&v.side===0&&v.phase==='playing'&&
  v.config?.victory==='leaders'&&[2,3,4].includes(v.config.sides)
const at=(u,p)=>({...u,x:p.x,y:p.y,z:0})
const same=(a,b)=>a.x===b.x&&a.y===b.y&&(a.z??0)===(b.z??0)
const shield=(M,u)=>['armor','line'].includes(M.formation(u))

// Enemy speed is the next natural refresh. Allow a possible additional
// march as a warning, never as an assertion about an opponent's stock.
function bearings(M,v,lord,enemies,prior,arm){
  const d=M.distance,lines=[]
  for(const u of enemies){
    const r=M.stats(u),range=r.reach,gap=d(u,lord)-range
    const old=prior.get(u.id)
    const inbound=old&&old.side===u.side&&d(old,lord)-d(u,lord)>=2
    const direct=gap<=r.mp
    const burst=inbound||r.mobility?.fly||arm==='reserve'
    if(!direct&&gap>r.mp*(burst?2:1)+2)continue
    const shot=r.attacks.some(w=>w.reach>=2&&!w.magic)
    const weight=(direct?2:1)+(inbound?.5:0)
    lines.push({u,weight,shot,direct,range,mp:r.mp})
  }
  // Only the public start direction is known here. Do not derive a hidden
  // army or a lethal forecast from an empty view. Guard the last post for
  // the short opening window on a fogged second-seat duel.
  if(!lines.length&&v.fog&&v.config.sides===2&&v.seat===1&&v.round<=8){
    const u=M.mapOf(v).spawns.find(p=>p.side===1&&p.type==='leader')
    if(u)lines.push({u,weight:1,shot:false,blind:true})
  }
  return lines
}

function guardValue(M,lord,u,lines){
  const d=M.distance,gap=d(lord,u)
  if(gap>2)return 0
  const front=shield(M,u)
  let best=0
  for(const line of lines){
    const toward=d(lord,line.u)-d(u,line.u)
    const blocks=toward===gap
    const screen=line.shot&&front&&M.canScreen(line.u,lord,u)
    const value=gap===1?1+Number(blocks)+Number(screen)+.4*front:
      blocks?.65+.35*front:0
    best=Math.max(best,value*line.weight)
  }
  return best
}

function plan(M,v,a,arm,prior){
  if(a?.kind!=='move'||a.z)return
  const us=v.units.filter(u=>active(u)&&!u.side)
  const lord=us.find(u=>u.type==='leader'),u=us.find(t=>t.id===a.id)
  if(!lord||!u||u.acted||!u.mp||M.distance(lord,u)>2)return
  const d=M.distance,chief=u.id===lord.id,to=at(u,a)
  if(!chief&&d(lord,to)<=d(lord,u)&&d(lord,u)===1&&!shield(M,u))return
  const known=p=>!v.fog||M.explored(v,p)
  const enemies=v.units.filter(t=>t.side>0&&active(t)&&known(t))
  const lines=bearings(M,v,lord,enemies,prior,arm)
  const guards=us.filter(t=>t!==lord&&t!==u&&d(t,lord)===1)
  if(!chief&&!lines.length)return
  // Every original strike and every move gaining an immediate firing
  // target keeps priority. The caller may already have queued the weapon.
  const reach=M.stats(u).reach
  if(enemies.some(t=>d(to,t)<=reach&&M.inReach(v,to,t,reach)&&!M.inReach(v,u,t,reach)))return
  let why,score
  if(chief){
    // A leader can run *into* reach of an enemy initially out of range.
    const threats=enemies.map(t=>({t,r:M.stats(t)}))
    const exposure=p=>threats.reduce((n,{t,r})=>n+Number(d(p,t)<=r.mp+r.reach),0)
    if(exposure(to)<=exposure(lord)||exposure(to)<2&&u.hp>M.stats(u).hp*.55)return
    score=p=>-3*exposure(p)+Math.min(2,guards.filter(t=>d(t,p)===1).length)
    why='exposed-chief'
  }else{
    const blind=!!lines[0].blind
    const limit=arm==='reserve'&&!blind?2:1
    if(guards.length>=limit&&(!shield(M,u)||guards.some(g=>shield(M,g))))return
    if(blind&&(guards.length||d(u,lord)>1||d(to,lord)<=1))return
    score=p=>guardValue(M,lord,p,lines)
    const loss=score(u)-score(to)
    if(loss<(arm==='anchor'?1:.65))return
    why=blind?'last-post':guards.length?'lost-screen':'open-lane'
  }
  const info={why,near:lines.filter(t=>t.direct).length,guards:guards.length}
  if(arm==='anchor')return info
  // Keep as much of the proposed route as possible. Never claim a
  // hypothetical landing in fog as a legal alternative.
  const map=M.mapOf(v)
  let best=score(u)-.2*d(u,to)
  for(const p of M.moves(v,u.id,false)){
    if(p.z||!p.path?.length||p.cost>u.mp||same(p,a)||!known(p)||!p.path.every(known))continue
    if(d(p,lord)>1||M.wildAt?.(v,p)||M.defensePreview?.(v,u,p)||
      map.loot?.some(t=>same(t,p))||map.economy?.plots?.some(t=>same(t,p)))continue
    const t=at(u,p),n=score(t)
    if(n<score(u)||enemies.some(f=>d(f,t)===1&&d(f,u)>1))continue
    const merit=n-.2*d(t,to)-.05*p.cost
    if(merit>best){
      best=merit
      info.move={kind:'move',id:u.id,x:p.x,y:p.y,z:0}
    }
  }
  return info
}

// Preserve config identity for the legal friendly movement overlay.
// Only movement is reserved. Weapon, target, spells and acted are intact.
function reserve(v,id){
  const units=v.units.map(u=>u.id===id&&!u.side&&u.mp?{...u,mp:0}:u)
  const fields=Object.getOwnPropertyDescriptors(v)
  fields.units={value:units,enumerable:true,writable:true,configurable:true}
  return Object.create(Object.getPrototypeOf(v),fields)
}

export function veto(build,arm){
  if(!['anchor','reserve'].includes(arm))throw Error('Unknown sentry arm')
  return (M,ctx,base,record=()=>{})=>{
    let queue,previous=new Map(),last=0
    const push=(f,e)=>queue?queue.push([f,e]):f(e)
    const notify=e=>ctx.notify(e)
    const original=build(M,{...ctx,notify:e=>push(notify,e)},base,e=>push(record,e))
    return live=>{
      if(!eligible(live))return original(live)
      const prior=last===live.round-1?previous:new Map()
      last=live.round
      previous=new Map(live.units.filter(u=>u.side>0&&active(u)&&(!live.fog||M.explored(live,u)))
        .map(({id,x,y,side})=>[id,{x,y,side,z:0}]))
      queue=[]
      const turn=original(live)
      let held,replan,unlocked=false
      // A tactical reservation is not real movement expenditure. Validate
      // all movement refills against the live view. If one depends solely
      // on the synthetic deficit, discard the tentative queue and return
      // to the unmodified planner for the rest of this turn.
      function nextHeld(v,id){
        const s=unlocked?v:reserve(v,id)
        replan??=base(s)
        const a=replan.next(s)
        if(unlocked)return a
        const refill=a?.kind==='use'&&['elixir','tailwind'].includes(a.item)
        const march=a?.kind==='order'&&a.order==='march'
        if(refill&&!M.usable(v,v.units.find(u=>!u.side&&u.id===a.id),a.item)||
          march&&!M.recipients(v,a.id,a.order).length){
          unlocked=true
          replan=base(v)
          return replan.next(v)
        }
        return a
      }
      return {next(v=live){
        if(held!==undefined)return nextHeld(v,held)
        queue??=[]
        const a=turn.next(v),pending=queue
        queue=null
        const release=()=>{
          for(const [f,e] of pending)f(e)
          return a
        }
        const pick=plan(M,v,a,arm,prior)
        if(!pick)return release()
        const {move,...info}=pick
        let action=move
        if(!action){
          action=nextHeld(v,a.id)
          if(!action||action.kind==='move'&&action.id===a.id)return release()
        }
        // A movement can have a queued shot. Discard that turn's stale
        // queue, re-price the remaining moves with the same V13.12 memory,
        // and resume the incumbent at the next turn boundary.
        held=a.id
        const note={stage:'sentry-veto',arm,round:v.round,held,...info,adjusted:!!move}
        record({...note,proposal:a})
        notify({...note,action})
        return action
      }}
    }
  }
}

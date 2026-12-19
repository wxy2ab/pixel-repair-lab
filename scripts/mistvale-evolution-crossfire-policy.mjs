// Score an immediate team response only after the actual first attacker
// has finished. The controller receives exactly the active player's view.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {begin,place,landings} from './mistvale-evolution-contact-field.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
import {reserve,accepts} from './mistvale-evolution-pressure-hold.mjs'

const ground=u=>u&&u.hp>0&&!u.z&&!u.guard&&!u.transport
const front=(M,u)=>['armor','line'].includes(M.formation(u))
const at=(s,id)=>s.units.find(u=>u.id===id)
const pos=u=>({x:u.x,y:u.y,z:0})
const compare=(a,b)=>b.value-a.value
const first=rows=>rows[0]?.value??0
const option=(id,p)=>p.hold?null:{kind:'move',id,...pos(p)}
const worth=u=>u.type==='leader'?54:u.hero?19:13
export function trade(u,v,odds){
  const {dealt,taken,kill,loss}=odds
  return dealt+worth(v)*kill-.65*(taken+worth(u)*loss)
}

// Move labels are never predictions of an exact enemy command. At every
// branch independently maximize the next ordinary attack over legal
// destinations and weapons in the known area, also allowing no attack.
export function replies(M,s,ids,field){
  const targets=ids.map(id=>at(s,id)).filter(t=>ground(t)&&field.safe(t))
  const boards=new Map(),out=[]
  for(const a of s.units){
    if(!a.side||!ground(a)||!field.safe(a))continue
    const r=M.stats(a)
    const near=targets.filter(t=>M.distance(a,t)<=r.mp+r.reach)
    if(!near.length)continue
    if(!boards.has(a.side)){
      const wrap=Number((s.seat??0)+a.side>=s.gold.length)
      boards.set(a.side,begin(M,s,a.side,s.round+wrap))
    }
    const state=boards.get(a.side)
    let best
    for(const p of landings(M,state,a.id)){
      if(p.z||p.special||!field.safe(p))continue
      let moved
      for(const t of near){
        if(M.distance(p,t)>r.reach||!M.sight(state,p,t,field.tiles))continue
        moved??=p.hold?state:place(state,a.id,p)
        const foe=at(moved,a.id),victim=at(moved,t.id)
        for(const i of r.attacks.keys()){
          const b=M.preview(moved,a.id,victim.id,i)
          if(!b)continue
          const odds=M.exchangeOdds(foe,victim,b)
          const value=trade(foe,victim,odds)
          if(value<=0||best&&value<=best.value)continue
          best={id:a.id,target:t.id,side:a.side,value,...pos(p),attack:i,kill:odds.kill,
            damage:odds.dealt,physical:b.distance>=2&&!b.attacker.magic,
            screened:b.attacker.tactics.some(t=>t.label.en==='Screen')}
        }
      }
    }
    if(best)out.push(best)
  }
  return out.sort(compare)
}
function canFire(M,s,a,t,field){
  if(!M.sight(s,a,t,field.tiles))return null
  let best
  for(const i of M.stats(a).attacks.keys()){
    const b=M.preview(s,a.id,t.id,i)
    if(!b)continue
    const odds=M.exchangeOdds(a,t,b)
    const value=trade(a,t,odds)
    if(!best||value>best.value)best={value,kill:odds.kill,loss:odds.loss,taken:odds.taken,
      attack:{kind:'attack',id:a.id,target:t.id,attack:i}}
  }
  return best
}
export function protection(M,s,u,base,field,cells){
  const plans=[]
  const nearby=base.slice(0,3)
  for(const [a,ps] of cells){
    if(!front(M,a)||a.hp<.4*M.stats(a).hp)continue
    for(const p of ps){
      if(p.hold||M.distance(u,p)!==1)continue
      const guard={...a,...pos(p)}
      const ray=nearby.some(t=>t.physical&&!t.screened&&M.canScreen(t,u,guard))
      const block=nearby.some(t=>M.distance(p,t)===0)
      if(!ray&&!block)continue
      const after=place(s,a.id,p)
      // A body block may hand the opponent an even better shot at the
      // front. Include that target and reroute around the new occupancy.
      const next=replies(M,after,[u.id,a.id],field)
      const benefit=first(base)-first(next)
      if(benefit<.5)continue
      const value=benefit-.12*p.cost+.03*M.groundPower(guard,field.tiles[p.y][p.x])
      if(value>0)plans.push({id:a.id,move:option(a.id,p),attack:null,ray,block,
        value,benefit,worst:next[0]??null})
    }
  }
  return plans.sort(compare)[0]??null
}

// Use the legal attack, its chance of a kill, and the strongest remaining
// response. Keep the target alive in the non-kill branch. Damage does not
// disable a weapon. A counter-killed ally cannot provide screening.
export function suppress(M,s,u,base,field,cells){
  const choices=[]
  for(const [a,ps] of cells){
    const r=M.stats(a)
    for(const threat of base.slice(0,3)){
      const foe=at(s,threat.id)
      if(M.distance(a,foe)>a.mp+r.reach)continue
      for(const p of ps){
        if(M.distance(p,foe)>r.reach)continue
        const moved=p.hold?s:place(s,a.id,p)
        const hit=canFire(M,moved,at(moved,a.id),foe,field)
        if(!hit||hit.loss>.28||hit.value<=0)continue
        const value=hit.value+threat.value*hit.kill-.13*p.cost
        choices.push({a,p,hit,foe,value})
      }
    }
  }
  // Preserve a different shooter if the best unopposed line is a trap.
  const ranked=choices.sort(compare)
  const shortlist=new Set([...ranked.slice(0,3),...[...Map.groupBy(ranked,t=>t.a.id).values()].slice(0,3).map(ts=>ts[0])])
  let best
  for(const {a,p,foe,hit} of shortlist){
    const v=p.hold?s:place(s,a.id,p)
    const targets=[u.id,a.id]
    const worst=replies(M,v,targets,field)[0]??null
    const missing=id=>({...v,units:v.units.filter(t=>t.id!==id)})
    const killed=hit.kill?first(replies(M,missing(foe.id),targets,field)):0
    const fallen=hit.loss?first(replies(M,missing(a.id),[u.id],field)):0
    const remain=Math.max(0,1-hit.kill-hit.loss)
    const risk=remain*(worst?.value??0)+hit.kill*killed+hit.loss*fallen
    const benefit=first(base)-risk
    const value=hit.value+benefit-.13*p.cost
    if(value>0&&(!best||best.value<value))best={id:a.id,move:option(a.id,p),attack:hit.attack,
      value,benefit,kill:hit.kill,loss:hit.loss,worst,risk}
  }
  return best??null
}
export function decision(M,live,id){
  const s=M.v4Visible(live),u=at(s,id)
  if(!ground(u)||u.side||front(M,u)&&u.type!=='leader'||s.round>35)return null
  if(!s.units.some(a=>a.side&&ground(a)&&M.distance(a,u)<=M.stats(a).mp+M.stats(a).reach))return null
  const field=publicField(M,s)
  const base=replies(M,s,[id],field)
  if(first(base)<4)return null
  const cells=new Map()
  for(const a of s.units){
    if(a.side||a.acted||a.id===u.id||a.type==='leader'||!ground(a)||!field.safe(a))continue
    if(M.distance(a,u)>a.mp+1&&!base.slice(0,3).some(t=>M.distance(a,at(s,t.id))<=a.mp+M.stats(a).reach))continue
    cells.set(a,landings(M,s,a.id,{root:true}).filter(p=>!p.special&&!p.z&&field.safe(p)))
  }
  const cover=protection(M,s,u,base,field,cells),hunt=suppress(M,s,u,base,field,cells)
  if(!cover&&!hunt)return null
  return {round:s.round,unit:{id,type:u.type,hp:u.hp,reach:M.stats(u).reach,...pos(u)},base,cover,hunt}
}

// A single fork in a whole game. All alternatives have the same public
// trigger and otherwise use the same formation and leader controller.
export function respond(M,ctx,intent,arm,log){
  const P=masked(M),original=finish(M,ctx,staged(P,ctx,intent,'both'),()=>{})
  let used=false
  return v=>{
    let driver=original(v),previous=null,hold=null,pending=null,change=null
    if(used||v.round>35)return driver
    const send=(a,stage)=>{
      change.sent.push(a)
      ctx.notify({round:v.round,stage:'response-'+stage,action:a})
      return a
    }
    return {next(live=v){
      if(!used&&previous?.kind==='attack'){
        const proposal=decision(P,live,previous.id)
        if(proposal){
          used=true
          const plan=proposal[arm]
          change={proposal,arm,sent:[]}
          log.push(change)
          if(arm==='pass'||plan)driver=null
          if(plan){
            if(arm==='cover')hold={id:plan.id,round:v.round}
            pending=plan.attack
            if(plan.move)return send(plan.move,arm)
          }
        }
      }
      if(pending){
        const a=pending
        pending=null
        if(M.preview(P.v4Visible(live),a.id,a.target,a.attack))return send(a,'hit')
        change.blocked=true
      }
      const view=hold?reserve(live,hold):live
      driver??=ctx.fallback(view)
      let a=driver.next(view)
      if(hold&&!accepts(P,live,a,hold.id)){
        hold=null
        change.released=true
        driver=ctx.fallback(live)
        a=driver.next(live)
      }
      previous=a
      return a
    }}
  }
}

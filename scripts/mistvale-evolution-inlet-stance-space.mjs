// Estimate the cost of occupying a firing cell to nearby as-yet uncommitted
// allies. At most three units compete for cells. Compare BOTH arrangements
// on the same public targets and terrain. This is a planning approximation.
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {place,landings} from './mistvale-evolution-contact-field.mjs'
import {offers,choices,dot} from './mistvale-evolution-inlet-stance-policy.mjs'

const fix=x=>+x.toFixed(6)
const cap=x=>Math.max(-2,Math.min(2,x))
const ready=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport
const spot=t=>t.x+'/'+t.y
function threat(M,s,f,actor,enemies,target,odds){
  let survive=1
  const threats=[]
  for(const u of enemies){
    if(!M.sight(s,u,actor,f.tiles))continue
    const d=M.distance(actor,u)
    let kill=0
    for(const w of M.stats(u).attacks){
      if(w.reach<d)continue
      const fight=M.forecast(s,u,actor,w)
      if(fight)kill=Math.max(kill,M.exchangeOdds(u,actor,fight).kill)
    }
    // Marginal lethality against current HP, without assuming an actual
    // enemy order. Count each enemy once, discount a likely killed target.
    if(target===u.id)kill*=1-odds.kill
    if(kill>0){
      threats.push({id:u.id,kill:fix(kill)})
      survive*=1-Math.min(1,kill)
    }
  }
  return {threats,lethal:fix(1-survive*(1-odds.loss))}
}

// Keep the maximum value for a joint assignment of up to three allies.
// A target has one HP pool and one removal reward even under focus fire.
// Position bonuses require a still-useful strike, never a redundant attack.
export function allocate(edges){
  const groups=[...Map.groupBy(edges,t=>t.id).values()]
  if(groups.length>3)throw Error('Local formation exceeds three units')
  const picks=[],cells=new Set(),victims=new Map()
  let best=[],total=0
  function search(i,value){
    if(i===groups.length){
      if(value>total){best=picks.slice();total=value}
      return
    }
    search(i+1,value)
    for(const t of groups[i]){
      if(cells.has(t.cell))continue
      const old=victims.get(t.target),left=old?.hp??t.hp,alive=old?.alive??1
      const paid=Math.min(left,t.dealt)
      if(paid<=0||alive<=0)continue
      const delta=paid+alive*t.kill*t.bonus+t.position*Math.min(alive,paid/t.dealt)-t.cost
      if(delta<=0)continue
      cells.add(t.cell);picks.push(t)
      victims.set(t.target,{hp:left-paid,alive:alive*(1-t.kill)})
      search(i+1,value+delta)
      cells.delete(t.cell);picks.pop()
      if(old)victims.set(t.target,old)
      else victims.delete(t.target)
    }
  }
  search(0,0)
  return {best,total:fix(total)}
}
function team(M,s,field,friends,targets,p,q){
  const edges=[],d=M.distance
  const important=t=>spot(t)===spot(p)||spot(t)===spot(q)
  for(const u of friends){
    const r=M.stats(u),cells=landings(M,s,u.id).filter(c=>!c.special&&field.safe(c))
    for(const v of targets){
      if(d(u,v)>u.mp+r.reach)continue
      const priority=c=>M.terrainInfo(s,c.x,c.y,u,0,r).defense*.09+d(c,v)-c.cost*.25
      const possible=cells.filter(c=>d(c,v)<=r.reach&&M.sight(s,c,v,field.tiles))
      const subset=possible.filter(c=>important(c)||c.hold)
      const other=possible.filter(c=>!important(c)&&!c.hold).sort((a,b)=>priority(b)-priority(a))
      for(const dest of subset.concat(other.slice(0,4))){
        const board=place(s,u.id,dest),at=board.units.find(t=>t.id===u.id)
        for(const [attack,w] of r.attacks.entries()){
          if(d(at,v)>w.reach)continue
          const profile=M.preview(board,u.id,v.id,attack)
          if(!profile)continue
          const x=M.exchangeOdds(at,v,profile)
          const value=fix(x.dealt+(v.type==='leader'?32:13)*x.kill-x.taken-20*x.loss+priority(dest))
          if(value>0)edges.push({id:u.id,cell:spot(at),target:v.id,attack,value,hp:v.hp,
            dealt:x.dealt,kill:x.kill,bonus:v.type==='leader'?32:13,position:priority(dest),cost:x.taken+20*x.loss})
        }
      }
    }
  }
  return {...allocate(edges),claims:[...new Set(edges.filter(
    t=>t.cell===spot(q)).map(t=>t.id))]}
}
export function compareCells(M,v,e){
  const s=M.v4Visible(v),f=publicField(M,s),a=e.prior,order=e.orders[0],p=e.before,q=order.after
  const u=s.units.find(t=>t.id===a.id),next=place(s,u.id,{...order.action,cost:q.cost})
  const at=next.units.find(t=>t.id===a.id)
  const visible=s.units.filter(t=>ready(t)&&f.safe(t))
  const enemies=visible.filter(t=>t.side)
  const targets=enemies.filter(t=>t.id!==a.target||Math.max(q.kill,p.kill)<.65)
    .sort((a,b)=>M.distance(a,q)-M.distance(b,q)).slice(0,4)
  const friends=visible.filter(t=>!t.side&&t.id!==u.id&&!t.acted&&t.mp&&
    Math.min(M.distance(t,p),M.distance(t,q))<=t.mp)
    .sort((a,b)=>M.distance(a,q)-M.distance(b,q)).slice(0,3)
  const current=team(M,s,f,friends,targets,p,q),proposed=team(M,next,f,friends,targets,p,q)
  const before=threat(M,s,f,u,enemies,a.target,p),after=threat(M,next,f,at,enemies,a.target,q)
  return {current,proposed,before,after,change:fix(proposed.total-current.total),
    risk:fix(before.lethal-after.lethal),hp:u.hp,trade:order.trade,safety:order.safety}
}

// Only evaluate the first opportunity. Both horizons are physically
// observed even when the policy keeps Shoal. Subsequent moves of the
// longer plan are the original reactive stance controller.
export function enrich(c,z){
  const k=+(c.limit===4)
  const x=[z.before.lethal,z.after.lethal,z.risk,z.change/12,z.current.claims.length/3,
    z.current.best.length-z.proposed.best.length,+(z.hp<=4),+(z.after.lethal>.9&&z.risk<.05)]
  const v=c.v.concat(x.map(t=>fix(cap(t))),x.map(t=>fix(k*cap(t))))
  if(!v.every(Number.isFinite))throw Error('Invalid formation row')
  return {...c,v}
}
export function estimate(z){
  const exposed=z.after.lethal>.9&&z.risk<.05
  // Positive projected spillover alone cannot justify exposing a mover.
  const value=z.trade+.35*z.safety*(exposed?0:1)+16*z.risk+.85*Math.min(0,z.change)
  return {value:fix(value),exposed}
}
export function decide(model,e,z){
  const {value}=estimate(z)
  let best=null
  for(const raw of choices(e).slice(0,2)){
    const c=enrich(raw,z)
    const prior=cap((value-3)/30)*.25-(c.limit===4?.035:0)
    const [win,loss,better,worse]=model.heads?.map(w=>Math.min(1,Math.max(0,dot(c.v,w))))??[0,0,0,0]
    const predicted=win-model.penalty*loss+.12*(better-worse)
    const score=fix((1-model.mix)*prior+model.mix*predicted)
    if(score>model.margin&&(!best||score>best.score))best={limit:c.limit,score}
  }
  return best
}
export function player(build,model){
  return (M,ctx,base,record)=>{
    const pending=[]
    const start=build(M,{...ctx,notify:e=>pending.push(e)},base,record)
    let limit=null,count=0,position=0
    return initial=>{
      let turn=start(initial),shot
      return {next(v=initial){
        if(shot){
          const action=shot
          shot=null
          if(M.preview(M.v4Visible(v),action.id,action.target,action.attack)){
            ctx.notify({stage:'stance-fire',round:v.round,action})
            return action
          }
        }
        turn??=base(v)
        const a=turn.next(v)
        if((limit===null||count<limit)&&a?.kind==='attack'){
          const e=offers(M,v,a)
          if(e){
            if(limit===null)limit=decide(model,e,compareCells(M,v,e))?.limit??0
            if(count<limit){
              const t=e.orders[0]
              count++
              pending.length=0
              ctx.notify({stage:'stance',round:v.round,action:t.action,prior:a,shot:e.shot,
                style:t.style,index:0,position:position++,trade:t.trade,safety:t.safety})
              turn=null;shot=e.shot
              return t.action
            }
          }
        }
        for(const event of pending)ctx.notify(event)
        pending.length=0
        return a
      }}
    }
  }
}

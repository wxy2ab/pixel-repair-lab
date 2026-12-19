// Archived losses choose the starting round only. This module receives
// neither the history nor any reference targets or opponent inventories.
import {front,support} from './mistvale-evolution-rally-field-policy.mjs'
import {begin,place,landings} from './mistvale-evolution-contact-field.mjs'
import {reserve,accepts} from './mistvale-evolution-pressure-hold.mjs'
const clamp=x=>Math.min(1,Math.max(0,x))
const movable=u=>u.hp>0&&!u.guard&&!u.transport&&!u.z
const xy=p=>({x:p.x,y:p.y,z:p.z??0})

// A conservative envelope: refresh each opponent separately. Positions
// are legal on the observed board, not a prediction of joint enemy play.
// A source contributes at most one attack regardless of available hexes.
export function envelope(M,s,defender){
  const seen=new Map(),rows=[]
  for(const u of s.units){
    if(!movable(u)||u.side<=0||s.fog&&!M.explored(s,u))continue
    const stats=M.stats(u)
    if(M.distance(defender,u)>stats.mp+stats.reach+defender.mp+2)continue
    if(!seen.has(u.side))seen.set(u.side,begin(M,s,u.side,s.round))
    const t=seen.get(u.side),actor=t.units.find(a=>a.id===u.id)
    const cells=landings(M,t,u.id).filter(p=>!p.z)
      .map(p=>({...actor,...xy(p)}))
    rows.push({actor,cells,weapons:M.stats(actor).attacks})
  }
  return rows
}
export function exposure(M,s,d,rows){
  let near=0,now=0,covered=0,incoming=0
  const friends=s.units.filter(t=>t!==d&&!t.side&&movable(t)&&M.distance(t,d)===1)
  const terrain=M.evasion(s,d)
  for(const {actor,cells,weapons}of rows){
    let worst=0,hitsNow=false,blocked=false
    for(const from of cells){
      const gap=M.distance(d,from)
      if(gap===0)continue
      for(const w of weapons){
        if(w.reach<gap||!M.inReach(s,from,d,w.reach))continue
        const guarded=!w.magic&&gap>1&&friends.some(g=>M.canScreen(from,d,g))
        if(guarded)blocked=true
        const immediate=M.distance(actor,from)===0
        if(immediate)hitsNow=true
        worst=Math.max(worst,w.strikes*w.damage*(guarded?.75:1)*(immediate?1:.60))
      }
    }
    if(blocked)covered++
    if(!worst)continue
    near++
    now+=+hitsNow
    incoming+=worst
  }
  // The absolute score is a heuristic, not an expected HP loss.
  const heal=Math.max(0,...friends.map(t=>M.stats(t).heal??0))
  const danger=incoming*Math.max(.25,1-terrain/100)
  const score=15*clamp(danger/d.hp)+Math.min(120,danger)*.25+now*3+near*1.5-
    Math.min(heal,8)*.65-Math.min(3,friends.length)*1.9-.08*terrain
  return {near,now,covered,incoming,heal,terrain,score}
}

export function consolidate(M,s,c,held){
  const ally=c.units.filter(u=>u.mp&&!u.acted&&!held.has(u.id)&&c.meta.get(u).danger>=.85*u.hp)
  const priority=u=>{
    const q=c.meta.get(u)
    return Math.min(q.danger/u.hp,4)+1.5*(u===c.chief)+
      (c.range.get(u).reach>=2?1:0)+.6*(q.hurt>9)-1.1*!!q.here
  }
  let best
  for(const u of ally.sort((a,b)=>priority(b)-priority(a)).slice(0,3)){
    const rows=envelope(M,s,u)
    if(!rows.length)continue
    const before=exposure(M,s,u,rows)
    if(!before.near)continue
    const strikes=c.foes.filter(f=>M.inReach(s,u,f,c.range.get(u).reach))
    const map=M.mapOf(s),tile=p=>(map.layers?.[0]??map).tiles[p.y][p.x]
    for(const p of landings(M,s,u.id,{root:true})){
      if(p.hold||p.z||p.special||tile(p)==='w'||M.distance(u,p)>3)continue
      const view=place(s,u.id,p),v=view.units.find(t=>t.id===u.id)
      if(strikes.length&&!strikes.some(f=>M.inReach(view,v,f,c.range.get(u).reach)))continue
      if(!c.units.some(t=>t!==u&&M.distance(t,v)<=2))continue
      const after=exposure(M,view,v,rows)
      const gain=before.score-after.score-1.45*M.distance(u,p)
      if(gain>Math.max(5,best?.gain??0))
        best={action:{kind:'move',id:u.id,...xy(p)},before,after,gain}
    }
  }
  return best
}

export function responseOrder(M,s,c,screen){
  const bank=s.commands?.[0]
  if(!bank||bank.used)return
  let best
  for(const order of ['ward','heal']){
    if(bank.points<M.commandTypes[order].cost)continue
    for(const u of c.units){
      const group=M.recipients(s,u.id,order)
      let value=0
      for(const t of group){
        const q=c.meta.get(t)
        if(!q)continue
        const risk=clamp(q.danger/t.hp)
        const gain=order==='heal'?Math.min(12,q.hurt)*(.5+.5*risk):
          Math.min(14,.15*q.danger)*(screen?1.15:.74)
        value+=gain*(t===c.chief?1.4:1)
      }
      if(value>Math.max(6,best?.value??0))
        best={action:{kind:'order',id:u.id,order},group:group.map(t=>t.id),value}
    }
  }
  return best
}

export function care(M,s,c,screen){
  const shop=M.v11Orders
  const wounded=c.units.filter(u=>c.meta.get(u).hurt>=7)
  const critical=u=>c.meta.get(u).hurt*(1+clamp(c.meta.get(u).danger/u.hp))*(u===c.chief?1.5:1)
  const patient=wounded.sort((a,b)=>critical(b)-critical(a))[0]
  const sum=wounded.reduce((x,u)=>x+Math.min(20,c.meta.get(u).hurt),0)
  const offer=(u,item,op)=>M.usable(s,u,item)?shop.item(u,item,op):
    !s.bag[item]&&shop.craft(s,item,screen?20:8)
  if(patient&&sum>=32){
    if(M.usable(s,patient,'aurora'))return shop.item(patient,'aurora')
    const a=offer(patient,'daybreak')
    if(a)return a
  }
  if(patient&&critical(patient)>=18){
    const a=offer(patient,'potion')
    if(a)return a
  }
  const guards=c.units.filter(u=>!u.gear&&c.meta.get(u).danger>=u.hp)
  const worth=u=>Math.min(3,c.meta.get(u).danger/u.hp)+(u===c.chief?3:u.hero?1:0)
  for(const u of guards.sort((a,b)=>worth(b)-worth(a))){
    const a=offer(u,'cloak','equip')
    if(a)return a
  }
}

// Keep selected allies in place without hiding their attack or skill.
// Validate all consumables against real movement points.
export function settle(M,ctx,held,v){
  let released=!held.size
  const view=s=>released?s:[...held].reduce((w,id)=>reserve(w,{id,round:s.round}),s)
  let driver=ctx.fallback(view(v))
  return {next(live=v){
    const a=driver.next(view(live))
    if(released||[...held].every(id=>accepts(M,live,a,id)))return a
    released=true
    driver=ctx.fallback(live)
    return driver.next(live)
  }}
}

export function relief(M,ctx,prior,{start,span,arm},log){
  const screen=arm==='screen'
  return live=>{
    const round=live.round
    if(round<start)return prior(live)
    if(round>=start+span||!live.units.some(t=>!t.side&&t.type==='leader'))return ctx.fallback(live)
    let checked=false,store=0,driver,late=false,end
    const served=new Set(),held=new Set()
    const record=(action,name,more={})=>{
      const event={round,action,stage:'relief-'+name,...more}
      log.push(event)
      ctx.notify(event)
      return action
    }
    return {next(v=live){
      if(!driver){
        const s=M.v4Visible(v),c=front(M,s)
        if(!checked){
          checked=true
          const item=responseOrder(M,s,c,screen)
          if(item)return record(item.action,'order',{group:item.group,value:item.value})
        }
        if(store<(screen?3:5)){
          const a=care(M,s,c,screen)
          if(a){store++;return record(a,'store')}
        }
        if(screen&&held.size<2){
          const pick=consolidate(M,s,c,held)
          if(pick){
            held.add(pick.action.id)
            const {action,...more}=pick
            return record(action,'move',more)
          }
        }
        if(served.size<2){
          const a=support(M,s,c,served)
          if(a){served.add(a.id);return record(a,'skill')}
        }
        driver=settle(M,ctx,held,v)
      }
      const a=end??driver.next(v)
      if(a.kind==='end'&&!late){
        end=a
        const s=M.v4Visible(v)
        if(!s.units.some(u=>!u.side&&u.type==='leader'))return a
        const next=care(M,s,front(M,s),screen)
        if(next){
          if(next.kind==='use'||next.kind==='equip'||store>=6)late=true
          store++
          return record(next,'late')
        }
        late=true
      }
      return a
    }}
  }
}

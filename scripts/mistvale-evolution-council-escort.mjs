// Before committing a shooter, compare its legal landing/attack pairs
// together with the screen that could follow. Recheck after each order.
import {group,plans,choose,exposure} from './mistvale-evolution-maneuver-policy.mjs'
import {staged,local} from './mistvale-evolution-maneuver-stage.mjs'
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {accepts,reserve} from './mistvale-evolution-pressure-hold.mjs'
import {screenAfter} from './mistvale-evolution-council-policy.mjs'

const near=(p,q)=>p.x===q.x&&p.y===q.y&&(p.z??0)===(q.z??0)
const move=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:0})
const line=(M,u)=>u.type!=='leader'&&['line','armor'].includes(M.formation(u))
export function reinforce(M,v){
  const s=M.v4Visible(v),own=s.units.filter(t=>!t.side&&t.hp>0&&!t.guard)
  if(own.length<6||own.filter(u=>M.stats(u).reach>=2).length*2<own.length)return
  const shields=own.filter(u=>line(M,u)).length,healers=own.filter(u=>M.stats(u).heal>0).length
  const need=shields*4<own.length,heal=!healers&&shields>0
  if(!need&&!heal||M.atCapacity?.(s))return
  const cell=M.recruitCells(s).find(p=>!s.fog||M.explored(s,p))
  if(!cell)return
  const {x,y,z=0}=cell
  let best
  for(const type of M.recruitTypes(s)){
    const unit=M.twilightUnit(s,{side:0,x,y,z,type,branch:0}),r=M.stats(unit)
    if(r.cost+10>s.gold[0])continue
    const shield=need&&line(M,unit),medic=heal&&r.heal>0
    if(!shield&&!medic)continue
    const score=(medic?20+2*r.heal:0)+(shield?12:0)+r.hp*.24+r.mp-.45*r.cost
    if(!best||score>best.score)best={action:{kind:'recruit',x,y,z,type},score,shields,healers,
      role:medic?'medic':'screen',reserve:s.gold[0]-r.cost}
  }
  return best
}
// Gross physical volume on open lines. A screen gives a 25 point
// modifier, not immunity. Do not include magic or a likely eliminated foe.
export function rays(M,team,u,target,kill){
  const {s,foes,own}=team,d=M.distance
  const map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  let mask
  const risks=[]
  for(const t of foes){
    const gap=d(u,t.u)
    if(gap<2||gap>t.r.reach||own.some(w=>M.canScreen(t.u,u,w)))continue
    const power=Math.max(0,...t.r.attacks.filter(a=>!a.magic&&a.reach>=gap).map(a=>a.damage*a.strikes))
    if(!power)continue
    mask??=s.fog?tiles.map((row,y)=>Array.from(row,(c,x)=>M.explored(s,{x,y,z:0})?c:'m')):tiles
    if(M.sight(s,t.u,u,mask))risks.push({foe:t.u,power:power*(t.u.id===target?1-kill:1)})
  }
  return risks
}
export function protect(M,team,pick,held){
  const {s,own,foes,chief}=team,{attack}=pick
  const u=own.find(t=>t.id===attack.id),victim=foes.find(t=>t.u.id===attack.target).u
  if(line(M,u)||u===chief)return pick
  const d=M.distance,r=M.stats(u),map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  const possible=landings(M,s,u.id,{root:true}).filter(p=>!p.z&&!p.special&&d(p,victim)<=r.reach)
  const original=possible.find(p=>pick.move?near(p,pick.move):p.hold)
  if(!original)return pick
  function value(p){
    const at=place(s,u.id,p),next=at.units.find(w=>w.id===u.id)
    const odds=M.preview(at,u.id,victim.id,attack.attack)
    if(!odds)return
    const {dealt,taken,loss,kill}=M.exchangeOdds(next,victim,odds)
    const danger=rays(M,team,next,victim.id,kill)
    const cover=danger.length&&screenAfter(M,at,u.id,held)
    const guard=cover&&{...own.find(w=>w.id===cover.action.id),...cover.action}
    const raw=danger.reduce((n,t)=>n+t.power,0)
    const saved=guard?danger.reduce((n,t)=>n+(M.canScreen(t.foe,next,guard)?t.power*.25:0),0):0
    const score=dealt-taken-loss*u.hp+10*kill-.28*exposure(M,team,p)-.28*raw+saved+
      .15*M.groundPower(next,tiles[p.y][p.x])-.4*p.cost+1.5*p.hold
    return {score,raw,saved,cover:cover?.action,p}
  }
  const start=value(original)
  if(!start||!start.raw)return pick
  let best=start
  for(const p of possible){
    if(p===original)continue
    const alt=value(p)
    if(alt&&alt.score>best.score&&alt.raw-alt.saved<=start.raw-start.saved)best=alt
  }
  const {p,raw,saved,cover}=best
  return {...pick,move:p.hold?null:move(u,p),support:{raw,saved,cover:cover??null,
    adjusted:p!==original,original:pick.move}}
}

// If nobody can reach an exposed ally this turn, bring one guard into
// supporting distance toward an approach. No enemy endpoint is inferred.
export function converge(M,team,held){
  const {s,roles,foes,chief}=team,d=M.distance
  const allies=roles.filter(t=>t.role==='archer'||t.role==='medic'||t.role==='striker')
  const shields=roles.filter(t=>t.role==='screen')
  let best
  for(const {u} of shields){
    if(u.acted||!u.mp||held.some(t=>t.id===u.id)||foes.some(t=>M.canScreen(t.u,chief,u)))continue
    const menu=landings(M,s,u.id,{root:true}).filter(p=>!p.hold&&!p.special&&!p.z)
    for(const {u:ally} of allies){
      if(d(u,ally)>u.mp+4||shields.some(t=>d(t.u,ally)<=2))continue
      const threats=foes.filter(t=>d(ally,t.u)<=t.r.reach+t.r.mp&&t.r.attacks.some(a=>a.reach>=2&&!a.magic))
      if(!threats.length)continue
      for(const p of menu){
        const gap=d(p,ally),gain=d(u,ally)-gap
        if(gap>3||gain<=0)continue
        const front=threats.filter(t=>d(p,t.u)<d(ally,t.u)).length
        const added=Math.max(0,exposure(M,team,p)-exposure(M,team,u))
        if(!front||added>=.8*u.hp)continue
        const score=gain+Math.min(3,front)-.12*added-gap-.1*p.cost
        if(score>0&&(!best||best.score<score))best={score,role:'screen',ally:ally.id,action:move(u,p)}
      }
    }
  }
  return best
}
export function escort(M,ctx,model,arm,log){
  const send=t=>{log.push(t);ctx.notify(t);return t.action}
  const stage=staged(M,{fallback:ctx.fallback,notify:send},model,'deploy')
  let since=null,buys=0
  return initial=>{
    const {round}=initial
    const contact=arm!=='staff'&&round>=4&&round<=30&&local(M,initial)
    if(contact)since??=round
    let driver,attempt=false,finished=!contact||round>=since+5
    let focus,pending,after,formed=false,free=false
    const moved=new Set(),held=[]
    const post=(item,name)=>{
      held.push({round,id:item.action.id})
      return send({round,...item,stage:name})
    }
    return {next(v=initial){
      if(!attempt){
        attempt=true
        if(arm!=='pair'&&buys<3&&round>=4&&round<=14){
          const t=reinforce(M,v)
          if(t){buys++;return send({round,...t,stage:'staff'})}
        }
      }
      if(!finished){
        const view=held.reduce(reserve,v)
        if(pending){
          const {attack:a,role}=pending
          pending=null
          if(M.preview(M.v4Visible(v),a.id,a.target,a.attack)){
            after=a.id
            return send({round,stage:'finish',role,action:a})
          }
        }
        if(after!=null){
          const cover=screenAfter(M,view,after,held)
          after=null
          if(cover)return post(cover,'guard')
        }
        const team=group(M,view,plans.volley)
        if(team&&!formed){
          formed=true
          const t=converge(M,team,held)
          if(t)return post(t,'gather')
        }
        const hit=team&&moved.size<6&&choose(M,view,team,plans.volley,focus,moved)
        if(hit){
          const t=protect(M,team,hit,held)
          focus=t.attack.target
          moved.add(t.attack.id)
          if(t.move)pending=t
          else after=t.attack.id
          return send({round,stage:'exchange',role:t.role,action:t.move??t.attack,support:t.support??null})
        }
        finished=true
      }
      if(free)return driver.next(v)
      const planning=held.reduce(reserve,v)
      driver??=arm==='staff'||contact?ctx.fallback(planning):stage(planning)
      const action=driver.next(planning)
      if(held.every(t=>accepts(M,v,action,t.id)))return action
      free=true
      driver=ctx.fallback(v)
      return driver.next(v)
    }}
  }
}

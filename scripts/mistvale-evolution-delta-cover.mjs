// A plan may change as soon as our own last visible attack removes a
// commander. No opposing observations, scores or hidden positions enter.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {sector,escort} from './mistvale-evolution-harbor-shield.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {policy} from './mistvale-evolution-delta-policy.mjs'

export const plans=['shield','healing','relocate']
const front=(P,u)=>['line','armor'].includes(P.formation(u))
// A new recruit must occupy a real, visible, vacant castle square.
// Test the actual directional protection from each candidate square.
export function hire(P,v,b,heal){
  const {s,lord,friends}=b,d=P.distance
  const cells=P.recruitCells(v).filter(p=>!s.fog||P.explored(s,p))
  if(!cells.length)return
  const adjacent=friends.filter(u=>d(u,lord)===1)
  const shielded=adjacent.some(u=>front(P,u))
  if(shielded&&(!heal||adjacent.some(u=>P.stats(u).heal>0)))return
  const {axes}=sector(P,b)
  let best
  for(const p of cells)for(const type of P.recruitTypes(s)){
    const u=P.twilightUnit(s,{type,side:0,...p}),r=P.stats(u)
    if(shielded?!r.heal:!front(P,u))continue
    const guard={...u,hp:r.hp}
    const cover=axes.filter(t=>P.canScreen(t,lord,guard)).length
    const score=cover*20+(r.hp+2*(r.heal||0))/Math.max(1,r.cost)-.08*r.cost
    const action=P.v11Orders.pay(s,{kind:'recruit',type,...p},{gold:r.cost},28)
    if(action&&(!best||score>best.score))best={score,action}
  }
  return best?.action
}
// Relocate to a playable cell with less multi-dose exposure. Moving away
// from a keep gives up recruitment, so require a positive safety gain.
export function relocate(P,b){
  const {s,lord,friends,foes}=b
  if(!lord.mp||lord.acted)return
  const {field,axes}=sector(P,b)
  if(!axes.length)return
  const score=p=>{
    const t={...lord,x:p.x,y:p.y},adj=friends.filter(u=>P.distance(u,t)===1)
    const defence=adj.filter(u=>front(P,u))
    const risks=foes.map(({u,r})=>{
      const gap=P.distance(u,t)-r.reach
      const speed=Math.max(1,r.mp)
      const threat=Math.max(0,4-gap/speed)+2*(gap<=speed)+1*(gap<=2*speed)
      const blocked=defence.some(a=>P.canScreen(u,t,a))
      return threat*(r.reach>1?1:.48)*(blocked?.75:1)
    }).sort((a,b)=>b-a)
    const cover=4*adj.some(u=>P.stats(u).heal>0)+.32*Math.min(40,P.evasion(s,t))
    return cover+3*(field.tiles[t.y][t.x]==='k')-4*(risks[0]??0)-risks.reduce((a,z)=>a+z,0)
  }
  const here=score(lord)
  let best
  for(const p of landings(P,s,lord.id,{root:true})){
    if(p.hold||p.z||!field.safe(p)||p.special&&field.tiles[p.y][p.x]!=='k'||
      P.wildAt?.(s,p)||P.defensePreview?.(s,lord,p))continue
    const gain=score(p)-here
    if(gain>(best?.gain??2))best={gain,p}
  }
  if(best)return P.v11Orders.move(lord,best.p)
}
export function rescue(M,ctx,base,record,arm,mode){
  const P=masked(visible(M)),run=policy(M,ctx,base,record,()=>arm)
  let pending,hit
  return live=>{
    let driver,prepared=false,attempts=0
    const sent=new Set()
    return {next(v=live){
      if(pending){
        if(!P.v4Visible(v).units.some(u=>u.id===pending&&u.hp>0)){
          hit=v.round
          record({stage:'rescue',mode,round:hit,target:pending})
        }
        pending=null
      }
      if(hit&&v.round<hit+3&&!prepared&&attempts++<12){
        const b=situation(P,v)
        if(b){
          let a
          if(mode==='relocate')a=relocate(P,b)
          else{
            const near=b.friends.filter(u=>P.distance(u,b.lord)===1)
            a=hire(P,v,b,mode==='healing')
            if(!a&&!near.some(u=>front(P,u))&&sent.size<2){
              a=escort(P,b,sector(P,b),sent)
              if(a)sent.add(a.id)
            }
          }
          if(a){
            if(a.kind==='move'&&a.id===b.lord.id)prepared=true
            ctx.notify({stage:'rescue',mode,round:v.round,action:a})
            return a
          }
        }
        prepared=true
      }
      driver??=run(v)
      const a=driver.next(v)
      if(!hit&&a?.kind==='attack'&&P.v4Visible(v).units.some(u=>u.id===a.target&&u.type==='leader'&&u.side))
        pending=a.target
      return a
    }}
  }
}

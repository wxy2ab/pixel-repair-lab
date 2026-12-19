// Honor the archived commander. Only a visible, affordable reinforcement
// can displace a normal decision. New troops are assigned a deployment hex
// by visible pressure; the next request reads the new board from scratch.
import {resume} from './mistvale-evolution-circuit-relief-origin.mjs'
import {sell} from './mistvale-evolution-beacon-hard-arsenal.mjs'
const isLine=role=>role==='line'||role==='armor'
export function allocation(M,s){
  const own=s.units.filter(u=>!u.side&&u.hp>0&&!u.guard&&u.type!=='leader')
  const shield=own.filter(u=>isLine(M.formation(u))).length
  const healer=own.filter(u=>M.stats(u).heal>0).length
  const bows=own.filter(u=>M.stats(u).reach>=3).length
  const visible=s.units.filter(t=>t.side>0&&!t.guard&&t.hp>0&&(!s.fog||M.explored(s,t)))
  const ranged=visible.filter(t=>M.stats(t).attacks.some(a=>!a.magic&&a.reach>=2)).length
  const want=Math.max(2,Math.ceil(bows/(ranged>=3?2.5:3.5)))
  const aid=Math.floor((own.length+1)/8)
  return {n:own.length,shield,healer,bows,ranged,want,aid}
}
export function choose(offers,need,style){
  const quality=t=>t.r.hp/t.r.cost+.015*t.r.mp
  const lines=offers.filter(t=>isLine(t.role)).sort((a,b)=>quality(b)-quality(a))
  const nurses=offers.filter(t=>t.r.heal>0).sort((a,b)=>b.r.heal/b.r.cost-a.r.heal/a.r.cost)
  const archers=offers.filter(t=>t.r.reach>=3).sort((a,b)=>a.r.cost-b.r.cost)
  if(style==='balance'){
    if(need.shield<need.want&&lines.length)return lines[0]
    if(need.healer<need.aid&&nurses.length)return nurses[0]
  }
  return archers[0]
}
export function deploy(M,v,s,style){
  const cells=M.recruitCells(v).filter(p=>!p.z&&(!s.fog||M.explored(s,p)))
  if(!cells.length)return
  const chief=s.units.find(u=>!u.side&&u.type==='leader')
  if(!chief)return
  const offers=M.recruitTypes(s).map(type=>{
    const unit=M.twilightUnit(s,{type,side:0,branch:0})
    return {type,r:M.stats(unit),role:M.formation(unit)}
  }).filter(t=>t.r.cost<=s.gold[0])
  const need=allocation(M,s),candidate=choose(offers,need,style)
  if(!candidate)return
  const {type,r,role}=candidate
  const targets=s.units.filter(t=>t.side>0&&!t.guard&&t.hp>0&&(!s.fog||M.explored(s,t)))
  const d=M.distance
  const threat=targets.toSorted((a,b)=>d(a,chief)-d(b,chief))[0]
  const cover=s.units.filter(t=>!t.side&&t.hp>0&&(!t.guard)&&(t.type==='leader'||M.stats(t).reach>=3))
  const priority=p=>{
    const protect=isLine(role)&&threat?cover.filter(u=>d(p,u)===1&&d(p,threat)+1===d(u,threat)).length:0
    const close=targets.filter(t=>d(t,p)<=M.stats(t).reach).length
    return 10*protect-(threat?d(p,threat):d(p,chief))-(r.heal?6:1)*close
  }
  const {x,y}=cells.sort((a,b)=>priority(b)-priority(a))[0]
  return {action:{kind:'recruit',type,x,y,z:0},cost:r.cost,need}
}
export function recruit(M,ctx,model,{controller,start,spec},log){
  const prior=resume(M,ctx,model,controller)
  return v=>{
    if(v.round<start||v.round>=start+spec.span)return prior(v)
    let offers=0,bought=0,driver
    const send=(action,reason,detail)=>{
      const event={stage:'sentry',round:v.round,action,reason,...detail}
      ctx.notify(event);log.push(event)
      return action
    }
    return {next(live=v){
      if(!driver){
        const s=M.v4Visible(live)
        if(offers<spec.sales){
          const q=sell(M,s)
          if(q){offers++;return send(q.action,'exchange',{price:q.price})}
          offers=spec.sales
        }
        if(bought<spec.count){
          const q=deploy(M,live,s,spec.style)
          if(q){
            bought++
            return send(q.action,'garrison',{cost:q.cost,need:q.need})
          }
        }
        driver=prior(live)
      }
      return driver.next(live)
    }}
  }
}

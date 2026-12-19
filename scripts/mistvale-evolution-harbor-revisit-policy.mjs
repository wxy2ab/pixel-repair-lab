// All three formations use the same workshop and assault schedule.
// Reassign the home team from the public board before each deployment.
// Kept actors are reserved for this turn only and rejoin the joint rush.
import {harbor,schedule} from './mistvale-evolution-harbor-hard-policy.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {sector,escort,nest} from './mistvale-evolution-harbor-shield.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {lanes} from './mistvale-evolution-detach-lanes.mjs'
import {stay} from './mistvale-evolution-toll-hard-quarry.mjs'

export const names=['keep','grove','patrol']
export function layout(town,players,mode){
  if(!names.includes(mode))throw Error('Unknown deployment')
  const q=schedule({town},players,2)
  return {...q,mode,width:players===2?12:6,main:players===2?19:12,
    standoff:town===1?11:15,wall:town===1?9:12,buy:10}
}

function sortie(M,b,scene){
  const {s,foes,lord}=b,d=M.distance
  let best
  for(const {u,r} of foes.filter(({u,r})=>d(u,lord)<=r.mp+r.reach+3)
    .sort((a,h)=>d(a.u,lord)-d(h.u,lord)).slice(0,3)){
    for(const e of lanes(M,s,u,scene.field,true)){
      if(e.loss>.25||d(e.p,lord)>7)continue
      const rank=e.value+18*e.kill+2*r.reach-d(u,lord)-5*e.loss
      if(rank>(best?.rank??1))best={rank,e,target:u.id}
    }
  }
  if(!best)return
  const {e,target}=best,attack={kind:'attack',id:e.id,attack:e.attack,target}
  if(e.p.hold)return {action:attack}
  return {action:{kind:'move',id:e.id,x:e.p.x,y:e.p.y,z:0},attack}
}
export function watch(M,b,{axes,field}){
  const d=M.distance,{friends,lord,s}=b
  const aim=axes.toSorted((a,b)=>d(a,lord)-d(b,lord))[0]
  if(!aim)return
  const units=friends.filter(t=>!t.acted&&!t.hero&&d(lord,t)<=7&&M.stats(t).reach>=2&&!M.stats(t).heal)
  const marksman=units.sort((a,b)=>M.stats(b).reach-M.stats(a).reach||d(lord,a)-d(lord,b))[0]
  if(!marksman)return
  let best
  for(const p of landings(M,s,marksman.id,{root:true})){
    if(p.special||p.z||!field.safe(p)||d(p,lord)>5)continue
    const cover=field.tiles[p.y][p.x]
    const score=1.5*(d(aim,lord)-d(aim,p))-2*Math.abs(d(p,lord)-3)+
      (cover==='h'?5:cover==='f'?4:0)-p.cost*.15
    if(score>(best?.score??-Infinity))best={score,p}
  }
  if(best)return {id:marksman.id,action:best.p.hold?null:M.v11Orders.move(marksman,best.p)}
}

export function revisit(M,ctx,intent,q,record){
  const P=masked(visible(M)),core=harbor(P,ctx,intent,q,record)
  return live=>{
    const round=live.round
    if(round<q.start||round>=q.launch)return core(live)
    const keep=new Set()
    let driver,posted=false,manned=false,hit=false,pending,steps=0
    const send=(action,reason)=>{
      const e={round,action,reason,stage:'harbor-hard',post:q.mode}
      record(e);ctx.notify(e)
      return action
    }
    return {next(v=live){
      if(!driver&&steps++<12){
        const b=situation(P,v)
        if(b){
          const {s,lord,friends,direct}=b
          keep.add(lord.id)
          const scene=sector(P,b)
          if(pending){
            const a=pending;pending=null
            if(P.preview(s,a.id,a.target,a.attack))return send(a,'intercept')
          }
          if(q.mode==='patrol'&&!hit){
            hit=true
            const r=sortie(P,b,scene)
            if(r){pending=r.attack;keep.add(r.action.id);return send(r.action,'intercept')}
          }
          if(q.mode==='patrol'&&!manned){
            manned=true
            const r=watch(P,b,scene)
            if(r){
              keep.add(r.id)
              if(r.action)return send(r.action,'picket')
            }
          }
          if(!posted){
            posted=true
            const a=nest(P,b,scene,q.mode==='grove')
            if(a)return send(a,'home')
          }
          const adjacent=friends.filter(t=>P.distance(lord,t)===1)
          const shields=adjacent.filter(u=>['armor','line'].includes(P.formation(u)))
          const medic=adjacent.find(t=>P.stats(t).heal>0)
          const cap=q.mode==='keep'?2:1
          for(const t of shields.slice(0,cap))keep.add(t.id)
          if(medic&&q.mode!=='patrol')keep.add(medic.id)
          if(shields.length<cap||!medic&&q.mode!=='patrol'){
            const a=escort(P,b,scene,keep)
            if(a){keep.add(a.id);return send(a,'escort')}
          }
          const pool=s.commands?.[0]
          if((direct||round>=q.launch-2)&&pool&&!pool.used&&pool.points>=P.commandTypes.ward.cost&&
              P.recipients(s,lord.id,'ward').some(u=>u.id===lord.id))
            return send({kind:'order',order:'ward',id:lord.id},'screen')
        }
      }
      const view=stay(v,keep)
      driver??=core(view)
      return driver.next(view)
    }}
  }
}

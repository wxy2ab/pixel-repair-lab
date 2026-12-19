import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {project} from './mistvale-evolution-inlet-shieldnet-policy.mjs'
import {honest} from './mistvale-evolution-inlet-sanctum-refill.mjs'
import {watch as prior,warning,retreat} from './mistvale-evolution-inlet-stranded-watch-policy.mjs'

// Claim a threatened melee approach before sending the last local
// soldier away. A support unit can plug an entry, but only an actual
// frontliner counts for physical projectile screening.
export function cover(P,v,s,lord,target,outer){
  const d=P.distance,field=publicField(P,s)
  const enemies=s.units.filter(t=>t.side&&t.hp>0&&!t.z&&(!s.fog||P.explored(s,t)))
  const own=s.units.filter(u=>!u.side&&u!==lord&&u.hp>0&&!u.guard&&!u.transport&&!u.z)
  let best
  for(const u of own){
    if(!u.mp||u.acted||P.promotable(u)||d(u,lord)>u.mp+1||d(u,target)>u.mp+1)continue
    if(enemies.some(t=>d(u,t)<=P.stats(u).reach))continue
    for(const p of landings(P,v,u.id,{root:true})){
      if(p.special||p.z||d(target,p)!==1||!field.safe(p)||!p.path.every(field.safe))continue
      const g={...u,x:p.x,y:p.y},angle=enemies.reduce((n,e)=>n+Number(d(e,p)<d(e,target)),0)
      const protects=enemies.filter(t=>P.canScreen(t,target,g)).length
      const gain=(outer?1:-1)*(angle*3+.1*enemies.reduce((n,e)=>n+Number(d(e,p)<=d(e,target)),0))+2*protects+.1*u.hp+.05*P.evasion(s,g)-.08*p.cost
      if(!best||gain>best.gain)best={gain,id:u.id,angle,protects,position:[p.x,p.y],action:p.hold?null:P.v11Orders.move(u,p)}
    }
  }
  return best
}
export function watch(M,ctx,base,record,method){
  const P=masked(visible(M))
  if(!['facing','flank'].includes(method))throw Error('Unknown escort')
  const original=prior(M,ctx,base,record,'withdraw')
  return honest(M,live=>{
    if(live.config.victory!=='leaders'||live.round<5||live.round>10)return original(live)
    const s=P.v4Visible(live),lord=s.units.find(t=>!t.side&&t.type==='leader'&&t.hp>0)
    if(!lord||!lord.mp||lord.acted||publicField(P,s).tiles[lord.y][lord.x]==='k')return original(live)
    const w=warning(P,s,lord)
    if(!w.reason)return original(live)
    const escape=retreat(P,live,s,lord,w),target=escape?{...lord,x:escape.action.x,y:escape.action.y}:lord
    const choice=cover(P,live,s,lord,target,method==='facing')
    if(!choice)return original(live)
    const list=[escape?.action,choice.action].filter(Boolean)
    record({stage:'cover',round:live.round,method,choice,destination:[target.x,target.y],w})
    let driver,ward=true,second=false
    const locks=new Set([lord.id,choice.id])
    return {next(v=live){
      if(list.length){
        const a=list.shift()
        if(P.moves(v,a.id,false).some(t=>t.x===a.x&&t.y===a.y&&!t.z&&(!v.fog||t.path.every(p=>P.explored(v,p))))){
          ctx.notify({stage:'watch',round:v.round,why:a.id===lord.id?'escape':'block',action:a})
          return a
        }
        locks.delete(a.id)
      }
      if(!second){
        second=true
        const current=P.v4Visible(v),lead=current.units.find(u=>u.id===lord.id),field=publicField(P,current)
        for(const u of current.units){
          if(u.side||u.z||u.hp<=0||u.acted||!u.mp||locks.has(u.id)||P.distance(u,lead)>u.mp+1)continue
          if(P.distance(u,lead)===1){locks.add(u.id);break}
          const cell=P.moves(v,u.id,true).find(t=>!t.z&&P.distance(t,lead)===1&&field.safe(t)&&t.path.every(field.safe)&&!P.wildAt?.(current,t)&&!P.defensePreview?.(current,u,t))
          if(!cell)continue
          locks.add(u.id)
          const a=P.v11Orders.move(u,cell)
          ctx.notify({stage:'watch',why:'second',round:v.round,action:a})
          return a
        }
      }
      const pool=v.commands?.[0]
      if(ward&&pool&&!pool.used&&pool.points>=P.commandTypes.ward.cost&&P.recipients(v,lord.id,'ward').length){
        ward=false
        const a={kind:'order',order:'ward',id:lord.id}
        ctx.notify({stage:'watch',why:'ward',round:v.round,action:a,covered:P.recipients(v,lord.id,'ward').map(t=>t.id)})
        return a
      }
      const active=project(v,locks)
      driver??=base(active)
      const a=driver.next(active)
      if(a.kind==='use'&&a.item==='tailwind')locks.clear()
      if(a.kind==='use'&&['hourglass','elixir'].includes(a.item))locks.delete(a.id)
      return a
    }}
  },base,record)
}

// No archive, initial seed, physical seat, score or target coordinates.
// Act only after the existing controller has finished its own business.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'

const ground=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport
const point=u=>({x:u.x,y:u.y,z:0})
export function warning(P,s,lord,position=lord){
  const d=P.distance
  // This is a hypothetical window for a burst of movement. The other
  // seat's actual inventory and production schedule are never consulted.
  const refills=Math.min(3,Math.max(1,(s.bag?.tailwind??0)+1,s.round-4))
  const allies=s.units.filter(u=>!u.side&&ground(u)&&u.id!==lord.id)
  const guards=allies.filter(u=>d(position,u)===1&&['line','armor'].includes(P.formation(u)))
  const support=allies.filter(u=>d(position,u)===1)
  const foes=s.units.filter(u=>u.side&&ground(u)&&(!s.fog||P.explored(s,u)))
  let nearest=Infinity
  const wave=[]
  for(const enemy of foes){
    const r=P.stats(enemy),gap=d(position,enemy)
    nearest=Math.min(nearest,gap)
    const need=Math.max(0,Math.ceil((gap-r.reach)/Math.max(1,r.mp))-1)
    if(need>refills)continue
    const raw=Math.max(...r.attacks.map(w=>{
      if(gap>w.reach+r.mp*(refills+1))return 0
      const shield=w.reach>1&&!w.magic&&guards.some(t=>P.canScreen(enemy,position,t))
      return w.damage*w.strikes*(shield?.75:1)
    }))
    if(raw>0)wave.push({id:enemy.id,need,gap,raw})
  }
  wave.sort((a,b)=>a.need-b.need||b.raw-a.raw)
  const evade=P.evasion(s,position),near=wave.filter(t=>t.need<=1).length
  const risk=wave.slice(0,5).reduce((n,t)=>n+t.raw/(1+.13*t.need),0)*Math.max(.14,1-evade/100)
  const reason=wave.length>=2&&guards.length<2&&support.length<4
  return {reason,refills,nearest:Number.isFinite(nearest)?nearest:null,evade,near,risk,
    allies:support.length,guards:guards.length,wave}
}
export function retreat(P,v,s,lord,here){
  if(!lord.mp||lord.acted)return
  const field=publicField(P,s)
  const score=q=>2.85*q.nearest+.28*q.evade-.40*q.risk+3*q.guards+1.4*q.allies-4*q.near
  let best
  for(const p of landings(P,v,lord.id,{root:true})){
    if(p.hold||p.special||p.z||!field.safe(p)||!p.path.every(field.safe))continue
    const to={...lord,...point(p)},next=warning(P,s,lord,to)
    const gain=score(next)-score(here)-.1*p.cost
    if(next.nearest<here.nearest||gain<1||best&&gain<=best.gain)continue
    best={action:P.v11Orders.move(lord,p),gain,next}
  }
  return best
}
export function watch(M,ctx,base,record,method){
  if(!['stand','withdraw'].includes(method))throw Error('Unknown watch mode')
  const P=masked(visible(M))
  return live=>{
    const main=base(live)
    if(live.config.victory!=='leaders'||live.round<5||live.round>10)return main
    let pending,checked=false,ward=false
    return {next(v=live){
      if(!pending){
        const a=main.next(v)
        if(a.kind!=='end')return a
        pending=a
      }
      const s=P.v4Visible(v),lord=s.units.find(u=>!u.side&&u.type==='leader'&&ground(u))
      if(!lord)return pending
      if(!checked){
        checked=true
        const risk=warning(P,s,lord)
        const move=risk.reason&&method==='withdraw'?retreat(P,v,s,lord,risk):null
        const pool=s.commands?.[0]
        ward=risk.reason&&!!pool&&!pool.used&&pool.points>=P.commandTypes.ward.cost
        record({stage:'watch',method,round:v.round,lord:{...point(lord),id:lord.id,hp:lord.hp,mp:lord.mp},risk,
          cash:s.gold[0],points:pool?.points,unused:!pool?.used,stock:s.bag?.tailwind??0,ward,move:move??null})
        if(move){
          ctx.notify({stage:'watch',why:'withdraw',round:v.round,action:move.action})
          return move.action
        }
      }
      if(ward){
        ward=false
        const pool=v.commands?.[0],action={kind:'order',id:lord.id,order:'ward'}
        if(pool&&!pool.used&&pool.points>=P.commandTypes.ward.cost&&P.recipients(v,lord.id,'ward').length){
          ctx.notify({stage:'watch',why:'ward',round:v.round,action})
          return action
        }
      }
      return pending
    }}
  }
}

// A short public intervention. No old move, branch ID, future board or
// opponent inventory is used. All plans expire at the end of each turn.
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {options,mark} from './mistvale-evolution-expedition-end-policy.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {pursue} from './mistvale-evolution-circuit-pursue.mjs'
const ready=u=>!u.side&&!u.z&&!u.acted&&u.hp>0&&!u.transport&&!u.guard
export function supply(M,s,c,floor){
  const shop=M.v11Orders
  const total=c.units.reduce((sum,t)=>sum+Math.min(20,c.meta.get(t).hurt),0)
  const injured=c.meta.get(c.chief).hurt
  const item='daybreak'
  if(total>=floor||injured>=20&&total>=32){
    if(M.usable(s,c.chief,item))return shop.item(c.chief,item)
  }
  if(!s.bag[item]){
    const craft=shop.craft(s,item,7)
    if(craft)return craft
    const site=s.eco?.sites.find(t=>t&&!t.side&&t.type==='sanctum')
    if(site&&(!site.branch||site.branch===2))return shop.build(s,'sanctum',4,2,10)
  }
}
export function team(M,c,lord,spec){
  const d=M.distance
  const h=c.chief,dx=lord.x-h.x,dy=lord.y-h.y,depth=Math.max(1,d(lord,h))
  const free=c.line.filter(u=>ready(u)&&u.mp>0)
  const threat=c.foes.filter(t=>d(t,h)<=c.range.get(t).mp+c.range.get(t).reach+1)
  const protect=Math.min(free.length,Math.max(4,Math.ceil(1.3*threat.length)))
  const home=new Set(free.toSorted((a,b)=>d(h,a)-d(h,b)).slice(0,protect))
  const choices=[]
  for(const u of free){
    const reach=c.range.get(u).reach,dist=d(u,lord),base=d(u,h)
    const lane=((u.y-h.y)*dx-(u.x-h.x)*dy)/depth
    if(base<9||home.has(u)||dist>spec.max||base<depth*.40&&threat.length)continue
    if(spec.lane&&lane*spec.lane<1&&dist>12)continue
    if(threat.some(t=>d(t,u)<=u.mp+reach))continue
    const eta=(dist-reach)/Math.max(1,u.mp)
    const value=eta+.7*(u.hp<c.range.get(u).hp/2)-.07*reach-.025*lane*(spec.lane??0)
    choices.push({u,value,eta,lane})
  }
  return choices.sort((a,b)=>a.value-b.value).slice(0,spec.n)
}
export function march(M,s,c,lord,moved,spec){
  const bank=s.commands?.[0],d=M.distance
  if(!bank||bank.used||bank.points<M.commandTypes.march.cost)return
  let best
  for(const u of c.line.filter(t=>ready(t)&&moved.has(t.id))){
    const group=M.recipients(s,u.id,'march')
    let worth=0
    for(const a of group){
      if(!moved.has(a.id))continue
      const stats=c.range.get(a),short=d(a,lord)-stats.reach-a.mp
      if(short<=0)continue
      const gain=Math.min(stats.mp-a.mp,3)
      worth+=gain+(short<=gain?8:0)
    }
    if(worth>=(spec.fast?2:5)&&worth>(best?.worth??0))
      best={action:{kind:'order',id:u.id,order:'march'},worth}
  }
  return best
}
export function chooseTarget(M,c){
  const d=M.distance
  const lords=c.foes.filter(t=>t.type==='leader')
  const distance=l=>c.line.filter(t=>ready(t)).map(u=>(d(u,l)-c.range.get(u).reach)/Math.max(1,u.mp))
    .sort((a,b)=>a-b).slice(0,3).reduce((a,b)=>a+b,0)+.025*l.hp
  return lords.sort((a,b)=>distance(a)-distance(b))[0]
}
export function intervention(M,ctx,live,spec,log){
  const round=live.round,stage='beacon'
  let driver,n=0,supplies=0,recharge=false,marked=false,boosted=false,pending
  const moved=new Set(),served=new Set()
  const send=(action,reason,more={})=>{
    const event={round,action,stage,reason,...more}
    log.push(event);ctx.notify(event)
    return action
  }
  return {next(v=live){
    if(driver)return driver.next(v)
    const s=M.v4Visible(v),c=front(M,s)
    if(n++<32&&spec.heal&&supplies<6){
      const action=supply(M,s,c,spec.heal)
      if(action){
        supplies++
        return send(action,'restore')
      }
    }
    const lord=chooseTarget(M,c)
    if(!lord&&spec.sweep){
      driver=pursue(M,ctx,ctx.fallback,{from:round,spread:true,attack:false,cap:10},[])(v)
      return driver.next(v)
    }
    if(n<36&&lord&&spec.n){
      if(pending){
        const hit=pending
        pending=null
        if(M.preview(s,hit.id,hit.target,hit.attack))return send(hit,'strike')
      }
      const shots=options(M,v,c,lord,{risk:.18,position:.3})
      if(shots.length){
        if(!marked){
          marked=true
          const support=mark(M,v,c,lord,shots)
          if(support)return send(support,'prepare')
        }
        const {u,here,attack,from}=shots[0]
        if(!boosted){
          boosted=true
          const token=s.commands?.[0]
          if(!token?.used&&token?.points>=M.commandTypes.charge.cost&&M.recipients(s,u.id,'charge').length)
            return send({kind:'order',order:'charge',id:u.id},'charge')
        }
        if(!served.has(u.id)){
          served.add(u.id)
          if(!u.gear&&M.usable(s,u,'emberseal'))return send(M.v11Orders.item(u,'emberseal','equip'),'equip')
          if(!u.tonic&&M.usable(s,u,'hawkbrew'))return send(M.v11Orders.item(u,'hawkbrew'),'equip')
        }
        const a={kind:'attack',id:u.id,target:lord.id,attack}
        if(here)return send(a,'strike')
        pending=a
        return send({kind:'move',id:u.id,x:from.x,y:from.y,z:0},'position')
      }
      if(moved.size<spec.n){
        const choices=team(M,c,lord,spec)
        for(const {u,eta,lane} of choices){
          if(moved.has(u.id))continue
          if(!u.gear&&M.usable(s,u,'emberseal'))
            return send(M.v11Orders.item(u,'emberseal','equip'),'equip')
          const a=approach(M,v,c,u,lord,0,spec.lane??0)
          if(a){
            moved.add(u.id)
            return send(a,'advance',{target:lord.id,eta,lane})
          }
        }
      }
      if(!recharge&&moved.size){
        const t=march(M,s,c,lord,moved,spec)
        if(t){
          moved.clear()
          recharge=true
          return send(t.action,'march',{worth:t.worth})
        }
      }
    }
    driver=ctx.fallback(v)
    return driver.next(v)
  }}
}
export function strategy(M,ctx,original,blocks,log){
  return live=>{
    if(live.round<blocks[0].start)return original(live)
    const i=blocks.findLastIndex(t=>live.round>=t.start)
    const t=blocks[i]
    if(live.round>=t.start+t.span)return ctx.fallback(live)
    return intervention(M,ctx,live,{...t,stage:i},log)
  }
}

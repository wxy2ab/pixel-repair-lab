// Public mobile artillery. A reserve protects both the approach and a second
// attack. At the firing cell, enumerate affordable kits and use the real
// remaining HP distribution. The original controller handles all other play.
import {truce} from './mistvale-evolution-truce-play.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {market,advance,forecast} from './mistvale-evolution-sally-policy.mjs'
import {barrage} from './mistvale-evolution-cairn-damage.mjs'

export const modes={
  dash:{start:4,release:5,margin:2,power:.30,guard:false,payScout:true},
  siege:{start:4,release:6,margin:20,power:.52,guard:true,payScout:true}
}
function acquire(M,s,u,type,budget){
  const craft=!!M.economy.recipes[type]
  if(craft&&s.bag[type]){
    if(!M.usable(s,u,type))return
    return M.v11Orders.item(u,type,type==='prism'||type==='boots'||type==='cloak'?'equip':'use')
  }
  const a=craft?M.v11Orders.act('craft',type):M.v11Orders.act('train',type,{id:u.id})
  if(M.economy.quote(s,a))return a
  const swap=budget?.trade
  if(swap&&M.economy.quote(s,swap))return swap
}
const gear=u=>!u.gear||u.gear==='boots'
const soldier=u=>!u.guard&&!u.z&&!u.transport&&u.hp>0
function wealth(M,s,u,elixir,skyhorn){
  const need={elixir,skyhorn}
  for(const k of [!u.training?.skill&&'flurry',gear(u)&&'prism',!u.tonic&&'hawkbrew']){
    if(k&&market(M,s,{[k]:1}))need[k]=1
  }
  return market(M,s,need)
}
export function heading(M,c,focus){
  const paths=[]
  for(const t of c.ranked){
    if(!t.goal)continue
    for(const u of c.line.filter(u=>soldier(u)&&!u.acted)){
      const r=c.range.get(u),d=M.distance(u,t.goal)
      if(r.reach<2)continue
      const w=r.attacks[0]
      const eta=Math.max(0,(d-r.reach-u.mp)/r.mp)
      const value=(w.damage+3)*(w.strikes+ +!u.training?.skill)+4*r.reach+2.5*r.mp+
        7*(r.mobility?.fly?1:0)-12*eta-.65*d+16*(focus===t.side)+(t.lord?30-.4*t.lord.hp:0)
      paths.push({u,t,d,r,eta,value})
    }
  }
  return paths.sort((a,b)=>b.value-a.value)
}
function ready(M,s){
  const pool=s.commands?.[0]
  return !!pool&&!pool.used&&pool.points>=M.commandTypes.charge.cost
}
function variants(M,s,u){
  const kits=[[]]
  for(const k of [!u.training?.skill&&'flurry',!u.training?.skill&&'focus',gear(u)&&'prism',
    !u.training?.temper&&'temper',!u.tonic&&'hawkbrew',!u.training?.discipline&&'aimcraft']){
    if(!k||!market(M,s,{[k]:1}))continue
    const previous=kits.at(-1)
    if(k==='focus'&&previous.includes('flurry'))continue
    if(k==='temper'&&u.gear!=='prism'&&!previous.includes('prism'))continue
    kits.push([...previous,k])
  }
  return kits
}
function projected(M,s,u,kit){
  const a={...u,training:{...u.training}}
  if(ready(M,s))a.order='charge'
  if(u.acted){a.mp=0;a.acted=false;a.hp=Math.min(u.hp+12,M.stats(u).hp)}
  for(const k of kit){
    if(k==='prism')a.gear=k
    else if(k==='hawkbrew')a.tonic={item:k,until:s.round+1}
    else a.training[M.economy.courses[k].slot]=k
  }
  return a
}
// Hot path: discard an unaffordable package before evaluating its damage.
// Repeat forecasts never mutate the actor, target or command pool.
export function offer(M,s,u,lord,ray){
  const d=M.distance(u,lord)
  if(!ray.safe(u)||!ray.safe(lord)||!M.sight(s,u,lord,ray.tiles))return
  let best
  for(const kit of u.acted?[[]]:variants(M,s,u)){
    const items=Object.fromEntries(kit.map(k=>[k,1]))
    const a=projected(M,s,u,kit)
    for(const [attack,w] of M.stats(a).attacks.entries()){
      if(w.reach<d)continue
      for(const horns of [0,1]){
        const budget=market(M,s,{...items,skyhorn:horns+ +u.acted})
        if(!budget)continue
        const f=barrage(M,s,a,lord,attack,horns)
        const value=f.kill*155+f.dealt*.55-f.taken*.23-24*f.loss+.12*budget.margin-2*horns
        if(!best||value>best.value)best={attack,horns,budget,kit,value,...f}
        if(f.kill>.985)break
      }
    }
  }
  return best
}
function provision(M,s,u,h,publicGoal,mode){
  const r=M.stats(u),d=M.distance(u,h)
  // Under fog the destination is a heading. Demand one spare full leg for
  // an unseen detour except on the last approach. Apply a hard cost cap.
  const depth=Math.max(1,Math.ceil((d-r.reach)/r.mp))+(publicGoal&&d>r.mp+r.reach?1:0)
  if(depth>5)return
  const full=wealth(M,s,u,depth,1)
  if(full&&full.margin>=mode.margin)return {depth,full,twice:true}
  if(publicGoal||d>r.mp+r.reach||h.hp>32)return
  const single=wealth(M,s,u,depth,0)
  if(single&&single.margin>=mode.margin)return {depth,full:single,twice:false}
}
export function command(M,ctx,spec,record,mode){
  const base=truce(M,ctx,spec.intent,()=>'base')
  let focus
  return live=>{
    const round=live.round
    if(round<mode.start||round>12||M.townLimits(live).actions||live.config?.victory!=='leaders')return base(live)
    const start=M.v4Visible(live)
    if(!start.units.some(u=>u.type==='leader'&&!u.side&&soldier(u)))return base(live)
    const c0=M.v7Context(start),order=heading(M,c0,focus),first=order[0]
    if(!first)return base(live)
    focus=first.t.side
    const ids=order.filter(q=>q.t.side===focus).slice(0,2).map(e=>e.u.id)
    let driver,used=0,n=0,fired=0,seen=false
    const moved=new Set()
    function step(v){
      const s=M.v4Visible(v),c=M.v7Context(s)
      const t=c.ranked.find(q=>q.side===focus),chief=c.chief
      if(!t?.goal||!chief||seen&&!t.lord)return
      seen=!!t.lord
      const send=(action,reason,extra={})=>{
        if(!action)return
        const e={round,stage:'sally',reason,action,side:t.side,seen,...extra}
        record(e);ctx.notify(e);return action
      }
      const {craft,item,lesson,build}=M.v11Orders
      const give=(u,k,keep)=>M.usable(s,u,k)?item(u,k,'equip'):!s.bag[k]&&craft(s,k,keep)
      const units=ids.map(id=>c.line.find(u=>u.id===id)).filter(u=>u&&soldier(u))
      const u=units[0]
      if(!u)return
      const r=c.range.get(u),d=M.distance(u,t.goal)
      if(round<mode.release){
        if(mode.guard&&round===5){
          const armor=(!chief.gear&&give(chief,'cloak',32))||lesson(s,chief,'vigor',28)
          if(armor)return send(armor,'guard')
        }
        const fit=(!u.gear&&give(u,'boots',20))||lesson(s,u,'march',20)||u.gear==='boots'&&lesson(s,u,'temper',25)
        if(fit)return send(fit,'outfit')
      }
      const ray=publicField(M,s)
      if(!ray.safe(u))return
      function move(actor,p,reason){
        const a=M.moves(v,actor.id,false).find(t=>t.x===p.x&&t.y===p.y&&!t.z&&t.path.every(ray.safe))
        moved.add(actor.id)
        if(a)return send(M.v11Orders.move(actor,p),reason)
      }
      if(t.lord&&d<=r.reach&&ray.safe(t.lord)&&fired<3){
        const pick=offer(M,s,u,t.lord,ray)
        if(pick){
          const {budget,kit,attack,kill,horns}=pick
          const stats={actor:u.id,kill,hp:t.lord.hp,horns,margin:budget.margin}
          if(u.acted){
            if(!fired||kill<mode.power&&t.lord.hp>22)return
            return send(acquire(M,s,u,'skyhorn',budget),'skyhorn',stats)
          }
          if(!M.preview(s,u.id,t.lord.id,attack))return
          if(ready(M,s))return send({kind:'order',order:'charge',id:u.id},'surge',stats)
          if(kit.length)return send(acquire(M,s,u,kit[0],budget),'strength',stats)
          fired++
          return send({kind:'attack',id:u.id,target:t.lord.id,attack},'strike',stats)
        }
      }
      if(u.acted)return
      const go=round>=mode.release
      const line=advance(M,s,u,t,ray,go&&t.lord?Math.max(0,5-used):0)
      const best=line.shots.map(e=>({...e,f:forecast(M,s,u,t.lord,e.p,[])}))
        .filter(e=>e.f).sort((a,b)=>b.f.score-a.f.score)[0]
      if(best?.move&&!moved.has(u.id))return move(u,best.move,'position')
      if(!moved.has(u.id)&&line.advance&&(go||d>=r.mp+9))return move(u,line.advance,'stage')
      if(!go){
        const mate=units[1]
        if(!mate||moved.has(mate.id)||!ray.safe(mate)||M.distance(mate,t.goal)<15)return
        const p=advance(M,s,mate,t,ray,0).advance
        if(p)return move(mate,p,'column')
        return
      }
      if(used>=5||u.mp>=r.mp||!t.lord&&!mode.payScout)return
      const h=t.lord??t.goal
      let pack
      if(best?.doses){
        const full=wealth(M,s,u,best.doses,1)
        if(full&&full.margin>=mode.margin)pack={depth:best.doses,full,twice:true}
      }
      pack??=provision(M,s,u,h,!t.lord,mode)
      if(!pack){
        if(!M.economy.has(s,0,'sanctum',1,4)&&d<r.mp*3+5){
          const a=build(s,'sanctum',4,1,24)
          if(a)return send(a,'unlock')
        }
        return
      }
      if(!best&&t.lord&&d<=r.mp+r.reach&&!s.fog)return
      const a=acquire(M,s,u,'elixir',pack.full)
      if(a?.kind==='use'){used++;moved.delete(u.id)}
      return send(a,t.lord?'elixir':'scout',{actor:u.id,depth:pack.depth,margin:pack.full.margin,twice:pack.twice})
    }
    return {next(v=live){
      if(!driver&&n++<92){
        const a=step(v)
        if(a)return a
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
export function sally(M,ctx,spec,record=()=>{}){
  return command(M,ctx,spec,record,modes.siege)
}

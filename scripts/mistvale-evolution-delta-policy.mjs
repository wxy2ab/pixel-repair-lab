// Deployment code. Only the current public view, ordinary action menus
// and previous observations enter the planner. No saved turn trace.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {sector,escort} from './mistvale-evolution-harbor-shield.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'

export const scripts={
  spear:{start:4,release:5,spread:1,delay:0,reserve:0,screen:0},
  pair:{start:4,release:5,spread:2,delay:0,reserve:0,screen:0},
  funded:{start:4,release:6,spread:1,delay:1,reserve:45,screen:0},
  bulwark:{start:4,release:6,spread:1,delay:1,reserve:55,screen:2},
  veil:{start:4,release:6,spread:1,delay:1,reserve:38,screen:1},
  ward:{start:4,release:7,spread:2,delay:1,reserve:66,screen:3}
}
const at=(t,k)=>t?.[k]??0
const active=u=>!u.guard&&!u.acted&&!u.z&&!u.transport&&u.hp>0
const line=(P,u)=>['line','armor'].includes(P.formation(u))
export function price(P,s,items){
  const E=P.economy,stock=P.ecoStock(s,0),requirements={}
  for(const [name,count] of Object.entries(items)){
    const recipe=E.recipes[name]??E.courses[name]
    const need=Math.max(0,count-(E.recipes[name]?at(s.bag,name):0))
    if(!need)continue
    if(!E.has(s,0,recipe.need,recipe.branch,recipe.level))return 1e4
    for(const [resource,n] of Object.entries(recipe.cost))requirements[resource]=(requirements[resource]??0)+need*n
  }
  let cost=at(requirements,'gold')
  for(const [k,n] of Object.entries(requirements)){
    if(k==='gold')continue
    const local=Math.min(n,at(stock,k)),p=E.prices(s,k)
    cost+=local*p.sell+(n-local)*p.buy
  }
  return cost
}
function frontiers(P,c,last,lock){
  const d=P.distance,{s,line:team,range,chief}=c
  const lines=team.filter(u=>active(u)&&range.get(u).reach>=2)
  const routes=[]
  for(const t of c.ranked){
    if(!t.goal)continue
    const goal=t.lord??t.goal
    const shooters=lines.map(u=>{
      const r=range.get(u),w=r.attacks[0],gap=d(u,goal)
      const doses=Math.max(0,Math.ceil((gap-r.reach-u.mp)/Math.max(1,r.mp)))
      const power=(w.damage+(u.gear==='prism'?0:2)+2)*(w.strikes+Number(!u.training?.skill))
      const score=power+3*r.reach+r.mp-9*doses-.45*gap+(r.mobility?.fly?6:0)
      return {u,r,gap,doses,power,score}
    }).sort((a,b)=>b.score-a.score)
    const best=shooters[0]
    if(!best)continue
    const enemies=t.units.filter(u=>u.hp>0&&!u.guard)
    const direct=enemies.filter(u=>d(chief,u)<=range.get(u).mp+range.get(u).reach).length
    const runners=enemies.filter(u=>range.get(u).reach>=2)
    const danger=runners.reduce((n,u)=>{
      const r=range.get(u),gap=d(u,chief)
      const old=last.get(u.id)
      return n+Math.max(0,4-(gap-r.reach)/Math.max(1,r.mp))+.4*Math.max(0,(old??gap)-gap)
    },0)
    const wound=t.lord?Math.max(0,range.get(t.lord).hp-t.lord.hp):0
    const priority=32*(lock===t.side)+.85*best.score-1.2*best.gap+11*direct+Math.min(18,danger)
      +(t.lord?15+.55*wound:0)
    routes.push({t,shooters,goal,danger,direct,priority})
  }
  return routes.sort((a,b)=>b.priority-a.priority)
}
export function frame(P,v,last=new Map(),lock){
  const s=P.v4Visible(v)
  if(!s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0&&!u.transport&&!u.z))return null
  const c=P.v7Context(s),{chief,line:team,range,foes}=c
  const routes=frontiers(P,c,last,lock)
  const route=routes[0]
  if(!route)return {c,routes}
  const {shooters,danger,direct,t}=route
  const {u,r,gap,doses,power}=shooters[0]
  const buy={elixir:doses,flurry:+!u.training?.skill,prism:+(u.gear!=='prism'),hawkbrew:+!u.tonic}
  const spend=price(P,s,buy),twice=price(P,s,{...buy,skyhorn:1})
  const funds=P.v11Orders.funds(s),d=P.distance
  const neighbours=team.filter(z=>d(chief,z)===1)
  const nearest=Math.min(60,...foes.map(e=>d(chief,e)-range.get(e).reach-range.get(e).mp))
  const x={round:s.round,players:s.gold.length,fog:+!!s.fog,city:+!!c.map.rules.city,
    money:funds,margin:Math.max(-250,funds-spend),double:Math.max(-250,funds-twice),
    horn:+(price(P,s,{skyhorn:1})<1e4),dew:+(price(P,s,{elixir:1})<1e4),
    hp:chief.hp,health:chief.hp/range.get(chief).hp,armor:+!!chief.gear,
    guards:neighbours.filter(z=>line(P,z)).length,heal:neighbours.filter(z=>range.get(z).heal).length,
    army:team.length,ranged:shooters.length,front:team.filter(z=>line(P,z)).length,
    danger,direct,nearest,axes:routes.filter(q=>q.danger>2).length,
    others:routes.slice(1).reduce((n,a)=>n+a.danger,0),visible:+!!t.lord,enemyHp:t.lord?.hp??56,
    enemyCover:t.lord?t.units.filter(z=>line(P,z)&&d(t.lord,z)===1).length:0,
    gap,power,speed:r.mp,reach:r.reach,flight:+!!r.mobility?.fly,doses,
    second:shooters[1]?.doses??10,ready:shooters.filter(z=>z.doses===0).length,
    separation:shooters[1]?d(u,shooters[1].u):50,
    group:shooters.filter(z=>z.doses<=1).length,points:s.commands[0].points}
  if(!Object.values(x).every(Number.isFinite))throw Error('Invalid delta observation')
  return {c,routes,x}
}
export function departing(x,q){
  if(x.visible&&x.ready)return true
  if(!x.dew||x.round<q.release)return false
  if(!q.delay||x.round>=q.release+2||x.nearest<=0)return true
  return x.double>=-12||x.group>=2&&x.margin>=q.reserve||x.danger>=6&&x.margin>0
}
function prepare(P,v,b,q,sent,go){
  const {s,lord}=b,{lesson,item,craft,build}=P.v11Orders
  if(q.screen&&s.round>=5){
    const need=lord.hp+12<P.stats(lord).hp
    const potion=need&&(P.usable(s,lord,'potion')?item(lord,'potion'):craft(s,'potion'))
    const a=potion||lesson(s,lord,'vigor')||(!lord.gear&&(P.usable(s,lord,'cloak')?item(lord,'cloak','equip'):craft(s,'cloak')))
    if(a)return a
    if(q.screen>1&&sent.size<2){
      const step=escort(P,b,sector(P,b),sent)
      if(step){sent.add(step.id);return step}
    }
    if(q.screen===3&&!go&&s.round>=6){
      const a=build(s,'academy',3,1,75)||lesson(s,lord,'ironhide',65)
      if(a)return a
    }
    if(q.screen===1&&!lord.tonic&&s.round>=6){
      const a=P.usable(s,lord,'veilmist')?item(lord,'veilmist'):craft(s,'veilmist',55)
      if(a)return a
    }
  }
}
function selectDriver(P,live,turn,q,ctx,record,base){
  const {x,routes}=turn
  const go=departing(x,q)
  const focus=routes[0].t.side,chosen=routes[0].shooters.slice(0,q.spread).map(t=>t.u.id)
  let done=false,driver,n=0,refills=0,repeats=0
  const sent=new Set(),moved=new Set(),attacks=new Set()
  const {lesson,craft,item,build}=P.v11Orders
  function order(v){
    const b=situation(P,v)
    if(!b)return
    const s=b.s,c=P.v7Context(s)
    const t=c.ranked.find(t=>t.side===focus)
    if(!t?.goal)return
    const goal=t.lord??t.goal
    const supply=(u,k,equip=false,keep=0)=>P.usable(s,u,k)?item(u,k,equip?'equip':'use'):!s.bag[k]&&craft(s,k,keep)
    const units=chosen.map(id=>c.line.find(u=>u.id===id)).filter(Boolean)
    if(!go){
      const a=prepare(P,v,b,q,sent,false)
      if(a)return a
      const runner=units[0]
      if(runner&&active(runner)){
        const boots=!runner.gear&&supply(runner,'boots',true,12)
        const upgrades=boots||lesson(s,runner,'march',16)||runner.gear==='boots'&&lesson(s,runner,'temper',20)
        if(upgrades)return upgrades
      }
      for(const u of units){
        if(!active(u)||!u.mp||moved.has(u.id))continue
        moved.add(u.id)
        const step=approach(P,v,c,u,goal,Math.max(6,c.range.get(u).reach+2),q.spread===1?-1:1)
        if(step)return step
      }
      return
    }
    if(t.lord){
      const shot=P.v12Orders.volley({...c,ranked:[t]},v)
      if(shot){
        if(shot.kind!=='attack')return shot
        const u=c.line.find(z=>z.id===shot.id)
        if(!u||!P.preview(s,u.id,t.lord.id,shot.attack))return
        const power=lesson(s,u,'flurry')||(!u.gear||u.gear==='boots')&&supply(u,'prism',true)||
          u.gear==='prism'&&lesson(s,u,'temper',30)||!u.tonic&&supply(u,'hawkbrew')
        if(power)return power
        attacks.add(u.id)
        return shot
      }
      const r=c.line.find(u=>u.acted&&attacks.has(u.id)&&P.inReach(s,u,t.lord,c.range.get(u).reach))
      if(r&&repeats<4){
        const a=supply(r,'skyhorn')||build(s,'sanctum',4,1)
        if(a){if(a.kind==='use')repeats++;return a}
      }
    }
    for(const u of units){
      if(!active(u))continue
      if(u.mp&&!moved.has(u.id)){
        moved.add(u.id)
        const step=approach(P,v,c,u,goal,0,0)
        if(step)return step
      }
      if(refills<9&&u.mp<c.range.get(u).mp){
        const a=supply(u,'elixir')
        if(a){
          if(a.kind==='use'){moved.delete(u.id);refills++}
          return a
        }
      }
    }
  }
  return {next(v=live){
    if(!done&&n++<96){
      const action=order(v)
      if(action){
        const e={stage:'delta',round:v.round,action,go,focus}
        ctx.notify(e)
        return action
      }
      done=true
    }
    driver??=base(v)
    return driver.next(v)
  }}
}
export function policy(M,ctx,base,record,select){
  const P=masked(visible(M))
  let previous=new Map()
  return live=>{
    if(live.side||live.config?.victory!=='leaders'||M.townLimits(live).actions||live.round<4||live.round>13)return base(live)
    const turn=frame(P,live,previous)
    if(!turn)return base(live)
    previous=new Map(turn.c.foes.map(e=>[e.id,P.distance(e,turn.c.chief)]))
    if(!turn.x)return base(live)
    const name=select(turn.x),q=scripts[name]
    const go=q?departing(turn.x,q):false
    record({stage:'delta',x:turn.x,name,go})
    if(!q||live.round<q.start)return base(live)
    return selectDriver(P,live,turn,q,ctx,record,base)
  }
}

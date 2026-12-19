// Race for a decisive leader exchange. Threat and reach are coarse turn
// estimates. No hidden inventory, enemy order or enemy movement simulation.
import {continuation} from './mistvale-evolution-inlet-crown-command.mjs'
import {waypoint} from './mistvale-evolution-inlet-ferry-raid-flank.mjs'
export const plans={
  sprint:{depart:4,ready:2,bank:1,wing:0},
  column:{depart:5,ready:3,bank:2,wing:0},
  east:{depart:5,ready:2,bank:2,wing:.23},
  west:{depart:5,ready:2,bank:2,wing:-.23},
  hold:{depart:6,ready:4,bank:3,wing:0},
  delay:{depart:7,ready:3,bank:2,wing:0}
}
const ground=u=>!u.guard&&!u.z&&!u.transport&&u.hp>0
const civil=new Set(['recruit','bond','economy','equip','hireHero','promote','levelHero'])
const move=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:0})
export function timing(M,s,chief,team,foes,goal,plan){
  const distance=M.distance
  const stock=s.bag.tailwind??0
  const approach=(u,p)=>{
    const r=M.stats(u)
    return Math.max(0,Math.ceil((distance(u,p)-r.reach)/Math.max(1,r.mp)))
  }
  const enemy=foes.map(u=>approach(u,chief)).sort((a,b)=>a-b)
  const eta=enemy[1]??enemy[0]??99
  const danger=s.round>=5&&eta<=3
  const reach=team.filter(u=>{
    if(u.acted)return false
    const r=M.stats(u)
    return distance(u,goal)<=r.reach+u.mp+stock*r.mp
  })
  const shooters=reach.filter(u=>M.stats(u).reach>1).length
  const demand=danger?Math.max(2,plan.ready-1):plan.ready
  const release=stock>0&&reach.length>=demand&&shooters>=1&&(danger||stock>=plan.bank)
  return {eta,danger,stock,reachable:reach.length,shooters,release}
}
function route(M,s,v,u,goal,plan,go){
  const point=go?null:waypoint(M,s,u,goal,plan.wing)
  const d=M.distance,cost=M.distanceTo(s,u,[goal]),map=M.mapOf(s)
  const value=p=>{
    const dist=d(p,goal),road=cost(p)
    const terrain=s.fog&&!M.explored(s,p)?0:M.groundPower(u,map.tiles[p.y][p.x])
    return -.72*Math.min(road,2*dist+4)-.4*dist-(point ? .95*d(p,point) : 0)+.009*terrain
  }
  let best=value(u)+.01,step
  for(const p of M.moves(v,u.id,true)){
    if(!p.cost||p.z)continue
    const price=value(p)-.003*p.cost
    if(price>best){best=price;step=move(u,p)}
  }
  return step
}
// Once the army leaves, use the same visible lords or public fort headings
// as the ordinary scout. Restore movement only after the formation has used
// its available steps. Re-check actual attacks between each pair of orders.
export function surge(name){
  if(!Object.hasOwn(plans,name))throw Error('Unknown surge schedule')
  const plan=plans[name]
  return (M,ctx,base,record)=>initial=>{
    if(initial.config.victory!=='leaders'||initial.round<plan.depart||initial.round>14)return base(initial)
    const sent=new Set()
    let driver,prior=base(initial),captured=false,go=false,n=0
    return {next(v=initial){
      if(driver)return driver.next(v)
      const resume=()=>{driver=captured?base(v):prior;return driver.next(v)}
      if(n>=100||v.round!==initial.round)return resume()
      const s=M.v4Visible(v)
      const units=s.units.filter(u=>ground(u)&&(!s.fog||!u.side||M.explored(s,u)))
      const own=units.filter(u=>!u.side),chief=own.find(u=>u.type==='leader')
      const foes=units.filter(u=>u.side),lord=foes.find(u=>u.type==='leader')
      const post=M.mapOf(s).spawns.find(u=>u.type==='leader'&&u.side)
      const goal=lord??(post&&s.fog&&!M.explored(s,post)?post:null)
      if(!chief||!goal||own.length<4)return resume()
      const team=own.filter(u=>u!==chief)
      const state=timing(M,s,chief,team,foes,goal,plan)
      function emit(action,why){
        n++
        record({stage:'surge',why,round:s.round,...state,go})
        ctx.notify({stage:'surge',why,round:s.round,action})
        return action
      }
      if(!captured){
        const offered=prior.next(v)
        if(!offered||civil.has(offered.kind)||offered.kind==='attack'||offered.kind==='skill')return offered
        captured=true
      }
      if(!sent.size&&state.stock<4){
        const supply=M.v11Orders.act('craft','tailwind')
        if(M.economy.quote(s,supply))return emit(supply,'reserve')
      }
      go=go||state.release
      if(lord&&team.some(u=>!u.acted&&M.distance(u,lord)<=u.mp+M.stats(u).reach)){
        const strike=continuation(M,v,'supply',lord.id,false)
        if(strike)return emit(strike,'finish')
      }
      const moving=team.filter(u=>!u.acted&&u.mp&&!sent.has(u.id))
      const priority=u=>M.distance(u,goal)-M.stats(u).reach*2
      moving.sort((a,b)=>priority(a)-priority(b)||a.id-b.id)
      for(const u of moving){
        sent.add(u.id)
        const a=route(M,s,v,u,goal,plan,go)
        if(a)return emit(a,'race')
      }
      if(go&&M.usable(s,chief,'tailwind')&&team.some(u=>!u.acted&&u.mp<M.stats(u).mp)){
        sent.clear()
        return emit({kind:'use',id:chief.id,item:'tailwind'},'refresh')
      }
      return resume()
    }}
  }
}

// Read-only public-field continuation. The strategy never receives a map
// id, seat, historical score, handoff round, or any record from the future.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {salvos} from './mistvale-evolution-tideline-hit-policy.mjs'
import {control} from './mistvale-evolution-inlet-field.mjs'

export const eligible=(P,v)=>v.config.sides===4&&v.config.victory==='leaders'&&!P.townLimits(v).actions
export function confirmed(P,s,watch){
  return !!watch&&(!s.fog||P.explored(s,watch))&&!s.units.some(u=>u.id===watch.id&&u.hp>0)
}
const ready=u=>u.hp>0&&!u.guard&&!u.acted&&!u.transport&&!u.z&&u.type!=='leader'
export function packageFor(P,s,u,k,keep=0){
  const {craft,item}=P.v11Orders
  if(s.bag[k])return P.usable(s,u,k)?item(u,k):undefined
  return craft(s,k,keep)
}
export function route(P,c,defeated){
  let best
  for(const t of c.ranked){
    if(defeated.has(t.side)||!(t.lord||t.goal))continue
    const goal=t.lord||t.goal
    for(const u of c.line.filter(ready)){
      const r=c.range.get(u),range=r.reach
      const need=Math.ceil(Math.max(0,P.distance(u,goal)-range-u.mp)/Math.max(1,r.mp))
      const damage=Math.max(...r.attacks.map(w=>w.damage*w.strikes))
      const score=damage+3*range+.2*u.hp-7*need+(t.lord?32+(1-t.lord.hp/Math.max(1,P.stats(t.lord).hp))*18:0)
      if(!best||score>best.score)best={u,goal,target:t.lord,side:t.side,score,need}
    }
  }
  return best
}
export function escape(P,v,c,home,goal){
  const {s,chief:u}=c,d=P.distance,off=d(u,home)
  const rank=p=>{
    const margin=Math.min(16,...c.foes.map(f=>d(p,f)-2*c.range.get(f).mp-c.range.get(f).reach))
    return margin*2+Math.min(12,d(p,home))*2.5+.04*P.evasion(s,{...u,x:p.x,y:p.y})-(goal?d(p,goal)*.8:0)
  }
  const next=P.moves(v,u.id,true).filter(p=>!p.z&&p.path?.length&&d(p,home)>off&&d(p,home)<=12&&
    (!s.fog||P.explored(s,p)&&p.path.every(x=>P.explored(s,x))))
    .sort((a,b)=>rank(b)-rank(a))[0]
  if(next&&rank(next)>rank(u))return P.v11Orders.move(u,next)
}

export function harbor(M,ctx,base,record,player){
  const P=masked(visible(M)),prior=control(M,ctx,base,record,player,()=> 'prior')
  const {craft,build,funds,move}=P.v11Orders
  const defeated=new Set()
  let watch,start
  return live=>{
    if(!eligible(P,live))return prior(live)
    let original,backup,n=0,staging,diverted=false,refills=0,retreats=0,horns=0
    const fired=new Set(),moved=new Set()
    const emit=(s,a,why)=>{
      ctx.notify({stage:'harbor',action:a,round:s.round,why,refills,retreats,horns,funds:funds(s),stock:s.bag.skyhorn||0})
      return a
    }
    function order(v,s){
      const c=P.v7Context(s),lord=c.chief,d=P.distance
      if(!lord||lord.hp<=0)return
      const routeNow=route(P,c,defeated)
      const home=P.mapOf(s).spawns.find(u=>u.type==='leader'&&!u.side)
      const target=routeNow?.target
      const readyShot=target&&salvos(P,s,c,target,v,{safe:true})
      // Do not spend a turn on evasion when a direct strike is available.
      // If a long approach would consume the repeat budget, split it in two.
      staging??=!readyShot&&s.round<=start+1&&(!target||routeNow.need>2)
      const spent=c.line.find(u=>fired.has(u.id)&&u.acted&&u.hp>0)
      if(spent&&horns<3){
        const enemy=c.ranked.find(t=>t.lord&&P.inReach(s,spent,t.lord,c.range.get(spent).reach))?.lord
        if(enemy){
          const a=packageFor(P,s,spent,'skyhorn')
          if(a){if(a.kind==='use')horns++;return emit(s,a,'repeat')}
        }
      }
      if(readyShot&&(!staging||!routeNow.need||fired.size)){
        const {p,u,attack}=readyShot
        if(p!==u)return emit(s,move(u,p),'aim')
        const pool=s.commands[0]
        if(!pool.used&&pool.points>=P.commandTypes.charge.cost&&P.recipients(s,u.id,'charge').length)
          return emit(s,{kind:'order',id:u.id,order:'charge'},'charge')
        if(!fired.has(u.id)&&!u.tonic){
          const a=packageFor(P,s,u,'hawkbrew',s.bag.skyhorn?0:65)
          if(a)return emit(s,a,'tonic')
        }
        if(P.preview(s,u.id,target.id,attack)){
          fired.add(u.id)
          return emit(s,{kind:'attack',id:u.id,target:target.id,attack},'fire')
        }
      }
      if(staging&&home&&!lord.acted&&!lord.guard&&!lord.transport&&!lord.z&&d(lord,home)<12){
        if(!diverted&&lord.mp){
          const a=escape(P,v,c,home,routeNow?.goal)
          if(a){diverted=true;return emit(s,a,'divert')}
        }
        if(diverted&&retreats<2&&lord.mp<c.range.get(lord).mp){
          const a=packageFor(P,s,lord,'elixir',s.bag.skyhorn?20:75)
          if(a){if(a.kind==='use'){retreats++;diverted=false}return emit(s,a,'escape-refill')}
        }
      }
      if(!fired.size&&!horns&&!s.bag.skyhorn&&(!staging||s.round>start)){
        const a=craft(s,'skyhorn')||build(s,'sanctum',4,1)
        if(a)return emit(s,a,'reserve')
      }
      if(routeNow){
        const {u,goal}=routeNow
        if(u.mp&&!moved.has(u.id)){
          const a=approach(P,v,c,u,goal,staging?6:0,2)
          moved.add(u.id)
          if(a)return emit(s,a,'approach')
        }
        if(!fired.size&&refills<(staging?2:8)&&u.mp<c.range.get(u).mp&&d(u,goal)>(staging?6:c.range.get(u).reach)){
          const a=packageFor(P,s,u,'elixir')
          if(a){if(a.kind==='use'){refills++;moved.delete(u.id)}return emit(s,a,'advance-refill')}
        }
        if(staging&&u.hp+8<c.range.get(u).hp){
          const a=packageFor(P,s,u,'potion')
          if(a)return emit(s,a,'heal')
        }
      }
      const pool=s.commands[0]
      if(!pool.used&&pool.points>=P.commandTypes.ward.cost&&P.recipients(s,lord.id,'ward').length)
        return emit(s,{kind:'order',id:lord.id,order:'ward'},'ward')
      if(staging||fired.size)return emit(s,{kind:'end'},'hold')
    }
    return {next(v=live){
      const s=P.v4Visible(v)
      if(confirmed(P,s,watch)){
        defeated.add(watch.side)
        if(!start){start=v.round;record({stage:'harbor-start',round:start,side:watch.side})}
      }
      watch=null
      let a
      if(start){
        if(!backup&&s.round<=start+3&&n++<110)a=order(v,s)
        if(!a){backup??=base(v);a=backup.next(v)}
      }else{
        original??=prior(v)
        a=original.next(v)
      }
      if(a.kind==='attack'){
        const t=s.units.find(u=>u.id===a.target&&u.side&&u.type==='leader'&&u.hp>0)
        if(t)watch={id:t.id,side:t.side,x:t.x,y:t.y,z:t.z}
      }
      return a
    }}
  }
}

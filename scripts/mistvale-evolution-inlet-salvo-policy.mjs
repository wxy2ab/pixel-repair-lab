// Keep all economic slots and the front line. Coordinate units that can
// already shoot. After each real hit (or miss) reprice the next exchange.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'

export const firstRound=14
const sum=(xs,fn)=>xs.reduce((n,x)=>n+fn(x),0)
const ground=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport
const shotValue=(f,lord)=>f.dealt+(lord?62:24)*f.kill-.85*f.taken-38*f.loss

export function battery(P,s,aim){
  const own=s.units.filter(u=>!u.side&&ground(u))
  const enemies=s.units.filter(u=>u.side&&ground(u)&&(!s.fog||P.explored(s,u)))
  const lord=own.find(u=>u.type==='leader')
  const danger=lord&&enemies.filter(t=>P.distance(t,lord)<=P.stats(t).reach+P.stats(t).mp).length
  const block=s.commands?.[0]
  const canBoost=block&&!block.used&&block.points>=P.commandTypes.charge.cost
  const ready=own.filter(u=>!u.acted&&u!==lord)
  const attacks=[]
  for(const u of ready){
    const stats=P.stats(u)
    for(const t of enemies){
      if(aim!=null&&aim!==t.id)continue
      const gap=P.distance(u,t)
      if(gap>stats.reach)continue
      let best
      for(const [weapon,w] of stats.attacks.entries()){
        if(w.reach<gap)continue
        const p=P.preview(s,u.id,t.id,weapon)
        if(!p)continue
        const f=P.exchangeOdds(u,t,p),v=shotValue(f,t.type==='leader')
        if(f.loss>.13||v<3||best&&best.v>=v)continue
        best={u,t,weapon,f,v}
      }
      if(best)attacks.push(best)
    }
  }
  const plans=[]
  for(const [t,group] of Map.groupBy(attacks,a=>a.t)){
    if(aim==null&&group.length<2)continue
    // Select the order's centre from all allies, including a shield or
    // a healer between two shooters. Charge only if two shooters benefit.
    let anchor=null,extra=0
    if(canBoost&&(!danger||danger===1&&lord.hp>=.8*P.stats(lord).hp)){
      const gain=new Map(group.map(h=>{
        const attacker={...h.u,order:'charge'}
        const f=P.forecast(s,attacker,t,P.stats(attacker).attacks[h.weapon])
        return [h.u.id,shotValue(P.exchangeOdds(attacker,t,f),t.type==='leader')-h.v]
      }))
      for(const u of own){
        const units=P.recipients(s,u.id,'charge').filter(a=>gain.has(a.id))
        const bonus=sum(units,a=>gain.get(a.id))
        if(units.length>=2&&bonus>=4&&bonus>extra){anchor=u.id;extra=bonus}
      }
    }
    const ranked=group.sort((a,b)=>b.v-a.v)
    const pair=ranked.slice(0,2),damage=sum(pair,h=>h.f.dealt)
    const leader=t.type==='leader',urgent=lord&&P.distance(t,lord)<=P.stats(t).reach+P.stats(t).mp
    const effective=Math.min(damage,t.hp)
    const lethal=Math.min(1,damage/t.hp)
    const score=effective+lethal*(leader?64:21)+Number(urgent)*18
      -sum(pair,h=>.85*h.f.taken+38*h.f.loss)+extra
    plans.push({score,target:t.id,anchor,extra,shots:ranked,damage,urgent:!!urgent,leader})
  }
  return plans.sort((a,b)=>b.score-a.score)
}
export function salvo(M,ctx,base,record,mode){
  if(!['order','focus'].includes(mode))throw Error('Unknown salvo treatment')
  const P=masked(visible(M))
  return live=>{
    if(live.round<firstRound||!P.townLimits(live).actions)return base(live)
    let driver,aim,ordered=false,fired=0
    return {next(v=live){
      if(!driver&&fired<3&&(!ordered||mode==='focus')){
        const plans=battery(P,P.v4Visible(v),aim)
        const p=plans.find(a=>mode==='focus'||a.anchor!=null)
        if(p){
          aim=p.target
          const h=p.shots[0]
          const boost=!ordered&&p.anchor!=null
          const action=boost?{kind:'order',id:p.anchor,order:'charge'}:
            {kind:'attack',id:h.u.id,target:aim,attack:h.weapon}
          if(boost)ordered=true
          else fired++
          const round=v.round
          record({stage:'battery',mode,round,target:aim,shooters:p.shots.map(t=>t.u.id),hp:h.t.hp,
            leader:p.leader,urgent:p.urgent,damage:p.damage,score:p.score,bonus:p.extra,first:h.f})
          ctx.notify({stage:'salvo',round,action,why:boost?'boost':'focus'})
          return action
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}

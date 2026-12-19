// Public strategic checkpoint. Only the acting commander's observations
// enter it. In fog do not infer a death from an empty start-of-turn view.
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {intentions} from './mistvale-evolution-maneuver-intent.mjs'

export function watchLoss(M){
  let prior=[],hit,change
  return {
    turn(v){
      if(v.gold.length<3||M.mapOf(v).rules.victory!=='leaders')return
      const s=M.v4Visible(v)
      const now=s.units.filter(u=>u.side>0&&u.type==='leader'&&u.hp>0)
      if(!s.fog&&!change){
        const gone=prior.find(t=>!now.some(u=>u.id===t.id))
        if(gone)change={side:gone.side,byUs:false}
      }
      prior=now
      hit=null
      return change
    },
    before(v){
      if(!hit)return
      const s=M.v4Visible(v)
      if(!s.units.some(u=>u.id===hit.id&&u.hp>0)&&(!s.fog||M.explored(s,hit)))
        change={side:hit.side,byUs:true}
      hit=null
    },
    after(v,a){
      if(change||!['attack','skill'].includes(a?.kind))return
      hit=M.v4Visible(v).units.find(u=>u.id===a.target&&u.type==='leader'&&u.side>0&&u.hp>0)
    }
  }
}
export function withWatch(watch,driver,initial){
  return {next(v=initial){
    watch.before(v)
    const a=driver.next(v)
    watch.after(v,a)
    return a
  }}
}
const sum=(xs,f)=>xs.reduce((z,x)=>z+f(x),0)
const live=(u)=>!u.guard&&!u.z&&!u.transport&&u.hp>0
// Arrival is a lower bound on travel, not a guessed enemy trajectory.
export function situation(M,s,history,intent,change){
  const c=M.v7Context(s),{chief,range,map}=c,d=M.distance
  const line=c.line.filter(live),foes=c.foes.filter(live)
  const teams=intentions(intent,history)
  const aims=[]
  for(const t of c.ranked){
    if(!t.goal||t.side===change.side&&!t.lord)continue
    const movement=line.map(u=>Math.max(0,d(u,t.goal)-range.get(u).reach)/Math.max(1,range.get(u).mp)).sort((a,b)=>a-b)
    const eta=movement[3]??12
    const close=t.units.filter(u=>d(u,chief)<=range.get(u).reach+range.get(u).mp*2).length
    const press=teams.find(u=>u.side===t.side)?.press??0
    const score=-eta+.3*Math.min(4,close)+1.25*press+.65*!!t.lord-.1*t.guarded
    aims.push({side:t.side,eta,press,close,seen:!!t.lord,guard:t.guarded,score})
  }
  const target=aims.sort((a,b)=>b.score-a.score)[0]
  const left=map.limit-s.round+1
  const threat=foes.filter(u=>d(u,chief)<=range.get(u).reach+range.get(u).mp)
  const full=line.filter(t=>t.hp>.55*range.get(t).hp)
  const cover=full.filter(t=>d(t,chief)<=5).length
  return {round:s.round,change,aims,left,eta:target?.eta??12,press:target?.press??0,
    seen:!!target?.seen,near:target?.close??0,players:s.gold.length,fog:!!s.fog,city:!!map.rules.city,
    limited:!!M.townLimits(s).actions,wind:s.bag?.tailwind??0,gold:s.gold[0],income:M.income(s,0),
    home:cover,hp:chief.hp/range.get(chief).hp,allies:line.length,healthy:full.length,foes:foes.length,
    balance:(sum(line,t=>t.hp)+50)/(sum(foes,t=>t.hp)+50),threat:threat.length,
    ranged:full.filter(t=>range.get(t).reach>=3).length}
}
export function tracker(M,intent){
  const watch=watchLoss(M),history=[]
  return {watch,inspect(v){
    if(v.gold.length<3||M.mapOf(v).rules.victory!=='leaders')return
    history.push(sighting(M,v))
    if(history.length>3)history.shift()
    const event=watch.turn(v)
    if(event)return situation(M,M.v4Visible(v),history,intent,event)
  }}
}

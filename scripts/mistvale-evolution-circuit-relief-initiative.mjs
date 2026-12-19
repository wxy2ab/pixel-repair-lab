// Group by potential target and reject overlapping landing cells. This
// is an open-loop estimate for ordering candidates only. After each hit,
// the remaining squad is rebuilt from the actual new observation.
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
const key=p=>p.x+'/'+p.y+'/'+(p.z??0)
const sum=(list,f)=>list.reduce((a,t)=>a+f(t),0)
export function selectVolley(rows,hp,threat,bonus=0){
  const actors=new Set(),destinations=new Set(),chosen=[]
  let expected=0
  const priority=t=>t.dealt+.55*t.kill*threat-1.3*t.taken-t.safety-26*t.loss+3*t.hold
  for(const row of rows.toSorted((a,b)=>priority(b)-priority(a))){
    if(actors.has(row.id)||destinations.has(row.cell))continue
    if(priority(row)<=1)continue
    chosen.push(row)
    actors.add(row.id)
    destinations.add(row.cell)
    expected+=row.dealt
    if(expected>=hp*1.05||chosen.length>=3||row.kill>.85)break
  }
  if(!chosen.length)return
  const chance=Math.min(1,.65*expected/hp+.35*Math.max(...chosen.map(t=>t.kill)))
  const cost=sum(chosen,t=>t.taken+22*t.loss+t.safety)
  const score=(Math.min(hp,expected)+chance*threat-cost+bonus)/(1+.3*(chosen.length-1))
  if(score<=4)return
  return {first:chosen[0],team:chosen.map(t=>t.id),expected,score}
}
function prepare(M,s,c){
  const p=s.commands?.[0]
  if(!p||p.used||p.points<M.commandTypes.charge.cost)return
  let best
  for(const u of c.units){
    const group=M.recipients(s,u.id,'charge')
    const worth=sum(group,t=>{
      const q=c.meta.get(t)
      return !q||t.acted||!q.reach?0:Math.max(0,...c.range.get(t).attacks.map(w=>w.strikes))*(q.here?1.5:1)
    })
    if(worth>=4&&worth>(best?.worth??0))
      best={worth,action:{kind:'order',order:'charge',id:u.id},group:group.map(t=>t.id)}
  }
  return best
}
export function squad(M,s,c,done,focus){
  const d=M.distance,actors=c.units.filter(t=>!t.acted&&!done.has(t.id)&&c.meta.get(t).reach)
  const targets=[]
  for(const t of c.foes){
    const g=c.range.get(t)
    const pool=actors.filter(a=>d(a,t)<=c.range.get(a).reach+(a===c.chief?0:a.mp))
    if(!pool.length)continue
    const power=Math.max(0,...g.attacks.map(w=>w.damage*w.strikes))
    const vulnerable=c.units.filter(u=>d(u,t)<=g.reach+g.mp)
    const now=vulnerable.filter(u=>d(u,t)<=g.reach)
    const threat=.7*power+2*g.reach+4*Math.min(4,now.length)+
      9*vulnerable.includes(c.chief)+11*(t.type==='leader')+6*!!g.heal
    const bonus=t.id===focus?11:0
    const priority=threat+6*Math.min(3,pool.length)+bonus-.4*t.hp
    targets.push({t,pool,threat,priority,bonus})
  }
  const cells=new Map(),tile=(M.mapOf(s).layers?.[0]??M.mapOf(s)).tiles
  const danger=p=>sum(c.foes,f=>{
    const g=c.range.get(f),gap=d(f,p)-g.reach
    return gap<=0?3:gap<=g.mp?1:0
  })
  let best
  for(const {t,pool,threat,bonus} of targets.sort((a,b)=>b.priority-a.priority).slice(0,4)){
    const rows=[]
    const rank=a=>c.range.get(a).reach-d(a,t)+4*(d(a,t)<=c.range.get(a).reach)+a.hp/20
    for(const u of pool.sort((a,b)=>rank(b)-rank(a)).slice(0,6)){
      if(!cells.has(u))cells.set(u,landings(M,s,u.id,{root:true}).filter(p=>!p.z&&!p.special))
      const r=c.range.get(u),base=danger(u)
      const options=cells.get(u).filter(p=>(p.hold||u!==c.chief)&&d(p,t)<=r.reach)
        .map(p=>({p,safety:Math.max(0,danger(p)-base)*.65+p.cost*.45-
          M.groundPower(u,tile[p.y][p.x])*.08-Math.min(3,d(p,t))}))
        .sort((a,b)=>a.safety-b.safety)
      let n=0
      for(const {p,safety}of options){
        if(n>=2)break
        const board=p.hold?s:place(s,u.id,p)
        const actor=board.units.find(a=>a.id===u.id)
        let legal=false
        for(const i of r.attacks.keys()){
          const forecast=M.preview(board,u.id,t.id,i)
          if(!forecast)continue
          const odds=M.exchangeOdds(actor,t,forecast)
          if(u===c.chief&&(odds.loss>.01||odds.taken>u.hp*.18))continue
          rows.push({...odds,safety,hold:p.hold,id:u.id,cell:key(p),
            move:p.hold?null:{kind:'move',id:u.id,x:p.x,y:p.y,z:0},
            hit:{kind:'attack',id:u.id,target:t.id,attack:i}})
          legal=true
        }
        if(legal)n++
      }
    }
    const pick=selectVolley(rows,t.hp,threat,bonus)
    if(pick&&(!best||pick.score>best.score))best=pick
  }
  return best
}

export function initiative(M,ctx,prior,{start,span},log){
  return live=>{
    const round=live.round
    if(round<start)return prior(live)
    if(round>=start+span||!live.units.some(u=>!u.side&&u.type==='leader'))return ctx.fallback(live)
    let checked=false,driver,pending,focus
    const done=new Set()
    const send=(action,type,extra={})=>{
      const event={stage:'initiative-'+type,round,action,...extra}
      log.push(event)
      ctx.notify(event)
      return action
    }
    return {next(v=live){
      if(driver)return driver.next(v)
      const s=M.v4Visible(v)
      if(pending){
        const a=pending
        pending=null
        if(M.preview(s,a.id,a.target,a.attack))return send(a,'strike')
      }
      if(done.size<6&&s.units.some(u=>!u.side&&u.type==='leader')){
        const c=front(M,s)
        if(!checked){
          checked=true
          const charge=prepare(M,s,c)
          if(charge)return send(charge.action,'order',{group:charge.group})
        }
        const attack=squad(M,s,c,done,focus)
        if(attack){
          const {first,team,score,expected}=attack
          done.add(first.id)
          focus=first.hit.target
          if(first.move)pending=first.hit
          return send(first.move??first.hit,'preempt',{team,expected,focus,score})
        }
      }
      driver=ctx.fallback(v)
      return driver.next(v)
    }}
  }
}

// The shield faces the threat. The attacker can choose a different target.
// Stationary shields and already spent guards can protect an ally. A unit
// that is not armor/line never earns the physical screening modifier.
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {matrix} from './mistvale-evolution-role-matrix.mjs'
import {evaluateMatrix} from './mistvale-evolution-role-moves.mjs'

export function liveStrike(M,s,unit,pair){
  const hit=pair?.forward
  if(!hit?.legal||hit.loss>.18||hit.net<=0)return null
  const a=hit.action
  if(a.kind==='attack'){
    if(!M.preview(s,unit.id,a.target,a.attack))return null
  }else if(a.kind==='skill'){
    const p=M.skillPreview(s,unit.id,a.skill,a.target)
    if(!p||M.skills[a.skill]?.kind!=='attack'||p.selfCost)return null
  }else return null
  return {action:a,dealt:hit.dealt,net:hit.net,kill:hit.kill,loss:hit.loss,
    score:hit.net+17*hit.kill-32*hit.loss}
}
export function engage(M,live,roles,focus=null){
  const s=M.v4Visible(live),d=M.distance,byId=new Map(roles.map(t=>[t.id,t]))
  const map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  const pos=p=>({x:p.x,y:p.y,z:0}),at=(u,p)=>({...u,...pos(p)})
  const order=(u,p)=>({kind:'move',id:u.id,...pos(p)})
  const eligible=p=>!p.special&&!p.z&&(p.hold||tiles[p.y][p.x]!=='w')
  const key=p=>p.x+','+p.y
  const troops=s.units.filter(t=>!t.guard&&t.hp>0&&!(t.z??0))
  const lord=troops.find(u=>!u.side&&u.type==='leader')
  if(!lord)return null
  const allies=troops.filter(u=>!u.side&&!u.transport&&u!==lord)
  const foes=troops.filter(u=>u.side>0).map(u=>{
    const r=M.stats(u)
    const range=Math.max(0,...r.attacks.filter(w=>!w.magic).map(w=>w.reach))
    const near=d(lord,u)-r.reach
    const danger=near<=0?16:near<=r.mp?8:0
    const worth=+(u.type==='leader')*23+danger+Math.min(6,r.heal||0)+4*(1-u.hp/r.hp)
    return {u,r,range,worth}
  })
  if(!foes.length)return null
  const ranked=(list,score,n)=>list.map(u=>({u,value:score(u)})).sort((a,b)=>b.value-a.value)
    .slice(0,n).map(t=>t.u)
  const reachable=(u,t)=>d(u,t.u)<=u.mp+byId.get(u.id).reach
  const shield=allies.filter(u=>byId.get(u.id).screen&&byId.get(u.id).hpRatio>=.45)
  if(!shield.length)return null
  const guns=ranked(allies.filter(u=>!u.acted&&byId.get(u.id).role!=='recover'&&
    byId.get(u.id).reach>=2&&foes.some(t=>reachable(u,t))),u=>{
    const a=byId.get(u.id)
    return a.priority*.12+a.power*.2+a.reach+4*(focus?.gun===u.id)-
      5*(a.role==='medic')+Math.max(...foes.filter(t=>reachable(u,t)).map(t=>t.worth))
  },5)
  if(!guns.length)return null
  const shields=ranked(shield,u=>{
    const a=byId.get(u.id)
    return a.hpRatio*5+.1*a.priority+4*(focus?.guard===u.id)-
      Math.min(...guns.map(v=>d(u,v)))+.25*u.mp
  },6)
  const menus=new Map()
  function cells(u){
    if(!menus.has(u.id)){
      const list=landings(M,s,u.id,{root:true}).filter(eligible)
      menus.set(u.id,new Map(list.map(p=>[key(p),p])))
    }
    return menus.get(u.id)
  }
  function ground(u,p){return M.groundPower(u,tiles[p.y][p.x])}
  function exposed(p){
    let risk=0
    for(const {u,r} of foes){
      const gap=d(p,u)-r.reach
      risk+=gap<=0?2:gap<=r.mp?.65:0
    }
    return risk
  }
  const options=[]
  for(const a of guns){
    const job=byId.get(a.id),baseRisk=exposed(a)
    const targets=foes.filter(t=>reachable(a,t))
    const guards=shields.filter(b=>b.id!==a.id&&d(a,b)<=a.mp+b.mp+1)
    if(!guards.length)continue
    for(const p of cells(a).values()){
      const hits=targets.filter(t=>d(p,t.u)>=2&&d(p,t.u)<=job.reach)
      if(!hits.length)continue
      const archer=at(a,p),risk=exposed(p)-baseRisk
      const physical=foes.filter(t=>t.range>=2&&d(t.u,p)>=2&&d(t.u,p)<=t.range+t.r.mp)
      const value=Math.max(...hits.map(t=>t.worth+4*(job.target===t.u.id)+4*(focus?.target===t.u.id)))
      for(const q of M.neighbors(p.x,p.y,0)){
        for(const b of guards){
          const dest=cells(b).get(key(q))
          if(!dest)continue
          const protector=at(b,dest)
          const covers=t=>M.canScreen(t.u,archer,protector)
          const toward=hits.some(covers)
          const rays=physical.filter(covers)
          if(!toward&&!rays.length)continue
          const now=rays.filter(t=>d(t.u,p)<=t.range)
          const added=now.filter(t=>!shield.some(u=>u.id!==a.id&&u.id!==b.id&&M.canScreen(t.u,archer,u)))
          const danger=exposed(dest)-exposed(b)
          const score=value+4*now.length+1.4*added.length+.5*rays.length+1.2*toward+
            .06*(ground(a,p)+ground(b,dest))+.07*job.priority+.15*job.power+
            .6*(job.partner===b.id)+2*dest.hold+1.5*p.hold-.18*(p.cost+dest.cost)-
            .95*risk-.55*danger
          options.push({a,b,p,dest,score,threats:rays.map(t=>t.u.id),targets:hits,added:added.length})
        }
      }
    }
  }
  if(!options.length)return null
  options.sort((a,b)=>b.score-a.score)
  const shortlist=[],seen=new Set()
  for(const o of options){
    const id=[o.a.id,o.b.id,o.dest.hold,o.targets.map(t=>t.u.id)].join('/')
    if(seen.has(id))continue
    seen.add(id);shortlist.push(o)
    if(shortlist.length===8)break
  }
  for(const o of options){
    if(shortlist.length>=14)break
    if(!shortlist.includes(o))shortlist.push(o)
  }
  const original=matrix(M,s),base=evaluateMatrix(original).features
  const threatened=(board,id)=>board.pairs.filter(p=>p.a===id&&p.b>0&&p.reverse.potential)
    .reduce((n,p)=>n+p.reverse.dealt,0)
  const oldLord=threatened(original,lord.id)
  let best
  for(const t of shortlist){
    const {a,b,p,dest}=t
    const placed=place(s,a.id,p)
    const q=p.hold||dest.hold?dest:landings(M,placed,b.id).find(x=>!x.hold&&eligible(x)&&!d(x,dest))
    if(!q)continue
    const after=place(placed,b.id,q),board=matrix(M,after)
    const lordRisk=threatened(board,lord.id)-oldLord
    if(lordRisk>1)continue
    const gunRisk=threatened(board,a.id)
    if(gunRisk>=.85*a.hp)continue
    const wallRisk=threatened(board,b.id)
    if(wallRisk>b.hp&&wallRisk>threatened(original,b.id))continue
    const danger=evaluateMatrix(board).features.danger-base.danger
    const shielded=board.pairs.filter(e=>e.a===a.id&&e.b>0&&e.reverse.potential&&
      e.reverse.attack.screens.includes(b.id)).map(e=>e.b)
    for(const target of t.targets){
      const e=board.pairs.find(r=>r.a===a.id&&r.b===target.u.id)
      const strike=liveStrike(M,after,a,e)
      if(!strike)continue
      const counters=!!e.forward.counter?.screens.includes(b.id)
      const threat=threatened(original,a.id)
      const projected=gunRisk-threat
      const priority=+(byId.get(a.id).target===target.u.id)
      const score=strike.score+priority*2+target.worth*(.3+.7*strike.kill)+
        4*counters+1.3*shielded.length+.04*t.score-.62*danger-.5*projected-1.2*lordRisk
      if(score<6||best&&score<=best.x.merit)continue
      const moves=[...p.hold?[]:[order(a,p)],...dest.hold?[]:[order(b,q)]]
      const x={merit:score,damage:strike.net,kill:strike.kill,loss:strike.loss,
        danger,projected,lordRisk,stationary:+dest.hold,moved:+!p.hold,covered:shielded.length,
        counter:+counters,spell:+(strike.action.kind==='skill'),focus:priority,
        candidates:options.length,screeners:shield.length,threats:t.threats.length,
        targetLord:+(target.u.type==='leader'),priority:byId.get(a.id).priority}
      best={moves,gun:a.id,guard:b.id,rear:pos(p),front:pos(q),target:target.u.id,
        threats:t.threats,shielded,shot:strike.action,x,goals:[]}
    }
  }
  return best??null
}

// Check the actual board AFTER spending this turn's town and combat
// actions. A threatened leader may still have unused movement. No command
// can be taken back and no future turn is assumed to be safe.
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {replies} from './mistvale-evolution-crossfire-policy.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'

export function exposure(rows,hp){
  // These are alternate threats, not an exact enemy turn. Discount
  // competition for one firing cell and focus from unrelated opponents.
  const occupied=new Set(),sides=new Set()
  let damage=0,fatal=0
  for(const t of rows){
    const key=t.x+'/'+t.y
    const scale=(occupied.has(key)?.35:1)*(sides.size&&!sides.has(t.side)?.7:1)
    damage+=scale*t.damage
    fatal=Math.max(fatal,t.kill)
    occupied.add(key)
    sides.add(t.side)
  }
  return {damage,fatal,sides:sides.size,count:rows.length,risk:damage+hp*(fatal+Math.max(0,Math.min(1,damage/hp-.55)))}
}
export function shelter(P,v){
  const s=P.v4Visible(v),lord=s.units.find(u=>!u.side&&u.type==='leader')
  if(!lord||lord.z||lord.transport||lord.acted||lord.guard||!lord.mp||!lord.hp)return null
  const d=P.distance
  const foes=s.units.filter(u=>u.side&&u.hp>0&&!u.z&&(!s.fog||P.explored(s,u)))
  if(!foes.some(u=>d(u,lord)<=P.stats(u).mp+P.stats(u).reach))return null
  const field=publicField(P,s)
  if(!field.safe(lord))return null
  const estimate=q=>exposure(replies(P,q,[lord.id],field),lord.hp)
  const before=estimate(s)
  if(before.damage<.50*lord.hp&&before.fatal<.18)return null
  const keep=field.tiles[lord.y][lord.x]==='k'
  const friends=s.units.filter(u=>!u.side&&u!==lord&&u.hp>0&&!u.z)
  const opposition=foes.map(u=>({u,reach:P.stats(u).reach,mp:P.stats(u).mp}))
  const choices=[]
  for(const p of landings(P,s,lord.id,{root:true})){
    if(p.hold||p.special||!field.safe(p))continue
    const at={...lord,x:p.x,y:p.y}
    const adjacent=friends.filter(t=>d(p,t)===1)
    const guards=adjacent.filter(t=>['armor','line'].includes(P.formation(t))).length
    const heals=adjacent.some(t=>P.stats(t).heal>0)
    const evade=P.evasion(s,at)
    let near=0
    for(const {u,reach,mp} of opposition){
      const gap=d(p,u)-reach
      near+=gap<=0?2:gap<=mp?1:0
    }
    const terrain=field.tiles[p.y][p.x]
    const support=Math.min(3,adjacent.length)+1.6*guards+2*Number(heals)+
      .08*evade+.05*P.groundPower(at,terrain)
    const cost=.52*p.cost+(keep?4+.55*d(lord,p):0)
    choices.push({p,terrain,guards,heals,evade,near,support,cost,prior:support-cost-5*near})
  }
  let best
  for(const {p,prior,...cell} of choices.sort((a,b)=>b.prior-a.prior).slice(0,5)){
    const q=place(s,lord.id,p),after=estimate(q)
    if(after.fatal>before.fatal+.01||after.risk>=before.risk*.76)continue
    const value=before.risk-after.risk-cell.cost+.45*cell.support
    if(value<5||best&&best.value>=value)continue
    best={before,after,keep,hp:lord.hp,value,cell,move:{kind:'move',id:lord.id,x:p.x,y:p.y,z:0}}
  }
  return best??null
}
export function protect(M,ctx,intent,record){
  const P=masked(M),standard=finish(M,ctx,staged(P,ctx,intent,'both'),()=>{})
  return live=>{
    const driver=standard(live)
    let held
    return {next(v=live){
      if(held)return held
      const a=driver.next(v)
      if(a.kind!=='end')return a
      const proposal=shelter(P,v)
      if(!proposal)return a
      held=a
      const action=proposal.move,round=v.round
      record({round,proposal,first:action,replaced:a,sent:[action]})
      ctx.notify({round,stage:'concert',action})
      return action
    }}
  }
}

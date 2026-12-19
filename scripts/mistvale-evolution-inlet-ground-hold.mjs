// After repeated early losses test a shorter advance, a shielded firing
// line or an extra recruit. Re-evaluate the line after every placement.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {choose} from './mistvale-evolution-delta-draft.mjs'
import {clear} from './mistvale-evolution-tideline-gate.mjs'

const guard=(P,u)=>['armor','line'].includes(P.formation(u))
export function shelter(P,s,u,p,lord,allies,foes,goals){
  const pos={...u,x:p.x,y:p.y},d=P.distance
  const near=allies.filter(t=>t.id!==u.id&&d(t,pos)===1)
  const distance=d(pos,lord)
  const target=foes[0]?.u??goals[0]
  const push=target?d(target,lord)-d(target,pos):0
  const screens=near.filter(a=>guard(P,a))
  const shots=foes.filter(({u:v,r})=>d(v,pos)<=r.reach+r.mp)
  const protectedShot=screens.some(a=>shots.some(({u:v})=>P.canScreen(v,pos,a)))
  const cover=guard(P,u)&&distance===1&&[...foes.map(t=>t.u),...goals].some(t=>P.canScreen(t,lord,pos))
  const wall=guard(P,u)
  const back=P.stats(u).heal>0||P.stats(u).reach>=2
  const healing=near.some(t=>P.stats(t).heal>0)
  const ideal=wall?2:back?1:2
  return .24*P.evasion(s,pos)+2*near.length+5*Number(healing)+7*Number(cover)+
    6*Number(protectedShot)-1.8*Math.abs(distance-ideal)+push*(wall?2:.25)-
    (wall?1:5)*shots.length
}
export function arrange(P,v,b,moved,radius){
  const {s,lord,friends,foes}=b,d=P.distance,field=publicField(P,s)
  const goals=P.mapOf(s).spawns.filter(t=>t.type==='leader'&&t.side)
  const enemies=foes.slice().sort((a,b)=>d(a.u,lord)-d(b.u,lord))
  let best
  for(const u of friends){
    if(!u.mp||u.acted||moved.has(u.id)||enemies.some(t=>d(t.u,u)<=P.stats(u).reach))continue
    const value=p=>shelter(P,s,u,p,lord,friends,enemies,goals)
    const baseline=value(u)
    for(const p of P.moves(v,u.id,true)){
      if(p.z||p.special||!p.path?.length||d(lord,p)>radius||!p.path.every(field.safe)||!field.safe(p))continue
      if(P.wildAt?.(s,p)||P.defensePreview?.(s,u,p))continue
      const gain=value(p)-baseline-.2*p.cost
      if(gain>1&&(!best||gain>best.gain))best={gain,action:P.v11Orders.move(u,p)}
    }
  }
  return best?.action
}
export function hold(q){
  return (M,ctx,base)=>{
    const P=masked(visible(M))
    return live=>{
      if(live.round>q.until)return base(live)
      let driver,cleared=false,paid=false,tries=0
      const moved=new Set()
      // Let the normal AI attack, equip and build. Reserve movement only.
      const station=v=>({...v,units:v.units.map(t=>!t.side&&t.mp?{...t,mp:0}:t)})
      return {next(v=live){
        if(!driver&&tries++<14){
          const b=situation(P,v)
          if(b){
            let action
            if(q.hire&&!paid&&!M.atCapacity?.(v)){
              const free=!cleared&&clear(P,v)
              if(free)cleared=true
              action=free||choose(P,v,{role:q.hire},'recruit')
              if(action?.kind==='recruit')paid=true
            }
            if(!action&&q.radius)action=arrange(P,v,b,moved,q.radius)
            if(action){
              if(action.kind==='move')moved.add(action.id)
              ctx.notify({stage:'hold',action,round:v.round})
              return action
            }
          }
        }
        const view=station(v)
        driver??=base(view)
        return driver.next(view)
      }}
    }
  }
}

// Called before issuing either order. No attack outcome, future position,
// opponent name, map identity, or private inventory enters this vector.
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {firepower} from './mistvale-evolution-sentry-strike.mjs'

const same=(a,b)=>a.x===b.x&&a.y===b.y&&(a.z??0)===(b.z??0)
export function observable(M,v,pick){
  const s=M.v4Visible(v),{fire,attack,guard,x,role,solo,joint}=pick
  let board=s
  if(fire.kind==='move'){
    const dest=landings(M,s,attack.id,{root:true}).find(p=>!p.special&&same(p,fire))
    if(!dest)return null
    board=place(s,attack.id,dest)
  }
  const g=board.units.find(t=>t.id===guard.id&&!t.side&&t.hp>0)
  const u=board.units.find(t=>t.id===attack.id&&!t.side&&t.hp>0)
  if(!g||!u)return null
  const cells=landings(M,board,guard.id),landing=cells.find(p=>!p.special&&!p.hold&&same(guard,p))
  if(!landing)return null
  const free=firepower(M,board,g.id,pick,cells)
  const fixed=firepower(M,board,g.id,pick,[landing])
  const price=Math.max(0,free.best-fixed.best)
  const map=M.mapOf(board),tile=p=>(map.layers?.[0]??map).tiles[p.y][p.x]
  const formation=M.formation(g)
  const position={...g,x:landing.x,y:landing.y}
  const company=p=>board.units.filter(a=>!a.side&&a.hp>0&&a.id!==g.id&&a.id!==u.id&&
    !a.z&&!a.transport&&!a.guard&&M.distance(p,a)<=2)
  const others=company(position)
  const back=solo.back-joint.back
  const front=joint.front-solo.front
  const gap=solo.total-joint.total
  const balance=x.cover-price
  const features={...x,role,formation,free:free.best,fixed:fixed.best,price,balance,back,front,gap,
    canFire:fixed.available,couldFire:free.available,remaining:g.mp-landing.cost,
    guardHP:g.hp,shooterHP:u.hp,targetHP:board.units.find(a=>a.id===attack.target)?.hp??0,
    shooterFraction:u.hp/M.stats(u).hp,guardReach:M.stats(g).reach,
    company:others.length,helpers:others.filter(a=>M.distance(position,a)===1&&M.stats(a).heal>0).length,
    terrain:M.groundPower(position,tile(position))-M.groundPower(g,tile(g)),
    pressureCount:solo.actors,afterCount:joint.actors,mainPrior:solo.worst?.target===u.id,
    mainNew:joint.worst?.target===u.id,ontoGuard:joint.worst?.target===g.id}
  if(Object.values(features).some(v=>v==null||typeof v==='number'&&!Number.isFinite(v)))
    throw Error('Invalid public relief features')
  return features
}

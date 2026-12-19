// A normal move, additional movement capacity and a possible burst are
// separate features. Never query an opponent's inventory or the live RNG.
import {observeThreat} from './mistvale-evolution-inlet-early-threat-policy.mjs'
import {relations} from './mistvale-evolution-inlet-bastion-field.mjs'
import {features} from './mistvale-evolution-inlet-bastion-sense.mjs'
import {pressure} from './mistvale-evolution-inlet-corridor-path.mjs'

export const families=['approach','matrix','path','surge']
export function observe(M,v){
  const base=observeThreat(M,v)
  if(!base)return
  const field=relations(M,v)
  if(!field)return
  const path=pressure(M,v)
  const s=M.v4Visible(v),map=M.mapOf(s),d=M.distance
  const lord=s.units.find(u=>u.type==='leader'&&!u.side&&u.hp>0)
  const homes=map.spawns.filter(t=>t.type==='leader')
  const own=homes.find(t=>!t.side),remote=homes.filter(t=>t.side)
  const enemies=s.units.filter(t=>t.side&&t.hp>0&&!t.guard&&!t.z&&!t.transport&&(!s.fog||M.explored(s,t)))
  const turns=enemies.map(t=>{
    const r=M.stats(t)
    return (d(t,lord)-r.reach)/Math.max(1,r.mp)
  }).sort((a,b)=>a-b)
  const burst={full:+(v.config.fog==='all'),rich:v.config.richness,first:+(v.seat===0),
    last:+(v.seat===base.players-1),tall:+(map.w>33),home:own?d(own,lord):0,
    distance:Math.min(60,...remote.map(t=>d(t,lord))),third:Math.min(7,turns[2]??7),
    four:turns.filter(t=>t<=4).length,five:turns.filter(t=>t<=5).length,
    six:turns.filter(t=>t<=6).length,guards:base.adjacent,
    stage:Math.min(1,Math.max(0,(v.round-6)/3)),early:+(v.round<=10)}
  return {base,field,path,burst}
}
export function vector(kind,x){
  if(!families.includes(kind))throw Error('Unknown risk head')
  const v=features(kind==='approach'?kind:'matrix',x)
  if(kind==='approach'||kind==='matrix')return v
  const {path:p,base:b,burst:z}=x
  v.push(p.attackers/3,p.slots/3,p.focus/50,p.threat2/5,p.threat3/7,p.damage2/65,p.damage3/85,
    p.cover/3,p.screen/3,p.unknown/3,+(p.damage1>=b.hp),+(p.damage2>=b.hp),+(p.damage3>=b.hp),
    (b.now-p.threat1)/3,(b.soon-p.threat2)/4,p.threat3/(2+b.adjacent))
  if(kind==='surge'){
    const early=z.early*z.stage,duel=+(b.players===2)
    v.push(z.full,z.rich/2,z.first,z.last,z.tall,z.home/5,(z.distance-24)/10,z.third/5,
      z.four/5,z.five/7,z.six/9,early,early*duel,early*duel*z.last,early*b.unseen,early*z.rich/2,
      early*z.four/4,early*z.five/(2+b.front),early*p.damage3/60,early*z.guards/4,early*b.evade/40,
      early*z.last*duel*(1-z.tall),z.last*duel*b.unseen,early*z.tall,z.last*z.four/6,
      +(b.round===8),+(b.round===9),+(b.round===10),+(b.round>=12))
  }
  if(!v.every(Number.isFinite))throw Error('Incomplete risk observation')
  return v.map(x=>Math.min(3,Math.max(-3,x)))
}
export function risk(head,x){
  const v=vector(head.kind,x)
  if(v.length!==head.w.length)throw Error('Risk head dimension mismatch')
  return 1/(1+Math.exp(-v.reduce((n,t,j)=>n+t*head.w[j],0)))
}

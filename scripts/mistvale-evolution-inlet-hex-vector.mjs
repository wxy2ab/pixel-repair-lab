// Portable extension of frozen bastion-sense + corridor-view. Only the upper
// eligibility boundary changes. Keep the true round coordinate and original scale.
// No references to future commands or target labels. Both extent and
// field values are from the projected view of the player about to act.
export const variants=['rules','approach','terrain','matrix']
const clamp=x=>Math.min(3,Math.max(-3,x))
export function features(kind,{base:b,field}){
  if(!variants.includes(kind)||b.round<7||b.round>22)throw Error('Invalid alert window')
  const v=[1,(b.round-10)/4,(b.round>=10?1:0),+(b.players===2),+(b.players===3),+(b.limited===1),b.fog]
  if(kind!=='rules')v.push(b.hp/50,b.health,b.evade/35,b.ward,b.front/2,b.adjacent/4,b.weak,
    b.close/6,b.heal/3,b.own/9,b.nearest/20,b.arrive,b.second,b.third,b.now/3,b.soon/5,b.flanks,
    b.ranged/3,b.open/4,b.flying,b.fast/3,b.unseen,b.inRange,b.risk,b.burst,b.exposed,b.isolated,b.far/8,
    +(b.now>0),+(b.soon>0),+(b.now>2),+(b.second<.5),+(b.third<.5),+(b.arrive<.5))
  if(kind==='terrain'||kind==='matrix'){
    const t=field.terrain,share=n=>n/Math.max(1,t.meeting)
    v.push(t.seen/500,6*t.blocks/t.seen,t.bridges/4,5*t.road/t.seen,6*t.fort/t.seen,
      4*t.hills/t.seen,4*t.trees/t.seen,t.villages/6,t.gaps/3,t.pass/30,t.nearCover/12,t.meeting/40,
      share(t.goodMeeting),share(t.access),t.flanks/6,+(t.gaps===0),b.now*t.gaps/6,t.flanks*b.now/20)
  }
  if(kind==='matrix'){
    const r=field.role
    v.push(r.foes/10,r.front/3,r.back/3,r.cross/2,r.isolated/3,r.healing/4,r.leaderHeal/2,
      r.weak/3,r.cloaked,r.gear/4,r.enemyFront/5,r.enemyBack/6,r.ownGround/60,r.enemyGround/90,
      r.buffs/4,r.debuffs/4,r.defense/8,r.magic/8,r.favorable/4,r.adverse/4,r.kill,
      r.risk,r.damage/35,r.support/3,r.attack/20,r.danger/20,r.distance/22,r.reach/3,
      +(r.adverse>0),+(r.favorable>0),r.favorable/(1+r.adverse),r.reach/(1+r.front),
      r.reach/(1+r.leaderHeal),r.danger*r.reach/55,+(r.damage>0))
  }
  if(!v.every(Number.isFinite))throw Error('Incomplete observation')
  return v.map(clamp)
}

export const families=['approach','matrix','path','surge']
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

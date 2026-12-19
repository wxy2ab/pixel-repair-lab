// No references to future commands or target labels. Both extent and
// field values are from the projected view of the player about to act.
export const variants=['rules','approach','terrain','matrix']
const clamp=x=>Math.min(3,Math.max(-3,x))
export function features(kind,{base:b,field}){
  if(!variants.includes(kind)||b.round<7||b.round>14)throw Error('Invalid alert window')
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
export function predict(model,x){
  const v=features(model.kind,x)
  if(v.length!==model.w.length)throw Error('Unexpected input dimension')
  return 1/(1+Math.exp(-v.reduce((s,a,j)=>s+a*model.w[j],0)))
}

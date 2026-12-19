// Portable policy. No identities, outcomes, labels, seeds or future views.
// The deferred head sees round five only after round one chose to wait.
import {opening,draft} from './mistvale-evolution-inlet-pivot-policy.mjs'
export const variants=['rules','local','terrain','matrix']
const ratio=(x,y)=>x/Math.max(1,y)
function geography(t){
  const p=t.seen
  return [p/800,t.blocks/p*5,t.bridges/5,t.road/p*6,t.fort/p*6,t.trees/p*4,t.hills/p*4,
    t.villages/6,t.gaps/3,t.pass/30,t.nearCover/12,t.meeting/30,ratio(t.goodMeeting,t.meeting),
    ratio(t.access,t.meeting),t.flanks/8,+(t.meeting===0)]
}
function tactical(u,t){
  return [u.own/8,u.foes/12,u.front/3,u.back/3,u.cross/2,u.isolated/3,u.healing/4,u.leaderHeal/3,
    u.weak/3,u.cloaked,u.gear/4,u.enemyFront/5,u.enemyBack/6,u.ownGround/60,u.enemyGround/90,
    u.buffs/4,u.debuffs/4,u.evasion/30,u.defense/8,u.magic/8,u.favorable/3,u.adverse/3,u.kill,
    u.risk,u.damage/35,u.support/3,u.attack/20,u.danger/20,u.distance/22,u.reach/3,
    +(u.foes===0),+(u.front===0&&u.back>0),+(u.own>4&&t.gaps===0),u.front*t.nearCover/24,
    u.back*ratio(t.access,t.meeting)/3,u.enemyBack/(2+u.front),u.reach/(1+u.leaderHeal)]
}
export function encode(kind,view,late){
  const {rule,race,invest}=view
  if(!variants.includes(kind)||invest.round!==1)throw Error('Invalid public observation')
  if(kind==='rules')return opening(rule,race,invest).slice(0,21)
  const v=late?draft(rule,race,invest,late.enlist):opening(rule,race,invest)
  if(kind==='local')return v
  const {terrain:t,role:r}=late?late.field:view.field
  const extra=geography(t)
  if(kind==='matrix')extra.push(...tactical(r,t))
  if(!extra.every(Number.isFinite))throw Error('Invalid map or role observation')
  return [...v,...extra.map(t=>Math.max(-2,Math.min(2,t)))]
}
export function choose(model,v,margin){
  let best='base',score=margin
  for(const [k,w] of Object.entries(model)){
    if(v.length!==w.length)throw Error('Input shape mismatch')
    const value=v.reduce((s,x,j)=>s+x*w[j],0)
    if(!Number.isFinite(value))throw Error('Invalid value')
    if(value>score){best=k;score=value}
  }
  return best
}
export function decide(model,view,later){
  const k=choose(model.start,encode(model.kind,view),model.margin)
  if(k!=='base')return k
  const late=later()
  return late?choose(model.draft,encode(model.kind,view,late),model.margin):'base'
}

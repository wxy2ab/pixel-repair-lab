// The first candidate is an online stopping rule. Later candidates are
// additional branches for the offline search, never inputs to that rule.
import {duelMenu} from './mistvale-evolution-duel-menu.mjs'
import {measure} from './mistvale-evolution-race-view.mjs'

export function offer(M,live,action,state){
  if(state.checked>=16||live.phase!=='playing'||live.side!==0||
      !(action?.kind==='attack'||action?.kind==='skill'&&
        ['buff','debuff'].includes(M.skills[action.skill]?.kind)))return null
  const s=M.v4Visible(live)
  if(!s.units.some(u=>u.hp>0&&!u.side&&u.type==='leader'))return null
  const actor=s.units.find(u=>u.id===action.id)
  if(!actor||actor.guard||actor.acted)return null
  // Avoid building a full matrix for a unit with only one possible action.
  // This is a conservative upper bound, so an occluded shot can only
  // trigger a more precise check, never authorize a cast.
  const weapons=M.stats(actor).attacks
  const skills=M.abilities(actor).map(k=>M.skills[k]).filter(k=>k&&
    ['buff','debuff'].includes(k.kind)&&k.spCost<=M.skillPoints(actor))
  let n=0
  for(const v of s.units){
    if(v.id===actor.id||s.fog&&!M.explored(s,v)||v.hp<=0)continue
    const d=M.distance(actor,v)
    if(v.side)for(const w of weapons)if(d<=w.reach)n++
    for(const k of skills)if(k.enemy===!!v.side&&d<=k.reach)n++
    if(n>1)break
  }
  if(n<2)return null
  state.checked++
  const items=duelMenu(M,live,action)
  if(items.length<2)return null
  state.menus++
  const rate=o=>.3*o.scores.net+.45*o.scores.kill+.25*o.scores.support
  const [base,...rest]=items
  const ranked=rest.sort((a,b)=>rate(b)-rate(a))
  const best=ranked[0],gap=rate(best)-rate(base)
  // Keep an early alternative even if the default action is favored,
  // so a learned policy can also see counterexamples and learn to abstain.
  if(state.menus<3&&gap<.5&&action.kind!=='skill'&&!best.features.targetLord)return null
  const context=measure(M,live)
  return {original:action,action:best.action,features:best.features,before:base.features,
    scores:best.scores,prior:base.scores,gap,context,count:items.length,checked:state.checked,
    menus:state.menus,alternatives:ranked.slice(1)}
}
export function tracker(){
  return {checked:0,menus:0}
}

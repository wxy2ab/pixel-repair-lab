// Node-only compilation overlay. Load this module before the engine in each
// simulation worker. MISTVALE_V13_FAST=0 runs the original modules verbatim.
import {registerHooks} from 'node:module'

export const enabled = process.env.MISTVALE_V13_FAST !== '0'

function tune(path,source){
  // Fail closed on source drift. Every replacement must have exactly one site.
  function change(before,after){
    if(!source.includes(before)||source.indexOf(before)!==source.lastIndexOf(before))
      throw Error('Mistvale simulator source changed: '+path+' / '+before)
    source=source.replace(before,()=>after)
  }
  if(path==='engine.js'){
    source="import {surfaceMoves} from '../../scripts/mistvale-v13-paths.mjs'\n"+source
    change('function moves(s, id, avoidLoss = false)', 'function moves(s, id, avoidLoss = false, omitPath = false)')
    const check='if (!active(s, unit) || !unit.mp) return []'
    change(check,check+'\n    const fast=surfaceMoves(MV,s,unit,avoidLoss,omitPath)\n    if(fast)return fast')
    change('canMove ? moves(s, id, true)', 'canMove ? moves(s, id, true, true)')
    // Delay the projected unit copy until a foe actually comes within reach.
    change('const stationed = moving ? { ...unit, ...pos(p) } : unit','let stationed = moving ? null : unit')
    const guard='if(distance(p,foe)>attack.reach)continue'
    change(guard,guard+'\n            stationed??={...unit,x:p.x,y:p.y,z:p.z}')
    // Discard impossible contacts only in the strike loop. Distant foes still
    // count for screen, objective and movement evaluation.
    const at='const screenValue=MV.screenValue?.(s,unit,nearby)'
    change(at,at+'\n      const contact=nearby.filter(v=>distance(v,unit)<=unit.mp+rank.reach)')
    change('for (const foe of nearby) {','for (const foe of contact) {')
  }else if(path==='tactics.js'){
    change('march?M.moves(s,id,true):[]','march?M.moves(s,id,true,true):[]')
    const at='const screen=screenValue(s,u,local)'
    change(at,at+`
      const maxGap=places.reduce((d,p)=>Math.max(d,M.distance(u,p)),0)+rank.reach
      const contact=local.filter(v=>M.distance(v,u)<=maxGap)`)
    change('const near=local.filter(f=>M.inReach(s,p,f,rank.reach))','const near=contact.filter(f=>M.inReach(s,p,f,rank.reach))')
    // Keep first-match semantics when a cache shares a production tile.
    const goals='const goals=(s.eco?M.ecoGoals(s,side):[])'
    change(goals,goals+`
    const resources=new Map()
    for(let j=goals.length-1;j>=0;j--)resources.set(M.villageKey(goals[j]),goals[j])`)
    change('const resource=known&&goals.find(g=>same(g,p))','const resource=known&&resources.get(M.villageKey(p))')
  }else if(path==='units.js'){
    // The engine treats rank objects as immutable. Exclude variable traits
    // and hero progression. Ordinary training and equipment use these fields
    // only (ecoStats, gearCombat, gearStats). Discipline applies in townCombat.
    change('MV.stats = u => {',`const ranks=new WeakMap()
  MV.stats = u => {
    if(u.hero||u.perks)return computeRank(u)
    const raw=MV.baseRank(u),t=u.training
    if(!u.gear&&!t)return raw
    const key=t?[u.gear,t.attribute,t.mastery,t.skill,+!!t.temper].join('/'):u.gear
    let variants=ranks.get(raw)
    if(!variants)ranks.set(raw,variants=new Map())
    if(!variants.has(key))variants.set(key,computeRank(u))
    return variants.get(key)
  }
  const computeRank = u => {`)
  }else{
    // heroPassive reads the rolled data directly, independent of seat.
    // Only actual heroes and the lord require a seat-relative proxy for stats.
    change("['heroStats','heroPassive','heroPower','gainHeroXP']","['heroStats','heroPower','gainHeroXP']")
    const at='M[key]=(u,...args)=>{'
    change(at,at+"\n    if(!u?.hero&&u?.type!=='leader')return fn(u,...args)")
  }
  return source
}

if(enabled){
  const targets=new Map(['../games/mistvale/engine.js','../games/mistvale/tactics.js',
    '../games/mistvale/units.js','./mistvale-free-for-all.mjs','./mistvale-league.mjs']
    .map(path=>[new URL(path,import.meta.url).href,path.split('/').pop()]))
  registerHooks({load(url,context,next){
    const mod=next(url,context)
    if(targets.has(url))mod.source=tune(targets.get(url),mod.source.toString())
    return mod
  }})
}

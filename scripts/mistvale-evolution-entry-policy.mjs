// Choose at the first *executable* intervention, not on a score before
// legality is checked. Every feature comes from the same public prefix.
import {context} from './mistvale-evolution-joint-search.mjs'
import {ranking,features,decision} from './mistvale-evolution-joint-brain.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {value} from './mistvale-evolution-rendezvous-zones.mjs'

export function admission(M,scene,history,proposal,action){
  const {x,forecast:{zones}}=scene
  const obs=history.at(-1),prior=history.at(-2)??obs
  const us=obs.units.filter(u=>!u.side),foes=obs.units.filter(u=>u.side)
  const unit=us.find(u=>u.id===action.id),where=action.kind==='move'?action:unit
  const d=M.distance,zone=zones[0],others=zones.slice(1)
  const nearest=items=>Math.min(80,...items)
  const sum=(a,f)=>a.reduce((n,t)=>n+f(t),0)
  const strength=list=>sum(list,t=>t.hp)
  const ready=us.filter(t=>t.type!=='leader'&&t.hp>=t.maxHp*.5)
  const entry=zone.foe
  const eta=ready.map(t=>Math.max(0,d(t,entry)-t.reach)/Math.max(1,t.mp)).sort((a,b)=>a-b)
  const risk=(p,b)=>p?foes.filter(t=>d(t,p)<=t.mp*b+t.reach).length:0
  const support=(p,b)=>p?ready.filter(t=>t!==unit&&d(p,t)<=b).length:0
  const own0=prior.units.filter(t=>!t.side),foe0=prior.units.filter(t=>t.side)
  const home=us.find(t=>t.type==='leader')
  const terrain=p=>p?obs.tiles[p.y]?.[p.x]??'?':'?'
  const count=foes.filter(t=>t.side===zone.side)
  const cohesion=others.map(t=>t.side===zone.side?
    1/(1+Math.max(d(t.own,zone.own),d(t.foe,zone.foe))/6):0)
  return [...features(x,proposal.mode),obs.limited,obs.wind,obs.dew,
    proposal.score,proposal.active,proposal.harm,zone.score,zone.utility-(others[0]?.utility??0),
    sum(cohesion,t=>t),+('fhbck'.includes(terrain(zone.own))),+(terrain(zone.own)==='?'),
    +(terrain(entry)==='?'),ready.length,us.length-own0.length,foes.length-foe0.length,
    strength(us)/Math.max(1,strength(own0)),strength(us)/Math.max(1,strength(us)+strength(count)),
    nearest(us.flatMap(a=>foes.map(b=>d(a,b)-a.reach-b.reach))),
    eta[0]??20,eta[1]??20,eta[2]??20,eta.filter(v=>v<=x.step).length,
    +(action.kind==='move'),unit?.reach??0,unit?.mp??0,(unit?.hp??0)/Math.max(1,unit?.maxHp??0),
    unit&&where?d(unit,entry)-d(where,entry):0,
    where&&home?d(where,home):0,+(terrain(where)==='?'),+('fhbck'.includes(terrain(where))),
    support(where,2),support(where,5)-support(unit,5),risk(home,2),
    risk(where,1),risk(where,2),risk(where,1)-risk(unit,1),risk(where,2)-risk(unit,2)]
}

// 0 commits to the shared controller. 1 starts immediately. 2 passes this
// turn and allows the next valid proposal on a fresh board. No observation
// from that later board is involved in the original decision.
export function entryChoice(input,gate){
  const choices=gate.models.map((forest,i)=>{
    const [estimate,gain,harm]=value(forest,input)
    return {action:i+1,score:2*estimate-1-gate.caution*harm,gain,harm}
  })
  const best=choices.sort((a,b)=>b.score-a.score)[0]
  return best.score>gate.margin?best.action:0
}
export function entry(M,ctx,model,brain,choose){
  let history=[],start=null,choice=null,decided=null,active=false
  const memory={}
  const declined={}
  return live=>{
    const {round}=live
    if(choice===0||(start==null?round>24:round>=start+5))return ctx.fallback(live)
    const scene=round>=3?context(M,live,history,model):null
    history=[...history.slice(-2),sighting(M,live)]
    if(!scene||(!scene.x.nearby&&!scene.x.pressure&&scene.x.chance<.45))return ctx.fallback(live)
    const list=ranking(scene.x,brain).filter(t=>t.score>brain.margin).slice(0,brain.budget)
    let selected
    // Until the first order is accepted, the proposed driver may write
    // only to its own empty formation/wing memory, never to the base AI.
    const player={memory,fallback:v=>ctx.fallback(v),notify:e=>{
      if(choice==null){
        const input=admission(M,scene,history,selected,e.action)
        decided={input,round,action:e.action,mode:selected.mode}
        choice=choose(input,decided)
        if(choice!==1){
          delete memory.formation
          delete memory.wing
          throw declined
        }
      }
      const opening=!active
      start??=round
      active=true
      ctx.notify?.({...e,opening,x:scene.x,proposal:selected,...(opening?{decided,choice}:{})})
    }}
    try{return decision(M,live,player,model,scene,list,t=>{selected=t})}
    catch(e){if(e!==declined)throw e;return ctx.fallback(live)}
  }
}

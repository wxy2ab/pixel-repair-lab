// Public post-contact policy. The previous controller keeps its own memory.
// A first change of front opens a four-turn response, never an RNG fork.
import {tracker,withWatch} from './mistvale-evolution-pivot-window.mjs'
import {transaction} from './mistvale-evolution-relief-budget.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {rotate} from './mistvale-evolution-detach-rotate.mjs'

export const responses=['stay','reinforce','drive']
const available=u=>!u.guard&&!u.transport&&!u.z&&!u.acted&&u.hp>0
export function aid(M,s){
  let best
  const own=s.units.filter(u=>!u.side&&u.hp>0&&!u.z&&!u.transport&&!u.guard)
  const wounded=own.filter(u=>u.hp<=.6*M.stats(u).hp)
  if(!wounded.length)return
  for(const u of own){
    if(!available(u))continue
    for(const skill of M.abilities(u)){
      const spell=M.skills[skill]
      if(spell.kind!=='heal')continue
      for(const t of wounded){
        if(M.distance(u,t)>spell.reach)continue
        const p=M.skillPreview(s,u.id,skill,t.id)
        if(!p||!(p.amount>=8))continue
        const r=M.stats(t),priority=p.amount*(1-t.hp/r.hp)+.6*r.reach+4*(t.type==='leader')-(p.selfCost??0)
        if(!best||best.priority<priority)
          best={priority,action:{kind:'skill',skill,id:u.id,target:t.id}}
      }
    }
  }
  return best?.action
}
export function draft(M,v,c,goal){
  const {s,line,range,threats,chief}=c
  if(line.length>=23||s.round>=c.map.limit)return
  const cells=M.recruitCells(v).filter(p=>!p.z&&(!s.fog||M.explored(s,p)))
  if(!cells.length)return
  const front=u=>['armor','line'].includes(M.formation(u))
  const shield=line.filter(u=>front(u)&&M.distance(u,chief)<=4&&u.hp>.45*range.get(u).hp).length
  const short=threats.length>0&&shield<2
  const needHeal=line.length>=6&&!line.some(u=>range.get(u).heal)
  const values=M.recruitTypes(s).map(type=>{
    const u=M.twilightUnit(s,{type,side:0,branch:0}),r=M.stats(u)
    const damage=Math.max(0,...r.attacks.map(w=>w.strikes*w.damage))
    const value=(damage+.18*r.hp+1.5*r.mp+8*r.reach+12*(r.reach>=3)+
      45*(short&&front(u))+32*(needHeal&&!!r.heal))/Math.max(1,r.cost)
    return {type,cost:r.cost,value}
  }).sort((a,b)=>b.value-a.value)
  const p=cells.sort((a,b)=>M.distance(a,goal)-M.distance(b,goal))[0]
  for(const {type,cost} of values){
    const order=M.v11Orders.pay(s,{kind:'recruit',type,x:p.x,y:p.y,z:0},{gold:cost},0)
    if(order)return order
  }
}
export function follow(M,ctx,live,state,kind){
  const moved=new Set(),allow=transaction(),round=live.round
  let driver,count=0,heals=0,recruited=0,used=false
  function choose(v){
    const s=M.v4Visible(v),c=M.v7Context(s)
    const {line,range,chief}=c
    const next=state.aims.map(t=>c.ranked.find(u=>u.side===t.side&&u.goal)).find(Boolean)
      ??c.ranked.find(u=>u.goal&&u.side!==state.change.side)
    if(!next)return
    const {goal}=next
    if(kind==='reinforce'){
      if(heals<2){
        const action=aid(M,s)
        if(action){heals++;return action}
      }
      if(recruited<3){
        const a=draft(M,v,c,goal)
        if(a&&allow(a)){
          if(a.kind==='recruit')recruited++
          return a
        }
      }
      return
    }
    if(kind!=='drive')throw Error('Unknown response')
    // Avoid stripping the castle of its closest escorts under pressure.
    const escort=new Set(c.threats.length?line.slice().sort((a,b)=>M.distance(a,chief)-M.distance(b,chief))
      .slice(0,Math.min(4,c.threats.length+1)).map(u=>u.id):[])
    const eta=u=>Math.max(0,M.distance(u,goal)-range.get(u).reach)/Math.max(1,range.get(u).mp)
    const team=line.filter(u=>available(u)&&u.hp>.45*range.get(u).hp&&!escort.has(u.id))
      .sort((a,b)=>eta(a)-eta(b)).slice(0,8)
    for(const u of team){
      if(!u.mp||moved.has(u.id))continue
      moved.add(u.id)
      const a=approach(M,v,c,u,goal,0,0)
      if(a)return a
    }
    const worth=team.filter(u=>moved.has(u.id)&&range.get(u).mp-u.mp>=3)
    if(!used&&worth.length>=3){
      const wind=M.usable(s,chief,'tailwind')
      const a=wind?M.v11Orders.item(chief,'tailwind'):M.v11Orders.craft(s,'tailwind',8)
      if(a&&allow(a)){
        if(wind){used=true;moved.clear()}
        return a
      }
    }
  }
  return {next(v=live){
    if(!driver&&count++<32){
      const action=choose(v)
      if(action){
        ctx.notify({round,stage:'pivot-'+kind,action})
        return action
      }
    }
    driver??=ctx.fallback(v)
    return driver.next(v)
  }}
}
// The classifier is called exactly once, from a public view, with no map,
// game, seed, physical seat or future scores. The logger has no return path.
export function pivot(M,ctx,intent,decide,log,route='staged'){
  const {watch,inspect}=tracker(M,intent)
  const original=route==='staged'?staged(masked(M),ctx,intent,'both'):rotate(M,ctx,intent,route,[],true)
  let choice,state
  const base=live=>choice&&choice!=='stay'&&live.round<state.round+4?
    follow(M,ctx,live,state,choice):original(live)
  const start=finish(M,ctx,base,t=>log.salvo.push(t))
  return live=>{
    if(live.gold.length<3||M.mapOf(live).rules.victory!=='leaders'){
      return M.mapOf(live).rules.victory==='leaders'?start(live):original(live)
    }
    if(!choice){
      state=inspect(live)
      if(state){
        choice=decide(state)
        if(!responses.includes(choice))throw Error('Unknown continuation')
        log.decision={state,choice}
      }
    }
    const driver=start(live)
    return choice?driver:withWatch(watch,driver,live)
  }
}

// Public, same-turn search. Units are never assigned a destination twice.
// Every deeper move is generated on a board with the earlier actors in place.
import {place,landings} from './mistvale-evolution-contact-field.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {replies} from './mistvale-evolution-crossfire-policy.mjs'

const present=u=>u&&u.hp>0&&!u.z&&!u.guard&&!u.transport
const byId=(s,id)=>s.units.find(u=>u.id===id)
const square=p=>p.x+'/'+p.y
const cmp=(a,b)=>b.score-a.score
const weight=u=>u.type==='leader'?75:u.hero?21:14
const coord=p=>({x:p.x,y:p.y,z:0})
const frontUnit=(M,u)=>['line','armor'].includes(M.formation(u))
// Conditional mean HP of surviving non-reviving units. ExchangeOdds caps
// lethal damage at HP. Rounding keeps subsequent preview states integral.
export function remaining(hp,damage,fatal){
  return Math.min(hp,Math.max(1,Math.round((hp-damage)/Math.max(1e-9,1-fatal))))
}
export function branches(M,v,q){
  const {id,target,p,odds:o}=q
  const moved=place(v,id,p)
  const a=byId(moved,id),b=byId(moved,target)
  const mine=remaining(a.hp,o.taken,o.loss+o.revive)
  const theirs=remaining(b.hp,o.dealt,o.kill+o.enemyRevive)
  const result=[]
  const update=(u,hp,spent,revived)=>{
    const t={...u,hp}
    if(spent){t.acted=true;t.mp=0}
    if(revived){
      delete t.gear
      t.hp=Math.ceil(M.stats(t).hp/2)
    }
    return t
  }
  for(const [event,prob] of [['kill',o.kill],['loss',o.loss],['save',o.revive],['feather',o.enemyRevive],
    ['live',1-o.kill-o.loss-o.revive-o.enemyRevive]]){
    if(prob<=1e-10)continue
    const rout=event==='kill'&&b.type==='leader'&&M.mapOf(v).rules.victory==='leaders'
    const units=[]
    for(const u of moved.units){
      if(rout&&u.side===b.side||event==='kill'&&u.id===target||event==='loss'&&u.id===id)continue
      if(u.id===id)units.push(update(u,mine,true,event==='save'))
      else if(u.id===target)units.push(update(u,theirs,false,event==='feather'))
      else units.push(u)
    }
    result.push({event,prob,state:{...moved,units}})
  }
  return result.sort((a,b)=>b.prob-a.prob)
}
export function shortlist(rows,limit){
  const sorted=rows.slice().sort(cmp),out=[],actors=new Set(),victims=new Set()
  for(const t of sorted){
    if(actors.has(t.id)&&victims.has(t.target))continue
    actors.add(t.id);victims.add(t.target)
    out.push(t)
    if(out.length===limit)return out
  }
  for(const t of sorted){
    if(out.includes(t))continue
    out.push(t)
    if(out.length===limit)break
  }
  return out
}
function localGroup(M,s,anchor,field){
  const targets=s.units.filter(u=>u.side&&present(u)&&field.safe(u))
  const own=s.units.filter(u=>!u.side&&present(u)&&field.safe(u))
  const chief=own.find(t=>t.type==='leader')
  if(!chief||!anchor)return null
  const focus=[anchor.id,chief.id]
  const danger=replies(M,s,[...new Set(focus)],field)
  const ids=new Map(danger.map(t=>[t.id,t.value]))
  const foes=targets.filter(t=>ids.has(t.id)||M.distance(t,anchor)<=5)
  const rank=t=>(ids.get(t.id)??0)+(t.type==='leader'?60:0)+8/(t.hp+1)
  foes.sort((a,b)=>rank(b)-rank(a))
  const priority=foes.slice(0,5)
  const fighters=own.filter(u=>!u.acted&&u.type!=='leader'&&u.id!==anchor.id).map(u=>{
    const stats=M.stats(u),near=priority.filter(t=>M.distance(t,u)<=u.mp+stats.reach)
    const score=near.length+.1*stats.reach-.15*M.distance(anchor,u)+.015*u.hp
    return {u,score,n:near.length}
  }).filter(t=>t.n).sort(cmp).slice(0,7).map(t=>t.u.id)
  if(!fighters.length||!priority.length)return null
  return {fighters,goals:priority.map(t=>t.id),danger:ids,focus:[...new Set(focus)],field,
    approach:danger.slice(0,3),initial:danger[0]?.value??0}
}
function shots(M,s,g,root){
  const goals=g.goals.map(id=>byId(s,id)).filter(present),list=[]
  for(const id of g.fighters){
    const a=byId(s,id)
    if(!present(a)||a.acted)continue
    const stats=M.stats(a)
    const victims=goals.filter(t=>M.distance(a,t)<=a.mp+stats.reach)
    if(!victims.length)continue
    const cells=landings(M,s,id,{root}).filter(p=>!p.z&&!p.special&&g.field.safe(p))
    const at=new Map()
    for(const b of victims){
      const viable=[]
      for(const p of cells){
        const d=M.distance(p,b)
        if(d>stats.reach||!M.sight(s,p,b,g.field.tiles))continue
        const guard=frontUnit(M,a)&&g.approach.some(t=>t.physical&&M.canScreen(t,byId(s,t.target),{...a,...coord(p)}))
        const terrain=M.groundPower(a,g.field.tiles[p.y][p.x])
        const rank=.09*terrain+.55*d-.14*p.cost+2*guard+.55*p.hold
        viable.push({p,score:rank,guard,terrain})
      }
      const top=viable.sort(cmp).slice(0,root?3:2)
      const hold=viable.find(t=>t.p.hold)
      if(hold&&!top.includes(hold))top.push(hold)
      let best
      for(const {p,guard,terrain} of top){
        if(!at.has(p))at.set(p,p.hold?s:place(s,id,p))
        const v=at.get(p),u=byId(v,id)
        for(const weapon of stats.attacks.keys()){
          const desc=M.preview(v,id,b.id,weapon)
          if(!desc)continue
          const odds=M.exchangeOdds(u,b,desc)
          if(odds.loss>.33&&b.type!=='leader')continue
          const raw=odds.dealt+odds.kill*weight(b)-.85*(odds.taken+odds.loss*weight(a))
          const gain=raw+2.5*guard+.045*terrain-.15*p.cost-2
          const score=gain+.4*odds.kill*(g.danger.get(b.id)??0)
          if(gain>0&&(!best||score>best.score))best={id,target:b.id,weapon,p,odds,score,gain,guard,terrain}
        }
      }
      if(best)list.push(best)
    }
  }
  return list
}
const action=t=>({id:t.id,target:t.target,weapon:t.weapon,move:t.p.hold?null:{kind:'move',id:t.id,...coord(t.p)},
  attack:{kind:'attack',id:t.id,target:t.target,attack:t.weapon},gain:t.gain,kill:t.odds.kill,loss:t.odds.loss,guard:t.guard})
// Compare the value of the best remaining team after resolving each lethal
// outcome. Keep the most likely path for inspection. On the real board the
// next decision is recomputed, including newly revealed and vacated cells.
function evaluate(M,s,g,t,depth,stats){
  stats.expanded++
  const branchesHere=branches(M,s,t)
  const lines=[]
  let score=t.gain,down=0
  for(const {event,prob,state} of branchesHere){
    const killed=event==='kill'?(g.danger.get(t.target)??0):0
    let best
    if(depth>1&&prob>=.035){
      const pool=shots(M,state,g,false)
      for(const candidate of shortlist(pool,depth===3?3:2)){
        const q=evaluate(M,state,g,candidate,depth-1,stats)
        if(!best||q.score>best.score)best=q
      }
    }
    score+=prob*(.32*killed+.93*(best?.score??0))
    down+=prob*(killed+(best?.down??0))
    lines.push({event,prob,state:best?.state??state,line:[action(t),...(best?.line??[])]})
  }
  const modal=lines[0]
  return {score,down,state:modal.state,line:modal.line,
    branches:lines.map(({event,prob,line})=>({event,prob,next:line[1]?.id??null,aim:line[1]?.target??null}))}
}
export function plan(M,live,anchorId,depth=3){
  if(!Number.isInteger(depth)||depth<1||depth>3)throw Error('Expected one to three allied actions')
  const s=M.v4Visible(live),anchor=byId(s,anchorId)
  if(!present(anchor)||anchor.side)return null
  const g=localGroup(M,s,anchor,publicField(M,s))
  if(!g)return null
  const pool=shots(M,s,g,true),stats={expanded:0}
  const selected=shortlist(pool,6)
  if(!selected.length)return null
  const variants=selected.map(t=>evaluate(M,s,g,t,depth,stats))
  // A counter may target another shooter or our leader. Recompute the
  // strongest visible ordinary reply on each modal board, including guards.
  const options=variants.map(({state,...v})=>{
    const defended=[...new Set([...g.focus,...v.line.map(t=>t.id)])]
    const counter=replies(M,state,defended,g.field)
    const risk=counter[0]?.value??0
    const multi=(counter[1]?.value??0)*.25
    const score=v.score-.43*(risk+multi)
    return {...v,score,risk,other:multi,reply:counter[0]??null}
  }).sort(cmp)
  const best=options[0],greedy=selected[0]
  const distinct=(r,k)=>new Set(r.map(t=>t[k])).size
  return {round:s.round,players:s.gold.length,depth,anchor:anchor.id,role:M.formation(anchor),hp:anchor.hp,
    enemies:g.danger.size,initial:g.initial,choices:pool.length,shooters:distinct(pool,'id'),
    targets:distinct(pool,'target'),cells:new Set(pool.map(t=>square(t.p))).size,
    expanded:stats.expanded,greedy:action(greedy),...best,
    alternative:options[1]?.score??null}
}

// Try a better center (possibly after a regroup) for an already
// affordable Surge. No opponent policy, command queue or roll is read.
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {assign,publicField} from './mistvale-evolution-detach-lanes.mjs'

const coord=p=>({x:p.x,y:p.y,z:0})
const move=(id,p)=>({kind:'move',id,...coord(p)})
const ready=u=>!u.side&&!u.z&&!u.guard&&!u.transport&&!u.acted&&u.hp>0&&u.type!=='leader'
const seen=(field,t)=>t.side&&t.hp>0&&!t.z&&field.safe(t)
const price=t=>t.type==='leader'?62:t.hero?21:13
const rank=(a,b)=>b.value-a.value
const group=(M,s,id)=>M.recipients(s,id,'charge').map(t=>t.id)
const key=ids=>ids.slice().sort((a,b)=>a-b).join('/')
function shots(M,s,field,unit,targets,root,boost){
  const {id}=unit,stats=M.stats(unit)
  const near=targets.filter(t=>M.distance(unit,t)<=unit.mp+stats.reach)
  if(!near.length)return []
  const cells=landings(M,s,id,{root}).filter(p=>!p.special&&field.safe(p))
  const list=[]
  for(const t of near){
    const finds=[]
    for(const p of cells){
      const d=M.distance(t,p)
      if(d>stats.reach||!M.sight(s,p,t,field.tiles))continue
      const terrain=M.groundPower(unit,field.tiles[p.y][p.x])
      finds.push({p,terrain,value:.07*terrain+.6*d-.13*p.cost+.5*p.hold})
    }
    for(const {p,terrain} of finds.sort(rank).slice(0,3)){
      const q=p.hold?s:place(s,id,p)
      const actor=q.units.find(u=>u.id===id)
      const boosted={...actor,order:'charge'}
      const next=boost?{...q,units:q.units.map(u=>u===actor?boosted:u)}:q
      for(const [attack,w] of stats.attacks.entries()){
        if(M.distance(p,t)>w.reach)continue
        const preview=M.preview(q,id,t.id,attack)
        if(!preview)continue
        const odds=M.exchangeOdds(actor,t,preview)
        const alt=boost?M.exchangeOdds(boosted,t,M.preview(next,id,t.id,attack)):odds
        const score=o=>o.dealt+price(t)*o.kill-.8*o.taken-price(unit)*o.loss+.035*terrain-.14*p.cost
        const plain=score(odds),value=score(alt)
        if(value<=1||alt.loss>.35&&t.type!=='leader')continue
        list.push({id,cell:p.x+'/'+p.y,p,attack,target:t.id,leader:t.type==='leader',
          hp:t.hp,plain,value,dealt:alt.dealt,kill:alt.kill,loss:alt.loss,
          unbuffed:{dealt:odds.dealt,kill:odds.kill,loss:odds.loss}})
      }
    }
  }
  return list
}

// Two legal attacks can each look lethal in isolation. Discount a later
// strike by survival of its target and the remaining expected HP budget.
export function allocate(edges,ids){
  const members=new Set(ids)
  const shots=assign(edges.map(e=>members.has(e.id)?e:{...e,...e.unbuffed,value:e.plain})).sort(rank)
  const alive=new Map(),picks=[]
  let score=0
  for(const e of shots){
    const {target,hp}=e
    const state=alive.get(target)??{survival:1,hp}
    const scale=Math.min(state.survival,state.hp/Math.max(.01,e.dealt))
    score+=scale*e.value
    if(members.has(e.id)&&scale>=.35&&e.value>e.plain+.2)
      picks.push({id:e.id,target,leader:e.leader,extra:scale*(e.value-e.plain),risk:e.loss})
    state.survival*=1-e.kill
    state.hp=Math.max(0,state.hp-e.dealt*scale)
    alive.set(target,state)
  }
  return {ids,score,picks}
}
export function propose(M,v,original){
  if(original?.kind!=='order'||original.order!=='charge')return null
  const s=M.v4Visible(v),bank=s.commands?.[0]
  if(!bank||bank.used||bank.points<M.commandTypes.charge.cost)return null
  const field=publicField(M,s),targets=s.units.filter(t=>seen(field,t))
  const fighters=s.units.filter(u=>ready(u)&&field.safe(u)&&
    targets.some(t=>M.distance(u,t)<=u.mp+M.stats(u).reach))
  if(fighters.length<2)return null
  const old=group(M,s,original.id)
  if(!old.length)return null
  const graph=(q,root)=>fighters.flatMap(t=>shots(M,q,field,q.units.find(u=>u.id===t.id),targets,root,true))
  const edges=graph(s,true),before=allocate(edges,old)
  const candidates=[],formations=new Set([key(old)])
  function check(id,ids,list,movement,cost){
    const q=allocate(list,ids)
    const gain=q.score-before.score-.22*cost
    if(q.picks.length<2||gain<1.2||movement&&!q.picks.some(t=>t.id===movement.id))return
    // Never lose a plausible leader shot just to include a third fighter.
    if(before.picks.some(t=>t.leader)&&!q.picks.some(t=>t.leader))return
    candidates.push({...q,id,move:movement,value:gain})
  }
  for(const u of s.units){
    if(u.side||!field.safe(u))continue
    const ids=group(M,s,u.id),k=key(ids)
    if(formations.has(k)||fighters.filter(t=>ids.includes(t.id)).length<2)continue
    formations.add(k)
    check(u.id,ids,edges,null,0)
  }
  // Cheap reach and formation bounds precede the more expensive recomputation
  // of actual movement, firing cells, equipment, terrain, counters and statuses.
  const options=[]
  for(const u of fighters){
    const stats=M.stats(u)
    for(const p of landings(M,s,u.id,{root:true})){
      if(p.hold||p.special||!field.safe(p))continue
      const near=targets.filter(t=>M.distance(p,t)<=u.mp-p.cost+stats.reach)
      if(!near.length)continue
      const friends=fighters.filter(t=>t.id!==u.id&&M.distance(p,t)<=1)
      if(!friends.length)continue
      const k=key([u.id,...friends.map(t=>t.id)])
      const here=near.some(t=>M.distance(t,p)<=stats.reach)
      const value=friends.length+.45*here-.1*p.cost+.025*M.groundPower(u,field.tiles[p.y][p.x])
      options.push({id:u.id,p,k,value})
    }
  }
  const tried=new Set()
  for(const {id,p,k} of options.sort(rank)){
    if(tried.has(k))continue
    tried.add(k)
    const q=place(s,id,p),ids=group(M,q,id)
    check(id,ids,graph(q,false),move(id,p),p.cost)
    if(tried.size===5)break
  }
  const best=candidates.sort(rank)[0]
  return best?{before,best,alternatives:candidates.length}:null
}

// Actual recipients may have moved or died since the initial proposal.
// Re-price every possible shot after the previous combat, including revives.
export function follow(M,v){
  const s=M.v4Visible(v),field=publicField(M,s),targets=s.units.filter(t=>seen(field,t))
  const edges=s.units.filter(u=>ready(u)&&u.order==='charge'&&field.safe(u))
    .flatMap(u=>shots(M,s,field,u,targets,true,false))
  const best=assign(edges).sort(rank)[0]
  if(!best)return null
  const {id,target,attack,p}=best
  return {move:p.hold?null:move(id,p),attack:{kind:'attack',id,target,attack}}
}

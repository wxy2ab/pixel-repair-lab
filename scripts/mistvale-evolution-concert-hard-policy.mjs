// A marching order affects the center and adjacent units only at the
// instant it is issued. Stage shooters who cannot fire now before
// spending the order. Check their actual options again after the refill.
import {shots,actions} from './mistvale-evolution-sequence-volley.mjs'
const active=t=>t.hp>0&&!t.z&&!t.guard&&!t.transport
export function target(M,v){
  const s=M.v4Visible(v)
  const goals=s.units.filter(t=>t.side>0&&active(t)&&t.type==='leader'&&(!s.fog||M.explored(s,t)))
  const ranked=goals.map(t=>({t,n:shots(M,v,t.id)?.best.length??0}))
  return ranked.sort((a,b)=>b.n-a.n||a.t.hp-b.t.hp)[0]?.t
}
const same=(p,q)=>p.x===q.x&&p.y===q.y
export function pairPlans(M,sites){
  const pairs=[]
  for(const a of sites){
    const tail=sites.filter(b=>b.move.id!==a.move.id&&!same(a.move,b.move)&&M.distance(a.move,b.move)<=1)
    for(const b of tail)pairs.push({moves:[a.move,b.move],score:a.score+b.score})
  }
  const order=(a,b)=>b.score-a.score||a.moves[0].id-b.moves[0].id
  return [...pairs.sort(order),...sites.map(t=>({moves:[t.move],score:t.score})).sort(order)]
}
export function deployments(M,v,goal){
  const s=M.v4Visible(v),pool=s.commands?.[0],d=M.distance
  const lord=s.units.find(t=>t.id===goal&&t.side>0&&active(t)&&(!s.fog||M.explored(s,t)))
  if(!lord||!pool||pool.used||pool.points<M.commandTypes.march.cost)return []
  const ready=new Set((shots(M,v,goal)?.best??[]).map(t=>t.u.id))
  const sites=[]
  for(const u of s.units){
    if(u.side||!active(u)||u.acted||!u.mp||ready.has(u.id)||u.type==='leader')continue
    const r=M.stats(u)
    if(d(u,lord)>r.reach+u.mp+3)continue
    const opts=[]
    for(const p of M.moves(v,u.id,true)){
      if(!p.cost||p.z||p.cost>u.mp||s.fog&&!M.explored(s,p)||M.wildAt?.(s,p)||M.defensePreview?.(s,u,p)?.failed)continue
      const gap=d(p,lord)-r.reach,mp=Math.min(r.mp,u.mp-p.cost+3)
      if(gap>mp)continue
      opts.push({move:{kind:'move',id:u.id,x:p.x,y:p.y,z:0},
        score:5*(mp-gap)-gap+.01*Math.max(...r.attacks.map(w=>w.damage*w.strikes))})
    }
    sites.push(...opts.sort((a,b)=>b.score-a.score).slice(0,6))
  }
  return pairPlans(M,sites)
}
export function timetable(M,v,line){
  const [first,...later]=line
  return later.every(a=>M.distance(a,first)<=1)&&M.recipients(M.v4Visible(v),first.id,'march').length?
    {kind:'order',order:'march',id:first.id}:undefined
}
// This interpreter also drives the complete games. A local leaf selects
// position and shot ranks only, never an engine state or archived command.
export function encounter(M,v,choice){
  const goal=target(M,v)?.id
  const moves=goal?deployments(M,v,goal)[choice.pick]?.moves:null
  if(!moves?.length)return ()=>null
  let i=0,n=0,pending
  return live=>{
    if(i<moves.length){
      const a=moves[i++]
      if(M.moves(live,a.id,true).some(p=>same(a,p)&&!p.z))return {a,reason:'gather',goal}
      return null
    }
    if(i===moves.length){
      i++
      const a=timetable(M,live,moves)
      if(a)return {a,reason:'march',goal}
    }
    if(pending){
      const a=pending
      pending=null
      if(M.preview(M.v4Visible(live),a.id,a.target,a.attack))return {a,reason:'confirm',goal}
    }
    const q=shots(M,live,goal),rank=choice.ranks[n++]??0
    if(!q?.best.length||n>12)return null
    const row=q.best[rank]??q.best[0]
    const [a,b]=actions(row,goal)
    pending=b
    return {a,reason:'attack-plan',rank,goal,hp:q.hp,options:q.best.length}
  }
}

// Compare two identical opening orders with and without a third caster.
// A plan is computed on a real turn opening, before any of its moves.
// Only advance towards a public start or a currently visible objective.
import {role} from './mistvale-evolution-fork-formation.mjs'

const square=p=>({x:p.x,y:p.y,z:p.z??0})
const same=(p,q)=>p.x===q.x&&p.y===q.y&&(p.z??0)===(q.z??0)
export function push(M,live){
  const s=M.v4Visible(live)
  const ready={front:[],bow:[],magic:[]}
  for(const u of s.units){
    if(u.side||u.guard||u.acted||!u.mp||u.hp<=0||u.type==='leader')continue
    const k=role(M,u)
    if(k)ready[k].push(u)
  }
  if(Object.values(ready).some(t=>!t.length)||!s.units.some(u=>!u.side&&u.type==='leader'))return null
  const {chief,ranked,foes,threats}=M.v7Context(s)
  const front=ranked.find(t=>t.goal)
  if(!chief||!front||threats.length)return null
  const orders=[],goal=square(front.goal),d=M.distance
  for(const [k,units] of Object.entries(ready)){
    const leader=orders[0]?.action
    let best=-Infinity,next
    for(const u of units){
      const r=M.stats(u),start=d(u,goal)
      if(leader&&d(u,leader)>r.mp+4)continue
      for(const p of M.moves(live,u.id,false)){
        if(s.fog&&!M.explored(s,p)||M.wildAt?.(s,p)||M.defensePreview?.(s,u,p))continue
        const remaining=d(p,goal),progress=start-remaining
        if(progress<=0||orders.some(t=>same(t.action,p)))continue
        const separation=leader?d(p,leader):0
        if(leader&&(separation>3||remaining<d(leader,goal)))continue
        const exposed=foes.filter(v=>d(p,v)<=M.stats(v).reach).length
        const cover=M.terrainInfo(s,p.x,p.y,u,0,r).defense
        const screen=['armor','line'].includes(M.formation(u))
        const value=progress-.4*remaining+.012*cover-exposed*(leader?1.3:.6)-.4*separation+
          (k==='front'&&screen?5:0)+(k==='magic'&&!r.heal?2:0)
        if(value>best){
          best=value
          next={role:k,type:u.type,screen,healer:!!r.heal,from:square(u),action:{kind:'move',id:u.id,...square(p)},progress}
        }
      }
    }
    if(!next)return null
    orders.push(next)
  }
  return {goal,orders,features:{visible:+!!front.lord,near:front.near,guarded:front.guarded,
    ready:Object.fromEntries(Object.entries(ready).map(([k,v])=>[k,v.length]))}}
}

// Earlier movement can reveal a new obstacle, so re-check each remaining
// order. On interruption resume normal play and retain the trial.
export function allowed(M,live,action){
  const s=M.v4Visible(live)
  const u=s.units.find(t=>t.id===action.id&&!t.side)
  return !!u&&!u.acted&&!u.guard&&u.hp>0&&!!u.mp&&
    M.moves(live,u.id,false).some(p=>same(p,action))
}

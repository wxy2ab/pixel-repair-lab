// One public activation only. Count a conservative set of simultaneous
// options, not all pairs in a dense melee as independent attacks.
import {reachable} from './mistvale-evolution-inlet-shoal-reach.mjs'
const sum=(a,f)=>a.reduce((s,t)=>s+Number(f(t)),0)
const best=(a,f)=>a.reduce((m,t)=>Math.max(m,f(t)),0)
const shield=r=>r==='armor'||r==='line'
export function distinct(candidates){
  const troops=new Set(),cells=new Set(),out=[]
  for(const p of [...candidates].sort((a,b)=>b.score-a.score)){
    const cell=p.x+','+p.y
    if(p.score<=0||troops.has(p.id)||cells.has(cell))continue
    troops.add(p.id);cells.add(cell);out.push(p)
  }
  return out
}
function line(options,foes,lord){
  const picks=distinct(options),targets=new Map()
  for(const p of options)if(p.score>0){
    if(!targets.has(p.target))targets.set(p.target,[])
    targets.get(p.target).push(p)
  }
  const groups=[...targets.values()].map(distinct)
  return {attackers:picks.length,targets:groups.length,focus:best(groups,g=>g.length),
    total:sum(picks,p=>p.score),safest:sum(picks,p=>p.loss<.05),loss:sum(picks,p=>p.loss),
    risk:best(picks,p=>p.loss),kills:sum(picks,p=>p.kill),ranged:sum(picks,p=>p.reach>=2),
    againstChief:best(groups,g=>foes.get(g[0].target)?.type==='leader'?sum(g,p=>p.score):0),
    byChief:best(picks,p=>p.id===lord.id?p.score:0),
    away:sum(picks,p=>p.move),quality:best(picks,p=>p.score)}
}
const prefix=(k,obj)=>Object.fromEntries(Object.entries(obj).map(([f,n])=>[k+'_'+f,n]))
export function encode(M,v,contact){
  if(!contact)return null
  const s=M.v4Visible(v),active=t=>t.hp>0&&!t.guard&&!t.transport&&!t.z
  const own=s.units.filter(t=>!t.side&&active(t))
  const foes=s.units.filter(t=>t.side&&active(t)&&(!s.fog||M.explored(s,t)))
  const byId=new Map(foes.map(t=>[t.id,t])),lord=own.find(t=>t.type==='leader')
  const {fixed,mobile}=reachable(M,v),d=M.distance
  const a=line(fixed,byId,lord),b=line(mobile,byId,lord)
  const movers=distinct(mobile).filter(t=>t.move)
  const canThreaten=(u,p)=>{const r=M.stats(u);return d(u,p)<=r.mp+r.reach}
  const pressure=p=>sum(foes,u=>canThreaten(u,p))
  const front=own.filter(t=>shield(M.formation(t))),healers=own.filter(t=>M.stats(t).heal>0)
  const support=(units,p)=>units.some(t=>t.id!==p.id&&d(t,p)<=2)
  const risk=p=>pressure({x:p.x,y:p.y,z:0})
  const riskNow=foes.filter(t=>canThreaten(t,lord))
  const exposed=own.filter(u=>u!==lord&&pressure(u)>0)
  const safe=p=>support(front,p)&&risk(p)<=3
  const terrain=M.mapOf(s),tiles=(terrain.layers?.[0]??terrain).tiles
  const hostileGroups=[...new Set(foes.map(t=>t.side))].map(k=>foes.filter(t=>t.side===k))
  const sight=(teams,t)=>teams.some(u=>u.side!==t.side&&canThreaten(u,t))
  const out={...prefix('hold',a),...prefix('go',b),
    extra:b.attackers-a.attackers,improve:b.total-a.total,concentrate:b.focus-a.focus,
    threatened:exposed.length,uncovered:sum(exposed,u=>!support(front,u)),
    leaderThreat:best(riskNow,u=>M.stats(u).reach),surround:new Set(riskNow.map(t=>t.side)).size,
    strong:best(hostileGroups,t=>t.length),distracted:sum(foes,t=>sight(foes,t)),
    heals:sum(exposed,t=>support(healers,t)),flank:sum(movers,t=>!support(front,t)),
    screen:sum(movers,safe),aid:sum(movers,p=>support(healers,p)),
    ambitious:best(movers,risk),cover:sum(movers,t=>'fhck'.includes(tiles[t.y][t.x])),
    near:sum(movers,t=>d(t,lord)<=3),reserve:sum(own,u=>!u.acted&&u.mp>0)-b.attackers}
  for(const k of ['focus','paired','early']){
    const cmd=contact.proposals[k],target=byId.get(cmd?.target)
    const h=mobile.filter(t=>t.target===target?.id&&t.score>0)
    const fields={boost:+(cmd?.kind==='order'),strike:+(cmd?.kind==='attack'),
      urgent:+(!!target&&canThreaten(target,lord)),lord:+(target?.type==='leader'),
      friends:target?sum(foes,t=>t.side===target.side&&t.id!==target.id&&d(t,target)<=2):0,
      alternative:best(h,t=>t.move?t.score:0),volume:distinct(h).length}
    Object.assign(out,prefix(k,fields))
  }
  for(const [k,value] of Object.entries(out)){
    if(!Number.isFinite(value))throw Error('Incomplete public contact field '+k)
    out[k]=+value.toFixed(5)
  }
  return out
}

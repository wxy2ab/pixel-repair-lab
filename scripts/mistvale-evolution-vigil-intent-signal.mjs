// End-of-turn observer. Retain only what was visible at the previous
// own end. IDs associate observations but never enter model features.
import {board} from './mistvale-evolution-vigil-cycle-model.mjs'

const sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0)
const n=(xs,p)=>xs.filter(p).length
const point=u=>({id:u.id,side:u.side,x:u.x,y:u.y,z:u.z??0,hp:u.hp})
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const rounded=v=>Math.round(v*10000)/10000
const fields=(rows,fn)=>Object.fromEntries(rows.map(([k,v])=>[k,fn(v)]))

export function motion(d,current,previous){
  const {lord,own,foes}=current
  const prior=previous?.seat===current.seat&&previous?.round+1===current.round&&
    previous?.lord.id===lord.id?previous:null
  const friend=new Map(own.map(v=>[v.id,v]))
  const before=new Map(prior?.foes.map(v=>[v.id,v]))
  let hpLoss=0,ownMissing=0,ownHurt=0
  for(const u of prior?.own??[]){
    const v=friend.get(u.id)
    if(!v)ownMissing++
    else if(v.hp<u.hp){hpLoss+=u.hp-v.hp;ownHurt++}
  }
  const changes=[]
  for(const v of foes){
    const u=before.get(v.id)
    if(!u||v.side!==u.side||(v.z??0)!==(u.z??0))continue
    // Hold the old lord position fixed. A friendly retreat alone must
    // not count as hostile movement away from the lord.
    const toward=d(u,prior.lord)-d(v,prior.lord)
    changes.push({toward,side:v.side,hurt:Math.max(0,u.hp-v.hp),gap:d(v,lord)})
  }
  const incoming=changes.filter(t=>t.toward>0)
  const fresh=prior?foes.filter(v=>!before.has(v.id)):[]
  return {
    prev:+!!prior,ownMissing,ownHurt,hpLoss,netLordLoss:prior?prior.lord.hp-lord.hp:0,
    ownMotion:prior?d(prior.lord,lord):0,tracked:changes.length,incoming:incoming.length,
    approachingSides:new Set(incoming.map(t=>t.side)).size,
    mostProgress:Math.max(0,...incoming.map(t=>t.toward)),closingNear:n(incoming,t=>t.gap<=8),
    hostileAdvance:sum(changes,t=>t.toward),hostileHurt:sum(changes,t=>t.hurt),
    newlySeen:fresh.length,newClose:n(fresh,t=>d(t,lord)<=9),noLongerSeen:before.size-changes.length
  }
}

export function observe(M,live,previous=null){
  const f=board(M,live)
  if(!f)return null
  const {s,d,lord,allies,foes,sources}=f
  const own=[lord,...allies],hp=lord.hp,rank=M.stats(lord)
  const history={round:live.round,seat:live.seat,lord:point(lord),own:own.map(point),foes:foes.map(point)}
  const signals=motion(d,history,previous)
  const g=sources.map(t=>{
    const gap=d(t.u,lord),speed=Math.max(1,t.mp)
    const turns=t.mp?(gap-t.reach)/speed:gap<=t.reach?0:10
    const nearest=Math.min(...own.map(v=>d(t.u,v)))
    const frontier=t.mp?(nearest-t.reach)/speed:nearest<=t.reach?0:10
    return {...t,gap,turns,frontier}
  })
  const close=g.filter(t=>t.turns<=1),mobilized=g.filter(t=>t.turns<=2)
  const threatened=own.map(u=>{
    let count=0,urgent=0
    for(const t of g){
      const left=d(t.u,u)-t.reach
      if(left<=t.mp)count++
      if(left<=0)urgent++
    }
    return {count,urgent,hp:u.hp,frail:u.hp<M.stats(u).hp*.55}
  })
  const adjacent=allies.filter(u=>d(lord,u)===1)
  const r=f.estimate(lord)
  const x={
    round:history.round,leaders:+f.leaders,fog:+!!s.fog,parties:s.gold.length,
    hp,health:hp/rank.hp,ward:+(lord.order==='ward'),tonic:+!!lord.tonic,
    evasion:f.tile(lord)==='w'?0:M.evasion(s,lord),keep:+(f.tile(lord)==='k'),
    friendly:own.length,ownHP:sum(own,u=>u.hp),adjacent:adjacent.length,
    guards:n(adjacent,u=>['line','armor'].includes(M.formation(u))),
    nearby:n(allies,u=>d(lord,u)<=4),visible:g.length,foeHP:sum(foes,u=>u.hp),
    rivals:new Set(foes.map(t=>t.side)).size,minGap:Math.min(35,...g.map(t=>t.gap)),
    steps:Math.min(9,...g.map(t=>t.turns)),front:Math.min(9,...g.map(t=>t.frontier)),
    inRange:n(g,t=>t.turns<=0),oneMove:close.length,twoMoves:mobilized.length,
    nearSides:new Set(close.map(t=>t.side)).size,mobileSides:new Set(mobilized.map(t=>t.side)).size,
    shrine:n(g,t=>t.level>=3),horn:n(g,t=>t.level>=4),
    nearbyHP:sum(mobilized,t=>t.u.hp),casters:n(mobilized,t=>t.spells.length||t.rank.attacks.some(a=>a.magic)),
    canReachArmy:n(g,t=>t.frontier<=1),canHitArmy:n(g,t=>t.frontier<=0),
    exposed:n(threatened,t=>t.count>0),exposedNow:n(threatened,t=>t.urgent>0),
    outnumbered:n(threatened,t=>t.count>=3),woundedInRange:n(threatened,t=>t.frail&&t.count>0),
    massRisk:sum(threatened,t=>Math.min(1,9*t.count/t.hp)),
    normal:r.normal/hp,boost:r.boost/hp,peak:r.peak/hp,combined:r.risk/hp,
    magic:r.magic/hp,refills:r.refills,repeat:r.extra,potentialSides:r.sides,possibleHits:r.hits,
    ...signals
  }
  for(const v of Object.values(x))if(!Number.isFinite(v))throw Error('Invalid public feature')
  return {x:fields(Object.entries(x),rounded),history}
}

export const sigmoid=v=>1/(1+Math.exp(-clamp(v,-35,35)))
export function raw(model,x){
  let score=model.base
  for(const tree of model.trees){
    let at=tree
    while(Array.isArray(at))at=x[at[0]]<=at[1]?at[2]:at[3]
    score+=at
  }
  return score
}
export function probability(model,x){
  const {a,b}=model.calibration
  return sigmoid(a*raw(model,x)+b)
}
export function predict(model,x){
  return fields(Object.entries(model.targets),entry=>{
    const p=probability(entry,x)
    return {p,alarm:p>=entry.cut}
  })
}
// Construct once per physical seat and game. Inspect tentative own end
// positions with preview. Call commit once, only for the accepted state.
export function observer(M,model){
  let previous=null
  function scan(v,commit){
    const result=observe(M,v,previous)
    if(!result)return null
    if(commit)previous=result.history
    return {x:result.x,prediction:predict(model,result.x)}
  }
  return {preview:v=>scan(v,false),commit:v=>scan(v,true)}
}

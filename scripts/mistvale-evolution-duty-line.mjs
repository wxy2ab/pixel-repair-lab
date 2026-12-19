// Project the rear member first. The escort needs a legal path on the
// resulting board. A ranged ray through an unknown tile is never assumed.
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {matrix} from './mistvale-evolution-role-matrix.mjs'
import {evaluateMatrix} from './mistvale-evolution-role-moves.mjs'

export function linePlan(M,live,roles,forecast,old=null){
  const s=M.v4Visible(live),d=M.distance,map=M.mapOf(s)
  const tiles=(map.layers?.[0]??map).tiles
  const ids=new Map(roles.map(t=>[t.id,t]))
  const units=s.units.filter(u=>u.hp>0&&!u.guard&&!u.transport&&!(u.z??0))
  const us=units.filter(u=>!u.side&&u.type!=='leader'&&ids.has(u.id))
  const available=u=>!u.acted&&u.mp>0
  const equipped=us.map(u=>({u,r:M.stats(u),job:ids.get(u.id)}))
  const guards=equipped.filter(t=>available(t.u)&&t.job.screen&&t.job.hpRatio>=.58)
  if(!guards.length)return null
  const guns=equipped.filter(t=>t.job.hpRatio>=.42&&t.job.role!=='recover'&&
    (t.r.reach>=2||t.job.role==='burst'))
  if(!guns.length)return null
  const enemies=units.filter(u=>u.side).map(v=>{
    const r=M.stats(v)
    return {v,r,range:Math.max(0,...r.attacks.filter(w=>!w.magic).map(w=>w.reach))}
  })
  const staging=!!forecast
  const zones=forecast?.zones??[]
  const maxZone=zones[0],step=maxZone?.step??1
  const weights=zones.map(t=>Math.max(.02,t.utility))
  const total=weights.reduce((a,b)=>a+b,0)
  const avg=values=>total?values.reduce((a,v,j)=>a+v*weights[j],0)/total:0
  const origin=p=>({x:p.x,y:p.y,z:0})
  const act=(u,p)=>({kind:'move',id:u.id,...origin(p)})
  const ground=(u,p)=>M.groundPower(u,tiles[p.y][p.x])
  const safe=p=>!p.special&&!p.z&&tiles[p.y][p.x]!=='w'
  const ranks=u=>ids.get(u.id)
  const sorted=(items,score)=>items.map(t=>({t,score:score(t)})).sort((a,b)=>b.score-a.score).map(v=>v.t)
  const priority=({u,r,job})=>r.reach+Math.min(40,job.power)*.06+job.hpRatio+
    (['burst','ranged'].includes(job.role)?2:0)+(old?.gun===u.id?3:0)+
    Math.max(0,...enemies.map(({v,r})=>d(u,v)<=r.reach?3:0))
  const options=[]
  const fronts=sorted(guards,({u,job})=>job.hpRatio*3+(old?.guard===u.id?4:0)+
    (job.role==='guard'||job.role==='front'?1:0)).slice(0,4)
  const guardMoves=new Map(),key=p=>p.x+','+p.y
  for(const {u} of fronts){
    const positions=landings(M,s,u.id,{root:true}).filter(t=>!t.hold&&safe(t))
    guardMoves.set(u.id,new Map(positions.map(t=>[key(t),t])))
  }
  const danger=p=>enemies.reduce((n,{v,r})=>{
    const left=d(v,p)-r.reach
    return n+(left<=0?3:left<=r.mp?1:0)
  },0)
  const progress=(p,u,zone,range)=>Math.max(0,d(u,zone.foe)-range)-Math.max(0,d(p,zone.foe)-range)
  for(const gun of sorted(guns,priority).slice(0,5)){
    const {u:a,r,job}=gun
    const already=us.filter(v=>v.id!==a.id&&ranks(v).screen&&d(a,v)===1)
    const reachable=landings(M,s,a.id,{root:true}).filter(p=>p.hold||safe(p))
    const nearby=enemies.filter(({v,r:t})=>d(a,v)<=a.mp+Math.max(t.reach+t.mp,r.reach)+1)
    const priorRisk=danger(a)
    for(const p of reachable){
      if(!available(a)&&!p.hold)continue
      const gunPoint={...a,...origin(p)}
      const shots=nearby.filter(({v})=>!a.acted&&d(p,v)<=r.reach&&d(p,v)>0&&
        r.attacks.some(w=>w.reach>=d(p,v)))
      // After a shot, only the guard may still need to move.
      const threats=nearby.filter(({v,r,range})=>range>=2&&d(p,v)>=2&&d(p,v)<=r.mp+range)
      if(!staging&&!shots.length&&(!p.hold||!threats.length))continue
      const fireRisk=danger(p)
      if(!p.hold&&fireRisk>priorRisk+2&&!shots.length)continue
      for(const q of M.neighbors(p.x,p.y,0)){
        if(q.x<0||q.y<0||q.x>=tiles[0].length||q.y>=tiles.length)continue
        for(const {u:b,job:shield} of fronts){
          if(a.id===b.id)continue
          const dest=guardMoves.get(b.id).get(key(q))
          if(!dest)continue
          const wall={...b,...origin(dest)}
          const screen=v=>M.canScreen(v,gunPoint,wall)
          const covered=threats.filter(({v})=>screen(v)&&
            !already.some(u=>u!==b&&M.canScreen(v,gunPoint,u))&&
            (!p.hold||!M.canScreen(v,a,b)))
          const risks=covered.filter(({v,range})=>d(v,p)<=range)
          const targets=shots.filter(({v})=>screen(v))
          const alignment=zones.map(z=>Number(screen(z.foe)))
          const facing=avg(alignment)
          const pre=staging&&alignment[0]&&!p.hold
          if(!pre&&!targets.length&&!(p.hold&&risks.length))continue
          if(!pre&&!covered.length&&!targets.some(({v,range})=>range>=2&&d(v,p)<=range))continue
          const gains=zones.map(z=>.52*progress(p,a,z,r.reach)+.48*progress(dest,b,z,1))
          const forward=avg(gains),worst=gains.length?Math.min(...gains):0
          if(!targets.length&&!risks.length&&(forward<.75||gains[0]<.5||worst< -3))continue
          const loss=danger(q)-danger(b)
          if(loss>4||loss>2&&!targets.length&&!risks.length)continue
          const home=ground(b,dest),rear=ground(a,p)
          const terrain=home+rear-ground(b,b)-ground(a,a)
          const paired=+(job.partner===b.id||shield.partner===a.id)
          const priorityHit=targets.some(t=>t.v.id===job.target)
          const score=2.4*facing+.75*forward+.25*worst+.046*terrain+
            2.2*risks.length+.7*covered.length+1.1*paired+.8*shield.hpRatio+
            (targets.length?6:0)+2*priorityHit-.75*(fireRisk-priorRisk)-.64*loss+
            (old?.guard===b.id&&old?.gun===a.id?1.5:0)
          if(score<1)continue
          options.push({a,b,p,dest,pre,score,gains,forward,worst,targets:targets.map(t=>t.v.id),
            risks:risks.map(t=>t.v.id),home,rear,terrain,paired,facing,covered:covered.length})
        }
      }
    }
  }
  if(!options.length)return null
  options.sort((a,b)=>b.score-a.score)
  const original=matrix(M,s),base=evaluateMatrix(original).features
  const oldThreat=new Map()
  for(const p of original.pairs)if(p.reverse.potential&&p.b>0)
    oldThreat.set(p.a,(oldThreat.get(p.a)??0)+p.reverse.dealt)
  const seen=new Map()
  let best
  for(const t of options.slice(0,16)){
    const {a,b,p,dest}=t
    const after=p.hold?s:place(s,a.id,p)
    // A previously empty square can now be occupied. Always re-enumerate.
    const code=[a.id,p.x,p.y,b.id].join('/')
    if(!seen.has(code))seen.set(code,landings(M,after,b.id,{root:p.hold}))
    const actual=seen.get(code).find(v=>!v.hold&&safe(v)&&d(v,dest)===0)
    if(!actual)continue
    const both=place(after,b.id,actual),board=matrix(M,both)
    const assessment=evaluateMatrix(board).features
    const delta=assessment.danger-base.danger
    const shots=board.pairs.filter(e=>e.a===a.id&&t.targets.includes(e.b)&&
      e.forward.legal&&e.forward.action.kind==='attack'&&e.forward.net>0&&e.forward.loss<.2)
    const risks=board.pairs.filter(e=>e.a===a.id&&t.risks.includes(e.b)&&e.reverse.potential&&
      e.reverse.attack.screens.includes(b.id))
    const netRisk=board.pairs.filter(e=>e.a===a.id&&e.b>0&&e.reverse.potential)
      .reduce((n,e)=>n+e.reverse.dealt,0)-(oldThreat.get(a.id)??0)
    const bestShot=sorted(shots,e=>e.forward.net+12*e.forward.kill+
      (e.b===ranks(a).target?5:0))[0]
    if(!t.pre&&!bestShot&&!risks.length)continue
    if(!bestShot&&delta>1||delta>6||netRisk>(bestShot?4:0)+1e-5)continue
    const value=t.score+.48*(bestShot?.forward.net??0)+1.7*risks.length-.6*delta-.25*netRisk
    if(best&&value<=best.value)continue
    const actions=[...p.hold?[]:[act(a,p)],act(b,actual)]
    const x={step,score:t.score,merit:value,deltaDanger:delta,deltaToGun:netRisk,
      advance:t.forward,worst:t.worst,facing:t.facing,frontGround:t.home,backGround:t.rear,
      terrainGain:t.terrain,assigned:t.paired,moved:+!p.hold,covered:risks.length,
      near:t.covered,shot:+!!bestShot,damage:bestShot?.forward.net??0,
      promotionLeft:Math.max(0,M.stats(b).xp-(b.xp??0)),choices:options.length}
    best={x,value,gun:a.id,guard:b.id,actions,shot:bestShot?.forward.action??null,
      target:bestShot?.b??risks[0]?.b??null,threats:risks.map(e=>e.b),gains:t.gains,
      goals:zones.map(z=>({side:z.side,own:z.own,foe:z.foe})),rear:origin(p),front:origin(actual)}
  }
  return best??null
}

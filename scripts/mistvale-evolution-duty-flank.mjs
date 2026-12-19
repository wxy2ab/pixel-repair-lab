// A mobile wing and one supporting attacker. Only the current observer's
// legal movement overlay and the explored surface enter the calculation.
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {frontDesign,frontPredict} from './mistvale-evolution-rendezvous-front.mjs'

export function flankPlan(M,live,previous={},prediction=null){
  if(live.phase!=='playing'||live.side)return null
  const s=M.v4Visible(live),map=M.mapOf(s),d=M.distance
  const {w,h,tiles}=map.layers?.[0]??map
  const known=p=>p.x>=0&&p.y>=0&&p.x<w&&p.y<h&&!p.z&&(!s.fog||M.explored(s,p))
  const tile=p=>tiles[p.y][p.x]
  const all=s.units.filter(t=>t.hp>0&&known(t))
  const chief=all.find(u=>!u.side&&u.type==='leader')
  if(!chief)return null
  const units=all.map(u=>{
    const r=M.stats(u)
    const skills=M.abilities(u).map(k=>M.skills[k]).filter(a=>
      a.kind==='attack'&&a.spCost<=M.skillPoints(u))
    const reach=Math.max(r.reach,...skills.map(t=>t.reach))
    const power=Math.max(...r.attacks.map(a=>a.damage*a.strikes),...skills.map(a=>
      M.skillInfo(u,a.id,undefined,s).power))
    const healthy=u.hp/r.hp
    return {u,r,reach,power,healthy,fast:r.mp>=7||!!r.mobility?.fly}
  })
  const enemies=units.filter(t=>t.u.side)
  const active=units.filter(({u})=>!u.side&&u!==chief&&!u.guard&&!u.transport&&!u.acted&&
    !enemies.some(t=>d(t.u,chief)<=t.reach+t.r.mp&&M.canScreen(t.u,chief,u)))
  const ready=active.filter(({r,healthy})=>healthy>=.5&&(!r.heal||r.reach>=3))
  const wing=t=>t.fast&&t.healthy>=.72&&!t.r.heal
  if(active.length<2||!active.some(t=>t.fast&&!t.r.heal))return null
  const sorted=(a,f,n)=>a.map(t=>({t,k:f(t)})).sort((a,b)=>b.k-a.k).slice(0,n).map(row=>row.t)
  const homes=map.rules.victory==='leaders'
  const threats=enemies.filter(t=>d(t.u,chief)<=t.reach+(t.u.guard?0:t.r.mp))
  const aims=[]
  for(const b of enemies){
    const foe=b.u
    if(foe.guard||tile(foe)==='w')continue
    const allies=ready.filter(t=>d(t.u,foe)<=t.u.mp+t.r.reach)
    if(!allies.length||!ready.some(t=>wing(t)&&d(t.u,foe)<=t.u.mp+t.r.reach+4))continue
    const direct=threats.includes(b)
    const pressure=ready.filter(t=>d(t.u,foe)<=b.reach).length
    const exposed=ready.some(t=>d(t.u,foe)<=t.r.reach)
    const risk=threats.some(t=>t.u.side!==foe.side)&&!direct
    const score=(direct?25:0)+(foe.type==='leader'?(homes?34:13):0)-
      (risk?15:0)+.34*Math.min(50,b.power)+1.8*b.reach+Math.min(3,pressure)*3+
      Math.min(4,allies.length)*3+(exposed?4:0)+9*(1-b.healthy)+
      (previous.side===foe.side?3:0)+(previous.target===foe.id?4:0)
    aims.push({foe,score,direct,support:allies.length})
  }
  aims.sort((a,b)=>b.score-a.score)
  // Before contact, the lead unit may scout a predicted approach. It
  // cannot shoot a predicted unit, or rely on unknown terrain for cover.
  const zone=prediction?.zones?.[0]
  if(!aims.length&&!threats.length&&zone&&prediction.chance>=.55&&zone.step>=2)
    aims.push({foe:{...zone.foe,z:0,side:zone.side},score:0,direct:false,support:0,scout:true})
  const legal=(u,p)=>known(p)&&tile(p)!=='w'&&!M.wildAt?.(s,p)&&!M.defensePreview?.(s,u,p)
  const same=(a,b)=>d(a,b)===0
  const routes=new Map()
  function spots(t){
    if(!routes.has(t)){
      const paths=!t.u.mp?[]:M.moves(live,t.u.id,false).filter(p=>p.path?.length&&
        p.cost<=t.u.mp&&p.path.every(q=>legal(t.u,q))&&legal(t.u,p)&&!['v','k'].includes(tile(p)))
      routes.set(t,[{x:t.u.x,y:t.u.y,z:0,cost:0,path:[],hold:true},...paths])
    }
    return routes.get(t)
  }
  // A known ray must be clear even if every unseen hex is a cliff.
  let mask
  function sight(a,b){
    if(!mask)mask=!s.fog?tiles:Array.from({length:h},(_,y)=>
      Array.from({length:w},(_,x)=>known({x,y})?tiles[y][x]:'m'))
    return M.sight(s,a,b,mask)
  }
  const riskCache=new Map()
  function risk(p){
    const key=p.y*w+p.x
    if(riskCache.has(key))return riskCache.get(key)
    let aimed=0,close=0,total=0
    const by=new Map()
    for(const {u,r,power,reach} of enemies){
      const gap=d(p,u)-reach
      if(gap>0&&(u.guard||gap>r.mp))continue
      if(gap<=0)aimed++
      close++
      const damage=power*(gap<=0?.85:gap<=2?.48:.25)
      total+=damage
      by.set(u,damage)
    }
    const result={aimed,close,total,by}
    riskCache.set(key,result)
    return result
  }
  function options(t,aim,isWing){
    const {foe,scout}=aim,{u,r}=t
    const start=d(u,foe),prior=risk(u)
    const options=[]
    for(const p of spots(t)){
      if(tile(p)==='w')continue
      const distance=d(p,foe),progress=start-distance
      const can=!scout&&distance>0&&distance<=r.reach&&sight(p,foe)
      if(!can&&(p.hold||progress<1||!scout&&!isWing))continue
      if(!can&&!scout&&(distance>r.reach+4||distance<3))continue
      if(scout&&distance<2)continue
      const danger=risk(p)
      if(!can&&(danger.aimed||danger.close>1||danger.total>u.hp*.35))continue
      if((can&&danger.aimed>Math.max(2,prior.aimed))||danger.close>Math.max(4,prior.close))continue
      const ground=M.groundPower(u,tile(p))
      const bonus=(tile(p)==='f'?2:0)+.10*ground-.1*p.cost
      const q=bonus+(can?14+.8*distance:progress)+(p.hold?1:0)-.21*danger.total
      options.push({p,danger,progress,can,q,ground})
    }
    const out=[]
    for(const o of sorted(options,a=>a.q,6)){
      const {p,danger,can}=o,unit={...u,x:p.x,y:p.y,z:0}
      let shot=null
      if(can){
        for(const [index,a] of r.attacks.entries()){
          if(d(p,foe)>a.reach)continue
          const f=M.forecast(s,unit,foe,a),odds=M.exchangeOdds(unit,foe,f)
          const gain=odds.dealt-odds.taken+14*odds.kill-25*odds.loss
          if(odds.loss>.09||odds.taken>u.hp*.42||gain<2||gain<=(shot?.gain??0))continue
          shot={index,gain,kill:odds.kill,taken:odds.taken,damage:odds.dealt}
        }
        if(!shot)continue
      }
      const exposure=danger.total-(danger.by.get(foe)??0)*(shot?.kill??0)+(shot?.taken??0)
      if(exposure>u.hp*(isWing?.76:.91))continue
      out.push({...o,shot,unit,t,exposure,value:o.q+(shot?.gain??0)-.15*exposure})
    }
    return out
  }
  // One free adjacent step towards the supporting unit or our original
  // position. A shot consumes movement, so this is an escape lane for the
  // next activation, never an extra move granted after the exchange.
  function exit(a,b,foe){
    const u=a.t.u,dist=d(a.p,b.p),reach=d(a.p,foe)
    for(const q of M.neighbors(a.p.x,a.p.y,0)){
      if(!legal(u,q)||same(q,b.p)||all.some(t=>t!==u&&same(q,t)))continue
      if(d(q,foe)<reach||d(q,b.p)>=dist&&d(q,u)>=d(a.p,u))continue
      const info=M.terrainInfo(s,q.x,q.y,u,0,a.t.r)
      if(info.transit||info.cost>a.t.r.mp||risk(q).aimed>a.danger.aimed)continue
      return q
    }
    return null
  }
  let best
  for(const aim of aims.slice(0,4)){
    const {foe,scout}=aim
    const proximity=t=>Math.max(0,d(t.u,foe)-t.r.reach)
    const runners=sorted(ready.filter(wing),t=>t.u.mp-proximity(t)+t.healthy*2+
      (previous.wing===t.u.id?2:0),3).flatMap(t=>options(t,aim,true))
    if(!runners.length)continue
    const mains=sorted(ready.filter(t=>scout||proximity(t)<=t.u.mp),t=>t.power*.3+
      t.r.reach*2-proximity(t)+(wing(t)?0:3),5).flatMap(t=>options(t,aim,false))
    for(const a of runners)for(const b of mains){
      if(a.t===b.t||same(a.p,b.p)||a.p.path.some(q=>same(q,b.p))||b.p.path.some(q=>same(q,a.p)))continue
      const gap=d(a.p,b.p),lead=d(b.p,foe)-d(a.p,foe)
      if(gap<1||gap>Math.min(5,b.t.r.reach+2))continue
      if(!a.shot&&(scout?lead<1||lead>3:!b.shot||gap>3))continue
      const retreat=exit(a,b,foe)
      if(!retreat)continue
      const screen=+M.canScreen(foe,a.unit,b.unit)
      const flank=+(gap>=2&&lead>=0)
      const overlap=scout?0:Math.max(0,(a.shot?.damage??0)+b.shot.damage-foe.hp)
      const value=a.value+b.value+aim.score+3*screen+2*flank-1.2*Math.abs(gap-2)-overlap
      if(best&&best.value>=value)continue
      best={a,b,aim,value,screen,flank,gap,lead,retreat}
    }
  }
  // If a sortie would leave the fast unit unsupported, draw it back
  // towards a ready ranged ally instead. No promise that a rival follows.
  if(!best){
    let regroup
    for(const t of active){
      const {u,r}=t
      if(!t.fast||r.heal||!u.mp)continue
      const prior=risk(u)
      if(!prior.aimed||prior.total<u.hp*.60)continue
      const foes=enemies.filter(b=>d(u,b.u)<=b.reach)
      for(const p of spots(t)){
        if(p.hold)continue
        const post=risk(p)
        if(post.aimed||post.total>=prior.total*.45)continue
        for(const b of ready){
          if(b===t||b.r.reach<2||d(b.u,p)>b.r.reach||d(b.u,p)>=d(b.u,u)||!sight(p,b.u))continue
          const target=foes.find(f=>d(b.u,f.u)<=b.r.reach+b.u.mp&&d(p,f.u)>d(u,f.u))
          if(!target)continue
          const value=prior.total-post.total-.3*p.cost-1.5*d(b.u,p)
          if(value<=0||regroup&&value<=regroup.x.value)continue
          const action={kind:'move',id:u.id,x:p.x,y:p.y,z:0}
          const x={round:s.round,players:s.gold.length,fog:+!!s.fog,city:+!!map.rules.city,
            leaders:+homes,army:ready.length,visible:enemies.length,scout:0,regroup:1,
            switchSide:+(previous.side!=null&&target.u.side!==previous.side),
            speed:r.mp,health:t.healthy,threat:prior.aimed,pressure:prior.close,
            exposure:post.total,avoided:prior.total-post.total,gap:d(b.u,p),value}
          regroup={x,orders:[{action,stage:'regroup'}],wing:u.id,main:b.u.id,
            target:target.u.id,side:target.u.side,visible:enemies.map(t=>t.u.id)}
        }
      }
    }
    return regroup??null
  }
  const {a,b,aim,value,screen,flank,gap,lead,retreat}=best,{foe}=aim
  const orders=[]
  function append(row,role){
    const {p,shot,t:{u}}=row
    if(!p.hold)orders.push({stage:role,action:{kind:'move',id:u.id,x:p.x,y:p.y,z:0}})
    if(shot)orders.push({stage:role+'Hit',action:{kind:'attack',id:u.id,target:foe.id,attack:shot.index}})
  }
  // Let a free ranged shot soften a target before the runner commits to
  // melee. A kill cancels the remaining approach on the actual board.
  if(!aim.scout&&(!a.shot||b.shot.gain>=a.shot.gain||a.shot.taken>b.shot.taken)){
    append(b,'main');append(a,'wing')
  }else{append(a,'wing');append(b,'main')}
  const x={round:s.round,players:s.gold.length,fog:+!!s.fog,city:+!!map.rules.city,
    leaders:+homes,army:ready.length,visible:enemies.length,scout:+!!aim.scout,regroup:0,
    targetLord:+(foe.type==='leader'),switchSide:+(previous.side!=null&&foe.side!==previous.side),
    protect:+aim.direct,focus:aim.support,speed:a.t.r.mp,health:a.t.healthy,advance:a.progress,
    threat:a.danger.aimed,pressure:a.danger.close,exposure:a.exposure,ground:a.ground,
    cover:screen,flank,gap,lead,wingHit:+!!a.shot,mainHit:+!!b.shot,
    damage:Math.min(foe.hp??0,(a.shot?.damage??0)+(b.shot?.damage??0)),value}
  return {x,orders,side:foe.side,target:foe.id??null,wing:a.unit.id,main:b.unit.id,
    retreat:{x:retreat.x,y:retreat.y,z:0},visible:enemies.map(t=>t.u.id)}
}

export function flank(M,{fallback,notify},model,mode='flank',decide=()=>true){
  let old={},opened=false,stopped=false,contact=false,engagements=0,probes=0
  const history=[]
  return live=>{
    if(stopped||mode!=='flank'||engagements>=6)return fallback(live)
    const {round}=live
    let forecast=null
    if(!contact&&probes<2&&model?.clock){
      const field=sighting(M,live)
      history.push(field)
      if(history.length>3)history.shift()
      if(history.length>=2)forecast=frontPredict(model,frontDesign(history,live.seat))
    }
    const plan=flankPlan(M,live,old,forecast)
    if(!plan)return fallback(live)
    if(!opened&&!decide(plan.x)){stopped=true;return fallback(live)}
    let cursor=0,driver
    return {next(v=live){
      if(v.phase!=='playing'||v.side||v.round!==round)return null
      if(cursor<plan.orders.length){
        const {stage,action:a}=plan.orders[cursor],s=M.v4Visible(v),d=M.distance
        const actor=s.units.find(u=>!u.side&&u.id===a.id&&u.hp>0&&!u.guard&&!u.acted)
        const enemy=s.units.find(u=>u.side&&u.id===plan.target&&u.hp>0)
        let legal=actor&&(plan.target===null||enemy)
        if(legal&&cursor&&s.units.some(u=>u.side&&!plan.visible.includes(u.id)&&
            d(u,a.kind==='move'?a:actor)<=M.stats(u).reach+M.stats(u).mp))legal=false
        if(legal&&a.kind==='move'){
          const path=M.moves(v,a.id,false).find(p=>!d(p,a))
          legal=path?.path?.length&&path.path.every(p=>(!s.fog||M.explored(s,p))&&
            !M.wildAt?.(s,p)&&!M.defensePreview?.(s,actor,p))
        }else if(legal){
          const f=M.preview(s,a.id,a.target,a.attack)
          const odds=f&&M.exchangeOdds(actor,enemy,f)
          legal=odds&&odds.loss<=.09&&odds.taken<=.42*actor.hp&&
            odds.dealt-odds.taken+14*odds.kill-25*odds.loss>=2
        }
        if(legal){
          const opening=!opened
          if(!cursor){
            if(plan.x.scout)probes++
            else{contact=true;engagements++}
            old={wing:plan.wing,side:plan.side,target:plan.target}
          }
          notify?.({stage,round,opening,action:a,...!cursor?{plan,x:plan.x}:{}})
          cursor++
          opened=true
          return a
        }
        cursor=plan.orders.length
      }
      driver??=fallback(v)
      return driver.next(v)
    }}
  }
}

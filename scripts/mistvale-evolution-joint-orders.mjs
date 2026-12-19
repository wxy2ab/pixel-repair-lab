// Public, one-turn alternatives. No state from another branch or from an
// earlier call is required. Only the engine spends movement and resolves hits.
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {roster} from './mistvale-evolution-duty-roster.mjs'
import {followLine} from './mistvale-evolution-duty-support.mjs'
import {protect} from './mistvale-evolution-duty-stay.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {frontDesign,frontPredict} from './mistvale-evolution-rendezvous-front.mjs'

const top=(xs,value,n)=>xs.map(t=>({t,v:value(t)})).sort((a,b)=>b.v-a.v).slice(0,n).map(x=>x.t)
const point=t=>({x:t.x,y:t.y,z:0})
const move=(id,p)=>({kind:'move',id,...point(p)})
const key=p=>p.x+','+p.y
const find=(s,id)=>s.units.find(u=>u.id===id&&u.hp>0)
function field(M,live){
  const s=M.v4Visible(live),map=M.mapOf(s),d=M.distance
  const {tiles,w}=map.layers?.[0]??map
  const tile=p=>tiles[p.y][p.x],known=p=>!s.fog||M.explored(s,p)
  const units=s.units.filter(u=>u.hp>0&&!u.z&&!u.guard&&!u.transport&&known(u))
  const roles=roster(M,s),byId=new Map(roles.map(t=>[t.id,t]))
  const role=u=>byId.get(u.id)
  const friends=units.filter(u=>!u.side),lord=friends.find(u=>u.type==='leader')
  if(!lord)return null
  const foes=units.filter(u=>u.side).map(u=>{
    const r=M.stats(u)
    const skills=M.abilities(u).map(id=>M.skills[id]).filter(t=>t.kind==='attack'&&t.spCost<=M.skillPoints(u))
    const reach=Math.max(r.reach,...skills.map(t=>t.reach))
    const power=Math.max(...r.attacks.map(a=>a.damage*a.strikes),...skills.map(a=>a.power??0),1)
    const left=d(u,lord)-reach,immediate=left<=0,urgent=left<=r.mp
    const worth=(immediate?30:urgent?14:0)+(u.type==='leader'?34:0)+Math.min(8,r.heal??0)+
      Math.min(10,power*.25)+5*(1-u.hp/r.hp)
    return {u,r,reach,power,urgent,worth}
  })
  const cache=new Map()
  const pressure=p=>{
    if(!cache.has(key(p))){
      let risk=0
      for(const {u,r,reach,power} of foes){
        const gap=d(p,u)-reach
        if(gap<=r.mp)risk+=power*(gap<=0?.7:gap<=2?.35:.16)
      }
      cache.set(key(p),risk)
    }
    return cache.get(key(p))
  }
  // An occupied hidden cell can affect the game's public legal overlay.
  // Never infer the occupant or shoot through a speculative fog opening.
  let closed
  const ray=(a,b)=>{
    if(!known(a)||!known(b)||tile(a)==='w'||tile(b)==='w')return false
    if(!closed)closed=!s.fog?tiles:tiles.map((row,y)=>Array.from({length:w},(_,x)=>
      known({x,y,z:0})?row[x]:'m'))
    return M.sight(s,a,b,closed)
  }
  const terrain=(a,p)=>M.groundPower(a,tile(p))
  const available=(state,id,root)=>landings(M,state,id,{root}).filter(p=>!p.special&&!p.z&&tile(p)!=='w')
  const paths=new Map()
  function cells(u){
    if(!paths.has(u.id))paths.set(u.id,available(s,u.id,true))
    return paths.get(u.id)
  }
  const tied=u=>role(u).screen&&d(u,lord)===1&&
    foes.some(t=>t.urgent&&M.canScreen(t.u,lord,u))
  return {M,s,d,lord,friends,foes,roles,role,pressure,ray,terrain,available,cells,tied}
}

// Compare only legal exchanges. Keep enough movement to make the first
// strike, never assume the second attacker hits. Recheck after each order.
function strike(f,state,id,target){
  const {M,ray}=f,a=find(state,id),b=find(state,target)
  if(!a||!b||a.side||!b.side||a.acted||a.guard||!ray(a,b))return
  let best
  function offer(action,dealt,taken,kill,loss){
    const score=dealt-taken+18*kill-30*loss
    if(loss>(a.type==='leader'?0:.14)||taken>a.hp*.52||score<1||best&&best.score>=score)return
    best={action,dealt,kill,score}
  }
  for(const [attack,w] of M.stats(a).attacks.entries()){
    if(M.distance(a,b)>w.reach)continue
    const preview=M.preview(state,id,target,attack)
    if(!preview)continue
    const {dealt,taken,kill,loss}=M.exchangeOdds(a,b,preview)
    offer({kind:'attack',id,target,attack},dealt,taken,kill,loss)
  }
  for(const skill of M.abilities(a)){
    if(M.skills[skill].kind!=='attack')continue
    const p=M.skillPreview(state,id,skill,target)
    if(p&&!p.selfCost)offer({kind:'skill',id,skill,target},p.expected,0,b.gear==='phoenix'?0:p.killChance,0)
  }
  return best
}

function focus(f){
  const {s,d,friends,foes,role,cells,lord,tied,terrain,pressure,ray}=f
  const attackers=friends.filter(u=>!u.acted&&role(u).hpRatio>=.32)
  const can=(a,b)=>d(a,b)<=role(a).reach+(a===lord||tied(a)?0:a.mp)
  const near=foes.filter(t=>attackers.some(u=>can(u,t.u)))
  let best
  for(const {u:b,worth,urgent} of top(near,t=>t.worth-2*d(t.u,lord),4)){
    const ready=top(attackers.filter(a=>can(a,b)),a=>role(a).power+6*(d(a,b)<=role(a).reach)-d(a,b),6)
    const raw=[]
    for(const a of ready){
      const prior=pressure(a),hold=a===lord||tied(a),range=role(a).reach
      const legal=cells(a).filter(p=>(!hold||p.hold)&&d(p,b)<=range&&ray(p,b))
      const rank=p=>.09*terrain(a,p)-.15*pressure(p)+.7*d(p,b)-.18*p.cost+1.5*p.hold
      for(const p of top(legal,rank,3)){
        const shot=strike(f,p.hold?s:place(s,a.id,p),a.id,b.id)
        if(!shot)continue
        const risk=Math.max(0,pressure(p)-prior)
        if(risk>a.hp&&!urgent&&shot.kill<.65)continue
        const value=shot.score-.26*risk+.06*(terrain(a,p)-terrain(a,a))-.22*p.cost
        if(value>0)raw.push({id:a.id,p,value,...shot})
      }
    }
    // Prefer a cheap finishing hit. If that fails, coordinate up to three
    // distinct shooters without reserving a square or route twice.
    raw.sort((a,b)=>b.value-a.value)
    const shots=[]
    let hp=b.hp,score=0
    for(const t of raw){
      if(shots.some(h=>h.id===t.id||!d(h.p,t.p)||t.p.path.some(q=>!d(q,h.p))))continue
      score+=t.value-Math.max(0,t.dealt-hp)
      hp-=t.dealt
      shots.push(t)
      if(shots.length===3||hp<=0||t.kill>=.85)break
    }
    if(!shots.length)continue
    const finish=hp<=0||shots.some(t=>t.kill>=.55)
    score+=worth*(finish?1:.55)+(finish?14:0)+(urgent?5:0)
    if(!best||best.score<score)best={target:b.id,shots,score}
  }
  return best
}

function wall(f,model){
  const {M,s,d,friends,foes,lord,cells,role,tied,terrain,pressure,available}=f
  const fronts=friends.filter(a=>a!==lord&&role(a).screen&&role(a).hpRatio>=.58&&!a.acted&&a.mp&&!tied(a))
  if(!fronts.length)return
  const guns=friends.filter(a=>a===lord||role(a).reach>=2||role(a).role==='recover')
  const threats=foes.filter(t=>guns.some(a=>d(a,t.u)<=t.r.mp+t.reach+2))
  let aim=top(threats,t=>t.worth-Math.min(...guns.map(a=>d(a,t.u))),1)[0]?.u
  if(!aim&&model?.clock){
    const forecast=frontPredict(model,frontDesign([sighting(M,s)],s.seat))
    if(forecast.chance>=.45)aim=forecast.zones[0]?.foe
  }
  if(!aim)return
  // Form a front between the biggest visible threat and the rear.
  // A melee approach gets positional obstruction only, no Screen bonus.
  const nearLord=threats.some(t=>t.urgent)
  const guards=top(fronts,u=>role(u).hpRatio*5-d(u,aim),5)
  const positions=new Map(guards.map(a=>[a.id,new Map(cells(a).filter(p=>!p.hold).map(p=>[key(p),p]))]))
  const options=[]
  const need=a=>pressure(a)+.3*role(a).power+12*(1-role(a).hpRatio)+25*(a===lord&&nearLord)-d(a,aim)
  for(const a of top(guns,need,5)){
    if(a===lord&&!nearLord||tied(a))continue
    const r=role(a),old=d(a,aim)
    const distance=Math.max(2,r.reach)
    const rank=p=>.07*terrain(a,p)-.27*pressure(p)-1.7*Math.abs(d(p,aim)-distance)-.24*p.cost
    const slots=cells(a).filter(p=>d(p,aim)>=2&&(p.hold||a!==lord&&!a.acted&&
      pressure(p)<Math.max(pressure(a)+6,.65*a.hp)&&
      (r.role!=='recover'||pressure(p)<=pressure(a)&&d(p,aim)>=old)))
    for(const p of top(slots,rank,7)){
      if(!threats.length&&d(p,aim)>=old)continue
      const rear={...a,...point(p)}
      for(const q of M.neighbors(p.x,p.y,0)){
        if(d(q,aim)!==d(p,aim)-1)continue
        for(const b of guards){
          if(b===a)continue
          // Allow the shield to step into the square vacated by the rear.
          if(!positions.get(b.id).has(key(q))&&(p.hold||d(a,q)!==0))continue
          if(pressure(q)>Math.max(pressure(b)+10,b.hp*1.32))continue
          const front={...b,...point(q)}
          const coverage=threats.filter(t=>M.canScreen(t.u,rear,front))
          const screens=coverage.filter(t=>t.r.attacks.some(w=>!w.magic&&w.reach>=2))
          const step=old-d(p,aim)
          const score=2.1*coverage.length+1.8*screens.length+.07*terrain(b,q)+.08*terrain(a,p)+
            .24*(pressure(a)-pressure(p))+.10*(pressure(b)-pressure(q))+
            .72*step+.25*(d(b,aim)-d(q,aim))-.75*Math.abs(d(p,aim)-distance)+
            (a===lord&&nearLord?19:0)+(r.role==='recover'?5:0)+(d(p,aim)<=r.reach?4:0)
          options.push({a,b,p,q,score})
        }
      }
    }
  }
  for(const {a,b,p,q,score} of top(options,t=>t.score,8)){
    const after=p.hold?s:place(s,a.id,p)
    const dest=available(after,b.id,p.hold).find(t=>!t.hold&&!d(q,t))
    if(!dest)continue
    const moves=p.hold?[]:[move(a.id,p)]
    moves.push(move(b.id,dest))
    return {gun:a.id,guard:b.id,rear:point(p),front:point(dest),target:aim.id??null,
      goals:[{foe:point(aim)}],moves,score}
  }
}

function repair(f,pair){
  const {s,M,ray}=f
  let best
  for(const a of f.friends){
    if(a.acted||!M.stats(a).heal)continue
    for(const id of [pair.gun,pair.guard]){
      const b=find(s,id)
      if(!b||a===b||M.stats(b).hp<=b.hp||!ray(a,b))continue
      for(const skill of M.abilities(a)){
        if(M.skills[skill].kind!=='heal')continue
        const p=M.skillPreview(s,a.id,skill,id)
        if(!p||p.selfCost||p.amount<4||best&&p.amount<=best.amount)continue
        best={amount:p.amount,action:{kind:'skill',id:a.id,skill,target:id}}
      }
    }
  }
  return best?.action
}

export function jointOrders(M,ctx,model,mode){
  if(mode!=='wall'&&mode!=='focus')throw Error('Invalid joint role')
  return live=>{
    const f=field(M,live),{round,seat}=live
    if(!f)return ctx.fallback(live)
    const line=mode==='wall',plan=line?wall(f,model):focus(f)
    if(!plan)return ctx.fallback(live)
    let driver,opening=true,formed=false
    const queue=[]
    if(line){
      for(const a of plan.moves)queue.push({stage:a.id===plan.gun?'wallRear':'wallGuard',a})
      for(const id of [plan.gun,plan.guard])queue.push({stage:'wallStrike',id})
      queue.push({stage:'wallMedic'},{stage:'wallHeal'})
    }else for(const {id,p} of plan.shots){
      if(!p.hold)queue.push({stage:'focusMove',a:move(id,p)})
      queue.push({stage:'focusStrike',id})
    }
    const view=v=>formed?protect(M,M.v4Visible(v),{completed:true,plan,round}):v
    return {next(v=live){
      if(v.side||v.seat!==seat||v.round!==round||v.phase!=='playing')return null
      while(queue.length){
        const {stage,id,a}=queue.shift(),now=field(M,v)
        if(!now)break
        const {s,d}=now
        const at=(unit,p)=>find(s,unit)&&!d(find(s,unit),p)
        if(!line&&!find(s,plan.target))break
        if(line&&stage!=='wallRear'&&!at(plan.gun,plan.rear))break
        if(line&&stage!=='wallRear'&&stage!=='wallGuard'){
          if(!at(plan.guard,plan.front))break
          formed=true
        }
        let action=a
        if(stage==='wallMedic')action=followLine(M,v,plan,now.roles,'medic')?.action
        else if(stage==='wallHeal')action=repair(now,plan)
        else if(id!=null){
          if(line){
            if(now.role(find(s,id))?.role==='recover')continue
            const shots=now.foes.map(t=>strike(now,s,id,t.u.id)).filter(Boolean)
            action=top(shots,t=>t.score+3*(t.action.target===plan.target),1)[0]?.action
          }else action=strike(now,s,id,plan.target)?.action
        }
        if(!action)continue
        if(action.kind==='move'){
          const u=find(s,action.id)
          if(now.foes.some(t=>!f.foes.some(old=>old.u.id===t.u.id)&&
            d(t.u,action)<=t.reach+t.r.mp))break
          if(!u||!now.cells(u).some(p=>!p.hold&&!d(p,action)))break
        }
        ctx.notify?.({round,stage,action,opening,mode,target:plan.target,score:plan.score})
        opening=false
        return action
      }
      queue.length=0
      driver??=ctx.fallback(view(v))
      return driver.next(view(v))
    }}
  }
}

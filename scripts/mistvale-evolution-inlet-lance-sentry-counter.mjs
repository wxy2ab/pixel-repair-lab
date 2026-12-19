// Both arms see only the public active-seat view. Weapon forecasts and
// assigned cells rank a *single* next order. No speculative board drives
// a subsequent command; even the attack after a move is quoted again.
import {assign,lanes,publicField} from './mistvale-evolution-detach-lanes.mjs'

const active=u=>!u.guard&&!u.transport&&!u.z&&u.hp>0
const eligible=v=>v.side===0&&v.round>=4&&v.phase==='playing'&&
  v.config?.victory==='leaders'&&[2,3,4].includes(v.config.sides)
const round=n=>+n.toFixed(4)
const strike=e=>({kind:'attack',id:e.id,target:e.target,attack:e.attack})
export function contact(M,v){
  if(!eligible(v))return
  const s=M.v4Visible(v),d=M.distance
  const known=u=>active(u)&&(!s.fog||M.explored(s,u))
  const lord=s.units.find(u=>!u.side&&u.type==='leader'&&known(u))
  if(!lord)return
  const enemies=s.units.filter(u=>u.side>0&&known(u))
  const danger=enemies.filter(t=>{
    const r=M.stats(t)
    return d(t,lord)<=r.mp+r.reach
  })
  if(danger.length<2)return
  const own=s.units.filter(u=>!u.side&&known(u)&&!u.acted)
  if(!own.length)return
  return {s,lord,own,enemies,danger}
}
function strength(M,lord,t){
  const r=M.stats(t),d=M.distance(t,lord)
  const power=Math.max(0,...r.attacks.map(w=>w.damage*w.strikes))
  return .35*power+5*Number(d<=r.reach)+2*Number(!!r.mobility?.fly)+3/(1+d)
}
function fresh(M,v,a){
  const s=M.v4Visible(v)
  const u=s.units.find(t=>t.id===a.id&&!t.side&&active(t)&&!t.acted)
  const t=s.units.find(t=>t.id===a.target&&t.side>0&&active(t))
  if(!u||!t||s.fog&&!M.explored(s,t))return
  const f=publicField(M,s)
  if(!f.safe(u)||!f.safe(t)||!M.sight(s,u,t,f.tiles))return
  const hit=M.preview(s,u.id,t.id,a.attack)
  if(!hit)return
  const odds=M.exchangeOdds(u,t,hit)
  if(odds.loss>.18||odds.taken>.6*u.hp)return
  return {action:strike(a),why:'fire',target:t.id,kill:round(odds.kill)}
}

// Keep firing cells distinct within a volley and prefer a shot that does
// not obstruct another planned path. Recompute after each real result.
function volley(M,b,t,arm,field,room,target){
  const d=M.distance,{s,lord,own}=b
  const leader=t.type==='leader'
  const team=new Map(own.map(u=>[u.id,u]))
  const edges=[]
  for(const e of lanes(M,s,t,field,true)){
    const u=team.get(e.id),p=e.p
    if(!u||e.loss>.18||e.taken>.6*u.hp)continue
    if(!p.hold){
      if(room<2||p.cost>u.mp||!p.path.every(field.safe))continue
      if(!leader&&d(u,lord)===1&&d(p,lord)>1&&e.kill<.55)continue
      if(!leader&&arm==='trap'&&d(p,lord)>d(u,lord)&&d(p,lord)>2)continue
    }
    const wall=arm==='trap'&&d(p,lord)===1&&M.canScreen(t,lord,{...u,x:p.x,y:p.y})
    const value=e.dealt+24*e.kill-.55*e.taken-19*e.loss+4*wall-(p.hold?0:1.5+.16*p.cost)
    if(value>0)edges.push({...e,target:t.id,value})
  }
  const shots=assign(edges)
  if(!shots.length)return
  const blocks=(a,z)=>z!==a&&z.p.path.some(p=>p.x===a.p.x&&p.y===a.p.y)
  const gain=a=>a.value+(a.p.hold?4:0)-8*shots.filter(z=>blocks(a,z)).length
  shots.sort((a,z)=>gain(z)-gain(a))
  let left=room,damage=0,n=0
  for(const shot of shots){
    const cost=shot.p.hold?1:2
    if(cost>left)continue
    left-=cost;damage+=shot.dealt;n++
  }
  const first=shots[0]
  const close=damage>=.86*t.hp||first.kill>=.44
  const score=(leader?120:0)+(close?26:0)+Math.min(1,damage/t.hp)*20+
    strength(M,lord,t)+first.value+(target===t.id?8:0)
  return {first,score,close,n,leader}
}
function weaken(M,b,targets,field){
  // Do not spend a unit that already has a direct shot. Use an otherwise
  // unused caster to cut incoming damage or protect the commander's hex.
  const {s,lord,own,enemies}=b
  for(const u of own){
    if(u.type==='leader'||!field.safe(u)||enemies.some(t=>M.inReach(s,u,t,M.stats(u).reach)))continue
    for(const skill of ['ward','weaken','haze','veil']){
      for(const t of skill==='ward'||skill==='veil'?[lord]:targets){
        if(u.id===t.id||!field.safe(t)||M.distance(u,t)>2||!M.sight(s,u,t,field.tiles))continue
        if(M.skillPreview(s,u.id,skill,t.id))
          return {action:{kind:'skill',id:u.id,skill,target:t.id},why:'control',target:t.id}
      }
    }
  }
}
function decide(M,v,arm,state,room){
  if(state.aim)return fresh(M,v,state.aim)
  const b=contact(M,v)
  if(!b)return
  const {s,lord,enemies,danger}=b
  const field=publicField(M,s),near=danger.slice().sort((a,z)=>strength(M,lord,z)-strength(M,lord,a))
  const chiefs=enemies.filter(t=>t.type==='leader')
  // Query the native movement overlay once per friendly actor, scoped to
  // this exact decision. The next move or strike always gets a fresh menu.
  const cache=new Map(),P=Object.create(M,{moves:{value:(_,id)=>{
    if(!cache.has(id))cache.set(id,M.moves(v,id,false))
    return cache.get(id)
  }}})
  const ranks=targets=>targets.map(t=>volley(P,b,t,arm,field,room,state.target))
    .filter(Boolean).sort((a,z)=>z.score-a.score)
  let best=ranks(chiefs)[0]
  if(!best){
    // Leave the incumbent its leader rush if special terrain, a skill
    // or our own commander may be needed to complete it.
    if(chiefs.some(t=>b.own.some(u=>M.distance(u,t)<=u.mp+M.stats(u).reach)))return
    best=ranks(near.filter(t=>t.type!=='leader').slice(0,4))[0]
    if(arm==='trap'&&!best?.close&&!state.cast){
      const support=weaken(M,b,near,field)
      if(support)return {...support,near:danger.length}
    }
  }
  if(!best)return
  const {first:e,n,leader,close}=best
  if(!leader&&!close&&n===1&&e.value<5)return
  const info={near:danger.length,team:n,leader,target:e.target}
  if(e.p.hold){
    const fire=fresh(M,v,e)
    if(fire)return {...fire,...info,why:leader?'chief':'focus'}
    return
  }
  return {...info,action:{kind:'move',id:e.id,x:e.p.x,y:e.p.y,z:0},
    why:'aim',weapon:e.attack,kill:round(e.kill)}
}

export function counter(build,arm){
  if(!['focus','trap'].includes(arm))throw Error('Unknown counter arm')
  return (M,ctx,base,record=()=>{})=>{
    const start=build(M,ctx,base,record)
    return initial=>{
      if(!eligible(initial)||!contact(M,initial))return start(initial)
      let used=0,driver
      const state={cast:false,target:null,aim:null}
      return {next(v=initial){
        if(driver)return driver.next(v)
        const pick=used<4&&eligible(v)&&v.round===initial.round&&v.seat===initial.seat&&
          decide(M,v,arm,state,4-used)
        if(!pick){
          driver=start(v)
          return driver.next(v)
        }
        const {action,...detail}=pick
        used++
        state.aim=null
        if(action.kind==='skill')state.cast=true
        else{
          state.target=pick.target
          if(action.kind==='move')state.aim={id:action.id,target:pick.target,attack:pick.weapon}
        }
        const event={stage:'sentry-counter',arm,round:v.round,...detail}
        record(event)
        ctx.notify({...event,action})
        return action
      }}
    }
  }
}

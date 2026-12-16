// Two friendly activations. Resolve only the deterministic support cast
// on a private board, then ask the combat engine for the full distribution
// of the follow-up. No combat draws are sampled in this planner.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d}=M
  const {move,sum}=M.v11Orders
  const support=new Set(['buff','debuff','heal'])
  const free=u=>!u.acted&&!u.guard&&u.hp>0
  const at=(s,id)=>s.units.find(u=>u.id===id)
  function relocate(s,a){
    if(!a)return s
    return {...s,units:s.units.map(u=>u.id===a.id?{...u,x:a.x,y:a.y,z:a.z}:u)}
  }
  // The same exchange code covers counters, first strike, death before
  // the final blow, and critical hits. Attack skills provide their own
  // expected damage, including the miss probability of true damage.
  function offense(s,actor,target){
    const u=at(s,actor.u.id),v=at(s,target.id)
    if(!u||!v)return
    const gap=d(u,v)
    let best
    for(const [attack,w] of M.stats(u).attacks.entries()){
      if(gap>w.reach)continue
      const f=M.preview(s,u.id,v.id,attack)
      if(!f)continue
      const {dealt,taken,kill,loss}=M.exchangeOdds(u,v,f)
      const net=dealt-taken
      if(!best||net>best.net)best={net,dealt,taken,kill,loss,
        action:{kind:'attack',id:u.id,target:v.id,attack}}
    }
    for(const skill of actor.attacks){
      if(gap>M.skills[skill].reach)continue
      const p=M.skillPreview(s,u.id,skill,v.id)
      if(!p)continue
      const net=p.expected+sum(p.extra??[],e=>e.expected??0)
      if(!best||net>best.net)best={net,dealt:net,taken:0,kill:p.killChance,loss:0,
        action:{kind:'skill',id:u.id,target:v.id,skill}}
    }
    return best
  }
  function profile(c,u){
    const skills=M.abilities(u).filter(id=>M.skillPoints(u)>=M.skillCost(id))
    const attacks=skills.filter(id=>M.skills[id].kind==='attack')
    const casts=skills.filter(id=>support.has(M.skills[id].kind))
    const reach=Math.max(c.range.get(u).reach,...attacks.map(id=>M.skills[id].reach))
    return {u,attacks,casts,reach,mp:u===c.chief?0:u.mp}
  }
  // Only one actor walks, so the legal overlay cannot become stale due
  // to another unit occupying a route. Never inspect an unexplored tile.
  function approach(c,live,actor,v,reach){
    const {s,range}=c,{u,mp}=actor
    if(!mp||d(u,v)>mp+reach)return
    actor.cells??=M.moves(live,u.id,false,true).filter(p=>(!s.fog||M.explored(s,p))&&
      !M.wildAt?.(s,p)&&!M.defensePreview?.(s,u,p))
    let best=-Infinity,pick
    for(const p of actor.cells){
      const gap=d(p,v)
      if(gap>reach||!M.inReach(s,p,v,reach))continue
      const cover=M.terrainInfo(s,p.x,p.y,u,0,range.get(u)).defense
      const score=cover*.1-p.cost*.4+(v.side&&gap>range.get(v).reach?6:0)
      if(score>best){best=score;pick=p}
    }
    if(pick)return move(u,pick)
  }
  function lanes(c,live,actor){
    if(actor.lanes)return actor.lanes
    const {u,reach,mp}=actor
    const foes=c.foes.filter(v=>d(u,v)<=reach+mp)
    const rank=v=>(v.type==='leader'?12:0)+(d(u,v)<=reach?8:0)-d(u,v)
    foes.sort((a,b)=>rank(b)-rank(a))
    const list=[]
    for(const v of foes.slice(0,4)){
      const here=M.inReach(c.s,u,v,reach)
      const step=here?null:approach(c,live,actor,v,reach)
      if(!step&&!here)continue
      const before=offense(relocate(c.s,step),actor,v)
      if(before)list.push({actor,v,step,before})
      if(list.length===2)break
    }
    actor.lanes=list.sort((a,b)=>b.before.net-a.before.net)
    return actor.lanes
  }
  function pair(c,live,caster,skill,lane){
    const {actor,v,step,before}=lane,info=M.skills[skill],u=caster.u
    const recipient=info.enemy?v:actor.u
    let first,after=step,s=c.s
    if(!M.inReach(s,u,recipient,info.reach)){
      if(step){
        if(info.enemy||!M.inReach(s,u,step,info.reach))return
        first=step
        after=null
      }else{
        first=approach(c,live,caster,recipient,info.reach)
        if(!first)return
      }
      s=relocate(s,first)
    }
    const cast={kind:'skill',id:u.id,skill,target:recipient.id}
    const preview=M.skillPreview(s,u.id,skill,recipient.id)
    if(!preview)return
    // skillCast owns duration, aura interaction, cleanse, SP, splash and
    // any cost paid in HP. These casts only mutate units and skillCasts.
    const next={...s,units:s.units.map(b=>{
      if(b.id!==u.id&&b.id!==recipient.id&&!preview.extra?.some(e=>e.id===b.id))return b
      return b.effects?{...b,effects:b.effects.slice()}:{...b}
    })}
    if(!M.skillCast(next,cast,[]))return
    const hit=offense(relocate(next,after),actor,v)
    if(!hit)return
    const healing=preview.amount+sum(preview.extra??[],e=>e.amount??0)-(preview.selfCost??0)
    const value=healing+hit.net
    if(value<=0||value<=before.net+.01)return
    const cost=Math.max(0,lanes(c,live,caster)[0]?.before.net??0)
    const gain=value-Math.max(0,before.net)-cost
    return {kind:info.kind,actions:[first,cast,after,hit.action].filter(Boolean),
      actors:[u.id,actor.u.id],target:v.id,gain,value,cost,healing,baseline:before.net,
      damage:hit.dealt,taken:hit.taken,kill:hit.kill,loss:hit.loss,sp:preview.spCost}
  }
  M.v139Skills=(live,c)=>{
    if(!c.foes.length||c.s.phase!=='playing'||c.s.side)return []
    const actors=c.own.filter(free).map(u=>profile(c,u))
    const casters=actors.filter(a=>a.casts.length)
    if(!casters.length||actors.length<2)return []
    for(const a of actors)a.gap=M.v11Orders.near(a.u,c.foes)-a.reach
    const available=actors.filter(a=>a.gap<=a.mp)
    available.sort((a,b)=>a.gap-b.gap)
    const attacks=available.slice(0,7).flatMap(a=>lanes(c,live,a))
    const candidates=[]
    for(const lane of attacks){
      const {actor,v,step}=lane
      for(const caster of casters){
        if(caster===actor)continue
        for(const skill of caster.casts){
          const info=M.skills[skill],to=info.enemy?v:actor.u
          if(d(caster.u,to)>info.reach+(step?0:caster.mp)&&
            (!step||info.enemy||d(caster.u,step)>info.reach))continue
          if(info.kind==='heal'&&to.hp>=c.range.get(to).hp&&!to.effects&&!info.art)continue
          const priority=(info.kind==='heal'?c.range.get(to).hp-to.hp:0)+
            (v.type==='leader'?8:0)+Math.max(0,lane.before.net)*.4-d(caster.u,to)
          candidates.push({caster,skill,lane,priority})
        }
      }
    }
    const result=[]
    for(const {caster,skill,lane} of candidates.sort((a,b)=>b.priority-a.priority).slice(0,16)){
      const p=pair(c,live,caster,skill,lane)
      if(p)result.push(p)
    }
    return result.sort((a,b)=>b.gain-a.gain||b.value-a.value).slice(0,4)
  }
})()

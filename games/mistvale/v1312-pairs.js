// Price a support action against the caster's own legal attacks this turn.
// Do not reveal unexplored terrain or enemy positions when examining moves.
;(()=>{
  'use strict'
  const M=globalThis.MV,d=M.distance
  const alive=u=>!u.side&&u.hp>0&&!u.guard&&!u.acted
  const hero=u=>u.type==='leader'
  const round=v=>Math.round(1000*v)/1000
  function poses(s,b){
    const cells=[b]
    if(!b.mp||hero(b))return cells
    for(const p of M.moves(s,b.id,true)){
      if(s.fog&&(!M.explored(s,p)||p.path.some(h=>!M.explored(s,h))))continue
      if(M.wildAt?.(s,p)||M.defensePreview?.(s,b,p))continue
      cells.push(p)
    }
    return cells
  }
  // Bound the number of full forecasts. Favour a covered tile or one
  // outside retaliation range, and retain a close-combat alternative.
  function attacks(s,b,victims,steps){
    const rank=M.stats(b),skills=M.abilities(b).filter(k=>M.skills[k].kind==='attack'&&
      M.skillPoints(b)>=M.skillCost(k))
    const reach=Math.max(rank.reach,...skills.map(k=>M.skills[k].reach))
    const targets=victims.filter(v=>d(b,v)<=reach+b.mp)
    const order=v=>hero(v)*90-v.hp*.5-d(b,v)
    const out=[]
    for(const v of targets.sort((a,b)=>order(b)-order(a)).slice(0,5)){
      const defense=M.stats(v)
      const places={}
      for(const p of steps){
        const gap=d(p,v)
        if(gap>reach||!M.inReach(s,p,v,reach))continue
        const k=gap===1?'close':gap>defense.reach?'safe':'far'
        const value=M.terrainInfo(s,p.x,p.y,b,p.z??0,rank).defense-(p.cost??0)+4*(p===b)
        if(!places[k]||value>places[k].value)places[k]={p,value}
      }
      for(const {p} of Object.values(places)){
        const from=p===b?b:{...b,x:p.x,y:p.y,z:p.z??0,mp:0}
        const t=p===b?s:{...s,units:s.units.map(u=>u===b?from:u)}
        const gap=d(p,v)
        function offer(a){
          const o=M.v1311Exchange(t,{id:b.id,target:v.id,...a})
          if(o)out.push({...o,target:v,walk:p!==b,reach:gap,
            force:o.dealt+(13+45*hero(v))*o.kill})
        }
        for(const [i,w] of rank.attacks.entries())if(w.reach>=gap)offer({kind:'attack',attack:i})
        for(const skill of skills)if(M.skills[skill].reach>=gap)offer({kind:'skill',skill})
      }
    }
    return out
  }
  function enrich(s,r){
    const {x,cast,attack}=r,byId=id=>s.units.find(u=>u.id===id)
    const b=byId(cast.id),a=byId(attack.id),v=byId(attack.target)
    const team=s.units.filter(u=>alive(u)&&u!==b&&u!==a)
    const enemies=s.units.filter(u=>u.side&&!u.guard&&u.hp>0)
    const steps=poses(s,b),offers=attacks(s,b,enemies,steps)
    const chances=o=>o.target===v?1-x.kill:1
    const best=offers.sort((p,q)=>q.score*chances(q)-p.score*chances(p))[0]
    const value=best?best.score*chances(best):0
    const replace=best?team.filter(u=>M.inReach(s,u,best.target,M.stats(u).reach)).length:0
    const free=Math.max(0,...offers.filter(o=>o.target!==v).map(o=>o.score))
    const finish=Math.max(0,...offers.map(o=>o.kill*chances(o)))
    const strike=Math.max(0,...offers.map(o=>o.force*chances(o)))
    const helpers=team.filter(u=>M.inReach(s,u,v,M.stats(u).reach))
    let heal=x.heal
    for(const id of M.abilities(b)){
      const skill=M.skills[id]
      if(skill.kind!=='heal'||M.skillPoints(b)<M.skillCost(id))continue
      for(const u of s.units){
        if(u.side||u===b||u.hp>=M.stats(u).hp)continue
        const p=steps.find(h=>M.inReach(s,h,u,skill.reach))
        if(!p)continue
        const t={...s,units:s.units.map(k=>k===b?{...k,x:p.x,y:p.y,z:p.z??0}:k)}
        heal=Math.max(heal,M.skillPreview(t,b.id,id,u.id)?.amount??0)
      }
    }
    const alt=Math.max(value,x.other,x.same*(1-x.kill),heal)
    const stats=M.stats(b),skill=M.skills[cast.skill]
    const y={...x,aim:+(skill.stat==='accuracy'),power:+(skill.stat==='damage'),
      safety:+(skill.stat==='guard'||skill.stat==='evade'),hero:+!!b.hero,
      bestAlt:value,altHeal:heal,altKill:finish,altAttack:strike,altFree:free,
      altDefense:best?.taken??0,altLoss:best?.loss??0,altWalk:+!!best?.walk,
      altLord:+!!(best&&hero(best.target)),backups:replace,helpers:helpers.length,
      targets:new Set(offers.map(o=>o.target.id)).size,
      mobileCost:Math.max(0,alt-Math.max(x.direct,x.heal)),
      netAfterMove:x.net+x.extra-alt,uniqueCost:alt/(1+replace),
      left:M.mapOf(s).limit-s.round,
      counterShare:x.taken/a.hp,returnLoss:x.loss-x.prevent,killAfter:x.kill+x.finish,
      finishGain:x.finish*(13+45*x.lord),lifeGain:x.prevent*(16+45*x.chief),
      boostAttack:x.lift+(13+45*x.lord)*x.finish,spare:b.mp/Math.max(1,stats.mp),
      clean:+(x.heal===0&&x.direct===0&&heal===0&&value<=0),
      offTarget:free+Math.max(0,heal-x.heal),mobileTarget:+!!(best&&best.target!==v)}
    for(const k in y)y[k]=round(y[k])
    return {...r,x:y}
  }
  M.v1312Enrich=(live,rows)=>{
    if(!rows.length)return []
    const s=M.v4Visible(live)
    // Unlink the hot-seat adapter's private occupancy overlay.
    if(s.config)s.config={...s.config}
    return rows.map(r=>enrich(s,r))
  }
  M.v1312Options=(live,a)=>M.v1312Enrich(live,M.v1311Options(live,a))
})()

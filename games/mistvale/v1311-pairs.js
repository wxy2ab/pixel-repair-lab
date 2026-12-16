// At the moment the parent commits to an attack, compare that exact exchange
// with and without a legal supporting cast. Never simulate hidden combat rolls.
;(()=>{
  'use strict'
  const M=globalThis.MV,d=M.distance
  const find=(s,id)=>s.units.find(u=>u.id===id)
  const ready=u=>!u.side&&!u.acted&&!u.guard&&u.hp>0
  const score=(o,u,v)=>o.dealt-o.taken+(13+45*(v.type==='leader'))*o.kill-
    (16+45*(u.type==='leader'))*o.loss
  const rounded=x=>Math.round(x*1000)/1000
  M.v1311Strike=a=>a?.kind==='attack'||a?.kind==='skill'&&M.skills[a.skill]?.kind==='attack'
  function odds(s,a){
    const u=find(s,a.id),v=find(s,a.target)
    if(!u||!v||!v.side||v.guard)return
    let o,splash=0
    if(a.kind==='skill'){
      const f=M.skillPreview(s,u.id,a.skill,v.id)
      if(!f)return
      o={dealt:f.expected,taken:0,loss:0,kill:f.killChance}
      for(const e of f.extra??[]){
        const b=find(s,e.id)
        splash+=(e.expected??0)+(13+45*(b?.type==='leader'))*(e.killChance??0)
      }
    }else{
      const f=M.preview(s,u.id,v.id,a.attack)
      if(!f)return
      o=M.exchangeOdds(u,v,f)
    }
    return {...o,score:score(o,u,v)+splash}
  }
  M.v1311Exchange=odds
  function best(s,u,v){
    let top=0
    for(const [i,w] of M.stats(u).attacks.entries())if(d(u,v)<=w.reach){
      const o=odds(s,{id:u.id,target:v.id,kind:'attack',attack:i})
      if(o)top=Math.max(top,o.score)
    }
    for(const skill of M.abilities(u))if(M.skills[skill].kind==='attack'){
      const o=odds(s,{id:u.id,target:v.id,kind:'skill',skill})
      if(o)top=Math.max(top,o.score)
    }
    return top
  }
  // Account for what the caster could otherwise have done. Out-of-range
  // enemies and wounded friends matter when the caster still has movement.
  function alternatives(s,c,allies,foes,v){
    const stats=M.stats(c),skills=M.abilities(c).map(k=>M.skills[k])
    const reach=Math.max(stats.reach,...skills.filter(k=>k.kind==='attack').map(k=>k.reach))
    let direct=0,same=0,other=0,mobile=0,heal=0
    for(const e of foes){
      const gap=d(e,c)
      if(gap<=reach){
        const value=best(s,c,e)
        if(e===v)same=value
        else other=Math.max(other,value)
        direct=Math.max(value,direct)
      }
      if(gap<=reach+c.mp)mobile++
    }
    for(const k of skills)if(k.kind==='heal')for(const u of allies){
      if(u===c||d(c,u)>k.reach)continue
      heal=Math.max(heal,M.skillPreview(s,c.id,k.id,u.id)?.amount??0)
    }
    return {direct,same,other,heal,mobile,mp:c.mp,range:reach,medic:+!!stats.heal,
      ownLord:+(c.type==='leader'),sp:M.skillPoints(c),casterHP:c.hp/stats.hp}
  }
  // A second ready attacker can exploit the same debuff. Recompute its
  // best attack on both boards. Discount by survival and remaining HP.
  function chain(s,t,allies,c,u,v,o){
    let extra=0,count=0
    for(const b of allies){
      if(b===u||b===c||!ready(b)||d(b,v)>M.stats(b).reach)continue
      const value=best(t,b,v)
      if(!value)continue
      count++
      extra+=Math.max(0,value-best(s,b,v))
      if(count===3)break
    }
    return {ready:count,extra:Math.min(extra*(1-Math.min(1,o.kill)),Math.max(0,v.hp-o.dealt))}
  }
  M.v1311Options=(live,a)=>{
    if(!M.v1311Strike(a)||live.side||live.phase!=='playing')return []
    const s=M.v4Visible(live),u=find(s,a.id),v=find(s,a.target)
    if(!u||!v||!ready(u)||!v.side||v.guard)return []
    const allies=s.units.filter(b=>!b.side&&b.hp>0),foes=s.units.filter(b=>b.side&&b.hp>0)
    const rows=[]
    let before
    for(const c of allies){
      if(c===u||!ready(c)||Math.min(d(c,u),d(c,v))>4)continue
      let alt
      for(const skill of M.abilities(c)){
        const k=M.skills[skill]
        if(k.kind!=='buff'&&k.kind!=='debuff')continue
        const target=k.enemy?v:u
        if(d(c,target)>k.reach)continue
        const preview=M.skillPreview(s,c.id,skill,target.id)
        if(!preview)continue
        before??=odds(s,a)
        if(!before)return []
        const cast={kind:'skill',id:c.id,target:target.id,skill}
        const t={...s,units:s.units.map(b=>{
          if(b!==c&&b!==target&&!preview.extra?.some(e=>e.id===b.id))return b
          return b.effects?{...b,effects:b.effects.slice()}:{...b}
        })}
        if(!M.skillCast(t,cast,[]))continue
        const after=odds(t,a)
        if(!after)continue
        const hp=preview.amount-(preview.selfCost??0)
        const gain=after.score-before.score+hp
        // A blocked, redundant or mismatched cast cannot claim any credit.
        if(!(gain>.01))continue
        alt??=alternatives(s,c,allies,foes,v)
        const more=k.enemy?chain(s,t,allies,c,u,v,after):{ready:0,extra:0}
        const cost=preview.spCost,net=gain-.55*cost
        const x={buff:+!k.enemy,debuff:+k.enemy,net,gain,cost,...alt,...more,
          lift:after.dealt-before.dealt,saved:before.taken-after.taken,hp,
          finish:after.kill-before.kill,prevent:before.loss-after.loss,
          damage:before.dealt,taken:before.taken,kill:before.kill,loss:before.loss,
          remain:v.hp-after.dealt,attackerHP:u.hp,enemyHP:v.hp,
          counter:+(before.taken>0),lord:+(v.type==='leader'),chief:+(u.type==='leader'),
          spell:+(a.kind==='skill'),depleted:+(alt.sp===cost),casts:s.skillCasts??0,
          cover:M.terrainInfo(s,c.x,c.y,c,c.z??0,M.stats(c)).defense,
          pressure:foes.filter(e=>d(e,c)<=M.stats(e).reach).length,
          idle:allies.filter(ready).length,foes:foes.length,
          surplus:net+more.extra-Math.max(alt.other,alt.heal,alt.same*(1-before.kill))}
        for(const key in x)x[key]=rounded(x[key])
        rows.push({kind:k.kind,cast,attack:a,x})
      }
    }
    return rows.sort((a,b)=>b.x.surplus-a.x.surplus)
  }
})()

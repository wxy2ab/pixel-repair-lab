// A public, stationary FFA observation. IDs join rows to live characters,
// never determine a score. No dice, moves, lookahead or turn refresh.
// Damage values are HP. Kill/loss are probabilities; chance, crit,
// precision, ground, resistance and tactics use percentage points.
export function matrix(M,live){
  const s=M.v4Visible(live),map=M.mapOf(s),d=M.distance
  const own=[],foes=[],pairs=[],units=new Map(),layers=new Map()
  const known=p=>!s.fog||M.explored(s,p)
  const label=(v,fallback=null)=>v?.zh??v?.en??(typeof v==='string'?v:fallback)
  const names={'.':'草地',r:'道路',v:'村庄',f:'森林',h:'山丘',m:'险峰',w:'水域',b:'石桥',c:'城墙',k:'主堡'}
  // Both sight tests use only explored terrain. If the pessimistic and
  // optimistic tests disagree, line of sight cannot be established.
  function layer(z){
    let l=layers.get(z)
    if(l)return l
    const {w,h,tiles}=map.layers?.[z]??map,mask=s.fog?.[z]
    l={w,h,tiles,mask,closed:tiles,open:tiles}
    if(mask){
      l.closed=[];l.open=[]
      for(let y=0;y<h;y++){
        const closed=l.closed[y]=[],open=l.open[y]=[]
        for(let x=0;x<w;x++){
          if(mask[y*w+x]==='0')open[x]=closed[x]=tiles[y][x]
          else{closed[x]='m';open[x]='.'}
        }
      }
    }
    layers.set(z,l)
    return l
  }
  function sight(a,b,gap){
    if(!gap||!Number.isFinite(gap))return null
    if(gap===1)return true
    const l=layer(a.z??0)
    if(M.sight(s,a,b,l.closed))return true
    return l.mask&&M.sight(s,a,b,l.open)?null:false
  }
  // terrainInfo checks the banks for water depth. Do not call into
  // forecasts when that would resolve an uncharted neighbour.
  function banks(u,terrain){
    if(!s.fog||terrain!=='w'||u.z===1)return true
    const {w,h}=layer(u.z??0)
    return M.neighbors(u.x,u.y,u.z).every(p=>p.x<0||p.y<0||p.x>=w||p.y>=h||known(p))
  }
  function describe(u,wild=false){
    if(!known(u)||u.hp<=0)return
    const {id,type,side,x,y,z=0,hp}=u
    if(units.has(id))throw Error('Duplicate visible unit id')
    const rank=M.stats(u),role=M.formation(u),gear=u.gear??null
    const terrain=layer(z).tiles[y][x],clear=banks(u,terrain)
    const sp=wild?0:M.skillPoints(u)
    const skills=wild?[]:M.abilities(u).map(k=>M.skills[k]).filter(Boolean)
    const usable=skills.filter(k=>k.spCost<=sp),damage=usable.filter(k=>k.kind==='attack')
    const heal=Math.max(0,...usable.filter(k=>k.kind==='heal').map(k=>k.reach))
    const effects=M.skillEffects(s,u),profile=M.combatProfile(s,u,effects)
    const phase=wild?s.wild[u.wild].phase:u.guard?'garrison':null
    const record={id,side,type,name:label(rank.name,type),role,roleName:label(M.roles[role],role),
      x,y,z,hp,maxHp:rank.hp,mp:u.mp??0,maxMp:rank.mp,sp,acted:!!u.acted,
      guard:wild||!!u.guard,wild,phase,gear,gearName:label(M.items[gear]?.name,gear),
      level:u.hero?.level??null,branch:u.branch??0,terrain,terrainName:terrain==='w'&&z===1?'熔岩':names[terrain]??terrain,
      ground:u.transport?0:M.groundPower(u,terrain),evade:clear?M.evasion(s,u,effects):null,
      physicalDefense:profile.physicalDefense,magicDefense:profile.magicDefense,
      reach:Math.max(rank.reach,...damage.map(k=>k.reach)),weaponReach:rank.reach,
      skills:skills.map(k=>label(k.name,k.id)),healers:[],
      effects:effects.list.map(k=>({name:label(k.name,k.id),stat:k.stat,power:k.power}))}
    units.set(id,{u,rank,record,damage,heal,clear})
    ;(side?foes:own).push(record)
  }
  for(const u of s.units)describe(u)
  // FFA guards live outside s.units. Their negative IDs are stable. Probe
  // the engine's post locations first, without reading hidden HP, phase or
  // aggressors. In FFA these are fixed treasure guards, never patrols.
  if(s.wild?.length){
    const posts=s.fog?M.wildUnits({...s,wild:Array.from({length:s.wild.length},
      ()=>({phase:'waiting',hp:1}))}):M.wildUnits(s)
    for(const post of posts){
      if(!known(post))continue
      const g=s.wild[post.wild]
      if(g.phase!=='waiting'&&g.phase!=='angry')continue
      describe({...post,...g.at,hp:g.hp},true)
    }
  }
  // Geometric support with enough SP. This does not promise a heal will
  // be cast (e.g. the recipient may still be at full health).
  for(const h of units.values())if(h.heal){
    for(const t of units.values()){
      if(t===h||h.u.side!==t.u.side||t.record.wild)continue
      const gap=d(h.u,t.u)
      if(gap<=h.heal&&sight(h.u,t.u,gap))t.record.healers.push(h.u.id)
    }
  }
  function strike(hit,index,from,to,spell=null){
    if(!hit)return null
    const tactics=(hit.tactics??[]).map(t=>({name:label(t.label),percent:t.percent,stat:t.stat??'damage'}))
    const screens=[]
    if(!spell&&!hit.magic&&d(from,to)>=2)
      for(const v of s.units)if(M.canScreen(from,to,v))screens.push(v.id)
    return {index,skill:spell?.id??null,name:label((spell??hit).name),
      range:spell?'skill':hit.range,reach:spell?.reach??hit.reach,
      magic:spell?hit.damageType==='magic':!!hit.magic,damageType:hit.damageType,
      damage:hit.damage,strikes:hit.strikes??1,chance:hit.chance,crit:hit.crit??0,
      precision:hit.precision??0,critDamage:hit.critDamage??hit.damage,
      precisionDamage:hit.precisionDamage??hit.damage,base:hit.base??null,
      ground:hit.ground??0,matchup:hit.counter??0,falloff:hit.falloff??0,
      resistance:hit.resistance??0,fort:hit.fort??0,evade:hit.evade,accuracy:hit.accuracy,
      spCost:spell?.spCost??0,screens,tactics}
  }
  // Damage-only casts use the same single-target impact function as
  // skillPreview. The three conditional art bonuses mirror abilities.js.
  // Never ask skillPreview to trace an unmasked ray. No hidden splash
  // recipients, future SP recovery, healing or debuff value are credited.
  function cast(a,b,spell){
    let power=M.skillInfo(a,spell.id,undefined,s).power
    if(spell.art==='sethi'&&M.skillEffects(s,b).list.some(e=>e.kind==='buff'))power+=6
    if(spell.art==='tamu'&&M.skillEffects(s,b).list.some(e=>e.kind==='debuff'))power+=10
    if(spell.art==='corven'&&(b.transport?.airborne||M.stats(b).mobility.fly))power+=10
    return M.skillImpact(s,a,b,power,spell)
  }
  function direction(from,to,gap,ray){
    const {u:a,record:r,rank}=from,{u:b,record:t}=to
    const out={legal:false,potential:false,reason:null,net:null,dealt:null,taken:null,
      kill:null,loss:null,revive:null,enemyRevive:null,attack:null,counter:null,
      first:null,tactics:[],action:null,focus:0,potentialFocus:0}
    function stop(reason){out.reason=reason;return out}
    if(s.phase!=='playing')return stop('ended')
    if(!Number.isFinite(gap))return stop('layer')
    if(!gap)return stop('occupied')
    if(r.wild){
      if(r.phase!=='angry')return stop('waiting')
      if(!s.wild[a.wild].aggressors?.includes(b.id))return stop('unmarked')
    }
    if(gap>(t.wild?r.weaponReach:r.reach))return stop('range')
    if(ray===false)return stop('blocked')
    if(!ray||!from.clear||!to.clear)return stop('unknown')
    let best
    function offer(odds,attack,counter,first,action){
      const net=odds.dealt-odds.taken
      if(best&&(net<best.net||net===best.net&&odds.kill<=best.kill))return
      best={...odds,net,attack,counter,first,action}
    }
    for(const [index,w] of rank.attacks.entries()){
      if(w.reach<gap)continue
      const f=M.forecast(s,a,b,w),odds=M.exchangeOdds(a,b,f)
      const attack=strike(f.attacker,index,a,b),counter=strike(f.defender,null,b,a)
      const action=t.wild?{kind:'encounter',id:a.id,den:b.wild,attack:index,decline:true}:
        {kind:'attack',id:a.id,target:b.id,attack:index}
      offer(odds,attack,counter,label(f.first),action)
    }
    if(!t.wild)for(const spell of from.damage){
      if(spell.reach<gap)continue
      const p=cast(a,b,spell),plume=b.gear==='phoenix'
      offer({dealt:p.expected,taken:0,kill:plume?0:p.killChance,loss:0,
        revive:0,enemyRevive:plume?p.killChance:0},strike(p,null,a,b,spell),null,null,
        {kind:'skill',id:a.id,target:b.id,skill:spell.id})
    }
    if(!best)return stop('range')
    const legal=!r.wild&&a.side===s.side&&!a.acted
    const reason=r.wild?'guard':a.side!==s.side?'enemy-turn':a.acted?'acted':'ready'
    return {...out,...best,legal,potential:true,reason,action:legal?best.action:null,
      tactics:best.attack.tactics,kill:Math.min(1,best.kill),loss:Math.min(1,best.loss)}
  }
  const count=new Map()
  function tally(side,id,o){
    const key=side+'/'+id
    if(!count.has(key))count.set(key,[0,0])
    const a=count.get(key)
    a[0]+=+o.legal;a[1]+=+o.potential
    return a
  }
  const value=o=>o.potential?Math.max(0,o.net):0
  for(const a of own)for(const b of foes){
    const u=units.get(a.id),v=units.get(b.id),gap=d(u.u,v.u),ray=sight(u.u,v.u,gap)
    const forward=direction(u,v,gap,ray),reverse=direction(v,u,gap,ray)
    tally(a.side,b.id,forward);tally(b.side,a.id,reverse)
    pairs.push({a:a.id,b:b.id,distance:Number.isFinite(gap)?gap:null,sight:ray,forward,reverse,
      net:(forward.legal?value(forward):0)-value(reverse),potentialNet:value(forward)-value(reverse)})
  }
  for(const p of pairs){
    const [active,all]=count.get('0/'+p.b),side=units.get(p.b).u.side
    p.forward.focus=active;p.forward.potentialFocus=all
    p.reverse.focus=p.reverse.potentialFocus=count.get(side+'/'+p.a)[1]
  }
  return {round:s.round,own,foes,pairs}
}

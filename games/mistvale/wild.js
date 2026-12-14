// Neutral guardians defend a single site and never count towards army goals.
// Derive positions and species from the chapter without drawing the battle RNG.
;(() => {
  'use strict'
  const M=globalThis.MV
  const species=['briarhart','mistlynx','tidewyrm','slagboar','glowmoth','stormrook']
  const active=p=>p.phase==='waiting'||p.phase==='angry'
  const layouts=new WeakMap()
  function sites(s){
    const map=M.mapOf(s)
    if(!layouts.has(map)){
      const places=[map.treasure]
      // In the current campaign, the designer chooses guarded side sites.
      // Never put a random beast on a tactical pickup intended for a flanking route.
      const realms=map.realms ? (s.config ? map.realms : []) : [0,1,2]
      for(const z of realms){
        if(z===(map.treasure.z??0))continue
        const loot=map.loot.filter(p=>(p.z??0)===z&&p.item!=='fragment')
        const target=loot.find(p=>M.items[p.item].kind==='equip')??loot[0]
        if(target)places.push(target)
      }
      // Short expeditions still have two guarded caches. Leave a usable
      // supply near the opening party and protect the more distant prizes.
      if(s.config&&places.length<3){
        const caches=map.loot.filter(p=>p.item!=='fragment'&&!places.includes(p))
        const distance=p=>M.distance(p,p.z?map.portals.find(g=>g.b.z===p.z).b:map.spawns[0])
        caches.sort((a,b)=>distance(b)-distance(a))
        places.push(...caches.slice(0,3-places.length))
      }
      const offset=((s.config?.seed??0)+s.chapter)%species.length
      layouts.set(map,places.map((p,i)=>{
        const type=species[(offset+2*i)%species.length]
        return {x:p.x,y:p.y,z:p.z??0,item:p.item,type,loot:map.loot.indexOf(p)}
      }))
    }
    return layouts.get(map)
  }
  const collected=(s,p)=>p.loot===-1?s.opened:s.taken.includes(p.loot)
  const text=(zh,en)=>({zh,en})
  const key=M.villageKey
  const wardLabels={
    gold:text('金币','Gold'),...M.ecoResourceNames,
    hp:text('交涉者生命 %','Envoy HP %'),attack:text('最高一轮基础伤害','Best base attack total'),
    promoted:text('交涉者已晋升','Promoted envoy'),equipped:text('交涉者穿戴装备','Equipped envoy'),
    capital:text('主城等级','Capital level'),buildings:text('己方建筑','Buildings held'),
    villages:text('己方村庄','Village holdings'),fragments:text('藏宝图碎片','Map fragments')
  }
  const targets=new WeakMap()
  // Derive labels, prices and locations from the original board. In particular,
  // a cache stays the same in a guardian record after the next supply drop.
  function catalog(s){
    const m=M.mapOf(s),known=targets.get(m)
    const fieldSites=!!(s.domains||s.shifts)
    if(known?.seed===s.seed&&known.fieldSites===fieldSites&&known.economy===!!s.eco&&known.originalDrops===s.eco?.originalDrops)return known
    const points=new Map()
    const blocked=new Set([...m.spawns,...m.veterans,...m.portals.flatMap(g=>[g.a,g.b]),
      ...(m.waves??[]).flatMap(w=>w.spawns),...m.puzzles??[],...m.sites??[],...sites(s)].map(key))
    const put=(kind,{x,y,z=0},title,extra={})=>{
      const id=key({x,y,z})
      if(!blocked.has(id))points.set(id,{kind,x,y,z,title,...extra})
    }
    let villages=0
    for(const {tiles,z} of m.layers)tiles.forEach((row,y)=>{
      for(let x=0;x<row.length;x++)if(row[x]==='v'){
        villages++
        const p={x,y,z},label=m.landmarks?.find(q=>key(q)===key(p))?.name
        put('village',p,label?text('村庄 · '+label.zh,'Village · '+label.en):text('村庄','Village'))
      }
    })
    for(const p of m.loot)if(p.item==='fragment')put('fragment',p,M.items.fragment.name)
    if(s.eco){
      for(const [index,p] of M.ecoMarkers(s).entries())if(p.kind==='node'){
        put('node',p,p.title,{resource:p.type,amount:p.amount,index})
      }
      for(const p of M.openingCaches(s).caches){
        const label=M.ecoResourceNames[p.type]
        put('cache',p,text('散落'+label.zh,'Loose '+label.en.toLowerCase()),{resource:p.type,amount:p.amount})
      }
    }
    const result={points,villages,seed:s.seed,fieldSites,economy:!!s.eco,originalDrops:s.eco?.originalDrops}
    targets.set(m,result)
    return result
  }
  function guardTargets(s){
    return [...catalog(s).points.values()].map(p=>({...p,title:{...p.title}}))
  }
  function wardLimits(s,p){
    const limits={gold:999,hp:100,attack:99,promoted:1,equipped:1,
      villages:catalog(s).villages-Number(p.kind==='village'),fragments:p.kind==='fragment'?2:3}
    if(!limits.villages)delete limits.villages
    if(s.eco){
      for(const name of Object.keys(M.ecoResourceNames))limits[name]=99
      limits.capital=4
      limits.buildings=M.mapOf(s).economy.plots.length
    }
    return limits
  }
  const record=(p,type,terms)=>({kind:p.kind,x:p.x,y:p.y,z:p.z,type,terms:{...terms}})
  function defaultWard(s,p,style='varied'){
    const {kind,x,y,z}=p
    const type=species[(x+3*y+z+s.chapter)%species.length]
    let terms
    if(!s.eco)terms={gold:36,hp:100}
    else if(style==='tribute')terms={gold:24,wood:7,gem:3,hp:90}
    else if(style==='valor')terms={promoted:1,attack:26,hp:90}
    else if(style==='civic')terms={capital:3,buildings:3,hp:85}
    else if(kind==='village')terms={capital:2,buildings:2,hp:95}
    else if(kind==='node')terms={gold:18,stone:6,wood:6,hp:90}
    else if(kind==='cache')terms={attack:24,hp:100,gold:12}
    else terms={promoted:1,equipped:1,hp:90}
    return record(p,type,terms)
  }
  function initialWards(s){
    if(s.vintage)return []
    const map=M.mapOf(s)
    if(!s.config)return (map.wards??[]).map(w=>record(w,w.type,w.terms))
    const style=M.stageConfig(s.config,s.chapter).guarding
    if(!style||style==='treasure')return []
    const list=guardTargets(s),result=[]
    for(const kind of ['village','node','fragment','cache']){
      const pool=list.filter(p=>p.kind===kind)
      if(!pool.length)continue
      const p=pool[(s.seed+result.length*7+s.chapter)%pool.length]
      result.push(defaultWard(s,p,style))
    }
    return result
  }
  function validWards(s,wards){
    if(!Array.isArray(wards))return false
    if(!wards.length)return true
    const {points}=catalog(s)
    if(wards.length>points.size)return false
    const seen=new Set()
    for(const w of wards){
      if(!w||!species.includes(w.type)||![w.x,w.y,w.z].every(Number.isInteger)||Object.keys(w).length!==6)return false
      const p=points.get(key(w))
      if(!p||p.kind!==w.kind||seen.has(key(w)))return false
      seen.add(key(w))
      if(!w.terms||typeof w.terms!=='object'||Array.isArray(w.terms)||!Object.keys(w.terms).length)return false
      const limits=wardLimits(s,p)
      for(const [name,n] of Object.entries(w.terms)){
        if(!Object.hasOwn(limits,name)||!Number.isInteger(n)||n<1||n>limits[name])return false
      }
    }
    return true
  }
  const wardAt=(s,i)=>s.wards?.[i-sites(s).length]
  function wildSite(s,i){
    const w=wardAt(s,i)
    return w&&catalog(s).points.get(key(w))
  }
  const waiting=p=>({phase:'waiting',hp:M.stats(p).hp})
  function setWards(s,wards){
    if(s.round!==1||s.side||s.phase!=='playing'||!validWards(s,wards))return false
    const proposed={...s,wards:wards.map(w=>record(w,w.type,w.terms)),
      wild:s.wild.slice(0,sites(s).length).concat(wards.map(waiting))}
    if(!validWild(proposed))return false
    s.wards=proposed.wards
    s.wild=proposed.wild
    return true
  }
  function initWild(s,legacy=false){
    s.wild=sites(s).map(p=>{
      if(legacy&&(collected(s,p)||(p.loot===-1&&s.units.some(u=>!M.distance(u,p)))))return {phase:'fallen',hp:0}
      return waiting(p)
    })
    if(!legacy){
      s.wards=initialWards(s)
      s.wild.push(...s.wards.map(waiting))
    }
  }
  function upgradeTravel(s){
    if(!s.wild)initWild(s,true)
    // Older armies could stop on open water or occupy unclaimed loot. Move
    // stranded units to free ground without triggering an arrival or reward.
    for(const u of s.units){
      const layer=M.atLayer(s,u.z)
      if(!wildAt(s,u)&&(layer?.tiles[u.y]?.[u.x]!=='w'||M.canStand(s,u,u)))continue
      const map=M.mapOf(s)
      const reserved=[...s.units,...map.loot,map.treasure,...map.portals.flatMap(p=>[p.a,p.b]),
        ...map.sites??[],...map.puzzles??[],...M.ecoMarkers(s)]
      const bank=[]
      for(let y=0;y<layer.h;y++)for(let x=0;x<layer.w;x++){
        const p={x,y,z:u.z??0}
        if(u.guard&&M.distance(u.guard,p)>3)continue
        if('.rfhb'.includes(layer.tiles[y][x])&&!reserved.some(v=>!M.distance(v,p)))bank.push(p)
      }
      bank.sort((a,b)=>M.distance(u,a)-M.distance(u,b))
      if(bank.length)Object.assign(u,bank[0],{mp:0})
    }
  }
  function guardian(s,i){
    const {x,y,z,type}=sites(s)[i]??wardAt(s,i)
    return {x,y,z,type,id:-i-1,wild:i,side:4,hp:s.wild[i].hp,mp:0,xp:0,branch:0,acted:false}
  }
  const wildUnits=s=>s.wild?.flatMap((p,i)=>active(p)?[guardian(s,i)]:[])??[]
  function wildAt(s,p){
    if(!s.wild)return
    const treasure=sites(s)
    const i=s.wild.findIndex((v,j)=>active(v)&&!M.distance(treasure[j]??s.wards[j-treasure.length],p))
    if(i>=0)return guardian(s,i)
  }
  function terms(s,i,u){
    const checks=[]
    const add=(zh,en,value,required,spend=false)=>checks.push({label:{zh,en},value,required,spend})
    const rank=u&&M.stats(u)
    const health=rank?Math.floor(u.hp*100/rank.hp):0
    const wealth=n=>add('金币','Gold',s.gold[0],n,'gold')
    const chart=()=>add('藏宝图碎片','Map fragments',M.fragments(s),3)
    const vigor=n=>add('交涉者生命 %','Envoy HP %',health,n)
    const veteran=()=>add('交涉者已晋升','Promoted envoy',Number(!!u?.branch),1)
    const ward=wardAt(s,i)
    if(ward){
      const values={gold:s.gold[0],hp:health,attack:rank?Math.max(...rank.attacks.map(a=>a.damage*a.strikes)):0,
        promoted:Number(!!u?.branch),equipped:Number(!!u?.gear),fragments:M.fragments(s),
        villages:Object.values(s.villages).filter(side=>side===0).length,
        ...(s.eco?{...M.ecoStock(s,0),capital:M.capitalLevel(s,0),buildings:M.ecoCount(s,0)}:{})}
      for(const [name,required] of Object.entries(ward.terms)){
        const payment=name==='gold'||Object.hasOwn(M.ecoResourceNames??{},name)
        checks.push({label:wardLabels[name],value:values[name],required,spend:payment?name:false})
      }
      return checks
    }
    if(!s.eco){
      // Peaceful chapters have neither construction nor guaranteed combat XP.
      chart()
      vigor(100)
      if(i!==2)wealth(i===0?55:70)
      if(i!==1)add('己方控制的村庄','Village holdings',Object.values(s.villages).filter(side=>side===0).length,2)
      if(i===2)wealth(40)
    }else if(!i){
      chart()
      veteran()
      vigor(85)
      add('交涉者穿戴装备','Equipped envoy',Number(!!u?.gear),1)
      add('最高一轮基础伤害','Best base attack total',rank?Math.max(...rank.attacks.map(a=>a.damage*a.strikes)):0,26)
    }else if(i===1){
      wealth(28)
      const offer=[{wood:9,gem:5,crystal:3},{metal:7,stone:9,gem:4},{metal:6,gem:4,crystal:3}]
      for(const [type,n] of Object.entries(offer[species.indexOf(sites(s)[i].type)%3])){
        const label=M.ecoResourceNames[type]
        add(label.zh,label.en,M.ecoStock(s,0)[type],n,type)
      }
      vigor(100)
    }else{
      add('主城等级','Capital level',M.capitalLevel(s,0),3)
      add('建筑数量','Buildings held',M.ecoCount(s,0),4)
      add('己方控制的村庄','Village holdings',Object.values(s.villages).filter(side=>side===0).length,2)
      vigor(90)
    }
    return checks
  }
  function wildInfo(s,i,id){
    if(!Number.isInteger(i)||!s.wild?.[i])return null
    const unit=guardian(s,i),site=wildSite(s,i),{phase}=s.wild[i]
    const u=s.units.find(x=>x.id===id&&!x.side)
    const checks=terms(s,i,u)
    const qualified=checks.every(c=>c.value>=c.required)
    const adjacent=!!u&&M.distance(u,unit)===1
    const ready=!!u&&!u.acted&&!s.side&&s.phase==='playing'&&active(s.wild[i])&&(!s.fog||M.explored(s,unit))
    const previews=ready?M.stats(u).attacks.map(a=>M.inReach(s,u,unit,a.reach)?M.forecast(s,u,unit,a):null):[]
    const item=site?.kind==='fragment'?'fragment':sites(s)[i]?.item
    return {unit,phase,checks,qualified,adjacent,ready,item,site,sealed:!i&&M.fragments(s)<3,
      tamed:ready&&adjacent&&qualified,previews}
  }
  function resolve(s,u,unit,phase,events){
    const {wild:i,type,x,y,z}=unit
    s.wild[i]={phase,hp:0}
    const keeper=M.expeditionHero?.(s,'tess')
    const reserve=!keeper||(keeper.z??0)!==(z??0)
    const ally=phase==='bound'?M.spawn(s,{x,y,z,type,side:0},reserve):null
    events.push({kind:phase,id:u.id,ally:ally?.id,type,den:i,x,y,z})
    const site=wildSite(s,i)
    if(site?.kind==='village'){
      if(ally)events.push({kind:'capture',id:ally.id,side:0,x,y,z})
    }else if(site?.kind==='node'){
      if(ally)M.ecoArrive(s,ally,events)
    }else if(site?.kind==='cache')M.ecoArrive(s,{...u,x,y,z},events)
    else M.pickup(s,{...u,x,y,z},events)
  }
  function aftermath(s,u,unit,events){
    if(!unit.hp)resolve(s,u,unit,'fallen',events)
    else s.wild[unit.wild]={phase:'angry',hp:unit.hp}
  }
  function wildAct(s,{id,den,attack=0,decline=false},events){
    const info=wildInfo(s,den,id)
    if(!info?.ready)return false
    const {unit,checks,previews,tamed}=info
    const u=s.units.find(v=>v.id===id)
    if(tamed&&!decline){
      for(const {spend,required} of checks){
        if(spend==='gold')s.gold[0]-=required
        else if(spend)M.ecoStock(s,0)[spend]-=required
      }
      u.mp=0
      u.acted=true
      resolve(s,u,unit,'bound',events)
    }else{
      if(!Number.isInteger(attack)||!previews[attack])return false
      M.fight(s,u,unit,previews[attack],events)
      aftermath(s,u,unit,events)
    }
    return true
  }
  function wildTurn(s,events){
    for(const unit of wildUnits(s)){
      if(s.phase!=='playing'||s.wild[unit.wild].phase!=='angry')continue
      let choice
      for(const u of s.units){
        if(u.side)continue
        for(const a of M.stats(unit).attacks){
          if(!M.inReach(s,unit,u,a.reach))continue
          const odds=M.forecast(s,unit,u,a)
          const score=M.expected(odds.attacker)-M.expected(odds.defender)*.3+(M.expected(odds.attacker)>=u.hp?10:0)
          if(!choice||score>choice.score)choice={u,score,odds}
        }
      }
      if(!choice)continue
      M.fight(s,unit,choice.u,choice.odds,events)
      aftermath(s,choice.u,unit,events)
    }
  }
  // Only attack sleeping guardians when they make the primary objective
  // impossible. Never pay tribute on the player's behalf.
  function requiredGuards(s){
    const needed=new Set()
    if(s.config||!s.wards?.length||s.side)return needed
    const m=M.mapOf(s)
    const guards=s.wards.filter((w,i)=>active(s.wild[sites(s).length+i]))
    const on=p=>guards.some(g=>key(g)===key(p))
    if(m.mission==='tide'||m.mission==='chronicle'){
      for(const p of m.landmarks)if(on(p))needed.add(key(p))
    }else if(m.mission==='cipher'){
      for(const i of M.ringPlan(s.bells))if(on(m.landmarks[i]))needed.add(key(m.landmarks[i]))
    }else if(m.mission==='beacons'||m.mission==='foundry'){
      const flags=m.landmarks.filter(on)
      if(m.mission==='beacons'||flags.length>1)for(const p of flags)needed.add(key(p))
    }else if(m.mission==='villages'){
      const flags=guards.filter(g=>g.kind==='village')
      if(catalog(s).villages-flags.length<m.required)for(const p of flags)needed.add(key(p))
    }
    return needed
  }
  function wildAI(s){
    if(s.side||!s.wild)return
    const needed=requiredGuards(s)
    let best=0,choice
    for(const v of wildUnits(s)){
      const required=needed.has(key(v))
      for(const u of s.units){
        if(u.side||u.acted||!M.inReach(s,u,v))continue
        if(!required&&s.wild[v.wild].phase==='waiting'&&M.distance(u,v)>1)continue
        const info=wildInfo(s,v.wild,u.id)
        const action={kind:'encounter',id:u.id,den:v.wild}
        if(info.tamed){
          if(!info.checks.some(c=>c.spend))return action
          if(!required)continue
          action.decline=true
        }
        if(!required&&info.phase!=='angry')continue
        info.previews.forEach((p,attack)=>{
          if(!p)return
          const risk=M.expected(p.defender)
          const score=M.expected(p.attacker)-risk*(u.type==='leader'?2:.5)
          if(risk<u.hp&&score>best){choice={...action,attack};best=score}
        })
      }
    }
    return choice
  }
  function validWild(s){
    if(s.wards!==undefined&&!validWards(s,s.wards))return false
    if(!Array.isArray(s.wild)||s.wild.length!==sites(s).length+(s.wards?.length??0))return false
    return s.wild.every((g,i)=>{
      const p=sites(s)[i]??wardAt(s,i),site=wildSite(s,i)
      if(!g||!Number.isInteger(g.hp))return false
      if(!active(g)){
        if(!['bound','fallen'].includes(g.phase)||g.hp)return false
        if(!site)return collected(s,p)||(!i&&g.phase==='fallen')
        if(site.kind==='fragment')return !M.lootAt(s,p)
        if(site.kind==='cache'&&s.eco.refreshed===1)return !s.eco.caches.some(q=>key(q)===key(p))
        return true
      }
      if(site?.kind==='village'&&Object.hasOwn(s.villages,key(p)))return false
      if(site?.kind==='node'&&s.eco.owners[site.index]!==-1)return false
      if(site?.kind==='fragment'&&!M.lootAt(s,p))return false
      if(site?.kind==='cache'&&!s.eco.caches.some(q=>key(q)===key(p)&&q.type===site.resource&&q.amount===site.amount))return false
      const max=M.stats(p).hp
      return (site||!collected(s,p))&&g.hp>0&&g.hp<=max&&(g.phase!=='waiting'||g.hp===max)&&
        s.units.every(u=>M.distance(p,u)>0)
    })
  }
  Object.assign(M,{initWild,upgradeTravel,wildUnits,wildAt,wildInfo,wildAct,wildTurn,wildAI,validWild,
    guardTargets,wardLimits,wardLabels,defaultWard,setWards,wildSite,requiredGuards})
})()

// Guards hold a site. Independent camps can venture out on a limited patrol.
// Neither counts towards army goals. Only a pact makes a neutral a soldier.
// Derive positions and species from the chapter without drawing the battle RNG.
;(() => {
  'use strict'
  const M=globalThis.MV
  // Preserve the original treasure sequence: older saves store only HP here.
  const species=['briarhart','mistlynx','tidewyrm','slagboar','glowmoth','stormrook']
  const roster=()=>M.neutralClans?.flatMap(c=>c.types)??species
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
    const result={points,villages,blocked,seed:s.seed,fieldSites,economy:!!s.eco,originalDrops:s.eco?.originalDrops}
    targets.set(m,result)
    return result
  }
  // Camp sites do not replace a reward, an entrance or an objective. Derive
  // them from the original terrain so an earthquake cannot invalidate a save.
  function campSites(s){
    const data=catalog(s)
    if(data.camps)return data.camps
    const map=M.mapOf(s)
    const unavailable=new Set([...data.blocked,...data.points.keys(),...[
      ...map.loot,...map.landmarks??[],...map.economy?.plots??[],...map.docks??[],...map.sanctums??[],
      ...(map.terrainEvents??[]).flatMap(e=>[e.enter,...e.changes].filter(Boolean))
    ].map(key)])
    const camps=new Map(),paths=new Set()
    for(const z of M.realms(map)){
      const {tiles}=map.layers[z]
      tiles.forEach((row,y)=>{
        for(let x=0;x<row.length;x++){
          const p={x,y,z}
          if(unavailable.has(key(p)))continue
          if('.frhbwc'.includes(row[x]))paths.add(key(p))
          if(!'.frh'.includes(row[x]))continue
          camps.set(key(p),{kind:'camp',...p,title:text('中立营地','Neutral camp')})
        }
      })
    }
    data.paths=paths
    return data.camps=camps
  }
  function campChoices(s){
    const map=M.mapOf(s),all=campSites(s),selected=new Map()
    const add=p=>{if(all.has(key(p)))selected.set(key(p),all.get(key(p)))}
    for(const p of s.wards??[])if(p.kind==='camp')add(p)
    for(const z of M.realms(map)){
      const {w,h}=map.layers[z]
      const candidates=[...all.values()].filter(p=>p.z===z)
      for(const [a,b] of [[.5,.5],[.25,.25],[.75,.75],[.25,.75],[.75,.25]]){
        if([...selected.values()].filter(p=>p.z===z).length>=5)break
        const anchor={x:Math.floor(w*a),y:Math.floor(h*b),z}
        const p=candidates.filter(q=>!selected.has(key(q))).sort((p,q)=>M.distance(p,anchor)-M.distance(q,anchor))[0]
        if(p)add(p)
      }
    }
    return [...selected.values()]
  }
  function guardTargets(s,includeCamps=false){
    const points=[...catalog(s).points.values()]
    if(includeCamps)points.push(...campChoices(s))
    return points.map(p=>({...p,title:{...p.title}}))
  }
  function wardTriggers(s){
    return {
      round:{label:text('回合达到','From round'),max:99},
      fragments:{label:text('我方碎片达到','Our map pieces'),max:3},
      villages:{label:text('我方村庄达到','Our villages'),max:catalog(s).villages},
      near:{label:text('目标距驻地不超过','Target within hexes of post'),max:8},
    }
  }
  function validOrder(s,o){
    if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).length!==3)return false
    const {target,trigger,value}=o,limits=wardTriggers(s)
    return (Number.isInteger(target)&&target>0&&target<s.nextId||target==='carrier'&&!!s.mission&&M.mapOf(s).quest?.kind==='escort')&&
      typeof trigger==='string'&&Object.hasOwn(limits,trigger)&&Number.isInteger(value)&&value>0&&value<=limits[trigger].max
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
  const record=(p,type,terms)=>({kind:p.kind,x:p.x,y:p.y,z:p.z,type,terms:{...terms},
    ...(p.order?{order:{...p.order}}:{})})
  function defaultWard(s,p,style='varied'){
    const {kind,x,y,z}=p
    const list=s.atlas===2||s.vintage?species:roster()
    const type=list[(x+3*y+z+s.chapter)%list.length]
    let terms
    if(!s.eco)terms={gold:36,hp:100}
    else if(style==='tribute')terms={gold:24,wood:7,gem:3,hp:90}
    else if(style==='valor')terms={promoted:1,attack:26,hp:90}
    else if(style==='civic')terms={capital:3,buildings:3,hp:85}
    else if(kind==='camp')terms={gold:22,attack:24,hp:90}
    else if(kind==='village')terms={capital:2,buildings:2,hp:95}
    else if(kind==='node')terms={gold:18,stone:6,wood:6,hp:90}
    else if(kind==='cache')terms={attack:24,hp:100,gold:12}
    else terms={promoted:1,equipped:1,hp:90}
    return record(p,type,terms)
  }
  // Match the chosen race to one mobile company and, if enabled, its local
  // counterpart guarding a resource. Slot IDs stay fixed across promotions.
  function addExpeditionCamp(s,result,neutral,hunt,style){
    const clans=M.neutralClans
    const slot=(s.seed+5*s.chapter)>>>0
    const clan=neutral==='random'?clans[slot%clans.length]:clans.find(c=>c.id===neutral)
    const map=M.mapOf(s)
    const escort=hunt==='carrier'&&map.quest?.kind==='escort'
    const rival=hunt==='rival'&&s.units.find(u=>u.side&&u.type==='leader')
    const lord=s.units.find(u=>!u.side&&u.type==='leader')
    const target=escort?'carrier':rival?.id??lord.id
    const anchor=escort?map.sites[0]:rival||lord
    const layer=map.layers[anchor.z??0]
    const center={x:layer.w>>1,y:layer.h>>1,z:anchor.z??0}
    const patrol=rival||hunt==='lord'||escort||hunt==='pieces'
    const distance=escort?3:4
    const score=p=>patrol?3*Math.abs(M.distance(p,anchor)-distance)+M.distance(p,center):M.distance(p,center)
    const candidates=[...campSites(s).values()].filter(p=>p.z===center.z)
    candidates.sort((a,b)=>score(a)-score(b))
    if(!candidates.length)return
    const camp=defaultWard(s,candidates[0],style)
    const branch=(slot>>>1)%2
    camp.type=clan.types[branch]
    if(result.length)result[0].type=clan.types[1-branch]
    if(patrol)camp.order={target,trigger:hunt==='pieces'?'fragments':escort||rival?'round':'near',value:escort?1:hunt==='pieces'?2:rival?3:4}
    result.push(camp)
  }
  function initialWards(s){
    if(s.vintage)return []
    const map=M.mapOf(s)
    if(!s.config){
      const wards=(map.wards??[]).map(w=>record(w,w.type,w.terms))
      if(pactPlan(s)?.camp){
        const post=pactPost(s)
        if(post)wards.push(post)
      }
      return wards
    }
    const {guarding:style,neutral,hunt}=M.stageConfig(s.config,s.chapter)
    if((!style||style==='treasure')&&(!neutral||neutral==='off'))return []
    const list=guardTargets(s),result=[]
    if(style&&style!=='treasure')for(const kind of ['village','node','fragment','cache']){
      const pool=list.filter(p=>p.kind===kind)
      if(!pool.length)continue
      const p=pool[(s.seed+result.length*7+s.chapter)%pool.length]
      result.push(defaultWard(s,p,style))
    }
    if(neutral&&neutral!=='off')addExpeditionCamp(s,result,neutral,hunt,style)
    return result
  }
  function validWards(s,wards){
    if(!Array.isArray(wards))return false
    if(!wards.length)return true
    const {points}=catalog(s)
    if(wards.length>points.size+15)return false
    const seen=new Set()
    let camps=0
    for(const w of wards){
      if(!w||!roster().includes(w.type)||![w.x,w.y,w.z].every(Number.isInteger))return false
      if(Object.keys(w).length!==(w.order?7:6)||w.order!==undefined&&!validOrder(s,w.order))return false
      if(w.kind==='camp'&&++camps>15)return false
      const p=(w.kind==='camp'?campSites(s):points).get(key(w))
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
    return w&&(w.kind==='camp'?campSites(s):catalog(s).points).get(key(w))
  }
  const waiting=p=>({phase:'waiting',hp:M.stats(p).hp})
  // Story contracts are attached to a specific post, never to an arbitrary
  // recruit of the same species. Only the small progress record is saved.
  function pactPlan(s){
    if(s.config||s.vintage||s.atlas===2||!M.pactPlans)return
    const chapter=s.campaign==='dusk'?M.mapOf(s).duskIndex:s.chapter+1
    return M.pactPlans[(s.campaign||'dawn')+chapter]
  }
  function pactPost(s){
    const plan=pactPlan(s)
    if(!plan)return
    const {type,camp}=plan
    if(camp){
      // A seeded supply drop may already occupy the proposed resting place.
      // Only a live board knows the final location of the camp.
      if(!s.wild)return
      const excluded=M.mapOf(s).wards??[]
      const post=[...campSites(s).values()].filter(p=>p.z===(camp.z??0)&&!excluded.some(w=>key(w)===key(p)))
        .sort((a,b)=>M.distance(a,camp)-M.distance(b,camp))[0]
      return post&&record({...post,order:camp.order},type,camp.terms)
    }
    return M.mapOf(s).wards?.find(w=>w.type===type)??sites(s).find(w=>w.type===type)
  }
  function bindPact(s){
    const post=pactPost(s)
    if(!post)return
    const den=sites(s).concat(s.wards).findIndex(w=>w.type===post.type&&key(w)===key(post)&&w.kind===post.kind)
    if(den>=0)s.pact={den,ally:0,progress:0,used:0}
  }
  function validPact(s){
    const p=s.pact,post=pactPost(s)
    if(!post||!p||Object.keys(p).length!==4)return false
    const {den,ally,progress,used}=p,w=sites(s)[den]??wardAt(s,den),g=s.wild[den]
    if(![den,ally,progress,used].every(n=>Number.isInteger(n)&&n>=0)||progress>9999||used>9999||
       !w||!g||w.type!==post.type||key(w)!==key(post)||w.kind!==post.kind)return false
    if(pactPlan(s).valid?.(s,p)===false)return false
    if(g.phase!=='bound')return ally===0
    const u=s.units.find(v=>v.id===ally)
    return ally>0&&ally<s.nextId&&(!u||!u.side&&u.type===post.type)
  }
  function pactGuard(s){
    if(s.pact&&active(s.wild[s.pact.den]))return guardian(s,s.pact.den)
  }
  function pactUnit(s){
    if(s.pact)return pactGuard(s)??s.units.find(u=>u.id===s.pact.ally&&!u.side&&u.hp>0)
  }
  function pactInfo(s){
    if(!s.pact)return
    const {den}=s.pact,unit=pactUnit(s),plan=pactPlan(s)
    const {type,title,task,reward}=plan
    const phase=s.wild[den].phase
    const status=plan.stationary&&!s.pact.used&&phase!=='waiting'?
      (phase==='angry'?text('守卫被激怒，协助暂停','Angry guard · help suspended'):text('守卫已离岗，无法借力','Post vacated · help unavailable')):
      plan.status(s,s.pact)
    return {den,type,title,task,reward,status,phase,unit,
      visible:!!unit&&(!s.fog||M.explored(s,unit))}
  }
  function pactReport(events,zh,en){
    events.push({kind:'objective',op:'pact',side:0,message:text(zh,en)})
  }
  function pactStep(s,hook,...args){
    if(s.pact&&s.phase==='playing')pactPlan(s)?.[hook]?.(s,s.pact,...args)
  }
  function setWards(s,wards){
    if(s.round!==1||s.side||s.phase!=='playing'||!validWards(s,wards))return false
    if(wards.some(w=>w.order&&w.order.target!=='carrier'&&!s.units.some(u=>u.id===w.order.target)))return false
    const proposed={...s,wards:wards.map(w=>record(w,w.type,w.terms)),
      wild:s.wild.slice(0,sites(s).length).concat(wards.map(waiting))}
    if(s.pact&&s.pact.den>=sites(s).length){
      delete proposed.pact
      bindPact(proposed)
    }
    if(!validWild(proposed))return false
    s.wards=proposed.wards
    s.wild=proposed.wild
    if(proposed.pact)s.pact=proposed.pact
    else delete s.pact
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
      if(s.atlas===3)bindPact(s)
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
    const post=sites(s)[i]??wardAt(s,i),{type}=post
    const {x,y,z}=s.wild[i].at??post
    return {x,y,z,type,id:-i-1,wild:i,side:4,hp:s.wild[i].hp,mp:0,xp:0,branch:0,acted:false}
  }
  const wildUnits=s=>s.wild?.flatMap((p,i)=>active(p)?[guardian(s,i)]:[])??[]
  function wildAt(s,p){
    if(!s.wild)return
    const treasure=sites(s)
    const i=s.wild.findIndex((v,j)=>active(v)&&!M.distance(v.at??treasure[j]??s.wards[j-treasure.length],p))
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
  function orderedTarget(s,i){
    const post=wardAt(s,i),order=post?.order
    if(!order&&s.pact?.den===i&&s.wild[i].phase==='waiting')return pactPlan(s)?.target?.(s,s.pact)
    if(!order||!active(s.wild[i]))return
    const id=order.target==='carrier'?s.mission?.carrier:order.target
    const target=s.units.find(u=>u.id===id&&u.hp>0)
    if(!target)return
    const {trigger,value}=order
    if(trigger==='round'&&s.round>=value||
       trigger==='fragments'&&M.fragments(s)>=value||
       trigger==='villages'&&Object.values(s.villages).filter(side=>!side).length>=value||
       trigger==='near'&&M.distance(post,target)<=value)return target
  }
  function aggressors(s,i){
    return (s.wild[i].aggressors??[]).filter(id=>s.units.some(u=>u.id===id&&u.hp>0))
  }
  function clearWildTargets(s){
    s.wild?.forEach((g,i)=>{
      if(!g.aggressors?.length)return
      g.aggressors=aggressors(s,i)
      if(!g.aggressors.length)g.phase='waiting'
    })
  }
  function wildAlert(s,i){
    const marked=orderedTarget(s,i)
    return !!marked&&(!marked.side||!s.fog||M.explored(s,marked))||
      aggressors(s,i).some(id=>!s.fog||M.explored(s,s.units.find(u=>u.id===id)))
  }
  function wildInfo(s,i,id){
    if(!Number.isInteger(i)||!s.wild?.[i])return null
    const unit=guardian(s,i),site=wildSite(s,i),{phase}=s.wild[i]
    const u=s.units.find(x=>x.id===id&&x.side===s.side)
    const checks=terms(s,i,u)
    const qualified=checks.every(c=>c.value>=c.required)
    const adjacent=!!u&&M.distance(u,unit)===1
    const ready=!!u&&!u.acted&&s.phase==='playing'&&active(s.wild[i])&&(!!s.side||!s.fog||M.explored(s,unit))
    const previews=ready?M.stats(u).attacks.map(a=>M.inReach(s,u,unit,a.reach)?M.forecast(s,u,unit,a):null):[]
    const item=site?.kind==='fragment'?'fragment':sites(s)[i]?.item
    const abandoned=!!s.wild[i].byEnemy&&(site?.kind==='cache'?s.eco.caches.some(p=>key(p)===key(unit)):!!M.lootAt(s,unit))
    const marked=orderedTarget(s,i)
    return {unit,phase,checks,qualified,adjacent,ready,item,site,sealed:!i&&M.fragments(s)<3,abandoned,
      order:wardAt(s,i)?.order??(marked?{target:marked.id,trigger:'pact'}:undefined),ordered:!!marked,aggressors:aggressors(s,i),
      tamed:!s.side&&ready&&adjacent&&qualified,previews}
  }
  function resolve(s,u,unit,phase,events){
    const {wild:i,type,x,y,z}=unit
    const defeatedByFoe=!!u.side&&phase==='fallen'
    const extra=defeatedByFoe?{byEnemy:true}:{}
    s.wild[i]={phase,hp:0,...extra,...(s.wild[i].at?{at:s.wild[i].at}:{})}
    const keeper=M.expeditionHero?.(s,'tess')
    const reserve=!keeper||(keeper.z??0)!==(z??0)
    const ally=phase==='bound'?M.spawn(s,{x,y,z,type,side:0},reserve):null
    if(ally&&s.pact?.den===i)s.pact.ally=ally.id
    events.push({kind:phase,id:u.id,ally:ally?.id,type,den:i,x,y,z,...extra})
    const site=wildSite(s,i)
    if(defeatedByFoe||site?.kind==='camp')return
    if(site?.kind==='village'){
      if(ally)events.push({kind:'capture',id:ally.id,side:0,x,y,z})
    }else if(site?.kind==='node'){
      if(ally)M.ecoArrive(s,ally,events)
    }else if(site?.kind==='cache')M.ecoArrive(s,{...u,x,y,z},events)
    else M.pickup(s,{...u,x,y,z},events)
  }
  function aftermath(s,u,unit,events,provoked=false){
    if(!unit.hp)return resolve(s,u,unit,'fallen',events)
    const g=s.wild[unit.wild],ids=aggressors(s,unit.wild)
    // A counter against a mission attack never creates a permanent grudge.
    if(provoked&&u.hp&&!ids.includes(u.id))ids.push(u.id)
    g.hp=unit.hp
    g.aggressors=ids
    g.phase=ids.length?'angry':'waiting'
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
      aftermath(s,u,unit,events,true)
    }
    return true
  }
  const radius=4
  const position=({x,y,z})=>({x,y,z})
  // As for ordinary moves, transit does not claim an asset. Keep objectives,
  // portals, future reinforcements and supplies free of resting patrols.
  function patrol(s,unit,home,targets,events){
    const rank=M.stats(unit),g=s.wild[unit.wild]
    const nearby=targets.filter(u=>M.distance(home,u)<=radius+rank.reach)
    if(!nearby.length&&!g.at||nearby.some(u=>M.inReach(s,unit,u,rank.reach)))return
    const blocked=new Set([...M.wildUnits(s),...s.eco?.caches??[]].map(key))
    campSites(s)
    const cells=catalog(s).paths
    const allowed=p=>M.distance(home,p)<=radius
    const canStop=p=>cells.has(key(p))&&!blocked.has(key(p))&&M.canStand(s,p,unit)
    // Look past a one-turn detour around a screen or a river. Only commit
    // the part of the path that fits this unit's actual movement allowance.
    const steps=M.routes(s,{...unit,mp:radius*6},null,false,allowed)
    // Move the shortest distance needed for a strike. Otherwise close on
    // the nearest marked unit, or walk home when all contracts have lapsed.
    function score(p){
      if(!nearby.length)return 100*M.distance(p,home)+p.cost
      let best=Infinity
      for(const u of nearby){
        const d=M.distance(p,u)
        best=Math.min(best,(M.inReach(s,{...unit,...position(p)},u,rank.reach)?0:100*d)+p.cost)
      }
      return best
    }
    let dest=steps.get(key(unit)),best=score(dest)
    for(const p of steps.values()){
      if(!canStop(p))continue
      const value=score(p)
      if(value<best){dest=p;best=value}
    }
    while(dest.prev&&(dest.cost>rank.mp||!canStop(dest)))dest=dest.prev
    if(!dest.cost)return
    const path=[]
    for(let step=dest;step.prev;step=step.prev)path.push(position(step))
    events.push({kind:'move',id:unit.id,from:position(unit),path:path.reverse()})
    Object.assign(unit,position(dest))
    if(key(unit)===key(home))delete g.at
    else g.at=position(unit)
  }
  function wildTurn(s,events){
    for(const unit of wildUnits(s)){
      if(s.phase!=='playing')break
      const i=unit.wild,g=s.wild[i],post=wardAt(s,i),marked=orderedTarget(s,i)
      if(g.phase!=='angry'&&!marked&&!g.at)continue
      // Old saves had no way to identify the provocateur. Never substitute
      // another member of that army when a target is dead or unknown.
      const ids=aggressors(s,i)
      if(g.phase==='angry'){
        g.aggressors=ids
        if(!ids.length)g.phase='waiting'
      }
      const targets=s.units.filter(u=>u===marked||ids.includes(u.id))
      if(post?.kind==='camp')patrol(s,unit,post,targets,events)
      let choice
      for(const u of targets){
        for(const a of M.stats(unit).attacks){
          if(!M.inReach(s,unit,u,a.reach))continue
          const odds=M.forecast(s,unit,u,a)
          const score=M.expected(odds.attacker)-M.expected(odds.defender)*.3+(M.expected(odds.attacker)>=u.hp?10:0)
          if(!choice||score>choice.score)choice={u,score,odds}
        }
      }
      if(!choice)continue
      if(!choice.u.side&&s.fog)M.revealFog(s,null,events,unit)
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
    if(!s.wild)return
    if(s.side&&!s.wards?.some(w=>w.order)&&!s.wild.some(g=>g.aggressors?.length))return
    const needed=requiredGuards(s)
    let best=0,choice
    for(const v of wildUnits(s)){
      const required=needed.has(key(v))
      const marked=orderedTarget(s,v.wild)
      const threatened=marked?.side===s.side||aggressors(s,v.wild).some(id=>s.units.some(u=>u.id===id&&u.side===s.side))
      if(s.side&&!threatened)continue
      for(const u of s.units){
        if(u.side!==s.side||u.acted||!M.inReach(s,u,v))continue
        if(!required&&!threatened&&M.distance(u,v)>1)continue
        const info=wildInfo(s,v.wild,u.id)
        const action={kind:'encounter',id:u.id,den:v.wild}
        if(info.tamed){
          if(!info.checks.some(c=>c.spend))return action
          if(!required)continue
          action.decline=true
        }
        if(!required&&!threatened)continue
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
    if(s.pact!==undefined&&!validPact(s))return false
    const occupied=new Set(s.units.map(key))
    return s.wild.every((g,i)=>{
      const p=sites(s)[i]??wardAt(s,i),site=wildSite(s,i)
      if(!g||!Number.isInteger(g.hp))return false
      if(g.at!==undefined){
        if(site?.kind!=='camp'||!g.at||Object.keys(g.at).length!==3||
           ![g.at.x,g.at.y,g.at.z].every(Number.isInteger)||M.distance(g.at,p)>radius||
           !catalog(s).paths.has(key(g.at))||!M.canStand(s,g.at,p))return false
      }
      if(g.byEnemy!==undefined&&(g.byEnemy!==true||g.phase!=='fallen'))return false
      if(g.aggressors!==undefined&&(!active(g)||!Array.isArray(g.aggressors)||
          g.aggressors.some(id=>!Number.isInteger(id)||id<=0||id>=s.nextId)||
          new Set(g.aggressors).size!==g.aggressors.length||!!g.aggressors.length!==(g.phase==='angry')))return false
      if(!active(g)){
        if(!['bound','fallen'].includes(g.phase)||g.hp)return false
        if(g.byEnemy)return true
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
      const cell=key(g.at??p)
      if(occupied.has(cell)||site?.kind==='camp'&&s.eco?.caches.some(c=>key(c)===cell))return false
      occupied.add(cell)
      return (site||!collected(s,p))&&g.hp>0&&g.hp<=max&&(g.phase!=='waiting'||g.hp===max||!!g.aggressors)
    })
  }
  Object.assign(M,{pactPlan,pactPost,pactUnit,pactGuard,pactInfo,pactStep,pactReport,
    initWild,upgradeTravel,wildUnits,wildAt,wildInfo,wildAct,wildTurn,wildAI,validWild,
    guardTargets,wardLimits,wardLabels,defaultWard,setWards,wildSite,requiredGuards,wardTriggers,orderedTarget,clearWildTargets,wildAlert})
})()

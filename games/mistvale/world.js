// Terrain events are declarative. Saves contain indices into the chapter, never replacement maps.
;(() => {
  'use strict'
  const M=globalThis.MV
  const key=p=>M.villageKey(p)
  const land=(map,p)=>map.layers[p.z??0]?.tiles[p.y]?.[p.x]
  const text=(zh,en)=>({zh,en})
  const requireValid=value=>{if(!value)throw Error('Invalid world configuration')}
  function readWorld(input){
    const object=v=>v&&typeof v==='object'&&!Array.isArray(v)
    const keys=(v,names)=>requireValid(object(v)&&Object.keys(v).every(k=>names.includes(k)))
    keys(input,['events','docks','sanctums'])
    const point=p=>{
      const {x,y,z=0}=p
      requireValid([x,y,z].every(n=>Number.isInteger(n)&&n>=0)&&x<64&&y<64&&z<3)
      return {x,y,z}
    }
    const words=v=>{
      if(typeof v==='string')v=text(v,v)
      requireValid(object(v)&&[v.zh,v.en].every(s=>typeof s==='string'&&s.trim()&&s.length<=120&&!/[<>&\x00-\x1f]/.test(s)))
      return text(v.zh,v.en)
    }
    for(const list of Object.values(input))requireValid(Array.isArray(list)&&list.length<=16)
    const world={}
    if(input.docks){
      requireValid(M.validDocks(input.docks))
      world.docks=input.docks.map(p=>{
        keys(p,['x','y','z','kind','cost','buffs'])
        return {...point(p),kind:p.kind,...(p.cost?{cost:structuredClone(p.cost)}:{}),...(p.buffs?{buffs:structuredClone(p.buffs)}:{})}
      })
    }
    if(input.sanctums)world.sanctums=input.sanctums.map(p=>{
      keys(p,['x','y','z','kind'])
      requireValid(['harvest','bastion','spring'].includes(p.kind))
      return {...point(p),kind:p.kind}
    })
    if(input.events)world.events=input.events.map(e=>{
      keys(e,['enter','by','round','name','message','changes'])
      requireValid(Array.isArray(e.changes)&&e.changes.length>0&&e.changes.length<=48)
      const changes=e.changes.map(p=>{
        keys(p,['x','y','z','tile'])
        requireValid(['.','r','h','f','m','w','c','b'].includes(p.tile))
        return {...point(p),tile:p.tile}
      })
      requireValid(new Set(changes.map(key)).size===changes.length)
      const row={name:words(e.name),message:words(e.message??e.name),changes}
      if(e.round!==undefined){
        requireValid(Number.isInteger(e.round)&&e.round>=2&&e.round<=99&&!('enter' in e)&&!('by' in e))
        return {...row,round:e.round}
      }
      keys(e.enter,['x','y','z'])
      const by=e.by??'lord'
      requireValid(['lord','hero','ally'].includes(by))
      return {...row,enter:point(e.enter),by}
    })
    return world
  }

  function setupWorld(map,config){
    const custom=config.world??{}, mode=config.frontier
    const enable=part=>mode==='all'||mode===part
    const occupied=new Set([...map.spawns,...map.veterans,...map.loot,map.treasure,...(map.sites??[]),
      ...map.portals.flatMap(p=>[p.a,p.b]),...(map.puzzles??[]),...(map.waves??[]).flatMap(w=>w.spawns)]
      .filter(Boolean).map(key))
    const available=p=>M.realms(map).includes(p.z)&&!!land(map,p)
    const place=p=>{
      requireValid(available(p)&&!occupied.has(key(p))&&'.fhrb'.includes(land(map,p)))
      occupied.add(key(p))
    }
    const docks=map.docks=[...(custom.docks??[])]
    const sanctums=map.sanctums=[...(custom.sanctums??[])]
    const events=map.terrainEvents=[...(custom.events??[])]
    if(!M.battle(map))requireValid(!sanctums.length&&docks.every(d=>Object.keys(d.cost??{}).every(k=>k==='gold')))
    for(const p of [...docks,...sanctums])place(p)
    for(const e of events){
      if(e.enter)place(e.enter)
      if(e.round)requireValid(e.round<=map.limit)
    }
    // A rampart or keep may fall, but do not bury fixed objectives or spawn waves.
    const protectedTiles=new Set(occupied)
    for(const p of map.spawns)protectedTiles.delete(key(p))
    for(const e of events)for(const p of e.changes){
      requireValid(available(p)&&land(map,p)!=='v'&&!protectedTiles.has(key(p)))
      occupied.add(key(p))
    }
    const homes=map.spawns.filter(u=>u.type==='leader')
    const start=homes.find(u=>!u.side)
    const center={x:map.w>>1,y:map.h>>1,z:0}
    const bank=[],river=[],walls=[]
    for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++){
      const p={x,y,z:0},tile=land(map,p)
      if(occupied.has(key(p)))continue
      if('.rhf'.includes(tile))bank.push(p)
      if(tile==='w')river.push(p)
      if(tile==='c'&&homes.some(u=>u.side&&M.distance(p,u)===1))walls.push(p)
    }
    const nearest=(list,p)=>list.slice().sort((a,b)=>M.distance(a,p)-M.distance(b,p))
    const pick=(list,target,min=0)=>{
      const p=nearest(list,target).find(p=>!occupied.has(key(p))&&M.distance(p,target)>=min)
      if(p)occupied.add(key(p))
      return p
    }
    // Docks and special sites never consume the random stream used by terrain or battles.
    if(enable('passages')&&!custom.docks){
      const coast=bank.filter(p=>M.neighbors(p.x,p.y).some(q=>land(map,q)==='w'))
      for(const home of homes){
        const berth=pick(coast,home)
        if(berth)docks.push({...berth,kind:'ship'})
        const perch=pick(bank,home,2)
        if(perch)docks.push({...perch,kind:'air'})
      }
    }
    if(enable('sanctums')&&!custom.sanctums&&M.battle(map)){
      const targets=[start,center,homes[1]??center]
      for(const [i,kind] of ['harvest','bastion','spring'].entries()){
        const candidates=bank.filter(p=>sanctums.every(q=>M.distance(p,q)>=4))
        const p=pick(candidates,targets[i],i===1?0:4)
        if(p)sanctums.push({...p,kind})
      }
    }
    if(enable('events')&&!custom.events){
      const house=pick(bank,start,3)
      // Lift a complete crossing, including the far bank of wide rivers.
      const links=[]
      for(const p of nearest(river,center)){
        let left=p.x,right=p.x
        while(map.tiles[p.y][left-1]==='w')left--
        while(map.tiles[p.y][right+1]==='w')right++
        if(!left||right>=map.w-1||[left-1,right+1].some(x=>map.tiles[p.y][x]==='m'))continue
        for(let x=left;x<=right;x++)links.push({...p,x,tile:'b'})
        break
      }
      if(!links.length)for(const p of nearest(bank,center).filter(p=>!occupied.has(key(p))&&land(map,p)!=='h').slice(0,3))links.push({...p,tile:'h'})
      if(house&&links.length)events.push({enter:house,by:'lord',name:text('震钟小屋','Seismic bell house'),
        message:links[0].tile==='b'?text('领主敲响震钟，河底石脊升起，形成一座新桥。','The bell raised a stone crossing from the riverbed.'):
          text('震钟唤起岩脊。占据新高地可俯射。','The bell raised a ridge. Occupy it for high ground.'),changes:links})
      if(walls.length)events.push({round:5,name:text('城墙坍塌','Rampart collapse'),
        message:text('余震震落外墙，破口不再提供掩护和招募位。','Aftershocks opened a breach. Ruined walls no longer provide cover or muster hexes.'),
        changes:homes.filter(u=>u.side).flatMap(h=>nearest(walls.filter(p=>M.distance(h,p)===1),center).slice(0,2).map(p=>({...p,tile:'r'})))})
    }
  }

  // Reuse immutable layers during pathfinding and across undo/redo. Overlay only
  // the rows that changed so water depth and renderer caches get a fresh key.
  const variants=new WeakMap(), known=new WeakMap()
  function shiftedMap(base,state){
    const hit=known.get(state)
    if(hit?.base===base)return hit.map
    let cache=variants.get(base)
    if(!cache)variants.set(base,cache=new Map())
    const signature=JSON.stringify(state)
    let map=cache.get(signature)
    if(!map){
      const layers=base.layers.slice()
      for(const index of state.fired)for(const p of base.terrainEvents[index].changes){
        if(state.waiting.includes(key(p))&&'wm'.includes(p.tile))continue
        const z=p.z??0
        if(layers[z]===base.layers[z])layers[z]={...layers[z],tiles:layers[z].tiles.slice()}
        const rows=layers[z].tiles,row=rows[p.y]
        rows[p.y]=row.slice(0,p.x)+p.tile+row.slice(p.x+1)
      }
      map={...base,layers,tiles:layers[0].tiles}
      if(cache.size>=32)cache.delete(cache.keys().next().value)
      cache.set(signature,map)
    }
    known.set(state,{base,map})
    return map
  }
  const occupied=(s,k)=>s.units.some(u=>key(u)===k)
  function triggerTerrain(s,u,events){
    if(u?.side)return
    const map=M.mapOf(s)
    map.terrainEvents.forEach((e,index)=>{
      if(s.shifts.fired.includes(index))return
      if(!u?e.round!==s.round:!e.enter||M.distance(u,e.enter)!==0||
        e.by==='lord'&&u.type!=='leader'||e.by==='hero'&&!M.heroInfo(u))return
      const waiting=new Set(s.shifts.waiting)
      for(const p of e.changes){
        if('wm'.includes(p.tile)&&occupied(s,key(p)))waiting.add(key(p))
        else waiting.delete(key(p))
      }
      s.shifts={fired:[...s.shifts.fired,index],waiting:[...waiting]}
      events.push({kind:'terrain',index,side:0,round:s.round,message:e.message,...e.changes[0]})
    })
  }
  // Don't entomb a standing unit. The dangerous cell changes immediately on departure.
  function releaseTerrain(s,events){
    const waiting=s.shifts.waiting.filter(k=>occupied(s,k))
    if(waiting.length===s.shifts.waiting.length)return
    s.shifts={...s.shifts,waiting}
    events.push({kind:'terrain',side:0,round:s.round,message:text('最后的地面已塌落。','The vacated ground gave way.')})
  }
  function validShifts(s,map){
    const v=s.shifts
    if(!v||!map.terrainEvents?.length||!Array.isArray(v.fired)||!Array.isArray(v.waiting)||
      Object.keys(v).length!==2||new Set(v.fired).size!==v.fired.length||new Set(v.waiting).size!==v.waiting.length)return false
    const last=new Map()
    let round=1
    for(const i of v.fired){
      if(!Number.isInteger(i)||!map.terrainEvents[i])return false
      const e=map.terrainEvents[i]
      if(e.round&&(e.round<round||e.round>s.round))return false
      if(e.round)round=e.round
      for(const p of e.changes)last.set(key(p),p.tile)
    }
    if(map.terrainEvents.some((e,i)=>e.round<=s.round&&!v.fired.includes(i)))return false
    return v.waiting.every(k=>last.has(k)&&'mw'.includes(last.get(k))&&occupied(s,k))
  }
  Object.assign(M,{readWorld,setupWorld,shiftedMap,triggerTerrain,releaseTerrain,validShifts})
})()

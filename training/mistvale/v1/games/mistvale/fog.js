// Permanent exploration belongs to one battle. 1 means an unexplored hex.
// Each visible layer is a short immutable string, so undo and JSON saves need
// no snapshot of the actual terrain, even after a quake.
;(() => {
  'use strict'
  const M=globalThis.MV
  const valid=ok=>{if(!ok)throw Error('Invalid exploration fog')}
  const integer=(n,lo,hi)=>Number.isInteger(n)&&n>=lo&&n<=hi
  const object=(o,keys)=>valid(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>keys.includes(k)))
  function readFog(value){
    if(['off','partial','all'].includes(value))return value
    object(value,['mode','sight','areas','clear'])
    const {mode,sight=3}=value
    valid(['areas','all'].includes(mode)&&integer(sight,2,6))
    function circles(list){
      valid(Array.isArray(list)&&list.length<=48)
      return list.map(p=>{
        object(p,['x','y','z','radius'])
        const {x,y,z=0,radius=0}=p
        valid(integer(x,0,63)&&integer(y,0,63)&&integer(z,0,2)&&integer(radius,0,63))
        return {x,y,z,radius}
      })
    }
    const out={mode,sight}
    if(mode==='areas'){
      out.areas=circles(value.areas)
      valid(out.areas.length)
    }else valid(value.areas===undefined)
    if(value.clear!==undefined)out.clear=circles(value.clear)
    return out
  }
  function setupFog(map,setting){
    if(!setting||setting==='off')return
    if(setting==='partial'){
      // Hide a river crossing and the approaches to rival territory. Preserve
      // the starting shore and vary the flanks with the direction of play.
      const home=map.spawns.find(u=>!u.side&&u.type==='leader')
      const across=home.x<map.w/2?1:-1
      const areas=M.realms(map).flatMap(z=>{
        const {w,h}=map.layers[z]
        const size=Math.floor(h*.34)
        return [
          {x:w>>1,y:Math.floor(h*(home.y<h/2?.62:.38)),z,radius:size},
          {x:(w>>1)+across*Math.floor(w*.32),y:Math.floor(h*(home.y<h/2?.28:.72)),z,radius:size},
        ]
      })
      setting={mode:'areas',sight:3,areas}
    }
    const plan=setting==='all'?{mode:'all',sight:3}:readFog(setting)
    for(const p of [...plan.areas??[],...plan.clear??[]]){
      valid(M.realms(map).includes(p.z)&&map.layers[p.z].tiles[p.y]?.[p.x])
    }
    map.fog=plan
  }
  const fogRules=map=>map.fog??(!map.rules?M.chapterFog?.(map):null)
  const previews=new WeakMap(), cache=new WeakMap()
  const mapFor=s=>previews.get(s)??M.mapOf(s)
  function fogMap(s,z=0){
    if(!s?.fog?.[z])return null
    let data=cache.get(s.fog)
    if(!data)cache.set(s.fog,data=[])
    return data[z]??=Uint8Array.from(s.fog[z])
  }
  function explored(s,p){
    if(!s?.fog||!p)return true
    const z=p.z??0,mask=s.fog[z]
    if(!mask)return true
    const {w,h}=mapFor(s).layers[z]
    return p.x>=0&&p.x<w&&p.y>=0&&p.y<h&&mask[p.y*w+p.x]==='0'
  }
  function fogStatus(s,z=0){
    const mask=s.fog?.[z]
    if(!mask)return null
    let unknown=0
    for(let i=0;i<mask.length;i++)unknown+=mask[i]==='1'
    return {total:mask.length,known:mask.length-unknown,percent:Math.floor(100*(mask.length-unknown)/mask.length)}
  }
  function circle(layer,p,radius,each){
    for(let x=Math.max(0,p.x-radius);x<=Math.min(p.x+radius,layer.w-1);x++){
      for(let y=Math.max(0,p.y-radius);y<=Math.min(p.y+radius,layer.h-1);y++){
        const q={x,y,z:p.z??0}
        if(M.distance(p,q)<=radius)each(y*layer.w+x,q)
      }
    }
  }
  const masks=new WeakMap()
  function initialFog(map){
    if(masks.has(map))return masks.get(map)
    const plan=fogRules(map)
    if(!plan)return
    const layers=map.layers.map((layer,z)=>{
      if(!M.realms(map).includes(z))return null
      const cells=new Uint8Array(layer.w*layer.h)
      if(plan.mode==='all')cells.fill(1)
      for(const p of plan.areas??[])if((p.z??0)===z)circle(layer,p,p.radius,i=>{cells[i]=1})
      for(const p of plan.clear??[])if((p.z??0)===z)circle(layer,p,p.radius,i=>{cells[i]=0})
      return cells.includes(1)?cells.join(''):null
    })
    masks.set(map,layers)
    return layers
  }
  function visionRadius(s,u,p=u){
    const map=mapFor(s),plan=fogRules(map)
    if(!plan)return 0
    const rank=M.stats(u)
    const tile=map.layers[p.z??0].tiles[p.y][p.x]
    const bonus=u.transport?.airborne||rank.mobility.fly?2:tile==='h'||tile==='k'||tile==='c'?1:0
    return Math.max(rank.reach,plan.sight+bonus)
  }
  function initFog(s,map=M.mapOf(s)){
    const initial=initialFog(map)
    if(initial){
      s.fog=initial.slice()
      revealFog(s)
    }
  }
  function fogPreview(map){
    if(!fogRules(map))return
    const s={units:map.spawns.filter(u=>!u.side).map(u=>({z:0,branch:0,...u}))}
    previews.set(s,map)
    initFog(s,map)
    return s
  }
  function revealFog(s,unit,events=[],contact){
    if(!s.fog)return
    const map=mapFor(s),updates=[]
    function disclose(p){
      const z=p.z??0,mask=s.fog[z]
      if(!mask)return
      const index=p.y*map.layers[z].w+p.x
      if(mask[index]!=='1')return
      updates[z]??=mask.split('')
      updates[z][index]='0'
    }
    function observe(u,p){
      const z=p.z??0
      if(!s.fog[z])return
      const layer=map.layers[z]
      disclose(p)
      const radius=visionRadius(s,u,p)
      circle(layer,p,radius,(i,q)=>{
        if((updates[z]??s.fog[z])[i]==='1'&&M.sight(s,p,q,layer.tiles))disclose(q)
      })
    }
    if(contact)disclose(contact)
    // Completing the treasure map reveals the cache itself, not the route.
    if(events.some(e=>e.kind==='loot'&&e.item==='fragment')&&M.fragments(s)===3)disclose(map.treasure)
    // A scout sees each crossed hex, including a transit-only water or peak.
    if(unit?.side===0){
      for(const e of events)if(e.kind==='move'&&e.id===unit.id)for(const p of e.path)observe(unit,p)
      observe(unit,unit)
    }
    if(!events.length||events.some(e=>['terrain','recruit','bound','turn'].includes(e.kind))){
      for(const u of s.units)if(!u.side)observe(u,u)
    }
    if(updates.length)s.fog=s.fog.map((mask,z)=>updates[z]?.join('')??mask)
  }
  function validFog(s,map){
    if(!s.fog)return s.fog===undefined&&!(s.config&&map.fog)
    const plan=initialFog(map)
    if(!plan||!Array.isArray(s.fog)||s.fog.length!==plan.length)return false
    for(const [z,start] of plan.entries()){
      const mask=s.fog[z]
      if(!start){if(mask!==null)return false;continue}
      if(typeof mask!=='string'||mask.length!==start.length||/[^01]/.test(mask))return false
      for(let i=0;i<mask.length;i++)if(start[i]==='0'&&mask[i]!=='0')return false
    }
    return s.units.every(u=>u.side||explored(s,u))
  }
  // A public objective may be announced, but never report an unseen unit's
  // actions or identify hidden reinforcements through the event log.
  function fogVisible(s,event,before=s){
    if(!s.fog||event.kind==='terrain'||event.kind==='rout'||event.kind==='turn')return true
    const find=id=>id<0
      ?s.wild[-id-1]?.at??M.wildUnits(s).find(u=>u.id===id)??M.wildUnits(before).find(u=>u.id===id)
      :s.units.find(u=>u.id===id)??before.units.find(u=>u.id===id)
    if(event.op==='domain')return explored(s,mapFor(s).sanctums[event.index])
    const unit=find(event.id)
    if((event.kind==='skill'||event.kind==='strike')&&!explored(s,find(event.target)))return false
    if(unit)return !unit.side||explored(s,unit)||event.target!==undefined&&find(event.target)?.side===0
    if(event.x!==undefined)return explored(s,event)
    if(event.kind==='objective'||event.kind==='scene')return true
    return !(event.side??before.side)
  }
  // Use the original deployment as a strategic heading. Once the opposing
  // keeps are charted, search the boundary of known terrain for stragglers.
  function scoutGoals(s,focus=0){
    const map=M.mapOf(s)
    const forts=map.spawns.filter(u=>u.side&&u.type==='leader'&&!explored(s,u))
    if(forts.length)return forts.some(u=>u.side===focus)?forts.filter(u=>u.side===focus):forts
    const frontier=[]
    for(const z of M.realms(map)){
      const {w,h,tiles}=map.layers[z],mask=s.fog[z]
      if(!mask)continue
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        if(mask[x+y*w]!=='1'||tiles[y][x]==='m')continue
        if(M.neighbors(x,y,z).some(q=>explored(s,q)))frontier.push({x,y,z})
      }
    }
    return frontier
  }
  Object.assign(M,{readFog,setupFog,fogRules,initFog,fogMap,explored,fogPreview,visionRadius,revealFog,fogStatus,validFog,fogVisible,scoutGoals})
})()

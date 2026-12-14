// A campaign description is also its portable save key. Terrain, landmarks and
// the objective graph are reconstructed from it, never from user-supplied code.
;(() => {
  'use strict'
  const M=globalThis.MV??={}
  const defaults={seed:2026, mode:'mixed', length:3, sides:3, size:1, difficulty:1,
    victory:'leaders', race:2, richness:2, puzzles:2, buildings:3, mixedCity:true,project:'off'}
  const options={
    mode:['war','puzzle','city','mixed'], race:[0,2,3,4,5,1], victory:['leaders','eliminate'],
    mixedCity:[true,false], size:[0,1,2,3,4], difficulty:[0,1,2], sides:[2,3,4],
    project:['off','either','trade','beacon'],
    guarding:['treasure','varied','tribute','valor','civic'],
    neutral:['off','random','antler','mist','reef','cinder','glow','thunder','prism','spore','sand'],
    hunt:['watch','lord','rival','pieces','carrier'],
    frontier:['off','all','passages','sanctums','events'],
    fog:['off','partial','all'],
    richness:[1,2,3], puzzles:[1,2,3], buildings:[2,3,4,5,6], length:[1,2,3,4,5,6,7,8],
  }
  const townFields=['actions','build','train','craft','trade','project']
  function readTownLimits(value){
    if(!value||typeof value!=='object'||Array.isArray(value)||
        !Object.entries(value).every(([key,n])=>townFields.includes(key)&&Number.isInteger(n)&&n>=0&&n<=999))
      throw Error('Invalid townLimits')
    return {...value}
  }
  function scenario(values={}) {
    if(!values||Array.isArray(values)||typeof values!=='object')throw Error('Invalid scenario')
    if(Object.hasOwn(values,'book')){
      const config=M.storyConfig(values.book)
      if(JSON.stringify(config)!==JSON.stringify(values))throw Error('Inconsistent story')
      return config
    }
    const config={...defaults}
    for(const [name,value] of Object.entries(values)){
      if(name==='stages')continue
      if(name==='fog'&&typeof value!=='string'){config.fog=M.readFog(value);continue}
      if(name==='world'){config.world=M.readWorld(value);continue}
      if(name==='townLimits'){
        config.townLimits=readTownLimits(value)
        continue
      }
      if(name==='seed' ? (value>>>0)!==value : !Object.hasOwn(options,name)||!options[name].includes(value))
        throw Error('Invalid campaign option '+name)
      config[name]=value
    }
    if(Object.hasOwn(values,'stages')){
      if(!Array.isArray(values.stages)||values.stages.length!==config.length)throw Error('Invalid itinerary')
      config.stages=values.stages.map(stage=>{
        if(stage===null)return null
        if(!stage||typeof stage!=='object'||Array.isArray(stage))throw Error('Invalid override')
        const local={...stage}
        for(const [key,v] of Object.entries(stage)){
          if(key==='fog'&&typeof v!=='string'){local.fog=M.readFog(v);continue}
          if(key==='world'){local.world=M.readWorld(v);continue}
          if(key==='townLimits'){
            local.townLimits=readTownLimits(v)
            continue
          }
          if(!Object.hasOwn(options,key)||key==='length'||!options[key].includes(v))throw Error('Invalid chapter setting')
        }
        return local
      })
    }
    return config
  }
  function stageConfig(config,index){
    const {stages,...common}=config
    return {...common,...stages?.[index]}
  }
  // The expedition may change its starting allies between chapters. Reuse
  // the twilight roster without granting Cinder's story-only Recall action.
  M.duskExpedition=(s,index=s.chapter)=>(s.config?.stages?.[index]?.race??s.config?.race)===1
  const tour=seed=>scenario({seed,length:4,mode:'mixed',stages:[
    {mode:'puzzle',size:0,puzzles:1,race:5,difficulty:0},
    {mode:'city',sides:2,buildings:4,race:3,richness:3,project:'either'},
    {mode:'war',sides:3,victory:'eliminate',race:4},
    null,
  ]})
  // Only a handful of chapters need to be held while previewing, importing a
  // save or advancing a party. Reuse map identities for the terrain cache.
  const cache=new Map()
  const byState=new WeakMap()
  const classicSetup=new WeakSet()
  function scenarioMap(s) {
    if(s.config===undefined){
      const map=(M.bookOf?.(s)?.chapters??(s.campaign==='tide'?M.tideChapters:s.vintage?M.legacyChapters:s.atlas===2?M.previousChapters:M.chapters))[s.chapter]
      if(map && M.setupEconomy && !classicSetup.has(map)){
        M.setupEconomy(map,undefined,s.chapter)
        classicSetup.add(map)
      }
      return s.difficulty===undefined?map:(s.atlas===2?M.previousClassic:M.classicMap)(map,s.chapter,s.difficulty)
    }
    const known=byState.get(s)
    const route=s.lineage?.[s.chapter-1]??0
    // A preview has no units. A saved expedition without a generator number
    // predates the terrain and balance pass and must reconstruct the old map.
    const generator=s.generator??(s.units?1:3)
    if(known&&known.config===s.config&&known.chapter===s.chapter&&known.route===route&&known.generator===generator)return known.map
    const key=generator+'|'+s.chapter+'|'+route+'|'+JSON.stringify(s.config)
    const remember=map=>{
      byState.set(s,{map,config:s.config,chapter:s.chapter,route,generator})
      return map
    }
    if(cache.has(key))return remember(cache.get(key))
    const config=stageConfig(scenario(s.config),s.chapter)
    if(!Number.isInteger(s.chapter)||s.chapter<0||s.chapter>=config.length)throw Error('Invalid chapter')
    if(config.book){
      // scenario() compiled a fresh book. Apply this approach locally so that
      // previews, saves and other branches retain their original source text.
      config.book.chapters[s.chapter]=M.storyChapter(config,s.chapter,route)
    }
    const map=M.generate(config,s.chapter,generator)
    if(config.book){
      const ch=config.book.chapters[s.chapter]
      map.title=ch.title
      map.story=ch.opening
      map.outro=ch.ending
    }
    if(map.rules.puzzle)M.setupPuzzles(map,config,s.chapter,generator)
    if(config.world||config.frontier&&config.frontier!=='off')M.setupWorld(map,config)
    if(config.fog&&config.fog!=='off')M.setupFog(map,config.fog)
    if(map.rules.city||map.rules.war){
      M.setupEconomy?.(map,config,s.chapter)
      if(config.size>2&&map.economy)frontierMines(map,config.size)
    }
    if(cache.size>=12)cache.delete(cache.keys().next().value)
    cache.set(key,map)
    return remember(map)
  }
  // Fixed deposits along the two crossing routes supplement the central
  // mines. Choose from free ground after shrines, events and town plots.
  function frontierMines(map,size){
    const e=map.economy,mid=map.w>>1,north=(map.h-1)>>2
    for(const [i,y] of [north,map.h-1-north].entries()){
      const types=i?['crystal','metal','gem']:['gem','metal','crystal']
      for(let k=0;k<size-1;k++){
        const goal={x:mid+[3,-3,0][k]*(i?1:-1),y:y+(k===2?(i?4:-4):0),z:0}
        let best,cost=Infinity
        for(const p of e.clearings){
          if(p.z)continue
          const d=M.distance(p,goal)
          if(d<cost&&e.sources.every(q=>M.distance(p,q)>=3)){best=p;cost=d}
        }
        if(!best)continue
        e.sources.push({...best,type:types[k]})
        e.clearings=e.clearings.filter(p=>p!==best)
        e.originalClearings=e.originalClearings.filter(p=>p!==best)
      }
    }
  }
  const battle=map=>!map.rules||map.rules.war||map.rules.city
  function defeated(s,side){
    if(side===0||!s.config)return false
    const map=scenarioMap(s)
    return !battle(map)||!s.units.some(u=>u.side===side&&(map.rules.victory==='eliminate'||u.type==='leader'))
  }
  function objectives(s){
    const {rules}=scenarioMap(s), goals=[]
    if(s.config?.book)goals.push({kind:'mission',...M.missionProgress(s)})
    if(battle({rules})){
      goals.push({kind:rules.victory,current:s.gold.slice(1).filter((_,i)=>defeated(s,i+1)).length,required:s.gold.length-1})
    }
    if(rules.city)goals.push({kind:'city',current:M.ecoCount(s,0),required:rules.buildings})
    if(rules.project&&rules.project!=='off')goals.push({kind:'project',current:M.projectLevel(s,0),required:3})
    if(rules.puzzle){
      goals.push({kind:'puzzle',current:[0,1,2].filter(i=>M.puzzleSolved(s,i)).length,required:rules.puzzles})
      goals.push({kind:'orbits',current:Number(M.puzzleSolved(s,3)),required:1})
    }
    return goals
  }
  function expeditionProgress(s){
    const goals=objectives(s)
    return goals.reduce((sum,g)=>({
      current:sum.current+Math.min(g.current,g.required),required:sum.required+g.required,
    }),{current:0,required:0})
  }
  const chapterSeed=(config,i)=> (config.seed+Math.imul(0x9e3779b9,i))>>>0
  const createExpedition=(options,index=0,carry=[],bag,lineage,generator=3)=>{
    const config=scenario(options)
    return M.newGame(index,chapterSeed(config,index),carry,bag,config,lineage,1,generator)
  }
  M.colors=['#65e6ff','#ff7156','#c291ff','#ffca48']
  M.armyNames=[
    {zh:'晨辉联军',en:'Dawn League'}, {zh:'绯红军',en:'Crimson Host'},
    {zh:'紫荆军',en:'Violet Court'}, {zh:'金砂军',en:'Amber Guard'},
  ]
  Object.assign(M,{scenario,stageConfig,tour,scenarioMap,scenarioOptions:options,createExpedition,defeated,objectives,expeditionProgress,battle,readTownLimits})
})()

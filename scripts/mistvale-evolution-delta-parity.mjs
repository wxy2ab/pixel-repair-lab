// Synchronous, per-engine adapter for the FFA public observer. Install
// after known-fort protection, before constructing either controller.
// Keep the boundary around every decision, never around game.act().
export function installDelta(M,report){
  const names=['scenarioMap','moves','wildUnits','wildAt']
  if(names.some(k=>typeof M[k]!=='function'))throw Error('Missing FFA primitive')
  const previous=Object.fromEntries(names.map(k=>[k,M[k]]))
  let current=null,closed=false
  function publicBoard(v){
    const raw=M.mapOf(v)
    if(!v.fog)return {layout:raw,guards:previous.wildUnits(v)}
    if(raw.layers.length!==1)throw Error('Expected the single-layer FFA board')
    const known=p=>M.explored(v,p)
    const {w,h,limit,rules,mission,fieldCap,realms}=raw
    const tiles=Array.from({length:h},(_,y)=>{
      let line=''
      for(let x=0;x<w;x++)line+=known({x,y,z:0})?raw.tiles[y][x]:'.'
      return line
    })
    const slots=entries=>entries.map(p=>known(p)?p:{x:-1,y:-1,z:0,home:-1})
    const spawns=raw.spawns.filter(p=>p.type==='leader'||known(p))
      .map(({x,y,z,side,type})=>({x,y,z:z??0,side,type}))
    const economy={}
    for(const key of ['plots','sources','villages','clearings']){
      if(raw.economy[key])economy[key]=slots(raw.economy[key])
    }
    const recruits=[...M.recruitTypes(v)]
    const layout={w,h,limit,rules,mission,fieldCap,realms,tiles,spawns,economy,
      fog:{mode:raw.fog.mode,sight:raw.fog.sight},recruits,armies:[recruits],portals:[],
      layers:[{w,h,tiles,z:0,spawns}],loot:slots(raw.loot)}
    if(raw.treasure&&known(raw.treasure))layout.treasure=raw.treasure
    return {layout,guards:previous.wildUnits(v).filter(known)}
  }
  function detached(s){
    // The training arena keys the live board by config identity. Never
    // let a hypothetical position reach that key, even when an earlier
    // observation was cached. Preserve inaccessible engine descriptors.
    const fields=Object.getOwnPropertyDescriptors(s)
    const config=Object.create(Object.getPrototypeOf(s.config),Object.getOwnPropertyDescriptors(s.config))
    fields.config={value:config,enumerable:true,writable:true,configurable:true}
    return Object.create(Object.getPrototypeOf(s),fields)
  }
  function moves(s,id,avoid,...rest){
    const frame=current
    if(!frame)return previous.moves(s,id,avoid,...rest)
    const {live}=frame
    // Friendly menus follow the arena's explicit config-identity contract.
    // Planners that change friendly occupancy must detach their config.
    if(s.side===0&&s.config===live.config){
      // Legal menu of the acting side. Full-board blockers stay in force
      // for this call only. The arena remains the sole source of legality.
      current=null
      try{return previous.moves(live,id,avoid,...rest)}
      finally{current=frame}
    }
    const result=previous.moves(detached(s),id,avoid,...rest)
    if(report&&s.side&&s.config===live.config)report({side:s.side,id,count:result.length})
    return result
  }
  function run(live,call){
    if(closed||current||live.side!==0||!live.ffaId)throw Error('Expected an active FFA observer')
    const board=publicBoard(live)
    current={...board,live}
    try{
      const result=call()
      if(result&&typeof result.then==='function')throw Error('Expected synchronous FFA decision')
      return result
    }finally{current=null}
  }
  function wrap(start){
    return live=>{
      const turn=run(live,()=>start(live))
      return {next(v=live){return run(v,()=>turn.next(v))}}
    }
  }
  function close(){
    if(current)throw Error('Cannot close during decision')
    if(closed)return
    for(const k of names)if(M[k]!==next[k])throw Error('Another adapter is active')
    Object.assign(M,previous)
    closed=true
  }
  const next={
    scenarioMap:s=>current?.layout??previous.scenarioMap(s),
    wildUnits:s=>current?.guards??previous.wildUnits(s),
    wildAt:(s,p)=>current?current.guards.find(g=>!M.distance(g,p)):previous.wildAt(s,p),
    moves
  }
  Object.assign(M,next)
  return {run,wrap,close,publicBoard}
}

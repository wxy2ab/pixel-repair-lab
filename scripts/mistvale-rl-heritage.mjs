// Browser-side, synchronous adapter for a single masked FFA decision.
// The protected map omits enemy recruitment lists. Native townRace uses the
// first troop to look up the heritage table, even when its type is visible.
const traditions=['dawnBastion','duskCrypt','groveOak','forgeVault','tideReef','skySpire']

function publicArmies(M,v){
  if(!v.fog||!v.eco?.heritage)return null
  const map=M.mapOf(v)
  let armies=null
  for(const spawn of map.spawns){
    const {side}=spawn
    if(spawn.type!=='leader'||!(side>0)||!M.explored(v,spawn))continue
    const type=v.eco.heritage[side]?.type
    const race=traditions.indexOf(type)
    if(race<0||M.heritagePlan(v,side).type===type)continue
    // Some troop ids are shared by Dawn and Dusk. Select an unambiguous
    // public catalog entry instead of guessing from the current army.
    const representative=M.rosterFor(race).find(type=>M.clanOf({type,side})===race)
    if(!representative)throw Error('Missing heritage representative')
    armies??=[]
    armies[side]=[representative]
  }
  return armies
}

// Call inside the existing observer. Never wrap a simulator step. Restrict
// roster substitution to native combat lookups so no controller can mistake
// a synthetic representative for a recruit, unit or map property.
export function withHeritage(M,v,fn){
  const armies=publicArmies(M,v)
  const run=()=>{
    const result=fn()
    if(result&&typeof result.then==='function')throw Error('Expected synchronous heritage decision')
    return result
  }
  if(!armies)return run()
  const {mapOf,townCombat,townTactics}=M
  let reading=null
  function combat(s,method,args){
    const previous=reading
    reading=s.seat===v.seat?s:null
    try{return method.apply(M,args)}finally{reading=previous}
  }
  try{
    M.mapOf=function(s){
      const map=mapOf.call(this,s)
      if(s!==reading)return map
      // The original, masked map remains the sole source for all other
      // fields. In particular, no player roster is copied out of the game.
      return Object.create(map,{armies:{value:armies}})
    }
    M.townCombat=function(s,u){
      return s&&armies[u.side]?combat(s,townCombat,arguments):townCombat.apply(this,arguments)
    }
    M.townTactics=function(ctx){
      return armies[ctx.unit.side]||armies[ctx.target.side]?
        combat(ctx.s,townTactics,arguments):townTactics.apply(this,arguments)
    }
    return run()
  }finally{
    M.townTactics=townTactics
    M.townCombat=townCombat
    M.mapOf=mapOf
  }
}

// Same adapter signature as the native ladder's replace-one-seat hook.
export function adapter(parent){
  return (M,ctx,base,record)=>{
    const start=parent(M,ctx,base,record)
    return initial=>{
      const driver=withHeritage(M,initial,()=>start(initial))
      if(!driver)return driver
      return Object.create(driver,{next:{enumerable:true,value(v=initial){
        return withHeritage(M,v,()=>driver.next(v))
      }}})
    }
  }
}

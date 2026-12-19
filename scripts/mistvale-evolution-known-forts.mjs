// Embedded verbatim in the experimental browser build. Install after the
// engine and the arena's legal-move adapter, once for all seats in a job.
export function installKnownForts(M){
  const undo=[],overlay=new WeakMap()
  function hook(name,wrap){
    const previous=M[name]
    if(typeof previous!=='function')return
    const descriptor=Object.getOwnPropertyDescriptor(M,name)
    const installed=wrap(previous)
    M[name]=installed
    undo.push(()=>{
      if(M[name]!==installed)return
      if(descriptor)Object.defineProperty(M,name,descriptor)
      else delete M[name]
    })
  }
  // A live board may have inaccessible random streams. Do not read those
  // properties, mutate a shared economy, or clone the arena's config key.
  function replace(object,key,value){
    const fields=Object.getOwnPropertyDescriptors(object)
    fields[key]={value,enumerable:true,writable:true,configurable:true}
    return Object.create(Object.getPrototypeOf(object),fields)
  }
  function known(s){
    const forts=s?.eco?.forts
    if(!s?.fog||!forts)return s
    let copy
    for(const key of Object.keys(forts)){
      if(forts[key]?.side===0)continue
      // Economy keys include "0:" even on the surface, unlike village keys.
      const m=/^(?:([0-9]+):)?([0-9]+),([0-9]+)$/.exec(key)
      if(m&&M.explored(s,{z:Number(m[1]??0),x:+m[2],y:+m[3]}))continue
      copy??={...forts}
      delete copy[key]
    }
    return copy?replace(s,'eco',replace(s.eco,'forts',copy)):s
  }
  for(const name of ['strategyView','v4Visible','strategyFork']){
    hook(name,previous=>function(...args){
      const board=previous.apply(this,args),view=known(board)
      // Hostile sites stop transit. Preserve the original legal overlay for
      // direct browser views, never bind a simulation fork to the live board.
      if(name!=='strategyFork'&&view!==board)overlay.set(view,board)
      return view
    })
  }
  hook('moves',previous=>function(s,id,avoidLoss,...args){
    const board=overlay.get(s)??s
    if(!s?.fog||!avoidLoss)return previous.call(this,board,id,avoidLoss,...args)
    // The arena maps a public view back to its board for legal routes. Its
    // avoidLoss flag would also test *unseen* lethal forts on that board.
    const cells=previous.call(this,board,id,false,...args)
    if(!cells.length)return cells
    const view=known(s),forts=view.eco?.forts
    if(!forts||!Object.keys(forts).length)return cells
    const actor=view.units.find(u=>u.id===id)
    if(!actor)return cells
    return cells.filter(p=>{
      const key=(p.z??0)+':'+p.x+','+p.y
      return !forts[key]||!M.defensePreview?.(view,actor,p)?.failed
    })
  })
  return ()=>{for(const restore of undo.splice(0).reverse())restore()}
}

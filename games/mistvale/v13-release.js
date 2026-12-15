// Last admission stage fitted by map-level cross-validation. A rejected
// alternative leaves both the self-play model and the shared drivers intact.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const plan=M.v13Driver,compare=M.v13Turn
  const start=M.v13Names.length
  M.v13Names=Object.freeze([...M.v13Names,'watch','relief'])
  M.v13Driver=(s,index,model,search)=>{
    if(index<start)return plan(s,index,model,search)
    const turn=M.v13Reserve(s,index-start+1,model,search)
    return {...turn,index,plan:{name:M.v13Names[index]}}
  }
  M.v13Admission=(s,model=M.v13Rotation)=>{
    const map=M.mapOf(s),r=map.rules
    if(r.victory==='leaders'&&!M.townLimits(s).actions&&!M.townLimits(s).trade)return 0
    const x={goal:+(r.victory==='eliminate'),duel:+(s.gold.length===2),four:+(s.gold.length===4),
      one:+(M.townLimits(s).actions===1),fog:+(map.fog?.mode==='all'),city:+!!r.city,large:+(map.w>33)}
    return model.cells[model.keys.map(k=>x[k]).join('')]??0
  }
  M.v13Turn=function(s,model=M.v13Model,search=true,running){
    if(!model||!M.v7Supported(s)||!s.units.some(u=>!u.side&&u.type==='leader'))return null
    if(running&&!running())return Promise.resolve(null)
    const arm=M.v13Admission(s)
    if(!arm)return compare(s,model,search,running)
    const t=M.v13Driver(s,start+arm-1,model,search)
    return running?Promise.resolve(running()?{...t,next:live=>running()?t.next(live):null}:null):t
  }
})()

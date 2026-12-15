// A separate, conservative challenger. Stay with the original commander
// unless the public state predicts a difficult finish. Even in the final
// rounds, preserve a likely win. Re-evaluate after each opponent turn.
;(()=>{
  'use strict'
  const M=globalThis.MV
  M.v136Windows=Object.freeze({
    supply:{limit:21,protect:.31,risk:.53,floor:-.05,options:['column','fund','drill']},
    rush:{limit:16,protect:.32,risk:.54,floor:-.08,options:['column','burst','flank','raid']},
    late:{limit:11,protect:.35,risk:.59,floor:-.12,options:['column','burst','flank','drill','fund']},
    hold:{limit:18,protect:.28,risk:.58,floor:-.09,options:['column','fund','ward','burst','flank','raid']}
  })
  M.v136WindowPick=(f,window,weights=M.v136Weights)=>{
    if(f.left>window.limit||f.round<12||f.left<0)return 'base'
    const [win,stall]=M.v136Risk(M.v136Inputs(f),weights)
    if(win>window.protect||stall<window.risk||f.lord<18||f.threats>=3)return 'base'
    if(f.unmet&&f.left<=4)return 'base'
    // Avoid spending turns on distant recruits or preparing noncombat
    // bonuses when there is only time for the troops already in position.
    const options=window.options.filter(a=>a!=='fund'||f.left>=7||f.pressure>0)
    return M.v136Pick(f,weights,{start:12,protect:1,minimum:0,deadline:3,floor:window.floor,options})
  }
  M.v136WindowTurn=(s,window,model=M.v136Model,search=true,running)=>{
    const wrap=t=>running?Promise.resolve(t):t
    if(!model||running&&!running())return wrap(null)
    const base=M.v135Turn(s,model.prior,search)
    if(!base)return wrap(null)
    const {round,seat}=s
    const name=round<12||M.mapOf(s).limit-round>window.limit?'base':
      M.v136WindowPick(M.v136Frame(s),window,model.weights)
    const track=model.track?op=>model.track(name+'/'+op.replace(name+'/','')):null
    const driver=M.v136Option(s,base,name,track)
    function next(live=s){
      if(running&&!running()||live.phase!=='playing'||live.side||live.seat!==seat||live.round!==round)return null
      const a=driver.next(live)
      if(a&&name==='raid')track?.(a.kind)
      return a
    }
    return wrap(running&&!running()?null:{...base,index:M.v136Names.indexOf(name),plan:{name},next})
  }
})()

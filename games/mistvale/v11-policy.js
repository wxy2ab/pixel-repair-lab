// Only override the incumbent where the objective and town budget
// match a trained option. The previous plan IDs remain valid on retries.
;(()=>{
  'use strict'
  const M=globalThis.MV
  M.v11Names=M.v10Names
  function profile(s){
    if(!M.v7Supported(s))return -1
    const m=M.mapOf(s),r=m.rules
    if(s.gold.length===2&&!r.city&&r.victory==='leaders')return 3
    if(s.gold.length!==4||m.fog?.mode!=='all')return -1
    const t=M.townLimits(s),types=M.recruitTypes(M.v4Visible(s))
    if(types.includes('reefbow')&&r.victory==='leaders'){
      if(m.w<=33&&!r.city&&t.actions===3)return 0
      if(m.w>33&&r.city&&t.actions===2&&t.trade>=2)return 1
    }
    // On rich ground the cost of the early flight industry exceeds the
    // advantage of faster local output. Keep the established siege line.
    if(types.includes('skybow')&&!r.city&&r.victory==='eliminate'&&
        m.w>33&&t.actions===2&&t.trade>=2&&r.richness<=2)return 2
    return -1
  }
  M.v11Changed=s=>profile(s)>=0
  M.v11Turn=function(s,model=M.v11Model,search=true,running){
    if(!model||!M.v7Supported(s))return null
    if(running&&!running())return Promise.resolve(null)
    const k=search?profile(s):-1
    if(k>=0&&k<3)return M.v10Guide(s,model.table[k][0].k,running)
    const turn=M.v10Turn(s,M.v10Model,search,running)
    if(k!==3)return turn
    const finish=t=>M.v11Orders.finish(s,t,.72)
    return running?turn.then(finish):finish(turn)
  }
})()

// Invest in reusable equipment rather than training a single replacement.
// A fallen unit returns gear to its army. Refit only through native actions.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,economy:E}=M
  const {act,build,item}=M.v11Orders
  function purchase(c){
    const {s,line,range,map,chief,threats,foes,ranked}=c
    const gear='emberseal',level=3
    const waiting=line.filter(u=>!u.acted&&!u.guard&&(!u.gear||u.gear==='prism'))
    if(s.bag[gear]&&waiting.length){
      const score=u=>{
        const r=range.get(u)
        const near=foes.some(v=>d(u,v)<=r.reach+u.mp)
        const castle=ranked.some(t=>t.lord&&d(u,t.lord)<=r.reach+u.mp)
        return +castle*12+(near?8:0)+Math.max(...r.attacks.map(w=>w.strikes))+r.reach+(u.branch?3:0)+u.hp/60
      }
      const u=waiting.sort((a,b)=>score(b)-score(a))[0]
      if(M.usable(s,u,gear))return item(u,gear,'equip')
    }
    if(!waiting.length||map.limit-s.round<1||line.length<4||threats.length>2||
      chief.hp+14<range.get(chief).hp||M.townBlocked(s,'actions'))return
    const count=line.filter(u=>u.gear===gear).length
    if(count>=Math.min(10,Math.ceil(line.length*.72)))return
    const b=build(s,'forge',level,1)
    if(b&&['build','upgrade'].includes(b.op)&&map.limit-s.round>3)return b
    const a=act('craft',gear)
    if(E.quote(s,a)&&s.gold[0]>=12)return a
  }
  // Retain the original gate for frozen tournament replays. Training
  // overrides must not acquire equipment that was absent during fitting.
  const core=M.v134Turn
  M.v134Turn=(s,model=M.v134Model,search=true,running)=>{
    if(!model||model.force||s.round<14)return core(s,model,search,running)
    const wrap=v=>running?Promise.resolve(v):v
    if(running&&!running())return wrap(null)
    const driver=core(s,model,search)
    if(!driver)return wrap(null)
    const round=s.round
    let left=18
    return wrap({...driver,next(live=s){
      if(running&&!running()||live.round!==round||live.phase!=='playing'||live.side)return null
      if(left>0){
        const a=purchase(M.v7Context(M.v4Visible(live)))
        if(a){left--;return a}
        left=0
      }
      return driver.next(live)
    }})
  }
})()

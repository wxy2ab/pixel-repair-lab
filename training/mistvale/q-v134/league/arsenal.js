// Invest in reusable equipment rather than training a single replacement.
// A fallen unit returns gear to its army. Refit only through native actions.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,economy:E}=M
  const {act,build,item}=M.v11Orders
  const names={ember:['emberseal',3,14],rift:['riftbrand',5,14],early:['emberseal',3,8],steel:['prism',2,14]}
  function purchase(c,mode){
    const {s,line,range,map,chief,threats,foes,ranked}=c
    const [gear,level,start]=names[mode]
    if(s.round<start)return
    const waiting=line.filter(u=>!u.acted&&!u.guard&&(!u.gear||u.gear==='prism'&&gear!=='prism'))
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
    if(E.quote(s,a)&&s.gold[0]>=12+(gear==='riftbrand'?8:0))return a
  }
  M.v134Arsenal=(s,mode,tally)=>{
    const driver=M.v134Turn(s)
    if(!driver||mode==='normal'||s.round<names[mode][2])return driver
    let left=18
    return {...driver,next(live){
      if(left>0){
        const a=purchase(M.v7Context(M.v4Visible(live)),mode)
        if(a){left--;tally(a.kind==='equip'?'equips':'works');return a}
        left=0
      }
      return driver.next(live)
    }}
  }
})()

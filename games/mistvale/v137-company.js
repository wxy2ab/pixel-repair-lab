// Train a separate long program for turning surplus cash into mixed
// companies. The offer's random variant is not used to rank candidates.
// A new hire adopts a better attack only from a real surviving troop.
;(()=>{
  'use strict'
  const M=globalThis.MV,E=M.economy,{build}=M.v11Orders
  const step=M.v137Step,duration=M.v137Duration,execute=M.v137Execute
  const programs={council:[[6,'hall'],[9,'company'],[10,'veteran']],reserveCorps:[[5,'hall'],[9,'company'],[6,'veteran']]}
  M.v137Programs=Object.freeze({...M.v137Programs,...programs})
  M.v137Names=Object.freeze([...M.v137Names,...Object.keys(programs)])
  M.v137Duration=name=>programs[name]?programs[name].reduce((v,[n])=>v+n,0):duration(name)
  M.v137Step=(name,age)=>{
    if(!programs[name]||age<0)return step(name,age)
    for(const [n,arm] of programs[name]){
      if(age<n)return arm
      age-=n
    }
    return 'base'
  }
  const rating=attacks=>Math.max(...attacks.map(a=>a.damage*a.strikes+18*a.reach))
  function bond(c){
    for(const u of c.line){
      if(!u.hero||u.acted||u.hero.bondRound===c.s.round)continue
      let best=rating(c.range.get(u).attacks)+2,choice
      for(const b of M.heroBonds(c.s,u)){
        if(b.reason||!b.type)continue
        const value=rating(b.attacks)
        if(value>best){choice=b;best=value}
      }
      if(choice)return {kind:'bond',id:u.id,type:choice.type,branch:choice.branch}
    }
  }
  function recruit(c,live,arm){
    const {s,chief,line,range,threats,map}=c
    if(threats.length||chief.hp+9<range.get(chief).hp||map.limit-s.round<5)return
    const hall=E.has(s,0,'hall')
    if(!hall||arm==='hall'&&!E.has(s,0,'hall',null,4)){
      const a=build(s,'hall',arm==='hall'?4:1,1,9)
      if(a?.op==='build'||a?.op==='upgrade')return a
    }
    if(!hall||s.gold[0]<10||!M.recruitCells(live).length||line.length>=27)return
    const archers=line.filter(u=>!u.hero&&range.get(u).reach>=3)
    if(!archers.length)return
    let top=0,choice
    for(const {reason,id,type,cost} of M.heroOffers(live)){
      if(reason||cost.gold+5>s.gold[0])continue
      const r=M.baseRank(M.twilightUnit(s,{type,side:0}))
      const value=(r.hp+6*r.mp+10*Number(!!r.mobility.fly)+.5*rating(r.attacks)+2*r.heal)/
        (cost.gold+4+1.2*(cost.metal??0))
      if(value>top){top=value;choice=id}
    }
    if(choice)return {kind:'hireHero',hero:choice}
  }
  M.v137Execute=(s,base,name,age,track)=>{
    if(!programs[name])return execute(s,base,name,age,track)
    const arm=M.v137Step(name,age)
    if(!base||arm==='base')return base
    const start=M.v7Context(M.v4Visible(s))
    if(start.chief.hp<24||start.threats.length>=2||start.map.limit-s.round<4)return base
    let left=18
    return {...base,next(live=s){
      if(left>0){
        left--
        const c=M.v7Context(M.v4Visible(live))
        const a=bond(c)||recruit(c,live,arm)
        if(a){track?.(name+'/'+arm+'/'+(a.op??a.kind));return a}
        left=0
      }
      return base.next(live)
    }}
  }
})()

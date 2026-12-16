// Each option spends ordinary player actions. Nothing is carried over except
// the choice of option. Recheck the actual legal orders after every change.
;(()=>{
  'use strict'
  const M=globalThis.MV,E=M.economy,{distance:d}=M
  const {build,act,item}=M.v11Orders
  const fire=list=>Math.max(...list.map(a=>a.damage*a.strikes+17*a.reach))
  function teach({s,line,range}){
    if(!line.some(u=>!u.hero))return
    for(const u of line){
      if(!u.hero||u.acted||u.hero.bondRound===s.round)continue
      let best=fire(range.get(u).attacks)+3,choice
      for(const b of M.heroBonds(s,u)){
        if(b.reason||!b.type)continue
        const rating=fire(b.attacks)
        if(rating>best){best=rating;choice=b}
      }
      if(choice)return {kind:'bond',id:u.id,type:choice.type,branch:choice.branch}
    }
  }
  function training(c){
    const {chief,s}=c
    for(const type of ['vigor','temper','ironhide','bulwark']){
      if(type==='temper'&&!chief.gear)continue
      const order=act('train',type,{id:chief.id})
      if(E.quote(s,order))return order
    }
    if(!chief.training?.attribute&&!E.has(s,0,'academy')){
      const a=build(s,'academy',1,2,10)
      if(a?.op==='build')return a
    }
    if(chief.hp+15<c.range.get(chief).hp&&M.usable(s,chief,'potion'))return item(chief,'potion')
  }
  function veteran(c){
    const bow=c.line.filter(u=>!u.hero&&c.range.get(u).reach>=3)
    if(!bow.length||bow.some(u=>u.branch))return
    const u=bow.sort((a,b)=>b.xp-a.xp||b.hp-a.hp)[0]
    if(M.promotable(u))return {kind:'promote',id:u.id,branch:1}
    if(M.usable(c.s,u,'medal'))return item(u,'medal')
    const order=act('craft','medal')
    if(E.quote(c.s,order))return order
  }
  // Prefer a teacher with range and recruits with good movement. Never
  // inspect the random variant, even if the shop exposes a preview.
  function muster(c,live,mode){
    const {s,chief,line,range,map}=c
    if(map.limit-s.round<2||line.length>=29)return
    const {gold}=s
    const level=mode==='battery'?1:4
    if(mode!=='battery'&&!E.has(s,0,'hall',null,level)&&map.limit-s.round>=5){
      const a=build(s,'hall',level,1,4)
      if(a?.op==='build'||a?.op==='upgrade')return a
    }
    if(gold[0]<7)return
    const cells=M.recruitCells(live)
    if(!cells.length)return
    const teachers=line.filter(u=>!u.hero&&range.get(u).reach>=3)
    if((!teachers.length||mode==='battery')&&!M.atCapacity?.(s)){
      const options=M.recruitTypes(s).map(type=>({type,r:M.stats(M.twilightUnit(s,{type,side:0}))}))
        .filter(({r})=>r.reach>=3&&r.cost<=gold[0])
      const score=r=>(fire(r.attacks)+r.mp*3+r.hp*.25)/r.cost
      const archer=options.sort((a,b)=>score(b.r)-score(a.r))[0]
      if(archer)return {kind:'recruit',type:archer.type,...cells[0]}
    }
    if(!E.has(s,0,'hall'))return
    let best=-Infinity,hero
    const teacher=teachers.reduce((n,u)=>Math.max(n,fire(range.get(u).attacks)),0)
    for(const {reason,id,type,cost} of M.heroOffers(live)){
      if(reason)continue
      const r=M.baseRank(M.twilightUnit(s,{type,side:0}))
      const value=(r.hp+9*r.mp+16*Number(!!r.mobility.fly)+Math.max(teacher,fire(r.attacks))+r.heal)/
        (cost.gold+4+(cost.metal??0))
      if(value>best){best=value;hero=id}
    }
    if(hero)return {kind:'hireHero',hero}
  }
  const fixed=(s,base,track)=>s.round>=16&&s.round<36?
    M.v137Execute(s,base,'reserveCorps',s.round-16,track):base
  M.v138Execute=(s,base,mode,track)=>{
    if(!base||mode==='base')return base
    if(mode==='reserve')return fixed(s,base,track)
    const note=k=>track?.(mode+'/'+k)
    if(mode==='finish')return M.v138Finish(s,fixed(s,base,track),note)
    if(mode==='march')return M.v138March(s,fixed(s,base,track),note)
    if(mode==='intercept')return M.v138Intercept(s,fixed(s,base,track),note)
    let left=24
    return {...base,next(live=s){
      if(left>0){
        left--
        const c=M.v7Context(M.v4Visible(live))
        if(!c.chief)return null
        const order=(mode==='guard'&&training(c))||veteran(c)||teach(c)||muster(c,live,mode)
        if(order){
          note([order.op??order.kind,order.type??order.item].filter(Boolean).join('/'))
          return order
        }
        left=0
      }
      return base.next(live)
    }}
  }
})()

import {M} from './mistvale-v13-auto-search.mjs'

// This exact function is embedded alongside the weights in the offline copy.
// Never consult the generator, the other inventories, or a rolled shop preview.
export function installEvolution(M){
  const original=M.v1313Turn
  const E=M.economy,{item,act}=M.v11Orders
  const power=list=>Math.max(...list.map(w=>w.strikes*(w.damage+1)+21*w.reach))
  function develop(s,type,level=1,branch=1){
    if(type==='capital')return M.capitalLevel(s)<level&&act('capital',s.eco.capitals?.[0]?.type??'guild')
    if(type==='project'){
      const r=M.mapOf(s).rules
      return r.city&&r.project!=='off'&&M.projectLevel(s)<3&&
        act('project',s.eco.projects?.[0]?.type??(r.project==='either'?'trade':r.project))
    }
    const index=E.plotIndex(s,type),b=s.eco.sites[index]
    if(index<0||b?.side||E.siteLevel(b)>=level)return
    return b?act('upgrade',type,{index,branch:b.branch||branch}):act('build',type)
  }
  function build(s,plan){
    if(M.townBlocked(s,'actions'))return
    for(const part of plan){
      const a=develop(s,...part)
      if(a&&E.quote(s,a))return a
    }
  }
  const academy=[['academy'],['market',2],['capital',2],['project'],['mill',2,2],
    ['quarry',2,2],['market',3],['capital',3],['sanctum',2,2],['market',4]]
  const teachers=[['academy'],['sanctum',2,2]]
  const guild=[['hall',2],['market',2],['capital',2],['academy'],['quarry',2,2],['hall',3],
    ['project'],['market',3],['mill',2,2],['capital',3],['hall',4],['market',4]]
  function bond(s,heroes){
    for(const u of heroes){
      if(u.acted||u.hero?.bondRound===s.round)continue
      let best=power(M.stats(u).attacks)+1,choice
      for(const b of M.heroBonds(s,u)){
        if(b.reason||!b.type)continue
        const q=power(b.attacks)
        if(q>best){choice=b;best=q}
      }
      if(choice)return {kind:'bond',id:u.id,type:choice.type,branch:choice.branch}
    }
  }
  function train(s,u){
    if(M.promotable(u)){
      const q=b=>power(M.stats({...u,branch:b}).attacks)
      return {kind:'promote',id:u.id,branch:q(1)>=q(2)?1:2}
    }
    if(M.usable(s,u,'medal'))return item(u,'medal')
    const a=act('craft','medal')
    if(E.quote(s,a))return a
  }
  function hire(live,p){
    let best=0,hero
    for(const {id,type,reason,cost} of M.heroOffers(live)){
      if(reason)continue
      const r=M.baseRank(M.twilightUnit(live,{type,side:0}))
      const q=(r.hp+2*r.heal+p.speed*(r.mp+2*Number(!!r.mobility.fly)))/(cost.gold+3)
      if(q>best){hero=id;best=q}
    }
    if(hero)return {kind:'hireHero',hero}
  }
  function sell(s){
    if(M.townBlocked(s,'trade'))return
    const stock=M.ecoStock(s)
    const options=Object.keys(stock).filter(k=>stock[k]>=7)
    options.sort((a,b)=>E.prices(s,b).sell-E.prices(s,a).sell)
    if(!options.length)return
    const order=act('sell',options[0],{amount:5})
    if(E.quote(s,order))return order
  }
  function invest(live,p){
    const s=M.v4Visible(live),own=s.units.filter(u=>!u.side)
    const chief=own.find(u=>u.type==='leader')
    if(!chief||!s.eco||M.mapOf(s).limit-s.round<=1)return
    const danger=s.units.some(u=>u.side&&M.distance(u,chief)<=M.stats(u).reach+M.stats(u).mp)
    const heroes=own.filter(u=>u.hero||u===chief)
    const tutors=own.filter(u=>u!==chief&&!u.hero&&M.stats(u).reach>=3)
    const veteran=tutors.some(u=>u.branch)
    const safe=!danger&&chief.hp>=M.stats(chief).hp*.7
    if(safe&&p.mentor&&!veteran&&tutors.length&&heroes.length>=p.mentor){
      const student=tutors.sort((a,b)=>b.xp-a.xp)[0]
      const a=train(s,student)||build(s,teachers)
      if(a)return a
      const stock=M.ecoStock(s)
      if(E.has(s,0,'sanctum',2)&&stock.gem<2&&!M.townBlocked(s,'craft')&&s.gold[0]>=15){
        const order=act('buy','gem',{amount:1})
        if(E.quote(s,order))return order
      }
    }
    if(tutors.length&&p.hires){
      const a=bond(s,heroes)
      if(a)return a
    }
    if(!safe)return
    if(p.industry===1){
      const a=build(s,academy)
      if(a)return a
    }
    if(p.hires&&heroes.length<=p.hires){
      const a=build(s,p.industry===2?guild:[['hall',p.hall]])
      if(a)return a
    }
    if(own.length>=p.limit||M.atCapacity?.(s))return
    const cell=M.recruitCells(live)[0]
    if(!cell)return
    if(p.hires&&heroes.length<=p.hires&&tutors.length&&E.has(s,0,'hall')&&s.gold[0]>=6){
      const a=hire(live,p)
      if(a)return a
    }
    if(!tutors.length||p.draft){
      const rows=M.recruitTypes(s).map(type=>({type,r:M.stats(M.twilightUnit(s,{type,side:0}))}))
        .filter(t=>t.r.reach>=3)
      const rate=r=>(power(r.attacks)+r.mp*p.speed+r.hp*.4)/r.cost
      const best=rows.sort((a,b)=>rate(b.r)-rate(a.r))[0]
      if(best&&best.r.cost<=s.gold[0])return {kind:'recruit',type:best.type,...cell}
    }
    if(p.sale&&s.gold[0]<14&&own.length<p.sale)return sell(s)
  }
  // Only immutable, public rules choose a long program. Its orders respond to
  // current supplies, danger, surviving teachers and available town slots.
  M.evolutionContext=s=>{
    const r=M.mapOf(s).rules,c=M.townLimits(s)
    return {sides:s.gold.length,actions:c.actions||0,city:+!!r.city,
      eliminate:+(r.victory==='eliminate'),trade:c.trade||0}
  }
  M.evolutionProgram=(tree,x)=>{
    while(tree?.split)tree=x[tree.split]<=tree.cut?tree.left:tree.right
    return tree
  }
  M.v1313Turn=(s,model=M.v1313Model,search=true,running)=>{
    const tree=model?.weights?.program
    if(!tree)return original(s,model,search,running)
    const p=M.evolutionProgram(tree,M.evolutionContext(s))
    if(!p)return original(s,model,search,running)
    if(running&&!running())return Promise.resolve(null)
    const base=original(s,model,search)
    const {round,seat,chapter}=s
    let budget=36
    const driver=base&&{...base,next(live=s){
      if(running&&!running()||live.phase!=='playing'||live.side||live.round!==round||
         live.seat!==seat||live.chapter!==chapter)return null
      if(budget>0){
        budget--
        const a=invest(live,p)
        if(a)return a
        budget=0
      }
      return base.next(live)
    }}
    return running?Promise.resolve(running()?driver:null):driver
  }
}
installEvolution(M)

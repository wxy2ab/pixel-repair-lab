// A reserve fights in two groups. The first forms around the keep for
// shared promotions. A second wave covers the approach during the advance.
;(()=>{
  'use strict'
  const M=globalThis.MV,{stats,distance:d,economy:E}=M
  const {act,move,item,near,build,pay,craft,sum}=M.v11Orders
  const active=u=>!u.acted&&!u.guard
  const quote=(s,op,type,data)=>{
    const a=act(op,type,data)
    if(E.quote(s,a))return a
  }
  const power=r=>Math.max(...r.attacks.map(w=>w.reach*17+(w.damage+1)*w.strikes))
  const early=[['academy'],['market',2],['capital',2],['mill'],['capital',3],['mill',2,2]]
  const fields=[['market',3],['mill',3,2],['forge'],['quarry',2,2],['market',4],['mill',4,2],['capital',4]]
  const paths=[
    [...early,['sanctum',3,2],['forge'],['academy',2],...fields],
    [...early,['forge'],['sanctum'],['forge',2],['academy',2],...fields],
    [['academy'],['market',2],['capital',2,2],['mill',2,2],['capital',3],['sanctum',3,2],['forge'],...fields]
  ]
  const invest=(s,plan)=>{
    if(M.townBlocked(s,'build'))return
    for(const [name,n=1,b] of plan){
      const a=build(s,name,n,b)
      if(a&&a.op!=='sell'&&a.op!=='buy')return a
    }
  }
  function civil(c){
    const {s,map}=c,r=map.rules
    if(!r.city||M.townBlocked(s,'actions'))return
    if(r.project!=='off'&&M.projectLevel(s,0)<3){
      const a=quote(s,'project',s.eco.projects?.[0]?.type??(r.project==='either'?'trade':r.project))
      if(a)return a
    }
    if(M.ecoCount(s,0)<r.buildings){
      for(const t of ['mill','quarry','forge','sanctum','academy','market','hall','armory']){
        const a=quote(s,'build',t)
        if(a)return a
      }
    }
  }
  function promote(c){
    const u=c.own.find(M.promotable)
    if(!u)return
    const score=b=>{const r=stats({...u,branch:b});return power(r)+r.hp*.23+r.mp*1.5}
    return {kind:'promote',id:u.id,branch:score(1)>=score(2)?1:2}
  }
  function bind(c){
    const {s,chief,range}=c
    if(chief.acted||chief.hero?.bondRound===s.round||!c.line.some(u=>power(range.get(u))>power(range.get(chief))+3))return
    let best=power(range.get(chief))+3,pick
    for(const b of M.heroBonds(s,chief))if(!b.reason){
      const v=power(b)
      if(v>best){best=v;pick=b}
    }
    if(pick)return {kind:'bond',id:chief.id,type:pick.type,branch:pick.branch}
  }
  function raise(c,urgent){
    const {s,chief,own,range}=c
    const ready=own.filter(u=>!u.branch&&u.xp<range.get(u).xp)
    let best=0,center
    for(const a of own){
      const score=sum(ready,u=>d(a,u)<=1?(u===chief?1.7:range.get(u).reach>=3?1.5:.7)+(u.xp>3?.5:0):0)
      if(score>best){best=score;center=a}
    }
    if(best<(urgent?3:5.5))return
    if(M.usable(s,center,'laurel'))return item(center,'laurel')
    return quote(s,'craft','laurel')
  }
  function draft(c,live,bank){
    const {s,line,chief,threats,ranked}=c
    if(line.length>=31||s.gold[0]<11+bank)return
    const cells=M.recruitCells(live)
    if(!cells.length)return
    let best=0,unit
    for(const type of M.recruitTypes(s)){
      const r=stats(M.twilightUnit(s,{type,side:0}))
      const val=(power(r)+r.reach*30+r.mp*4+r.hp*.32+(r.mobility.fly?6:0))/r.cost**.65
      if(val>best){unit={type,cost:r.cost};best=val}
    }
    if(!unit||s.gold[0]<unit.cost+bank)return
    const target=threats[0]??ranked[0].goal??chief
    cells.sort((a,b)=>d(a,target)-d(b,target))
    return {kind:'recruit',type:unit.type,...cells[0]}
  }
  function shop(c,live,path){
    const {chief,s,threats,line,range,map}=c,r=s.round
    const danger=threats.length||near(chief,c.foes)<11
    const bond=bind(c)
    if(bond)return bond
    if(!chief.gear&&M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
    if(chief.hp<range.get(chief).hp-9){
      if(M.usable(s,chief,'potion'))return item(chief,'potion')
      const q=quote(s,'craft','potion')
      if(q)return q
    }
    if(!M.townBlocked(s,'actions')){
      if(r>=map.limit-9||r>=5&&map.rules.project==='trade'){
        const q=civil(c)
        if(q)return q
      }
      if(danger||r>=9){
        const q=!chief.gear&&quote(s,'craft','cloak')||quote(s,'train','vigor',{id:chief.id})
        if(q)return q
      }
      if(path!==1&&E.has(s,0,'sanctum',2,3)){
        const q=raise(c,danger||r>12)
        if(q)return q
      }
      if(r>=5&&(!danger||r>=14)&&map.rules.city&&['trade','either'].includes(map.rules.project)){
        const q=quote(s,'project','trade')
        if(q)return q
      }
      const a=invest(s,paths[path])
      if(a)return a
      if(r>=9){const q=civil(c);if(q)return q}
      if(r>=4){
        for(const u of line){
          if(range.get(u).reach<3||u.acted)continue
          if(!u.gear){
            if(M.usable(s,u,'prism'))return item(u,'prism','equip')
            const q=quote(s,'craft','prism')
            if(q)return q
          }
          const q=quote(s,'train','flurry',{id:u.id})
          if(q)return q
        }
      }
      const q=invest(s,[['academy',3],['forge',3],['sanctum',4,2],['heritage',3]])
      if(q)return q
    }
    return draft(c,live,danger?0:M.capitalLevel(s)<3?6:0)
  }
  function strike(c,live,model,search,state){
    const {s,chief,own,foes,range,map}=c
    if(state.pending){
      const a=state.pending
      state.pending=null
      if(M.preview(s,a.id,a.target,a.attack))return a
    }
    if(!foes.some(v=>own.some(u=>active(u)&&d(u,v)<=u.mp+range.get(u).reach)))return
    const edges=M.v13Search.lanes(s,live).filter(e=>e.u!==chief||e.loss<.01&&e.taken<3)
    if(!edges.length)return
    const leaders=map.rules.victory==='leaders'
    const e=M.v13Search.select(M.v13Search.encode(s,edges),model.combat,leaders,search)
    if(!e||e.score<=0)return
    const {u,v,p}=e,pool=s.commands[0]
    if(!pool.used&&pool.points>=3){
      const fighters=own.filter(b=>active(b)&&near(b,foes)<=b.mp+range.get(b).reach)
      let score=0,best
      for(const a of own){
        const k=sum(fighters,b=>d(a,b)<=1?(b===u?2:1):0)
        if(k>score){best=a;score=k}
      }
      if(best)return {kind:'order',order:'charge',id:best.id}
    }
    if(!u.gear&&M.usable(s,u,'prism'))return item(u,'prism','equip')
    if(!u.tonic&&M.usable(s,u,'hawkbrew'))return item(u,'hawkbrew')
    if(!M.townBlocked(s,'actions')){
      const a=quote(s,'train','flurry',{id:u.id})||!u.gear&&quote(s,'craft','prism')||
        !u.tonic&&quote(s,'craft','hawkbrew')
      if(a)return a
    }
    const attack={kind:'attack',id:u.id,target:v.id,attack:e.index}
    if(p===u)return attack
    state.pending=attack
    return move(u,p)
  }
  function form(c,live,seen,hold,path){
    const {chief,s,line,map,foes,range,ranked}=c
    const known=p=>!s.fog||M.explored(s,p)
    const forward=ranked.find(t=>t.goal)?.goal
    const cover=path!==1&&!chief.branch&&s.round<14
    const points=new Map()
    for(const v of map.economy.villages)if(known(v)&&s.villages[M.villageKey(v)]!==0)points.set(M.villageKey(v),28)
    for(const [i,v] of map.economy.sources.entries())if(known(v)&&s.eco.owners[i]!==0)points.set(M.villageKey(v),14)
    for(const u of line){
      if(!active(u)||!u.mp||seen.has(u.id))continue
      seen.add(u.id)
      const r=range.get(u),from=d(chief,u)
      const trainee=cover&&!u.branch&&r.reach>=3
      if(!hold&&from>6)continue
      if(!hold&&line.filter(b=>d(b,chief)<=6&&range.get(b).reach>=3).length>4)continue
      let top=0,dest
      for(const p of M.moves(live,u.id,true,true)){
        const rad=d(chief,p),reward=points.get(M.villageKey(p))??0
        if(rad>(reward?8:5)&&rad>=from)continue
        const risk=sum(foes,v=>d(v,p)<=range.get(v).reach+range.get(v).mp)
        const land=known(p)?M.terrainInfo(s,p.x,p.y,u,0,r).defense:30
        const slot=x=>trainee?x===1?10:0:x===1?-11:-Math.abs(x-3)
        const score=reward+(slot(rad)-slot(from))+(forward?(d(u,forward)-d(p,forward))*.32:0)+
          (land-35)*.055-risk*6-2.5
        if(score>top){top=score;dest=p}
      }
      if(dest)return move(u,dest)
    }
  }
  M.v131Cohort=(s,k=0,model=M.v13Model,search=true)=>{
    const path=k>>1,round=s.round
    const controller=M.v8Commands(s,5,{income:true,convoy:true})
    const seen=new Set(),state={}
    const until=(k%2?18:11)+(s.gold.length-3)*2
    let shopLeft=55,march=false,n=0,combat=true
    return {index:k,plan:{name:'cohort'+k},next(live=s){
      if(live.round!==round||live.phase!=='playing'||live.side)return null
      if(++n>150+5*live.units.length)return {kind:'end'}
      const c=M.v7Context(M.v4Visible(live)),v=c.s
      const q=promote(c)
      if(q)return q
      if(shopLeft>0){
        --shopLeft
        const a=shop(c,live,path)
        if(a)return a
        shopLeft=0
      }
      if(combat){
        const a=strike(c,live,model,search,state)
        if(a)return a
        combat=false
      }
      const hold=round<Math.min(until,c.map.limit-12)&&c.line.length<26
      if(!march&&hold){
        const a=form(c,live,seen,hold,path)
        if(a){combat=true;return a}
        march=true
      }
      const b=draft(c,live,round<4?5:0)
      if(b)return b
      const pool=v.commands[0]
      if(!pool.used&&pool.points>=2&&round>=4&&(hold||c.threats.length||v.fog))
        return {kind:'order',id:c.chief.id,order:'ward'}
      if(hold)return {kind:'end'}
      const a=controller(live)
      if(a?.kind==='move'||a?.item==='tailwind')combat=true
      return a
    }}
  }
})()

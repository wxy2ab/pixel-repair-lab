// New offensive options for the single-front controller. V11 remains frozen.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats,economy:E}=M
  const {pay,build,craft,lesson,funds,near,move,item,finish,act}=M.v11Orders
  const opening=[['mill',1],['quarry',1],['market',2,2],['quarry',2,2],['mill',2],['capital',2],['mill',3]]
  const slot=(s,q,keep=0)=>{
    for(const [x,n,b] of q){
      const a=build(s,x,n,b,keep)
      if(a)return a
    }
  }
  function draft(c,live,limit,save,speed=false){
    const {s,line,chief,threats,ranked}=c
    if(line.length>=limit)return
    const cells=M.recruitCells(live)
    if(!cells.length)return
    let best=-Infinity,choice
    const money=funds(s)-save
    for(const type of M.recruitTypes(s)){
      const r=stats(M.twilightUnit(s,{type,side:0}))
      if(r.cost>money)continue
      const damage=Math.max(...r.attacks.map(w=>(w.damage+3)*(w.strikes+1)))
      const value=(damage+r.reach*42+(r.mp+Number(!!r.mobility.fly)*3)*(speed?12:3)+r.hp*.28)/r.cost**.8
      if(value>best){best=value;choice={type,cost:r.cost}}
    }
    if(!choice)return
    const goal=threats[0]??ranked[0]?.goal??chief
    cells.sort((a,b)=>d(a,goal)-d(b,goal))
    return pay(s,{kind:'recruit',type:choice.type,...cells[0]},{gold:choice.cost},save)
  }


  function repel(live,c){
    const {s,chief,foes,line,range}=c
    let best=0,chosen
    if(!chief.gear){
      if(M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
      const q=craft(s,'cloak')
      if(q)return q
    }
    for(const u of line){
      if(u.acted||u.guard)continue
      const r=range.get(u)
      for(const v of foes){
        if(d(chief,v)>11||d(u,v)>u.mp+r.reach)continue
        for(const p of [u,...(u.mp?M.moves(live,u.id,true):[])]){
          const gap=d(p,v)
          if(!M.inReach(s,p,v,r.reach))continue
          for(const [attack,w] of r.attacks.entries()){
            if(gap>w.reach)continue
            const f=M.forecast(s,p===u?u:{...u,...p},v,w)
            const out=M.expected(f.attacker),back=M.expected(f.defender)
            const value=out-back+(out>=v.hp*.85?24:0)-d(chief,v)+(p===u?3:0)
            if(value>best){chosen=p===u?{kind:'attack',id:u.id,target:v.id,attack}:move(u,p);best=value}
          }
        }
      }
    }
    return chosen
  }
  // In a committed assault the rearguard handles home defense. Rank
  // available firing lanes again after every refill, move or casualty.
  function volley(c,live){
    const {s,ranked,line,range}=c,v=ranked[0].lord
    if(!v)return
    let shot,best=-Infinity
    for(const u of line){
      const r=range.get(u)
      if(u.guard||u.acted||d(u,v)>u.mp+r.reach)continue
      for(const p of [u,...(u.mp?M.moves(live,u.id,true):[])]){
        const gap=d(p,v)
        if(!M.inReach(s,p,v,r.reach))continue
        const from=p===u?u:{...u,x:p.x,y:p.y}
        for(const [attack,w] of r.attacks.entries()){
          if(w.reach<gap)continue
          const f=M.forecast(s,from,v,w)
          const value=M.expected(f.attacker)-M.expected(f.defender)*.25+(u===p?2:0)
          if(value>best){
            best=value
            shot=p===u?{kind:'attack',id:u.id,target:v.id,attack}:move(u,p)
          }
        }
      }
    }
    if(shot){
      const pool=s.commands[0]
      if(!pool.used&&pool.points>=3)return {kind:'order',order:'charge',id:shot.id}
      return shot
    }
  }
  function shield(c){
    const {s,chief,range}=c,pool=s.commands[0]
    if(!pool.used&&pool.points>=2)return {kind:'order',order:'ward',id:chief.id}
    if(!chief.gear){
      if(M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
      const a=craft(s,'cloak')
      if(a)return a
    }
    if(chief.hp+8<range.get(chief).hp){
      if(M.usable(s,chief,'potion'))return item(chief,'potion')
      const a=craft(s,'potion')
      if(a)return a
    }
    return lesson(s,chief,'vigor')
  }
  // Stable public inputs. No enemy roster, changing fog frontier, seed,
  // arena identifier, or inferred position of an unobserved opponent.
  M.v12Features=s=>{
    const m=M.mapOf(s),caps=M.townLimits(s),posts=m.spawns.filter(p=>p.type==='leader')
    const types=M.rosterFor(M.stageConfig(s.config,s.chapter).race)
    const rs=types.map(type=>stats(M.twilightUnit(s,{type,side:0})))
    const bows=rs.filter(r=>r.reach>=3)
    const dist=d(posts[0],posts[1])
    return [
      (dist-31)/8,(m.w-37)/4,(m.rules.richness??2)-2,
      +(m.fog?.mode==='all'),+(m.fog?.mode==='areas'),
      (caps.actions||0)/3,(caps.trade||0)/2,
      rs.filter(r=>r.mobility.fly).length/3,
      Math.max(...rs.map(r=>r.mp))-8,
      (Math.max(0,...bows.map(r=>r.mp))-6)/2,
      (Math.min(24,...bows.map(r=>r.cost))-17)/4,
      Math.max(0,...bows.map(r=>r.attacks[0].strikes))-3,
      (rs.reduce((n,r)=>n+r.hp,0)/rs.length-34)/6
    ].map(x=>Math.round(x*1e4)/1e4)
  }
  // Build refills and reserve production. The light formation
  // leave before the horn workshop. A longer muster buys more sorties.
  const lateTurn=k=>[7,8,9,10][k]
  function sortie(s,k){
    const late=lateTurn(k)
    const fallback=M.v9Commands(s,3,true)
    const seen=new Set()
    let buy=70,wind=12,orders=150
    const round=s.round
    function next(live=s){
      if(live.phase!=='playing'||live.side||live.round!==round)return null
      if(--orders<=0)return fallback(live)
      const vis=M.v4Visible(live),c=M.v7Context(vis)
      const {chief,range,line,ranked,foes,threats}=c
      const goal=ranked[0].goal
      if(!goal||!line.length||s.round>late+3)return fallback(live)
      const squad=line.filter(u=>!u.acted&&!u.guard)
      squad.sort((a,b)=>range.get(b).reach-range.get(a).reach||d(a,goal)-d(b,goal))
      const shot=volley(c,live)
      if(shot){
        const u=line.find(u=>u.id===shot.id)
        if(shot.kind==='attack'){
          const a=lesson(vis,u,'flurry')
          if(a)return a
          if(!u.gear||u.gear==='boots'){
            if(M.usable(vis,u,'prism'))return item(u,'prism','equip')
            const b=craft(vis,'prism')
            if(b)return b
          }
          if(!u.tonic){
            if(M.usable(vis,u,'hawkbrew'))return item(u,'hawkbrew')
            const b=craft(vis,'hawkbrew')
            if(b)return b
          }
        }
        return shot
      }
      const horn=line.find(u=>u.acted&&u.gear&&M.inReach(vis,u,goal,range.get(u).reach))
      if(horn){
        if(M.usable(vis,horn,'skyhorn'))return item(horn,'skyhorn')
        const a=craft(vis,'skyhorn')
        if(a)return a
      }
      if(s.round<late&&s.round>=3){
        const promote=c.own.find(M.promotable)
        if(promote){
          const high=[1,2].map(branch=>{
            const r=stats({...promote,branch})
            return r.reach*14+r.mp*2+r.hp*.28+Math.max(...r.attacks.map(w=>w.damage*w.strikes))
          })
          return {kind:'promote',id:promote.id,branch:high[0]>=high[1]?1:2}
        }
        const a=(s.round>=4||near(chief,foes)<14)&&shield(c)||repel(live,c)
        if(a)return a
      }
      if(buy>0){
        --buy
        const a=slot(vis,[...opening,['quarry',3,2],['market',3,2],
          ['forge',1],['academy',2],['sanctum',3],['forge',2],...(k>=1?[['capital',3],['quarry',4,2],['sanctum',4]]:[])])
        if(a)return a
        if(s.round<late&&s.round>=3&&funds(vis)>=21&&line.filter(u=>range.get(u).reach>=3).length<4){
          const a=draft(c,live,9,0,k===0)
          if(a)return a
        }
        buy=0
      }
      if(s.round<=late){
        for(let u of squad){
          if(!u.gear&&(range.get(u).reach>=3||range.get(u).mobility.fly)){
            if(M.usable(vis,u,'boots'))return item(u,'boots','equip')
            const a=craft(vis,'boots')
            if(a)return a
          }
        }
      }
      if(s.round<late)return {kind:'end'}
      for(const u of squad){
        if(!u.mp||seen.has(u.id))continue
        seen.add(u.id)
        let best=d(u,goal)+.2,pick
        for(const p of M.moves(live,u.id,true)){
          const score=d(p,goal)-M.terrainInfo(vis,p.x,p.y,u,0,range.get(u)).defense*.012
          if(score<best){best=score;pick=p}
        }
        if(pick)return move(u,pick)
      }
      if(squad.length&&wind>0){
        if(M.usable(vis,chief,'tailwind')){
          seen.clear()
          --wind
          return item(chief,'tailwind')
        }
        if(!vis.bag.tailwind){
          const a=craft(vis,'tailwind')
          if(a)return a
        }
        for(const u of squad){
          if(u.mp<range.get(u).mp&&range.get(u).reach>1){
            if(M.usable(vis,u,'elixir')){
              --wind
              seen.delete(u.id)
              return item(u,'elixir')
            }
            const a=craft(vis,'elixir')
            if(a)return a
          }
        }
        wind=0
      }
      return fallback(live)
    }
    return {next,samples:0,commands:0}
  }
  M.v12Sortie=sortie
  M.v12Orders=Object.freeze({slot,draft,shield,repel,volley})
})()

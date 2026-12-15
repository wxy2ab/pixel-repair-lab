// A second generation of rollout actions for the macro critic. Clear
// recruitment cells early, maintain a reserve, then send one reinforced wave.
// The tactical head chooses intercepts before a unit is committed to travel.
;(()=>{
  'use strict'
  const M=globalThis.MV,{stats,distance:d,economy:E}=M
  const {near,act,move,item,build,craft,lesson,funds,pay}=M.v11Orders
  const market=[['academy'],['market',2],['capital',2],['mill'],['capital',3],['market',3],
    ['mill',3,2],['forge'],['quarry',2,2],['market',4],['mill',4,2],['capital',4],
    ['academy',2],['forge',2],['sanctum',3],['heritage',3]]
  const gold=[['academy'],['market',2],['capital',2,2],['mill',2,2],['capital',3,2],
    ['forge'],['market',3],['mill',4,2],['academy',2],['market',4],['quarry',2,2],
    ['capital',4,2],['forge',2],['sanctum',3],['heritage',3]]
  const swift=[['academy'],['market',2],['capital',2],['sanctum',3],['mill'],
    ['capital',3],['market',3],['forge'],['mill',3,2],['quarry',2,2],['academy',2],
    ['market',4],['capital',4],['forge',2],['mill',4,2],['heritage',3]]
  const abundant=[['mill'],['quarry'],['market',2,2],['quarry',2,2],['mill',2],
    ['capital',2],['academy',2],['market',3,2],['quarry',3,2],['forge',2],
    ['sanctum',3],['capital',3],['mill',3],['quarry',4,2],['sanctum',4],['forge',3],['capital',4]]
  const direct=(s,op,type,more)=>{
    const a=act(op,type,more)
    if(E.quote(s,a))return a
  }
  const power=r=>Math.max(...r.attacks.map(w=>w.strikes*(w.damage+2)))
  function economy(c,live,k,open){
    const {s,own,foes,chief,line,range,map,ranked,threats}=c
    const pool=s.commands[0],danger=threats.length||near(chief,foes)<=10
    const hurt=range.get(chief).hp-chief.hp,week=s.round
    const p=own.find(M.promotable)
    if(p){
      const [a,b]=[1,2].map(branch=>stats({...p,branch})).map(r=>power(r)+r.reach*15+r.mp*2+r.hp*.2)
      return {kind:'promote',id:p.id,branch:a>=b?1:2}
    }
    if(hurt>=10){
      if(M.usable(s,chief,'potion'))return item(chief,'potion')
      const a=direct(s,'craft','potion')
      if(a)return a
    }
    if(!chief.gear&&M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
    if(!M.townBlocked(s,'actions')){
      if(danger||week>=(open?6:10)){
        const a=(!chief.gear&&direct(s,'craft','cloak'))||direct(s,'train','vigor',{id:chief.id})
        if(a)return a
      }
      const rule=map.rules
      if(rule.city&&week>=(open?5:11)&&rule.project!=='off'&&M.projectLevel(s,0)<3){
        const a=direct(s,'project',s.eco.projects?.[0]?.type??(rule.project==='either'?'trade':rule.project))
        if(a)return a
      }
      if(!M.townBlocked(s,'build')){
        const plan=open?abundant:k===0?market:k===1?gold:swift
        for(const [name,n=1,b] of plan){
          const a=build(s,name,n,b,0)
          if(a&&(open||a.op!=='buy'&&a.op!=='sell'))return a
        }
      }
    }
    const bank=open?funds(s):s.gold[0]
    const keep=danger?0:open?(week<3?60:week<6?45:32):M.capitalLevel(s)<3?4:0
    if(bank>=keep+11&&line.length<22){
      const cells=M.recruitCells(live)
      if(cells.length){
        const choices=M.recruitTypes(s).map(type=>{
          const r=stats(M.twilightUnit(s,{type,side:0}))
          const speed=r.mp+(r.mobility.fly?3:0)
          return {type,cost:r.cost,score:(power(r)+r.reach*39+speed*4+r.hp*.21)/r.cost**.70}
        }).sort((a,b)=>b.score-a.score)
        const pick=danger?choices.find(a=>a.cost<=bank):choices[0]
        if(pick&&pick.cost<=bank-keep){
          const target=threats[0]??ranked[0].goal??chief
          cells.sort((a,b)=>d(a,target)-d(b,target))
          const a=pay(s,{kind:'recruit',...cells[0],type:pick.type},{gold:pick.cost},keep)
          if(a)return a
        }
      }
    }
    if(!M.townBlocked(s,'actions')&&(!open||week>=5)){
      const wind=direct(s,'craft','tailwind')
      if(wind&&(s.bag.tailwind||0)<(line.length>=10?3:1))return wind
      for(const u of line){
        if(u.acted||range.get(u).reach<3)continue
        const q=direct(s,'train','flurry',{id:u.id})
        if(q)return q
        if(!u.gear){
          if(M.usable(s,u,'prism'))return item(u,'prism','equip')
          const a=direct(s,'craft','prism')
          if(a)return a
        }
      }
    }
    if(!pool.used&&pool.points>=2&&week>=5&&!danger&&!foes.some(v=>near(v,line)<10))
      return {kind:'order',order:'ward',id:chief.id}
  }
  function deploy(c,live,sent){
    const {s,line,foes,range,chief,map}=c
    const cores=c.ranked.filter(t=>t.goal).map(t=>t.goal)
    for(const u of line){
      if(u.acted||u.guard||!u.mp||sent.has(u.id))continue
      sent.add(u.id)
      let pick,best=0
      for(const p of M.moves(live,u.id,true,true)){
        const radius=d(p,chief)
        if(radius<=1||radius>6||foes.some(v=>d(p,v)<=range.get(v).reach+range.get(v).mp))continue
        const visible=!s.fog||M.explored(s,p)
        const village=visible&&map.tiles[p.y][p.x]==='v'&&s.villages[M.villageKey(p)]!==0
        const mine=visible&&map.economy.sources.some((v,i)=>s.eco.owners[i]!==0&&!d(v,p))
        const bonus=d(u,chief)<=1?10:-6
        const cover=visible?M.terrainInfo(s,p.x,p.y,u,0,range.get(u)).defense:30
        const score=bonus+(village?24:mine?14:0)-Math.abs(radius-3)*2+near(u,cores)-near(p,cores)+.1*(cover-30)
        if(score>best){best=score;pick=p}
      }
      if(pick)return move(u,pick)
    }
  }
  function strike(c,live,model,search,pending){
    const {s,chief,foes,line,map,range}=c
    if(!foes.length)return
    if(pending.a){
      const a=pending.a
      pending.a=null
      if(M.preview(s,a.id,a.target,a.attack))return a
    }
    if(!foes.some(v=>line.some(u=>!u.acted&&d(u,v)<=u.mp+range.get(u).reach)))return
    const graph=M.v13Search.encode(s,M.v13Search.lanes(s,live))
    const e=M.v13Search.select(graph,model.combat,map.rules.victory==='leaders',search)
    if(!e||e.score<=0||e.u===chief&&e.loss>.01)return
    const {u,v,p}=e,leader=v.type==='leader'
    const pool=s.commands[0]
    if(!pool.used&&pool.points>=3)return {kind:'order',order:'charge',id:u.id}
    if(!u.gear&&M.usable(s,u,'prism'))return item(u,'prism','equip')
    const a=direct(s,'train','flurry',{id:u.id})||!u.gear&&direct(s,'craft','prism')
    if(a)return a
    if(leader&&!u.tonic){
      if(M.usable(s,u,'hawkbrew'))return item(u,'hawkbrew')
      const q=craft(s,'hawkbrew')
      if(q)return q
    }
    const attack={kind:'attack',id:u.id,target:v.id,attack:e.index}
    if(p===u)return attack
    pending.a=attack
    return move(u,p)
  }
  M.v13Front=(s,k,model=M.v13Model,search=true)=>{
    const caps=M.townLimits(s),open=!caps.actions&&!caps.trade
    const round=s.round,mode=k===1?0:5,base=M.v8Commands(s,mode,{income:true,convoy:true})
    const sent=new Set(),pending={}
    let buy=80,budget=0,contact=true
    return {index:k,plan:{name:['citadel','guild','wing'][k]},next(live=s){
      if(live.round!==round||live.side||live.phase!=='playing')return null
      if(++budget>140+5*live.units.length)return {kind:'end'}
      const c=M.v7Context(M.v4Visible(live))
      if(buy>0){
        buy--
        const a=economy(c,live,k,open)
        if(a)return a
        buy=0
      }
      if(contact){
        const shot=strike(c,live,model,search,pending)
        if(shot)return shot
        contact=false
      }
      const line=c.line.length,critical=c.threats.length
      const wait=open?round<7:k===0?round<=(s.gold.length===2?5:8):k===1?round<=(s.gold.length===2?9:14):round<=(s.gold.length===2?7:11)
      if(wait&&!critical&&line<(k===1?19:16)){
        const a=deploy(c,live,sent)
        if(a){contact=true;return a}
        return {kind:'end'}
      }
      const a=base(live)
      if(a?.kind==='move'||a?.item==='tailwind')contact=true
      return a
    }}
  }
})()

// V13 command primitives. The learned controller can change its deployment
// every turn. Promotions, budgets, occupancy and combat stay engine-owned.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats,economy:E}=M
  const {near,move,item,build,act,pay}=M.v11Orders
  const ready=u=>!u.acted&&!u.guard
  const sum=(xs,f)=>xs.reduce((a,b)=>a+f(b),0)
  const direct=(s,op,type,opts)=>{const a=act(op,type,opts);return E.quote(s,a)?a:null}
  const plan=[['academy'],['market',2],['capital',2],['sanctum',1],['academy',2],['sanctum',3,2],
    ['capital',3],['forge'],['mill',3,2],['market',3],['academy',2],['quarry',2,2],
    ['market',4],['capital',4],['sanctum',4,2],['forge',2],['academy',3]]
  const open=[['mill'],['quarry'],['market',2,2],['quarry',2,2],['academy'],
    ['capital',2],['sanctum',3,2],['market',3,2],['forge'],['academy',2],
    ['capital',3],['mill',3],['quarry',4,2],['sanctum',4,2],['forge',3],['capital',4]]
  function invest(s,steps,trade){
    if(M.townBlocked(s,'build'))return
    for(const [type,n=1,branch=1] of steps){
      const a=build(s,type,n,branch)
      if(a&&(trade||!['buy','sell'].includes(a.op)))return a
    }
  }
  function promotion(c){
    const u=c.own.find(M.promotable)
    if(!u)return
    const power=branch=>{
      const r=stats({...u,branch})
      return Math.max(...r.attacks.map(w=>w.damage*w.strikes+13*w.reach))+r.mp*2+r.hp*.21
    }
    return {kind:'promote',id:u.id,branch:power(1)>=power(2)?1:2}
  }
  function graduate(c,trade){
    const {s,own,range,chief}=c
    if(!E.has(s,0,'sanctum',2,3))return
    const pupils=own.filter(u=>!u.branch&&u.xp<range.get(u).xp)
    let best=0,center
    for(const u of own){
      const score=sum(pupils,b=>d(b,u)<=1?1+(b.xp>=4?.35:0)+(range.get(b).reach>=3?.35:0):0)
      if(score>best){center=u;best=score}
    }
    if(best>=2||center&&!chief.branch&&d(center,chief)<=1){
      if(M.usable(s,center,'laurel'))return item(center,'laurel')
      const a=trade?M.v11Orders.craft(s,'laurel'):direct(s,'craft','laurel')
      if(a)return a
    }
  }
  function civil(c){
    const {s,map}=c,r=map.rules
    if(!r.city||M.townBlocked(s,'actions'))return
    const level=M.projectLevel(s,0),path=s.eco.projects?.[0]?.type??(r.project==='either'?'trade':r.project)
    if(path!=='off'&&level<3&&E.projectReady(s,0,path,level)){
      const a=direct(s,'project',path)
      if(a)return a
      if(!M.townBlocked(s,'trade')){
        const cost=M.projects[path].stages[level].cost
        for(const k of Object.keys(M.ecoStock(s,0))){
          const n=cost[k]-M.ecoStock(s,0)[k]
          if(n>0){
            const b=direct(s,'buy',k,{amount:n>3?5:n>1?3:1})||direct(s,'buy',k,{amount:1})
            if(b)return b
          }
        }
      }
    }
    if(M.ecoCount(s,0)<r.buildings){
      for(const name of ['forge','academy','mill','quarry','market','sanctum','hall','armory']){
        const a=direct(s,'build',name)
        if(a)return a
      }
    }
  }
  function hire(c,live,trade,save){
    const {s,chief,line,ranked,threats}=c
    if(line.length>=19||!trade&&s.gold[0]<save+11)return
    const cells=M.recruitCells(live)
    if(!cells.length)return
    const money=(trade?M.v11Orders.funds(s):s.gold[0])-save
    let pick,best=0
    for(const type of M.recruitTypes(s)){
      const u=M.twilightUnit(s,{side:0,type}),r=stats(u),p=stats({...u,branch:1})
      if(money<r.cost||r.reach<3&&!threats.length&&line.length>=6)continue
      const power=t=>Math.max(...t.attacks.map(w=>(w.damage+2)*w.strikes+24*w.reach))
      const score=(power(r)+power(p)*.6+r.mp*4+Number(!!r.mobility.fly)*11+r.hp*.22)/r.cost**.74
      if(score>best){best=score;pick={type,cost:r.cost}}
    }
    if(!pick)return
    const goal=threats[0]??ranked[0].goal??chief
    cells.sort((a,b)=>d(a,goal)-d(b,goal))
    return pay(s,{kind:'recruit',type:pick.type,...cells[0]},{gold:pick.cost},save)
  }
  function protect(c){
    const {s,chief,range,own}=c
    if(!chief.gear){
      if(M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
      const make=direct(s,'craft','cloak')
      if(make)return make
    }
    if(chief.hp<range.get(chief).hp-10||sum(own,u=>Math.min(20,range.get(u).hp-u.hp))>=44){
      if(M.usable(s,chief,'daybreak'))return item(chief,'daybreak')
      const a=direct(s,'craft','daybreak')
      if(a)return a
      if(chief.hp<range.get(chief).hp-10){
        if(M.usable(s,chief,'potion'))return item(chief,'potion')
        const b=direct(s,'craft','potion')
        if(b)return b
      }
    }
    return direct(s,'train','vigor',{id:chief.id})
  }
  function shop(c,live,fast){
    const {s,map,chief,range,threats,line}=c,r=s.round
    const free=!M.townLimits(s).actions&&!M.townLimits(s).trade
    const alarm=threats.length||near(chief,c.foes)<=9
    if(!chief.acted&&chief.hero?.bondRound!==r&&range.get(chief).reach<4){
      const bond=M.heroBonds(s,chief).filter(b=>!b.reason&&b.attacks[0].reach>range.get(chief).reach)
        .sort((a,b)=>b.attacks[0].reach-a.attacks[0].reach)[0]
      if(bond)return {kind:'bond',id:chief.id,type:bond.type,branch:bond.branch}
    }
    const urgent=r>map.limit-10
    if(urgent){const a=civil(c);if(a)return a}
    if(!M.townBlocked(s,'actions')){
      if(chief.hp<32){const a=protect(c);if(a)return a}
      const b=graduate(c,free&&r>=4)
      if(b)return b
      const a=(alarm||r>=9&&chief.branch)&&protect(c)
      if(a)return a
      if(r>=11&&!alarm){const q=civil(c);if(q)return q}
      const q=invest(s,free?open:plan,free)
      if(q)return q
      if(r>=8){const a=civil(c);if(a)return a}
      const advanced=invest(s,[['heritage',3],['forge',3],['mill',4,2]],false)
      if(advanced)return advanced
    }
    if(free&&r<3&&!alarm)return
    const reserve=urgent||alarm?0:free?(r<5?28:15):M.capitalLevel(s)<3?5:0
    const a=hire(c,live,free&&line.length<13,reserve)
    if(a)return a
    if(line.length>3){
      for(const u of line){
        if(range.get(u).reach<3)continue
        const b=direct(s,'train','flurry',{id:u.id})
        if(b)return b
        if(!u.gear){
          if(M.usable(s,u,'prism'))return item(u,'prism','equip')
          const q=direct(s,'craft','prism')
          if(q)return q
        }
      }
    }
  }
  function attack(c,live,model,search,order){
    const {s,map,own,foes,range,chief}=c
    if(!foes.length)return
    const edges=M.v13Search.lanes(s,live,0,false,order.pending)
    if(!edges.length){order.pending=null;return}
    const e=M.v13Search.select(M.v13Search.encode(s,edges),model,map.rules.victory==='leaders',search)
    const {u,v,p}=e,royal=v.type==='leader'
    if(e.score<0&&!royal&&!e.threatens)return
    if(u===chief&&(e.loss>.05||e.taken>=chief.hp*.4))return
    const pool=s.commands[0]
    if(!pool.used&&pool.points>=3){
      const band=own.filter(b=>ready(b)&&foes.some(t=>d(b,t)<=b.mp+range.get(b).reach))
      let best=0,center
      for(const a of own){
        const k=sum(band,b=>d(b,a)<=1?b===u&&royal?5:1:0)
        if(k>best){best=k;center=a}
      }
      if(center)return {kind:'order',id:center.id,order:'charge'}
    }
    if(u!==p&&!order.pending){
      order.pending=u.id
      return move(u,p)
    }
    order.pending=null
    if(u!==p&&!M.inReach(s,u,v,range.get(u).attacks[e.index].reach))return move(u,p)
    if(!u.gear&&M.usable(s,u,'prism'))return item(u,'prism','equip')
    const a=direct(s,'train','flurry',{id:u.id})||!u.gear&&direct(s,'craft','prism')
    if(a)return a
    if(!u.tonic&&(royal||e.dealt>=13)){
      if(M.usable(s,u,'hawkbrew'))return item(u,'hawkbrew')
      const b=direct(s,'craft','hawkbrew')
      if(b)return b
    }
    return {kind:'attack',id:u.id,target:v.id,attack:e.index}
  }
  function advance(c,live,sent,fast){
    const {s,chief,foes,ranked,map,line,range}=c
    const small=s.gold.length===2,now=s.round
    const group=line.filter(u=>u.branch).length
    const leave=fast?now>=5:now>=(small?12:14)||group>=5&&now>=(small?7:9)
    const scout=leave&&s.fog&&!foes.length&&!ranked.some(t=>t.goal)?M.scoutGoals(s):[]
    const primary=ranked.find(t=>t.goal)?.goal
    const danger=foes.filter(v=>d(chief,v)<=10)
    const prizes=new Set()
    const known=p=>!s.fog||M.explored(s,p)
    for(const p of map.economy.villages)if(known(p)&&s.villages[M.villageKey(p)]!==0)prizes.add(M.villageKey(p))
    const walkers=line.filter(u=>ready(u)&&u.mp&&!sent.has(u.id))
      .sort((a,b)=>range.get(b).reach-range.get(a).reach||b.mp-a.mp)
    for(const u of walkers){
      sent.add(u.id)
      const defend=d(chief,u)<=11&&danger.length
      const target=defend?danger:primary&&leave&&(map.rules.victory==='leaders'||!foes.length)?[primary]:foes.length?foes:primary?[primary]:scout
      const focus=target.reduce((a,b)=>!a||d(u,b)<d(u,a)?b:a,null)
      const start=d(u,chief),r=range.get(u)
      const progress=leave||defend||start>7
      let best=0,pick
      for(const p of M.moves(live,u.id,true,true)){
        const radius=d(chief,p)
        if(!leave&&radius>(defend?9:6)&&radius>=start)continue
        const seen=known(p),close=d(u,p)
        const risk=sum(foes,b=>+(d(p,b)<=range.get(b).mp+range.get(b).reach))
        const goal=!leave&&!defend&&start>6?chief:focus
        const gain=goal?d(u,goal)-d(p,goal):0
        const prize=prizes.has(M.villageKey(p))
        const cover=seen?M.terrainInfo(s,p.x,p.y,u,0,r).defense:30
        const prep=radius<=1&&!u.branch&&now<=10&&r.reach>=2
        const makeRoom=start<=1&&(u.branch||r.reach<2||now<6&&r.reach<3)
        const score=(prize?8:0)+gain*(progress?2:.18)+(cover-35)*.04
          +(makeRoom&&radius>=2?5:0)+(prep?start>1&&now>=6?5:0:0)
          -(radius<=1&&(u.branch||r.reach<2)?5:0)-risk*(leave?.35:4)
          +(!seen&&leave?1:0)+(scout.length?near(p,line.filter(b=>b!==u))*.4:0)
          -(progress?.2:1.8)-close*.01
        if(score>best){best=score;pick=p}
      }
      if(pick)return move(u,pick)
    }
  }
  M.v13Command=function(s,mode,model,search=true){
    const round=s.round,sent=new Set(),order={pending:null}
    let budget=0,shopping=true,empty=false
    function next(live=s){
      if(live.side||live.phase!=='playing'||live.round!==round)return null
      if(++budget>140+5*live.units.length)return {kind:'end'}
      const c=M.v7Context(M.v4Visible(live))
      const free=promotion(c)
      if(free)return free
      if(shopping){
        const a=shop(c,live,mode)
        if(a)return a
        shopping=false
      }
      if(!empty){
        const shot=attack(c,live,model,search,order)
        if(shot)return shot
        empty=true
      }
      const a=advance(c,live,sent,mode)
      if(a){empty=false;return a}
      const pool=live.commands[0]
      if(!pool.used&&pool.points>=2&&round>=4)return {kind:'order',order:'ward',id:c.chief.id}
      const finish=hire(c,live,false,5)
      if(finish)return finish
      return {kind:'end'}
    }
    return {next,samples:0,commands:0}
  }
})()

// Commit all unspent ranks together. Each movement refill is worth
// more after the slow part of the formation has already moved.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,economy:E}=M
  const {near,move,act,build,item}=M.v11Orders
  const ready=u=>!u.acted&&!u.guard
  const quote=(s,op,type,data)=>{
    const a=act(op,type,data)
    if(E.quote(s,a))return a
  }
  const rail=[['sanctum'],['academy'],['sanctum',2],['capital',2],['sanctum',3]]
  const guild=[['market',2],['mill'],['capital',3],['market',3],['forge'],['mill',3,2],['quarry',2,2],['market',4],['academy',2]]
  function invest(s,steps){
    for(const [t,n=1,b] of steps){
      const a=build(s,t,n,b)
      if(a&&a.op!=='buy'&&a.op!=='sell')return a
    }
  }
  function draft(c,live){
    const {s,chief,line,ranked}=c
    const reserve=M.capitalLevel(s)<2?4:0
    if(line.length>22||s.gold[0]<reserve+11)return
    const cells=M.recruitCells(live)
    if(!cells.length)return
    let top=0,pick
    for(const type of M.recruitTypes(s)){
      const r=M.stats(M.twilightUnit(s,{type,side:0}))
      const value=(Math.max(...r.attacks.map(w=>w.strikes*(w.damage+2)))+r.reach*38+r.mp*8+12*Number(!!r.mobility.fly))/r.cost**.71
      if(value>top){top=value;pick={type,price:r.cost}}
    }
    if(!pick||pick.price+reserve>s.gold[0])return
    const target=ranked[0].goal??chief
    cells.sort((a,b)=>d(a,target)-d(b,target))
    return {kind:'recruit',type:pick.type,...cells[0]}
  }
  function town(c,live,needed){
    const {s,chief,range,threats}=c
    if(!chief.gear&&M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
    if(!M.townBlocked(s,'actions')){
      if(chief.hp<=range.get(chief).hp-12){
        if(M.usable(s,chief,'potion'))return item(chief,'potion')
        const q=quote(s,'craft','potion')
        if(q)return q
      }
      const a=invest(s,rail)
      if(a)return a
      if((s.bag.tailwind||0)<needed&&E.has(s,0,'sanctum',1,3)){
        const q=quote(s,'craft','tailwind')
        if(q)return q
        const stock=M.ecoStock(s)
        if(stock.gem<2&&s.round>=6){
          const buy=quote(s,'buy','gem',{amount:3})
          if(buy)return buy
        }
      }
      if(threats.length||s.round>=7){
        const q=quote(s,'train','vigor',{id:chief.id})||!chief.gear&&quote(s,'craft','cloak')
        if(q)return q
      }
      const b=invest(s,guild)
      if(b)return b
    }
    return draft(c,live)
  }
  function forward(c,live,goal,used,launch,wait){
    const {line,chief,map,s,range,foes}=c
    const fighters=line.filter(u=>ready(u)&&u.mp&&!used.has(u.id))
    fighters.sort((a,b)=>d(a,goal)-d(b,goal))
    for(const u of fighters){
      used.add(u.id)
      const rank=range.get(u)
      const dist=!launch||s.fog||rank.mobility.fly?p=>d(p,goal):M.distanceTo(s,u,[goal])
      const start=dist(u),gap=d(u,chief)
      let top=0,best
      for(const p of M.moves(live,u.id,true,true)){
        const known=!s.fog||M.explored(s,p)
        const v=known&&map.tiles[p.y][p.x]==='v'&&s.villages[M.villageKey(p)]!==0
        const r=d(p,chief)
        if(!launch){
          if(r>(wait?10:6)||r<=1||foes.some(f=>d(f,p)<=range.get(f).mp+range.get(f).reach))continue
        }
        const score=(start-dist(p))*(launch?4:wait?2:.72)+.15*(d(u,goal)-d(p,goal))+
          (!launch?(v?18:0)+(gap<=1?6:-1.7):0)
        if(score>top){top=score;best=p}
      }
      if(best)return move(u,best)
    }
  }
  M.v131Rally=(s,k=0,model=M.v13Model,search=true)=>{
    const round=s.round,moved=new Set()
    const base=M.v131Cohort(s,2,model,search)
    const delay=(M.townLimits(s).actions===1?1:0)+(k?2:0)
    const start=7+delay
    const reserve=k?5:3
    let n=0,shop=true,committed=false,done=round>start+(s.gold.length>2?7:4)
    return {index:k,plan:{name:'rally'+k},next(live=s){
      if(live.side||live.round!==round||live.phase!=='playing')return null
      if(done||++n>165)return base.next(live)
      const c=M.v7Context(M.v4Visible(live)),{s:v,ranked,chief,own,line,foes,threats}=c
      const goal=ranked.find(t=>t.goal)
      if(!goal){done=true;return base.next(live)}
      const u=own.find(M.promotable)
      if(u)return {kind:'promote',branch:1,id:u.id}
      if(shop){
        const a=town(c,live,reserve)
        if(a)return a
        shop=false
        committed=round>=start||(v.bag.tailwind||0)>=reserve||round>=5&&near(goal.goal,line)<=10&&(v.bag.tailwind||0)>=2
      }
      if(!committed){
        if(near(chief,foes)<=12){
          const a=M.v12Orders.repel(live,c)
          if(a)return a
        }
        const step=forward(c,live,goal.goal,moved,false,round>=start-2)
        if(step)return step
        return draft(c,live)||{kind:'end'}
      }
      const shot=goal.lord&&M.v12Orders.volley({...c,ranked:[goal]},live)
      if(shot)return shot
      if(threats.length&&near(goal.goal,line)>10){
        const defend=M.v12Orders.repel(live,c)
        if(defend)return defend
      }
      const step=forward(c,live,goal.goal,moved,true)
      if(step)return step
      const tired=line.filter(u=>ready(u)&&u.mp<c.range.get(u).mp)
      if(tired.length&&M.usable(v,chief,'tailwind')){moved.clear();return item(chief,'tailwind')}
      if(tired.length&&near(goal.goal,tired)<=11){
        const pool=v.commands[0]
        if(!pool.used&&pool.points>=2){
          const band=u=>tired.filter(a=>d(u,a)<=1).length
          const center=tired.sort((a,b)=>band(b)-band(a))[0]
          moved.clear()
          return {kind:'order',order:'march',id:center.id}
        }
        const f=tired.sort((a,b)=>d(a,goal.goal)-d(b,goal.goal))[0]
        if(M.usable(v,f,'elixir')){moved.delete(f.id);return item(f,'elixir')}
        const brew=quote(v,'craft','elixir')
        if(brew)return brew
      }
      done=true
      return base.next(live)
    }}
  }
})()

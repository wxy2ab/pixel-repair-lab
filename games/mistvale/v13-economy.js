// V13 supply controller. Capped towns plan around production and reserve
// actions to assemble a march. Open markets convert surplus into repeat fire.
// All offers are re-priced after each actual order.
;(()=>{
  'use strict'
  const M=globalThis.MV,{economy:E,distance:d,stats}=M
  const {act,item,near,move,build,pay,craft,lesson,funds}=M.v11Orders
  const {volley,repel}=M.v12Orders
  const awake=u=>!u.guard&&!u.acted
  const known=(s,p)=>!s.fog||M.explored(s,p)
  const direct=(s,a)=>E.quote(s,a)?a:null
  const limited=s=>{
    const cap=M.townLimits(s)
    return !!(cap.actions||cap.trade||cap.build||cap.craft||cap.train)
  }
  const siege=c=>c.map.rules.victory==='leaders'&&c.s.gold.length===2
  const exchange=[['market',2,2],['quarry',2,2],['mill',1],['capital',2],['quarry',3,2],
    ['mill',2],['market',3,2],['forge',1],['academy',2],['sanctum',3],['forge',2],
    ['capital',3],['sanctum',4]]
  const network=[['academy',1],['market',2],['mill',1],['capital',2],['capital',3],
    ['market',3],['mill',3,2],['quarry',1],['forge',1],['capital',4],
    ['market',4],['mill',4,2],['sanctum',3],['academy',2],['forge',2]]
  const convoy=[['sanctum',1],['academy',1],['capital',2,3],['sanctum',3]]
  function invest(s,plan,capped){
    if(M.townBlocked(s,'build'))return
    for(const [type,n,b] of plan){
      let a
      if(type==='capital'&&b===3){
        if(M.capitalLevel(s)<n)a=direct(s,act('capital',s.eco.capitals?.[0]?.type??'haven'))
      }else a=build(s,type,n,b)
      if(a&&(!capped||!['buy','sell'].includes(a.op)))return a
    }
  }
  function promote({own}){
    const u=own.find(M.promotable)
    if(!u)return
    const power=branch=>{
      const r=stats({...u,branch})
      return r.reach*18+r.mp*2+r.hp*.3+Math.max(...r.attacks.map(w=>w.damage*w.strikes))
    }
    return {kind:'promote',id:u.id,branch:power(1)>=power(2)?1:2}
  }
  function archer({s,chief,range}){
    if(chief.acted||chief.hero?.bondRound===s.round||range.get(chief).reach>=3)return
    const bow=M.heroBonds(s,chief).find(b=>!b.reason&&!b.active&&b.attacks[0].reach>=3)
    if(bow)return {kind:'bond',id:chief.id,type:bow.type,branch:bow.branch}
  }
  function hire(c,limit,keep,trade){
    const {s,chief,foes,line,threats,ranked,map}=c
    if(line.length>=limit||s.round>=map.limit||!trade&&s.gold[0]<keep+11)return
    const cells=M.recruitCells(s)
    if(!cells.length)return
    const dangerous=threats.length>0
    const budget=(trade?funds(s):s.gold[0])-keep
    const choices=M.recruitTypes(s).map(type=>{
      const r=stats(M.twilightUnit(s,{type,side:0}))
      const speed=r.mp+(r.mobility.fly?4:0)
      const edge=foes.reduce((z,v)=>z+M.matchup(r.attacks[0],v),0)/Math.max(1,foes.length)
      const power=Math.max(...r.attacks.map(w=>(w.damage+1)*w.strikes))
      const value=(power+edge*.2+r.reach*44+speed*(dangerous?3:9)+r.hp*.25)/r.cost**.62
      return {value,type,cost:r.cost}
    }).sort((a,b)=>b.value-a.value)
    const pick=dangerous?choices.find(q=>q.cost<=budget):choices[0]
    if(!pick||pick.cost>budget)return
    const target=threats[0]??ranked[0].goal??chief
    cells.sort((a,b)=>d(a,target)-d(b,target))
    const a={kind:'recruit',type:pick.type,...cells[0]}
    return trade?pay(s,a,{gold:pick.cost},keep):a
  }
  function project(c){
    const {s,map}=c,r=map.rules
    if(!r.city||M.townBlocked(s,'actions'))return
    const level=M.projectLevel(s,0),need=M.ecoCount(s,0)<r.buildings
    if(level<3&&r.project!=='off'){
      const type=s.eco.projects?.[0]?.type??(r.project==='either'?'trade':r.project)
      const a=direct(s,act('project',type))
      if(a)return a
    }
    if(need){
      for(const type of ['quarry','forge','sanctum','mill','market','academy','hall','armory']){
        const a=direct(s,act('build',type))
        if(a)return a
      }
    }
  }
  function launch(c){
    const {s,map}=c,t=M.townLimits(s)
    const large=map.w>33
    if(!limited(s))return large?7:6
    return (t.actions===1?9:t.actions===2?7:6)+(large?1:0)
  }
  function prep(c){
    const {s,chief,range,line,threats,foes}=c
    const capped=limited(s),raid=siege(c),turn=s.round,active=turn>=launch(c)
    const a=promote(c)||archer(c)
    if(a)return a
    if(!chief.gear&&M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
    const windLimit=c.map.w>33?5:4
    const reserve=capped&&raid&&turn<=launch(c)+3&&(s.bag.tailwind??0)<windLimit
    if(reserve&&turn>=launch(c)-1&&!M.townBlocked(s,'actions')&&E.has(s,0,'sanctum',1,3)){
      const a=direct(s,act('craft','tailwind'))
      if(a)return a
    }
    if(threats.length){
      const pool=s.commands[0]
      if(!pool.used&&pool.points>=2&&!active)return {kind:'order',id:chief.id,order:'ward'}
      if(chief.hp+12<range.get(chief).hp){
        if(M.usable(s,chief,'potion'))return item(chief,'potion')
        const b=direct(s,act('craft','potion'))
        if(b)return b
      }
      const b=direct(s,act('train','vigor',{id:chief.id}))||!chief.gear&&direct(s,act('craft','cloak'))
      if(b)return b
    }
    if(!M.townBlocked(s,'actions')){
      const b=invest(s,capped?(raid?convoy:network):exchange,capped)
      if(b)return b
      if(reserve){
        const a=direct(s,act('craft','tailwind'))
        if(a)return a
        if(turn>=4&&M.ecoStock(s).gem<2){
          const buy=direct(s,act('buy','gem',{amount:3}))
          if(buy)return buy
        }
      }
      if((!raid||turn>launch(c)+3)&&turn>=6){
        const a=project(c)
        if(a)return a
      }
      if(!chief.gear&&(!raid||turn<launch(c)-1||near(chief,foes)<=11)){
        const a=direct(s,act('craft','cloak'))
        if(a)return a
      }
    }
    if(!capped&&raid){
      if(active)return
      const elite=runner(c)
      if(elite&&E.has(s,0,'forge')){
        if(!elite.gear){
          if(M.usable(s,elite,'boots'))return item(elite,'boots','equip')
          const a=craft(s,'boots')
          if(a)return a
        }
        const a=lesson(s,elite,'temper')||lesson(s,elite,'march')
        if(a)return a
      }
    }
    const n=raid?capped?12:8:16
    const keep=raid&&capped&&M.capitalLevel(s)===1?3:0
    if(capped||!raid||turn<=3){
      const q=hire(c,n,keep,!capped)
      if(q)return q
    }
    if(!active&&!capped){
      const u=line.find(u=>!u.gear&&range.get(u).reach>=3)
      if(u){
        if(M.usable(s,u,'boots'))return item(u,'boots','equip')
        return direct(s,act('craft','boots'))
      }
    }
  }
  // Capture income without walking a lone recruit into a visible threat.
  // As the reserve grows, stage just beyond one enemy activation.
  function position(c,live,moved){
    const {s,chief,foes,line,ranked,map,range}=c
    const goal=ranked[0]?.goal
    const raid=siege(c)
    const departing=raid&&s.round>=launch(c)-(limited(s)?2:3)
    for(const u of line){
      if(!awake(u)||!u.mp||moved.has(u.id))continue
      moved.add(u.id)
      let best=0,pick
      for(const p of M.moves(live,u.id,true)){
        const radius=d(p,chief)
        if(radius<=1||!departing&&radius>(raid?4:5))continue
        if(foes.some(v=>d(p,v)<=range.get(v).mp+range.get(v).reach))continue
        const seen=known(s,p)
        const town=seen&&map.tiles[p.y][p.x]==='v'&&s.villages[M.villageKey(p)]!==0
        const resource=seen&&map.economy.sources.some((q,i)=>s.eco.owners[i]!==0&&!d(q,p))
        const cache=seen&&s.eco.caches.some(q=>!d(q,p))
        const progress=goal?d(u,goal)-d(p,goal):0
        const value=(town?16:resource?6:cache?3:0)+progress*(departing?3:1)+
          (d(u,chief)<=1?5:-1)-(departing?0:Math.abs(radius-3))
        if(value>best){best=value;pick=p}
      }
      if(pick)return move(u,pick)
    }
  }
  function boost(c,a){
    const {s,line}=c
    if(a.kind!=='attack')return a
    const u=line.find(v=>v.id===a.id)
    if(!u)return a
    const train=lesson(s,u,'flurry')
    if(train)return train
    if(!u.gear||u.gear==='boots'){
      if(M.usable(s,u,'prism'))return item(u,'prism','equip')
      const b=craft(s,'prism')
      if(b)return b
    }
    if(!u.tonic){
      if(M.usable(s,u,'hawkbrew'))return item(u,'hawkbrew')
      const b=craft(s,'hawkbrew')
      if(b)return b
    }
    return a
  }
  function runner({line,range,ranked}){
    const goal=ranked[0]?.goal
    if(!goal)return
    const score=u=>{
      const r=range.get(u),w=r.attacks[0]
      return d(u,goal)/(r.mp+(r.mobility.fly?1:0))-.4*r.reach-.04*(w.damage+3)*(w.strikes+1)
    }
    return line.filter(u=>awake(u)&&range.get(u).reach>=2).sort((a,b)=>score(a)-score(b))[0]
  }
  // Reverse cost on known terrain only. Unknown hexes have unit cost.
  // Penalize occupied approaches. The engine's legal moves and volley
  // checks determine the actual firing cell after each activation.
  function lane({s,map,range,foes},u,goal){
    const {w,h}=map,n=w*h,r=range.get(u),idx=p=>p.y*w+p.x
    const block=new Set(foes.map(idx)),dist=new Uint16Array(n).fill(9999)
    const layers=[[idx(goal)]]
    dist[idx(goal)]=0
    for(let k=0;k<layers.length;k++){
      if(!layers[k])continue
      for(const i of layers[k]){
        if(k!==dist[i])continue
        const x=i%w,y=Math.floor(i/w)
        const p={x,y,z:0},info=known(s,p)?M.terrainInfo(s,x,y,u,0,r):null
        const step=info?.cost??1
        if(!Number.isFinite(step))continue
        const cost=k+step+(block.has(i)&&k?15:0)
        for(const q of M.neighbors(x,y,0)){
          const j=idx(q)
          if(q.x<0||q.y<0||q.x>=w||q.y>=h||dist[j]<=cost)continue
          dist[j]=cost
          ;(layers[cost]??=[]).push(j)
        }
      }
    }
    return p=>dist[idx(p)]
  }
  function advance(c,live,u,goal){
    const path=lane(c,u,goal)
    let best=path(u)+.01*d(u,goal),pick
    for(const p of M.moves(live,u.id,true)){
      const score=path(p)+.01*d(p,goal)
      if(score<best){best=score;pick=p}
    }
    if(pick)return move(u,pick)
  }
  function march(c,live,moved){
    const {s,chief,line,range,ranked}=c
    const {goal,lord}=ranked[0]
    if(!goal)return
    const shot=volley(c,live)
    if(shot)return boost(c,shot)
    if(lord){
      const gun=line.find(u=>u.acted&&range.get(u).reach>=2&&M.inReach(s,u,lord,range.get(u).reach))
      if(gun){
        if(M.usable(s,gun,'skyhorn'))return item(gun,'skyhorn')
        const a=craft(s,'skyhorn')
        if(a)return a
      }
    }
    if(!limited(s)){
      const elite=runner(c)
      if(elite){
        if(elite.mp&&!moved.has(elite.id)){
          const step=advance(c,live,elite,goal)
          moved.add(elite.id)
          if(step)return step
        }
        if(elite.mp<range.get(elite).mp){
          if(M.usable(s,elite,'elixir')){moved.delete(elite.id);return item(elite,'elixir')}
          const a=craft(s,'elixir')
          if(a)return a
        }
      }
    }
    const ready=line.filter(awake)
    ready.sort((a,b)=>range.get(b).reach-range.get(a).reach||d(a,goal)-d(b,goal))
    for(const u of ready){
      if(!u.mp||moved.has(u.id))continue
      moved.add(u.id)
      const step=advance(c,live,u,goal)
      if(step)return step
    }
    if(!ready.some(u=>u.mp<range.get(u).mp))return
    if(M.usable(s,chief,'tailwind')){
      moved.clear()
      return item(chief,'tailwind')
    }
    const a=craft(s,'tailwind')
    if(a)return a
    const gun=ready.find(u=>u.mp<range.get(u).mp&&range.get(u).reach>=2)
    if(gun){
      if(M.usable(s,gun,'elixir')){moved.delete(gun.id);return item(gun,'elixir')}
      return craft(s,'elixir')
    }
  }
  M.v13Economy=function(live,fallback=null){
    if(!M.v7Supported(live)||!live.units.some(u=>u.type==='leader'&&!u.side))return fallback
    return prep(M.v7Context(M.v4Visible(live)))||fallback
  }
  M.v13SupplyTurn=function(s,base=M.v12dTurn(s)){
    if(!base||!M.v7Supported(s))return base
    const round=s.round,moved=new Set()
    let budget=144,shopping=true,committed=false
    function next(live=s){
      if(live.phase!=='playing'||live.side||live.round!==round)return null
      if(--budget<0||!live.units.some(u=>u.type==='leader'&&!u.side))return base.next(live)
      const c=M.v7Context(M.v4Visible(live))
      if(shopping){
        const a=prep(c)
        if(a)return a
        shopping=false
        committed=siege(c)&&round>=launch(c)&&round<=launch(c)+3
      }
      if(committed){
        const a=march(limited(c.s)?{...c,line:c.own}:c,live,moved)
        if(a)return a
        committed=false
      }
      if(round<(siege(c)?launch(c):9)){
        if(c.threats.length||near(c.chief,c.foes)<=11){
          const a=repel(live,c)
          if(a)return a
        }
        return position(c,live,moved)||{kind:'end'}
      }
      return base.next(live)
    }
    return {...base,next}
  }
})()

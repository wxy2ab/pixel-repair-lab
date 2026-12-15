// Open-market multi-army option. Commit resources to one lane at a time.
// Re-evaluate contacts after every hit and every reveal, including the
// disappearance of an army. The city gate is separate from combat.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats,economy:E}=M
  const {act,pay,build,move,item,funds,craft,lesson,near}=M.v11Orders
  const {volley,repel}=M.v12Orders
  const works=[['market',2,2],['quarry',2,2],['mill',1],['capital',2],['quarry',3,2],
    ['mill',2],['market',3,2],['forge',1],['academy',2],['sanctum',3],['forge',2],
    ['capital',3],['quarry',4,2],['market',4,2],['sanctum',4],['capital',4]]
  const reserve=[['quarry',4,2],['market',4,2],['mill',3],['capital',4]]
  const ready=u=>!u.guard&&!u.acted
  const known=(s,p)=>!s.fog||M.explored(s,p)
  function invest(s,steps,keep=0){
    if(M.townBlocked(s,'build'))return
    for(const [type,n,b] of steps){
      const a=build(s,type,n,b,keep)
      if(a)return a
    }
  }
  function civil({s,map}){
    const r=map.rules
    if(!r.city)return
    const stage=M.projectLevel(s,0)
    if(r.project!=='off'&&stage<3){
      const type=s.eco.projects[0]?.type??(r.project==='either'?'trade':r.project)
      if(E.projectReady(s,0,type,stage)){
        const a=pay(s,act('project',type),M.projects[type].stages[stage].cost)
        if(a)return a
      }
    }
    if(M.ecoCount(s,0)<r.buildings){
      for(const k of ['mill','quarry','market','forge','academy','sanctum','armory','hall']){
        const a=build(s,k,1)
        if(a)return a
      }
    }
  }
  function target(c){
    const {chief,ranked,range,line}=c
    const live=line.filter(u=>ready(u)&&range.get(u).reach>1)
    const score=q=>{
      const gap=Math.min(d(chief,q.goal),near(q.goal,live))
      const pressure=q.units.filter(v=>d(v,chief)<=range.get(v).mp+range.get(v).reach+2).length
      return gap+(q.lord?q.lord.hp*.12-9:0)-Math.min(4,pressure)*4
    }
    return ranked.filter(q=>q.goal).sort((a,b)=>score(a)-score(b))[0]
  }
  function best(c,q){
    const {range,line}=c
    if(!q)return
    const score=u=>{
      const r=range.get(u),w=r.attacks[0]
      return d(u,q.goal)/(r.mp+(r.mobility.fly?1:0))-.4*r.reach-.04*(w.damage+3)*(w.strikes+1)
    }
    return line.filter(u=>ready(u)&&range.get(u).reach>=2).sort((a,b)=>score(a)-score(b))[0]
  }
  function prep(c,q){
    const {s,chief,line,threats,range,map}=c
    const u=c.own.find(M.promotable)
    if(u){
      const value=b=>{
        const r=stats({...u,branch:b}),w=r.attacks[0]
        return 18*r.reach+r.mp*2+w.damage*w.strikes
      }
      return {kind:'promote',id:u.id,branch:value(1)>=value(2)?1:2}
    }
    if(!chief.acted&&chief.hero?.bondRound!==s.round&&range.get(chief).reach<3){
      const b=M.heroBonds(s,chief).find(t=>!t.reason&&!t.active&&t.attacks[0].reach>=3)
      if(b)return {kind:'bond',id:chief.id,type:b.type,branch:b.branch}
    }
    if(!q||map.limit-s.round<=6){
      const a=civil(c)
      if(a)return a
    }
    const danger=threats.length>0
    if(chief.hp+13<range.get(chief).hp){
      if(M.usable(s,chief,'potion'))return item(chief,'potion')
      const a=craft(s,'potion')
      if(a)return a
    }
    if(danger||s.round>=5){
      if(!chief.gear){
        if(M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
        const a=craft(s,'cloak')
        if(a)return a
      }
      const a=lesson(s,chief,'vigor')
      if(a)return a
    }
    const a=invest(s,works)
    if(a)return a
    if(s.round>=7){
      const b=invest(s,reserve,190)
      if(b)return b
    }
    const elite=best(c,q)
    if(!elite||line.length<4||danger&&s.round<6||s.round===5){
      const a=M.v12Orders.draft(c,s,danger?8:7,0,true)
      if(a)return a
    }
    if(elite&&s.round<=6){
      if(!elite.gear){
        if(M.usable(s,elite,'boots'))return item(elite,'boots','equip')
        const a=craft(s,'boots')
        if(a)return a
      }
      const b=lesson(s,elite,'temper')||lesson(s,elite,'march')
      if(b)return b
    }
  }
  function stage(c,live,moved,q){
    const {s,map,line,chief,foes,range}=c
    for(const u of line){
      if(!ready(u)||!u.mp||moved.has(u.id))continue
      moved.add(u.id)
      let top=0,step
      for(const p of M.moves(live,u.id,true,true)){
        if(d(p,chief)<2||d(p,chief)>5)continue
        if(foes.some(v=>d(p,v)<=range.get(v).mp+range.get(v).reach))continue
        const seen=known(s,p)
        const village=seen&&map.tiles[p.y][p.x]==='v'&&s.villages[M.villageKey(p)]!==0
        const source=seen&&map.economy.sources.some((r,i)=>s.eco.owners[i]!==0&&!d(r,p))
        const cache=seen&&s.eco.caches.some(r=>!d(r,p))
        const gain=q?d(u,q.goal)-d(p,q.goal):0
        const score=Number(village)*14+Number(source)*6+Number(cache)*5+
          gain*.25+(d(u,chief)<=1?2:-1)
        if(score>top){top=score;step=p}
      }
      if(step)return move(u,step)
    }
  }
  // Search only the observed terrain. Unknown ground is flat, with no
  // unobserved occupants. Verified legal moves determine actual landings.
  function approach(c,live,u,goal){
    const {s,map,range,foes}=c,{w,h}=map,rank=range.get(u)
    const id=p=>p.y*w+p.x,blocked=new Set(foes.map(id))
    const dist=new Uint16Array(w*h).fill(65535),queue=[[id(goal)]]
    dist[id(goal)]=0
    for(let k=0;k<queue.length;k++){
      if(!queue[k])continue
      for(const i of queue[k]){
        if(k!==dist[i])continue
        const x=i%w,y=Math.floor(i/w)
        const fee=known(s,{x,y,z:0})?M.terrainInfo(s,x,y,u,0,rank).cost:1
        const step=k+fee+(k&&blocked.has(i)?18:0)
        for(const v of M.neighbors(x,y,0)){
          const j=id(v)
          if(v.x<0||v.x>=w||v.y<0||v.y>=h||dist[j]<=step)continue
          dist[j]=step
          ;(queue[step]??=[]).push(j)
        }
      }
    }
    let cost=dist[id(u)]+d(u,goal)*.01,pick
    for(const p of M.moves(live,u.id,true,true)){
      const n=dist[id(p)]+d(p,goal)*.01
      if(n<cost){cost=n;pick=p}
    }
    if(pick)return move(u,pick)
  }
  function strike(c,live,q,moved){
    const {s,range,line}=c
    const shoot=volley({...c,ranked:[q]},live)
    if(shoot){
      if(shoot.kind!=='attack')return shoot
      const u=line.find(u=>u.id===shoot.id)
      const a=lesson(s,u,'flurry')
      if(a)return a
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
      return shoot
    }
    if(q.lord){
      const repeat=line.find(u=>u.acted&&range.get(u).reach>=2&&M.inReach(s,u,q.lord,range.get(u).reach))
      if(repeat){
        if(M.usable(s,repeat,'skyhorn'))return item(repeat,'skyhorn')
        const a=craft(s,'skyhorn')
        if(a)return a
      }
    }
    const u=best(c,q)
    if(!u)return
    if(u.mp&&!moved.has(u.id)){
      const a=approach(c,live,u,q.goal)
      moved.add(u.id)
      if(a)return a
    }
    if(u.mp<range.get(u).mp){
      if(M.usable(s,u,'elixir')){moved.delete(u.id);return item(u,'elixir')}
      return craft(s,'elixir')
    }
  }
  M.v13Siege=function(s){
    const caps=M.townLimits(s)
    if(!M.v7Supported(s)||M.mapOf(s).rules.victory!=='leaders'||caps.actions||caps.trade)return null
    const round=s.round,moved=new Set(),fallback=M.v12dTurn(s)
    let left=210,shop=true,focus=null
    function next(live=s){
      if(live.phase!=='playing'||live.round!==round||live.side)return null
      if(--left<0)return {kind:'end'}
      const c=M.v7Context(M.v4Visible(live)),q=target(c)
      if(shop){
        const a=prep(c,q)
        if(a)return a
        shop=false
      }
      if(!q)return civil(c)||fallback.next(live)
      if(round>=6&&(focus===q.side||funds(c.s)>=(round<8?175:245))){
        focus=q.side
        const a=strike(c,live,q,moved)
        if(a)return a
      }
      if(c.threats.length||near(c.chief,c.foes)<=11){
        const pool=c.s.commands[0]
        if(!pool.used&&pool.points>=2)return {kind:'order',id:c.chief.id,order:'ward'}
        const a=repel(live,c)
        if(a)return a
      }
      if(round>=5){
        const pool=c.s.commands[0]
        if(!pool.used&&pool.points>=2)return {kind:'order',id:c.chief.id,order:'ward'}
        const {s,chief,foes,range}=c
        if(ready(chief)&&chief.mp&&near(chief,foes)<=11&&!moved.has(chief.id)){
          moved.add(chief.id)
          const risk=p=>foes.reduce((sum,t)=>{
            const gap=d(t,p)-range.get(t).reach-range.get(t).mp
            return sum+Math.max(0,4-gap)
          },0)
          let best=risk(chief),pick
          for(const p of M.moves(live,chief.id,true,true)){
            const k=risk(p)+d(chief,p)*.1
            if(k<best){best=k;pick=p}
          }
          if(pick)return move(chief,pick)
        }
      }
      if(round>=5&&c.s.fog&&ready(c.chief)&&c.chief.mp&&!moved.has(c.chief.id)){
        const u=c.chief,homes=c.map.spawns.filter(p=>p.side&&p.type==='leader')
        const score=p=>near(p,homes)+near(p,c.foes)
        let top=score(u),evac
        moved.add(u.id)
        for(const p of M.moves(live,u.id,true,true)){
          const k=score(p)
          if(k>top){top=k;evac=p}
        }
        if(evac)return move(u,evac)
      }
      const b=stage(c,live,moved,q)
      if(b)return b
      if(round>8&&funds(c.s)>200)return civil(c)||{kind:'end'}
      return {kind:'end'}
    }
    return {next,samples:0,commands:0}
  }
})()

// With limited town actions, produce locally to avoid spending slots on
// trades. The fitted policy chooses among three convoys and a garrison.
;(()=>{
  'use strict'
  const M=globalThis.MV,{economy:E,distance:d,stats}=M
  const {item,move,near,act,build,funds}=M.v11Orders
  const {draft,volley,repel}=M.v12Orders
  const names=Object.freeze(['provisions','escort','outflank','arsenal'])
  function town(s,op,type,extra){
    const a=act(op,type,extra)
    if(E.quote(s,a))return a
  }
  function order(s,x,n=1,b=1){
    if(x==='capital'){
      if(M.capitalLevel(s)>=n)return
      return town(s,'capital',s.eco.capitals?.[0]?.type??['citadel','guild','haven'][b-1])
    }
    const a=build(s,x,n,b)
    if(a&&a.op!=='buy'&&a.op!=='sell')return a
  }
  function upgrade(c){
    const p=c.own.find(M.promotable)
    if(!p)return
    const t=[1,2].map(branch=>stats({...p,branch})).map(r=>r.reach*14+r.hp*.21+r.mp*2+
      Math.max(...r.attacks.map(w=>w.damage*w.strikes)))
    return {kind:'promote',id:p.id,branch:t[0]>=t[1]?1:2}
  }

  // Reverse travel cost. Unknown cells are flat in the planning
  // field. The engine still decides which destinations can be used.
  function field(c,u,goal,cache){
    const {s,range,map}=c
    if(!s.fog)return M.distanceTo(s,u,[goal])
    const {w,h}=map,r=range.get(u),id=p=>p.x+p.y*w
    const key=JSON.stringify(r.mobility)+'/'+r.mp+'/'+id(goal)
    if(cache.has(key))return cache.get(key)
    const dist=new Uint16Array(w*h).fill(9999),cross=new Uint8Array(w*h).fill(255)
    const q=[[id(goal)]],n=w*h,cost=new Int8Array(n)
    const get=i=>{
      if(cost[i])return cost[i]
      const x=i%w,y=Math.floor(i/w)
      if(!M.explored(s,{x,y,z:0}))return cost[i]=1
      const t=M.terrainInfo(s,x,y,u,0,r)
      return cost[i]=!Number.isFinite(t.cost)?127:t.transit?-t.cost:t.cost
    }
    for(let i=0;i<q.length;i++){
      if(!q[i])continue
      for(const value of q[i]){
        const j=value%n,water=Math.floor(value/n)
        if(cross[j]<=water)continue
        cross[j]=water
        if(i<dist[j])dist[j]=i
        const step=Math.abs(get(j)),p=i+step
        for(const v of M.neighbors(j%w,Math.floor(j/w),0)){
          if(v.x<0||v.y<0||v.x>=w||v.y>=h)continue
          const b=id(v),t=get(b)
          if(t===127)continue
          const skip=t<0?water+step:0
          if(cross[b]<=skip||skip&&skip-t>r.mp)continue
          ;(q[p]??=[]).push(b+skip*n)
        }
      }
    }
    const f=p=>dist[id(p)]
    cache.set(key,f)
    return f
  }
  function hire(c,live){
    const {s,ranked,chief}=c
    const cells=M.recruitCells(live)
    if(!cells.length)return
    const opts=M.recruitTypes(s).map(type=>{
      const r=stats(M.twilightUnit(s,{type,side:0}))
      const v=(r.mp+(r.mobility.fly?4:0))*6+36*r.reach+
        Math.max(...r.attacks.map(w=>w.strikes*(w.damage+2)))-r.cost*.7
      return {type,r,v}
    }).sort((a,b)=>b.v-a.v)
    if(!opts.length)return
    const {type,r}=opts[0]
    if(s.gold[0]<r.cost)return
    const goal=ranked[0].goal??chief
    cells.sort((a,b)=>d(a,goal)-d(b,goal))
    return {kind:'recruit',type,...cells[0]}
  }
  function harvest(c,live,seen){
    const {s,map,chief,line,range,foes}=c
    const prizes=new Map()
    for(const p of map.economy.villages){
      if((!s.fog||M.explored(s,p))&&s.villages[M.villageKey(p)]!==0)prizes.set(M.villageKey(p),14)
    }
    for(const p of s.eco.caches){
      if(!s.fog||M.explored(s,p))prizes.set(M.villageKey(p),['gem','crystal','metal'].includes(p.type)?10:5)
    }
    for(const [i,p] of map.economy.sources.entries()){
      if((!s.fog||M.explored(s,p))&&s.eco.owners[i]!==0)prizes.set(M.villageKey(p),13)
    }
    if(!prizes.size)return
    let best=0,a
    for(const u of line){
      if(u.acted||u.guard||!u.mp||seen.has(u.id))continue
      const r=range.get(u)
      for(const p of M.moves(live,u.id,true)){
        const v=prizes.get(M.villageKey(p))
        if(!v||d(p,chief)>12||foes.some(f=>d(f,p)<=range.get(f).mp+range.get(f).reach))continue
        const score=v-r.reach-.05*d(chief,p)+.11*p.cost
        if(score>best){a=move(u,p);best=score}
      }
    }
    if(a)seen.add(a.id)
    return a
  }
  function prep(c,live,k,limit){
    const {s,chief,range,line,foes}=c
    const week=s.round
    const danger=near(chief,foes)<=9
    const have=s.bag.tailwind??0
    const ready=E.has(s,0,'sanctum',1,3)
    const q=upgrade(c)
    if(q)return q
    if(s.round>=4&&danger){
      const pool=s.commands[0]
      if(!pool.used&&pool.points>=2&&have<limit)return {kind:'order',id:chief.id,order:'ward'}
      if(chief.hp<32){
        if(M.usable(s,chief,'potion'))return item(chief,'potion')
        const a=town(s,'craft','potion')
        if(a)return a
      }
      if(!chief.gear&&M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
    }
    // Spend town actions on resource income before buying any missing
    // inputs. Under a single action, defer the smithy for another refill.
    if(have>=limit)return
    if(!M.townBlocked(s,'build')){
      const a=order(s,'sanctum')||order(s,'academy')||order(s,'capital',2,3)||
        order(s,'sanctum',3)||k>0&&week<=3&&order(s,'mill')
      if(a)return a
    }
    if(k>0&&M.townLimits(s).actions!==1&&(k===1||week<=4)){
      const a=order(s,'forge')
      if(a)return a
    }
    if(ready){
      const a=town(s,'craft','tailwind')
      if(a)return a
    }
    const b=order(s,'academy',2)||order(s,'mill')||order(s,'forge')
    if(b)return b
    if(week>=3&&M.ecoStock(s).gem<3&&have<limit){
      const a=town(s,'buy','gem',{amount:5})||town(s,'buy','gem',{amount:3})
      if(a)return a
    }
    if(s.gold[0]>=14&&(!k||week>1)){
      const a=k?hire(c,live):draft(c,live,15,funds(s)-s.gold[0])
      if(a)return a
    }
    if(danger&&week>=4&&!chief.gear){
      if(M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
      const a=town(s,'craft','cloak')
      if(a)return a
    }
    for(const u of line){
      if(!u.gear&&range.get(u).reach>=3){
        if(M.usable(s,u,'boots'))return item(u,'boots','equip')
        const a=town(s,'craft','boots')
        if(a)return a
      }
    }
  }
  function plan(s,k){
    const cache=new Map(),seen=new Set(),round=s.round
    const fallback=M.v8Commands(s,1,{income:true,convoy:true})
    let left=160,buy=40,rush=false
    function next(live=s){
      if(live.phase!=='playing'||live.side||live.round!==round)return null
      if(--left<=0)return fallback(live)
      const v=M.v4Visible(live),c=M.v7Context(v)
      const {line,chief,ranked,range,foes}=c,goal=ranked[0].goal
      if(!goal||!line.length||round>18)return fallback(live)
      const max=k===0?5:c.map.w>33?7:6
      if(buy>0){
        --buy
        const a=prep(c,live,k,max)
        if(a)return a
        buy=0
        const winds=v.bag.tailwind||0
        rush=winds>=max||ranked[0].near<(k===2?13:14)||round>(k===1?15:11)||
          k===2&&winds>=max-2&&near(chief,foes)<=7
      }
      if(!rush){
        if(round<=(k===2?4:3)){
          const a=harvest(c,live,seen)
          if(a)return a
        }
        if(near(chief,foes)<=10){
          const a=repel(live,c)
          if(a)return a
        }
        // Assemble on the quiet flank only when two refills from departure.
        if(k===2&&v.bag.tailwind>=max-2){
          const base=c.map.spawns.find(u=>u.type==='leader'&&!u.side)
          const wing={x:Math.round((base.x*2+goal.x)/3),y:base.y>goal.y?c.map.h-3:3,z:0}
          for(const u of line){
            if(u.acted||u.guard||seen.has(u.id)||!u.mp)continue
            seen.add(u.id)
            const path=field(c,u,wing,cache)
            let best=path(u),pick
            for(const p of M.moves(live,u.id,true)){
              const score=path(p)+d(p,goal)*.12
              if(score<best&&!foes.some(f=>d(f,p)<=range.get(f).mp+range.get(f).reach)){
                best=score;pick=p
              }
            }
            if(pick)return move(u,pick)
          }
        }
        return {kind:'end'}
      }
      const force=k?c.own:line
      const shot=volley({...c,line:force},live)
      if(shot){
        if(shot.kind==='attack'){
          const u=force.find(u=>u.id===shot.id)
          const a=town(v,'train','flurry',{id:u.id})
          if(a)return a
          if(!u.gear||u.gear==='boots'){
            if(M.usable(v,u,'prism'))return item(u,'prism','equip')
            const b=town(v,'craft','prism')
            if(b)return b
          }
        }
        return shot
      }
      const squad=force.filter(u=>!u.acted&&!u.guard)
      squad.sort((a,b)=>range.get(b).reach-range.get(a).reach||d(a,goal)-d(b,goal))
      for(const u of squad){
        if(!u.mp||seen.has(u.id))continue
        seen.add(u.id)
        const path=field(c,u,goal,cache)
        let best=path(u)+.1,pick
        for(const p of M.moves(live,u.id,true)){
          const score=path(p)+d(p,goal)*.002
          if(score<best){best=score;pick=p}
        }
        if(pick)return move(u,pick)
      }
      if(M.usable(v,chief,'tailwind')){
        seen.clear();cache.clear()
        return item(chief,'tailwind')
      }
      const a=town(v,'craft','tailwind')
      if(a)return a
      return fallback(live)
    }
    return {next,samples:0,commands:0}
  }
  // Sustainable alternative for long fights. Recurring gold can pay for
  // reinforcements without a sale. Stack the citadel's army-wide bonuses
  // before spending the last slots on individual soldiers in contact.
  const expansion=[
    ['market'],['academy'],['market',2],['capital',2],['mill'],['capital',3],
    ['market',3],['mill',2,2],['quarry'],['market',4],['forge'],['capital',4],
    ['sanctum'],['forge',2],['academy',2],['sanctum',3]
  ]
  function supply(c){
    const {s,foes,chief,range,line}=c
    const free=upgrade(c)
    if(free)return free
    const critical=near(chief,foes)<10
    if(critical&&s.round>=6){
      if(!chief.gear&&M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
      const a=town(s,'train','vigor',{id:chief.id})||!chief.gear&&town(s,'craft','cloak')
      if(a)return a
    }
    if(s.round<14&&!M.townBlocked(s,'build')){
      for(const arr of expansion){
        const a=order(s,...arr)
        if(a)return a
      }
    }
    const front=line.filter(u=>!u.acted&&!u.guard&&near(u,foes)<=u.mp+range.get(u).reach+2)
    for(const u of front){
      const a=town(s,'train','flurry',{id:u.id})||town(s,'train','vigor',{id:u.id})
      if(a)return a
      if(!u.gear){
        if(M.usable(s,u,'prism'))return item(u,'prism','equip')
        const b=town(s,'craft','prism')
        if(b)return b
      }
    }
  }
  function arsenal(s){
    const round=s.round,turn=M.v8Commands(s,0,{income:true,convoy:true})
    let budget=24
    function next(live=s){
      if(live.phase!=='playing'||live.side||live.round!==round)return null
      if(budget>0){
        --budget
        const a=supply(M.v7Context(M.v4Visible(live)))
        if(a)return a
        budget=0
      }
      return turn(live)
    }
    return {next,samples:0,commands:0}
  }
  // A single opening choice from public rules and our recruitment pool.
  // Recompute on load without remembering hidden enemies, an ID or a seed.
  function inputs(s){
    const x=M.v12Features(s),t=M.townLimits(s)
    return x.concat(+(t.actions===1),+!t.actions)
  }
  function option(s,k,running){
    if(running&&!running())return Promise.resolve(null)
    if(!Number.isInteger(k)||!names[k])throw Error('Invalid supply plan')
    const driver=k===3?arsenal(s):plan(s,k)
    const turn={...driver,index:k,plan:{name:names[k]}}
    return running?Promise.resolve(turn):turn
  }
  M.v12BudgetNames=names
  M.v12BudgetOption=option
  M.v12BudgetInputs=inputs
  M.v12BudgetTurn=function(s,model=M.v12BudgetModel,search=true,running){
    if(!model||!M.v12Eligible(s))return null
    const q=M.v12Values(inputs(s),model)
    return option(s,q.indexOf(Math.max(...q)),running)
  }
})()

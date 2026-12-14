// A company action lasts one blue turn. All live orders, including each
// individual trade, go through the same engine as manual play.
;(()=>{
  'use strict'
  const M=globalThis.MV,{stats,distance:d,economy:E}=M
  const names=Object.freeze(['volley','outriders','muster','storm','wind','pincer'])
  const sum=(xs,f)=>xs.reduce((n,x)=>n+Number(f(x)),0)
  const near=(p,xs)=>xs.reduce((n,x)=>Math.min(n,d(p,x)),96)
  const own=u=>u.side===0
  const keys=['wood','stone','metal','gem','crystal']
  const move=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:0})
  const active=u=>!u.acted&&!u.guard
  const known=(s,p)=>!s.fog||M.explored(s,p)
  const act=(op,type,data)=>({kind:'economy',op,type,...data})
  const item=(u,item,kind='use')=>({kind,item,id:u.id})
  const amount=n=>n>=5?5:n>=3?3:1
  const steps=n=>Math.floor(n/5)+Math.floor(n%5/3)+(n%5)%3
  const price=(s,k)=>E.prices(s,k)
  function funds(s){
    const stock=M.ecoStock(s,0)
    return s.gold[0]+sum(keys,k=>price(s,k).sell*stock[k])
  }
  // One quote at a time. Keep all the inputs of the intended order, even
  // when selling stock to buy the last missing ingredient.
  function pay(s,a,cost,keep=0){
    const shop=a.kind==='economy'
    if(shop&&M.townBlocked(s,a.op))return
    const stock=M.ecoStock(s,0),cash=s.gold[0]
    let needed=cost.gold??0,buy,n=0
    const offers=[]
    for(const k of keys){
      const extra=stock[k]-(cost[k]??0)
      if(extra>0)offers.push({k,extra,rate:price(s,k).sell})
      if(extra<0){
        needed-=extra*price(s,k).buy
        n+=steps(-extra)
        buy??=act('buy',k,{amount:amount(-extra)})
      }
    }
    const raised=cash+sum(offers,q=>q.rate*q.extra)
    if(raised<needed+keep)return
    if(!buy&&cash>=needed)return !shop||E.quote(s,a)?a:undefined
    if(M.townBlocked(s,'trade'))return
    const lim=M.townLimits(s),used=M.townCounts(s)
    const room=Math.min(lim.trade?lim.trade-used.trade:Infinity,
      lim.actions?lim.actions-used.actions-Number(shop):Infinity)
    if(n>room)return
    let gap=needed-cash,sale
    while(gap>0){
      if(++n>room)return
      let max=0,pick,size
      for(const q of offers){
        const lot=amount(q.extra),gold=q.rate*lot
        if(q.extra&&gold>max){pick=q;size=lot;max=gold}
      }
      if(!pick)return
      if(gap<=pick.rate)size=1
      else if(size>3&&gap<=3*pick.rate)size=3
      sale??=act('sell',pick.k,{amount:size})
      pick.extra-=size
      gap-=size*pick.rate
    }
    const trade=sale??buy
    if(trade&&E.quote(s,trade))return trade
  }
  function build(s,type,n,branch=1,keep=0){
    if(M.townBlocked(s,'build'))return
    if(type==='capital'){
      const level=M.capitalLevel(s,0)
      if(level>=n)return
      const path=s.eco.capitals?.[0]?.type??(branch===2?'guild':'citadel')
      const stage=M.capitalPaths[path].stages[level-1]
      if(stage&&M.ecoCount(s,0)>=stage.need)return pay(s,act('capital',path),stage.cost,keep)
      return
    }
    const index=E.plotIndex(s,type),b=s.eco.sites[index]
    if(index<0||b?.side)return
    const level=E.siteLevel(b)+1,plot=M.mapOf(s).economy.plots[index]
    if(level>n||E.invaded(s,plot)||E.uncollected(s,plot)||M.capitalLevel(s,0)<M.buildingGate(s,type,level).capital)return
    const route=b?.branch||branch
    const cost=E.rankOf({type,level,branch:route}).cost
    return pay(s,b?act('upgrade',type,{index,branch:route}):act('build',type),cost,keep)
  }
  function project(c,keep){
    const {s,map}=c,rule=map.rules.project
    if(!map.rules.city||!rule||rule==='off')return
    const path=s.eco.projects[0]?.type??(rule==='either'?'trade':rule),i=M.projectLevel(s,0)
    if(i>=3||!E.projectReady(s,0,path,i))return
    return pay(s,act('project',path),M.projects[path].stages[i].cost,keep)
  }
  function craft(s,type,keep=0){
    const r=E.recipes[type]
    if(!E.has(s,0,r.need,r.branch,r.level))return
    return pay(s,act('craft',type),r.cost,keep)
  }
  function lesson(s,u,type,keep=0){
    const r=E.courses[type]
    if(u.training?.[r.slot]||!E.has(s,0,r.need,r.branch,r.level))return
    return pay(s,act('train',type,{id:u.id}),r.cost,keep)
  }
  function draft(c,mode,limit,keep){
    const {s,line,foes,threats,chief,ranked}=c
    if(line.length>=limit||s.round>=c.map.limit)return
    const cells=M.recruitCells(s)
    if(!cells.length)return
    let score=-1,pick
    const available=funds(s)-keep
    for(const type of M.recruitTypes(s)){
      const r=stats(M.twilightUnit(s,{type,side:0}))
      if(r.cost>available)continue
      const mobile=mode===1||mode===5
      const power=Math.max(...r.attacks.map(w=>w.strikes*w.damage))
      const speed=r.mp+(r.mobility.fly?3:0)
      const edge=sum(foes,v=>Math.max(...r.attacks.map(w=>M.matchup(w,v))))/Math.max(1,foes.length)
      const value=(power*1.2+(r.reach-1)*(mobile?16:27)+speed*(mobile?6:2.5)+edge*.42+
        r.hp*.27-(r.heal?10:0)-Math.min(4,line.filter(u=>u.type===type).length)*(mode===0?0:2))/r.cost**.82
      if(value>score){score=value;pick={type,cost:r.cost}}
    }
    if(!pick)return
    const goal=threats.length?threats:ranked[0]?.goal?[ranked[0].goal]:foes
    const rank=p=>near(p,goal)-sum(threats,v=>d(v,p)<d(v,chief))
    cells.sort((a,b)=>rank(a)-rank(b))
    return pay(s,{kind:'recruit',type:pick.type,...cells[0]},{gold:pick.cost},keep)
  }
  const opening=[['mill',1],['quarry',1],['market',1],['market',2,2],['quarry',2,2],['mill',2]]
  const works=[['capital',2],['forge',1],['forge',2],['academy',1],['academy',2],
    ['sanctum',1],['sanctum',2],['sanctum',3],['capital',3],['forge',3],['forge',4],['sanctum',4]]
  function prepare(c,mode,plan){
    const {s,map,line,foes,threats,chief}=c
    const danger=threats.length>1||line.length<=2||foes.some(v=>d(v,chief)<=stats(v).mp*2+stats(v).reach)&&line.length<7,left=map.limit-s.round
    const limited=!!M.townLimits(s).actions
    const crisis=map.rules.city&&left<6
    const wind=mode===4||mode===1
    const elite=wind||mode===2
    const need=map.rules.city&&(M.ecoCount(s,0)<map.rules.buildings||
      map.rules.project!=='off'&&M.projectLevel(s,0)<3)
    const viable=foes.length||c.ranked.some(g=>g.goal)||s.fog&&s.fog[0].includes('1')
    if(danger&&viable){
      const a=draft(c,mode,Math.min(12,6+threats.length),0)
      if(a)return a
    }
    if(plan?.income&&limited&&left>=6&&!M.townBlocked(s,'build')){
      // Recurring gold can be spent without consuming scarce trade actions.
      const priority=[['mill',1],['quarry',1],['market',1],['academy',1],['market',2],
        ['capital',2,2],['quarry',2,2],['forge',2],['mill',2,2],['capital',3,2],['market',3]]
      for(const [type,n,b] of priority){
        const a=build(s,type,n,b,danger?8:0)
        if(a)return a
      }
    }
    if((left>3||need)&&!M.townBlocked(s,'build')){
      for(const [k,n,b] of opening){
        const a=build(s,k,n,b,0)
        if(a)return a
      }
    }
    if(need&&(crisis||s.round>=(elite?6:4))){
      const a=project(c,crisis?0:12)
      if(a)return a
    }
    if(plan?.convoy&&viable&&!limited&&left>=4&&line.length>=6&&s.round>=6){
      // Fund the next column before the first one has to disengage.
      for(const [k,n] of [['mill',3],['forge',3],['capital',3],['mill',4],['academy',3],['quarry',3]]){
        const a=build(s,k,n,1,20)
        if(a)return a
      }
    }
    if(viable&&left>=3){
      const quota=elite&&!limited?(mode===2?9:mode===1&&s.round<=4&&s.gold.length<=3?5:7):mode===3?9:8
      const a=draft(c,mode,quota,limited?0:s.round===1?0:12)
      if(a)return a
    }
    if((left>=3||need)&&!M.townBlocked(s,'build')){
      for(const [type,n] of works){
        if(limited&&type==='sanctum'&&n>1&&M.ecoCount(s,0)<6)continue
        if(elite&&!limited){
          if(type==='capital'&&n===2){
            const a=build(s,'forge',2)||build(s,'capital',2)||build(s,'mill',3)||build(s,'forge',3)
            if(a)return a
          }
          if(type==='capital'&&n===3&&line.length<8)continue
          if(type==='sanctum'&&mode===2&&n>=2&&s.round<6)continue
        }
        if(mode===2&&s.round<=6&&type==='sanctum'&&n>1&&line.some(u=>!u.gear))continue
        const a=build(s,type,n,1,crisis?0:5)
        if(a)return a
      }
      if(need&&M.ecoCount(s,0)<map.rules.buildings){
        for(const k of ['hall','armory']){
          const a=build(s,k,1)
          if(a)return a
        }
      }
    }
    if(!viable)return
    if(need&&(mode!==2||s.round>=6)){
      const a=project(c,0)
      if(a)return a
    }
    if(elite&&!limited&&left>=4){
      const a=draft(c,mode,mode===2?11:9,55)
      if(a)return a
    }
    if(left>=4&&(!elite||limited)){
      const quota=mode===2?18:mode===5?17:14
      const a=draft(c,mode,quota,wind?36:25)
      if(a)return a
    }
    const ordered=line.filter(u=>!u.guard).sort((a,b)=>near(a,foes)-near(b,foes)||stats(b).reach-stats(a).reach)
    const keep=plan?.convoy&&E.has(s,0,'sanctum',1,3)&&line.length>=7?
      Math.min(85,Math.round(funds(s)*.55)):left<3||danger?0:wind&&s.round>=6?58:elite?2:14
    for(const u of ordered){
      if(!u.gear){
        for(const gear of ['drakeplate','prism']){
          if(gear==='drakeplate'&&elite&&s.round<=10)continue
          if(M.usable(s,u,gear))return item(u,gear,'equip')
          const a=craft(s,gear,keep)
          if(a)return a
        }
      }
      const a=elite&&lesson(s,u,'vigor',keep)||lesson(s,u,'flurry',keep)||lesson(s,u,'focus',keep)||
        u.gear&&lesson(s,u,'temper',keep)||lesson(s,u,'vigor',keep)
      if(a)return a
    }
    if(danger)return lesson(s,chief,'vigor')
  }
  function goals(c){
    const {s,chief,foes,line,map,ranked}=c
    const objectives=ranked.filter(a=>a.goal).map(a=>{
      const p=a.goal
      const pressure=sum(line,v=>Math.max(0,14-d(v,p)))
      const hp=a.lord?.hp??52
      const bias=pressure*.21-a.near-hp*.12-a.guarded*.66
      return {point:p,side:a.side,bias}
    }).sort((a,b)=>b.bias-a.bias)
    // A patrol is not the objective. Once all keeps are accounted for,
    // hunt the closest remaining enemy and sweep unobserved terrain.
    if(!objectives.length&&foes.length){
      const ordered=foes.map(v=>({point:v,side:v.side,bias:-(near(v,line)+.15*d(v,chief))}))
      return ordered.sort((a,b)=>b.bias-a.bias)
    }
    if(!objectives.length&&s.fog){
      return M.scoutGoals(s).map(point=>({point,side:0}))
    }
    return objectives
  }
  function pressure(c,p,ignore){
    let heat=0
    for(const v of c.foes){
      if(v===ignore)continue
      const rank=c.range.get(v)
      const gap=d(v,p)-rank.reach
      if(gap<=0)heat+=1.25
      else if(!v.guard&&v.type!=='leader'&&gap<=rank.mp)heat+=gap>rank.mp*.72?.55:1
    }
    return heat
  }
  const ready=(u,chief)=>u!==chief&&active(u)&&u.mp
  function focus(c,mode,legal,alarm){
    const {s,chief,foes,own,line,range,map}=c
    const targets=new Map()
    const careful=[1,2,4].includes(mode)&&map.limit-s.round>5
    for(const v of foes){
      const candidates=[]
      for(const u of own){
        if(!active(u))continue
        const r=range.get(u)
        if(d(u,v)>r.reach+(u===chief?0:u.mp))continue
        const tiles=[u,...(u===chief?[]:legal(u))]
        let at,best=-Infinity
        for(const p of tiles){
          if(d(p,v)>r.reach||!M.inReach(s,p,v,r.reach))continue
          const cover=M.terrainInfo(s,p.x,p.y,u,0,r).defense
          const counter=d(p,v)<=range.get(v).reach
          const score=cover*.13+(counter?0:11)+(p===u?2:0)-Math.min(5,pressure(c,p,v))*5-
            (p===u?0:M.defensePreview(s,u,p)?.damage??0)
          if(score>best){at=p;best=score}
        }
        if(!at)continue
        const from=at===u?u:{...u,x:at.x,y:at.y}
        for(const [attack,w] of r.attacks.entries()){
          if(w.reach<d(at,v))continue
          const z=M.forecast(s,from,v,w)
          const out=M.expected(z.attacker),back=M.expected(z.defender)
          const finish=out>.52*v.hp||back>.52*u.hp
          const odds=finish?M.exchangeOdds(from,v,z):null
          const kill=odds?.kill??0,risk=odds?.loss??0
          if(u===chief&&risk>.05||careful&&risk>.16&&v.type!=='leader')continue
          const deal=odds?.dealt??out
          candidates.push({u,at,attack,deal,kill,
            value:deal+best*.76+kill*43-(odds?.taken??back)*.9-risk*58})
        }
      }
      if(candidates.length)targets.set(v,candidates)
    }
    let best=-Infinity,choice
    for(const [v,attacks] of targets){
      const lord=v.type==='leader'
      const lane=new Map()
      for(const a of attacks)lane.set(a.u,Math.max(a.deal,lane.get(a.u)??0))
      const lethal=sum([...lane.values()],x=>x)>=v.hp*.88
      const intercept=alarm?.includes(v)
      // Several threats may enter the keep together. Screen the one able to
      // drop the lord first, especially when it outranges the garrison.
      const burst=intercept?Math.max(...range.get(v).attacks.map(w=>{
        const hit=M.forecast(s,v,chief,w).attacker
        return M.expected(hit)+Math.min(chief.hp,hit.damage*hit.strikes)*.7+w.reach*4
      })):0
      const priority=(intercept?185+burst*4:0)+(lord?(lethal?210:mode===3?110:63):0)+(d(v,chief)<=3?36:0)+
        Math.min(3,lane.size)*2+Math.max(0,range.get(v).reach-1)*3+(lethal?16:0)
      for(const a of attacks){
        const allies=sum(line,u=>d(u,a.at)<=range.get(u).mp+range.get(u).reach&&!u.acted)
        const danger=pressure(c,a.at,v)
        if(careful&&d(a.at,chief)>4&&!lord&&!intercept){
          if(danger>=Math.max(1.25,allies*.60))continue
          if(s.round<=(mode===2?6:3)&&(danger>=1||!lethal)&&d(v,chief)>6)continue
        }
        const score=priority+a.value-(careful?danger*6:0)
        if(score>best){
          best=score
          choice={...a,v,lord}
        }
      }
    }
    return choice
  }
  function formations(c,mode,legal,hasWind){
    const {s,map,foes,chief,line,range,threats}=c
    const fronts=goals(c)
    if(!fronts.length)return
    const missing=fronts[0].side===0
    const turns=map.limit-s.round+1
    const careful=[1,2,4].includes(mode)&&turns>7
    const rush=mode===3||turns<=6||line.length>=13||hasWind
    const cautious=mode===0||mode===2
    const garrison=threats.length>1&&line.length<10
    const large=fronts.length>1&&fronts[1].side!==fronts[0].side
    const sweep=missing?fronts.map(a=>a.point):null
    const columns=line.filter(u=>ready(u,chief)).sort((a,b)=>
      d(a,fronts[0].point)-d(b,fronts[0].point)||b.mp-a.mp)
    for(const u of columns){
      const r=range.get(u)
      const split=large&&(mode===5||s.fog&&line.length>=9&&r.mp>=7)&&u.id%3===0
      const goal=fronts[split?1:0].point
      const defense=garrison&&d(u,chief)<=6
      const aims=defense?threats:sweep??[goal]
      const field=M.distanceTo(s,u,aims)
      const before=field(u)
      const risk=pressure(c,u)
      let best=0,choice
      for(const p of legal(u)){
        const seen=known(s,p)
        const step=before-field(p)
        const village=seen&&map.tiles[p.y][p.x]==='v'&&s.villages[M.villageKey(p)]!==0
        const cache=seen&&(M.lootAt(s,p)||s.eco.caches.some(t=>!d(t,p)))
        const resource=seen&&map.economy.sources.some((t,i)=>!d(t,p)&&s.eco.owners[i]!==0)
        if(step<0&&!risk&&!village&&!cache&&!resource)continue
        const heat=pressure(c,p)
        if(careful&&!rush&&(heat>0&&heat>=risk||!seen&&s.round<4&&d(p,chief)>6))continue
        if(careful&&s.round<=(mode===2?6:3)&&d(p,chief)>(mode===2?4:6)&&!defense&&!hasWind)continue
        const grouped=sum(line,v=>v!==u&&d(p,v)<=3)
        const cover=seen?M.terrainInfo(s,p.x,p.y,u,0,r).defense:30
        const exposure=heat===0?0:Math.max(.3,heat-Math.min(grouped,3)*.22)
        const screen=threats.length&&d(p,chief)===1&&d(u,chief)>=2
        const discover=!seen&&s.fog
        const danger=rush?3:cautious?20:15
        const bonus=(village?15:0)+(resource?14:0)+(cache?10:0)
        const score=step*4+Math.min(4,grouped)*.55+(cover-30)*.10+bonus*(rush?.42:1)+
          (discover?missing?15:4:0)+(screen?5:0)+(risk-exposure)*danger-
          (M.defensePreview(s,u,p)?.damage??0)
        if(score>best&&(step>0||bonus||discover||heat<risk||screen)){
          best=score;choice=move(u,p)
        }
      }
      if(choice)return choice
    }
  }
  function wind(c,mode,used){
    const {s,chief,line,foes,map}=c
    if(used>=5||!line.length)return
    const spent=line.filter(u=>active(u)&&stats(u).mp-u.mp>=3)
    if(!spent.length)return
    const best=goals(c)[0]?.point
    if(!best)return
    const candidates=spent.sort((a,b)=>d(a,best)-d(b,best))
    const leader=foes.find(v=>v.type==='leader'&&d(v,candidates[0])<=stats(candidates[0]).mp+3)
    if(spent.length>=2||leader||map.limit-s.round<4){
      if(M.usable(s,chief,'tailwind'))return item(chief,'tailwind')
      if(spent.length>=3||mode===4&&spent.length>=2){
        const make=craft(s,'tailwind')
        if(make)return make
      }
    }
    const u=candidates[0]
    if(M.usable(s,u,'elixir'))return item(u,'elixir')
    if(leader||mode===4&&used<2||map.limit-s.round<3)return craft(s,'elixir')
  }
  function horn(c,mode){
    const {s,line,foes,map}=c
    let best=0,pick
    for(const u of line){
      if(!u.acted||u.guard)continue
      for(const v of foes)for(const w of stats(u).attacks){
        if(!M.inReach(s,u,v,w.reach))continue
        const z=M.forecast(s,u,v,w)
        const value=M.expected(z.attacker)-M.expected(z.defender)+(v.type==='leader'?80:0)
        if(value>best){pick=u;best=value}
      }
    }
    if(!pick)return
    for(const k of ['hourglass','skyhorn'])if(M.usable(s,pick,k))return item(pick,k)
    if(best>50||map.limit-s.round<4||mode===3&&best>15)return craft(s,'skyhorn')
  }
  // Fast veterans can cross an entire screen and bring down a fresh lord
  // in one attack. Include their replenished move and longest reach.
  function raiders(c){
    const {chief,range,threats}=c
    const imminent=threats.filter(v=>{
      const r=range.get(v)
      return d(v,chief)<=r.reach+(v.guard||v.type==='leader'?0:r.mp)
    })
    return imminent.filter(v=>v.branch||imminent.length>1||chief.hp<range.get(chief).hp*.8||
      range.get(v).attacks.some(w=>w.strikes*w.damage>=chief.hp*.65))
  }
  function fortify(c,alarm){
    const {s,chief}=c
    const hurt=stats(chief).hp-chief.hp
    const pool=s.commands?.[0]
    if(pool&&!pool.used&&pool.points>=2){
      const order=hurt>=12&&pool.points>=3?'heal':'ward'
      if(M.recipients(s,chief.id,order).length)return {kind:'order',id:chief.id,order}
    }
    if(hurt>=9){
      if(M.usable(s,chief,'potion'))return item(chief,'potion')
      const a=craft(s,'potion')
      if(a)return a
    }
    if(!chief.training?.attribute){
      const a=lesson(s,chief,'vigor')
      if(a)return a
    }
    if(!chief.gear){
      for(const gear of ['phoenix','cloak'])if(M.usable(s,chief,gear))return item(chief,gear,'equip')
      if(alarm.length>=2||alarm.some(u=>u.branch))return craft(s,'cloak')
    }
  }
  function commands(start,mode,plan){
    if(!Number.isInteger(mode)||!names[mode])throw Error('Invalid doctrine')
    const round=start.round,marched=new Set()
    let buying=true,budget=56,refills=0,repeats=0,moves=0,pending
    return function next(live=start){
      if(live.phase!=='playing'||live.side||live.round!==round)return null
      const s=M.v4Visible(live),c=M.v7Context(s)
      const {own,chief,foes,line,range,map,threats}=c
      const promote=own.find(M.promotable)
      if(promote){
        const value=branch=>{
          const r=stats({...promote,branch})
          return r.reach*13+r.hp*.24+r.mp*1.3+Math.max(...r.attacks.map(w=>w.damage*w.strikes))
        }
        return {kind:'promote',id:promote.id,branch:value(1)>=value(2)?1:2}
      }
      if(pending){
        const a=pending
        pending=null
        if(M.preview(s,a.id,a.target,a.attack))return a
      }
      const hero=M.heroAI(s,{heroMode:'assist',style:'balanced',focus:0})
      if(hero)return hero
      const alarm=plan&&raiders(c)
      if(alarm?.length&&budget>0){
        const a=fortify(c,alarm)
        if(a){budget--;return a}
      }
      if(buying){
        const a=budget>0&&prepare(c,mode,plan)
        if(a&&(a.kind!=='recruit'||M.recruitCells(live).some(p=>!d(a,p)))){
          budget--
          return a
        }
        buying=false
      }
      if(moves>line.length*8+16)return {kind:'end'}
      if(s.domains||map.docks?.length||s.wards?.length){
        const field=M.wildAI(s)||s.domains&&M.domainAI(s)||map.docks?.length&&M.transportAI(s)
        if(field)return field
      }
      const hurt=own.filter(v=>stats(v).hp-v.hp>=13).sort((a,b)=>
        (a===chief?-1:a.hp/stats(a).hp)-(b===chief?-1:b.hp/stats(b).hp))[0]
      if(hurt&&M.usable(s,hurt,'potion'))return item(hurt,'potion')
      if(hurt&&budget>0&&(hurt===chief||near(hurt,foes)<=6)&&!M.townBlocked(s,'craft')){
        const a=craft(s,'potion',hurt===chief?0:16)
        if(a){budget--;return a}
      }
      const table=new Map()
      const legal=u=>{
        if(!table.has(u))table.set(u,M.moves(live,u.id,true))
        return table.get(u)
      }
      const pool=s.commands?.[0]
      const order=pool&&!pool.used?pool.points:0
      const target=focus(c,mode,legal,alarm)
      if(target){
        const {u,at,attack,v,lord}=target
        if(order>=3&&(lord||line.some(t=>t!==u&&active(t)&&d(t,u)<=1&&near(t,foes)<=t.mp+stats(t).reach))){
          return {kind:'order',id:u.id,order:'charge'}
        }
        if(order>=2&&threats.length>=3)return {kind:'order',id:chief.id,order:'ward'}
        if(budget>0&&!u.tonic&&M.usable(s,u,'hawkbrew'))return item(u,'hawkbrew')
        if(lord&&!u.tonic&&budget>0){
          const brew=craft(s,'hawkbrew')
          if(brew){budget--;return brew}
        }
        const a={kind:'attack',id:u.id,target:v.id,attack}
        if(u===at)return a
        moves++
        pending=a
        return move(u,at)
      }
      if(repeats<5&&budget>0){
        const a=horn(c,mode)
        if(a){budget--;if(a.kind==='use')repeats++;return a}
      }
      const hasWind=s.bag.tailwind||E.has(s,0,'sanctum',1,3)&&funds(s)>=33&&refills<4&&!M.townBlocked(s,'craft')
      const step=formations(c,mode,u=>marched.has(u.id)?[]:legal(u),hasWind)
      if(step){
        marched.add(step.id)
        moves++
        return step
      }
      if(order>=2){
        const advance=line.filter(u=>active(u)&&range.get(u).mp-u.mp>=2&&near(u,foes)<=range.get(u).reach+3)
        if(advance.length){
          marched.clear()
          return {kind:'order',order:'march',id:advance[0].id}
        }
      }
      if(budget>0){
        const a=wind(c,mode,refills)
        if(a){
          budget--
          if(a.kind==='use'){marched.clear();refills++}
          return a
        }
      }
      const skill=M.skillAI(s)
      if(skill)return skill
      if(order>=2&&foes.length){
        const front=own.filter(u=>pressure(c,u)>0).sort((a,b)=>a.hp-b.hp)[0]
        if(front)return {kind:'order',id:front.id,order:'ward'}
      }
      if(!foes.length&&map.rules.city&&M.ecoCount(s,0)<map.rules.buildings){
        const a=M.reclaimBuilding(s,line)
        if(a?.kind==='move'&&!marched.has(a.id)&&M.moves(live,a.id).some(p=>!d(p,a))){
          marched.add(a.id);moves++;return a
        }
      }
      return {kind:'end'}
    }
  }
  function state(live){
    const x=M.v7State(live)
    if(!x)return null
    const s=M.v4Visible(live),c=M.v7Context(s),{chief,line,range,map,foes}=c
    const fronts=goals(c),objective=fronts[0]?.point
    const lord=foes.filter(u=>u.type==='leader')
    const stages=[...['mill','quarry','market','academy','forge','sanctum'].map(k=>
      E.siteLevel(s.eco.sites[E.plotIndex(s,k)])/4)]
    const transit=objective?line.map(u=>Math.max(0,d(u,objective)-range.get(u).reach)/range.get(u).mp):[]
    const shortest=Math.min(10,...transit)
    const left=map.limit-s.round+1
    const y=[...stages,funds(s)/120,E.has(s,0,'market',2),E.has(s,0,'sanctum',1,3),
      sum(line,u=>!!u.training?.skill)/12,sum(line,u=>!!u.gear)/12,
      sum(line,u=>pressure(c,u)>1)/8,!!objective,lord.length/3,
      fronts.filter(f=>!known(s,f.point)).length/3,shortest/8,shortest/left,
      sum(transit,t=>t<=1)/6,sum(transit,t=>t<=2)/8,sum(transit,t=>t<=4)/12,
      sum(foes,v=>near(v,line)<=3)/6,objective?d(chief,objective)/40:0,
      sum(lord,u=>u.hp<stats(u).hp)/3,left<=7,!!s.bag.tailwind,!!s.bag.elixir]
    const prior=M.companyChoice(x,M.v7Model).values
    return x.concat(y,prior).map(n=>Math.max(-2,Math.min(2,Math.round(+n*1e4)/1e4)))
  }
  Object.assign(M,{v8Names:names,v8Commands:commands,v8State:state})
})()

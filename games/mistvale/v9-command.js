// V9. Keep V8 frozen for paired replays. This executor uses the same
// one-order budget checks, with a medical reserve and a separate front.
;(()=>{
  'use strict'
  const M=globalThis.MV,{stats,distance:d,economy:E}=M
  const names=Object.freeze(['phalanx','rangers','relief','dash','steel','reserves'])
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
      const value=(power*1.2+(r.reach-1)*(mobile?38:48)+speed*(mobile?6:2.5)+edge*.42+
        r.hp*.27-(r.heal?10:0)-Math.min(4,line.filter(u=>u.type===type).length)*(mode===0?0:2))/r.cost**.82
      if(value>score){score=value;pick={type,cost:r.cost}}
    }
    if(!pick)return
    const goal=threats.length?threats:ranked[0]?.goal?[ranked[0].goal]:foes
    const rank=p=>near(p,goal)-sum(threats,v=>d(v,p)<d(v,chief))
    cells.sort((a,b)=>rank(a)-rank(b))
    return pay(s,{kind:'recruit',type:pick.type,...cells[0]},{gold:pick.cost},keep)
  }
  // Use compounding production to finance a small, fully trained lead
  // group. Price the march and any casualty treatment before the reserve.
  const regular=[['mill',1],['quarry',1],['market',2,2],['quarry',2,2],['mill',2],
    ['capital',2],['mill',3],['forge',3],['academy',2],['capital',3],['sanctum',1]]
  const capped=[['mill',1],['quarry',1],['market',1],['academy',1],['capital',2,2],
    ['market',2],['sanctum',1],['forge',1],['quarry',2,2],['academy',2],['forge',2]]
  function develop(s,queue,keep=0){
    for(const [type,n,b] of queue){
      const a=build(s,type,n,b,keep)
      if(a)return a
    }
  }
  const plate=u=>['drakeplate','lionheart','deepheart','phoenix'].includes(u.gear)
  function priority(c,u){
    const r=c.range.get(u)
    return r.reach*11+r.mp*1.8+Number(r.mobility.fly)*6+
      Math.max(...r.attacks.map(w=>w.damage*w.strikes))*.7+r.hp*.25+
      Number(!!u.branch)*6+Number(plate(u))*10+Number(!!u.training?.skill)*5
  }
  function ranks(c){
    const {line,foes,chief}=c
    const targets=foes.length?foes:[chief]
    return line.filter(u=>!u.guard).map(u=>({u,v:priority(c,u)+
      (foes.length?Math.max(0,12-near(u,targets))*2.8:Math.min(10,d(u,chief)))}))
      .sort((a,b)=>b.v-a.v).map(a=>a.u)
  }
  function triage(c,minimum=10){
    const {s,own,foes,chief,range}=c
    let target,high=0,injuries=0
    for(const u of own){
      const hp=range.get(u).hp,gap=hp-u.hp
      if(gap<minimum)continue
      const rank=Math.min(18,gap)+Math.min(3,pressure(c,u))*15+30*(1-u.hp/hp)+
        (u===chief?50:plate(u)?12:0)
      if(rank>high){high=rank;target=u}
      injuries++
    }
    if(!target)return
    if(injuries>=3&&M.usable(s,target,'aurora'))return item(target,'aurora')
    if(M.usable(s,target,'potion'))return item(target,'potion')
    if(target.hp<range.get(target).hp*.6&&!target.training?.attribute){
      const a=lesson(s,target,'vigor')
      if(a)return a
    }
    if(target===chief||plate(target)||near(target,foes)<11||s.round>6)return craft(s,'potion')
  }
  function train(c,u,heavy,keep){
    const s=c.s
    if(!u.training?.attribute){
      const a=lesson(s,u,'vigor',keep)
      if(a)return a
    }
    if(!u.gear||heavy&&!plate(u)&&!u.acted){
      const gear=heavy?'drakeplate':'prism'
      if(M.usable(s,u,gear))return item(u,gear,'equip')
      const a=craft(s,gear,keep)
      if(a)return a
    }
    return lesson(s,u,'flurry',keep)||lesson(s,u,'focus',keep)||
      u.gear&&lesson(s,u,'temper',keep)
  }
  const factory=[['mill',4],['forge',4],['academy',3],['quarry',3,2],
    ['sanctum',3],['market',3,2],['academy',4]]
  function prepare(c,mode){
    const {s,map,line,foes,threats,chief}=c
    const left=map.limit-s.round,limited=!!M.townLimits(s).actions
    const danger=near(chief,foes)<=9||threats.length>0
    const need=map.rules.city&&(M.ecoCount(s,0)<map.rules.buildings||
      map.rules.project!=='off'&&M.projectLevel(s,0)<3)
    const late=left<6,urgent=danger||line.length<3
    const fast=mode===1||mode===3
    const stock=funds(s)
    const a=triage(c,urgent?7:12)
    if(a)return a
    if(urgent&&line.length<4&&left>1){
      const a=draft(c,mode,4,0)
      if(a)return a
    }
    if(!late&&s.round<=8){
      const a=develop(s,limited?capped:regular)
      if(a)return a
    }
    if(need&&(s.round>=(limited?5:7)||late)){
      const a=project(c,0)
      if(a)return a
      if(M.ecoCount(s,0)<map.rules.buildings){
        const a=develop(s,[['mill',1],['quarry',1],['market',1],['academy',1],['hall',1],['forge',1],['sanctum',1],['armory',1]])
        if(a)return a
      }
    }
    const order=ranks(c)
    const frontline=order.filter(u=>c.range.get(u).reach>=3)
    const minimum=limited?4:mode===2?4:fast?3:2
    if(!late&&s.round>=(limited?2:mode===0?5:3)&&frontline.length<minimum&&line.length<9){
      const a=draft(c,mode,line.length+1,limited?0:fast?4:16)
      if(a)return a
    }
    const plated=line.filter(plate).length
    if(!late&&!limited){
      const a=develop(s,regular)
      if(a)return a
      const b=develop(s,[['forge',4],['sanctum',2]])
      if(b)return b
    }
    if(!late&&limited){
      const a=develop(s,capped)
      if(a)return a
    }
    const heavy=E.has(s,0,'forge',1,4)
    const escort=mode===2||mode===5
    const quota=mode===0?3:escort?5:4
    if(mode===2&&plated>=1&&s.round<=12){
      const a=develop(s,[['sanctum',3],['mill',4],['sanctum',4]])
      if(a)return a
    }
    if(!limited&&!late&&s.round<=10&&!danger){
      const a=develop(s,plated<2?[]:plated<3?[['sanctum',3],['mill',4],['sanctum',4]]:fast?[['sanctum',4],['academy',3]]:factory,plated<3?5:70)
      if(a)return a
    }
    // On a trade-capped map, a small gear or training order paid from
    // local stores can still fit after the last allowed market exchange.
    const ready=order.filter(u=>plate(u)&&u.training?.skill).length
    const scarce=limited||left<4
    let keep=scarce||danger?0:ready>=3?Math.min(160,stock*.9):0
    for(const u of order.slice(0,quota)){
      if(!heavy&&u.gear&&!u.training?.skill&&s.round<4&&!danger)continue
      if(!heavy&&!limited&&s.round<5&&!danger)break
      const a=train(c,u,heavy,keep)
      if(a)return a
      if(!limited&&heavy&&!plate(u)&&!u.acted&&stock<80&&ready<3&&!danger)return
    }
    if(!late){
      const b=limited?develop(s,[['capital',3,2],['mill',2,2],['market',3],['sanctum',2],['academy',3],['forge',3],['forge',4],['sanctum',3]]):
        develop(s,[['sanctum',3],['mill',4],['sanctum',4],...factory,['quarry',4],['market',4],['capital',4],['forge',5],['academy',5]],ready>=3?105:plated>=2?5:70)
      if(b)return b
    }
    if(danger||left>4&&s.round>6&&ready>=2||limited&&s.round>=4){
      const a=draft(c,mode,danger?8:limited?9:escort?9:7,danger&&line.length<5?0:limited?12:162)
      if(a)return a
    }
    keep=limited||late?0:Math.min(180,stock*.94)
    for(const u of order){
      if(plate(u)){
        const magic=foes.some(v=>d(v,u)<9&&c.range.get(v).attacks.some(w=>w.magic))
        const a=lesson(s,u,magic?'warding':'ironhide',keep)||lesson(s,u,'pursuit',keep)
        if(a)return a
      }
      if(u.training?.skill&&u.gear&&!plate(u)&&u.acted)continue
      if(ready>=3||limited||danger){
        const a=train(c,u,heavy,keep)
        if(a)return a
      }
    }
  }
  // Flying archers are costly to replace. With two or three town actions
  // per round, permanent income frees later actions for front-line training.
  const guild=[['mill',1],['quarry',1],['market',1],['capital',2,2],['academy',1],['market',2],['mill',2,2],
    ['quarry',2,2],['capital',3,2],['market',3],['forge',1],['sanctum',1],['market',4],['capital',4,2],['mill',4,2]]
  function wingOrder(live,muster){
    const s=M.v4Visible(live),c=M.v7Context(s),{line,map,threats}=c
    if(map.limit-s.round<3)return
    if(line.length>=3&&s.round<=14&&threats.length<3){
      const a=develop(s,guild)
      if(a&&(!threats.length||a.op!=='buy'))return a
    }
    const tight=M.townLimits(s).actions===2
    const limit=tight?12:11
    if(line.length>=limit)return
    const cost=stats(M.twilightUnit(s,{type:'skybow',side:0})).cost
    if(!muster&&s.gold[0]>=cost){
      const a=draft(c,0,limit,0)
      if(a&&a.kind==='recruit'&&M.recruitCells(live).some(p=>!d(a,p)))return a
    }
    // In fog, keep a cash buffer for a second response without another
    // trade. On open boards with just two actions, spend as needed.
    const reserve=muster?40:tight?0:cost
    if(s.round<4||s.gold[0]>=reserve||M.townBlocked(s,'trade'))return
    const stock=M.ecoStock(s,0)
    const sales=keys.filter(x=>stock[x]>=5).sort((a,b)=>price(s,b).sell-price(s,a).sell)
    for(const x of sales){
      const deal=act('sell',x,{amount:5})
      if(E.quote(s,deal))return deal
    }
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
    const careful=mode!==3&&map.limit-s.round>6
    for(const v of foes){
      const candidates=[]
      for(const u of own){
        if(!active(u)||c.rest.has(u.id))continue
        const r=range.get(u)
        if(d(u,v)>r.reach+(u===chief?0:u.mp))continue
        const tiles=[u,...(u===chief?[]:legal(u))]
        let at,best=-Infinity
        for(const p of tiles){
          if(d(p,v)>r.reach||!M.inReach(s,p,v,r.reach))continue
          const cover=M.terrainInfo(s,p.x,p.y,u,0,r).defense
          const counter=d(p,v)<=range.get(v).reach
          const score=cover*.19+(counter?0:11)+(p===u?2:0)-Math.min(5,pressure(c,p,v))*12-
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
          if(u===chief&&risk>.03||careful&&risk>.045&&v.type!=='leader')continue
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
        if(!intercept&&!lord&&!plate(a.u)&&screen(c,mode,a.u)&&d(a.at,chief)>3&&danger>0&&d(v,chief)>5)continue
        if(careful&&d(a.at,chief)>4&&!lord&&!intercept){
          if(danger>=Math.max(plate(a.u)?2.5:1,allies*.45)&&s.round<map.limit*.34)continue
          if(screen(c,mode,a.u)&&d(a.at,chief)>4&&d(v,chief)>7)continue
          if(s.round<=(mode===2?6:3)&&(danger>=1||!lethal)&&d(v,chief)>6)continue
        }
        const score=priority+a.value-(careful?danger*14:0)+Number(plate(a.u))*15
        if(score>best){
          best=score
          choice={...a,v,lord}
        }
      }
    }
    return choice
  }
  // Resolve a casualty evacuation before spending the wounded soldier's
  // attack. A healthy replacement takes the travel lane on the next scan.
  function rotate(c,legal){
    const {line,chief,foes,range,s}=c
    for(const u of line){
      const r=range.get(u)
      if(!ready(u,chief)||u.hp>=r.hp*.59||!pressure(c,u))continue
      const healers=line.filter(v=>v!==u&&range.get(v).heal)
      let best=pressure(c,u)*35,step
      for(const p of legal(u)){
        const village=known(s,p)&&mapTile(c,p)==='v'
        const loss=pressure(c,p)*35+d(p,chief)-d(u,chief)+(M.defensePreview(s,u,p)?.damage??0)-
          (village?7:0)-(near(p,healers)<=1?6:0)-sum(line,v=>v!==u&&d(v,p)<=1)*2
        if(loss<best-2){best=loss;step=move(u,p)}
      }
      if(step)return step
    }
  }
  const mapTile=(c,p)=>c.map.tiles[p.y][p.x]
  function screen(c,mode,u){
    const {s,chief,range,line,map}=c
    const r=range.get(u)
    if(map.limit-s.round<7||d(u,chief)>9)return false
    const limited=!!M.townLimits(s).actions
    const preferred=plate(u)||r.reach>=3||u.branch&&r.reach>=2
    const pause=limited?3:mode===1?3:mode===3?2:mode===0?6:5
    if(s.round<=pause&&!plate(u))return true
    if(!preferred&&line.length>=4&&s.round<map.limit*.5)return true
    if(plate(u)&&line.filter(plate).length<2&&s.round<=7&&mode===2)return true
    if(!limited&&!plate(u)&&line.length>=5&&s.round<map.limit*.39&&mode!==3)return true
    return !limited&&!plate(u)&&s.round<=8&&mode!==1&&mode!==3
  }
  function formations(c,mode,legal,hasWind){
    const {s,map,foes,chief,line,range,threats}=c
    const fronts=goals(c)
    if(!fronts.length)return
    const missing=fronts[0].side===0
    const turns=map.limit-s.round+1
    const rush=turns<=7||mode===3
    const sweep=missing?fronts.map(a=>a.point):null
    const columns=line.filter(u=>ready(u,chief)).sort((a,b)=>
      (plate(b)-plate(a))*20+d(a,fronts[0].point)-d(b,fronts[0].point))
    for(const u of columns){
      const r=range.get(u)
      const reserve=screen(c,mode,u)
      const base=d(u,chief)
      const defense=threats.length&&base<=7
      const aims=defense?threats:sweep??[fronts[0].point]
      const field=M.distanceTo(s,u,aims)
      const before=field(u)
      const risk=pressure(c,u)
      let best=0,choice
      for(const p of legal(u)){
        const seen=known(s,p)
        const step=before-field(p)
        const village=seen&&mapTile(c,p)==='v'&&s.villages[M.villageKey(p)]!==0
        const cache=seen&&(M.lootAt(s,p)||s.eco.caches.some(t=>!d(t,p)))
        const resource=seen&&map.economy.sources.some((t,i)=>!d(t,p)&&s.eco.owners[i]!==0)
        const bonus=(village?14:0)+(resource?18:0)+(cache?17:0)
        const retreat=pressure(c,p)
        // During the initial fog sweep, unarmored scouts stay in support
        // range of a second soldier. Armored units can lead independently.
        if(c.escort&&!plate(u)&&d(p,chief)>3&&!line.some(v=>v!==u&&d(p,v)<=3))continue
        if(reserve&&d(p,chief)>(mode===3?5:mode===2?1:2))continue
        if(!rush&&retreat>0&&retreat>=risk&&(!hasWind||!plate(u))&&turns>map.limit*.66)continue
        if(step<0&&!risk&&!bonus)continue
        const grouped=sum(line,v=>v!==u&&d(p,v)<=3)
        const cover=seen?M.terrainInfo(s,p.x,p.y,u,0,r).defense:30
        const exposure=retreat===0?0:Math.max(.3,retreat-Math.min(grouped,3)*.18)
        const discover=!seen&&s.fog
        const danger=rush?9:plate(u)&&hasWind?6:33
        const score=step*(reserve?1:5)+Math.min(4,grouped)*1+(cover-30)*.14+
          bonus*(reserve?1:rush||hasWind?.25:.65)+(discover?missing?22:4:0)+
          (risk-exposure)*danger-(M.defensePreview(s,u,p)?.damage??0)*2
        if(score>best&&(step>0||bonus||discover||retreat<risk)){
          best=score;choice=move(u,p)
        }
      }
      if(choice)return choice
    }
  }
  function wind(c,mode,used){
    const {s,chief,line,foes,map}=c
    if(used>=8||!line.length)return
    const spent=line.filter(u=>active(u)&&!c.rest.has(u.id)&&!screen(c,mode,u)&&stats(u).mp-u.mp>=3)
    if(!spent.length)return
    const best=goals(c)[0]?.point
    if(!best)return
    const candidates=spent.sort((a,b)=>d(a,best)-d(b,best))
    const leader=foes.find(v=>v.type==='leader'&&d(v,candidates[0])<=stats(candidates[0]).mp+3)
    if(spent.length>=2||leader||map.limit-s.round<4){
      if(M.usable(s,chief,'tailwind'))return item(chief,'tailwind')
      if(spent.length>=2){
        const make=craft(s,'tailwind')
        if(make)return make
      }
    }
    const u=candidates[0]
    if(M.usable(s,u,'elixir'))return item(u,'elixir')
    if(!leader&&mode===2&&used>0&&spent.length<2&&s.round<map.limit*.28)return
    if(leader||used<6||map.limit-s.round<5)return craft(s,'elixir')
  }
  function horn(c,mode){
    const {s,line,foes,map}=c
    let best=0,pick
    for(const u of line){
      if(!u.acted||u.guard||u.hp<stats(u).hp*.5)continue
      for(const v of foes)for(const w of stats(u).attacks){
        if(!M.inReach(s,u,v,w.reach))continue
        const z=M.forecast(s,u,v,w)
        const value=M.expected(z.attacker)-M.expected(z.defender)+(v.type==='leader'?80:0)
        if(value>best){pick=u;best=value}
      }
    }
    if(!pick)return
    for(const k of ['hourglass','skyhorn'])if(M.usable(s,pick,k))return item(pick,k)
    if(best>13||map.limit-s.round<4)return craft(s,'skyhorn')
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
  // Re-evaluate the formation BEFORE ending the turn. The enemy will have
  // its movement back. Check actual routes and line of sight, not just a radius.
  function exposure(c){
    const {s,foes,own,range,chief}=c
    const risks=new Map(own.map(u=>[u,{u,n:0,damage:0}]))
    for(const v of foes){
      const r=range.get(v),moves=v.type==='leader'||v.guard?0:r.mp
      const targets=own.filter(u=>d(v,u)<=moves+r.reach)
      if(!targets.length)continue
      const actor={...v,mp:moves,acted:false}
      const view={...s,side:v.side,units:s.units.map(a=>a===v?actor:a)}
      const from=[actor,...(moves?M.moves(view,v.id,true):[])]
      for(const u of targets){
        const p=from.find(p=>M.inReach(view,p,u,r.reach))
        if(!p)continue
        const hit=Math.max(...r.attacks.filter(w=>w.reach>=d(u,p)).map(w=>
          M.expected(M.forecast(s,{...v,x:p.x,y:p.y},u,w).attacker)))
        const risk=risks.get(u)
        risk.n++
        risk.damage+=hit
      }
    }
    return [...risks.values()].filter(a=>a.n).map(a=>{
      const {u,damage,n}=a
      const alone=own.every(v=>v===u||d(v,u)>2)
      const cost=damage/u.hp+(alone?.33:0)+n*.16
      return {...a,cost:cost*(u===chief?3:1)}
    }).sort((a,b)=>b.cost-a.cost)
  }
  function rescue(c,order,legal){
    const {s,own,chief,range,rest}=c
    const dangers=exposure(c)
    if(!dangers.length)return
    for(const {u,n,cost} of dangers){
      if(u!==chief&&ready(u,chief)&&!rest.has(u.id)&&cost>.86){
        const steps=legal(u).filter(p=>pressure(c,p)===0)
        if(steps.length){
          const value=p=>d(p,u)+d(p,chief)*.35-sum(own,v=>v!==u&&d(v,p)<=2)
          steps.sort((a,b)=>value(a)-value(b))
          return move(u,steps[0])
        }
      }
      if(u.hp+4<=range.get(u).hp){
        if(M.usable(s,u,'potion'))return item(u,'potion')
        const a=craft(s,'potion')
        if(a)return a
      }
      if(cost>.5){
        const a=lesson(s,u,'vigor')
        if(a)return a
        if(!u.gear){
          for(const name of ['phoenix','drakeplate','cloak'])if(M.usable(s,u,name))return item(u,name,'equip')
          const gear=craft(s,'cloak')
          if(gear)return gear
        }
        if(n>1){
          const a=u.gear&&lesson(s,u,'temper')||lesson(s,u,'ironhide')
          if(a)return a
        }
      }
    }
    if(order>=2){
      const value=u=>sum(dangers,f=>d(u,f.u)<=1?f.cost:0)
      const cover=own.slice().sort((a,b)=>value(b)-value(a))[0]
      return {kind:'order',id:cover.id,order:'ward'}
    }
  }
  function commands(start,mode,escort=false){
    if(!Number.isInteger(mode)||!names[mode])throw Error('Invalid doctrine')
    if(mode===5)return M.v8Commands(start,4,{income:true,convoy:start.round>6})
    // Switch to the proven large-army offensive if the first expedition stalls.
    if(start.round>=M.mapOf(start).limit*.43)return M.v8Commands(start,mode===3?3:4,{income:true,convoy:true})
    const round=start.round,marched=new Set(),rest=new Set()
    let buying=true,budget=83,refills=0,repeats=0,moves=0,pending
    return function next(live=start){
      if(live.phase!=='playing'||live.side||live.round!==round)return null
      const s=M.v4Visible(live),c=M.v7Context(s)
      const {own,chief,foes,line,range,map,threats}=c
      c.rest=rest
      c.escort=escort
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
      const alarm=raiders(c)
      if(alarm?.length&&budget>0){
        const a=fortify(c,alarm)
        if(a){budget--;return a}
      }
      if(buying){
        const a=budget>0&&prepare(c,mode)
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
      const hurt=own.filter(v=>stats(v).hp-v.hp>=8).sort((a,b)=>
        (a===chief?-1:a.hp/stats(a).hp)-(b===chief?-1:b.hp/stats(b).hp))[0]
      if(hurt&&M.usable(s,hurt,'potion'))return item(hurt,'potion')
      if(hurt&&budget>0&&(hurt===chief||plate(hurt)||near(hurt,foes)<=9)&&!M.townBlocked(s,'craft')){
        const a=craft(s,'potion')
        if(a){budget--;return a}
      }
      const table=new Map()
      const legal=u=>{
        if(!table.has(u))table.set(u,M.moves(live,u.id,true))
        return table.get(u)
      }
      const pool=s.commands?.[0]
      const order=pool&&!pool.used?pool.points:0
      const leave=rotate(c,u=>rest.has(u.id)?[]:legal(u))
      if(leave){moves++;rest.add(leave.id);return leave}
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
      const step=formations(c,mode,u=>marched.has(u.id)||rest.has(u.id)?[]:legal(u),hasWind)
      if(step){
        marched.add(step.id)
        moves++
        return step
      }
      if(order>=2){
        const advance=line.filter(u=>active(u)&&!rest.has(u.id)&&!screen(c,mode,u)&&range.get(u).mp-u.mp>=2&&near(u,foes)<=range.get(u).reach+3)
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
      if(budget>0&&foes.length){
        const a=rescue(c,order,legal)
        if(a){
          if(a.kind==='move'){rest.add(a.id);marched.add(a.id);moves++}
          budget--
          return a
        }
      }
      const skill=M.skillAI(s)
      if(skill)return skill
      if(order>=2&&foes.length){
        const front=own.filter(u=>pressure(c,u)>0).sort((a,b)=>a.hp-b.hp)[0]
        if(front)return {kind:'order',id:front.id,order:'ward'}
      }
      if(!foes.length&&map.rules.city&&s.round>=8&&M.ecoCount(s,0)<map.rules.buildings){
        const a=M.reclaimBuilding(s,line)
        if(a?.kind==='move'&&!marched.has(a.id)&&M.moves(live,a.id).some(p=>!d(p,a))){
          marched.add(a.id);moves++;return a
        }
      }
      return {kind:'end'}
    }
  }
  function state(live){
    const x=M.v8State(live)
    if(!x)return null
    const s=M.v4Visible(live),c=M.v7Context(s)
    const {line,range,chief,foes,map}=c
    const ration=(f)=>sum(line,f)/Math.max(1,line.length)
    const due=map.limit*.4-s.round
    const more=[due/10,due<=0,s.gold.length===4,s.fog?.[0]?.includes('1')??false,!!M.townLimits(s).actions,
      ration(u=>plate(u)),ration(u=>u.hp<range.get(u).hp*.6),ration(u=>u.hp/range.get(u).hp),
      ration(u=>range.get(u).reach>=3),ration(u=>d(u,chief)<6),ration(u=>pressure(c,u)>=2),
      ration(u=>range.get(u).reach>=3&&plate(u)),ration(u=>u.training?.discipline!=null),
      ration(u=>near(u,foes)<=range.get(u).mp+range.get(u).reach),
      ration(u=>plate(u)&&u.training?.skill!=null),ration(u=>u.branch>0),
      E.has(s,0,'forge',1,4),E.has(s,0,'sanctum',1,4),E.has(s,0,'academy',1,3),
      M.cityBonus(s,0).damage??0,chief.hp/stats(chief).hp,...M.companyChoice(x,M.v8Model).values]
    return x.concat(more).map(n=>Math.max(-2,Math.min(2,Math.round(n*1e4)/1e4)))
  }
  Object.assign(M,{v9WingOrder:wingOrder,v9Exposure:exposure,v9Names:names,v9Commands:commands,v9State:state})
})()

// An offer is only a plan. Issue one quoted order, then recheck the
// visible state and remaining town slots before paying the next cost.
;(()=>{
  'use strict'
  const M=globalThis.MV,{stats,distance:d,economy:E}=M
  const sum=(xs,f)=>xs.reduce((n,x)=>n+Number(f(x)),0)
  const near=(p,xs)=>xs.reduce((n,x)=>Math.min(n,d(p,x)),96)
  const keys=['wood','stone','metal','gem','crystal']
  const move=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:0})
  const active=u=>!u.acted&&!u.guard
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
    if(type==='heritage'){
      const def=M.heritagePlan(s),level=M.heritageLevel(s)
      if(level>=n)return
      const stage=def.stages[level]
      if(stage&&M.capitalLevel(s)>=stage.need)return pay(s,act('heritage',def.type),stage.cost,keep)
      return
    }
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

  // Score legal firing positions for the last commander, including
  // counterattacks and the probability of an immediate finish.
  function checkmate(live,threshold=1){
    const s=M.v4Visible(live)
    const v=s.units.find(u=>u.side&&u.type==='leader')
    if(!v)return
    const c=M.v7Context(s),{line,range,chief,threats}=c
    if(!line.some(u=>!u.guard&&d(u,v)<=u.mp+range.get(u).reach))return
    let damage=0,top=-Infinity,pick
    for(const u of line){
      const r=range.get(u)
      if(u.guard||u.acted||d(u,v)>u.mp+r.reach)continue
      let max=0
      const tiles=[u,...(u.mp?M.moves(live,u.id,true):[])]
      for(const p of tiles){
        const gap=d(p,v)
        if(gap>r.reach||!M.inReach(s,p,v,r.reach))continue
        const from=u===p?u:{...u,x:p.x,y:p.y}
        for(const [attack,w] of r.attacks.entries()){
          if(w.reach<gap)continue
          const f=M.forecast(s,from,v,w),out=M.expected(f.attacker),back=M.expected(f.defender)
          if(out<=0)continue
          const odds=out*1.5>=v.hp||back*1.5>=u.hp?M.exchangeOdds(from,v,f):null
          const score=out+(odds?.kill??0)*60-back*.63-(odds?.loss??0)*42+
            M.terrainInfo(s,p.x,p.y,u,0,r).defense*.075+(u===p?1.25:0)
          max=Math.max(max,out)
          if(score>top){top=score;pick={u,p,attack,kill:odds?.kill??0}}
        }
      }
      damage+=max
    }
    if(!pick||top<=0)return
    if(damage<threshold*v.hp&&pick.kill<.67)return
    if(threats.length>=2&&damage<v.hp*1.25&&pick.kill<.85)return
    const {u,p,attack}=pick
    const pool=s.commands?.[0]
    if(pool&&!pool.used&&pool.points>=3)return {kind:'order',id:u.id,order:'charge'}
    if(p!==u)return move(u,p)
    if(!u.tonic&&M.usable(s,u,'hawkbrew'))return item(u,'hawkbrew')
    return {kind:'attack',id:u.id,target:v.id,attack}
  }
  function finish(s,turn,threshold){
    if(!turn)return null
    const t=s.round
    let budget=12
    return {...turn,next(live=s){
      if(live.round!==t||live.side||live.phase!=='playing')return null
      const a=budget>0&&checkmate(live,threshold)
      if(a){budget--;return a}
      return turn.next(live)
    }}
  }
  M.v11Orders=Object.freeze({finish,checkmate,act,item,move,pay,build,craft,lesson,funds,near,sum})
})()

// Short, public-state openings for a single turn. Economic orders compete
// for the same town slots. Recruiting, using inventory and giving a field
// order remain available even when the last town slot was spent.
;(()=>{
  'use strict'
  const M=globalThis.MV,{economy:E,distance:d}=M
  const {act,item,move,near,sum}=M.v11Orders
  const free=u=>!u.acted&&!u.guard
  const seen=(s,p)=>!s.fog||M.explored(s,p)
  const missing=(c,u)=>c.range.get(u).hp-u.hp
  function quote(s,op,type,data){
    const a=act(op,type,data)
    if(E.quote(s,a))return a
  }
  function develop(s,type,level,branch=1){
    if(M.townBlocked(s,'build'))return
    if(type==='capital'){
      if(M.capitalLevel(s,0)>=level)return
      return quote(s,'capital',s.eco.capitals[0]?.type??(branch===2?'guild':'citadel'))
    }
    const index=E.plotIndex(s,type)
    if(index<0)return
    const site=s.eco.sites[index]
    if(site?.side||E.siteLevel(site)>=level)return
    return site?quote(s,'upgrade',type,{index,branch:site.branch||branch}):quote(s,'build',type)
  }
  function promote(c){
    const u=c.own.find(M.promotable)
    if(!u)return
    const score=branch=>{
      const r=M.stats({...u,branch})
      return Math.max(...r.attacks.map(a=>(a.damage+2)*a.strikes+13*a.reach))+
        r.hp*(u===c.chief?.85:.28)+r.mp*2
    }
    return {kind:'promote',id:u.id,branch:score(1)>=score(2)?1:2}
  }
  function defend(c){
    const {s,chief,threats}=c,pool=s.commands[0]
    const wound=missing(c,chief),danger=threats.length>=2||chief.hp<26&&threats.length
    if(wound>=13){
      if(M.usable(s,chief,'potion'))return item(chief,'potion')
      const a=quote(s,'craft','potion')||quote(s,'train','vigor',{id:chief.id})
      if(a)return a
    }
    if(!danger)return
    if(!chief.gear&&M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
    if(!pool.used&&pool.points>=2)
      return {kind:'order',id:chief.id,order:pool.points>=3&&wound>=10?'heal':'ward'}
  }
  function objective(c){
    const {s,map}=c,r=map.rules
    if(!r.city||M.townBlocked(s,'actions'))return
    if(r.project!=='off'&&M.projectLevel(s,0)<3){
      const a=quote(s,'project',s.eco.projects?.[0]?.type??(r.project==='either'?'trade':r.project))
      if(a)return a
    }
    if(M.ecoCount(s,0)<r.buildings){
      for(const type of ['market','academy','mill','sanctum','forge','quarry','hall','armory']){
        const a=develop(s,type,1)
        if(a)return a
      }
    }
  }

  // The exchange can sell five gems for 25. With a single town action,
  // choose recurring cash instead so a sale cannot crowd out an upgrade.
  function industry(c,live){
    const {s,map,line,chief,range,threats,ranked}=c
    const left=map.limit-s.round,caps=M.townLimits(s),cash=caps.actions||caps.trade
    if(left<2)return
    const threatened=threats.length>0||missing(c,chief)>10
    const slots=M.recruitCells(live)
    if(!threatened&&left>=7&&!M.townBlocked(s,'actions')){
      const trade=map.rules.city&&['trade','either'].includes(map.rules.project)
      const plan=[['market',1],['academy',1],['mill',1],['market',2,cash?1:2],
        ['capital',2,caps.actions===1?2:1],['sanctum',1],['quarry',1],['capital',3],
        ['mill',2,2],['sanctum',3,2],['market',4],['quarry',2,2],['forge',1],
        ['mill',4,2],['academy',3],['capital',4],['sanctum',4,2],['forge',3]]
      for(const [type,n,b] of plan){
        if(trade&&type==='capital'&&n===3){
          const a=objective(c)
          if(a)return a
        }
        const a=develop(s,type,n,b)
        if(a)return a
      }
      const finish=objective(c)
      if(finish)return finish
    }
    if(!slots.length||line.length>=28)return
    const target=threats[0]??ranked.find(t=>t.goal)?.goal??chief
    const archers=sum(line,u=>range.get(u).reach>=3)
    const screen=threatened&&archers>line.length*.55
    const far=d(target,chief)>20
    const draft=M.recruitTypes(s).map(type=>{
      const r=M.stats(M.twilightUnit(s,{type,side:0}))
      const fire=Math.max(...r.attacks.map(w=>(w.damage+2)*w.strikes+(w.magic?4:0)))
      const value=fire+r.reach*(screen?6:24)+r.hp*(screen?1.65:.35)+
        r.mp*(far?5:2)+(r.mobility.fly&&far?13:0)
      return {type,cost:r.cost,value:value/r.cost}
    }).sort((a,b)=>b.value-a.value)
    const first=draft[0]
    if(!first)return
    const reserve=threatened||s.round>9?0:4
    if(s.gold[0]<first.cost+reserve&&!M.townBlocked(s,'trade')){
      const stock=M.ecoStock(s)
      const lots=['gem','crystal','metal','stone','wood'].filter(k=>stock[k]>=5+(threatened?0:2))
      const sale=lots.sort((a,b)=>E.prices(s,b).sell-E.prices(s,a).sell)[0]
      if(sale)return quote(s,'sell',sale,{amount:5})
    }
    const pick=draft.find(r=>r.cost+reserve<=s.gold[0]&&(threatened||r.value>=first.value*.9))
    if(pick){
      const p=slots.sort((a,b)=>d(a,target)-d(b,target))[0]
      return {kind:'recruit',type:pick.type,...p}
    }
  }

  // A pair of laurels promotes most green troops together. Target the
  // densest cluster, including spent recruits, not just the next attacker.
  function academy(c){
    const {s,own,chief,range}=c
    const green=own.filter(u=>!u.branch&&u.xp<range.get(u).xp)
    if(!green.length)return
    const score=p=>sum(green,u=>d(p,u)<=1?(range.get(u).reach>=3||u===chief?1.5:1):0)
    let best=0,pick
    for(const p of own){
      const q=score(p)
      if(q>best){best=q;pick=p}
    }
    if(best>=3){
      if(M.usable(s,pick,'laurel'))return item(pick,'laurel')
      const a=quote(s,'craft','laurel')
      if(a)return a
    }
    const veteran=green.find(u=>range.get(u).xp-u.xp<=8&&(u===chief||range.get(u).reach>=3))
    if(veteran)return M.usable(s,veteran,'medal')?item(veteran,'medal'):quote(s,'craft','medal')
  }
  const gear=['drakeplate','emberseal','prism']
  function equip(s,u){
    if(u.gear&&u.gear!=='prism')return
    for(const g of gear){
      if(u.gear===g)break
      if(M.usable(s,u,g))return item(u,g,'equip')
    }
  }
  function arsenal(c){
    const {s,line,range,foes,chief,map}=c
    const candidates=line.filter(free).map(u=>{
      const r=range.get(u),gap=near(u,foes)-u.mp-r.reach
      const value=10*Number(gap<=0)+6*Number(!!u.branch)+r.reach*3+
        2*r.attacks[0].strikes+4*u.hp/r.hp-Math.min(10,Math.max(0,gap))
      return {u,value,gap}
    }).sort((a,b)=>b.value-a.value)
    for(const {u} of candidates){
      const a=equip(s,u)
      if(a)return a
    }
    const learned=academy(c)
    if(learned)return learned
    if(M.townBlocked(s,'actions')||c.threats.length>=2||missing(c,chief)>14)return
    if(map.limit-s.round>=5&&line.length>=4){
      for(const step of [['academy',1],['forge',1],['capital',2],['sanctum',3,2],
        ['academy',2],['forge',3],['capital',3],['forge',4]]){
        const a=develop(s,...step)
        if(a)return a
      }
    }
    for(const {u,gap} of candidates.slice(0,4)){
      if(gap>5&&!u.branch&&range.get(u).reach<3)continue
      const train=t=>quote(s,'train',t,{id:u.id})
      if(!u.gear){
        for(const g of gear){
          const a=quote(s,'craft',g)
          if(a)return a
        }
      }
      const a=train('flurry')||train('focus')||
        (gear.includes(u.gear)&&train('temper'))||
        (u.branch&&train(range.get(u).reach>=3?'sight':'vigor'))||
        (u.branch&&train('aimcraft'))
      if(a)return a
    }
  }

  // Recruitment requires a free castle adjacent to the lord's keep.
  // Prefer occupying the last opening and seizing a nearby sanctum with
  // a ranged unit that can still shoot. Never infer an unseen structure.
  function position(c,live,lord,used){
    const {s,map,line,range,foes,chief,threats}=c
    const plots=new Map()
    for(const [i,p] of map.economy.plots.entries()){
      if(!seen(s,p)||s.eco.sites[i]?.side!==lord.side)continue
      if(p.type==='sanctum'||p.type==='market')plots.set(M.villageKey(p),p.type)
    }
    const wall=p=>map.tiles[lord.y][lord.x]==='k'&&d(p,lord)===1&&map.tiles[p.y]?.[p.x]==='c'
    const gaps=M.neighbors(lord.x,lord.y,0).filter(p=>seen(s,p)&&wall(p)&&!s.units.some(v=>d(p,v)===0)).length
    const march=line.filter(u=>free(u)&&u.mp&&!used.has(u.id)&&d(u,lord)<=u.mp+range.get(u).reach+4&&
      (!threats.length||d(u,chief)>7)).sort((a,b)=>range.get(a).reach-range.get(b).reach||b.hp-a.hp)
    for(const u of march){
      used.add(u.id)
      const r=range.get(u)
      const firing=M.inReach(s,u,lord,r.reach)
      if(firing&&(wall(u)||!plots.size&&gaps>2))continue
      let best=0,pick
      const engaged=near(u,foes)<=r.reach+u.mp
      for(const p of M.moves(live,u.id,false,true)){
        if(!seen(s,p)||M.wildAt?.(s,p))continue
        const fort=M.defensePreview(s,u,p)
        if(fort?.failed||fort?.damage>=u.hp*.55)continue
        const shot=M.inReach(s,p,lord,r.reach)
        const site=plots.get(M.villageKey(p))
        if(firing&&(!shot||!site&&!(wall(p)&&gaps<=2)))continue
        if(!shot&&!site&&(engaged||d(p,lord)>r.reach+2))continue
        const risk=sum(foes,v=>d(p,v)<=range.get(v).reach)
        const q=Number(shot)*62+(site==='sanctum'?32:site?19:0)+
          (wall(p)?gaps<=2?30:r.reach===1?14:-8:0)+Math.min(3,sum(line,b=>u!==b&&d(p,b)<=1))*4+
          (d(u,lord)-d(p,lord))*2-(fort?.damage??0)-risk*(shot?1:5)
        if(q>best){best=q;pick=p}
      }
      if(pick)return move(u,pick)
    }
  }
  function pressure(c,live,state){
    const {s,chief,line,range,ranked,own,foes,threats}=c
    if(threats.length>=2||missing(c,chief)>12)return
    if(state.id===undefined){
      let high=-Infinity
      for(const t of ranked){
        if(!t.lord)continue
        const ready=sum(line,u=>free(u)&&d(u,t.lord)<=u.mp+range.get(u).reach)
        if(ready<2&&!(ready&&t.lord.hp<=28)&&t.region<4)continue
        const q=ready*10+t.region*3-t.guarded-t.lord.hp*.23
        if(q>high){high=q;state.id=t.lord.id}
      }
    }
    const lord=foes.find(v=>v.id===state.id)
    if(!lord)return
    if(state.used.size<8){
      const a=position(c,live,lord,state.used)
      if(a)return a
    }
    const shooters=line.filter(u=>free(u)&&M.inReach(s,u,lord,range.get(u).reach))
    const pool=s.commands[0]
    if(!pool.used&&pool.points>=2){
      const tired=line.filter(u=>free(u)&&u.mp<range.get(u).mp&&d(u,lord)>u.mp+range.get(u).reach&&
        d(u,lord)<=Math.min(range.get(u).mp,u.mp+3)+range.get(u).reach)
      const group=units=>{
        let best=0,pick
        for(const a of own){
          const n=sum(units,u=>d(u,a)<=1)
          if(n>best){best=n;pick=a}
        }
        return {id:pick?.id,n:best}
      }
      const push=group(tired)
      if(push.n>=2&&shooters.length<3){
        state.used.clear()
        return {kind:'order',order:'march',id:push.id}
      }
      const volley=group(shooters)
      if(volley.n>=2){
        const order=pool.points>=3?'charge':'ward'
        return {kind:'order',order,id:volley.id}
      }
    }
    let best=-Infinity,fire
    for(const u of shooters){
      for(const [attack,w] of range.get(u).attacks.entries()){
        if(d(u,lord)>w.reach)continue
        const f=M.preview(s,u.id,lord.id,attack)
        if(!f)continue
        const value=M.expected(f.attacker)-.55*M.expected(f.defender)
        if(value>best){best=value;fire={u,attack}}
      }
    }
    if(!fire){
      const veteran=line.find(u=>state.fired.has(u.id)&&u.acted&&M.inReach(s,u,lord,range.get(u).reach))
      if(veteran&&M.usable(s,veteran,'skyhorn'))return item(veteran,'skyhorn')
      return
    }
    const {u,attack}=fire
    if(lord.hp>9){
      const a=equip(s,u)
      if(a)return a
      if(M.usable(s,u,'hawkbrew'))return item(u,'hawkbrew')
      const boost=(!attack&&quote(s,'train','flurry',{id:u.id}))||quote(s,'train','focus',{id:u.id})||
        (!u.tonic&&quote(s,'craft','hawkbrew'))
      if(boost)return boost
    }
    state.fired.add(u.id)
    return {kind:'attack',id:u.id,target:lord.id,attack}
  }

  M.v137Operation=(s,base,arm,track)=>{
    if(!base||!['industry','arsenal','lock'].includes(arm))return base
    const round=s.round,seat=s.seat,state={used:new Set(),fired:new Set()}
    let budget=arm==='lock'?32:arm==='arsenal'?19:13
    return {...base,next(live=s){
      if(live.phase!=='playing'||live.round!==round||live.seat!==seat||live.side)return null
      if(budget>0){
        const c=M.v7Context(M.v4Visible(live))
        const a=promote(c)||defend(c)||(c.map.limit-round<=6&&objective(c))||
          (arm==='industry'?industry(c,live):arm==='arsenal'?arsenal(c):pressure(c,live,state))
        if(a){
          budget--
          track?.(arm+'/'+(a.op||a.item||a.order||a.kind))
          return a
        }
        budget=0
      }
      return base.next(live)
    }}
  }
})()

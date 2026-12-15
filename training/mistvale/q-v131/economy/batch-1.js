// The field army does not consume a town action. Build a compounding income,
// auction excess stock in full lots, and convert each payout to ranged units.
// A second route trains adjacent recruits together with laurel wreaths.
;(()=>{
  'use strict'
  const M=globalThis.MV,{stats,distance:d,economy:E}=M
  const {item,near,act,build}=M.v11Orders
  const trade=['crystal','metal','stone','wood','gem']
  const growth=[['academy'],['market',2],['capital',2],['quarry',2,2],['capital',3],
    ['quarry',3,2],['market',3],['mill',3,2],['market',4],['mill',4,2],['forge'],
    ['sanctum'],['capital',4],['academy',2],['forge',2],['heritage',2],['sanctum',3]]
  const school=[['academy'],['market',2],['capital',2],['quarry',2,2],['capital',3],
    ['quarry',3,2],['market',3],['academy',3],['sanctum',3,2],['mill',3,2],
    ['market',4],['forge'],['capital',4],['mill',4,2],['heritage',2],['forge',2]]
  function ask(s,op,type,opts){
    const a=act(op,type,opts)
    if(E.quote(s,a))return a
  }
  function sale(c,k){
    const {s,threats,line}=c
    if(M.townBlocked(s,'trade')||s.gold[0]>=40||line.length>=22)return
    const stock=M.ecoStock(s),net=E.production(s)
    let best=0,pick
    for(const type of trade){
      const reserve=type==='gem'?4:type==='metal'?E.has(s,0,'quarry',2,3)?1:4:type==='crystal'?
        k?2:0:type==='wood'?4:3
      const surplus=stock[type]-Math.max(0,reserve-Math.floor(net[type]/2))
      const amount=surplus>=5?5:surplus>=3?3:0
      if(!amount)continue
      const gain=amount*E.prices(s,type).sell
      const value=gain+.2*Math.min(surplus-amount,8)
      if(value>best){best=value;pick={type,amount,gain}}
    }
    if(pick&&pick.gain>=(threats.length||M.townBlocked(s,'build')?5:9))
      return ask(s,'sell',pick.type,{amount:pick.amount})
  }
  function draft(c,live,k){
    const {s,chief,threats,ranked,line,map}=c
    if(s.gold[0]<12||line.length>=25||map.limit===s.round)return
    const cells=M.recruitCells(live)
    if(!cells.length)return
    const lock=0
    let best=-Infinity,unit
    for(const type of M.recruitTypes(s)){
      const r=stats(M.twilightUnit(s,{type,side:0})),w=r.attacks[0]
      const promo=stats(M.twilightUnit(s,{type,branch:1,side:0}))
      const score=(r.reach*32+promo.reach*12+(w.damage+2)*w.strikes+
        r.hp*.35+r.mp*2+(r.mobility.fly?8:0))/r.cost**.70
      if(score>best){best=score;unit={type,cost:r.cost}}
    }
    if(!unit||unit.cost+lock>s.gold[0])return
    const aim=threats[0]??ranked[0].goal??chief
    const rank=p=>d(p,aim)-(k?line.filter(u=>d(u,p)<=1&&!u.branch).length:0)
    cells.sort((a,b)=>rank(a)-rank(b))
    return {kind:'recruit',...cells[0],type:unit.type}
  }
  function ready(c){
    const {s,own,chief,range}=c
    const u=own.find(M.promotable)
    if(u){
      const r=b=>stats({...u,branch:b})
      const value=a=>a.reach*17+a.hp*.3+a.mp*1.5+a.attacks[0].strikes*(a.attacks[0].damage+1)
      return {kind:'promote',id:u.id,branch:value(r(1))>=value(r(2))?1:2}
    }
    if(!chief.acted&&chief.hero?.bondRound!==s.round&&range.get(chief).reach<3){
      const bow=M.heroBonds(s,chief).find(b=>!b.reason&&!b.active&&b.attacks[0].reach>=3)
      if(bow)return {kind:'bond',id:chief.id,type:bow.type,branch:bow.branch}
    }
    if(!chief.gear&&M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
    if(range.get(chief).hp-chief.hp>=12){
      if(M.usable(s,chief,'potion'))return item(chief,'potion')
      return ask(s,'craft','potion')
    }
  }
  function graduate(c){
    const {s,own,range}=c
    if(!E.has(s,0,'sanctum',2,3))return
    const students=own.filter(u=>!u.branch&&u.xp<range.get(u).xp)
    let best=0,pick
    for(const a of own){
      let score=0
      for(const u of students)if(d(u,a)<=1)score+=1+(u.xp>=4?1:0)+(range.get(u).reach>=3?.6:0)
      if(score>best){best=score;pick=a}
    }
    if(best>=3){
      if(M.usable(s,pick,'laurel'))return item(pick,'laurel')
      return ask(s,'craft','laurel')
    }
  }
  function town(c,live,k){
    const {s,chief,range,line,foes,map,threats}=c
    const danger=threats.length||near(chief,foes)<=10
    const market=E.has(s,0,'market',1,2),early=s.round<=4
    const one=M.townLimits(s).actions===1
    const x=ready(c)
    if(x)return x
    if(!M.townBlocked(s,'actions')){
      if(danger&&s.round>5||s.round>=10){
        const a=ask(s,'train','vigor',{id:chief.id})||!chief.gear&&ask(s,'craft','cloak')
        if(a)return a
      }
      if(!one&&market&&(!early||M.townBlocked(s,'build'))){
        const a=sale(c,k)
        if(a)return a
      }
      const r=map.rules
      if(r.city&&r.project!=='off'&&M.projectLevel(s)<3&&s.round>=(r.project==='beacon'?8:4)){
        const a=ask(s,'project',s.eco.projects?.[0]?.type??(r.project==='either'?'trade':r.project))
        if(a)return a
      }
      if(!M.townBlocked(s,'build')){
        for(const [name,n=1,b] of k?school:growth){
          const a=build(s,name,n,b)
          if(a&&a.op!=='buy'&&a.op!=='sell')return a
        }
        if(r.city&&M.ecoCount(s,0)<r.buildings){
          for(const type of ['mill','quarry','forge','academy','market','sanctum','hall','armory']){
            const a=ask(s,'build',type)
            if(a)return a
          }
        }
      }
      if(!one&&M.townBlocked(s,'build')&&!market&&E.has(s,0,'academy')&&M.ecoStock(s).gem<2){
        const buy=ask(s,'buy','gem',{amount:1})
        if(buy)return buy
      }
      const a=sale(c,k)
      if(a)return a
    }
    const recruit=draft(c,live,k)
    if(recruit)return recruit
    if(k){
      const a=graduate(c)
      if(a)return a
    }
    if(!M.townBlocked(s,'actions')){
      const sorted=line.filter(u=>range.get(u).reach>=3).sort((a,b)=>near(a,foes)-near(b,foes))
      for(const u of sorted){
        const a=ask(s,'train','flurry',{id:u.id})
        if(a)return a
      }
      if(!k&&(s.bag.tailwind??0)<3)return ask(s,'craft','tailwind')
    }
  }
  M.v131Economy=(s,k=0,model=M.v13Model,search=true)=>{
    const round=s.round
    const main=M.v13Wave(s,2,model,search)
    let shop=55
    return {index:k,plan:{name:k?'graduates':'auction'},next(live=s){
      if(live.side||live.round!==round||live.phase!=='playing')return null
      if(shop>0){
        shop--
        const c=M.v7Context(M.v4Visible(live))
        const a=town(c,live,k)
        if(a)return a
        shop=0
      }
      const a=main.next(live)
      if(a?.kind==='end'&&live.gold[0]>=12){
        const c=M.v7Context(M.v4Visible(live))
        const r=draft(c,live,k)
        if(r)return r
      }
      return a
    }}
  }
})()

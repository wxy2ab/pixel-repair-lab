// Drill young ranged units in a shared cluster. The lord can borrow a
// veteran's ranged attack and keep that bond after the wing takes flight.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats,economy:E}=M
  const {build,item,act,near,move}=M.v11Orders
  const rush=[['academy'],['capital',2],['sanctum',3,2]]
  const citadel=[['academy'],['market',2],['capital',2],['forge'],['capital',3],['mill'],['market',3],
    ['quarry',2,2],['market',4],['mill',3,2],['sanctum',3,2],['academy',2]]
  const steady=[['academy'],['market',2],['capital',2],['mill'],['market',3],['sanctum',3,2],['academy',2],['quarry',2,2]]
  const mature=[['mill'],['market',3],['quarry',2,2],['forge'],['capital',3],['academy',3],['market',4],['mill',4,2],
    ['sanctum',4,2],['forge',2],['capital',4],['heritage',3],['academy',4],['hall'],['armory']]
  const direct=(s,op,type,opts)=>{
    if(M.townBlocked(s,op))return
    const a=act(op,type,opts)
    if(E.quote(s,a))return a
  }
  function buildSet(s,steps){
    if(M.townBlocked(s,'build'))return
    for(const [name,n=1,b=1] of steps){
      const a=build(s,name,n,b)
      if(a&&a.op!=='buy'&&a.op!=='sell')return a
    }
  }
  const attackPower=w=>(w.damage+1.5)*w.strikes*(w.magic?1.24:1)+w.reach*9
  const weaponScore=r=>Math.max(...r.attacks.map(attackPower))
  function advance(c){
    const {s,own,chief}=c
    const pupil=own.find(M.promotable)
    if(pupil){
      const score=branch=>{
        const r=stats({...pupil,branch})
        return weaponScore(r)+r.hp*.36+r.mp
      }
      return {kind:'promote',id:pupil.id,branch:score(1)>=score(2)?1:2}
    }
    if(chief.acted||chief.hero?.bondRound===s.round)return
    const bonds=M.heroBonds(s,chief)
    const score=b=>Math.max(...b.attacks.map(w=>attackPower(w)+w.reach*10))
    const best=bonds.sort((a,b)=>score(b)-score(a))[0]
    if(best&&!best.active&&!best.reason)return {kind:'bond',id:chief.id,type:best.type,branch:best.branch}
  }
  function pupils(c){
    const {own,chief,range}=c
    const learners=own.filter(u=>!u.branch&&u.xp<range.get(u).xp)
    let best=0,center
    for(const u of own){
      let value=0
      for(const v of learners){
        if(d(u,v)>1)continue
        value+=1+(v===chief?.65:range.get(v).reach>=2?.2:0)+(v.xp>=4?1.6:0)+(v.xp>=8?.95:0)
      }
      if(value>best){best=value;center=u}
    }
    return {best,center}
  }
  function works(c,k){
    const {s,chief,map,range,foes,line}=c
    const danger=near(chief,foes)<=9
    if(!chief.gear&&M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
    if(range.get(chief).hp-chief.hp>=11){
      if(M.usable(s,chief,'potion'))return item(chief,'potion')
      const q=direct(s,'craft','potion')
      if(q)return q
    }
    const drill=E.has(s,0,'sanctum',2,3)
    if(drill){
      const {best,center}=pupils(c)
      if(best>=3.4){
        if(M.usable(s,center,'laurel'))return item(center,'laurel')
        const q=direct(s,'craft','laurel')
        if(q)return q
      }
    }
    if(M.townBlocked(s,'actions'))return
    const stock=M.ecoStock(s)
    if(k===2){
      if(!chief.gear){
        const cloak=direct(s,'craft','cloak')
        if(cloak)return cloak
      }
      if(!M.townBlocked(s,'trade')&&(M.townLimits(s).actions>1||danger)&&s.gold[0]<28){
        for(const t of ['crystal','stone','wood','metal','gem']){
          const q=direct(s,'sell',t,{amount:5})
          if(q&&stock[t]>=(t==='crystal'?5:9))return q
        }
      }
    }
    const waiting=s.round<=(M.townLimits(s).actions===1?12:9)&&line.filter(u=>u.branch).length<3
    if(waiting&&!k){
      const a=buildSet(s,rush)
      if(a)return a
      if(stock.gem<7){
        const p=direct(s,'buy','gem',{amount:5})||stock.gem<=2&&direct(s,'buy','gem',{amount:3})
        if(p)return p
      }
      const b=buildSet(s,[['quarry']])
      if(b)return b
      for(const t of ['stone','crystal','wood']){
        if(stock[t]>=(t==='crystal'?5:10)){
          const q=direct(s,'sell',t,{amount:5})
          if(q)return q
        }
      }
      return
    }
    if(danger){
      const q=direct(s,'train','vigor',{id:chief.id})||!chief.gear&&direct(s,'craft','cloak')
      if(q)return q
    }
    const r=map.rules
    if(r.city&&r.project!=='off'&&s.round>=9&&M.projectLevel(s,0)<3){
      const q=direct(s,'project',s.eco.projects?.[0]?.type??(r.project==='either'?'trade':r.project))
      if(q)return q
    }
    const a=buildSet(s,k===2?citadel:k?steady:rush)
    if(a)return a
    if(drill&&stock.gem<4&&s.gold[0]>24&&line.filter(u=>!u.branch).length>=4){
      const buy=direct(s,'buy','gem',{amount:3})
      if(buy)return buy
    }
    const b=buildSet(s,mature)
    if(b)return b
    if(!chief.gear){
      const cloak=direct(s,'craft','cloak')
      if(cloak)return cloak
    }
    if(s.gold[0]<32&&!M.townBlocked(s,'trade')){
      for(const t of ['crystal','stone','wood','metal','gem']){
        if(stock[t]<(t==='crystal'?5:10))continue
        const q=direct(s,'sell',t,{amount:5})
        if(q)return q
      }
    }
    if(!drill||line.filter(u=>u.branch).length>=4||danger){
      const q=direct(s,'train','vigor',{id:chief.id})
      if(q)return q
      for(const u of c.own){
        if(!u.branch||range.get(u).reach<2)continue
        if(!u.gear&&M.usable(s,u,'prism'))return item(u,'prism','equip')
        const p=direct(s,'train','flurry',{id:u.id})||!u.gear&&direct(s,'craft','prism')
        if(p)return p
      }
    }
  }
  function hire(c,live,k){
    const {s,line,chief,threats,ranked}=c
    if(line.length>=22||s.gold[0]<11||s.round>=c.map.limit)return
    const cells=M.recruitCells(live)
    if(!cells.length)return
    const keep=!k&&s.round<6&&!chief.branch?26:threats.length?0:M.capitalLevel(s)===1?4:0
    const choices=M.recruitTypes(s).map(type=>{
      const val=branch=>{
        const r=stats(M.twilightUnit(s,{type,branch,side:0}))
        return weaponScore(r)+r.reach*6+r.hp*.18+r.mp*1.1
      }
      const cost=stats(M.twilightUnit(s,{type,side:0})).cost
      return {type,cost,score:(val(0)*.7+Math.max(val(1),val(2)))/cost**.52}
    }).sort((a,b)=>b.score-a.score)
    const pick=threats.length?choices.find(p=>p.cost<=s.gold[0]):choices[0]
    if(!pick||pick.cost+keep>s.gold[0])return
    const dest=threats[0]??ranked[0]?.goal??chief
    cells.sort((a,b)=>d(a,dest)-d(b,dest))
    return {kind:'recruit',type:pick.type,...cells[0]}
  }
  function drill(c,live,sent){
    const {s,chief,foes,range,map,line}=c
    for(const u of line){
      if(u.acted||u.guard||!u.mp||sent.has(u.id))continue
      sent.add(u.id)
      let best=-1e9,dest
      for(const p of [u,...M.moves(live,u.id,true,true)]){
        const dist=d(p,chief)
        if(!dist||dist>6)continue
        const visible=!s.fog||M.explored(s,p)
        const prize=visible&&map.tiles[p.y][p.x]==='v'&&s.villages[M.villageKey(p)]!==0
        const node=visible&&map.economy.sources.some((q,i)=>s.eco.owners[i]!==0&&!d(p,q))
        const cache=visible&&s.eco.caches.some(q=>!d(p,q))
        const risk=foes.filter(v=>d(v,p)<=range.get(v).mp+range.get(v).reach).length
        const value=(prize?17:node?14:cache?9:0)+(dist===1?(u.branch?-10:7):0)+(p===u?.3:0)-
          (dist-2)*1.1-risk*8+(visible?M.terrainInfo(s,p.x,p.y,u,0,range.get(u)).defense*.06:0)
        if(value>best){best=value;dest=p}
      }
      if(dest&&dest!==u)return move(u,dest)
    }
  }
  function reclaim(c,live,sent){
    const {s,chief,line,map}=c
    for(const [i,p] of map.economy.plots.entries()){
      if(p.home||!s.eco.sites[i]?.side||s.fog&&!M.explored(s,p))continue
      for(const u of line){
        if(u.guard||u.acted||!u.mp||sent.has(u.id)||d(chief,u)>7||d(u,p)>u.mp)continue
        if(!M.moves(live,u.id,true,true).some(v=>!d(v,p)))continue
        sent.add(u.id)
        return move(u,p)
      }
    }
  }
  M.v131Air=(s,k=0,model=M.v13Model,search=true)=>{
    const round=s.round,sent=new Set(),base=M.v8Commands(s,k===2?0:5,{income:true,convoy:true})
    let pending,buy=true,ticks=0,hot=true,hold=false
    return {index:k,plan:{name:'flight'},next(live=s){
      if(live.round!==round||live.phase!=='playing'||live.side||!live.units.some(u=>!u.side&&u.type==='leader'))return null
      if(++ticks>150+5*live.units.length)return {kind:'end'}
      const c=M.v7Context(M.v4Visible(live)),v=c.s
      const {line,chief,foes,map,range}=c
      if(buy||v.units.some(u=>!u.side&&M.promotable(u))){
        const q=advance(c)||works(c,k)||hire(c,live,k)
        if(q)return q
        buy=false
        const target=k?7:4
        hold=k===2?round<(v.gold.length===2?14:21)&&map.limit-round>12&&line.length<19:
          round<(v.gold.length===2?12:15)&&map.limit-round>10&&line.filter(u=>u.branch).length<target
      }
      if(pending){
        const a=pending;pending=null
        if(M.preview(v,a.id,a.target,a.attack))return a
      }
      if(hot&&foes.length){
        const edges=M.v13Search.lanes(v,live)
        if(edges.length){
          const e=M.v13Search.select(M.v13Search.encode(v,edges),model.combat,map.rules.victory==='leaders',search)
          if(e&&e.score>0&&(e.u!==chief||e.loss<.02)){
            const {u,v:target,p}=e,pool=v.commands[0]
            if(!pool.used&&pool.points>=3){
              const count=x=>c.own.reduce((sum,t)=>sum+Number(!t.acted&&d(t,x)<=1&&near(t,foes)<=range.get(t).reach+t.mp),0)
              const center=c.own.filter(t=>d(t,u)<=1).sort((a,b)=>count(b)-count(a))[0]
              return {kind:'order',order:'charge',id:center.id}
            }
            if(!u.gear&&M.usable(v,u,'prism'))return item(u,'prism','equip')
            if(!u.tonic&&M.usable(v,u,'hawkbrew'))return item(u,'hawkbrew')
            const q=direct(v,'train','flurry',{id:u.id})||!u.gear&&direct(v,'craft','prism')||
              !u.tonic&&(target.type==='leader'||u.branch)&&direct(v,'craft','hawkbrew')
            if(q)return q
            const hit={kind:'attack',id:u.id,target:target.id,attack:e.index}
            if(p===u)return hit
            pending=hit
            return move(u,p)
          }
        }
        hot=false
      }
      if(k===2){
        const recapture=reclaim(c,live,sent)
        if(recapture){hot=true;return recapture}
      }
      if(hold){
        const moveTo=drill(c,live,sent)
        if(moveTo){hot=true;return moveTo}
        const h=hire(c,live,k)
        if(h)return h
        const pool=v.commands[0]
        if(!pool.used&&pool.points>=2&&round>=5)return {kind:'order',id:chief.id,order:'ward'}
        return {kind:'end'}
      }
      const a=base(live)
      if(a?.kind==='move')hot=true
      return a
    }}
  }
})()

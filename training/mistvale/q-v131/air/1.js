// Drill young ranged units in a shared cluster. The lord can borrow a
// veteran's ranged attack and keep that bond after the wing takes flight.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats,economy:E}=M
  const {build,item,act,near,move}=M.v11Orders
  const rush=[['academy'],['capital',2],['sanctum',3,2]]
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
    const a=buildSet(s,k?steady:rush)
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
  // Lead with a flanking column. Preserve actions until the wing can
  // converge on the keep, even when a screen is crossing the middle.
  const supplies=[['sanctum',2],['mill'],['academy'],['market',2],['capital',2],['sanctum',3]]
  function launch(start,k,model,search){
    const round=start.round,moved=new Set()
    const base=M.v13Front(start,0,model,search)
    let count=0,shop=true,push=true
    return {index:k,plan:{name:'swoop'},next(live=start){
      if(live.phase!=='playing'||live.side||live.round!==round)return null
      if(++count>=130)return {kind:'end'}
      const c=M.v7Context(M.v4Visible(live))
      const {chief,s,line,foes,ranked,range,threats}=c
      if(!chief)return null
      const target=ranked.find(t=>t.goal)
      if(!push||!target)return base.next(live)
      const {goal,lord}=target
      const v=advance(c)
      if(v)return v
      if(shop){
        const stock=M.ecoStock(s)
        const a=buildSet(s,supplies.slice(0,1))
        if(a)return a
        if(round<=3&&stock.crystal<2){
          const b=direct(s,'buy','crystal',{amount:3})
          if(b)return b
        }
        if(round>=2&&(!s.bag.elixir||s.bag.elixir<2)){
          const dew=direct(s,'craft','elixir')
          if(dew)return dew
        }
        const b=buildSet(s,supplies)
        if(b)return b
        const wind=direct(s,'craft','tailwind')
        if(wind&&!s.bag.tailwind)return wind
        const q=hire(c,live,1)
        if(q)return q
        shop=false
      }
      const forward=line.filter(u=>!u.acted&&!u.guard)
      const volley=lord&&M.v12Orders.volley({...c,ranked:[target]},live)
      if(volley){
        const u=forward.find(t=>t.id===volley.id)
        if(volley.kind==='attack'&&u&&!u.tonic){
          if(M.usable(s,u,'hawkbrew'))return item(u,'hawkbrew')
          const a=direct(s,'craft','hawkbrew')
          if(a)return a
        }
        return volley
      }
      if(threats.length>1&&round>4&&near(goal,forward)>10)return base.next(live)
      forward.sort((a,b)=>d(a,goal)-d(b,goal))
      for(const u of forward){
        if(!u.mp||moved.has(u.id))continue
        moved.add(u.id)
        const r=range.get(u)
        const field=r.mobility.fly?p=>d(p,goal):M.distanceTo(s,u,[goal])
        const gap=d(u,goal)
        let best=-Infinity,pick
        for(const p of M.moves(live,u.id,true,true)){
          const left=d(p,goal),gain=field(u)-field(p)
          if(gain<0&&left>=gap)continue
          const visible=!s.fog||M.explored(s,p)
          const risk=foes.reduce((n,e)=>n+Number(e!==lord&&d(e,p)<=range.get(e).mp+range.get(e).reach),0)
          const cover=visible?M.terrainInfo(s,p.x,p.y,u,0,r).defense:30
          const wall=visible&&c.map.economy.plots.some((q,i)=>s.eco.sites[i]?.side&&!d(p,q))
          const value=gain*5-left-risk*(k===2&&left>=6?7:2)+.08*cover+(wall?8:0)
          if(value>best){best=value;pick=p}
        }
        if(pick)return move(u,pick)
      }
      const spent=forward.filter(u=>u.mp<range.get(u).mp)
      if(spent.length){
        if(M.usable(s,chief,'tailwind')){moved.clear();return item(chief,'tailwind')}
        const soon=spent.filter(u=>d(u,goal)<=range.get(u).mp+range.get(u).reach)
        const pool=s.commands[0]
        if(!pool.used&&pool.points>=2&&!lord&&(round===1||soon.length>0)){
          const q=spent.map(u=>({u,n:spent.filter(t=>d(u,t)<=1).length})).sort((a,b)=>b.n-a.n)[0]
          if(q.n>=2){moved.clear();return {kind:'order',order:'march',id:q.u.id}}
        }
        const runner=soon.sort((a,b)=>weaponScore(range.get(b))-weaponScore(range.get(a)))[0]??
          (k===3?spent[0]:undefined)
        if(runner&&M.usable(s,runner,'elixir')){moved.delete(runner.id);return item(runner,'elixir')}
      }
      push=false
      return base.next(live)
    }}
  }
  M.v131Air=(s,k=0,model=M.v13Model,search=true)=>{
    if(k>=2&&s.round<=8)return launch(s,k,model,search)
    const round=s.round,sent=new Set(),base=M.v8Commands(s,5,{income:true,convoy:true})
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
        hold=round<(v.gold.length===2?12:15)&&map.limit-round>10&&line.filter(u=>u.branch).length<target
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

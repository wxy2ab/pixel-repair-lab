// Tidekin variants for capped towns. The first field army leaves early.
// The second musters more shellbacks and replaces a lost healer.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats,economy:E}=M
  const {item,act,near,move,build}=M.v11Orders
  const available=u=>!u.acted&&!u.guard
  const known=(s,p)=>!s.fog||M.explored(s,p)
  const tile=(c,p)=>known(c.s,p)?c.map.tiles[p.y][p.x]:'?'
  const lineUnit=u=>['armor','line'].includes(M.formation(u))
  const count=(xs,f)=>xs.reduce((a,u)=>a+Number(f(u)),0)
  const builds=[['academy'],['market'],['market',2],['capital',2],['mill'],['capital',3],['market',3],
    ['forge'],['mill',2,2],['quarry'],['market',4],['capital',4],['mill',4,2],['academy',2],['forge',2],['sanctum',3]]
  function train(s,u,type){
    const a=act('train',type,{id:u.id})
    if(E.quote(s,a))return a
  }
  function recruit(c,live,k){
    const {s,line,foes,chief,ranked,threats}=c
    if(line.length>=16||s.round>=c.map.limit)return
    const cells=M.recruitCells(live)
    if(!cells.length)return
    const num=t=>count(line,u=>u.type===t)
    const bows=count(foes,v=>M.formation(v)==='bow')
    const armors=count(foes,v=>M.formation(v)==='armor')
    const n=line.length
    const ratio=k===0 ? .42 : .65
    const scores={
      reefbow:12-6*num('reefbow')/(n+1),
      siren:9+Math.min(5,2*armors)-8*num('siren')/(n+1),
      turtle:9+Math.min(3,bows)+((num('turtle')<n*ratio)?10:-3),
      tidelance:6,
      coral:k===1&&!num('coral')?14:0,
      foamrider:7+Math.min(6,bows*2)-5*num('foamrider')/(n+1)
    }
    // Construction and trade share a slot. Unconverted resources cannot pay wages.
    if(s.gold[0]<stats({type:'reefbow',side:0}).cost&&!threats.length)return
    const options=M.recruitTypes(s).filter(t=>scores[t]&&stats({type:t,side:0}).cost<=s.gold[0])
    const type=options.sort((a,b)=>scores[b]-scores[a])[0]
    if(!type)return
    const goal=threats[0]??ranked[0]?.goal??chief
    cells.sort((a,b)=>d(a,goal)-d(b,goal))
    return {kind:'recruit',type,...cells[0]}
  }
  function prep(c,live,k){
    const {s,chief,own,line,foes,range}=c
    const u=own.find(M.promotable)
    if(u){
      const agile=u.type==='tidelance'||u.type==='turtle'&&k===1
      return {kind:'promote',id:u.id,branch:agile?2:1}
    }
    if(!chief.gear&&M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
    const hurt=range.get(chief).hp-chief.hp
    if(hurt>9&&M.usable(s,chief,'potion'))return item(chief,'potion')
    if(!M.townBlocked(s,'build')){
      // Secure a continuing gem supply before upgrading the market.
      if(!E.has(s,0,'academy')&&M.ecoStock(s).gem<2){
        const a=act('buy','gem',{amount:3})
        if(E.quote(s,a))return a
      }
      const cloak=act('craft','cloak')
      if(!chief.gear&&E.quote(s,cloak))return cloak
      if(hurt>=12){
        const a=act('craft','potion')
        if(E.quote(s,a))return a
      }
      if(near(chief,foes)<9){
        const a=train(s,chief,'vigor')
        if(a)return a
      }
      for(const [type,n=1,branch=1] of builds){
        const a=build(s,type,n,branch)
        if(a&&a.op!=='buy'&&a.op!=='sell')return a
      }
      if(!s.bag.tailwind&&line.length>=5){
        const a=act('craft','tailwind')
        if(E.quote(s,a))return a
      }
      for(const soldier of line){
        if(near(soldier,foes)<=range.get(soldier).reach+soldier.mp){
          const a=train(s,soldier,'flurry')
          if(a)return a
        }
      }
    }
    return recruit(c,live,k)
  }
  function heat(c,p,except){
    return count(c.foes,v=>v!==except&&d(p,v)<=c.range.get(v).reach+(v.type==='leader'||v.guard?0:c.range.get(v).mp))
  }
  function focus(c,legal){
    const {s,chief,own,foes,range}=c
    let pick,best=-1e3
    for(const u of own){
      if(!available(u))continue
      const r=range.get(u)
      for(const v of foes){
        if(d(u,v)>r.reach+(u===chief?0:u.mp))continue
        const t=range.get(v)
        // Favor water and bridges. Forecast counters from the selected firing lane.
        let spot,high=-Infinity
        for(const p of [u,...(u===chief?[]:legal(u))]){
          if(d(p,v)>r.reach||!known(s,p)||!M.inReach(s,p,v,r.reach))continue
          const code=tile(c,p)
          const val=(d(p,v)>t.reach?11:0)+(p===u?3:0)+M.terrainInfo(s,p.x,p.y,u,0,r).defense*.1-
            heat(c,p,v)*2.5+(code==='w'?9:code==='b'?4:code==='h'?-2:0)-d(p,v)*2
          if(val>high){high=val;spot=p}
        }
        if(!spot)continue
        const from=spot===u?u:{...u,x:spot.x,y:spot.y}
        for(const [attack,w] of r.attacks.entries()){
          if(d(from,v)>w.reach)continue
          const f=M.forecast(s,from,v,w),out=M.expected(f.attacker),back=M.expected(f.defender)
          if(u===chief&&back>=u.hp*.48)continue
          const value=high+Math.min(v.hp,out)*1.45-back+40*Math.min(1,out/v.hp)**2+
            (v.type==='leader'?80:0)+(d(v,chief)<=5?33:0)+t.reach*2+4*(1-v.hp/t.hp)
          if(value>best){best=value;pick={u,v,attack,spot}}
        }
      }
    }
    if(!pick)return
    const {u,v,attack,spot}=pick,pool=s.commands[0]
    if(!pool.used&&pool.points>=3&&u===spot&&!c.threats.length)return {kind:'order',order:'charge',id:u.id}
    return u===spot?{kind:'attack',id:u.id,target:v.id,attack}:move(u,spot)
  }
  function walk(c,legal,seen,k){
    const {s,chief,line,foes,ranked,range,threats}=c
    const goal=threats[0]??ranked[0].goal??foes[0]
    if(!goal)return
    const group=line.filter(u=>!seen.has(u.id)&&available(u)&&u.mp)
    group.sort((a,b)=>Number(lineUnit(b))-Number(lineUnit(a))||d(a,goal)-d(b,goal))
    const hold=s.round<(k===0?4:8)&&!threats.length
    const rush=(!hold&&line.length>=10)||c.map.limit-s.round<=7
    for(const u of group){
      seen.add(u.id)
      const r=range.get(u)
      function rank(p){
        const code=tile(c,p)
        const cover=code==='?'?30:M.terrainInfo(s,p.x,p.y,u,0,r).defense
        // A screen works only if its front line is one hex nearer the threat.
        const screen=count(line,v=>v!==u&&d(v,p)===1&&
          (lineUnit(v)&&d(v,goal)<d(p,goal)||lineUnit(u)&&d(v,goal)>d(p,goal)))
        const close=count(line,v=>v!==u&&d(v,p)<=3)
        const score=hold?Math.max(0,d(chief,p)-5)*14:0
        return -score-d(p,goal)*4+Math.min(4,close)*.4+Math.min(2,screen)*2+
          (code==='w'?3:code==='b'?1:0)+cover*.1+
          (code==='v'&&s.villages[M.villageKey(p)]!==0?32:0)-
          heat(c,p)*(rush?2:lineUnit(u)?4:12)
      }
      let best=rank(u),pick
      for(const p of legal(u)){
        const val=rank(p)
        if(val>best){pick=p;best=val}
      }
      if(pick)return move(u,pick)
    }
  }
  M.v12Tide=function(s,k=0){
    if(k!==0&&k!==1)throw Error('Invalid Tidekin plan')
    const round=s.round,seen=new Set()
    let left=140,shopping=true
    function next(live=s){
      if(live.round!==round||live.side||live.phase!=='playing')return null
      if(--left<0)return {kind:'end'}
      // Only the engine's legal move and recruitment overlays receive live state.
      // Unknown destinations have neutral cover and no economic bonus.
      const v=M.v4Visible(live),c=M.v7Context(v)
      if(shopping){
        const a=prep(c,live,k)
        if(a)return a
        shopping=false
      }
      const hero=M.heroAI(v,{heroMode:'assist',style:'balanced',focus:0})
      if(hero)return hero
      const cache=new Map(),legal=u=>{
        if(!cache.has(u))cache.set(u,u.mp?M.moves(live,u.id,true):[])
        return cache.get(u)
      }
      const pool=v.commands[0]
      if(!pool.used&&pool.points>=2&&c.threats.length){
        const hurt=c.range.get(c.chief).hp-c.chief.hp
        return {kind:'order',order:hurt>=12&&pool.points>=3?'heal':'ward',id:c.chief.id}
      }
      const a=focus(c,legal)||walk(c,legal,seen,k)
      if(a)return a
      if(v.bag.tailwind&&M.usable(v,c.chief,'tailwind')){seen.clear();return item(c.chief,'tailwind')}
      if(!pool.used&&pool.points>=2){
        const u=c.line.find(u=>near(u,c.foes)<=7)
        if(u)return {kind:'order',order:'ward',id:u.id}
        const candidates=c.line.filter(u=>available(u)&&u.mp<c.range.get(u).mp)
        const countArea=u=>count(candidates,v=>d(u,v)<=1)
        const top=candidates.sort((a,b)=>countArea(b)-countArea(a))[0]
        if(top&&countArea(top)>1&&v.round>=4){seen.clear();return {kind:'order',order:'march',id:top.id}}
      }
      return M.skillAI(v)||{kind:'end'}
    }
    return {next,samples:0,commands:0}
  }
})()

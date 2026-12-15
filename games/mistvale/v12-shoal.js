// Tidekin multiplayer commanders. An inner perimeter keeps the reserve
// close enough to intercept incoming units while the economy compounds.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,economy:E}=M
  const {act,build,item,near,move}=M.v11Orders
  const economy=[['academy'],['market'],['market',2],['capital',2],['mill'],
    ['capital',3],['market',3],['mill',3,2],['forge'],['quarry'],['capital',4],
    ['market',4],['mill',4,2],['sanctum',3],['academy',2],['heritage',2]]
  const fleet=[['academy'],['market'],['market',2],['capital',2],['mill'],
    ['capital',3],['forge'],['market',3],['quarry'],['capital',4],['market',4],
    ['sanctum',3],['academy',2],['mill',4,2],['heritage',2]]
  function prep(c,live,k){
    const {s,chief,range,line,foes,threats,map}=c
    const danger=near(chief,foes)<11
    const pool=s.commands[0]
    if(danger&&!pool.used&&pool.points>=2){
      const order=pool.points>=3&&range.get(chief).hp-chief.hp>11?'heal':'ward'
      if(M.recipients(s,chief.id,order).length)return {kind:'order',order,id:chief.id}
    }
    if(!chief.acted&&chief.hero?.bondRound!==s.round&&range.get(chief).reach<3){
      const bond=M.heroBonds(s,chief).find(b=>!b.reason&&!b.active&&b.type==='reefbow')
      if(bond)return {kind:'bond',id:chief.id,type:bond.type,branch:bond.branch}
    }
    if(!chief.gear&&M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
    // A building cap does not block a separate training or crafting slot.
    if(!M.townBlocked(s,'actions')){
      if(danger){
        for(const a of [act('train','vigor',{id:chief.id}),!chief.gear&&act('craft','cloak')]){
          if(a&&E.quote(s,a))return a
        }
      }
      const r=map.rules
      if(r.city&&r.project!=='off'&&M.projectLevel(s,0)<3){
        const type=s.eco.projects?.[0]?.type??(r.project==='either'?'trade':r.project)
        const project=act('project',type)
        if(E.quote(s,project))return project
      }
      // Buy no inputs on spec. Building two academy/market tiers gives
      // ongoing access to the gems and cash needed for the next wave.
      for(const [type,n=1,b] of k?fleet:economy){
        const a=build(s,type,n,b)
        if(a&&a.op!=='buy'&&a.op!=='sell')return a
      }
    }
    // Recruitment is paid in actual gold, even after the town slot is spent.
    const price=M.stats({type:'reefbow',side:0}).cost
    if(s.gold[0]>=price&&line.length<(k?16:19)&&s.round<map.limit&&M.recruitTypes(s).includes('reefbow')){
      const cells=M.recruitCells(live),goal=threats[0]??c.ranked[0].goal??chief
      if(cells.length){
        cells.sort((a,b)=>d(a,goal)-d(b,goal))
        return {kind:'recruit',type:'reefbow',...cells[0]}
      }
    }
  }
  function ring(c,live,moved,k){
    const {s,chief,line,foes,map,range}=c
    const homes=c.ranked.filter(g=>g.goal).map(g=>g.goal)
    for(const u of line){
      if(u.acted||u.guard||!u.mp||moved.has(u.id))continue
      moved.add(u.id)
      let best=0,pick
      for(const p of M.moves(live,u.id,true)){
        const radius=d(p,chief)
        if(radius<=1||radius>(k?6:4))continue
        if(foes.some(v=>d(p,v)<=range.get(v).reach+range.get(v).mp))continue
        const known=!s.fog||M.explored(s,p)
        const code=known?map.tiles[p.y][p.x]:'?'
        const supply=code==='v'&&s.villages[M.villageKey(p)]!==0
        const cover=known?M.terrainInfo(s,p.x,p.y,u,0,range.get(u)).defense:30
        const bonus=d(u,chief)<=1||d(u,chief)>6?10:-7
        const score=bonus+(supply?20:0)+(code==='w'?3:0)+(cover-30)*.11+
          near(u,homes)-near(p,homes)-Math.abs(radius-(range.get(u).reach<2?4:3))*2
        if(score>best){pick=p;best=score}
      }
      if(pick)return move(u,pick)
    }
  }
  function driver(s,k){
    const round=s.round,base=M.v12Fronts(s,0),moved=new Set()
    // On the wide perimeter, open the front earlier and upgrade the
    // forge first. The inner perimeter waits for the second economic tier.
    const opening=(k?6:12)+(s.gold.length===4?2:0)
    let shopping=true,budget=50
    function next(live=s){
      if(live.phase!=='playing'||live.side||live.round!==round)return null
      if(--budget<0||!shopping&&round>opening)return base.next(live)
      const c=M.v7Context(M.v4Visible(live))
      if(shopping){
        const a=prep(c,live,k)
        if(a)return a
        shopping=false
      }
      const a=base.next(live)
      if(a?.kind==='move'&&round<=opening&&!c.threats.length){
        const u=c.line.find(v=>v.id===a.id)
        if(u&&c.foes.some(v=>d(a,v)<=c.range.get(u).reach))return a
        return ring(c,live,moved,k)||{kind:'end'}
      }
      return a
    }
    return {next,commands:0,samples:0}
  }
  M.v12Shoal=function(s,k,search=true,running){
    if(running&&!running())return Promise.resolve(null)
    if(k!==0&&k!==1)throw Error('Unknown shoal plan')
    const turn=driver(s,k)
    return running?Promise.resolve(turn).then(t=>running()?t:null):turn
  }
})()

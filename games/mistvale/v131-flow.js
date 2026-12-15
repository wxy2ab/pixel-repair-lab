// Convert stockpiles to field strength. Empty one rampart at a time and
// send the replacement to the side facing the closest visible attack.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats,economy:E}=M
  const {move,near,act}=M.v11Orders
  const cost=r=>r.cost
  function line(c,live,seen,rapid){
    const {s,range,line,chief,map,foes,ranked}=c
    if(s.gold[0]<11||s.round>=map.limit||M.atCapacity(s)||line.length>=34)return
    const keep=map.spawns.find(p=>!p.side&&p.type==='leader')
    if(d(keep,chief))return
    const q=M.recruitTypes(s).map(type=>{
      const r=stats(M.twilightUnit(s,{type,side:0}))
      const fire=Math.max(...r.attacks.map(w=>w.strikes*(w.damage+1)+w.reach*32))
      return {type,cost:cost(r),v:(fire+r.mp*4+r.hp*.36)/r.cost**.75}
    }).sort((a,b)=>b.v-a.v)
    const best=q[0]
    if(!best||s.gold[0]<best.cost+(s.round<4?4:0))return
    const cells=M.recruitCells(live)
    const heading=ranked[0].goal??foes[0]??chief
    if(cells.length){
      cells.sort((a,b)=>d(a,heading)-d(b,heading))
      return {kind:'recruit',type:best.type,...cells[0]}
    }
    const eligible=line.filter(u=>!u.acted&&!u.guard&&u.mp&&!seen.has(u.id)&&d(chief,u)===1)
    eligible.sort((a,b)=>+!!b.branch-+!!a.branch||a.xp-b.xp||range.get(a).reach-range.get(b).reach)
    for(const u of eligible){
      seen.add(u.id)
      let top=-Infinity,cell
      for(const p of M.moves(live,u.id,true,true)){
        const radius=d(p,chief)
        if(radius<=1)continue
        const risk=foes.reduce((a,b)=>a+Number(d(p,b)<=range.get(b).reach+range.get(b).mp),0)
        const known=!s.fog||M.explored(s,p)
        const village=known&&map.tiles[p.y][p.x]==='v'&&s.villages[M.villageKey(p)]!==0
        const cover=known?M.terrainInfo(s,p.x,p.y,u,0,range.get(u)).defense:30
        const progress=d(u,heading)-d(p,heading)
        const value=(village?20:0)+progress*(rapid?1.5:.45)+cover*.08-risk*8-Math.abs(radius-3)
        if(value>top){top=value;cell=p}
      }
      if(cell)return move(u,cell)
    }
  }
  function spend(c){
    const {chief,s,line,map}=c
    if(M.townBlocked(s,'trade')||s.gold[0]>=39||line.length>=22||s.round<=3)return
    const stock=M.ecoStock(s)
    const pool=['stone','crystal','wood','metal']
    let rate=0,type
    for(const t of pool){
      const surplus=stock[t]-(t==='stone'?4:t==='crystal'?2:t==='wood'?7:3)
      const value=E.prices(s,t).sell
      if(surplus>=5&&value>rate){type=t;rate=value}
    }
    if(type){
      const a=act('sell',type,{amount:5})
      if(E.quote(s,a))return a
    }
  }
  M.v131Flow=(s,k=0,model=M.v13Model,search=true)=>{
    const round=s.round,n=s.gold.length,seen=new Set()
    const initial=M.v7Context(M.v4Visible(s))
    const rapid=k%2===1
    const start=(rapid?8:13)+(n-2)*2
    const leave=round>=start||initial.line.length>=(rapid?16:22)
    const driver=M.v131Cohort(s,leave?4:5,model,search)
    let close=false,tries=0
    return {index:k,plan:{name:'flow'+k},next(live=s){
      if(live.phase!=='playing'||live.round!==round||live.side)return null
      if(++tries>195+5*live.units.length)return {kind:'end'}
      if(!close){
        const a=driver.next(live)
        if(a?.kind!=='end')return a
        close=true
      }
      const c=M.v7Context(M.v4Visible(live)),v=c.s
      if(k>=2){
        const a=spend(c)
        if(a)return a
      }
      const r=line(c,live,seen,rapid)
      if(r)return r
      return {kind:'end'}
    }}
  }
})()

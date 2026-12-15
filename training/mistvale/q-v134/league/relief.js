// Late alternatives. A shifted firing line must not move an attacker
// away from a reserved attack or consume a later team's actions.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,economy:E}=M
  const {act,move}=M.v11Orders
  function fund(c,live){
    const {s,map,chief,line,threats,range}=c
    if(M.townBlocked(s,'trade')||s.gold[0]>=44||line.length>=20||
      chief.hp+12<range.get(chief).hp||!M.recruitCells(live).length||
      line.length>8&&line.filter(u=>!u.branch&&d(u,chief)===1).length>=4)return
    const stock=M.ecoStock(s)
    const value=k=>E.prices(s,k).sell
    const best=['stone','metal','crystal','wood','gem'].filter(k=>stock[k]>=(k==='gem'?9:6)).sort((a,b)=>value(b)-value(a))[0]
    if(best&&value(best)>=2){
      const a=act('sell',best,{amount:5})
      if(E.quote(s,a))return a
    }
  }
  function screen(live,a,seen){
    const c=M.v7Context(M.v4Visible(live))
    const {s,line,foes,range,chief,threats,map}=c
    const u=line.find(v=>v.id===a.id)
    if(!u||seen.has(u.id)||line.length>=19||line.length>foes.length+7||
      d(a,chief)<=4||d(a,chief)<d(u,chief)||s.bag.tailwind||threats.length>=2)return a
    const r=range.get(u)
    const reach=p=>foes.some(v=>d(p,v)<=r.reach)
    if(reach(a)||foes.some(v=>d(u,v)<=u.mp+r.reach))return a
    const risk=p=>foes.reduce((n,v)=>n+Number(d(v,p)<=range.get(v).reach+range.get(v).mp),0)
    if(risk(a)<2||risk(u)>=risk(a))return a
    seen.add(u.id)
    let high=-Infinity,step
    for(const p of M.moves(live,u.id,true,true)){
      if(d(p,chief)<=1||risk(p)>=risk(a))continue
      const tile=!s.fog||M.explored(s,p)
      const cover=tile?M.terrainInfo(s,p.x,p.y,u,0,r).defense:30
      const village=tile&&map.tiles[p.y][p.x]==='v'&&s.villages[M.villageKey(p)]!==0
      const score=cover*.09+(village?15:0)-risk(p)*7-d(a,p)*2
      if(score>high){step=move(u,p);high=score}
    }
    return step||a
  }
  M.v134Relief=(s,mode,tally)=>{
    const driver=M.v134Turn(s)
    if(!driver||mode==='normal'||s.round<15||s.round>=M.mapOf(s).limit-4)return driver
    const seen=new Set()
    let sent=false
    return {...driver,next(live){
      if(!sent){
        sent=true
        const c=M.v7Context(M.v4Visible(live))
        if(mode==='fund'||mode==='guard'){
          const q=fund(c,live)
          if(q){tally('sales');return q}
        }
      }
      const a=driver.next(live)
      if(a?.kind==='move'&&mode!=='fund'){
        const b=screen(live,a,seen)
        if(a!==b)tally('steps')
        return b
      }
      return a
    }}
  }
})()

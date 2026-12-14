// A pack preview never moves gear. The engine rebuilds the plan from live
// inventory when the player acts, including after a single-item recommendation.
;(() => {
  'use strict'
  const M=globalThis.MV
  const gear=Object.keys(M.items).filter(id=>M.items[id].kind==='equip')
  const category=id=>M.items[id].kind!=='equip'?M.items[id].kind:M.items[id].heroOnly?'hero':'normal'

  function choices(s,unit,stock,ids){
    const view={...s,bag:stock}, options=[]
    const current=unit.gear?M.gearAdvisor(s,unit,unit.gear).score:0
    for(const item of ids){
      if(!M.usable(view,unit,item))continue
      if(unit.gear){
        const rank=M.stats({...unit,gear:item})
        if(unit.hp>rank.hp||unit.mp>rank.mp)continue
      }
      const {score,reason}=M.gearAdvisor(s,unit,item)
      if(score>current)options.push({unit,item,score,gain:score-current,reason})
    }
    return options
  }
  function available(s){
    const stock={...s.bag}
    if(stock.crown)stock.crown=s.units.some(u=>!u.side&&u.gear==='crown')?0:1
    return stock
  }
  const eligible=u=>!u.side&&!M.gearLocked(u)&&u.gear!=='crown'
  function gearCandidates(s,item){
    if(!gear.includes(item)||!s.bag[item]||s.side||s.phase!=='playing')return []
    const stock=available(s)
    if(!stock[item])return []
    return s.units.filter(eligible).flatMap(u=>choices(s,u,stock,[item]))
      .sort((a,b)=>b.gain-a.gain||b.score-a.score||a.unit.id-b.unit.id)
  }

  // Maximum-weight assignment. Each item type has a capacity, so a stack of
  // 99,999 boots costs no more than one. When a stack is full, consider sending
  // one of its wearers to their next choice instead of settling for a greedy fit.
  function assign(rows,stock){
    const owners=new Map(gear.concat('').map(id=>[id,new Set()]))
    const assigned=new Map()
    for(const row of rows){
      const best=new Map(), queue=[{row,value:0}]
      let end
      for(let i=0;i<queue.length;i++){
        const step=queue[i]
        for(const choice of step.row){
          const {item,gain}=choice, value=step.value+gain
          if(best.has(item)&&best.get(item)>=value)continue
          best.set(item,value)
          const path={row:step.row,choice,value,prev:step.prev}
          const used=owners.get(item)
          if(!item||used.size<stock[item]){
            if(!end||value>end.value)end=path
          }else{
            for(const other of used)queue.push({row:other,value:value-assigned.get(other).gain,prev:path})
          }
        }
      }
      // Keeping the original item (or staying empty) is always feasible.
      for(let p=end;p;p=p.prev){
        const prior=assigned.get(p.row)
        if(prior)owners.get(prior.item).delete(p.row)
        owners.get(p.choice.item).add(p.row)
        assigned.set(p.row,p.choice)
      }
    }
    return [...assigned.values()].filter(c=>c.gain>0)
  }

  function gearPlan(s,{scope,id,replace=false,item}){
    if(s.side||s.phase!=='playing'||!['all','unit'].includes(scope))return []
    if(item!==undefined&&(!gear.includes(item)||scope!=='unit'))return []
    const team=scope==='all', stock=available(s)
    if(id!==undefined&&!s.units.some(u=>!u.side&&u.id===id))return []
    const units=s.units.filter(u=>eligible(u)&&(team?(!u.gear||replace===true):u.id===id))
    if(team&&replace===true)for(const u of units)if(u.gear)stock[u.gear]=(stock[u.gear]||0)+1
    const ids=gear.filter(key=>stock[key]&&(item===undefined||item===key))
    if(!ids.length||!units.length)return []
    const rows=units.map(unit=>[
      {unit,item:unit.gear||'',gain:0},
      ...choices(s,unit,stock,ids)
    ])
    return assign(rows,stock)
  }
  Object.assign(M,{packCategory:category,gearCandidates,gearPlan})
})()

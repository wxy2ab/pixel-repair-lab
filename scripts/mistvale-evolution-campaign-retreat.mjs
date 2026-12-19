// One optional move. The caller owns the per-turn limit and must discard
// the interrupted order and replan after the engine applies the move.
export function retreat(M,live,proposed,style){
  if((style!=='strict'&&style!=='early')||live?.phase!=='playing'||live.side!==0)return null
  const early=style==='early',kind=proposed?.kind,recruit=kind==='recruit'
  if(kind!=='end'&&kind!=='attack'&&kind!=='skill'&&!(early&&recruit))return null
  const s=M.v4Visible(live),d=M.distance
  const lord=s.units.find(u=>!u.side&&u.type==='leader')
  if(!lord||lord.hp<=0||lord.acted||lord.guard||!(lord.mp>0))return null
  if(kind!=='end'&&!recruit&&proposed.id!==lord.id)return null
  if(recruit){
    const cells=M.recruitCells(s)
    if(cells.length!==1||d(cells[0],proposed)!==0)return null
  }

  // Estimate overlapping ranges from visible units' fresh movement, not
  // the movement remaining at the end of their last turn. Include enemies
  // that could threaten a destination but cannot reach the current cell.
  const threats=[]
  for(const u of s.units){
    if(!u.side||u.hp<=0||(u.z??0)!==(lord.z??0))continue
    const r=M.stats(u),stride=u.guard?0:r.mp
    const extended=stride+(u.guard?0:2)
    if(d(u,lord)<=lord.mp+extended+r.reach)
      threats.push({u,stride,extended,attacks:r.attacks})
  }
  if(threats.length<2)return null
  function danger(p){
    let count=0,direct=0,power=0,immediate=0
    for(const {u,stride,extended,attacks} of threats){
      const gap=d(u,p)
      let most=0,now=0
      for(const w of attacks){
        const steps=gap-w.reach
        if(steps>extended)continue
        const weight=steps<=0?1:steps<=stride?.85:.4
        const potential=w.damage*w.strikes*weight
        if(steps<=stride)now=Math.max(now,potential)
        most=Math.max(most,potential)
      }
      if(most>0){
        count++
        if(now>0)direct++
        immediate+=now
        power+=most
      }
    }
    return {count,direct,power,immediate}
  }
  const before=danger(lord)
  if(early?before.count<2||before.power<lord.hp*.6:
    before.direct<2||before.immediate<lord.hp)return null

  // Query the ordinary legal overlay exactly once. Never ask for damage
  // previews or terrain on an unexplored tile, including transit cells.
  const routes=M.moves(live,lord.id,false)
  if(recruit&&routes.some(p=>!p.path?.length||d(p.path[0],proposed)!==0))return null
  const safe=p=>(!s.fog||M.explored(s,p))&&!M.wildAt?.(s,p)&&!M.defensePreview?.(s,lord,p)
  const rank=M.stats(lord)
  const risk=(p,power)=>{
    const cover=M.terrainInfo(s,p.x,p.y,lord,p.z??0,rank).defense
    return power*(1-.005*cover)
  }
  let best=risk(lord,before.power)*(early?.8:.7),pick=null
  for(const p of routes){
    if(!p.path?.length||!safe(p)||!p.path.every(safe))continue
    const after=danger(p)
    if(after.direct>before.direct||after.direct===before.direct&&after.count>=before.count)continue
    const score=risk(p,after.power)+p.cost*.5
    if(score<best){
      best=score
      pick={kind:'move',id:lord.id,x:p.x,y:p.y,z:p.z??0}
    }
  }
  return pick
}

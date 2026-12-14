// Local what-if analysis. There is no new command type and no combat roll.
// A ghost move goes through the normal arrival rules, including site defenses.
;(() => {
  'use strict'
  const M=globalThis.MV
  const key=M.villageKey
  const loc=({x,y,z=0})=>({x,y,z})
  function reachAfterMove(s,u,foe,routeKnown){
    const rank=M.stats(foe)
    const ready={...foe,mp:rank.mp,acted:false}
    const probe={...s,side:foe.side,units:s.units.filter(v=>v.id!==u.id).map(v=>v.id===foe.id?ready:v)}
    const origins=[ready,...M.moves(probe,foe.id,true).filter(routeKnown)]
    return p=>origins.some(q=>M.distance(q,p)>0 && M.inReach(s,q,p,rank.reach) &&
      !q.path?.some(step=>key(step)===key(p)))
  }
  function planField(s,u){
    if(!u||s.side||u.side||s.phase!=='playing'||u.acted||!s.units.includes(u))return null
    const land=M.atLayer(s,u.z)
    // Freeze the briefing at the actual scout line. A simulated move can
    // reveal more of the map, but must not turn into a free reconnaissance.
    const known=p=>M.explored?.(s,p)!==false
    const routeKnown=p=>!s.fog||known(p)&&p.path.every(known)
    const foes=s.units.filter(v=>v.side&&known(v)&&M.distance(u,v)<=u.mp+M.stats(v).mp+Math.max(M.stats(v).reach,M.stats(u).reach))
    const dangers=foes.map(v=>({v,threat:reachAfterMove(s,u,v,routeKnown)}))
    const cells=[],targets=new Set()
    const shield=['armor','line'].includes(M.formation(u))
    const friends=shield?s.units.filter(v=>!v.side&&v.id!==u.id):[]
    const shots=shield?foes.map(v=>({v,reach:Math.max(0,...M.stats(v).attacks.filter(a=>!a.magic).map(a=>a.reach))})).filter(r=>r.reach>1):[]
    const reach=M.stats(u).reach
    for(const dest of [u,...M.moves(s,u.id,true)]){
      const p=loc(dest),here=dest===u
      if(!here&&!routeKnown(dest))continue
      const inRange=foes.filter(v=>M.inReach(s,p,v,reach))
      const defense=here?null:M.defensePreview?.(s,u,p)
      let game=s,probe=u
      if(!here){
        probe={...u,...p,mp:u.mp-dest.cost}
        if(defense||inRange.length){
          game=structuredClone(s)
          if(!M.act(game,{kind:'move',id:u.id,...p}))continue
          probe=game.units.find(v=>v.id===u.id)
          if(!probe)continue
        }
      }
      const danger=dangers.filter(d=>d.threat(p)).map(d=>d.v.id)
      const protectedIds=friends.filter(v=>M.distance(p,v)===1 &&
        shots.some(r=>M.canScreen(r.v,v,probe)&&M.inReach(s,r.v,v,r.reach)&&
          !friends.some(w=>M.canScreen(r.v,v,w)))).map(v=>v.id)
      const cell={...p,here,cost:dest.cost??0,code:land.tiles[p.y][p.x],hp:probe.hp,gear:probe.gear,
        evade:M.evasion(game,probe),danger,protectedIds,rows:[]}
      // Only normal attacks are compared. An arrival can end the chapter.
      if(game.phase==='playing'&&!probe.acted){
        for(const foe of inRange)for(const i of M.stats(probe).attacks.keys()){
          const odds=M.preview(game,u.id,foe.id,i)
          if(!odds)continue
          const risk=M.exchangeOdds(probe,foe,odds)
          const score=risk.dealt+18*risk.kill-risk.taken-35*risk.loss-8*risk.revive
            -2.5*danger.length+2*protectedIds.length+.035*cell.evade-.1*cell.cost+probe.hp-u.hp
          targets.add(foe.id)
          cell.rows.push({foe:foe.id,index:i,odds,risk,score})
        }
      }
      cells.push(cell)
    }
    return {cells,targets:foes.filter(v=>targets.has(v.id))}
  }
  M.planField=planField
})()

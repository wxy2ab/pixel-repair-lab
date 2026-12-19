// One command at a time, inside the FFA public observer. No rollout, reward,
// map lookup or access to the arena state. Rebuild after each command since
// movement, promotions and group orders can open new choices in the same turn.
export function field(M,v){
  if(v.phase!=='playing'||v.side!==0)return []
  const actions=[],units=new Map(v.units.map(u=>[u.id,u]))
  const pool=v.commands?.[0]
  const orders=pool&&!pool.used?Object.keys(M.commandTypes)
    .filter(k=>pool.points>=M.commandTypes[k].cost):[]
  const study=v.eco&&!M.townBlocked(v,'train')&&v.gold[0]>0

  for(const u of v.units){
    if(u.side!==0||u.hp<=0)continue
    const {id}=u
    if(!u.acted){
      if(u.mp>0){
        // Use the exact live view so the arena supplies the player's legal
        // destinations, including exploration. Neither path, cost nor menu
        // ordering is a feature: in fog each can reflect unseen terrain.
        const moves=[]
        for(const {x,y,z=0} of M.moves(v,id,false))moves.push({kind:'move',id,x,y,z})
        moves.sort((a,b)=>a.z-b.z||a.y-b.y||a.x-b.x)
        for(const a of moves)actions.push(a)
      }
      // The protected target menu already checks line of sight. All weapons
      // share that ray but the permitted distance is per weapon.
      const targets=M.targets(v,id)
      if(targets.length){
        const {attacks}=M.stats(u)
        for(const target of targets){
          const enemy=units.get(target)
          if(!enemy||enemy.side===0)continue
          const distance=M.distance(u,enemy)
          for(let attack=0;attack<attacks.length;attack++){
            if(distance<=attacks[attack].reach)actions.push({kind:'attack',id,target,attack})
          }
        }
      }
      for(const skill of new Set(M.abilities(u))){
        for(const target of M.skillTargets(v,id,skill)){
          if(units.has(target))actions.push({kind:'skill',id,skill,target})
        }
      }
    }

    // An exhausted unit may still level, learn, promote or anchor an order.
    if(M.promotable(u)){
      for(const branch of [1,2])actions.push({kind:'promote',id,branch})
    }
    if(u.hero||u.type==='leader'){
      for(const method of M.heroUpgrade(v,u)?.methods??[]){
        if(!method.reason)actions.push({kind:'levelHero',id,method:method.id})
      }
      for(const node of M.heroTree(v,u)){
        if(!node.reason)actions.push({kind:'talent',id,talent:node.id})
      }
      if(!u.acted&&u.hero?.bondRound!==v.round){
        for(const row of M.heroBonds(v,u)){
          if(!row.reason)actions.push({kind:'bond',id,type:row.type,branch:row.branch})
        }
      }
    }
    if(study){
      for(const row of M.studyList(v,u)){
        if(!row.reason)actions.push({kind:'learn',id,skill:row.id})
      }
    }
    for(const order of orders){
      if(M.recipients(v,id,order).length)actions.push({kind:'order',id,order})
    }
  }
  return actions
}

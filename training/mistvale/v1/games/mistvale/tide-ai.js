// Tidekin orders use the same movement, stock and action checks as the player.
;(() => {
  'use strict'
  const M=globalThis.MV
  const posts=s=>M.mapOf(s).landmarks
  const owned=(s,p)=>s.villages[M.villageKey(p)]===0
  const marked=(mask,i)=>!!(mask&(1<<i))
  const at=(s,p)=>s.units.find(u=>!M.distance(u,p))
  const move=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:p.z})
  const cargo=(s,u)=>s.tide.carrier===u.id||s.tide.boats?.includes(u.id)

  function tideFront(s){
    const p=posts(s),c=s.chapter
    if([1,11].includes(c))return p.slice(0,2).filter((q,i)=>c===1||!M.tideDone(s,i))
    if(c===4)return p.slice(2).filter((q,i)=>!marked(s.tide.charts,i))
    if(c===7)return [p[0]]
    if(c===10){
      const current=M.tideDocks(s.round<4?4:s.round+(s.round%2))
      return (s.side?current:[...current,2-current[1]]).map(i=>p[i])
    }
    if(c===8)return p.filter((q,i)=>!M.tideDone(s,i))
    return c===3||c===5?p:[]
  }
  function tideReserved(s,u){
    if(u.side)return false
    if(cargo(s,u))return true
    const i=posts(s).findIndex(p=>!M.distance(u,p))
    if(i<0)return false
    if(s.chapter===1)return true
    if(s.chapter===6&&i<4&&!M.tideDone(s,i))return true
    if(s.chapter===9)return !marked(s.tide.mirrors,i%2)
    return tideFront(s).includes(posts(s)[i])&&owned(s,u)
  }
  function tideFunded(s){
    if(s.chapter===5)return M.capitalLevel(s)>=3&&posts(s).filter((p,i)=>M.tideDone(s,i)).length>=2
    if(s.chapter===8)return M.tideCargo.every(([k,n],i)=>M.ecoStock(s,0)[k]>=n*(3-s.tide.cargo[i]))
    if(s.chapter===10)return posts(s).filter(q=>owned(s,q)&&M.fortLevel(s,q)).length>=2
    return s.tide.tuned===3
  }
  function tideEconomy(s,quote){
    const p=posts(s),stock=M.ecoStock(s,0)
    const buy=cost=>{
      for(const [k,n] of Object.entries(cost))if(k!=='gold'&&stock[k]<n){
        const order=quote('buy',k)
        if(order)return order
      }
    }
    const build=type=>!M.economy.has(s,0,type)&&quote('build',type)
    const fort=(q,limit)=>{
      const level=M.fortLevel(s,q)+1
      if(!owned(s,q)||level>limit)return
      return quote('fortify','village',{x:q.x,y:q.y,z:q.z})||buy(M.fortRanks[level].cost)
    }
    if(s.chapter===10){
      for(const i of [1,...M.tideDocks(Math.max(4,s.round+s.round%2)),0,2]){
        const action=fort(p[i],1)
        if(action)return action
      }
      return build('quarry')||build('mill')||null
    }
    if(s.chapter===8){
      for(const [i,[k,n]] of M.tideCargo.entries())if(s.tide.cargo[i]<3&&owned(s,p[i])&&stock[k]<n){
        const action=quote('buy',k)
        if(action)return action
      }
      return build('mill')||build('quarry')||build('market')||null
    }
    if(s.chapter===11){
      if(tideFunded(s))return null
      for(const [i,q] of p.slice(0,2).entries())if(!M.tideDone(s,i)&&owned(s,q)){
        const action=fort(q,1)||buy({crystal:2})
        if(action)return action
      }
      return build('quarry')||build('mill')||build('market')||null
    }
    const level=M.capitalLevel(s),type=s.eco.capitals?.[0]?.type??'citadel'
    if(level<3){
      const stage=M.capitalPaths[type].stages[level-1]
      if(M.ecoCount(s,0)>=stage.need)return quote('capital',type)||buy(stage.cost)||null
      for(const k of ['quarry','mill','market','forge','academy','sanctum']){
        const action=build(k)
        if(action)return action
      }
      // Never march out of the keep just because the third plot is still
      // unaffordable. Reclaim only home sites that an enemy has seized.
      const lost= M.mapOf(s).economy.plots.find((p,i)=>p.home===0&&s.eco.sites[i]?.side===1)
      if(lost){
        const guard=s.units.find(u=>!u.side&&u.type!=='leader'&&u.mp&&!u.acted&&!tideReserved(s,u))
        if(guard)return M.pursue(s,guard,lost)
      }
      return null
    }
    for(const q of p.slice().sort((a,b)=>M.fortLevel(s,b)-M.fortLevel(s,a))){
      const action=fort(q,2)
      if(action)return action
    }
    return null
  }

  const lampPlan=mask=>[0,1,2,3].filter(i=>!marked(mask,i))
  function tideAI(s){
    const p=posts(s),t=s.tide,c=s.chapter
    const ours=s.units.filter(u=>!u.side)
    const active=u=>u&&!u.acted&&u.mp>0
    const free=ours.filter(u=>!tideReserved(s,u)&&(u.type!=='leader'||ours.length<=2))
    const eta=(u,q)=>{
      if(u.z===q.z)return M.distance(u,q)/M.stats(u).mp
      const gate=M.mapOf(s).portals.flatMap(g=>[g.a,g.b]).filter(a=>a.z===u.z)
      return 4+Math.min(...gate.map(a=>M.distance(u,a)))/M.stats(u).mp
    }
    const stepOff=(u,q)=>{
      if(!active(u))return
      const options=M.moves(s,u.id,true).filter(a=>!p.some(b=>!M.distance(a,b)))
      const best=options.sort((a,b)=>M.distance(a,q)-M.distance(b,q)||a.cost-b.cost)[0]
      if(best)return move(u,best)
    }
    function send(u,q){
      if(!u||!q)return
      const v=at(s,q)
      if(v===u)return stepOff(u,q)
      if(!active(u))return
      if(v?.side&&M.targets(s,u.id).includes(v.id))return
      if(v&&!v.side&&!tideReserved(s,v)&&M.distance(u,v)<=2){
        const clear=stepOff(v,q)
        if(clear)return clear
      }
      return M.pursue(s,u,q)
    }
    const runner=ours.find(u=>u.id===t.carrier)
    // Pick up gear along the assigned wing before committing the swimmer.
    // Recompute reachable cells, so a user detour or an occupied crate
    // never forces an illegal order or a trip back to the original route.
    if(s.round===1){
      const kit=[
        [['tidelance','cloak'],['coral','bell']],
        [['turtle','bell'],['tidelance','cloak'],['siren','prism']],
        [['siren','boots'],['siren','cloak']],
        [['turtle','prism'],['turtle','boots'],['tidelance','purse']],
        [],[],[['tidelance','cloak'],['siren','prism']],[],[],[],
        [['tidelance','cloak'],['coral','bell'],['siren','prism']]
      ][c]
      for(const [type,item] of kit??[]){
        const goal=M.mapOf(s).loot.find(p=>p.item===item&&M.lootAt(s,p))
        if(!goal)continue
        const who=free.filter(u=>u.type===type&&active(u)&&M.distance(u,goal)<=2)
          .sort((a,b)=>eta(a,goal)-eta(b,goal))
          .find(u=>M.moves(s,u.id,true).some(p=>!M.distance(p,goal)))
        if(who)return move(who,goal)
      }
    }
    // Send the closest free companies to unclaimed production first. Do
    // not pull defenders back across the map or spend a second march.
    if([5,8,11].includes(c)&&s.round<=2){
      const supply=M.ecoMarkers(s).filter(q=>q.kind==='node')
      const needs=c===11?['crystal']:['wood','stone','metal']
      for(const k of needs){
        if(supply.some(q=>q.type===k&&q.side===0))continue
        const options=[]
        for(const q of supply.filter(q=>q.type===k&&q.side===undefined)){
          for(const u of free.filter(active)){
            const rank=M.stats(u),d=M.distance(u,q)
            if(u.type==='leader'||u.mp!==rank.mp||d>u.mp)continue
            if(M.moves(s,u.id,true).some(p=>!M.distance(q,p)))options.push({u,q,score:d+rank.mp/4})
          }
        }
        const pick=options.sort((a,b)=>a.score-b.score)[0]
        if(pick)return move(pick.u,pick.q)
      }
    }
    if(c===0){
      for(const id of t.boats)if(id>0){
        const action=send(ours.find(u=>u.id===id),p[2])
        if(action)return action
      }
    }
    if(c===2&&runner){
      const action=send(runner,p[t.letter])
      if(action&&M.distance(runner,p[1]))return action
      if(t.letter===1){
        for(const u of free.filter(active).sort((a,b)=>eta(a,p[1])-eta(b,p[1]))){
          const dest=M.moves(s,u.id,true).find(q=>M.distance(q,p[1])===1)
          if(dest)return move(u,dest)
          const step=M.pursue(s,u,p[1])
          if(step&&M.distance(step,p[1])!==0)return step
        }
      }
      return
    }
    if(c===7&&runner){
      if(!owned(s,p[0])&&M.distance(runner,p[2])<2)return
      return send(runner,p[2])
    }
    let goals=[]
    if(c===0)goals=[0,1].filter(i=>!t.boats[i])
    if(c===1&&!M.tideDone(s,2))goals=[2]
    if(c===2)goals=[0]
    if(c===4)goals=[0,1].filter(i=>!marked(t.proof,i))
    if(c===6){
      goals=t.lights===15?[4]:lampPlan(t.lights)
      for(const i of goals)if(i<4){
        const q=p[i],watch=at(s,q)
        if(watch?.side===0){
          if(M.usable(s,watch,'prism')&&watch.gear!=='prism')return {kind:'equip',id:watch.id,item:'prism'}
          for(const u of free.filter(active).sort((u,v)=>eta(u,q)-eta(v,q))){
            const beside=M.moves(s,u.id,true).find(a=>M.distance(a,q)===1)
            if(beside)return move(u,beside)
          }
        }else if(!watch){
          for(const u of free.filter(u=>active(u)&&M.tideFlame(u))){
            if(M.moves(s,u.id,true).some(a=>!M.distance(a,q)))return move(u,q)
          }
        }
      }
    }
    if(c===7)goals=[1]
    if(c===9)goals=[0,1,2,3].filter(i=>!marked(t.mirrors,i%2)&&at(s,p[i])?.side!==0)
    if(c===10)goals=tideFront(s).map(q=>p.indexOf(q)).filter(i=>!M.tideDone(s,i))
    if(c===11)goals=[1].filter(i=>!marked(t.tuned,i)&&!owned(s,p[i]))
    if(!goals.length)return
    const need=c===9?4:2
    if(ours.length<need){
      const hire=M.objectiveReinforcement(s,ours.find(u=>u.type==='leader'))
      if(hire)return hire
    }
    const assigned=new Set()
    for(const i of goals){
      const q=p[i],n=[4,7,11].includes(c)&&ours.length>=6?2:1
      const runners=free.filter(u=>!assigned.has(u.id)).sort((a,b)=>eta(a,q)-eta(b,q)).slice(0,n)
      for(const u of runners){
        assigned.add(u.id)
        const action=send(u,q)
        if(action)return action
      }
    }
  }
  Object.assign(M,{tideFront,tideAI,tideReserved,tideEconomy,tideFunded,lampPlan})
})()

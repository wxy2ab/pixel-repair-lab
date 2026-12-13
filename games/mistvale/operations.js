// Main campaign objectives. Marks are indexed in the same order as the
// numbered pennants on the board and the layer previews.
;(() => {
  'use strict'
  const M=globalThis.MV
  const player=u=>u.side===0
  const present=(s,p)=>s.units.find(u=>player(u)&&!M.distance(p,u))
  const held=(s,p)=>s.villages[M.villageKey(p)]===0
  const fallen=s=>!s.units.some(u=>u.side&&u.type==='leader')
  const toggles=[3,7,14,28,24]
  const tasks=['courier','foundry','cipher','chord','eclipse']
  const special=s=>!s.config&&tasks.includes(M.mapOf(s).mission)
  function initOperation(s){
    const {mission}=M.mapOf(s)
    if(mission==='courier')s.dispatch={step:0,carrier:0}
    if(mission==='cipher')s.bells=10
    if(mission==='chord')s.resonance=0
    if(mission==='eclipse')s.seals=0
  }
  function landmarkDone(s,i){
    const map=M.mapOf(s),p=map.landmarks?.[i]
    if(!p)return false
    switch(map.mission){
      case 'courier':return s.dispatch.step>i
      case 'cipher':return !!(s.bells&(1<<i))
      case 'chord':return !!present(s,p)
      case 'eclipse':return i===2?fallen(s):!!(s.seals&(1<<i))
      case 'commander':return fallen(s)&&map.spawns.some(u=>u.side&&u.type==='leader'&&!M.distance(u,p))
      default:return held(s,p)
    }
  }
  function operationProgress(s){
    const m=M.mapOf(s)
    if(m.mission==='chord')return {current:s.resonance,required:2}
    if(m.mission==='foundry'){
      const villages=m.landmarks.filter(p=>held(s,p)).length
      const buildings=M.ecoCount?.(s,0)??0,level=M.capitalLevel?.(s,0)??1
      return {current:Math.min(2,villages)+Math.min(3,buildings)+Math.min(2,level-1),required:7}
    }
    return {current:m.landmarks.filter((p,i)=>landmarkDone(s,i)).length,required:m.landmarks.length}
  }
  function chordTurn(s,events){
    if(s.resonance===undefined)return
    if(M.mapOf(s).landmarks.every(p=>present(s,p)))s.resonance++
    else s.resonance=0
    if(s.resonance)events.push({kind:'objective',op:'sustain',rounds:s.resonance,side:0})
  }
  function operationAfter(s,action,events){
    if(!special(s))return
    const {mission,landmarks}=M.mapOf(s)
    if(mission==='chord'&&s.resonance&&landmarks.some(p=>!present(s,p)))s.resonance=0
    const log=(op,index,id)=>events.push({kind:'objective',op,index,id,side:0})
    if(s.dispatch?.carrier&&!s.units.some(u=>u.id===s.dispatch.carrier)){
      log('lost',0,s.dispatch.carrier)
      s.dispatch={carrier:0,step:0}
    }
    if(s.phase!=='playing')return
    if(!s.side&&['move','travel'].includes(action.kind)){
      const u=s.units.find(v=>v.id===action.id)
      const i=u?landmarks.findIndex(p=>!M.distance(p,u)):-1
      if(i>=0)switch(mission){
        case 'courier':
          if(i===s.dispatch.step&&(!i||s.dispatch.carrier===u.id)){
            s.dispatch={carrier:u.id,step:i+1}
            log('letter',i,u.id)
          }
          break
        case 'cipher':
          s.bells^=toggles[i]
          log('bell',i,u.id)
          break
        case 'eclipse':
          if(i<2&&!landmarkDone(s,i)){
            s.seals|=1<<i
            log('seal',i,u.id)
          }
          break
        case 'chord':log('note',i,u.id);break
      }
    }
    const {current,required}=operationProgress(s)
    if(current===required){s.phase='won';s.reason=mission}
  }
  function validOperation(s){
    const {mission}=M.mapOf(s)
    if(mission==='courier'){
      const d=s.dispatch
      if(!d||!Number.isInteger(d.step)||d.step<0||d.step>3||
        (d.step?!s.units.some(u=>player(u)&&u.id===d.carrier):d.carrier!==0))return false
    }else if(s.dispatch!==undefined)return false
    for(const [k,type,max] of [['bells','cipher',31],['seals','eclipse',3],['resonance','chord',2]]){
      if(mission===type?(!Number.isInteger(s[k])||s[k]<0||s[k]>max):s[k]!==undefined)return false
    }
    if(mission==='foundry'&&!s.eco)return false
    if(s.resonance&&M.mapOf(s).landmarks.some(p=>!present(s,p)))return false
    if(mission==='cipher'&&!ringPlan(s.bells))return false
    if(!special(s))return true
    const p=operationProgress(s)
    return (p.current===p.required)===(s.phase==='won')
  }
  // Find a shortest set of remaining bell presses, including after a player
  // hands over an arbitrary partially solved board. All presses commute.
  function ringPlan(mask){
    let best
    for(let set=0;set<32;set++){
      let value=mask
      const taps=[]
      for(const [i,toggle] of toggles.entries())if(set&(1<<i)){
        value^=toggle
        taps.push(i)
      }
      if(value===31&&(!best||taps.length<best.length))best=taps
    }
    return best
  }
  function operationReserved(s,u){
    const map=M.mapOf(s)
    if(u.side)return false
    // Occupation is checked after the enemy turn. Keep a winning garrison
    // on its flag until then, but still allow it to attack without moving.
    if(map.mission==='villages'&&(s.chapter||!u.z)&&held(s,u)){
      const {current,required}=M.progress(s)
      return current>=required
    }
    return s.dispatch?.carrier===u.id||
      map.mission==='chord'&&map.landmarks.some(p=>!M.distance(p,u))
  }
  function operationAI(s){
    if(s.side||s.config)return
    const {mission,landmarks,beacons,economy}=M.mapOf(s)
    // Regular military orders keep the lord at the keep. After the fighting
    // ends a sole survivor must be free to finish an occupation objective.
    if(['villages','beacons','foundry'].includes(mission)&&!s.units.some(u=>u.side)){
      if(mission==='foundry'&&M.ecoCount(s,0)<3){
        const recover=M.reclaimBuilding(s,s.units)
        if(recover)return recover
      }
      if(s.units.length!==1)return
      const [lord]=s.units
      const sites=mission==='villages'?economy?.villages??[]:beacons??landmarks
      const goals=sites.filter(p=>(s.chapter||!p.z)&&!held(s,p))
      if(mission==='foundry'&&sites.length-goals.length>=2)return
      for(const site of goals.sort((a,b)=>M.distance(lord,a)-M.distance(lord,b))){
        if(M.defensePreview?.(s,lord,site)?.failed)continue
        const march=M.objectiveStep(s,lord,site)
        if(march)return march
      }
    }
    if(!special(s))return
    if(mission==='foundry')return
    const army=s.units.filter(player)
    if(mission==='chord'&&army.length<landmarks.length){
      const reinforcement=M.objectiveReinforcement(s,army.find(u=>u.type==='leader'))
      if(reinforcement)return reinforcement
    }
    const courier=s.dispatch?.carrier
    const goals=mission==='courier'?[landmarks[s.dispatch.step]]:
      mission==='cipher'?ringPlan(s.bells).map(i=>landmarks[i]):
      landmarks.filter((p,i)=>!landmarkDone(s,i)&&(mission!=='eclipse'||i!==2))
    if(!goals.length)return
    const pairs=[]
    for(const u of army){
      if(u.acted||!u.mp||courier&&u.id!==courier||!courier&&operationReserved(s,u))continue
      if(mission==='chord'&&u.type==='leader'&&army.length<landmarks.length)continue
      if(u.type==='leader'&&army.length>(mission==='chord'?3:1)&&u.id!==courier)continue
      for(const p of goals){
        if(mission==='eclipse'||mission==='cipher'){
          // Assign one runner per realm. A second party defends the surface
          // while the scouts are away. Reassign after casualties.
          const candidates=army.filter(v=>v.type!=='leader'&&(v.z===p.z||!v.z))
          const gate=M.mapOf(s).portals.find(link=>link.a.z===0&&link.b.z===p.z)?.a
          const cost=v=>v.z===p.z?M.distance(v,p)/M.stats(v).mp:10+M.distance(v,gate)/M.stats(v).mp
          const runner=candidates.sort((a,b)=>cost(a)-cost(b))[0]
          if(runner&&runner!==u)continue
        }
        const d=M.distance(u,p),rank=M.stats(u)
        const score=(Number.isFinite(d)?d:42)/rank.mp+(u.type==='leader'?3:0)
        pairs.push({u,p,score})
      }
    }
    for(const {u,p} of pairs.sort((a,b)=>a.score-b.score)){
      if(!M.distance(u,p)){
        const exit=M.moves(s,u.id,true).find(q=>!landmarks.some(a=>!M.distance(a,q)))
        if(exit)return {kind:'move',id:u.id,x:exit.x,y:exit.y,z:exit.z}
        continue
      }
      const cmd=mission==='courier'?M.objectiveStep(s,u,p):M.pursue(s,u,p)
      if(cmd)return cmd
    }
  }
  Object.assign(M,{initOperation,operationProgress,operationAfter,validOperation,operationReserved,operationAI,landmarkDone,ringPlan,chordTurn})
})()

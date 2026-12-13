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
    if(M.bookOf?.(s))return M.bookOf(s).init(s)
    if(s.campaign==='tide')return M.initTide(s)
    const {mission,front}=M.mapOf(s)
    if(front==='foundry')s.firing=0
    if(front==='trade')s.trade=[0,0]
    if(front==='watch')s.signals=0
    if(M.mapOf(s).beaconTurns)s.navigation=0
    if(mission==='courier')s.dispatch={step:0,carrier:0}
    if(mission==='cipher')s.bells=10
    if(mission==='chord')s.resonance=0
    if(mission==='eclipse')s.seals=0
  }
  function landmarkDone(s,i){
    if(s.quest)return M.bookOf(s).done(s,i)
    if(s.campaign==='tide')return M.tideDone(s,i)
    const map=M.mapOf(s),p=map.landmarks?.[i]
    if(!p)return false
    switch(map.mission){
      case 'courier':return s.dispatch.step>i
      case 'cipher':return !!(s.bells&(1<<i))
      case 'chord':return i&&s.fieldwork?finishedNote(s,i):!!present(s,p)
      case 'eclipse':return i===2?fallen(s):!!(s.seals&(1<<i))
      case 'commander':return map.winches&&i<2?held(s,p):fallen(s)&&map.spawns.some(u=>u.side&&u.type==='leader'&&!M.distance(u,p))
      default:return held(s,p)
    }
  }
  function supplyArmor(s){
    if(s.quest)return M.bookOf(s).armor?.(s)??0
    if(s.campaign==='tide')return M.tideArmor(s)
    const map=M.mapOf(s)
    if(!map.winches&&!map.sealSupply)return 0
    return 20*(2-Number(landmarkDone(s,0))-Number(landmarkDone(s,1)))
  }
  function operationProgress(s){
    if(s.quest)return M.bookProgress(s)
    if(s.campaign==='tide')return M.tideProgress(s)
    const m=M.mapOf(s)
    if(m.mission==='chord')return {current:s.resonance,required:2}
    if(m.mission==='foundry'){
      if(m.front==='foundry')return {current:s.firing,required:3}
      const villages=m.landmarks.filter(p=>held(s,p)).length
      const buildings=M.ecoCount?.(s,0)??0,level=M.capitalLevel?.(s,0)??1
      return {current:Math.min(2,villages)+Math.min(3,buildings)+Math.min(2,level-1),required:7}
    }
    return {current:m.landmarks.filter((p,i)=>landmarkDone(s,i)).length,required:m.landmarks.length}
  }
  const foundryReady=s=>M.foundryBuilt(s)&&M.mapOf(s).landmarks.filter(p=>held(s,p)).length>=2
  const signalRounds=[4,7,10]
  const signalCount=s=>signalRounds.filter((_,i)=>s.signals&(1<<i)).length
  // A seal breaks the levy for good. Turning a scheduled wave requires
  // a qualified envoy on the seal when the new round begins.
  function sealEnvoy(s,i){
    if(!M.mapOf(s).sealSupply||!landmarkDone(s,i)||fallen(s))return
    const u=present(s,M.mapOf(s).landmarks[i])
    if(u&&(M.heroInfo?.(u)||u.gear===(i?'cloak':'prism')||M.formation(u)===(i?'bow':'armor')))return u
  }
  const fieldReport=(events,zh,en)=>events.push({kind:'objective',side:0,op:'front',message:{zh,en}})
  const inPlay=(s,z)=>held(s,M.mapOf(s).beacons[z])||s.units.some(u=>player(u)&&u.z===z)
  const tile=(s,u)=>M.atLayer(s,u.z).tiles[u.y][u.x]
  function iceRisk(s){
    const gaps=[1,2].filter(z=>!inPlay(s,z))
    const prism=s.units.some(u=>!u.side&&!u.z&&u.gear==='prism'&&tile(s,u)==='w')
    return {gaps,prism,damage:Math.max(0,gaps.length-Number(prism))}
  }
  function stackRate(s,p){
    if(!held(s,p))return 0
    const watch=present(s,p)
    return 1+Number(M.fortLevel(s,p)>0)+Number(!!M.heroInfo?.(watch)||watch?.gear==='bell')
  }
  const finishedNote=(s,i)=>!!(s.fieldwork.notes&(1<<(i-1)))
  const bass=s=>present(s,M.mapOf(s).landmarks[0])
  const discordant=s=>!bass(s)&&s.units.some(u=>u.side&&M.distance(M.mapOf(s).landmarks[0],u)<=1)
  const muted=(s,i)=>s.units.some(u=>u.side&&M.distance(M.mapOf(s).landmarks[i],u)<=2)
  function playNote(s,i,events){
    s.fieldwork.notes|=1<<(i-1)
    s.fieldwork.last=s.round
    s.resonance++
    const name=M.mapOf(s).landmarks[i].name
    fieldReport(events,name.zh+'已应奏 · '+s.resonance+'/2',name.en+' answered · '+s.resonance+'/2')
  }
  function answerAt(s,u){
    if(u.side||u.z!==2||s.fieldwork.last===s.round||!bass(s))return
    if(tile(s,u)!=='h'&&!u.branch&&!M.heroInfo?.(u))return
    return [1,2].find(i=>!finishedNote(s,i)&&M.distance(M.mapOf(s).landmarks[i],u)<=2)
  }
  function frontStrike(s,u,attack,events){
    if(s.fieldwork.kind!=='duet'||attack.counter<=0)return
    const i=answerAt(s,u)
    if(i&&events.some(e=>e.kind==='strike'&&e.id===u.id&&e.damage>0))playNote(s,i,events)
  }
  const watchPosition=(s,u,from)=>'fhbc'.includes(from)&&M.mapOf(s).landmarks.some((p,i)=>
    s.round<signalRounds[i]&&M.distance(u,p)<=2)
  function terrainPlay(s,u,p){
    const from=tile(s,p)
    if(s.fieldwork.kind==='ice'&&from==='w'&&!p.z&&u.gear==='prism')
      return {zh:'护航抵消一道冰裂',en:'Prevent one crack'}
    if(s.fieldwork.kind==='pyre'&&watchPosition(s,p,from))
      return {zh:'烽哨伏击 · 克制 +25%',en:'Watch ambush · match-up +25%'}
    if(s.fieldwork.kind==='duet'&&answerAt(s,{...u,...p}))
      return {zh:'回击应奏 · 克制反击 +25%',en:'Resonant counter · match-up +25%'}
  }
  function frontTactics({s,unit,from,counter,retaliation},add){
    if(unit.side||counter<=0)return
    if(s.fieldwork.kind==='pyre'&&watchPosition(s,unit,from))add({zh:'烽哨伏击',en:'Watch ambush'},25)
    if(s.fieldwork.kind==='duet'&&retaliation&&answerAt(s,unit))add({zh:'回击应奏',en:'Resonant counter'},25)
  }
  function validFieldwork(s){
    const f=s.fieldwork
    if(!f||f.kind!==M.mapOf(s).fieldwork||s.campaign||s.config||s.atlas!==3)return false
    const integer=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max
    const completed=s.round-1+Number(s.side===1&&['beacons','chord','hold','signals','frozen','discord','timeout'].includes(s.reason))
    if(f.kind==='ice')return integer(f.cracks,Math.min(5,completed*2))&&(f.cracks===5)===(s.reason==='frozen')
    if(f.kind==='duet')return integer(f.discord,Math.min(3,completed))&&(f.discord===3)===(s.reason==='discord')&&
      integer(f.notes,3)&&Number(finishedNote(s,1))+Number(finishedNote(s,2))===s.resonance&&
      integer(f.last,s.round)&&f.last>=s.resonance&&(f.last===0)===(f.notes===0)
    return Array.isArray(f.fuel)&&f.fuel.length===3&&f.fuel.every((n,i)=>integer(n,completed?3:0)&&
      (signalRounds[i]<=completed+1?!!(s.signals&(1<<i))===(n===3):!n||held(s,M.mapOf(s).landmarks[i])))
  }
  function portYield(s,side){
    const ports=M.mapOf(s).landmarks.filter(p=>s.villages[M.villageKey(p)]===side).length
    return ports+(ports&&M.economy.has(s,side,'market')?1:0)
  }
  // All fronts settle once, after the final opponent has had a chance to
  // retake a flag. The final round counts too, before resolving the deadline.
  function frontTurn(s,events){
    const map=M.mapOf(s)
    const notify=(op,data)=>events.push({kind:'objective',side:0,op,...data})
    if(map.front==='foundry'){
      const stock=M.ecoStock(s,0)
      if(foundryReady(s)&&stock.metal>=2&&stock.stone>=3){
        stock.metal-=2
        stock.stone-=3
        s.firing++
        notify('firing',{rounds:s.firing})
      }else{
        if(foundryReady(s))notify('shortage',{})
        s.firing=0
      }
      if(s.firing===3)return ['won','foundry']
    }
    if(map.front==='trade'){
      s.trade=s.trade.map((n,i)=>n+portYield(s,i))
      notify('trade',{scores:[...s.trade]})
      if(s.trade[0]>=map.tradeGoal[0]&&M.progress(s).current>=map.required)return ['won','villages']
      if(s.trade[1]>=map.tradeGoal[1])return ['lost','blockade']
    }
    if(map.beaconTurns){
      if(s.fieldwork){
        const risk=iceRisk(s)
        if(risk.damage){
          s.fieldwork.cracks=Math.min(5,s.fieldwork.cracks+risk.damage)
          fieldReport(events,'冰裂 '+s.fieldwork.cracks+'/5','Ice cracks '+s.fieldwork.cracks+'/5')
          if(s.fieldwork.cracks===5)return ['lost','frozen']
        }else if(risk.gaps.length)fieldReport(events,'火晶石融冰','Prism melted the ice')
      }
      s.navigation=map.beacons.every(p=>held(s,p))?s.navigation+1:0
      if(s.navigation)notify('navigation',{rounds:s.navigation})
    }
    if(map.front==='watch'){
      if(s.fieldwork)for(const [j,p] of map.landmarks.entries()){
        if(s.round<signalRounds[j])s.fieldwork.fuel[j]=held(s,p)?Math.min(3,s.fieldwork.fuel[j]+stackRate(s,p)):0
      }
      const i=signalRounds.indexOf(s.round+1)
      if(i<0)return
      if(held(s,map.landmarks[i])&&(!s.fieldwork||s.fieldwork.fuel[i]===3))s.signals|=1<<i
      notify('watch',{index:i,lit:!!(s.signals&(1<<i))})
      if(signalCount(s)<i)return ['lost','signals']
    }
  }
  function chordTurn(s,events){
    if(s.resonance===undefined)return
    if(s.fieldwork){
      if(discordant(s)){
        const n=++s.fieldwork.discord
        fieldReport(events,'杂音 '+n+'/3','Discord '+n+'/3')
        if(n===3)return 'discord'
      }else if(bass(s)&&s.fieldwork.last!==s.round){
        const i=[1,2].find(i=>!finishedNote(s,i)&&present(s,M.mapOf(s).landmarks[i])&&!muted(s,i))
        if(i)playNote(s,i,events)
      }
      return
    }
    if(M.mapOf(s).landmarks.every(p=>present(s,p)))s.resonance++
    else s.resonance=0
    if(s.resonance)events.push({kind:'objective',op:'sustain',rounds:s.resonance,side:0})
  }
  function operationAfter(s,action,events){
    if(s.quest)return M.bookAfter(s,action,events)
    if(s.campaign==='tide')return M.tideAfter(s,action,events)
    if(s.fieldwork?.kind==='pyre'&&s.phase==='playing')M.mapOf(s).landmarks.forEach((p,i)=>{
      if(s.round<signalRounds[i]&&!held(s,p))s.fieldwork.fuel[i]=0
    })
    if(s.navigation&&!M.mapOf(s).beacons.every(p=>held(s,p)))s.navigation=0
    if(!special(s))return
    if(s.firing&&!foundryReady(s)){
      s.firing=0
      events.push({kind:'objective',op:'firing',rounds:0,side:0})
    }
    const {mission,landmarks}=M.mapOf(s)
    if(mission==='chord'&&!s.fieldwork&&s.resonance&&landmarks.some(p=>!present(s,p)))s.resonance=0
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
            if(M.mapOf(s).realms&&i<2){u.mp=0;u.acted=true}
            log('letter',i,u.id)
          }
          break
        case 'cipher':
          s.bells^=toggles[i]
          if(M.mapOf(s).realms)u.mp=0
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
    if(M.bookOf?.(s))return M.validBook(s)
    if(s.campaign==='tide')return M.validTide(s)
    const {mission,front,tradeGoal,beaconTurns}=M.mapOf(s)
    const end=s.side===1&&s.phase!=='playing'&&['beacons','foundry','villages','hold','timeout','blockade','signals'].includes(s.reason)
    const completed=s.round-1+Number(end)
    if(beaconTurns){
      if(!Number.isInteger(s.navigation)||s.navigation<0||s.navigation>Math.min(beaconTurns,completed)||
        s.navigation&&!M.mapOf(s).beacons.every(p=>held(s,p))||(s.navigation===beaconTurns)!==(s.reason==='beacons'))return false
    }else if(s.navigation!==undefined)return false
    if(front==='foundry'){
      if(!Number.isInteger(s.firing)||s.firing<0||s.firing>Math.min(3,completed)||s.firing&&!foundryReady(s))return false
    }else if(s.firing!==undefined)return false
    if(front==='trade'){
      if(!Array.isArray(s.trade)||s.trade.length!==2||!s.trade.every(n=>Number.isInteger(n)&&n>=0&&n<=8*completed)
          ||s.trade[0]+s.trade[1]>9*completed||s.trade[1]>tradeGoal[1]+7)return false
      const won=s.trade[0]>=tradeGoal[0]&&M.progress(s).current>=M.mapOf(s).required
      if(s.reason==='villages'&&!won||s.reason==='blockade'&&(s.trade[1]<tradeGoal[1]||won||!end)||
          s.trade[1]>=tradeGoal[1]&&!['blockade','villages'].includes(s.reason))return false
    }else if(s.trade!==undefined)return false
    if(front==='watch'){
      const checks=signalRounds.filter(n=>n<=completed+1).length
      if(!Number.isInteger(s.signals)||s.signals<0||s.signals>=1<<checks)return false
      const failed=signalCount(s)+3-checks<2
      if(failed!==(s.reason==='signals')||failed&&(!end||!signalRounds.includes(s.round+1)))return false
    }else if(s.signals!==undefined)return false
    if(mission==='courier'){
      const d=s.dispatch
      if(!d||!Number.isInteger(d.step)||d.step<0||d.step>3||
        (d.step?!s.units.some(u=>player(u)&&u.id===d.carrier):d.carrier!==0))return false
    }else if(s.dispatch!==undefined)return false
    for(const [k,type,max] of [['bells','cipher',31],['seals','eclipse',3],['resonance','chord',2]]){
      if(mission===type?(!Number.isInteger(s[k])||s[k]<0||s[k]>max):s[k]!==undefined)return false
    }
    if(mission==='foundry'&&!s.eco)return false
    if(s.resonance&&!s.fieldwork&&M.mapOf(s).landmarks.some(p=>!present(s,p)))return false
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
    if(s.quest)return !u.side&&!!M.bookOf(s).reserved?.(s,u)
    if(s.campaign==='tide')return M.tideReserved(s,u)
    const map=M.mapOf(s)
    if(u.side)return false
    if(map.sealSupply&&map.waves.some(w=>w.cut!==undefined&&w.round>s.round&&w.round<=s.round+2&&sealEnvoy(s,w.cut)===u))return true
    if(map.front==='watch'&&map.landmarks.some((p,i)=>s.round<signalRounds[i]&&!M.distance(p,u)))return true
    if(map.front==='foundry'&&s.firing&&map.landmarks.some(p=>!M.distance(p,u)))return true
    // Occupation is checked after the enemy turn. Keep a winning garrison
    // on its flag until then, but still allow it to attack without moving.
    if(map.mission==='villages'&&(s.chapter||!u.z)&&held(s,u)){
      const {current,required}=M.progress(s)
      return current>=required
    }
    return s.dispatch?.carrier===u.id||
      map.mission==='chord'&&map.landmarks.some((p,i)=>!M.distance(p,u)&&(!s.fieldwork||!i||!finishedNote(s,i)))
  }
  // Assign one patrol to each empty front before spending its movement
  // on skirmishing. All targets and equipment are read from the live map.
  function deployFront(s){
    if(s.config||s.campaign||s.atlas!==3)return
    const m=M.mapOf(s)
    const ready=u=>!u.side&&u.mp&&!u.acted&&u.type!=='leader'
    const move=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:p.z})
    const reachable=(u,p)=>M.distance(u,p)<=u.mp&&M.moves(s,u.id,true).some(v=>!M.distance(v,p))
    if(s.fieldwork?.kind==='ice'){
      if(s.round===1){
        const prism=m.loot.find(p=>p.item==='prism')
        const bearer=s.units.find(u=>ready(u)&&u.type==='coral'&&!u.gear)
        if(bearer&&s.bag.prism)return {kind:'equip',id:bearer.id,item:'prism'}
        if(bearer&&M.lootAt(s,prism)){
          const archer=s.units.find(u=>ready(u)&&u.type==='archer'&&reachable(u,prism))
          if(archer)return move(archer,prism)
        }
      }
      for(const z of [1,2]){
        if(inPlay(s,z))continue
        const gate=m.portals.find(g=>!g.a.z&&g.b.z===z)
        const choices=s.units.filter(u=>!u.z&&ready(u)).sort((a,b)=>M.distance(a,gate.a)-M.distance(b,gate.a))
        for(const u of choices){
          if(!M.distance(u,gate.a)&&M.portalAt(s,u)?.can)return {kind:'travel',id:u.id}
          if(reachable(u,gate.a))return move(u,gate.a)
        }
      }
    }
    if(s.fieldwork?.kind==='duet'&&!bass(s)){
      const p=m.landmarks[0]
      const u=s.units.find(v=>ready(v)&&!v.z&&reachable(v,p))
      if(u)return move(u,p)
    }
    if(s.fieldwork?.kind==='pyre'){
      for(const [i,p] of m.landmarks.entries()){
        if(s.round>=signalRounds[i]||held(s,p))continue
        const u=s.units.filter(ready).sort((a,b)=>M.distance(a,p)-M.distance(b,p)).find(v=>reachable(v,p))
        if(u)return move(u,p)
      }
    }
    if(m.mission==='courier'&&!s.dispatch.step&&s.round===1){
      const cloak=m.loot.find(v=>v.item==='cloak')
      const runner=s.units.find(u=>ready(u)&&u.type==='stag'&&reachable(u,m.landmarks[0]))
      if(runner?.gear==='cloak')return move(runner,m.landmarks[0])
      if(runner&&!runner.gear&&s.bag.cloak)return {kind:'equip',item:'cloak',id:runner.id}
      if(runner&&!runner.gear&&cloak&&M.lootAt?.(s,cloak)){
        const escort=s.units.find(u=>ready(u)&&u!==runner&&u.type==='thornbow'&&reachable(u,cloak))
        if(escort)return move(escort,cloak)
      }
    }
  }
  function operationAI(s){
    if(s.side||s.config)return
    if(s.quest)return M.bookOf(s).ai?.(s)
    if(s.campaign==='tide')return M.tideAI(s)
    const {mission,landmarks,beacons,economy}=M.mapOf(s)
    // Regular military orders keep the lord at the keep. After the fighting
    // ends a sole survivor must be free to finish an occupation objective.
    if(['villages','beacons','foundry'].includes(mission)&&!s.units.some(u=>u.side)){
      if(mission==='foundry'&&M.ecoCount(s,0)<M.foundryGoal(s).buildings){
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
    const needed=mission==='chord'&&s.fieldwork?2:landmarks.length
    if(mission==='chord'&&army.length<needed){
      const reinforcement=M.objectiveReinforcement(s,army.find(u=>u.type==='leader'))
      if(reinforcement)return reinforcement
    }
    const courier=s.dispatch?.carrier
    const goals=mission==='courier'?[landmarks[s.dispatch.step]]:
      mission==='cipher'?ringPlan(s.bells).map(i=>landmarks[i]):
      landmarks.filter((p,i)=>!landmarkDone(s,i)&&(mission!=='eclipse'||i!==2)&&
        !(mission==='chord'&&s.fieldwork&&present(s,p)))
    if(!goals.length)return
    // The shore takes an extra turn to reach. Commit a runner while the
    // party is still near the western lift, before filling the sky posts.
    const bass=mission==='chord'&&goals.find(p=>p.z===0)
    if(bass){
      const lift=M.mapOf(s).portals[0].b
      const travel=u=>u.z===0?M.distance(u,bass)/M.stats(u).mp:
        2+M.distance(u,lift)/M.stats(u).mp
      const runner=army.filter(u=>!operationReserved(s,u)&&(u.type!=='leader'||army.length===needed))
        .sort((a,b)=>travel(a)-travel(b))[0]
      if(runner&&!runner.acted&&runner.mp){
        const step=M.pursue(s,runner,bass)
        if(step)return step
      }
    }
    const pairs=[]
    for(const u of army){
      if(u.acted||!u.mp||courier&&u.id!==courier||!courier&&operationReserved(s,u))continue
      if(mission==='chord'&&u.type==='leader'&&army.length<needed)continue
      if(u.type==='leader'&&army.length>(mission==='chord'?needed:1)&&u.id!==courier)continue
      for(const p of goals){
        if(p===bass&&army.filter(v=>v.z===0).length>=2&&u.z!==0)continue
        if(mission==='eclipse'||mission==='cipher'){
          // Send an escort against a garrisoned seal. Reserve the rest of
          // the army for the keep and replace a lost patrol on the way.
          const candidates=army.filter(v=>v.type!=='leader'&&(v.z===p.z||!v.z))
          const gate=M.mapOf(s).portals.find(link=>link.a.z===0&&link.b.z===p.z)?.a
          const cost=v=>v.z===p.z?M.distance(v,p)/M.stats(v).mp:10+M.distance(v,gate)/M.stats(v).mp
          const count=M.mapOf(s).sealSupply&&army.length>=7?2:1
          const patrol=candidates.sort((a,b)=>cost(a)-cost(b)).slice(0,count)
          if(patrol.length&&!patrol.includes(u))continue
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
  Object.assign(M,{initOperation,operationProgress,operationAfter,validOperation,operationReserved,operationAI,landmarkDone,ringPlan,chordTurn,
    validFieldwork,iceRisk,stackRate,finishedNote,frontTactics,frontStrike,discordant,muted,deployFront,terrainPlay,
    frontTurn,signalRounds,signalCount,portYield,foundryReady,supplyArmor,sealEnvoy})
})()

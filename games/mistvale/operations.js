// Main campaign objectives. Marks are indexed in the same order as the
// numbered pennants on the board and the layer previews.
;(() => {
  'use strict'
  const M=globalThis.MV
  const text=(zh,en)=>({zh,en})
  const usedOnce=(s,p)=>!p.progress&&p.used<=1
  const positionFlag=(s,p)=>!p.used&&p.progress<=1
  const friendlyPost=s=>s.wild[s.pact.den].phase==='waiting'&&M.pactGuard(s)
  function lookout(s){
    const post=friendlyPost(s)
    return post&&s.units.some(u=>!u.side&&M.distance(u,post)===1&&tile(s,u)==='h')
  }
  function roadPrey(s){
    const post=friendlyPost(s)
    if(!post||!s.units.some(u=>!u.side&&M.distance(u,post)<=2&&tile(s,u)==='h'&&
      (M.formation(u)==='armor'||u.type==='miner')&&M.neighbors(u.x,u.y,u.z).some(p=>tile(s,p)==='r')))return
    return s.units.filter(u=>u.side&&tile(s,u)==='r'&&M.inReach(s,post,u)&&(!s.fog||M.explored(s,u)))
      .sort((a,b)=>M.distance(a,post)-M.distance(b,post)||a.id-b.id)[0]
  }
  function shorted(s){
    const post=friendlyPost(s)
    return post&&M.mapOf(s).landmarks.slice(0,2).some(v=>held(s,v))&&
      s.units.some(u=>!u.side&&M.distance(u,post)===1&&M.stats(u).attacks.some(a=>a.magic))
  }
  function relay(s){
    const post=friendlyPost(s)
    return post&&s.units.some(u=>!u.side&&M.distance(u,post)===1&&tile(s,u)==='f')
  }
  Object.assign(M.pactPlans??={},{
    dawn2:{
      valid:positionFlag,
      type:'capwarden',stationary:true,title:text('菌丝听桥','Listening roots'),
      task:text('让红伞菇人友善驻村，派一人站在紧邻村子的高地听桥。','Leave the warden friendly at its village. Post a spotter on the adjoining hill.'),
      reward:text('哨兵在位时，我军从林地或高地远射桥上敌人，伤害 +40%，命中 +12。','While watched, ranged shots from forest or hills against enemies on bridges gain 40% damage and 12 accuracy.'),
      status:s=>lookout(s)?text('两桥已标定','Both bridges marked'):text('等待山岗哨兵','Awaiting a lookout'),
      after(s,p,action,events){
        const active=Number(!!lookout(s))
        if(active&&!p.progress)M.pactReport(events,'菌丝传回蹄声，林地与高地射手可压制两桥。','Hoofbeats in the roots. Forest and hill archers cover both bridges.')
        p.progress=active
      },
      tactics({s,unit,target,distance,from,to},add){
        if(!unit.side&&target.side===1&&distance>=2&&['f','h'].includes(from)&&to==='b'&&lookout(s)){
          const label=text('菌丝听桥','Listening roots')
          add(label,40)
          add(label,12,'accuracy')
        }
      }
    },
    dawn3:{
      valid:(s,p)=>!p.used&&!p.progress,
      type:'emberlizard',stationary:true,title:text('石上诱饵','Bait on the ridge'),
      task:text('留赤焰蜥友善驻守。让重甲单位或矿道探路者站上距它两格内、紧挨道路的高地，诱敌走南路。','Leave the skink friendly. Put an armored unit or miner on a roadside hill within two hexes of it. Lure foes onto the southern road.'),
      reward:text('我方收兵时，赤焰蜥攻击射程内最近的可见道路敌军。小心敌人反击伤到它。','At the end of your moves the skink attacks the nearest visible enemy in reach on a road. It can take counterattacks.'),
      target:roadPrey,
      status:s=>{
        const foe=roadPrey(s)
        return foe?text('已锁定 '+M.stats(foe).name.zh,'Marked · '+M.stats(foe).name.en):text('等待敌军入伏','No road target yet')
      },
      onEnd(s,p,events){
        if(roadPrey(s))M.pactReport(events,'山脊上的诱饵奏效，赤焰蜥伏击道路。','The ridge decoy drew a road ambush.')
      }
    },
    dawn6:{
      valid:(s,p)=>usedOnce(s,p)&&(!p.used||!!p.ally),
      type:'slagboar',title:text('旧坑回炉','Reclaim the slag'),
      task:text('收服熔甲豚，让它驻守任一矿村。铸炉仍须满足主城、建筑和双矿要求。','Recruit the slag boar and station it in a mine village. Keep the capital, buildings and two mines ready.'),
      reward:text('轮末缺料时，它能从矿渣补足当轮所缺的金属和石料，保住炉火。只救急一次。','Once, at settlement, it recovers exactly the missing metal and stone from slag to keep the furnace lit.'),
      status:(s,p)=>p.used?text('矿渣已耗尽','Slag spent'):!M.pactUnit(s)?text('熔甲豚已阵亡','Boar lost'):!p.ally?text('需先收服','Recruit first'):
        boarOnSite(s)?text('可应急一次','Reserve ready'):text('等待进驻矿村','Garrison a mine'),
      onRound(s,p,events){
        if(p.used||!boarOnSite(s)||!foundryReady(s))return
        const stock=M.ecoStock(s,0)
        if(stock.metal>=2&&stock.stone>=3)return
        stock.metal=Math.max(2,stock.metal)
        stock.stone=Math.max(3,stock.stone)
        p.used=1
        M.pactReport(events,'熔甲豚回收矿渣，本轮供料补足。','The boar recovered the shortfall from the slag.')
      }
    },
    dawn7:{
      valid:usedOnce,
      type:'duneserpent',stationary:true,title:text('隔苇吹铃','A note through reeds'),
      task:text('让金蛇友善驻守。集齐至少一片藏宝图后，让携带火晶石的队伍停在金蛇相邻的道路上。','Leave the cobra friendly. With at least one map piece, move a fire prism bearer onto a road beside it.'),
      reward:text('若最短解仍须敲③，金蛇替你敲一次，翻转②③④。可绕过泥铃的重甲守军。','If a shortest solution calls for bell 3, the cobra rings it once, flipping 2, 3 and 4. Bypass the armored sentry.'),
      status:(s,p)=>p.used?text('已代敲泥铃','Mud bell rung'):!ringPlan(s.bells).includes(2)?text('当前无需敲③','No need for bell 3'):
        M.fragments(s)?text('等待火晶石','Bring the prism'):text('尚缺一片藏宝图','Find a map piece'),
      after(s,p,a,events){
        if(s.side||p.used||a.kind!=='move'||!M.fragments(s)||!ringPlan(s.bells).includes(2))return
        const post=friendlyPost(s),u=s.units.find(u=>u.id===a.id)
        if(!post||u?.gear!=='prism'||M.distance(post,u)!==1||tile(s,u)!=='r')return
        s.bells^=toggles[2]
        p.used=1
        u.mp=0
        M.pactReport(events,'金蛇隔苇代敲③，②③④同步翻转。','The cobra rang bell 3. Bells 2, 3 and 4 flipped.')
      }
    },
    dawn10:{
      valid:positionFlag,
      type:'prismguard',stationary:true,title:text('晶脉短路','Short the vein'),
      task:text('夺下一座地表绞盘村，让有魔法普攻的友军紧邻友善驻守的地下晶岩巨像。','Take one surface winch. Keep a unit with a magical basic attack beside the friendly crystal guardian below.'),
      reward:text('在位期间，第二座绞盘无法向统领输送护甲。敌军仍会从那边增援。','While linked, the other winch no longer supplies armor. Enemy reinforcements still arrive.'),
      status:s=>shorted(s)?text('护甲通路已断','Armor supply cut'):text('需绞盘与地下施法者','Needs winch and caster'),
      after(s,p,a,events){
        const linked=Number(!!shorted(s))
        if(linked&&!p.progress)M.pactReport(events,'晶脉短路，统领失去绞盘护甲。','The crystal vein shorted. Winch armor is offline.')
        p.progress=linked
      }
    },
    dawn11:{
      valid:usedOnce,
      type:'briarhart',stationary:true,title:text('鹿径运柴','Hartwood trail'),
      task:text('前三轮派人走入荆冠鹿相邻的林地，让它友善驻守。另派一队夺下西哨。','In the first three rounds occupy a forest beside the friendly hart. Send another team to take the west tower.'),
      reward:text('轮末两处都在位，鹿群可一次补运两捆柴到西哨。失旗仍会清空柴堆。','Once, at round end, deliver two extra bundles to the west tower if both positions hold. Losing the flag clears the pile.'),
      status:(s,p)=>p.used?text('已送柴','Delivered'):s.round>=4?text('西哨已结算','West deadline passed'):
        relay(s)?text('鹿径已通','Trail open'):text('等待林中向导','Awaiting a forest guide'),
      onRound(s,p,events){
        if(p.used||s.round>=4||!s.fieldwork||!relay(s))return
        const west=M.mapOf(s).landmarks[0]
        if(!held(s,west)||s.fieldwork.fuel[0]+stackRate(s,west)>=3)return
        s.fieldwork.fuel[0]=Math.min(3,s.fieldwork.fuel[0]+2)
        p.used=1
        M.pactReport(events,'荆冠鹿穿林送柴，西哨赶上了点火时间。','The herd delivered firewood in time for the west signal.')
      }
    }
  })
  function boarOnSite(s){
    const u=s.pact.ally&&M.pactUnit(s)
    return u&&M.mapOf(s).landmarks.some(p=>!M.distance(p,u))
  }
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
    if(map.winches&&s.pact&&shorted(s))return 0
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
    if(m.front==='foundry'&&s.round===1&&s.eco){
      // The east pit has a garrison. Secure the near mines and the stone
      // that pays for each casting before the two patrols start fighting.
      const [north,south]=m.landmarks
      const miner=s.units.find(u=>ready(u)&&u.type==='miner')
      if(!held(s,north)&&miner&&reachable(miner,north)){
        const purse=m.loot.find(p=>p.item==='purse')
        if(purse&&M.lootAt?.(s,purse)&&M.distance(miner,purse)+M.distance(purse,north)<=miner.mp&&reachable(miner,purse))
          return move(miner,purse)
        return move(miner,north)
      }
      const smith=s.units.find(u=>ready(u)&&u.type==='smith')
      if(smith){
        const stone=M.ecoMarkers(s).find(p=>p.kind==='node'&&p.type==='stone'&&p.side!==0&&reachable(smith,p))
        if(stone)return move(smith,stone)
      }
      const rider=s.units.find(u=>ready(u)&&u.type==='rider'&&reachable(u,south))
      if(rider&&!held(s,south))return move(rider,south)
    }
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
    if(m.mission==='courier'&&s.round===1&&s.dispatch.step===1){
      // With a slow veteran column covering the rear, put a mounted archer
      // ahead of the courier at the village below Hill Post.
      if(s.units.some(v=>!v.side&&v.type!=='leader'&&M.stats(v).mp<=4)){
        const scout=s.units.find(u=>ready(u)&&u.type==='briarbow'&&u.id!==s.dispatch.carrier)
        const post=scout&&M.moves(s,scout.id,true).find(p=>m.tiles[p.y][p.x]==='v'&&!held(s,p)&&
          M.distance(p,m.landmarks[1])<=M.distance(p,m.landmarks[0]))
        if(post)return move(scout,post)
      }
    }
    if(m.mission==='courier'&&!s.dispatch.step&&s.round===1){
      const cloak=m.loot.find(v=>v.item==='cloak')
      const runner=s.units.find(u=>ready(u)&&u.type==='stag'&&reachable(u,m.landmarks[0]))
      if(runner?.gear==='cloak')return move(runner,m.landmarks[0])
      if(runner&&!runner.gear&&s.bag.cloak)return {kind:'equip',item:'cloak',id:runner.id}
      if(runner&&!runner.gear&&cloak&&M.lootAt?.(s,cloak)){
        const escort=s.units.find(u=>ready(u)&&u!==runner&&['thornbow','briarbow'].includes(u.type)&&reachable(u,cloak))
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

// Summaries, encounter feedback and waypoints for the twelve main chapters.
;(() => {
  'use strict'
  const M=globalThis.MV
  function lights(s){
    return '<span class="bell-strand">'+M.mapOf(s).landmarks.map((_,i)=>
      '<i class="'+(M.landmarkDone(s,i)?'lit':'')+'">'+(i+1)+'</i>').join('')+'</span>'
  }
  function fieldHint(s,i,T){
    const f=s.fieldwork
    const p=M.mapOf(s).landmarks[i]
    if(f.kind==='ice'){
      const {gaps,prism}=M.iceRisk(s)
      if(!i)return prism?T('火晶石护航 −1','Prism escort −1'):T('水上火晶石可减冰裂','Prism on water prevents one crack')
      return gaps.includes(i)?T('空防 · 冰裂 +1','Exposed · +1 crack'):T('本层安全','Secured')
    }
    if(f.kind==='duet'){
      if(!i)return M.discordant(s)?T('敌军干扰 · 杂音 +1','Exposed · +1 discord'):
        M.landmarkDone(s,i)?T('可应奏','Bass ready'):T('缺琴师','Bass vacant')
      if(M.finishedNote(s,i))return T('已记下，可撤离','Banked · free to leave')
      if(f.last===s.round)return T('下轮再奏','Wait one round')
      if(M.muted(s,i))return T('受压 · 清敌或诱敌反击','Contested · clear or counter')
      return s.units.some(u=>!u.side&&!M.distance(p,u))?T('已就座','In place'):T('驻守或反击','Occupy or counter')
    }
    return T('备柴 ','Fuel ')+f.fuel[i]+'/3'+(s.round<M.signalRounds[i]&&f.fuel[i]<3?
      T(' · 轮末 +',' · End +')+Math.min(3-f.fuel[i],M.stackRate(s,p)):'')
  }
  function routeSummary({s,T,L}){
    if(s.campaign==='tide')return M.tideSummary(s,T,L)
    const map=M.mapOf(s)
    const {current,required}=M.progress(s)
    const progress='<b>'+current+'/'+required+'</b>'
    if(s.quest)return `<span class="objective-stack"><strong>${L(map.motif)} ${progress}</strong><small>${M.bookOf(s).summary(s,T,L)}</small></span>`
    const total=map.landmarks.filter((p,i)=>M.landmarkDone(s,i)).length
    let label,detail
    if(map.front==='trade'){
      const scores=s.trade.map((n,i)=>n+'/'+map.tradeGoal[i]+' (+'+M.portYield(s,i)+')')
      return `<span class="objective-stack"><strong>${T('控制港口 ','Ports ')}${progress}</strong><small>${T('贸易 ','Trade ')}${scores[0]} · ${T('敌 ','Rival ')}${scores[1]}</small></span>`
    }
    switch(map.mission){
      case 'commander':
        label=T('击败暗影统领','Defeat the enemy lord')
        detail=L(map.landmarks.at(-1).name)
        if(map.winches)detail=T('绞盘 ','Winches ')+Number(total)+'/2 · '+T('统领防护 ','Lord armor ')+M.supplyArmor(s)+'%'
        break
      case 'hold':{
        label=T('守住主堡 ','Defend the keep ')+progress
        const next=map.waves.find(w=>w.round>s.round)
        if(next?.requires!==undefined)detail=T('驰援 · ','Relief · ')+L(map.landmarks[next.requires].name)
        else detail=next?T('敌军来袭 · 第 '+next.round+' 回合','Enemy wave · round '+next.round):T('敌军入堡即败','Keep all enemies out')
        if(map.front==='watch'){
          const i=M.signalRounds.findIndex(n=>s.round<n)
          detail=T('信号 ','Signals ')+M.signalCount(s)+'/2 · '+(i<0?T('坚守主堡','Hold keep'):T('第'+M.signalRounds[i]+'回合 ','Turn '+M.signalRounds[i]+' ')+L(map.landmarks[i].name))
          if(s.fieldwork&&i>=0)detail=T('信号 ','Signals ')+M.signalCount(s)+'/2 · '+L(map.landmarks[i].name)+T(' · 柴 ',' · Fuel ')+s.fieldwork.fuel[i]+'/3'
        }
        break
      }
      case 'courier':
        label=T('递送水令 ','Deliver the letter ')+progress
        detail=map.landmarks[current]?L(map.landmarks[current].name):T('已送达','Delivered')
        break
      case 'foundry':{
        const {capital,buildings}=M.foundryGoal(s)
        label=map.front?T('连续铸造 ','Casting streak ')+progress:T('重建铸城','Rebuild the foundry')
        detail=T('主城 ','City ')+M.capitalLevel(s)+'/'+capital+' · '+T('建筑 ','Sites ')+M.ecoCount(s,0)+'/'+buildings+' · '+T('矿村 ','Mines ')+total+'/2'
        break
      }
      case 'cipher':
        label=T('点亮五铃 ','Light all bells ')+progress
        detail=lights(s)
        break
      case 'chord':
        if(s.fieldwork){
          label=T('隔空对奏 ','Responses ')+progress+' · '+T('杂音 ','Discord ')+s.fieldwork.discord+'/3'
          detail=fieldHint(s,0,T)+' · '+[1,2].map(i=>['②','③'][i-1]+(M.finishedNote(s,i)?'✓':'○')).join(' ')
          break
        }
        label=T('驻守琴座 ','Pads held ')+'<b>'+total+'/3</b>'
        detail=T('连续守过敌方回合 ','Consecutive holds ')+progress
        break
      case 'beacons':
      case 'villages':
        label=(map.mission==='beacons'?T('控制灯村 ','Beacons '):T('控制港口 ','Ports '))+progress
        detail=map.beaconTurns?T('连续引航 ','Signal streak ')+s.navigation+'/'+map.beaconTurns:T('守到敌方回合结束','Hold through the enemy turn')
        if(s.fieldwork)detail=T('引航 ','Signal ')+s.navigation+'/2 · '+T('冰裂 ','Cracks ')+s.fieldwork.cracks+'/5 (+'+M.iceRisk(s).damage+')'
        break
      case 'eclipse':
        label=T('开启双印，击败统领','Seals and commander')
        detail=T('双印 ','Seals ')+(current-Number(M.landmarkDone(s,2)))+'/2 · '+(M.landmarkDone(s,2)?T('统领已败','Lord defeated'):map.sealSupply?T('统领防护 ','Lord armor ')+M.supplyArmor(s)+'%':T('统领在位','Lord alive'))
        break
    }
    return `<span class="objective-stack"><strong>${label}</strong><small>${detail}</small></span>`
  }
  function waypoints(ui){
    const {s,T,L,btn,icon}=ui
    const m=M.mapOf(s)
    if(!m.landmarks?.length)return ''
    const carrier=s.units.find(u=>u.id===s.dispatch?.carrier)
    const row=(p,i)=>{
      const done=M.landmarkDone(s,i)
      const floor=T(['地表','地下','天空'],['Surface','Depths','Sky'])[p.z]
      let hint=floor+' · '+(p.x+1)+', '+(p.y+1)
      if(s.quest){
        const status=M.bookOf(s).hint(s,i,T,L)
        if(status)hint+=' · '+status
      }
      if(s.campaign==='tide'){
        const status=M.tideHint(s,i,T,L)
        if(status)hint+=' · '+status
      }
      if(m.mission==='cipher')hint+=' · '+T('翻转 ','Flip ')+[i,i+1,i+2].filter(k=>k>=1&&k<=5).join(' / ')
      if(m.mission==='courier'&&s.dispatch.step===i)hint+=' · '+T('下一站','Next')
      if(s.fieldwork)hint+=' · '+fieldHint(s,i,T)
      const waves=m.waves?.filter(w=>w.cut===i&&w.round>s.round)
      if(m.sealSupply&&waves?.length&&M.landmarkDone(s,2))hint+=T(' · 征召已停',' · No more waves')
      else if(waves?.length){
        // A light stored this round protects the next dawn only. A linked
        // receiver also blocks all later ambushes on that shore.
        const cut=s.campaign==='tide'&&s.chapter===9?M.landmarkDone(s,i+2):done
        const turned=m.sealSupply&&M.sealEnvoy(s,i)
        hint+=' · '+(turned?T('我方援军 ','Allied waves '):cut?T('截断援军 ','Waves cut '):T('敌援 ','Waves '))+waves.map(w=>w.round).join('/')
      }
      if(m.front==='watch'){
        const round=M.signalRounds[i]
          if(!s.fieldwork)hint+=' · '+T('第 '+round+' 回合','Turn '+round)
        if(s.round>=round||s.reason==='signals'&&s.round+1===round)hint+=s.signals&(1<<i)?T(' 已点燃',' Lit'):T(' 已错过',' Missed')
      }
      return btn('pin:'+i,`<i>${i+1}</i><span>${L(p.name)}<small>${hint}</small></span>${icon(done?'check':'target')}`,'route-pin'+(done?' checked':''))
    }
    return `<section class="route-panel">
      <h3>${icon('flag')}${L(m.motif)}</h3>
      ${routeSummary(ui)}
      ${s.campaign==='tide'?M.tideTrack(ui):''}
      ${s.quest?M.bookTrack(ui):''}
      ${s.fieldwork?'<p>'+T('选中部队后，金色移动格标出能护航、应奏或伏击的位置。','Gold move outlines mark opportunities to escort, answer or ambush with the selected unit.')+'</p>':''}
      ${s.campaign==='tide'&&s.chapter===9?'<p>'+T('退潮时，橙色移动格预警镜灼。先去遮镜，再看哪些格子已经安全。','Orange move outlines warn of burns at low tide. Cover a lens to open a safe path.')+'</p>':''}
      ${m.front==='foundry'?`<p>${T('每次消耗 3 石料和 2 金属，现有 ','Each pour uses 3 stone and 2 metal. In stock ')}${M.ecoStock(s,0).stone} / ${M.ecoStock(s,0).metal}</p>`:''}
      ${carrier?btn('dispatch',icon('target')+T('定位信使 · ','Locate courier · ')+L(M.stats(carrier).name)):''}
      <div class="route-grid">${m.landmarks.map(row).join('')}</div>
      <p>${L(m.tip)}</p></section>`
  }
  function routeEvent(s,e,T,L){
    if(e.op==='tide'||e.op==='book'||e.op==='front'||e.op==='pact')return L(e.message)
    if(e.op==='intercept')return L(M.mapOf(s).landmarks[e.index].name)+T(' · 截断敌援',' · Reinforcements cut off')
    if(e.op==='defect')return L(M.mapOf(s).landmarks[e.index].name)+(e.count?T(' · 倒戈加入我军 ',' · Defectors ')+e.count:T(' · 增援格被占',' · No space for defectors'))
    if(e.op==='firing')return e.rounds?T('连续铸造 ','Casting streak ')+e.rounds+'/3':T('矿村或工坊失守，铸造中断','Casting interrupted. Mine or workshop lost.')
    if(e.op==='trade')return T('港口贸易 · 我方 ','Trade · Own ')+e.scores[0]+'/'+M.mapOf(s).tradeGoal[0]+' · '+T('敌方 ','Enemy ')+e.scores[1]+'/'+M.mapOf(s).tradeGoal[1]
    if(e.op==='shortage')return T('铸造中断，每轮须留 3 石料和 2 金属。','Casting halted. Reserve 3 stone and 2 metal per turn.')
    if(e.op==='navigation')return T('连续引航 ','Signal streak ')+e.rounds+'/'+M.mapOf(s).beaconTurns
    if(e.op==='watch')return L(M.mapOf(s).landmarks[e.index].name)+(e.lit?T(' · 已点燃',' · Lit'):T(' · 错过信号',' · Signal missed'))
    if(e.op==='sustain')return T('合奏持续 ','Chord sustained ')+e.rounds+'/2'
    if(e.op==='lost')return T('信使倒下，请回枫林驿重领水令。','Courier lost. Return to Maple Post to collect the letter.')
    const mark=M.mapOf(s).landmarks[e.index]
    const label=T({letter:['领取水令','水令盖印','水令送达'][e.index],seal:'印台开启',bell:'铃灯翻转',note:'琴座已就位'},
      {letter:['Letter collected','Letter stamped','Letter delivered'][e.index],seal:'Seal opened',bell:'Bells flipped',note:'Pedestal occupied'})[e.op]
    return label+' · '+L(mark.name)
  }
  Object.assign(M,{routeSummary,waypoints,routeEvent,fieldHint})
})()

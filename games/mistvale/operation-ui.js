// Summaries, encounter feedback and waypoints for the twelve main chapters.
;(() => {
  'use strict'
  const M=globalThis.MV
  function lights(s){
    return '<span class="bell-strand">'+M.mapOf(s).landmarks.map((_,i)=>
      '<i class="'+(M.landmarkDone(s,i)?'lit':'')+'">'+(i+1)+'</i>').join('')+'</span>'
  }
  function routeSummary({s,T,L}){
    const map=M.mapOf(s)
    const {current,required}=M.progress(s)
    const progress='<b>'+current+'/'+required+'</b>'
    const total=map.landmarks.filter((p,i)=>M.landmarkDone(s,i)).length
    let label,detail
    switch(map.mission){
      case 'commander':
        label=T('击败暗影统领','Defeat the enemy lord')
        detail=L(map.landmarks.at(-1).name)
        break
      case 'hold':{
        label=T('守住主堡 ','Defend the keep ')+progress
        const next=map.waves.find(w=>w.round>s.round)
        if(next?.requires!==undefined)detail=T('驰援 · ','Relief · ')+L(map.landmarks[next.requires].name)
        else detail=next?T('敌军来袭 · 第 '+next.round+' 回合','Enemy wave · round '+next.round):T('敌军入堡即败','Keep all enemies out')
        break
      }
      case 'courier':
        label=T('递送水令 ','Deliver the letter ')+progress
        detail=map.landmarks[current]?L(map.landmarks[current].name):T('已送达','Delivered')
        break
      case 'foundry':
        label=T('重建铸城','Rebuild the foundry')
        detail=T('主城 ','City ')+M.capitalLevel(s)+'/3 · '+T('建筑 ','Sites ')+M.ecoCount(s,0)+'/3 · '+T('村 ','Mines ')+total+'/2'
        break
      case 'cipher':
        label=T('点亮五铃 ','Light all bells ')+progress
        detail=lights(s)
        break
      case 'chord':
        label=T('驻守琴座 ','Pads held ')+'<b>'+total+'/3</b>'
        detail=T('连续守过敌方回合 ','Consecutive holds ')+progress
        break
      case 'beacons':
      case 'villages':
        label=(map.mission==='beacons'?T('控制灯村 ','Beacons '):T('控制港口 ','Ports '))+progress
        detail=T('守到敌方回合结束','Hold through the enemy turn')
        break
      case 'eclipse':
        label=T('开启双印，击败统领','Seals and commander')
        detail=T('双印 ','Seals ')+(current-Number(M.landmarkDone(s,2)))+'/2 · '+(M.landmarkDone(s,2)?T('统领已败','Lord defeated'):T('统领在位','Lord alive'))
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
      if(m.mission==='cipher')hint+=' · '+T('翻转 ','Flip ')+[i,i+1,i+2].filter(k=>k>=1&&k<=5).join(' / ')
      if(m.mission==='courier'&&s.dispatch.step===i)hint+=' · '+T('下一站','Next')
      return btn('pin:'+i,`<i>${i+1}</i><span>${L(p.name)}<small>${hint}</small></span>${icon(done?'check':'target')}`,'route-pin'+(done?' checked':''))
    }
    return `<section class="route-panel">
      <h3>${icon('flag')}${L(m.motif)}</h3>
      ${routeSummary(ui)}
      ${carrier?btn('dispatch',icon('target')+T('定位信使 · ','Locate courier · ')+L(M.stats(carrier).name)):''}
      <div class="route-grid">${m.landmarks.map(row).join('')}</div>
      <p>${L(m.tip)}</p></section>`
  }
  function routeEvent(s,e,T,L){
    if(e.op==='sustain')return T('合奏持续 ','Chord sustained ')+e.rounds+'/2'
    if(e.op==='lost')return T('信使倒下，请回枫林驿重领水令。','Courier lost. Return to Maple Post to collect the letter.')
    const mark=M.mapOf(s).landmarks[e.index]
    const label=T({letter:['领取水令','水令盖印','水令送达'][e.index],seal:'印台开启',bell:'铃灯翻转',note:'琴座已就位'},
      {letter:['Letter collected','Letter stamped','Letter delivered'][e.index],seal:'Seal opened',bell:'Bells flipped',note:'Pedestal occupied'})[e.op]
    return label+' · '+L(mark.name)
  }
  Object.assign(M,{routeSummary,waypoints,routeEvent})
})()

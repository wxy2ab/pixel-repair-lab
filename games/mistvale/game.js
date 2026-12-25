// Standalone campaign controller. No network or module loader required.
;(() => {
  'use strict'
  const M=globalThis.MV, $=selector=>document.querySelector(selector)
  const {icon,portrait,stats,chapters}=M
  const station=window.frameElement?.hasAttribute('data-mistvale')?{}:null
  const params=new URLSearchParams(location.search)
  const level=station?Number(params.get('level')):0
  const levelKey=n=>'mistvale:station:v1:'+n
  const key=level?levelKey(level):'mistvale:campaign:v1'
  const freeKey='mistvale:skirmish:v1'
  const tideKey='mistvale:tide:v1'
  const tideFreeKey='mistvale:tide:skirmish:v1'
  const voyageKey='mistvale:expedition:v1'
  const bookKey='mistvale:stories:v1'
  const rivalKey='mistvale:rival:v1'
  const prefs=station?'mistvale:station:prefs':'mistvale:prefs'
  const dialog=$('#modal')
  let lang='zh', fast=false, stored=true
  let s, initial, selected, undo, recruit, busy=false, first=true, hovered
  let attackChoice, escort, page='', timer, slot=key, mainSlot=key, campaignSave, trialSave
  let voyageSave, pilot='', quiet=false, style='balanced', focus=0, history=[]
  let bookSave, choice, cast='',heroMode='assist'
  let tideSave, tideTrialSave
  // The match of 对手模式 that is on the board, or null in every other mode. It carries out all commands itself.
  let rival=null, rivalSave, swift=false, resting=false
  const chronicles=new Map()
  const bookSlot=(id,trial=false)=>'mistvale:'+id+(trial?':skirmish':'')+':v1'
  let superPilot=false, villageTaps=0, goldTaps=0
  const largeMapTrial=11
  // Use release order. Both 1372 and 1362 predate 1310 (V13.10).
  const largeMapModels=[1312,1311,1310,139,138,1372,137,1362,136,135,134,133,132,131,13,12,largeMapTrial]
  const autoStage=M.v1313Model?.weights?.stage
  const autoVersion=Number.isSafeInteger(autoStage)&&autoStage>=0?(autoStage?'#'+autoStage:'V13.12'):''
  if(autoVersion)largeMapModels.unshift(1313)
  const largeMapControllers=[...largeMapModels,10,9,8,7,5]
  const controllerName=v=>v===1372?'v137b':v===1362?'v136b':v===12?'v12d':'v'+v
  const largeMapEnabled=()=>largeMapModels.includes(M.qTrial)
  const commanderActive=()=>pilot&&superPilot&&!focus&&style==='balanced'&&heroMode==='assist'
  const rematches=M.mistvaleRematches()
  let previousTrial
  // Keep plans private as each accepted order replaces the live board.
  // Include any older controller acting as the selected model's fallback.
  function carryLargeMap(before,after=null){
    const first=largeMapModels.indexOf(M.qTrial)
    if(first<0)return
    for(let i=first;i<largeMapModels.length;i++)M[controllerName(largeMapModels[i])+'Carry']?.(before,after)
  }
  function leaveLargeMap(){
    carryLargeMap(s)
    // Restore only an override made by this switch, never another active trial.
    if(previousTrial!==undefined&&largeMapEnabled())M.qTrial=previousTrial
    previousTrial=undefined
  }
  const pilotOptions=()=>({style,focus,heroMode,...(superPilot?{super:true}:{})})
  const T=(zh,en)=>lang==='zh'?zh:en
  const pilotName=()=>superPilot?T('超级AI托管','Super Autoplay'):T('AI 托管','Autoplay')
  const L=obj=>obj[lang]
  const num=n=>T('第'+['一','二','三','四','五','六','七','八','九','十','十一','十二'][n]+'章',`Chapter ${n+1}`)
  const wave='<svg class="ic wave" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 16c6-1 6-12 14-12 3 0 5 2 5 5-3-3-7-1-7 2 0 4 5 6 8 4M2 20q3 1 5-1t5 0 5 0q2 2 5 0"/></svg>'
  const times=()=>T(['黎明','白昼','黄昏','夜晚'],['Dawn','Day','Dusk','Night'])
  const terrain=()=>T({'.':'草地',r:'道路',v:'村庄',f:'森林',h:'山丘',m:'险峰',w:'浅水',b:'石桥',c:'城墙',k:'主堡'},
    {'.':'Grass',r:'Road',v:'Village',f:'Forest',h:'Hills',m:'Peak',w:'Ford',b:'Bridge',c:'Rampart',k:'Keep'})
  const get=id=>s.units.find(u=>u.id===id)
  // In a match that asks for every unit, an army fights on after its lord has fallen.
  const fightsOn=()=>!!rival&&s.config.victory==='eliminate'
  const lord=()=>s.units.find(u=>!u.side&&u.type==='leader')??(rival?s.units.find(ally):undefined)
  const active=()=>s.phase==='playing'&&!s.side&&!busy
  const ally=u=>u&&!u.side
  const map=()=>M.mapOf(s)
  const known=p=>M.explored(s,p)
  const tempo=()=>rival&&swift?T('跳过','Off'):fast?'3.5×':'1×'
  const difficultyName=()=>rival?M.rivalLevel(T,rival.level):M.difficultyNames(T)[M.difficultyOf(s)]
  const episode=()=>s.config?.book?.chapters[s.chapter]
  const tide=()=>s.campaign==='tide'
  const tideTitle=()=>T('逆潮十二夜','Twelve Nights Against the Tide')
  const book=()=>M.bookOf(s)
  const campaignMaps=()=>book()?.chapters??(tide()?M.tideChapters:chapters)
  const free=()=>slot===freeKey||slot===tideFreeKey||!!book()&&slot===bookSlot(s.campaign,true)
  const beginChapter=(...args)=>book()?M.startBook(s.campaign,...args):(tide()?M.startTide:M.startClassic)(...args)
  const length=()=>s.config?.length??campaignMaps().length
  const army=side=>book()?(side?T('敌军','Rivals'):L(M.clans[book().race].name)):
    tide()?(side?T('黑旗叛军','Black Flag rebels'):T('潮汐海族','Tidekin')):
    !side&&M.duskExpedition(s)?L(M.clans[1].name):L(M.armyNames[side])
  const goals=()=>M.objectives(s).map(g=>{
    const label=g.kind==='mission'?L(M.missionKind[map().quest.kind]):T({leaders:'击败领主',eliminate:'全歼敌军',city:'掌控建筑',project:'工程',puzzle:'机关',orbits:'星盘'},
      {leaders:'Lords',eliminate:'Eliminated',city:'Buildings',project:'Project',puzzle:'Shrines',orbits:'Astral lock'})[g.kind]
    return `<span class="${g.current>=g.required?'achieved':''}">${label} <b>${Math.min(g.current,g.required)}/${g.required}</b></span>`
  }).join('')
  const scene=M.scene=i=>['art/valley.png','art/forest.png','art/citadel.png'][i]
  const sceneClass=i=>i<3?'':'landscape realm'+Math.min(3,Math.floor((i-3)/2))
  const vista=()=>s.chapter<3?`<img class="vista" src="${scene(s.chapter)}" alt="">`:`<div class="vista ${sceneClass(s.chapter)}"></div>`
  const where=z=>T(['地表','地下','天空'],['Surface','Depths','Sky'])[z??0]
  const capacity=()=>map().fieldCap?`${s.units.filter(ally).length}/${map().fieldCap}`:''
  const capRule=()=>T('招募上限包括领主、英雄与老兵。收服守护者可以超编。','The limit counts the lord, heroes and veterans. Binding a guardian can exceed it.')
  const gateName=k=>T({cave:'矿道',wind:'风梯',rift:'裂隙'},{cave:'Tunnel',wind:'Wind lift',rift:'Rift'})[k]
  const gatePlace=(kind,p)=>where(p.z)+(!known(p)?' · ?':map().portals.filter(g=>g.kind===kind).length>1?' ('+(p.x+1)+','+(p.y+1)+')':'')
  const gateCost=(k,guided)=>guided?T('接力穿行 · 耗 1 点，最多保留 2 点，仍可行动','Gate relay · Spend 1, keep up to 2 and act'):
    T({cave:'消耗 1 移动点',wind:'耗尽移动，仍可攻击',rift:'结束本次行动'},
    {cave:'Costs 1 move',wind:'Spend movement, keep attack',rift:'Ends action'})[k]
  const layerName=p=>[{},T({m:'岩壁',h:'晶簇',f:'荧光菇林',w:'熔岩浅滩'},{m:'Rock wall',h:'Crystal',f:'Glowcaps',w:'Lava shoal'}),
    T({m:'云隙',h:'风环神坛',f:'彩树',w:'天池'},{m:'Void',h:'Wind shrine',f:'Sky grove',w:'Sky pool'})][p.z??0][tile(p)]||terrain()[tile(p)]
  const ready=u=>!u.acted&&(u.mp>0||M.targets(s,u.id).length>0||
    M.abilities(u).some(k=>M.skillTargets(s,u.id,k).length)||
    !u.side&&M.wildUnits(s).some(v=>M.inReach(s,u,v,stats(u).reach)&&(!M.rushed(s,u)||M.wildInfo(s,v.wild,u.id)?.tamed)))
  // Why this troop of the player cannot strike in this turn, if it is only out of breath.
  const winded=u=>M.supplyReason(s,{kind:'attack',id:u.id})
  const tile=p=>M.atLayer(s,p.z).tiles[p.y][p.x]
  const same=(p,q)=>p.x===q.x&&p.y===q.y&&(p.z??0)===(q.z??0)
  const downtime=n=>new Promise(resolve=>setTimeout(resolve,n))
  const range=a=>a.range==='melee'?(a.magic?T('近战魔法','Melee magic'):T('近战','Melee')):(a.magic?T('魔法','Magic'):T('远攻','Range'))+' '+a.reach
  const attackIcon=a=>icon(a.magic?'star':a.range==='melee'?'blade':'bow')
  const glyph=(a,k,title,cls='')=>`<button class="glyph ${cls}" data-do="${a}" aria-label="${title}" title="${title}">${icon(k)}</button>`
  const btn=(action,label,kind='',dis=false)=>`<button data-do="${action}" class="btn ${kind}" ${dis?'disabled':''}>${label}</button>`
  const team=u=>{
    const clan=M.neutralClan(u)
    const name=clan?L(clan.name):s.config&&u.side?army(u.side):L(M.clans[M.clanOf(u)].name)
    return `<button data-do="clan:${M.codexClanIndex(u)}" class="team" style="color:${M.colors[u.side]}">${name} · ${where(u.z)}</button>`
  }
  const qualityName=h=>h?.quality==null?'':L(M.heroQualities[h.quality].name)
  const unitLabel=u=>{
    const h=M.heroInfo(u)
    if(h){
      const gain=h.points?'+'+h.points+' '+T('天赋','pts'):h.nextXP?h.xp+'/'+h.nextXP+' XP':T('满级','Max')
      return `<b>${L(stats(u).name)}</b><button class="hero-link" data-quality="${h.quality??''}" data-do="academy:growth"><em>${icon('crown')}${qualityName(h)||T('英雄','Hero')}</em> <em>Lv.${h.level}</em> <span>· ${gain}</span></button>`
    }
    const rank=u.type==='leader'?u.branch?T('精锐领主','Elite lord'):T('领主','Lord'):u.branch?T('精锐','Elite'):T('初阶','Base')
    return `<b>${L(stats(u).name)}</b><small>${rank} · ${T('等级','Lv.')} ${u.branch?2:1}</small>`
  }
  const board=new M.Board(tap,hover)
  board.onLayer=()=>{if(s)exploration()}
  function tell(word,duration=2150) {
    const n=$('#notice')
    n.textContent=word
    n.classList.toggle('show',!!word)
    clearTimeout(timer)
    timer=setTimeout(()=>n.classList.remove('show'),duration)
  }

  function options(){
    try {
      const p=JSON.parse(localStorage.getItem(prefs)||'{}')
      lang=p.lang==='en'?'en':'zh'
      fast=p.fast===true; M.soundOn=p.sound!==false
      quiet=p.quiet!==false
      superPilot=p.superPilot===true
      swift=p.swift===true
      if(['manual','assist','full'].includes(p.heroMode))heroMode=p.heroMode
      board.grid=p.grid!==false
      $('#minibox').hidden=p.hideMap??(window.innerWidth<=760||window.innerHeight<=560)
    }catch{M.soundOn=true;stored=false}
    if(station)lang=params.get('lang')==='en'?'en':'zh'
  }
  function remember(){
    try{localStorage.setItem(prefs,JSON.stringify({lang,fast,quiet,heroMode,superPilot,swift,sound:M.soundOn,grid:board.grid,hideMap:$('#minibox').hidden}))}catch{stored=false}
  }
  const legible=(log,state)=>Array.isArray(log)&&log.length<=50&&log.every(e=>
    e&&Number.isInteger(e.side)&&e.side>=0&&e.side<state.gold.length&&
    Number.isInteger(e.round)&&e.round>=1&&e.round<=state.round&&
    ['zh','en'].every(l=>typeof e.text?.[l]==='string'&&e.text[l].length<=180&&!/[<>&]/.test(e.text[l])))
  function encode(base=initial,state=s,log=history){
    if(rival)return JSON.stringify({...rival.store(),log})
    return JSON.stringify({version:1,landRules:2,atlas:state.atlas??3,initial:base,state,log,...(free()?{trial:true}:{})})
  }
  function decode(text){
    if(text.length>500000) throw Error('Size')
    const data=JSON.parse(text)
    for(const state of [data.initial,data.state]){
      if(state&&!state.config&&state.chapter>0&&data.atlas===undefined&&!state.atlas)state.vintage=true
      if(state&&!state.config&&!state.vintage&&state.atlas===undefined)state.atlas=2
      if(state && state.bag===undefined&&state.taken===undefined&&state.opened===undefined&&state.chapter<3){
        M.initItems(state)
        for(const u of state.units)u.z??=0
      }
      if(state&&!state.config&&state.eco===undefined&&Number.isInteger(state.chapter)&&chapters[state.chapter])M.initEconomy(state)
      if(state?.eco)M.upgradeTown(state)
      if(state&&data.landRules===undefined)M.upgradeTravel(state)
    }
    if(data.version!==1||!M.valid(data.initial)||!M.valid(data.state)||data.initial.chapter!==data.state.chapter||
      data.initial.side!==0||data.initial.round!==1||data.initial.phase!=='playing'||data.initial.seed!==data.state.seed||data.initial.vintage!==data.state.vintage||
      data.initial.atlas!==data.state.atlas||data.initial.campaign!==data.state.campaign||
      !!data.initial.domains!==!!data.state.domains||!!data.initial.shifts!==!!data.state.shifts||
      !!data.initial.fog!==!!data.state.fog||
      data.initial.fieldwork?.kind!==data.state.fieldwork?.kind||
      data.initial.difficulty!==data.state.difficulty||data.initial.generator!==data.state.generator||
      JSON.stringify(data.initial.wards)!==JSON.stringify(data.state.wards)||
      JSON.stringify(data.initial.config)!==JSON.stringify(data.state.config)||
      JSON.stringify(data.initial.lineage)!==JSON.stringify(data.state.lineage)) throw Error('Save')
    if(level&&(data.state.config||data.state.campaign||data.state.chapter!==level-1))throw Error('Wrong chapter')
    if(!legible(data.log,data.state))data.log=[]
    return data
  }
  function save(){
    const raw=encode()
    if(rival)rivalSave=raw
    else if(slot===bookKey)bookSave=raw
    else if(slot===voyageKey)voyageSave=raw
    else if(slot===tideKey)tideSave=raw
    else if(slot===tideFreeKey)tideTrialSave=raw
    else if(book())chronicles.set(slot,raw)
    else if(slot===freeKey)trialSave=raw
    else campaignSave=raw
    try{
      localStorage.setItem(slot,raw)
      if(!level)localStorage.setItem('mistvale:mode',rival?'rival':book()?s.campaign+(free()?'-trial':''):slot===bookKey?'story':slot===voyageKey?'expedition':
        slot===tideKey?'tide':slot===tideFreeKey?'tide-trial':slot===freeKey?'trial':'campaign')
      stored=true
    }
    catch{if(stored)tell(T('浏览器禁止存储，请从菜单导出存档。','Storage blocked. Export a save from the menu.'));stored=false}
  }
  function download(){M.downloadJSON(rival?`Mistvale-Rival-${s.config.seed}-${s.round}.json`:
    `Mistvale-${book()?s.campaign+'-':tide()?'Tide-':''}${s.chapter+1}-${s.round}.json`,encode())}
  async function downloadRivals(){
    try{
      const matches=await M.keptRivals()
      M.downloadJSON(`Mistvale-Rival-${matches.length}-matches.json`,JSON.stringify({rival:1,matches}))
    }catch(e){
      console.error(e)
      tell(T('浏览器禁止读取对局记录。','The browser does not let the page read the matches.'),4000)
    }
  }
  $('#savefile').onchange=async e=>{
    const file=e.target.files[0]
    e.target.value=''
    if(!file)return
    try{
      // A match lists every command of all armies. decode() keeps the smaller limit for the other modes.
      if(file.size>3000000)throw Error()
      const text=await file.text(),match=JSON.parse(text)
      if(match?.rival)return importRival(match)
      const data=decode(text)
      if(page!=='menu')return
      const dest=level?mainSlot:data.state.config?.book?bookKey:data.state.config?voyageKey:
        M.bookOf(data.state)?bookSlot(data.state.campaign,data.trial):
        data.state.campaign==='tide'?(data.trial?tideFreeKey:tideKey):data.trial||slot===freeKey?freeKey:mainSlot
      const name=level?L(map().title):dest===bookKey?T('故事战役','Story'):dest===voyageKey?T('随机战役','Expedition'):
        M.bookOf(data.state)?L(M.bookOf(data.state).title)+(data.trial?T(' · 自由局',' · Free play'):''):
        dest===tideKey?tideTitle():dest===tideFreeKey?T('海族自由局','Tidekin free play'):
        dest===freeKey?T('自由选关','Free play'):T('雾河主线','River campaign')
      confirmBox(T('载入进度','Import save'),`${L(M.mapOf(data.state).title)} · ${T('回合','Round')} ${data.state.round}`+
        T('。确认替换「'+name+'」进度？','. Replace the '+name+' save?'),()=>{slot=dest;start(data.initial,data.state,false,data.log)})
    }catch{tell(T('存档不完整或版本不兼容。原进度已保留。','Invalid save. Current progress is intact.'));menu(T('无法载入该存档，请检查文件。','Could not read the save file.'))}
  }
  function start(base,current=structuredClone(base),intro=false,log=[],match=null){
    rematches.restart(base===initial&&s?.phase==='lost')
    leaveLargeMap()
    rival?.close()
    rival=match;resting=false
    resetTaps()
    close()
    initial=base;s=current;cast=''
    pilot='';history=log;focus=0;style='balanced';tell('')
    undo=null; recruit=null; busy=false;first=s.round===1&&!s.chapter&&!s.config&&s.phase==='playing'&&JSON.stringify(s)===JSON.stringify(initial)
    board.effects=[]; hovered=null
    $('#mission').className=sceneClass(s.chapter)
    $('#mission').style.backgroundImage=s.chapter<3?'url("'+scene(s.chapter)+'")':''
    M.styleChapter($('#mission'),map().theme?map():null,s.chapter)
    board.load(s)
    selected=lord()||s.units[0]
    board.reveal(selected)
    save();render()
    if(s.phase!=='playing')finale()
    else if(rival&&intro)M.showRivalBrief(ui(),rival,goals(),!!s.side)
    else if(s.side) box('resume',T('敌方回合','Enemy turn'),`<p>${L(map().title)} · ${T('回合','Round')} ${s.round}</p>${btn('resume',T('继续对局','Continue'),'gold')}`,true)
    else if(intro)story()
  }
  function restore(){
    options()
    let data,error
    // Leave an unreadable or newer save intact. A separate slot keeps the
    // fallback campaign playable across reloads without overwriting it.
    try{
      const raw=localStorage.getItem(key)
      if(raw) {
        try{
          data=decode(raw)
          if(data.state.campaign||data.state.config)throw Error('Wrong campaign')
        }
        catch{
          data=undefined
          slot=key+':recovery'
          const recovery=localStorage.getItem(slot)
          if(recovery)data=decode(recovery)
          else error=true
        }
      }
    }catch{error=true}
    mainSlot=slot
    campaignSave=data?JSON.stringify(data):undefined
    // A numbered game has its own save and never resumes a different game mode.
    if(!level) data=restoreOptional(data)
    if(!level&&restoreRival())return
    if(data)start(data.initial,data.state,false,data.log)
    else start(M.newGame(level?level-1:0))
    if(error||!stored)tell(T('未能读取存档。可在菜单中手动导入或导出。','Save unavailable. Import or export from the menu.'),4500)
  }
  function restoreOptional(data){
    for(const id of Object.keys(M.books))for(const trial of [false,true]){
      const target=bookSlot(id,trial)
      try{
        const raw=localStorage.getItem(target)
        if(!raw)continue
        const game=decode(raw)
        if(game.state.campaign!==id||!!game.trial!==trial)continue
        chronicles.set(target,raw)
        if(localStorage.getItem('mistvale:mode')===id+(trial?'-trial':'')){data=game;slot=target}
      }catch{ /* Preserve unreadable slots and continue loading other books. */ }
    }
    for(const [target,mode] of [[tideKey,'tide'],[tideFreeKey,'tide-trial']]){
      try{
        const raw=localStorage.getItem(target)
        if(!raw)continue
        const game=decode(raw)
        if(game.state.campaign!=='tide'||!!game.trial!==(target===tideFreeKey))continue
        if(target===tideKey)tideSave=raw
        else tideTrialSave=raw
        if(localStorage.getItem('mistvale:mode')===mode){data=game;slot=target}
      }catch{ /* An incompatible tide save cannot block the other campaigns. */ }
    }
    try{
      const raw=localStorage.getItem(freeKey)
      if(raw){
        const trial=decode(raw)
        if(trial.state.campaign||trial.state.config)throw Error('Wrong trial')
        trialSave=JSON.stringify(trial)
        if(campaignSave&&localStorage.getItem('mistvale:mode')==='trial'){data=trial;slot=freeKey}
      }
    }catch{ /* Leave an invalid optional skirmish save alone. */ }
    try{
      const raw=localStorage.getItem(voyageKey)
      if(raw){
        const journey=decode(raw)
        if(journey.state.config&&!journey.state.config.book){
          voyageSave=JSON.stringify(journey)
          if(campaignSave&&localStorage.getItem('mistvale:mode')==='expedition'){data=journey;slot=voyageKey}
        }
      }
    }catch{ /* A damaged optional expedition must not block the campaign. */ }
    try{
      const raw=localStorage.getItem(bookKey)
      if(raw){
        const book=decode(raw)
        if(book.state.config?.book){
          bookSave=JSON.stringify(book)
          if(campaignSave&&localStorage.getItem('mistvale:mode')==='story'){data=book;slot=bookKey}
        }
      }
    }catch{ /* Keep the other save slots available. */ }
    return data
  }
  function resources(){
    document.documentElement.lang=T('zh-CN','en')
    $('#brand span').innerHTML=T('雾河战记<small>MISTVALE</small>','Mistvale<small>THE RIVER WAR</small>')
    $('#brand').title=L(map().title)
    $('#board').setAttribute('aria-label',T('战场，点击部队再选择目标格','Battlefield. Select a unit then a destination.'))
    $('#mini').setAttribute('aria-label',T('缩略地图','Minimap'))
    const v=Object.values(s.villages).filter(n=>!n).length
    const stat=(k,label,value,sub='',action='')=>{
      const tag=action?'button':'div'
      return `<${tag} class="resource" ${action?'data-do="'+action+'"':''} title="${action==='daylight'?T('昼夜与地形','Time and terrain'):label}">${icon(k)}<div><small>${label}</small><strong>${value}</strong> ${sub}</div></${tag}>`
    }
    const time=M.time(s)
    $('#resources').classList.toggle('long-gold',s.gold[0]>=1000000)
    $('#resources').innerHTML=
      stat('turn',T('回合','Round'),s.round,`<span>/ ${map().limit}</span>`)+
      stat(['dawn','sun','dawn','moon'][time],T('时段','Time'),times()[time],
        s.campaign==='dusk'?`<b class="tide-phase shadow${s.echo.spent?' spent':''}">${s.echo.spent?T('已归影','Spent'):T('归影','Recall')}</b>`:
        s.campaign==='sky'?`<b class="tide-phase high">${s.round%2?T('向东 →','E →'):T('← 向西','← W')}</b>`:
        tide()?`<b class="tide-phase ${s.round%2?'low':'high'}">${s.round%2?T('退潮','Low'):T('涨潮','High')}</b>`:'','daylight')+
      `<button class="resource" data-do="gold" title="${T('金币','Gold')}">${icon('gold')}<span><small>${T('金币','Gold')}</small><strong>${s.gold[0]}</strong> <em>+${M.income(s,0)}</em></span></button>`+
      stat('home',T('村庄','Villages'),v,`<span>/ ${M.realms(map()).flatMap(z=>map().layers[z].tiles).join('').split('v').length-1}</span>`,'villages')
    const author=T('AI 编剧','AI Writer')
    const shelf=T('种族战役','Campaigns')
    $('#tools').innerHTML=(level?'':`<button class="glyph" data-do="chronicles" aria-label="${shelf}" title="${shelf}">${icon('book')}<span>${shelf}</span></button>`+
      `<button class="glyph" data-do="tide" aria-label="${tideTitle()}" title="${tideTitle()}">${wave}<span>${T('逆潮十二夜','Tidekin')}</span></button>`+
      `<button class="glyph" data-do="rival" aria-label="${T('对手模式','Rival match')}" title="${T('对手模式','Rival match')}">${icon('blade')}<span>${T('对手模式','Rivals')}</span></button>`+
      `<button class="glyph" data-do="author" aria-label="${author}" title="${author}">${icon('quill')}<span>${author}</span></button>`+
      `<button class="glyph" data-do="random" aria-label="${T('随机战役','New expedition')}" title="${T('随机战役','New expedition')}">${icon('dice')}<span>${T('随机战役','Expedition')}</span></button>`)+glyph('help','help',T('玩法指南','How to play'))+
      glyph('sound',M.soundOn?'sound':'mute',M.soundOn?T('静音','Mute'):T('开启音效','Sound on'))+
      glyph('menu','menu',T('战役菜单','Campaign menu'))
    $('#map-tools').innerHTML=glyph('in','plus',T('放大','Zoom in'))+glyph('out','minus',T('缩小','Zoom out'))+
      glyph('home','frame',T('复位视角','Reset view'))+glyph('grid','grid',T('六角格线','Hex grid'),board.grid?'on':'')+
      (map().w>=18?glyph('overview','target',T('全图 · 点击地图放大','Overview · Tap to zoom')):'')+
      glyph('map','map',T('小地图','Minimap'),$('#minibox').hidden?'':'on')
  }
  function commands(){
    const bar=$('#commandbar')
    const shortcut=(name,picture,label,count='',extra='')=>
      `<button data-do="${name}" aria-label="${label}" title="${label}">${icon(picture)}<span>${label}</span>${count!==''?'<b>'+count+'</b>':''}${extra}</button>`
    if(pilot){
      if(!bar.querySelector('[data-do=stop]'))bar.innerHTML=shortcut('stop','stop',T('接管部队','Take control'))
      return
    }
    const stock=s.eco?Object.entries(M.ecoStock(s,0)):[]
    bar.classList.toggle('large-stock',stock.some(([,v])=>v>=100))
    const goods=stock.map(([k,v])=>
      `<small title="${L(M.ecoResourceNames[k])}"><canvas width="24" height="24" data-goods="${k}"></canvas>${v}</small>`).join('')
    bar.innerHTML=(s.mission?shortcut('story','book',T('任务','Quest'),M.missionProgress(s).current+'/2'):'')+
      (s.eco?shortcut('economy','town',T('城建','Town'),'',goods):'')+
      shortcut('academy','crown',T('英雄','Heroes'))+
      (map().docks?.length||s.shifts||s.domains?shortcut('world','grid',T('地标','Sites')):'')+
      (s.puzzles?shortcut('puzzles','puzzle',T('机关','Shrines'),M.puzzleCount(s)+'/4'):'')+
      (s.commands?shortcut('orders','flag',T('军令','Orders'),s.commands[0].points):'')+
      (rival?'':shortcut('autoplay','pilot',pilotName()))
    const auto=bar.querySelector('[data-do="autoplay"]')
    if(auto){
      auto.disabled=!active()
      auto.classList.toggle('super-pilot',superPilot)
    }
    for(const c of bar.querySelectorAll('canvas'))c.getContext('2d').drawImage(M.stamp(c.dataset.goods),0,0)
  }
  function roster(){
    const allies=s.units.filter(ally)
    const list=$('#roster')
    const left=list.querySelector('.portraits')?.scrollLeft||0
    const readyCount=allies.filter(ready).length
    list.innerHTML=`<div class="section"><b>${T('我方部队','Your army')} ${capacity()}</b><small>${readyCount} / ${allies.length} ${T('可行动','ready')}</small></div>
      <div class="portraits">${allies.map(u=>{
        const h=M.heroInfo(u)
        const label=[L(stats(u).name),qualityName(h),h?'Lv.'+h.level:'',u.hp+' HP'].filter(Boolean).join(' · ')
        return `<button data-do="unit:${u.id}" title="${label}" aria-label="${label}" aria-pressed="${u===selected}" class="${ready(u)?'':'spent'}">
          ${portrait(u)}${h?`<em class="hero-badge" data-quality="${h.quality??''}">${h.level}</em>`:''}<i class="pip ${M.promotable(u)?'level':''}"></i></button>`
      }).join('')}</div>`
    const tray=list.querySelector('.portraits')
    tray.scrollLeft=left
    const current=tray.querySelector('[aria-pressed=true]')
    if(current) {
      if(current.offsetLeft<left)tray.scrollLeft=current.offsetLeft-4
      else if(current.offsetLeft+current.offsetWidth>left+tray.clientWidth)tray.scrollLeft=current.offsetLeft+current.offsetWidth-tray.clientWidth+5
    }
  }
  function realmGuide(z){
    const here=s.units.filter(u=>(u.z??0)===z&&known(u))
    const own=here.filter(ally).length
    const shards=map().loot.filter(p=>p.item==='fragment'&&(p.z??0)===z)
    const next=shards.find(p=>known(p)&&M.lootAt(s,p))
    const missing=shards.some(p=>!known(p))
    const entrances=map().portals.map(({kind,a,b},i)=>{
      if(a.z!==z&&b.z!==z)return ''
      const source=a.z===z?b:a
      if(!known(source))return ''
      return btn('gate:'+i+(source===a?'a':'b'),icon('portal')+
        `<span>${gatePlace(kind,source)} · ${gateName(kind)}<small>${gateCost(kind)}</small></span>`+icon('target'))
    }).join('')
    return `<div class="realm-guide">
      <div class="section"><b>${icon(['surface','cave','sky'][z])} ${where(z)}</b>
        <small>${T('我军','Allies')} ${own}　${T('敌军','Foes')} ${here.length-own}</small></div>
      ${shards.length ? btn('shard:'+map().loot.indexOf(next),icon(next||missing?'scroll':'check')+
        (next?T('定位待收集碎片','Locate next scroll'):missing?T('仍有碎片在雾中','Scrolls in mist'):T('本层碎片已收集','Scrolls collected')),'',!next) : ''}
      ${entrances?`<p>${T('选择入口定位。派兵站上入口后，点金色按钮传送。','Locate an entrance, move a unit onto it and press the gold travel button.')}</p>`:
        `<p>${L(map().tip)}</p>`}
      <div class="routes">${entrances}</div>
    </div>`
  }
  function render(){
    resources()
    commands()
    roster()
    exploration()
    const chapter=book()?`<small class="sea-chapter"><span>${L(book().title)} · </span>${free()?T('自由 ','Free '):''}${s.chapter+1}/${length()} · ${difficultyName()}</small>`:
      tide()?`<small class="sea-chapter">${free()?`<span>${T('逆潮','Tidekin')} · </span>${T('自由','Free')}`:T('逆潮','Tidekin')} ${s.chapter+1}/${length()} · ${difficultyName()}</small>`:
      rival?`<small>${T('对手模式','Rival match')} · ${difficultyName()}</small>`:
      `<small>${s.config?M.modeLabel(T,M.stageConfig(s.config,s.chapter).mode)+' · '+(s.chapter+1):free()?T('自由 · ','Free · ')+(s.chapter+1):num(s.chapter)} / ${length()} · ${difficultyName()}</small>`
    $('#mission').innerHTML=`<div>${chapter}<strong>${L(map().title)}</strong></div>${icon('book')}`
    $('#mission').title=T('战役简报','Chapter briefing')
    const progress=M.progress(s)
    $('#objective').innerHTML=icon('flag')+(s.config?`<div class="goal-list">${goals()}</div>`:map().landmarks?.length?M.routeSummary(ui()):`<span>${L(map().goal)} <b>${progress.current}/${progress.required}</b></span>`)
    $('#objective').title=T('战局与行动记录','Situation and field log')
    if(selected&&!known(selected))selected=null
    const u=selected
    const can=active()
    board.select(s,can?u:null,recruit?M.recruitCells(s):[],can?cast:'')
    document.body.classList.toggle('enemy',!!s.side && s.phase==='playing')
    const detail=$('#details')
    const unitId=String(u?.id??'')
    if(detail.dataset.unit!==unitId){
      detail.dataset.unit=unitId
      detail.scrollTop=0
    }
    if(u){
      const r=stats(u)
      const bar=(k,n,limit,word)=>`<div class="stat ${k}"><span>${word}</span><div><i style="width:${100*n/limit}%"></i></div><b>${n}<small> / ${limit}</small></b></div>`
      const promote=can&&ally(u)&&M.promotable(u)
      const status=u.side!==s.side?T('待命','Waiting'):!ready(u)?T('已行动','Done'):T('可行动','Ready')
      detail.innerHTML=`<div class="unit" data-owner="${u.side}">
        <button data-do="focus" title="${T('定位部队','Center unit')}">${portrait(u)}</button>
        <div>${team(u)}${unitLabel(u)}</div></div>
        <div class="bars">${bar('hp',u.hp,r.hp,T('生命','HP'))}${u.branch?'':bar('xp',u.xp,r.xp,M.heroInfo(u)?T('晋升','Rank'):T('经验','XP'))}${M.abilities(u).length?bar('sp',M.skillPoints(u),M.skillCap(u),T('技能点','SP')):''}</div>
        <div class="values"><span>${icon('move')}${T('移动','Move')} <b>${u.mp}/${r.mp}</b></span><span>${icon('shield')}${T('闪避','Evade')} <b>${M.evasion(s,u)}%</b></span></div>
        ${M.combatLine(ui(),M.combatProfile(s,u))}
        ${M.battleStrip(ui(),u,cast)}
        ${M.worldStrip(ui(),u)}
        ${!u.acted&&winded(u)?`<div class="first-strike">${L(winded(u))}</div>`:''}
        <div class="section"><b>${T('战斗能力','Abilities')}</b><small>${u.order?L(M.commandTypes[u.order]):layerName(u)} · ${status}</small></div>
        <div class="skills">${r.attacks.map(a=>`<div>${attackIcon(a)}${L(a.name)}<small>${range(a)}</small><b class="${M.attackDamage(s,u,a)>a.damage?'bonus':''}">${M.attackDamage(s,u,a)} × ${a.strikes}</b></div>`).join('')}
        ${r.heal?`<div>${icon('heal')}${T('邻格疗愈','Heal adjacent')}<b>+${r.heal}</b></div>`:''}</div>
        ${u.gear||promote?`<div class="unit-actions">
          ${u.gear?btn('bag',icon('bag')+L(M.items[u.gear].name),'worn'):''}
          ${promote?btn('promote',icon('star')+T('选择晋升','Promote'),'gold promote'):''}</div>`:''}`
    }else detail.innerHTML=realmGuide(board.z)
    const enemy=s.side&&s.phase==='playing'
    const mind=rival&&s.phase==='playing'?M.rivalMind(ui(),rival):''
    const anchor=can&&M.duskRecall(s,u)?M.duskAnchor(s,u):null
    const recall=anchor?`<button class="btn recall" data-do="recall" title="${T('回到本轮起点并结束行动','Return to the starting hex and end action')} · ${where(anchor.z)} ${anchor.x+1}, ${anchor.y+1}">${icon('moon')}${T('归影','Recall')}</button>`:''
    $('#actions').innerHTML=pilot?
      `<div class="waiting">${icon('pilot')}${superPilot?pilotName():T('托管中','Autoplay')} · ${army(s.side)}</div>${btn('stop',icon('stop')+T('停止托管','Stop autoplay'),'gold')}`:
      enemy ?
      mind&&rival.waiting?mind+btn('hurry',icon('end')+T('不等了，直接开战','Stop planning, start now')):
      `<div class="waiting">${icon('turn')}${army(s.side)}</div>${btn('fast',icon('fast')+T('动画速度 ','Animation speed ')+tempo())}` :
      s.phase!=='playing'?btn('result',T('查看结算','Results'),'gold'):
      cast?btn('cancel',T('取消施放','Cancel cast'))+btn('profile',T('选择目标','Targets'),'gold'):
      recruit?btn('cancel',T('取消招募','Cancel recruitment')) :
      `${mind}<div class="row">${btn('recruit',icon('recruit')+T('招募','Recruit')+
        (map().fieldCap?`<small class="army-cap${M.atCapacity(s)?' full':''}" title="${capRule()}">${capacity()}</small>`:''),'',!can)}${recall}${btn('next',icon('next')+T('下一队','Next unit'),'',!can)}</div>
      ${btn('end',T('结束回合','End turn')+icon('end'),'gold',!can)}`
    hover(hovered)
  }
  // The rivals have thought a little further. Only their line changes, whatever the player is doing.
  function thought(){
    if(!rival)return
    if(!s.side||rival.waiting)save()
    const line=$('#actions .rival-mind'),mind=M.rivalMind(ui(),rival)
    if(line&&mind)line.outerHTML=mind
    else if(line&&!rival.waiting&&!s.side)line.remove()
  }
  function daylight(){
    const legacy=s.atlas===2||s.vintage
    const phases=times().map((name,i)=>{
      const turn={...s,round:i+1}
      const ours=M.favoredTime(turn,{side:0}),theirs=M.favoredTime(turn,{side:1})
      return `<div class="${i===M.time(s)?'current':''}">${icon(['dawn','sun','dawn','moon'][i])}
        <strong>${name}</strong><span>${ours?T('我方','Allies'):theirs?T('敌方','Foes'):T('平势','Even')}</span></div>`
    }).join('')
    const land=[['.',T('平地','Plain')],['r',T('道路 / 桥','Road / bridge')],['h',T('山丘 / 城墙','Hill / wall')],
      ['f',T('森林 / 村庄','Woods / village')],['k',T('主堡','Keep')],['w',T('水域','Water')]]
    const bonus=!legacy&&selected&&M.watchBonus(s,selected)
    box('daylight',T('昼夜与地形','Time and terrain'),`
      <div class="day-cycle">${phases}</div>
      <p>${T('每轮前进一格。优势方普攻与反击的每击基础伤害 +25%，四舍五入。','Advance one phase per round. The favored side gains 25% base damage on strikes and counters, rounded per hit.')}</p>
      ${legacy?'':`<div class="ability-box"><b>${T('择时伏击','Timed ambush')}</b>
        ${T('优势方在森林或山丘闪避 +2 点。从这里普攻或反击平地、道路、桥上的目标，命中后暴击率 +2 点。浮空坐骑不享受脚下地形。','The favored side gains 2 evade in woods or on hills. Strikes and counters from there against plains, roads or bridges gain 2 critical points on hit. Airborne mounts ignore the ground below.')}</div>`}
      <h3>${T('地形基础闪避','Base evasion')}</h3>
      <div class="ground-rates">${land.map(([code,name])=>`<div><span>${name}</span><b>${M.groundEvasion(code)}%</b></div>`).join('')}</div>
      <p>${T('游侠和精灵在林中、矮人在山丘、海族在水中额外闪避 +10 点。','Rangers and elves in woods, dwarves on hills and Tidekin in water gain 10 extra evade.')}
        ${legacy?'':T('原生飞兵在水面悬停使用平地基础值。','Hovering over water uses the plain base.')}</p>
      ${selected?`<div class="ability-box"><b>${L(stats(selected).name)}</b> · ${T('当前闪避 ','Current evade ')}${M.evasion(s,selected)}%${bonus?T('（含时段 +2）',' (includes +2 for time)'):''}</div>`:''}
      <p>${T('从山丘隔两格及以上攻击非山丘目标，暴击 +3 点、会心 +2 点。守方在森林且未被夹击时，来袭暴击 −6 点、会心 −1 点。城墙和主堡使来袭暴击 −6 点、会心 −2 点。','From a hill at range 2 or more, attacks against other terrain gain 3 critical and 2 perfect points. Woods reduce incoming critical and perfect chances by 6 and 1 unless flanked. Walls and keeps reduce them by 6 and 2.')}</p>
      <p>${T('魔法普攻和攻击法术命中 +8 点。首击命中率限制在 60% 至 98%，落空后同次交战的下一击命中 +20 点，最高 100%。双防只影响伤害。','Magic strikes and attack spells gain 8 accuracy. Initial hit chance is 60–98%. A miss adds 20 points to the next attempt in this exchange, up to 100%. Physical and magic defenses reduce damage.')}</p>
      ${M.tacticsGuide(ui())}`)
  }
  function groundHint(p){
    const info=M.terrainInfo(s,p.x,p.y,selected,p.z)
    const water=M.waterKind(s,p.x,p.y,p.z)
    const name=water==='deep'?T('深水','Deep water'):water==='shallow'?T('浅水','Shallows'):layerName(p)
    if(!selected)return name
    if(!Number.isFinite(info.cost))return name+' · '+T('无法通行','Impassable')
    const bonus=M.travelBuff(s,{...selected,...p})?.damage??M.groundPower(selected,tile(p))
    const step=board.moves.find(a=>same(a,p))
    return name+' · '+T('耗 ','Cost ')+info.cost+
      (info.transit?T(' · 只可穿越，须在本次移动中落地',' · Cross only. Reach land this move'):
       (water?T(' · 可停留',' · Can stop'):'')+' · '+T('闪避 ','Evade ')+M.evasion(s,{...selected,...p})+'%'+
       (bonus?' · '+T('攻击 ','Attack ')+(bonus>0?'+':'')+bonus+'%':'')+
       (tide()&&s.round%2===0&&M.clanOf(selected)===4&&'wb'.includes(tile(p))?T(' · 涨潮 +20%',' · High tide +20%'):'')+
       (tide()&&M.bellDamage(s,p)?T(' · 结束时钟震 −',' · Bell shock at end −')+M.bellDamage(s,p):'')+
       (step?.burn?T(' · 收兵时镜灼 −',' · Burn at end −')+step.burn:'')+
       (step?.terrainPlay?' · '+L(step.terrainPlay):'')+
       (book()?M.bookGround(ui(),p,tile(p)):'')+
       (step&&step.cost!==info.cost?' · '+T('全程 ','Trip ')+step.cost:''))
  }
  function hover(p){
    hovered=p
    const hint=$('#hint')
    let line=''
    if(s.phase==='playing'){
      if(pilot)line=pilotName()+T('中 · 点击接管或按 Esc 停止',' · Press Esc to stop')
      else if(rival?.waiting)line=army(s.side)+T('还在推演开局。推演得越久，开局选得越准。',' is still planning. The longer it plans, the better its opening.')
      else if(s.side)line=army(s.side)+T('正在行动',' is moving')
      else if(board.overviewing)line=T('全图 · 点选区域放大','Overview · Select an area to zoom in')
      else if(recruit)line=T('选择金色城墙格部署新兵','Choose a golden rampart to deploy')
      else if(cast)line=L(M.skills[cast].name)+' · '+T('点选高亮目标','Pick a highlighted target')
      else if(p&&!known(p))line=board.moves.some(q=>same(p,q))?
        T('进入迷雾 · 沿途探索','Enter the mist to scout the route'):T('尚未探索 · 派部队靠近','Unexplored · Move closer')
      else if(p&&tile(p)&&!busy){
        const wild=M.wildAt(s,p)
        const foe=s.units.find(u=>same(u,p))
        const found=M.lootAt(s,p),gate=M.portalAt(s,p)
        const site=M.ecoInspect(s,p),shrine=map().puzzles?.find(x=>same(x,p))
        const post=map().sites?.findIndex(x=>same(x,p))??-1
        const marker=map().landmarks?.findIndex(x=>same(x,p))??-1
        const hint=marker>=0&&book()?.hint(s,marker,T,L)
        const field=M.worldAt(s,p)
        if(wild){
          const ward=M.wildSite(s,wild.wild)
          line=L(stats(wild).name)+' · '+wild.hp+' HP · '+(ward?L(ward.title)+' · ':'')+T('查看收服与交战条件','Inspect pact and combat')
        }
        else if(marker>=0)line=(marker+1)+' · '+L(map().landmarks[marker].name)+(foe?' · '+L(stats(foe).name):'')+
          (hint?' · '+hint:'')+
          (tide()&&s.chapter===6&&marker<4?' · '+M.tideHint(s,marker,T,L):'')+
          (s.fieldwork?' · '+M.fieldHint(s,marker,T):'')+
          (map().mission==='cipher'?T(' · 翻转 ',' · Flip ')+[marker,marker+1,marker+2].filter(i=>i&&i<=5).join(' / '):'')
        else if(post>=0)line=(post+1)+' · '+L(map().sites[post].name)+' · '+L(M.missionKind[map().quest.kind])+(M.siteDone(s,post)?' ✓':'')
        else if(field)line=L(field.name)+(field.radius?' · '+T('半径 ','Radius ')+field.radius:'')+(foe?' · '+L(stats(foe).name)+' '+foe.hp+' HP':' · '+groundHint(p))
        else if(foe)line=L(stats(foe).name)+' · '+foe.hp+' HP'+(s.mission?.carrier===foe.id?T(' · 护送中',' · Escorting'):'')
        else if(shrine)line=L(shrine.title)+' · '+T('停在此格激活','Stand here to activate')
        else if(site)line=L(site.title)+(site.side===undefined?'':' · '+army(site.side))+
          (site.kind==='node'?' +'+site.amount+T('/回合','/turn'):site.kind==='cache'?' +'+site.amount:
            site.kind==='building'?' · Lv.'+site.level+'/'+M.buildingCap(s,site.type,site.side):'')
        else if(found)line=L(M.items[found.item].name)+' · '+T('停在此格拾取','Stop here to collect')
        else if(gate)line=gateName(gate.kind)+' → '+gatePlace(gate.kind,gate.to)+' · '+gateCost(gate.kind)
        else line=groundHint(p)
        const home=s.eco?.heritage&&map().spawns.find(v=>v.type==='leader'&&same(p,v))
        if(home&&M.heritageLevel(s,home.side)){
          const level=M.heritageLevel(s,home.side)
          line+=' · '+L(M.heritagePlan(s,home.side).stages[level-1].name)+' '+level+'/3'
        }
        if(foe&&s.tide?.boats?.includes(foe.id))line+=T(' · 载有幸存者，返回③',' · Survivors aboard, return to 3')
        if(foe&&s.tide?.carrier===foe.id)line+=s.chapter===2?T(' · 持有密信',' · Carrying the letter'):T(' · 携带真钟',' · Carrying the bell')
        const pincer=board.pincers.find(mark=>same(mark.p,p))
        if(pincer)line+=T(' · 夹击 ',' · Pincer ')+L(stats(pincer.foe).name)+' +30%'
        const fort=M.fortAt(s,p)
        if(fort){
          const rank=M.fortRanks[fort.level]
          const defense=ally(selected)&&M.defensePreview(s,selected,p)
          line+=' · '+L(rank.name)+T(' 反击 ',' counters for ')+(defense?.covered?Math.ceil(rank.damage/2):rank.damage)
          if(defense?.covered)line+=T(' · 拆除陷阱',' · Disarm traps')
          if(defense?.failed)line+=T(' · 将阵亡',' · Fatal')
        }
      }else if(board.pincers.length)line=T('金色对箭标出夹击位 · 近战 +30%，破先手','Gold arrows mark pincers · +30% melee, cancel first strike')
      else if(board.targets.length)line=T('点红色目标查看交战预测','Select a red target to preview combat')
      else if(first)line=T('点击部队，再点击亮起的格子移动','Select a unit, then a lit tile to move')
      else if(selected&&ally(selected)&&M.promotable(selected))line=T('经验已满，可晋升','Ready for promotion')
    }
    hint.innerHTML=(line?`<span>${line}</span>`:'')+(undo&&active()&&!recruit?glyph('undo','undo',T('撤销移动','Undo move')):'')
    hint.hidden=!hint.innerHTML
  }
  function select(u,focus=false){
    if(u&&!known(u))return
    recruit=null;cast=''
    selected=u
    if(focus) board.reveal(u,true)
    render()
  }
  function enterSite(action){
    const unit=get(action.id)
    const p=action.kind==='travel'?M.portalAt(s,unit)?.to:action
    const defense=p&&known(p)&&M.defensePreview(s,unit,p)
    if(!defense)return perform(action)
    const {level,side,hp,failed}=defense
    const site=M.townSites(s).find(q=>same(q,p))
    const rank=M.fortRanks[level]
    const result=failed?(unit.type==='leader'?(fightsOn()?T('领主将阵亡，之后不能再招募部队。','Your lord will fall, and you can recruit no more troops.'):
      T('领主将阵亡，本局失败。','Your lord will fall and the battle will be lost.')):
        T('这支部队将阵亡，敌军仍将控制据点。','This unit will fall. The enemy will keep the site.')):
      (hp?T('存活并占领据点。','The unit survives and captures the site.'):
        T('消耗不死鸟之羽，复活后占领据点。','The Phoenix Plume will be spent to revive the unit and claim the site.'))+
        T('移动点耗尽，原防御清零。',' Movement ends and the defenses are cleared.')+
        (site.kind==='building'&&site.level>1?T('建筑退回一级。',' The building returns to tier I.'):'')
    const remaining=(hp||failed)?hp:Math.ceil(stats(unit).hp/2)
    confirmBox(T('夺取','Capture ')+L(site.title),
      `${army(side)} · ${L(rank.name)} · ${T('反击伤害 ','Counter damage ')}${defense.covered?rank.damage+' → '+Math.ceil(rank.damage/2)+T('（拆除陷阱）',' (Disarm traps)'):rank.damage}<br>
      ${L(stats(unit).name)}　HP ${unit.hp} → <b>${remaining}</b><br><br>${result}`,()=>perform(action))
  }
  function tap(p){
    if(!active()||!p||dialog.open)return
    first=false
    if(!known(p)){
      if(!cast&&!recruit&&ally(selected)&&board.moves.some(q=>same(p,q)))
        return enterSite({kind:'move',id:selected.id,...p})
      return tell(T('尚未探索，请派部队靠近。','Move closer to lift the mist.'))
    }
    if(recruit){
      if(M.recruitCells(s).some(q=>same(p,q)))return perform({kind:'recruit',type:recruit,...p})
      tell(T('请点金色城墙格，或取消招募。','Choose a golden rampart or cancel.'))
      return
    }
    const u=s.units.find(a=>same(a,p))
    if(cast){
      if(u&&board.skillTargets.includes(u.id))M.confirmSkill(ui(),selected,cast,u)
      else tell(T('请选择高亮目标，或取消施放。','Pick a highlighted target or cancel.'))
      return
    }
    const guardian=M.wildAt(s,p)
    if(guardian)return M.showWild(ui(),guardian.wild)
    if(u){
      M.sound('select')
      if(board.targets.includes(u.id))return combat(u,0)
      if(u.side&&ally(selected)&&!selected.acted&&winded(selected)&&M.inReach(s,selected,u,stats(selected).reach))tell(L(winded(selected)))
      if(u===selected&&M.worldAt(s,p))return M.worldGuide(ui(),M.worldAt(s,p).tab)
      select(u)
    }else if(board.moves.some(q=>same(p,q)))enterSite({kind:'move',id:selected.id,...p})
    else if(M.worldAt(s,p))M.worldGuide(ui(),M.worldAt(s,p).tab)
    else if(s.eco&&tile(p)==='v'&&s.villages[M.villageKey(p)]!==undefined)M.showEconomy(ui(),'map',p)
    else if(map().landmarks?.some(q=>same(q,p))&&!M.portalAt(s,p))report()
    else if(map().sites?.some(q=>same(q,p)))story()
    else if(map().puzzles?.some(q=>same(q,p)))M.showPuzzle(ui(),map().puzzles.find(q=>same(q,p)).id)
    else if(M.ecoInspect(s,p))M.showEconomy(ui(),'map',p)
    else if(M.portalAt(s,p)){
      const link=M.portalAt(s,p)
      tell(gateName(link.kind)+' → '+gatePlace(link.kind,link.to)+' · '+T('先将部队移到入口','Move onto the entrance first'))
    }else if(M.lootAt(s,p)){
      tell(L(M.items[M.lootAt(s,p).item].name)+' · '+T('派兵停在这里拾取','Stop here to collect'))
    }else if(ally(selected)){
      const info=M.terrainInfo(s,p.x,p.y,selected,p.z)
      tell(info.transit||info.cost===Infinity?groundHint(p):selected.acted?T('本回合已行动','Already acted this turn'):T('超出移动范围','Out of reach'))
    }else select(null)
  }
  function next(){
    const own=s.units.filter(u=>!u.side)
    const idx=own.indexOf(selected)
    const list=own.slice(idx+1).concat(own.slice(0,idx+1))
    const u=list.find(v=>M.promotable(v)||ready(v))
    if(u)select(u,true)
    else tell(T('本回合没有可行动的部队','No units ready this turn'))
  }

  async function apply(action,skip=false){
    const before=s,done=rival?rival.act(action):null
    const after=rival?done?.state:structuredClone(before)
    const events=rival?done?.events:M.act(after,action)
    if(!events)return false
    const past={state:before,id:action.id,history:history.slice()}
    undo=(rival?rival.canUndo:['move','travel'].includes(action.kind)&&!before.side)?past:null
    const id=['recruit','hireHero'].includes(action.kind)?events[0].id:action.id??selected?.id
    if(!rival)carryLargeMap(before,before.side||commanderActive()?after:null)
    s=after
    const current=get(id)
    selected=current&&known(current)?current:lord()
    record(before,events)
    if(rival&&before.side){
      // The record of a match grows by whole turns, so a rival never resumes in the middle of its own.
      if(!s.side||s.phase!=='playing')save()
      // What nobody sees takes no time, and trading needs no pause.
      const seen=events.filter(e=>M.fogVisible(s,e,before))
      if(!seen.length||swift)return events
      if(seen.some(e=>e.kind!=='economy'&&e.kind!=='turn'))await downtime(fast?25:90)
    }else save()
    // Only a winning move counts. Restoring or importing a result must not clear a level.
    if(level&&s.phase==='won')station.onComplete?.()
    recruit=null;hovered=null;cast=''
    render()
    if(skip){
      const unit=get(id)
      if(unit&&known(unit)&&['move','travel','attack','recall'].includes(action.kind))board.reveal(unit)
      await downtime(48)
      return events
    }
    await board.animate(before,after,events,fast,T('闪避','Miss'))
    const captured=events.find(e=>e.kind==='capture'&&M.fogVisible(s,e,before))
    if(captured){
      const gold=M.villageIncome(s,captured)
      tell(captured.side?T('敌军占领了村庄','Village taken by enemy'):T(`村庄已占领 · 每回合 +${gold} 金币`,`Village captured · +${gold} gold per round`))
    }
    for(const event of events){
      if(!M.fogVisible(s,event,before))continue
      if(event.kind==='loot'){
        const m=M.items[event.item]
        if(event.item==='fragment')tell(M.fragments(s)===3?T('藏宝图已拼合！点藏宝图定位宝箱。','Map complete! Open Treasure to locate the chest.'):L(m.name)+' · '+M.fragments(s)+'/3',3200)
        else tell((m.rare?T('获得秘宝 · ','Relic found · '):T('拾取 · ','Found · '))+L(m.name)+(event.item==='purse'?' +12':''),2700)
      }
      if(event.kind==='revive')tell(T('不死鸟之羽生效，部队重生！','Phoenix plume restored a fallen unit!'))
      if(event.kind==='city')tell(eventLabel(before,event),3000)
      if(event.kind==='rout')tell(army(event.side)+T('已出局 · ',' is out · ')+fallLabel(before,event.side,events,lang),4200)
      if(event.kind==='discover')tell(T('发现机关 · ','Discovered · ')+L(map().puzzles[event.puzzle].title))
      if(event.kind==='economy'&&!event.side&&['collect','occupy'].includes(event.op))tell(eventLabel(before,event))
      if(event.kind==='order')tell(army(event.side)+' · '+L(M.commandTypes[event.order]))
      if(event.kind==='skill')tell(eventLabel(before,event))
      if(event.kind==='transport'||event.kind==='terrain')tell(L(event.message),4400)
      if(event.kind==='objective')tell(eventLabel(before,event),3000)
      if(event.kind==='scene'&&event.step===2)tell(T('两处地标任务已完成！','Both story sites complete!'))
      if(event.kind==='death'&&before.mission?.carrier===event.id)tell(T('护送队阵亡，请派人回第一处接应。','Escort lost. Return to the first post.'),4500)
    }
    const defense=events.find(e=>e.kind==='defense'&&M.fogVisible(s,e,before))
    if(defense)tell(eventLabel(before,defense),3400)
    const outcome=events.find(e=>e.kind==='bound'||(e.kind==='fallen'&&!e.byEnemy))
    if(outcome){
      const ward=M.wildSite(before,outcome.den)
      const loot=events.filter(e=>e.kind==='loot').map(e=>L(M.items[e.item].name)+(e.item==='fragment'?' '+M.fragments(s)+'/3':''))
      let result=loot.join(' · ')||T('集齐碎片后回到宝箱','Return with all three fragments')
      if(ward?.kind==='village'||ward?.kind==='node')result=L(ward.title)+' · '+(outcome.kind==='bound'?
        T('已占领','Claimed'):T('派兵进驻即可占领','Move in to claim'))
      if(ward?.kind==='cache')result=L(M.ecoResourceNames[ward.resource])+' +'+ward.amount
      if(ward?.kind==='camp')result=outcome.kind==='bound'?T('营地守军加入我方','Camp guard joined your army'):T('营地已解除威胁','Camp cleared')
      tell(eventLabel(before,outcome)+' · '+result,3600)
    }
    else if(!before.side&&action.kind==='encounter')tell(T('守护者只会攻击袭击者或指定目标。可在交涉中查看。','The guardian targets attackers and assigned units only. Inspect its orders to see who is at risk.'),3500)
    return events
  }
  // The turns of the rivals, until the player is to move again or the match is over.
  async function rivalTurns(news){
    const match=rival
    let shown
    while(match===rival&&s.phase==='playing'&&s.side){
      const view=s.side+'/'+match.waiting
      if(shown!==view){
        shown=view
        render()
        // Let the page draw between two turns that nobody has seen.
        await downtime(0)
      }
      // The board stands still while the player reads a dialog.
      for(;dialog.open&&match===rival;await downtime(80))resting=true
      if(match!==rival)return
      resting=false
      const command=await match.next()
      if(!command||match!==rival)return
      const change=await apply(command)
      if(change)news.push(...change.filter(e=>e.kind==='terrain'&&M.fogVisible(s,e,s)))
    }
  }
  async function perform(action,callback){
    if(busy)return
    const match=rival
    busy=true; first=false;cast=''
    close()
    const old=selected
    const automated=!!pilot
    // A refit can span many units and layers. Show its receipt in the pack
    // instead of panning the battlefield to every wearer in sequence.
    const refit=action?.kind==='autoEquip'
    const events=action?await apply(action,refit):[]
    const terrainNews=events?.filter(e=>e.kind==='terrain')??[]
    let steps=0, turn=s.side, round=s.round, qTurn=null, doctrine
    if(rival)try{await rivalTurns(terrainNews)}
    catch(e){
      console.error(e)
      busy=false
      render()
      return box('resume',T('对手没有应答','No answer from the rival'),`<p>${T('进度已保存。可以再试一次，或刷新页面。','Your progress is saved. Try again or reload the page.')}</p>${btn('resume',T('再试一次','Try again'),'gold')}`,true)
    }
    // Another game has been opened while a rival was thinking.
    if(match!==rival)return
    while(!rival&&s.phase==='playing'&&(s.side||pilot)){
      if(turn!==s.side||round!==s.round){
        steps=0;turn=s.side;round=s.round;qTurn=null
        if(!s.side&&pilot==='once')break
      }
      const skip=automated&&quiet
      if(!skip)await downtime(fast?40:210)
      if(!pilot&&!s.side)break
      // Research opt-in is memory-only. Keep ordinary autoplay, player
      // directives and all unsupported scenarios on their existing route.
      if(!steps&&!s.side&&commanderActive()){
        if(M.qTrial===4||M.qTrial===6||largeMapControllers.includes(M.qTrial)){
          const trial=M.qTrial
          const versions=trial>=7?largeMapControllers.slice(largeMapControllers.indexOf(trial)):[trial]
          for(const version of versions){
            const prefix=controllerName(version)
            const model=version>=7?M[prefix+'Model']:undefined
            // Both versions share the V10 economy doctrines. Only the
            // first eligible controller may handle a manual rematch.
            const retryable=version===11||version===10
            const retry=retryable&&rematches.turn(s,()=>!!pilot)
            qTurn=await (retry||M[prefix+'Turn'](s,model,true,()=>!!pilot))
            doctrine=retryable?qTurn?.index:undefined
            if(!pilot||qTurn)break
          }
          if(!pilot)break
          qTurn??=M.companyTurn(s)
        }
        else if(M.qTrial===3)qTurn=M.companyTurn(s)
        else if(M.qTrial===true)qTurn=M.qTurn(s)
      }
      const planned=qTurn?.nextAsync?await qTurn.nextAsync(s,()=>!!pilot):qTurn?.next(s)
      if(!pilot&&!s.side)break
      const command=planned??M.ai(s,pilot&&!s.side?pilotOptions():undefined)
      const change=++steps<=6*s.units.length+150&&command&&await apply(command,skip)||await apply({kind:'end'},skip)
      if(change)terrainNews.push(...change.filter(e=>e.kind==='terrain'))
    }
    busy=false;pilot=''
    if(automated)undo=null
    if(action?.kind==='end'||!action) {
      selected=get(old?.id)
      if(!ally(selected))selected=lord()
      board.reveal(selected)
      if(s.phase==='playing')tell(s.campaign==='tide'?
        (M.bellDamage(s)?T('退潮 · 收兵时地表水域和桥上的我军受到钟震 −','Low tide · Bell damage on surface water and bridges at turn end −')+M.bellDamage(s):
          s.round%2?T('退潮 · 浅水通行只耗 1 点移动力','Low tide · Shallows cost 1 MP'):
          T('涨潮 · 海族从水域或桥上攻击 +20%','High tide · Tidekin gain +20% from water and bridges')):
        book()?M.bookTurnHint(ui()):
        !s.config && s.chapter===1 && s.round===5?
        T('援军将至！占住感叹号格可以阻止敌人。','Reinforcements next round! Block the marked tiles.'):
        map().theme==='dusk'&&map().waves.some(w=>w.round===s.round+1)?
        T('下一轮有援军。控制哨村，腾出蓝色增援格。','Reinforcements next round. Hold watch villages and clear blue hexes.'):
        `${T('我方回合','Your turn')}  ·  ${s.round}  ·  ${times()[M.time(s)]}`)
    }
    render()
    if(!automated&&terrainNews.length)tell(terrainNews.map(e=>L(e.message)).join(' '),5200)
    if(s.phase==='lost'&&automated)rematches.defeat(s,doctrine)
    if(s.phase!=='playing'){M.sound(s.phase);finale()}
    else if(callback&&(events||refit))callback({...ui(),events:events||[]})
    else if(!events)tell(T('当前不能执行此项操作。','This action is unavailable.'))
    else if(!automated&&events.some(e=>e.kind==='scene'&&e.step===1))story(true)
    else if(!automated&&events.some(e=>e.kind==='discover'))M.showPuzzle(ui(),events.find(e=>e.kind==='discover').puzzle)
    else if(ally(selected)&&M.promotable(selected))promote()
  }

  // Dialog content is generated solely from fixed strings and validated game data.
  function close(){
    if(page==='writing')M.stopWriting()
    page=''
    if(dialog.open)dialog.close()
    dialog.onclick=null
    dialog.replaceChildren()
  }
  function box(id,title,body,locked=false){
    const scroll=page===id?dialog.scrollTop:0
    dialog.onclick=null
    page=id
    dialog.className=id
    dialog.innerHTML=`<div class="heading"><h2 id="heading">${title}</h2>${locked?'':glyph('close','close',T('关闭','Close'))}</div><div class="content">${body}</div>`
    if(!dialog.open)dialog.showModal()
    dialog.scrollTop=scroll
  }
  function ui(){
    return {s,selected,T,L,army,icon,portrait,token,btn,box,bag,close,tell,dialog,lang,launchTrial:game=>pickTrial(game.chapter,game,game.campaign),
      bind:fn=>{dialog.onclick=fn},locate:p=>browse(p.z??0,p),act:perform}
  }
  const impactNames={crit:{zh:'暴击',en:'Critical'},precision:{zh:'会心一击',en:'Perfect strike'}}
  // How an army left the field. The rest of it goes with its lord, so the last blow alone would explain little.
  function fallLabel(before,side,events,locale){
    const T=(zh,en)=>locale==='zh'?zh:en,name=u=>stats(u).name[locale]
    const deaths=events.filter(e=>e.kind==='death'),fell=u=>deaths.find(e=>e.id===u.id)
    const troops=before.units.filter(u=>u.side===side),lord=troops.find(u=>u.type==='leader'&&fell(u)),rest=troops.filter(u=>!fell(u)).length
    if(!lord)return T('全军覆没','Every unit has fallen')
    const tail=!rest?'':T('，余下 '+rest+' 支部队溃散',rest===1?', and its last unit scattered':', and its other '+rest+' units scattered')
    if(!M.fogVisible(s,fell(lord),before))return T('领主在迷雾中阵亡','The lord fell in the fog')+tail
    const blow=events.filter(e=>['strike','skill'].includes(e.kind)&&e.target===lord.id&&e.damage).at(-1)
    const killer=blow&&M.fogVisible(s,blow,before)&&[...before.units,...M.wildUnits(before)].find(u=>u.id===blow.id)
    return (killer?T(name(killer)+'击败领主「'+name(lord)+'」',name(killer)+' defeated the lord, '+name(lord)):
      T('领主「'+name(lord)+'」阵亡','The lord, '+name(lord)+', has fallen'))+tail
  }
  function eventLabel(before,e,locale=lang,events=[]){
    const T=(zh,en)=>locale==='zh'?zh:en
    const L=value=>value[locale]
    const unit=before.units.find(u=>u.id===e.id)||get(e.id)
    const name=unit?L(stats(unit).name):''
    if(e.kind==='terrain'||e.kind==='transport'||e.op==='domain')return L(e.message)
    if(e.kind==='objective')return M.routeEvent(before,e,T,L)
    if(e.kind==='dew')return name+T(' · 晨露净身 · 清除减益 ×',' · Cleansing dew · Debuffs cleared ×')+e.amount
    if(e.kind==='skill'){
      const who=stats(before.units.find(u=>u.id===e.target))
      const result=[e.miss&&T('未命中','Miss'),e.impact&&L(impactNames[e.impact]),e.sp&&'SP +'+e.sp,
        e.move&&T('移动 +','Move +')+e.move,e.cleanses&&T('净化 ×','Cleanse ×')+e.cleanses,
        e.dispels&&T('驱散 ×','Dispel ×')+e.dispels,e.selfCost&&T('自身生命 −','Caster HP −')+e.selfCost]
      return [name,L(M.skills[e.skill].name)+' → '+L(who.name)+(e.damage?' −'+e.damage:e.amount?' +'+e.amount:''),...result].filter(Boolean).join(' · ')
    }
    if(e.kind==='learn')return name+T(' 习得 ',' learned ')+L(M.skills[e.skill].name)
    if(e.kind==='levelHero')return name+T(' 升至 ',' advanced to ')+'Lv.'+e.level
    if(e.kind==='bond')return name+T(' · 招式 ',' · Attacks ')+L(e.name)
    if(e.kind==='talent')return name+T(' · 天赋 ',' · Talent ')+L(e.name)
    if(e.kind==='bound'||e.kind==='fallen')return (e.kind==='bound'?T('收服','Recruited'):T('击败守护者','Guardian defeated'))+' · '+L(M.creatures[e.type].name)
    if(e.kind==='death'&&e.id<0)return
    if(e.kind==='defense'){
      const post=M.townSites(before).find(p=>same(p,e))
      return L(post?.title??M.fortRanks[e.level].name)+T('反击 · ',' counter · ')+name+' −'+e.damage+' HP · '+
        (e.failed?T('守住据点','Site held'):T('据点易主，防御清零','Captured, defenses cleared'))
    }
    if(e.kind==='scene')return (e.step===1?T('发现线索','New clue'):T('地标任务完成','Quest complete'))+' · '+L(M.missionKind[map().quest.kind])
    if(e.kind==='economy'){
      if(e.op==='fortify'){
        const post=M.townSites(before).find(p=>same(p,e))
        return T('加固','Fortified ')+L(post.title)+' ('+(e.x+1)+', '+(e.y+1)+') · '+L(M.fortRanks[e.level].name)
      }
      if(e.op==='capital')return L(M.capitalPaths[e.type].name)+' · Lv.'+e.level
      if(e.op==='heritage')return L(M.heritagePlan(before,e.side).stages[e.level-1].name)+' · Lv.'+e.level
      if(e.op==='project')return T('推进 · ','Advanced · ')+L(M.projects[e.type].name)
      const type=M.ecoResourceNames[e.type]??M.ecoBuildings[e.type]?.name??M.economy.courses[e.type]?.name??M.items[e.type]?.name
      const action=T({collect:'拾取',occupy:'占领',build:'建造',upgrade:'升级',train:'训练',craft:'制作',buy:'买入',sell:'卖出'},
        {collect:'Collected',occupy:'Claimed',build:'Built',upgrade:'Upgraded',train:'Trained',craft:'Crafted',buy:'Bought',sell:'Sold'})[e.op]
      return action+' · '+(type?L(type):'')+(e.amount?' × '+e.amount:'')+(e.level?' · Lv.'+e.level:'')+
        (e.reset?T(' · 已退回一级',' · Reset to tier I'):'')
    }
    if(e.kind==='order')return T('军令 · ','Order · ')+L(M.commandTypes[e.order])
    if(e.kind==='rout')return T('出局 · ','Out · ')+fallLabel(before,e.side,events,locale)
    if(e.kind==='solved')return T('解开 · ','Solved · ')+L(map().puzzles[e.puzzle].title)
    if(e.kind==='loot')return name+' · '+L(M.items[e.item].name)
    if(e.kind==='death')return name+T('阵亡',' fell')
    if(e.kind==='travel'&&e.portal==='recall')return name+T(' 归影',' recalled')+' · '+(e.to.x+1)+', '+(e.to.y+1)
    if(e.kind==='travel')return name+' → '+T(['地表','地下','天空'],['Surface','Depths','Sky'])[e.to.z]
    if(e.kind==='promote')return name+T('晋升',' promoted')
    if(e.kind==='recruit')return (e.hero?T('英雄加入 · ','New hero · '):T('增援 · ','Recruited · '))+name
    if(e.kind==='capture')return name+T('夺下村庄',' captured a village')
    if(e.kind==='city')return name+(e.home===0?T('占据我方主城',' occupied our keep'):
      T('占据敌方主城',' occupied a rival keep'))+(s.config?' · '+army(e.home):'')
  }
  function record(before,events){
    const fighters=new Map([...before.units,...M.wildUnits(before)].map(u=>[u.id,u]))
    const logged=new Set()
    for(const e of events){
      if(e.kind==='move'&&e.id<0){
        const patrol=fighters.get(e.id)
        if(patrol)fighters.set(e.id,{...patrol,...e.path.at(-1)})
      }
      if(!M.fogVisible(s,e,before))continue
      if(e.kind==='strike'){
        const pair=[e.id,e.target].sort().join('/')
        if(logged.has(pair))continue
        logged.add(pair)
        const a=fighters.get(e.first?e.target:e.id),b=fighters.get(e.first?e.id:e.target)
        function blows(from,to){
          const counts={damage:0,crit:0,precision:0}
          for(const hit of events)if(hit.kind==='strike'&&hit.id===from.id&&hit.target===to.id){
            counts.damage+=hit.damage
            if(hit.impact)counts[hit.impact]++
          }
          return counts
        }
        const attack=blows(a,b),reply=blows(b,a)
        function label(lang){
          const zh=lang==='zh'
          const extra=(result,side)=>Object.keys(impactNames).filter(k=>result[k])
            .map(k=>' · '+side+impactNames[k][lang]+' ×'+result[k]).join('')
          return stats(a).name[lang]+' → '+stats(b).name[lang]+' · '+M.distance(a,b)+
            (zh?' 格 · 伤害 ':' hex · dealt ')+attack.damage+(zh?' · 反击 ':' · counter ')+reply.damage+
            (e.first?' · '+e.first[lang]:'')+extra(attack,zh?'进攻':'Atk ')+extra(reply,zh?'反击':'Def ')
        }
        history.unshift({side:a.wild===undefined?a.side:0,guardian:a.wild!==undefined,round:before.round,text:{zh:label('zh'),en:label('en')}})
        continue
      }
      const zh=eventLabel(before,e,'zh',events)
      if(!zh)continue
      const u=before.units.find(u=>u.id===e.id)||get(e.id)
      history.unshift({side:e.side??u?.side??before.side,round:e.round??before.round,text:{zh,en:eventLabel(before,e,'en',events)},
        ...(e.kind==='rout'?{fall:true}:{})})
    }
    // The result tells which armies fell, however long ago that was.
    for(let i=history.length;history.length>50&&i--;)if(!history[i].fall)history.splice(i,1)
  }
  function report(){
    const factions=s.gold.map((gold,i)=>{
      if(i&&!M.battle(map()))return ''
      const troops=s.units.filter(u=>u.side===i&&known(u))
      const target=troops.find(u=>u.type==='leader')||troops[0]
      const styleName=rival?'':T({raider:'突袭',warden:'守备',settler:'扩张',mystic:'秘术'},{raider:'Raider',warden:'Warden',settler:'Settler',mystic:'Mystic'})[map().tactics?.[i]]
      return `<div class="army-report"><b style="color:${M.colors[i]}">${army(i)}${styleName?' · '+styleName:''}</b>
        <small>${s.fog&&i?T('已发现部队 ','Spotted units ')+troops.length:
          T('部队 ','Units ')+troops.length+'　'+T('村庄 ','Villages ')+Object.values(s.villages).filter(n=>n===i).length+(s.eco?'　'+T('建筑 ','Town ')+M.ecoCount(s,i):'')}</small>
        ${target?btn('track:'+i,icon('target')+where(target.z)):s.fog&&s.units.some(u=>u.side===i)?T('未探明','Unseen'):T('已出局','Out')}</div>`
    }).join('')
    box('report',T('战局与行动记录','Field report'),`
      <h3>${L(map().title)} · ${s.round} / ${map().limit}</h3>${tide()?M.tideGuide(ui(),s.round):`<p>${L(map().goal)}</p>`}
      ${M.mintPanel(ui())}
      ${M.waypoints(ui())}
      ${M.pactPanel(ui())}
      ${s.config?'<div class="goal-list">'+goals()+'</div><p class="muted">'+T('战役种子 ','Seed ')+s.config.seed+'</p>':''}
      ${s.mission?btn('story',icon('book')+T('任务手记 · ','Quest journal · ')+L(M.missionKind[map().quest.kind])):''}
      ${factions}
      <div class="row">${s.commands?btn('orders',icon('flag')+T('军令','Orders')):''}${s.puzzles?btn('puzzles',icon('puzzle')+T('机关','Shrines')):''}${s.eco?btn('economy',icon('town')+T('城建','Town')):''}</div>
      <h3>${T('近期战报','Recent events')}</h3>
      ${history.map(e=>`<div class="journal"><span style="color:${e.guardian?'#ffcd6a':M.colors[e.side]}">${e.round} · ${e.guardian?T('守护者','Guardian'):army(e.side)}</span>${L(e.text)}</div>`).join('')||T('暂无记录','No events yet')}`)
  }
  function showOrders(id){
    const u=get(id)|| (ally(selected)?selected:lord())
    if(!u||!s.commands)return
    const pool=s.commands[0]
    box('orders',T('战场军令','Field orders')+'　'+pool.points+'/5',`
      <div class="recipients">${s.units.filter(ally).map(v=>`<button data-do="orders:${v.id}" aria-pressed="${v===u}" title="${L(stats(v).name)} · ${where(v.z)}">${portrait(v)}</button>`).join('')}</div>
      <h3>${L(stats(u).name)} · ${where(u.z)}</h3>
      <p>${T('每回合可发一道军令，作用于选中部队和相邻友军。每回合恢复 1 点指挥，占有至少两村恢复 2 点，最多 5 点。','Issue one order per turn to the chosen unit and adjacent allies. Gain 1 point per turn, or 2 with two villages. Maximum 5.')}</p>
      ${pool.used?'<p>'+T('本回合已发令。','Order already issued this turn.')+'</p>':''}
      ${Object.entries(M.commandTypes).map(([k,o])=>{
        const n=M.recipients(s,u.id,k).length,tired=s.supply&&M.supplyNote(s,k)
        return `<div class="entry"><div><b>${L(o)} · ${o.cost} ${T('点','CP')}　${n}${T(' 队',' units')}</b>
          <small>${L(o.detail)}${tired?T('',' ')+L(tired):''}</small></div>${btn('command:'+k+':'+u.id,T('下令','Issue'),'',!active()||!n||pool.used||o.cost>pool.points)}</div>`
      }).join('')}`)
  }
  function paintLargeMapSwitch(){
    const control=dialog.querySelector('[data-do="largeMap"]')
    if(!control)return
    const on=largeMapEnabled()
    control.classList.toggle('chosen',on)
    control.setAttribute('aria-checked',String(on))
    control.textContent=T('大地图指挥','Large map command')+' · '+(on?T('开','On'):T('关','Off'))
    const models=dialog.querySelector('#large-models')
    models.hidden=!on
    for(const button of models.querySelectorAll('[data-do]')){
      const selected=button.dataset.do==='largeModel:'+M.qTrial
      button.classList.toggle('chosen',selected)
      button.setAttribute('aria-pressed',String(selected))
    }
  }
  function autoplay(){
    const war=s.config&&M.battle(map())
    const largeMap=superPilot&&M.v7Supported?.(s)
    const styles=T({balanced:'均衡',raider:'强攻',warden:'守备',settler:'扩张',explore:'寻谜'},
      {balanced:'Balanced',raider:'Assault',warden:'Defend',settler:'Expand',explore:'Explore'})
    if(M.defeated(s,focus))focus=0
    const options=pilotOptions()
    const plan=superPilot&&M.superPlan?.(s,options)
    const move=plan?.action??M.ai(s,options)
    const troop=get(move?.id),foe=get(move?.target)
    const name=troop?L(stats(troop).name):''
    const nextAction=()=>{
      switch(move?.kind){
        case 'hireHero':{
          const offer=M.heroOffers(s).find(o=>o.id===move.hero)
          return [T('招募英雄','Hire hero'),L(offer.name),qualityName(offer)].filter(Boolean).join(' · ')
        }
        case 'levelHero':return name+' → Lv.'+M.heroUpgrade(s,troop).level+' · '+T({xp:'经验',resources:'资源',both:'经验和资源'},{xp:'XP',resources:'Supplies',both:'XP and supplies'})[move.method]
        case 'talent':return name+' · '+L(M.heroTree(s,troop).find(n=>n.id===move.talent).name)
        case 'bond':return name+' → '+L(M.heroBonds(s,troop).find(r=>r.type===move.type&&r.branch===move.branch).name)
        case 'learn':return eventLabel(s,move)
        case 'encounter':{
          const info=M.wildInfo(s,move.den,move.id)
          return name+' · '+(info.tamed&&!move.decline?T('收服 ','Recruit '):T('迎战 ','Fight '))+L(stats(info.unit).name)
        }
        case 'skill':case 'economy':case 'order':return eventLabel(s,move)
        case 'domain':return L(M.domainMarkers(s)[move.index].name)+' → Lv.'+move.level
        case 'transport':return name+' · '+T({ship:'造船',air:'购买飞骑',launch:'起飞',land:'降落'},
          {ship:'Build skiff',air:'Buy windsteed',launch:'Take off',land:'Land'})[move.op]
        case 'travel':return name+' → '+where(M.portalAt(s,troop).to.z)
        case 'move':return name+' → '+where(move.z)+(known(move)?' ('+(move.x+1)+', '+(move.y+1)+')':
          ' · '+T('侦察 ','Scout ')+M.surveyDirection(map(),move,T))
        case 'attack':return name+' → '+L(stats(foe).name)
        case 'recruit':return T('招募 · ','Recruit · ')+L(stats(M.twilightUnit(s,{type:move.type,side:0})).name)
        case 'recall':return name+' · '+T('归影','Recall')
        case 'dial':return move.dir===4?T('字模复位','Reset dies'):T('推动日模 ','Move sun ')+'↑→↓←'[move.dir]
        case 'puzzle':return L(map().puzzles[move.puzzle].title)
        case 'promote':return name+' → '+L(M.baseRank({...troop,branch:move.branch}).name)
        case 'use':case 'equip':return name+' · '+L(M.items[move.item].name)
        default:return T('结束回合','End turn')
      }
    }
    const suggestion=`<div class="suggestion"><span>${T('下一步','Next action')}　${nextAction()}</span>${btn('suggestion',T('执行一步','Step'))}</div>`
    box('autoplay',pilotName(),`
      ${superPilot?suggestion:''}
      ${plan?.reason?'<div class="hero-policy pilot-reason"></div>':''}
      ${largeMap?`<button class="btn" data-do="largeMap" role="switch" aria-controls="large-models" aria-label="${T('大地图指挥','Large map command')}"></button>
        <div id="large-models" hidden>
          <div class="tabs" role="group" aria-label="${T('指挥模型','Command model')}">
            ${btn('largeModel:11',T('V11 主力','V11 Main'))}
            ${btn('largeModel:12',T('V12.4 挑战者','V12.4 Challenger'))}
            ${btn('largeModel:13',T('V13 试验版','V13 Preview'))}
            ${btn('largeModel:131',T('V13.1 试验版','V13.1 Preview'))}
            ${btn('largeModel:132',T('V13.2 预判版','V13.2 Lookahead'))}
            ${btn('largeModel:133',T('V13.3 研判版','V13.3 Adaptive'))}
            ${btn('largeModel:134',T('V13.4 攻坚版','V13.4 Siege'))}
            ${btn('largeModel:135',T('V13.5 围城版','V13.5 Siegecraft'))}
            ${btn('largeModel:136',T('V13.6 复盘版','V13.6 Replay'))}
            ${btn('largeModel:1362',T('V13.6b 收尾版','V13.6b Finisher'))}
            ${btn('largeModel:137',T('V13.7 连携版','V13.7 Campaigner'))}
            ${btn('largeModel:1372',T('V13.7b 接力版','V13.7b Relay'))}
            ${btn('largeModel:138',T('V13.8 潮变版','V13.8 Tides'))}
            ${btn('largeModel:139',T('V13.9 协同版','V13.9 Teamwork'))}
            ${btn('largeModel:1310',T('V13.10 合击版','V13.10 Coordination'))}
            ${btn('largeModel:1311',T('V13.11 单回合协同版','V13.11 Turn Synergy'))}
            ${btn('largeModel:1312',T('V13.12 进攻协同版','V13.12 Offensive Support'))}
            ${autoVersion?btn('largeModel:1313',T('自训模型 ','Self-trained ')+autoVersion):''}
          </div>
        </div>
        <p class="muted">${T('选择「均衡」「辅助培养」，优先对手设为「自动」，再选「托管一回合」或「连续托管」。仅本图有效，刷新后关闭。',
          'Choose Balanced, Assist and Auto focus, then One round or Continuous. Turns off when you change maps or reload.')}</p>`:''}
      <p>${T('托管会自动存档。按 Esc 或点「接管部队」即可停止。','Autoplay saves progress. Press Esc or Take control to stop.')}</p>
      <h3>${icon('crown')}${T('英雄培养','Hero management')}</h3>
      <div class="hero-preview">${s.units.filter(u=>!u.side&&M.heroInfo(u)).map(u=>{
        const h=M.heroInfo(u)
        return `<span>${portrait(u)}<span><b>${L(h.name)} · Lv.${h.level} ${qualityName(h)}</b><small>${L(h.title)} · ${T('研习','Study')} ${u.learned?.length??0}/${h.slots}</small></span></span>`
      }).join('')}</div>
      <div class="tabs">${['manual','assist','full'].map((key,i)=>btn('heroMode:'+key,T(['手动培养','辅助培养','全权培养'],['Manual','Assist','Full'])[i],heroMode===key?'chosen':'')).join('')}</div>
      <div class="hero-policy">${T({
        manual:'保留英雄经验、天赋点和当前组合。AI 仍会指挥战斗、使用已学技能和处理兵种晋升。',
        assist:'用经验升级，按英雄特长点天赋，比较射程和反击风险后切换组合。英雄培养不花费物资。',
        full:'还可建英雄会馆和铸坊，招募英雄、研习、打造并穿戴装备、消耗资源升级。优先保障任务所需物资。'
      },{
        manual:'Keep hero XP, talent points and bonds untouched. AI still handles combat, learned skills and troop promotions.',
        assist:'Use hero XP, select talents by role and adapt attacks to range and counter risk. No supplies spent on hero growth.',
        full:'Also build hero facilities, hire heroes, study, craft and equip gear, and pay for levels. Chapter objectives take priority.'
      })[heroMode]}</div>
      ${M.requiredGuards(s).size?`<p>${T('有守卫挡住必需目标，托管会尝试免费收服或交战。付费收服请先手动完成。','Guardians block required objectives. Autoplay will take free pacts or fight. Make any paid deals manually first.')}</p>`:''}
      ${war?`<h3>${T('行军方针','Strategy')}</h3>
      <div class="tabs">${Object.entries(styles).filter(([k])=>k!=='explore'||s.puzzles).map(([k,v])=>btn('style:'+k,v,k===style?'chosen':'')).join('')}</div>
      <h3>${T('优先对手','Focus on')}</h3>
      <div class="tabs">${s.gold.map((_,i)=>M.defeated(s,i)?'':btn('focusArmy:'+i,i?army(i):T('自动','Auto'),i===focus?'chosen':'')).join('')}</div>`:''}
      <h3>${T('播放方式','Playback')}</h3>
      <div class="tabs">${btn('quiet:1',T('快速推演','Quick simulation'),quiet?'chosen':'')}${btn('quiet:0',T('观看动画','Animated'),!quiet?'chosen':'')}</div>
      ${superPilot?'':suggestion}
      <p class="muted">${T('连续模式到本章胜负为止。下章的随行老兵由你选择。','Continuous play stops at the chapter result so you can pick veterans.')}</p>
      ${superPilot?btn('normalPilot',T('恢复普通AI托管','Restore standard autoplay')):''}
      <div class="row">${btn('auto:once',T('托管一回合','One round'))}${btn('auto:all',T('连续托管','Continuous'),'gold')}</div>`)
    if(plan?.reason)dialog.querySelector('.pilot-reason').textContent=L(plan.reason)
    if(largeMap)paintLargeMapSwitch()
  }
  // A match against the strong AI. The rivals think in the background, so the board is ready at once.
  function openRival(raw,intro=false){
    const match=M.rivalMatch(raw,thought),last=savedMatch()
    if(last&&(last.started!==raw.started||last.setup?.salt!==raw.setup.salt))M.keepRival(last)
    slot=rivalKey
    start(match.initial,match.state,intro,legible(raw.log,match.state)?raw.log:[],match)
    match.warm()
  }
  const newRival=draft=>openRival({setup:M.rivalSetup(draft)},true)
  const savedMatch=()=>rivalSave?JSON.parse(rivalSave):null
  const unfinished=()=>!!rivalSave&&!savedMatch().over
  // Ask before a match that has begun, or one that could not be read, makes room for a new one.
  function replaceRival(launch){
    if(rivalSave?unfinished()&&savedMatch().trace.length:hasSlot(rivalKey))
      confirmBox(T('对手模式','Rival match'),T('放弃没下完的那一局，开始新的对局？其他战役的进度均保留。','Give up the unfinished match and start a new one? All campaign saves are kept.'),launch)
    else launch()
  }
  function showRivals(){
    M.showRivalSetup(ui(),draft=>replaceRival(()=>newRival(draft)),
      M.rivalDraft({...M.rivalNext(savedMatch()?.setup),seed:undefined}),{resume:unfinished()})
  }
  function resumeRival(){
    if(rival){
      close()
      if(s.phase!=='playing')finale()
      return
    }
    try{openRival(savedMatch())}
    catch(e){
      console.error(e)
      tell(T('这局对局来自不同版本，无法继续。','This match is from another version and cannot go on.'),4000)
    }
  }
  function restoreRival(){
    try{
      const raw=localStorage.getItem(rivalKey)
      if(!raw)return false
      const match=JSON.parse(raw)
      if(match.rival!==1)return false
      rivalSave=raw
      if(localStorage.getItem('mistvale:mode')!=='rival')return false
      openRival(match)
      return true
    }catch(e){
      // An unreadable match stays where it is and does not block the campaigns.
      console.error(e)
      rivalSave=undefined
      return false
    }
  }
  function importRival(raw){
    if(level)throw Error('Wrong chapter')
    const match=M.rivalMatch(raw),title=L(M.mapOf(match.state).title),{round}=match.state
    match.close()
    if(page!=='menu')return
    confirmBox(T('载入进度','Import save'),`${title} · ${T('回合','Round')} ${round}`+
      T('。确认替换「对手模式」进度？','. Replace the rival match?'),()=>openRival(raw))
  }
  function randomCampaign(){
    const launch=c=>{
      const begin=()=>{const state=M.createExpedition(c);slot=voyageKey;start(state,undefined,true)}
      if(voyageSave)confirmBox(T('开启随机战役','New expedition'),T('仅替换上次随机战役，主线和自由局保留。','Replace the expedition save? Campaign and free play are kept.'),begin)
      else begin()
    }
    M.showGenerator(ui(),launch,rival||episode()?undefined:s.config)
  }
  function author(){
    M.showAuthor(ui(),config=>{
      const begin=()=>{const state=M.createExpedition(config);slot=bookKey;start(state,undefined,true)}
      if(bookSave)confirmBox(T('开启故事','Begin story'),T('这会替换上次故事进度。主线、自由局和随机战役均保留。','Replace the story save? Campaign, free play and expedition saves will be kept.'),begin)
      else begin()
    },bookSave?JSON.parse(bookSave).state.config:null)
  }

  function exploration(){
    M.surveyMeter(s,board.z,T)
    const n=M.fragments(s)
    const planes=M.realms(map())
    $('#layers').hidden=planes.length<2
    $('#layers').innerHTML=planes.length<2?'':planes.map(z=>{
      const k=['surface','cave','sky'][z]
      const count=s.units.filter(u=>!u.side&&(u.z??0)===z).length
      return `<button data-do="layer:${z}" aria-pressed="${board.z===z}" title="${where(z)} · ${count} ${T('支部队','units')}">${icon(k)}${where(z)}${count?`<small>${count}</small>`:''}</button>`
    }).join('')
    const total=Object.values(s.bag).reduce((a,b)=>a+b,0)
    $('#expedition').innerHTML=`<button data-do="chart" class="${n===3?'complete':''}">${icon('scroll')}<span>${T('藏宝图','Treasure')}</span>${s.opened?'✓':n+'/3'}</button>
      <button data-do="bag">${icon('bag')}<span>${T('背包','Bag')}</span>${total||''}</button>`
    const link=ally(selected)&&active()&&!recruit&&board.z===(selected.z??0)&&M.portalAt(s,selected)
    const gate=$('#transport')
    gate.hidden=!link
    if(link){
      const blocked=s.units.some(u=>same(u,link.to))
      const reason=blocked?T('出口被占用','Exit occupied'):T('下回合再传送','Wait until next turn')
      gate.innerHTML=btn('travel',`${icon('portal')}<div>${gateName(link.kind)} → ${gatePlace(link.kind,link.to)}<small>${link.can?gateCost(link.kind,link.guided):reason}</small></div>`,'gold',!link.can)
    }
  }
  function browse(z,p){
    if(!M.realms(map()).includes(z))return
    close()
    tell('')
    board.setLayer(z)
    const units=s.units.filter(u=>!u.side&&(u.z??0)===z)
    const unit=(p&&units.find(u=>same(u,p)))||(units.includes(selected)?selected:units.find(ready)||units[0])
    first=false;hovered=null
    select(unit)
    if(p){
      board.reveal(p,true)
      board.hover=p
      hover(p)
    }else if(unit)board.reveal(unit)
    else tell(T('这是地图预览。让部队站上通道，再点传送按钮。','Preview only. Move a unit to a gate and use its travel button.'),3000)
  }
  function tideHall(){
    const trail=tideSave&&JSON.parse(tideSave).state
    const saved=trail&&M.mapOf(trail)
    const current=slot===tideKey
    const saveInfo=trail?num(trail.chapter)+' · '+L(saved.title)+' · '+T('回合 ','Round ')+trail.round:''
    const progress=trail?(trail.phase==='won'?T('胜利','Victory'):trail.phase==='lost'?T('战败','Defeat'):M.difficultyNames(T)[M.difficultyOf(trail)]):''
    const difficulty=M.difficultyOf(s)
    box('tide-hall',tideTitle(),`
      <div class="tide-vista">
        <span>${wave}${T('潮汐海族 · 独立战役','Tidekin campaign')}</span>
        <b>${T('涨潮钟响，海面却退了一里。','The flood bell rang. The sea drew back a mile.')}</b>
        <div>${M.rosterFor(4).map(type=>portrait({type,side:0})).join('')}</div>
      </div>
      <p>${T('跟随澜汐救出困在浅滩的族人，追查伪造的潮钟。十二章连战，领主、两名随行老兵与背包可以一路带到终章。','Lead Lansi’s rescue on the shoals and uncover the forged tide bell. Your lord, two veterans and your pack can travel through all twelve chapters.')}</p>
      ${M.tideGuide(ui(),current?s.round:0)}
      ${trail?`<div class="tide-save"><span>${saveInfo}</span><b>${progress}</b></div>
        ${btn('resumeTide',icon('play')+T('继续海族战役','Resume the campaign'),'gold')}`:
        `<h3>${T('选择难度','Choose difficulty')}</h3>
        <div class="tabs tide-difficulty">${M.difficultyNames(T).map((name,i)=>`<button class="btn ${difficulty===i?'chosen':''}" aria-pressed="${difficulty===i}" data-tide-difficulty="${i}">${name}</button>`).join('')}</div>
        <small class="tide-stakes"></small>
        ${btn('newTide',icon('play')+T('开启海族战役','Begin campaign'),'gold')}`}
      ${btn('levels:tide',icon('map')+T('海族十二章 · 自由选关','Tidekin chapters · Free play'))}
      ${slot===mainSlot?'':btn('campaign',icon('book')+T('返回雾河主线','Resume river campaign'))}
      <small class="tide-separate">${T('各战役和自由局分别存档。','Each campaign and its free game have separate saves.')}</small>`)
    M.styleChapter(dialog.querySelector('.tide-vista'),{theme:'tide'},8)
    if(!trail){
      const choose=d=>{
        for(const button of dialog.querySelectorAll('[data-tide-difficulty]')){
          const chosen=Number(button.dataset.tideDifficulty)===d
          button.setAttribute('aria-pressed',String(chosen))
          button.classList.toggle('chosen',chosen)
        }
        const opening=M.mapOf({campaign:'tide',chapter:0,difficulty:d})
        dialog.querySelector('.tide-stakes').textContent=L(opening.title)+' · '+M.difficultySummary(ui(),opening,d)
      }
      choose(difficulty)
      dialog.onclick=e=>{
        const button=e.target.closest('[data-tide-difficulty]')
        if(button)choose(Number(button.dataset.tideDifficulty))
      }
    }
  }
  function chooseCampaign(campaign=s.campaign){
    if(M.books[campaign]){
      const target=bookSlot(campaign,true)
      return M.showCampaign(ui(),{main:slot!==target,trial:chronicles.has(target),campaign})
    }
    const sea=campaign==='tide'
    const main=slot!==(sea?tideFreeKey:freeKey)
    M.showCampaign(ui(),{main,trial:!!(sea?tideTrialSave:trialSave),campaign:sea?'tide':undefined})
  }
  function restoreSlot(saved,target){
    if(target===slot){
      close()
      if(s.phase!=='playing')finale()
      return
    }
    if(!saved&&target===mainSlot){
      slot=mainSlot
      return start(M.startClassic(0))
    }
    const data=decode(saved)
    slot=target;start(data.initial,data.state,false,data.log)
  }
  // A newer or damaged Tidekin save does not appear as resumable. Still ask
  // before replacing it, including if another tab saved since page load.
  function hasSlot(target){
    try{return localStorage.getItem(target)!==null}catch{return false}
  }
  function pickTrial(i,custom,campaign){
    const sea=campaign==='tide'
    const b=M.books[campaign]
    const difficulty=Number(dialog.querySelector('[data-atlas-difficulty][aria-pressed=true]')?.dataset.atlasDifficulty??1)
    const launch=()=>{
      const game=custom??(b?M.startBook(campaign,i,difficulty):(sea?M.startTide:M.startClassic)(i,difficulty))
      slot=b?bookSlot(campaign,true):sea?tideFreeKey:freeKey
      start(game,undefined,true)
    }
    if(b){
      const target=bookSlot(campaign,true)
      return chronicles.has(target)||hasSlot(target)?confirmBox(L(b.chapters[i].title),
        T('替换《'+L(b.title)+'》的自由局？连战进度保留。','Replace free play in '+L(b.title)+'? Campaign progress is kept.'),launch):launch()
    }
    if(sea?tideTrialSave||hasSlot(tideFreeKey):trialSave)confirmBox(L((sea?M.tideChapters:chapters)[i].title),sea?
      T('替换上次海族自由局？各战役的进度均保留。','Replace the Tidekin free game? Campaign saves will be kept.'):
      T('开始新的自由局会替换上次自由局，主线进度保留。','Replace the previous free game? Your main campaign will be kept.'),launch)
    else launch()
  }
  const branchHint=(u,branch)=>{
    const rank=stats({...u,branch})
    return L(rank.name)+(rank.critSpecialist?' · '+T('暴击专精 ','Crit specialist ')+rank.crit+'%':'')
  }
  // While a match between equals is on the board, the codex shows how strong the troops are there.
  const sample=(type,side,branch=0)=>({type,side,branch,...(s?.even?{even:true}:{})})
  function atlas(index){
    const neutral=M.neutralClans[index-M.clans.length],clan=neutral??M.clans[index]
    const types=neutral?neutral.types:[...(index<2?['leader']:[]),...M.rosterFor(index)]
    const group=(title,clans,offset)=>`<section class="people-group"><h3>${title}<small>${clans.length}</small></h3>
      <div class="tabs">${clans.map((r,i)=>btn('clan:'+(offset+i),L(r.name),offset+i===index?'chosen':'')).join('')}</div></section>`
    box('atlas',T('种族图鉴','Peoples of Mistvale'),`
      ${group(T('主城种族','Capital factions'),M.clans,0)}
      ${group(T('中立种族 · 可收服','Neutral clans · Recruit in the field'),M.neutralClans,M.clans.length)}
      <div class="people-trait" ${neutral?`data-neutral="${neutral.id}"`:''}><b>${L(clan.name)}</b> · ${L(clan.trait)}
        ${clan.counter?`<div class="clan-counter"><b>${T('弱点与反制','Weaknesses & counters')}</b> · ${L(clan.counter)}</div>`:''}</div>
      <p>${neutral?T('每族有两种守护者，可在战场交涉收服、晋升和随行。中立种族不设主城。','Each neutral clan has two guardians and no capital. Recruit them in the field, promote them and bring them along as veterans.'):
        T('点兵种对比晋升后的暴击、双防、技能与相克。','Open a profile to compare promoted crit, defenses, skills and counters.')}</p>
      ${M.specialtyHelp(T)}
      <div class="army-list">${types.map(type=>{
        const u=sample(type,index===1?1:0),r=stats(u),tactic=M.unitTactic(u)
        return `<article><button class="lookup" data-do="codex:${type}:${u.side}0" title="${L(r.name)}">${portrait(u)}<div><b>${L(r.name)}</b>
          <small>HP ${r.hp}　${icon('move')}${r.mp}　${r.attacks.map(a=>attackIcon(a)+a.damage+'×'+a.strikes).join(' ')} ${r.heal?icon('heal')+r.heal:''}</small>
          ${M.combatLine(ui(),r)}
          ${tactic?`<small class="unit-tactic">${L(tactic)}</small>`:''}
          <small>↗ ${[1,2].map(branch=>branchHint(u,branch)).join(' / ')}</small></div></button></article>`
      }).join('')}</div>${level?'':btn('levels',T('自由选关','Choose chapter'))}`)
    dialog.scrollTop=0
  }
  const token=id=>`<canvas class="token" data-item="${id}" width="64" height="64" aria-hidden="true"></canvas>`
  const drawTokens=()=>dialog.querySelectorAll('.token').forEach(c=>M.drawLoot(c.getContext('2d'),c.dataset.item,32,32,0))
  function bag(recipient,options){
    const u=recipient|| (ally(selected)?selected:lord())
    if(!ally(u))return
    if((u.z??0)!==board.z)board.reveal(u,true)
    selected=u
    render()
    M.showPack({...ui(),active:active(),where,drawTokens},options)
  }
  function collection(){
    box('collection',T('道具图鉴','Item guide'),Object.entries(M.items).map(([id,m])=>
      `<div class="entry ${m.rare?'rare':''}">${token(id)}<div><b>${L(m.name)} · ${m.rare?T('秘宝 · ','Relic · '):''}${m.heroOnly?T('英雄装备','Hero gear'):m.kind==='equip'?T('普通装备','Standard gear'):m.kind==='use'?T('消耗品','Consumable'):T('拾取','Pickup')}</b><small>${L(m.desc)}${M.supplyNote(s,id)?T('',' ')+L(M.supplyNote(s,id)):''}</small></div></div>`
    ).join('')+btn('bag',T('打开背包','Open pack')))
    drawTokens()
  }
  function chart(){
    const n=M.fragments(s), chest=map().treasure
    const shards=map().loot.filter(p=>p.item==='fragment')
    const goal=s.opened?T('宝箱已开启','Treasure claimed'):n===3?(known(chest)&&M.wildAt(s,chest)?T('藏宝图已拼合，收服或击败守护者即可取宝。','Map complete. Recruit or defeat the guardian to claim the relic.'):T('藏宝图已拼合，前往红叉处取宝。','Map complete. Collect the chest at the red cross.')):
      shards.some(p=>!known(p))?T('问号表示碎片仍在雾中。先探索所示地图层，发现后可定位。集齐三张碎片会标出藏宝地。','Scout the indicated realms to locate unknown scrolls. Collect all three to mark the treasure.'):
        T('点下方坐标定位碎片。停在卷轴格即可拾取，盾牌标记的碎片要先收服或击败守护者。集齐后地图会标出藏宝地。','Tap coordinates to locate a fragment. Stop on unguarded scrolls. Recruit or defeat guards at shield-marked scrolls. All three pieces reveal the cache.')
    const passages=map().portals.length?`<h3>${T('跨层通道','Realm passages')}</h3>
      <p>${T('点击下方地点查看入口。军队站上入口后，点击金色传送按钮。出口被占用时无法传送。','Tap a place below to find its gate. Stand on the entrance and press the gold travel button. Exits must be clear.')}</p>
      ${map().portals.map(({kind,a,b},i)=>`<div class="link"><div><b>${gateName(kind)}</b><small>${gateCost(kind)}</small></div>${btn('gate:'+i+'a',gatePlace(kind,a),'',!known(a))}↔${btn('gate:'+i+'b',gatePlace(kind,b),'',!known(b))}</div>`).join('')}`:''
    box('chart',T('藏宝图','Treasure map')+'　'+n+'/3',`
      <div class="chart-paper"><canvas id="parchment" width="760" height="300"></canvas></div>
      <p>${goal}</p>
      <div class="row shard-list">${shards.map(p=>{
        if(!known(p))return btn('layer:'+(p.z??0),where(p.z??0)+' · ?')
        const got=!M.lootAt(s,p)
        const protectedBy=M.wildAt(s,p)
        return btn('shard:'+map().loot.indexOf(p),icon(got?'check':protectedBy?'shield':'target')+
          `<span>${where(p.z)}<small>${p.x+1}, ${p.y+1}</small></span>`,got?'found':'',got)
      }).join('')}</div>
      ${n===3&&!known(chest)?btn('locate',icon('target')+where(chest.z)+T(' · 定位藏宝地',' · Locate treasure'),'gold'):
        n===3?`<div class="entry rare">${token(chest.item)}<div><b>${where(chest.z)} · ${L(M.items[chest.item].name)}</b>
        <small>${L(M.items[chest.item].desc)}</small></div>${s.opened?btn('bag',T('背包','Bag')):btn('locate',T('定位','Locate'),'gold')}</div>`:''}
      ${M.wildList(ui())}
      ${passages}`)
    drawTokens()
    // Each recovered shard reveals a slit of the real destination map.
    const canvas=$('#parchment'),ctx=canvas.getContext('2d')
    const {tiles,w,h}=M.atLayer(s,chest.z)
    const tx=x=>38+x*680/(w-1),ty=(x,y)=>21+(y+.5*(x&1))*250/h
    ctx.fillStyle='#af8c58';ctx.fillRect(0,0,760,300)
    shards.forEach((shard,i)=>{
      const recovered=!M.lootAt(s,shard)
      ctx.save()
      ctx.beginPath()
      const edge=(k,r)=>k*254+Math.sin(k+r*7)*14
      for(let j=0;j<=10;j++)ctx.lineTo(edge(i,j),j*30)
      for(let j=10;j>=0;j--)ctx.lineTo(edge(i+1,j),j*30)
      ctx.closePath();ctx.clip()
      ctx.fillStyle=recovered?'#e8ce93':'#8c724f'
      ctx.fillRect(0,0,760,300)
      ctx.textAlign='center';ctx.textBaseline='middle'
      if(recovered){
        ctx.font='bold 21px Georgia'
        tiles.forEach((row,y)=>[...row].forEach((t,x)=>{
          if(!known({x,y,z:chest.z}))return
          ctx.fillStyle=t==='w'?'#4a7278':t==='f'?'#5e7246':'#855933'
          ctx.fillText(({w:'≈',f:'♠',m:'∧',h:'⌃',r:'·',b:'=',k:'♜',v:'⌂',c:'▫'})[t]||'',tx(x),ty(x,y))
        }))
      }else{
        ctx.fillStyle='#e2c890';ctx.font='italic bold 76px Georgia';ctx.fillText('?',127+i*253,125)
        ctx.font='bold 26px sans-serif';ctx.fillText(where(shard.z)+(known(shard)?' · '+(shard.x+1)+','+(shard.y+1):''),127+i*253,196)
      }
      ctx.restore();ctx.strokeStyle='#674726';ctx.lineWidth=2;ctx.stroke()
    })
    if(n===3){
      const x=tx(chest.x),y=ty(chest.x,chest.y)
      ctx.strokeStyle='#a83124';ctx.lineWidth=9;ctx.lineCap='round'
      ctx.beginPath();ctx.moveTo(x-15,y-15);ctx.lineTo(x+15,y+15);ctx.moveTo(x+15,y-15);ctx.lineTo(x-15,y+15);ctx.stroke()
    }
  }
  function story(turning=false){
    if(rival)return M.showRivalBrief(ui(),rival,goals())
    if(episode())return M.showJournal(ui(),turning)
    const ch=map(),hero=ch.speaker==='leader'?lord():M.twilightUnit(s,{type:ch.speaker,side:0})
    box('story',num(s.chapter)+'　'+L(ch.title),`${ch.theme?M.chapterBrief({...ui(),openingArmy:initial.units},ch):vista()}
      <div class="speaker">${portrait(hero)}<div><b>${L(stats(hero).name)}</b><p>${L(ch.story)}</p></div></div>
      ${tide()?'':`<h3>${icon('flag')}${L(ch.goal)}</h3>`}${ch.landmarks?.length?M.waypoints(ui()):`<p>${L(ch.tip)}</p>`}
      ${M.pactPanel(ui())}
      ${s.wards?.length?btn('chart',icon('shield')+(s.pact?T('全部守护地点','All guarded sites'):T('查看守护地点与收服条件','Guarded sites and terms'))):''}
      ${s.shifts||s.domains||ch.docks?.length?btn('world',icon('grid')+T('查看地标与地貌事件','Explore sites and events')):''}
      ${!s.config&&!s.vintage?btn('difficulty',icon('flag')+T('难度 · ','Difficulty · ')+difficultyName()):''}
      ${btn('close',T('返回战场','To the field')+icon('end'),'gold')}`)
  }
  function help(){
    const topics=T([
      ['战前侦察','在选关或简报中点「开局兵力」，选敌方兵种，看同层我军有哪些招式能克制它。再点「道具与产地」规划路线。小地图的招募上限包括领主、老兵和已收服的守护者，满编后仍能收服。'],
      ['守护设置','自由选关可为村庄、固定产地、散落物资和碎片安排守护者，或设置独立营地。驻点守军留在原地，营地守军可在营地四格内出击并返回。收服后直接占领村庄或产地，击败后还需派兵进驻。物资和碎片在解除守护时立即获得。'],
      ['守护任务','默认守军保持中立。设置任务后，可指定任一阵营的一支开局部队为目标。轮次、我方持有的碎片数或村庄数达到设定值，或目标进入指定距离时，守军会主动攻击该目标。'],
      ['全图与地标','按 G 查看本层全图，点击任意区域放大。主线地图的编号旗帜对应简报中的地标，绿色表示已达成或正占领。点目标栏，再点地标可跨层定位。'],
      ['探索迷雾','点左下角眼睛查看各层探索进度。点选部队，向雾中亮点移动可以探路。高地与城墙视野加一，飞行加二，险峰遮挡视线。点亮的格子本章保持可见，未探索的敌人不能直接选为目标。'],
      ['战场地标','点「地标」查看地貌预告和条件。指定部队需停在小屋里。站上中立建筑可占领，派部队在建筑或邻格选择进化分支。易主后回到一级。'],
      ['船与飞骑','在坞点或邻格花物资和 1 移动点购买。折舟入水展开、上岸收起。风翼兽购买后立即起飞，能飞越岩壁，留意敌方弓手。载具跟随部队至本章结束。'],
      ['技能点','主动技消耗 2 至 5 点。普通兵上限 6，英雄与领主 8。己方回合开始恢复 1 点，偶数回合可借助邻格的引泉者、冥想或星泉加速恢复。引泉为友军补充最多 4 点，红莓药水补充 3 点。'],
      ['AI 编剧','点羽毛笔，选独立地图或连续战役。可以试玩离线剧本、接入模型，或复制提示词给其他 AI，再粘贴剧本。预览时切换上章选择，对比桥位和任务。剧本与战局进度分开导出。'],
      ['故事战役','点「任务」定位两面金边旗帜。探访可换队，护送要同一队，双点驻守需同时到位。还要达成本图的其他目标。章末决定后续路线，领主和随行老兵保留训练。'],
      ['四种战役','点骰子生成随机战役。战略可选击败领主或全歼。选击败领主时，领主一倒，该军余部立即溃散。经营还需控制指定数量的建筑。解谜没有敌人。混合模式需要同时完成所选目标。点任务栏查看各方兵力、建筑与战报。'],
      ['对手模式','在菜单选「对手模式」，与一到三个强力 AI 同图对战。它们在后台推演开局，你可以先走第一回合。轮到还没想好的对手时，可以点「不等了，直接开战」。没有揭开新地形的移动可以撤销。动画速度的第三档会跳过对手的回合。暮影亡灵的通用兵种和领主在这里与晨辉人族一样强，战役里较弱。'+M.supplyText.map(t=>t.zh).join('')+'对局自动保存，赛后公布对手的打法。'],
      ['特色兵种','每族有两支特色兵种。种族战役中，允许招募的章节会在招募页注明所需的一级特色建筑。新建的战斗远征可直接招募。种族图鉴列出弱点和应对方法。英雄组合能借用招式，兵种的坐骑、阵型与专属战术仍归原部队。'],
      ['城建与军令','小旗标出固定产地，站上后持续产出。散落物资每三回合补充。资源足够且满足条件时，可在同一回合连续建设、升级、训练、制作、交易和推进工程。地图设有次数上限时，城建面板会显示剩余次数。远征中可向身边友军发布军令，控制两座村庄可加快恢复指挥点。'],
      ['据点防御','打开「城建 → 据点」，为己方村庄、固定产地和建筑加固。三档防御在敌军进驻时分别反击 8、16、26 点。只有活下来的部队能夺取据点。易主后防御清零，建筑回到一级并清除分支。每次加固计一次建设。'],
      ['英雄与研习','先建英雄会馆，领主驻守主堡且有空城墙时，按 H 招募英雄。英雄铸坊可制作英雄与领主专属装备。参战、施法、夺点和胜利都会获得英雄经验。当前等级不足 25 时可用经验或资源升级，25 级起两者都要，60 级满级。3 级起每 5 级获得一个天赋点。'],
      ['英雄品质',`每章有 ${M.heroCount} 种英雄模板。每名新候选独立生成品质，普通 65%、稀有 25%、罕见 7%、传说 2%、神话 1%。普通的属性有增有减，其余四档依次附带 1 至 4 个特质。重试和读档保留结果，随行英雄保留品质和特质。`],
      ['挑选英雄','在招募页按兵种比较不同英雄，或搜索“浅水”“驱散”等效果。阵地战术影响普攻与反击，主动绝技无需研习，远征专长随位置或任务生效。展开卡片可比较两项专属天赋。'],
      ['远征专长','同层英雄即使已经行动，仍能提供支援。奈弥能让重甲穿过浅水，希菈能降低对岸山林的移动消耗。让哈洛守在传送入口，可保留跨层行动。伽尔能使夺取据点的反击伤害减半。驻村的尤诺每回合多收 3 金。'],
      ['组合与学习','每回合行动前，英雄可选择一支友军的兵种招式替换自己的普通攻击，原部队仍能行动。在「研习」中按力量、敏捷和精神选择魔法与战技。普通兵可学两项，英雄从四项起步。资源升级和学习共用地图的特训次数。'],
      ['机关与托管','选机关定位谜题，派兵站上去后随时可解。完成前置机关再校准星盘。按 A 选择 AI 托管，按 Esc 停止。'],
      ['跨层通道','只有多层地图显示切层按钮，切换视野不消耗行动。部队站上通道后，剩余至少 1 移动点才能传送。矿道消耗 1 点，风梯耗尽移动但保留攻击，裂隙会结束行动。出口不能有单位。'],
      ['藏宝图与道具','碎片可以在同一层。点藏宝图查看坐标，停在物品上自动拾取，拼齐后前往红叉取得秘宝。点背包选择使用者，每队限一件装备。过关时装备收回背包，未用的道具随队进入下一章。'],
      ['自动装备','点头像后选「自动装备」，从整个背包匹配一件合适的装备。点单件装备的「推荐」可以比较人选。全队默认只补空位，勾选「允许全队换装」后也能调配已有装备。自动换装会保留当前生命和移动点，已锁定的装备和生效中的王冠不会被换下。'],
      ['行军与撤销','点选蓝队单位，点高亮格移动。移动可分多次完成，下一次行动前可撤销上次移动。拖动平移，滚轮或双指缩放。点头像定位部队。'],
      ['守护者','在藏宝图或地图上的金色菱形查看条件。未行动的部队在邻格达标后确认可收服并支付费用，否则确认会交战。守护者受击会反击，玩家回合结束时只攻击袭击者或已触发的任务目标。袭击者阵亡且没有任务目标时恢复中立。九个中立种族各有两种守护者，均可晋升和跨章随行。收服后下回合可用，若苔丝在同层则可立即行动。'],
      ['发起交战','点红色目标查看交战预测。近战打邻格，远程普攻射程为 2 至 4 格，超过邻格每格损失 12% 基础伤害。主动法术另计射程，彗星坠落最远可达 5 格。险峰挡住视线。只有同类且射程足够的招式可反击。通常命中率为 60% 至 98%，落空后本次交战的下一击额外获得 20 个百分点。'],
      ['以少胜多','选中可行动部队，点「布阵」。切换目标比较落点，选「防守」看威胁。让步兵守桥，弓手在身后山丘射击。金色对箭代表能与友军夹击，近战可破守方先手。点开「布阵要领与兵种相克表」查看规则。'],
      ['英雄战术与装备','工坊和背包会标出装备生效的站位。普攻和反击分别取最强的一项阵地战术和护邻装备。已行动的单位须恢复行动后才能换装或卸下。'],
      ['技能与光环','点部队面板里的技能，再选高亮单位确认。治疗、强化友军或削弱敌军会结束施法者的行动。光环随部队移动而生效，同类只取最强。点兵种定位图标旁的兵种类别可查技能、相克和地形。'],
      ['暴击与会心','物暴和法暴分别是物理和魔法暴击率。暴击专精兵种擅长打出高额物理伤害。命中后暴击造成 1.5 倍伤害，会心一击造成 2 倍，两者不叠加。暴击率最高 45%，会心率最高 12%。夹击、高地远攻、技能与装备能改变机会，点开预测查看修正。'],
      ['防御与真实伤害','物防减免物理伤害，魔防减免魔法伤害。防御范围为 −30% 至 55%，负值会增加所受伤害。真实伤害也会被闪避。命中后无视防御，只受通用增伤影响，不触发暴击或会心。查看部队详情可核对装备、城建和药剂的加成。'],
      ['地形与渡水','熟悉的地形可节省移动并提高 15% 伤害，劣势地形降低 15%。深水周围至少四格是水。双箭头标记只可途经的格子。涉浅者要一步走到岸上，飞渡者须在陆地落脚，悬停和两栖可留在水面，循桥者须找桥。熔岩只能飞越。'],
      ['升级城市','主城二至四级分别需要控制 1、3、5 座地块建筑。建筑二级选定分支。一般建筑最高四级，四级主城可将锻坊、英雄铸坊升至五级，学院、圣堂升至六级。'],
      ['种族专精','在城建的建筑页建造本族专属建筑。它坐落在主城内，不占地块，也不计入占领目标。每级增加产出和战术加成。升到三级后，本族专精建筑能比常规上限多升一级，解锁独有训练、配方或法术。'],
      ['昼夜与疗愈','点顶栏时段可查双方优势、林地与高地伏击、地形闪避。白昼我方普攻伤害提高 25%，夜间敌军提高 25%。《借来的黎明》和亡灵远征双方昼夜优势互换。回合开始时，驻村恢复 8 点生命，祭司治疗邻格，取最高疗效。'],
      ['村庄与招募','每回合收入 3 金，每座村庄另加 3 金。进入新村会耗尽移动点，仍能攻击。领主在主堡时，点招募后选择兵种和空城墙格，新兵下回合行动。'],
      ['晋升与战役','进攻得 4 经验，防守得 2 经验，击败对手改得 12 经验。满经验可选一条晋升路线，恢复全部生命。过关后领主和最多两名老兵随队，领主阵亡即失败。'],
      ['快捷键','N 下一队，R 招募，U 撤回移动，空格结束回合，Esc 取消选择。进度自动保存在当前浏览器，可在菜单导出备份。'],
    ],[
      ['Scouting','Open Deployment in the chapter picker or briefing. Select a foe to see a favorable attack available on that realm. Switch to Supplies to plan a route. Where a cap applies, your lord, veterans and recruited guardians count toward it. Guardians can still join a full army.'],
      ['Guardian setup','In free play, guards at villages, deposits, supplies and fragments stay on their hex. Independent camp guards can move up to four hexes from camp and return. Recruited guards claim villages and deposits. After defeating a guard, move in to claim the site. Supplies and fragments are granted immediately either way.'],
      ['Guardian orders','Guards start neutral. You can assign a target from any starting army. A guard can attack that unit from a given round, when you hold enough fragments or villages, or when the target comes within the chosen distance.'],
      ['Map and landmarks','Press G for an overview of the current realm. Tap an area to zoom in. Numbered flags match the briefing. Green marks completed or occupied objectives. Open the objective and select a landmark to find it across realms.'],
      ['Exploration','Tap the eye at lower left to check each realm. Move toward the lights to lift the mist permanently for this chapter. Hills and ramparts grant +1 sight, flight +2. Peaks block sight. Uncharted enemies cannot be targeted directly.'],
      ['Field sites','Open Sites for terrain warnings. Stop the designated unit on a house to trigger it. Occupy neutral buildings and evolve them from their hex or an adjacent one. Capture resets them to level one.'],
      ['Skiffs and flight','Buy transport at or next to a dock for supplies and 1 MP. Skiffs deploy automatically on water. Windsteeds take off immediately and can cross peaks. Watch for enemy archers. Transport lasts for one chapter.'],
      ['Skill points','Actives cost 2–5 SP. Units hold 6 SP, heroes and lords 8. Recover 1 each turn, with even-round bonuses from adjacent channelers, Meditation or a spring. Wellspring restores up to 4 SP to an ally. A berry potion restores 3 SP.'],
      ['AI Writer','Use the quill to create a single map or campaign. Try an offline story, connect a model or copy a prompt and paste the response. Preview the effect of earlier choices on bridges and quests. Export scripts and saves separately.'],
      ['Story campaigns','Open Quest to locate the flags. A relay allows handoffs. An escort requires one unit. Hold both posts simultaneously for twin posts. Meet the other objectives too. Choose a route at each chapter end. Returning veterans keep their training.'],
      ['Realm travel','Maps spanning multiple realms have view buttons at the top left. Stand on a gate with at least 1 move left and use the travel button. Tunnels cost 1 move. Lifts spend all moves but keep your attack. Rifts end your action. Exits must be clear.'],
      ['Expeditions','Roll the dice to set up a campaign. Defeat rival lords or all forces, hold buildings or solve shrines. If lords are the goal, an army scatters as soon as its lord falls. Meet all objectives in mixed mode. Click the goal for army positions and recent events.'],
      ['Rival matches','Choose Rival match in the menu to play one to three strong AIs on one map. They plan their openings in the background while you play your first turn. If one is still planning when its turn comes, you can tell it to start now. Take back a move that has revealed nothing. The third animation speed skips the turns of the rivals. The common troops and the lord of the Duskborn are as strong here as those of the Dawnfolk, in the campaigns they are weaker. '+M.supplyText.map(t=>t.en).join(' ')+' Matches save themselves and end with a look at how the rivals played.'],
      ['Specialist troops','Each faction has two specialists. In eligible campaign chapters, Recruit shows which tier I landmark to build. New combat expeditions offer them immediately. See Peoples for weaknesses and counters. A hero bond borrows attacks. The mount, formation and field tactic stay with the troop.'],
      ['Town and orders','Claim flagged deposits for steady production. Loose supplies replenish every three rounds. Build, upgrade, train, craft, trade and advance projects repeatedly while you meet the costs and requirements. Town shows any limits set by the map. In expeditions, issue orders to nearby allies. Hold two villages to gain more command points.'],
      ['Site defenses','Open Town → Sites to fortify villages, deposits and buildings you control. The three tiers inflict 8, 16 or 26 damage on an invading unit. Only survivors capture the site. A change of owner clears defenses and resets buildings to tier I with no branch. Each fortification counts as construction.'],
      ['Heroes and study','Build a Heroes’ hall, keep your lord on a keep and leave an adjacent rampart open. Press H to hire heroes. Build a Hero armory for exclusive gear. Fight, cast, capture and win to earn hero XP. Spend XP or resources until level 25. Further levels require both, up to level 60. Gain a talent point every five levels from level 3.'],
      ['Hero quality',`Each chapter has ${M.heroCount} templates. Each new candidate rolls independently. Common (65%) trades stats, while Rare (25%), Exceptional (7%), Legendary (2%) and Mythic (1%) add one to four traits. Reloads, retries and veteran transfers preserve these rolls.`],
      ['Choosing heroes','Compare heroes by troop type or search for effects like “shallows” or “wards”. Field tactics modify strikes and counters. Signature arts need no study. Expedition abilities depend on position or mission. Expand cards to compare unique talents.'],
      ['Expedition specialties','Heroes still support their layer after acting. Nemi helps armor cross shallows. Sira eases the climb onto wooded banks. Leave Haro at a gate to keep actions on arrival. Garr halves counter damage from sites. Yuno earns 3 extra gold per turn in a friendly village.'],
      ['Bonds and skills','Before acting, adopt the attacks of a friendly troop. The troop stays in play. Study spells and techniques according to Might, Agility and Spirit. Troops learn two abilities and heroes start with four slots. Study and paid leveling share the map’s training limit.'],
      ['Shrines and autoplay','Visit a shrine to activate it. Use the journal to solve it later. Solve the required shrines before the astral lock. Press A for autoplay, Esc to stop.'],
      ['Treasure','Stop on loot to collect it. Several pieces may share a realm. Treasure shows coordinates and any passages, then marks the chest after all three pieces. In Bag, select a recipient. Each unit wears one item. All gear and unused supplies return to the pack between chapters.'],
      ['Auto-equip','Select a portrait and choose Auto-equip to pick from the whole pack. Suggest compares wearers for one item. Equip all fills empty slots by default. Allow team swaps also lets units exchange gear for upgrades. Automatic changes preserve current HP and movement, locked gear and active crowns.'],
      ['March','Select a blue unit, then a lit hex to move. Move in stages and undo your latest move before another command. Drag to pan, pinch or scroll to zoom. Tap a portrait to center.'],
      ['Guardians','Tap a gold diamond or open Treasure to see the terms. Confirm beside a guardian with all conditions met to pay the marked costs and recruit it. Otherwise you fight. Guardians counter and at the end of your turn attack only aggressors or active mission targets. Once those threats are gone, they return to neutrality. Each of the nine neutral clans has two guardians. They can be promoted and return as veterans. Recruits act next turn, or immediately if Tess is on their layer.'],
      ['Combat','Tap a red target to preview combat. Melee requires adjacency. Ranged strikes reach 2–4 hexes and lose 12% of base damage per extra hex. Active spells have their own ranges. Cometfall reaches 5 hexes. Peaks block sight. Only matching attacks with enough reach can counter. Normal hit chances range from 60% to 98%. A miss adds 20 points to that unit’s next strike this fight.'],
      ['Critical and perfect strikes','P crit and M crit are physical and magic crit chances. Crit specialists excel at physical bursts. A hit can be critical (×1.5, up to 45%) or perfect (×2, up to 12%). Pincers, hill shots, skills and gear can change these odds. Expand the forecast to see the breakdown.'],
      ['Defense and true damage','P def reduces physical damage and M def reduces magic damage. Defense ranges from −30% to 55%. Negative values increase incoming damage. True damage can miss. On hit it bypasses defense, uses only all-damage bonuses and cannot crit or strike perfectly. See a unit’s profile for gear, town and tonic bonuses.'],
      ['Outnumbered','Select an active unit and choose Plan. Compare attack positions or inspect threats under Defense. Hold a bridge with a line unit and shoot from a hill behind it. Gold arrows mark pincer positions that cancel first strike. Open the matchup table for details.'],
      ['Hero tactics and gear','Check the workshop or pack for positioning effects. Only the strongest field tactic and strongest gear aura count per strike or counter. Units must regain their action to change or remove worn gear.'],
      ['Skills and auras','Select a skill and confirm a highlighted target to heal or strengthen allies, or weaken enemies. This ends the caster’s action. Moving a unit moves its aura. Only the strongest of each kind applies. Open the role button for skills, counters and terrain.'],
      ['Terrain and water','Favored ground can save moves and adds 15% damage. Difficult ground costs 15% damage. Deep water has four or more water neighbors. Chevrons mean transit only. Waders cross shallows and fliers can cross lava. Land in the same move. Only hovering and amphibious units may stop on water. Others need bridges.'],
      ['City upgrades','Hold 1, 3 and 5 buildings for capital levels II, III and IV. Pick a branch at level II. Most buildings stop at IV. A level IV capital lets forges and hero armories reach V, and academies and sanctums reach VI.'],
      ['Faction specialties','Build your unique structure inside the capital from the Buildings tab. It takes no plot and does not count toward control objectives. Each tier improves income and a tactical bonus. Tier III lets your specialty building gain one extra tier for exclusive training, gear or magic.'],
      ['Time and healing','Tap the phase to inspect ambushes, cover and evasion. Allies gain 25% strike damage by day and foes by night. These bonuses switch sides in Borrowed Dawn and Duskborn expeditions. Start a turn in a village to heal 8 HP or beside a priest to receive aid. Only the best heal applies.'],
      ['Income and recruitment','Earn 3 gold plus 3 per owned village per turn. Capturing spends remaining movement but allows an attack. With your lord on a keep, recruit onto a vacant adjacent rampart. Recruits act next turn.'],
      ['Veterans','Gain 4 XP for attacking, 2 for defending or 12 for defeating a foe. Promotion fully heals a unit. Carry over your lord and up to two survivors. Losing your lord ends the battle.'],
      ['Controls','N next unit, R recruit, U undo move, Space end turn, Esc cancel. Saves are local to your browser. Export a copy from the menu.'],
    ])
    const guide=book()?M.bookGuide(ui(),book()):tide()?`<h3>${tideTitle()}</h3>${M.tideGuide(ui(),s.round)}<p>${T('点击任务栏查看潮汐和目标位置。接人、取信或取钟后，还可在这里定位运送队。','Open the objective panel to check the tide and locate each post. Once your units pick up survivors, the letter or the bell, you can track them here too.')}</p>`:''
    box('help',T('行军手册','Field guide'),guide+topics.map(([k,text])=>`<h3>${k}</h3><p>${text}</p>`).join('')+btn('close',T('返回战场','Return'),'gold'))
  }
  function difficultyDialog(reset=false){
    const chapter=reset?0:s.chapter
    const current=M.difficultyOf(s)
    const label=reset?T('重启战役','New campaign'):free()?T('自由局难度','Free play difficulty'):T('战役难度','Campaign difficulty')
    const explain=reset?(book()?T('从第一章重新开始，仅替换《'+L(book().title)+'》连战进度。','Restart only the '+L(book().title)+' campaign from chapter one.'):
      tide()?T('从第一章重新开始，仅替换海族战役进度。','Starting from chapter one replaces only the Tidekin campaign save.'):
      T('选择新战役的难度。确认后将从第一章重新开始，替换当前主线进度。','Choose the difficulty for a new campaign. Confirming replaces the current campaign from chapter one.')):
      T('更改难度将从本章开局重来，保留带进本章的队伍、道具和守护设置。后续章节沿用新难度。','Changing difficulty restarts this chapter with its original party, items and guards. Later chapters keep this difficulty.')
    box('difficulty',label,`<p>${explain}</p><h3>${num(chapter)} · ${L(reset?campaignMaps()[0].title:map().title)}</h3>
      <div class="challenge-choices">${M.difficultyNames(T).map((name,i)=>{
        const m=M.mapOf({chapter,campaign:s.campaign,difficulty:i,atlas:reset?undefined:s.atlas})
        return `<button data-do="${reset?'newDifficulty':'changeDifficulty'}:${i}" aria-pressed="${i===current}" ${!reset&&i===current?'disabled':''}>
          <b>${name} ${i===current?icon('check'):''}</b><span>${M.difficultySummary(ui(),m,i)}</span></button>`
      }).join('')}</div>
      <p class="muted">${T('守堡关保留原定守城回合。其他关卡会调整期限。难度不会改变命中率。','Defense chapters keep their original duration. Other deadlines vary. Hit chances stay the same.')}</p>
      ${btn('close',T('返回战场','Return'))}`)
  }
  // A separate realm keeps the drill's temporary chapter, timers and
  // AI commands out of the campaign and its undo history.
  function legionTrial(){
    const title=T('军团试炼','Legion Trials')
    box('legion',title,'')
    const frame=document.createElement('iframe')
    frame.title=title
    frame.name='front-'+lang
    frame.dataset.locale=lang
    const doc=document.getElementById('legion-bundle')
    if(doc)frame.srcdoc=JSON.parse(doc.textContent)
    else frame.src='front.html'
    dialog.querySelector('.content').append(frame)
  }
  function menu(warning=''){
    box('menu',T('战役菜单','Campaign menu'),`
      <p class="muted">${warning||(!stored?T('自动保存不可用，请导出进度。','Storage unavailable. Export a backup.'):T('每次行动后自动保存','Autosaves after every action'))}</p>
      ${level?'':`<button class="book-entry" data-do="chronicles">${icon('book')}<strong>${T('种族战役','Campaigns')}</strong><small>${T('六族 · 七十二章','Six factions · 72 chapters')}</small>${icon('end')}</button>
        <button class="tide-entry" data-do="tide">${wave}<span><strong>${tideTitle()}</strong>
        <small>${T('潮汐海族 · 全十二章','Tidekin · 12 chapters')}</small></span>
        <b>${slot===tideKey?T('本战役','Current'):tideSave?T('继续','Resume'):T('新战役','New')}${icon('end')}</b></button>
        <button class="rival-entry" data-do="rival">${icon('blade')}<span><strong>${T('对手模式','Rival match')}</strong>
        <small>${T('和最强的 AI 下一局','Play the strongest AI')}</small></span>
        <b>${rival?T('本局','Current'):unfinished()?T('继续','Resume'):T('新对局','New')}${icon('end')}</b></button>`}
      ${voyageSave&&slot!==voyageKey?btn('journey',icon('play')+T('继续随机战役','Resume expedition'),'gold'):''}
      ${bookSave&&slot!==bookKey?btn('resumeBook',icon('book')+T('继续故事战役','Resume story'),'gold'):''}
      ${!s.config&&!s.vintage?btn('difficulty',icon('flag')+T('调整难度 · ','Change difficulty · ')+difficultyName()):''}
      ${level?btn('freePlay',icon('map')+T('自由模式 · 随机战役与 AI 编剧','Free play · Expeditions and AI Writer')):btn('author',icon('quill')+T('AI 编剧 · 地图与战役','AI Writer · Maps and campaigns'))}
      ${level?'':btn('legion',icon('pilot')+T('军团试炼 · 中图 AI 对战','Legion Trials · AI battles'))}
      <div class="choices">${level?'':btn('random',icon('dice')+T('随机战役','New expedition'))}${rival?'':btn('autoplay',icon('pilot')+pilotName(),'',!active())}
      ${btn('report',icon('flag')+T('战局与战报','Field report'))}${s.eco?btn('economy',icon('town')+T('领地经营','Town')):btn('puzzles',icon('puzzle')+T('解谜手册','Shrines'))}
      ${btn('story',icon('book')+T('战役简报','Briefing'))}${btn('help',icon('help')+T('玩法指南','Guide'))}
      ${level?'':btn('levels',icon('map')+T('自由选关','Chapters'))}${btn('clan:'+M.townRace(s),icon('crown')+T('种族图鉴','Peoples'))}
      ${btn('collection',icon('bag')+T('道具图鉴','Items'))}${btn('chart',icon('scroll')+T('藏宝图','Treasure'))}
      ${btn('export',icon('save')+T('导出存档','Export'))}${btn('import',icon('load')+T('导入存档','Import'))}
      ${btn('fast',icon('fast')+tempo()+T(' 动画',' speed'))}${btn('lang',T('English','简体中文'))}
      ${rival?btn('resign',icon('flag')+T('认输','Resign'),'',!active()):btn('retry',T('重试本章','Retry chapter'))}${level?'':slot!==mainSlot?btn('campaign',T('返回雾河主线','River campaign')):btn('reset',T('重启战役','New campaign'))}
      ${book()?free()?btn('chronicle:'+s.campaign,T('战役进度','Campaign progress')):btn('reset',T('重启本战役','Restart campaign')):
        slot===tideKey?btn('reset',T('重启海族战役','Restart Tidekin')):slot===tideFreeKey&&tideSave?btn('resumeTide',T('返回海族战役','Resume Tidekin')):''}</div>
      ${btn('close',T('继续游戏','Resume'),'gold')}`)
    if(!level)M.styleChapter(dialog.querySelector('.tide-entry'),{theme:'tide'},8)
  }
  let confirmed
  function confirmBox(title,body,submit){
    confirmed=submit
    box('confirm',title,`<p>${body}</p><div class="row">${btn('close',T('取消','Cancel'))}${btn('confirm',T('确定','Confirm'),'gold')}</div>`)
  }
  function combat(target,index){
    const u=selected
    const options=stats(u).attacks.map((_,i)=>M.preview(s,u.id,target.id,i))
    if(!options[index])index=options.findIndex(Boolean)
    if(index<0)return
    attackChoice={kind:'attack',id:u.id,target:target.id,attack:index}
    const {attacker,defender,distance}=options[index]
    const side=(v,a)=>`<div class="fighter">${portrait(v)}<b>${L(stats(v).name)}</b><small>HP ${v.hp} / ${stats(v).hp}</small>
      <div class="roll">${a?`<strong>${a.damage} × ${a.strikes}</strong><span>${L(a.name)} · ${a.chance}% ${T('命中','hit')}</span>`:T('无法反击','No counter')}</div></div>`
    box('combat',T('交战预测','Combat forecast'),`
      <div class="duel">${side(u,attacker)}<i>VS</i>${side(target,defender)}</div>
      ${M.exchangeSummary(ui(),u,target,options[index])}
      <div class="row weapon-choices">${stats(u).attacks.map((a,i)=>btn('weapon:'+i,
        `<span>${attackIcon(a)} ${L(a.name)}</span><span>${range(a)}</span>`,i===index?'chosen':'',!options[i])).join('')}</div>
      <h3>${T('相距 '+distance+' 格 · 每击修正','Distance '+distance+' · Strike modifiers')}</h3>
      ${M.modifiers(ui(),u,target,attacker)}${M.modifiers(ui(),target,u,defender)}
      <p>${T('常规伤害 × 出手次数。未命中后，本次交战的下一击命中率提高 20 个百分点。','Normal damage × strikes. A miss adds 20 points to that unit’s next hit chance in this fight.')}</p>
      <div class="row">${btn('close',T('取消','Cancel'))}${btn('formation:'+target.id,T('比较站位','Positions'))}${btn('fight',icon('blade')+T('发起攻击','Attack'),'gold')}</div>`)
  }
  function cardDetails(u){
    const r=stats(u)
    const skills=M.abilities(u).map(id=>L(M.skills[id].name))
    const aura=M.auraOf(u)
    const summary=[L(M.travelTypes[r.mobility.water]),...skills,...(aura?[L(aura.name)]:[])]
    const figures=`<small><span>HP ${u.hp??r.hp}</span><span>${icon('move')} ${r.mp}</span><span>${T('射程 ','Reach ')}${r.reach}</span></small>
      <small>${r.attacks.map(a=>`<span>${attackIcon(a)} ${a.damage}×${a.strikes}</span>`).join(' ')}</small>`
    return {r,summary,figures}
  }
  function card(u,action,right,dis=false){
    const {r,summary,figures}=cardDetails(u)
    const tactic=M.unitTactic(u)
    const shownName=action.startsWith('branch:')&&u.hero?M.baseRank(u).name:r.name
    if(!u.branch)for(const branch of [1,2])if(M.baseRank({...u,branch}).critSpecialist)summary.push('↗ '+branchHint(u,branch))
    return btn(action,`${portrait(u)}<span class="recruit-info">
      <span class="recruit-head"><b>${L(shownName)}</b><strong>${right}</strong></span>${figures}</span>
      ${M.combatLine(ui(),r,action.startsWith('branch:')?stats(selected):null)}
      ${tactic?`<small class="unit-tactic">${L(tactic)}</small>`:''}
      <small class="card-talents">${summary.map(name=>`<span>${name}</span>`).join('')}</small>`,'card',dis)
  }
  function veteranCard(u){
    const {r,summary,figures}=cardDetails(u)
    const chosen=escort.includes(u.id)
    const quality=u.hero&&qualityName(M.heroInfo(u))
    return `<button data-do="escort:${u.id}" aria-pressed="${chosen}" class="btn card veteran${chosen?' chosen':''}">
      ${portrait(u)}
      <span class="veteran-info">
        <span class="veteran-head"><b>${L(r.name)}</b>
          <strong>${chosen?icon('check'):''}${quality?`<span>${quality}</span>`:''}
            <span>${u.hero?'Lv.'+u.hero.level:'XP '+u.xp}</span></strong>
        </span>
        ${figures}
      </span>
      <small class="card-talents">${summary.map(name=>`<span>${name}</span>`).join('')}</small>
    </button>`
  }
  function specialistNote(filter){
    const access=M.specialistAccess(s)
    if(!access||!access.types.length||filter>=0&&filter!==access.race)return ''
    const names=access.types.map(type=>L(stats({type,side:0}).name)).join(T('、',', '))
    const label=access.available?T('可招募特色兵种','Specialists available'):
      T('建成','Build ')+L(M.heritagePlan(s,0).stages[0].name)+T('后可招募',' to recruit')
    return `<div class="specialist-note" data-unlocked="${access.available}"><b>${icon(access.available?'recruit':'town')} ${label}</b> · ${names}</div>`
  }
  function hire(filter=-1){
    if(M.atCapacity(s)){
      tell(T('已满编 ','Army full ')+capacity()+' · '+capRule(),3700)
      return
    }
    const cells=M.recruitCells(s)
    if(!cells.length&&lord()?.type!=='leader'){
      tell(T('领主已阵亡，不能再招募部队。','Your lord has fallen. You can recruit no more troops.'),3100)
      return
    }
    if(!cells.length){
      select(lord(),true)
      tell(tile(lord())==='k'?T('相邻城墙已满，请先腾出位置。','Clear an adjacent rampart first.'):T('请让领主回到主堡。','Return your lord to the keep.'),3100)
      return
    }
    const kinds=M.recruitTypes(s),troop=type=>M.twilightUnit(s,{side:0,type,perks:lord().perks})
    const races=[...new Set(kinds.map(type=>M.clanOf(troop(type))))]
    box('hire',T('招募部队','Recruit troops')+` <span class="recruit-budget">${icon('gold')} ${s.gold[0]}</span>`,`
      ${map().fieldCap?`<p class="recruit-limit"><b>${T('当前编制 ','Army ')}${capacity()}</b> · ${capRule()}</p>`:''}
      ${s.eco?btn('academy:hire',icon('crown')+T('招募英雄','Hire heroes'),'gold'):''}
      <p>${T('选兵后点金色城墙格。新兵下回合行动。','Choose a troop and a golden rampart. Recruits act next turn.')}</p>
      <div class="tabs">${[-1,...races].map(i=>btn('filter:'+i,i<0?T('全部','All'):L(M.clans[i].name),i===filter?'chosen':'')).join('')}</div>
      ${filter>=0?`<p>${L(M.clans[filter].trait)}<br>${L(M.clans[filter].counter)}</p>`:''}
      ${specialistNote(filter)}
      ${kinds.filter(type=>filter<0||M.clanOf(troop(type))===filter).map(type=>{
        const u=troop(type),cost=stats(u).cost
        return `<div class="recruit-pair">${card(u,'hire:'+type,icon('gold')+cost,s.gold[0]<cost)}
          ${glyph('prospect:'+type+':'+filter,'info',T('查看兵种资料','Inspect troop'))}</div>`
      }).join('')}`)
    dialog.scrollTop=0
  }
  function promote(){
    box('upgrade',T('选择晋升路线','Choose a promotion'),`<p>${L(stats(selected).name)} · ${T('晋升会恢复全部生命，保留本回合行动状态。暴击和双防旁的变化值为百分点。','Fully restores HP without resetting actions. Changes beside crit and defense values are in percentage points.')}</p>`+
      [1,2].map(b=>`<div class="recruit-pair">${card({...selected,hp:undefined,branch:b},'branch:'+b,icon('star'))}
        ${glyph('compare:'+b,'info',T('查看晋升能力','Inspect promotion'))}</div>`).join('')+btn('close',T('稍后选择','Later')))
  }
  // Why the battle is over: the armies that fell, or else the goal that was met.
  function verdict(){
    const falls=s.config?history.filter(e=>e.fall).reverse():[]
    if(falls.length)return falls.map(e=>`<p class="verdict" style="--side:${M.colors[e.side]}">
      <b>${T('第 '+e.round+' 回合','Round '+e.round)} · ${e.side?army(e.side):T('我方','You')}</b>${L(e.text)}</p>`).join('')
    return s.phase!=='won'?'':`<p class="verdict"><b>${T('第 '+s.round+' 回合达成目标','Goal met in round '+s.round)}</b>${s.config?'':L(map().goal)}</p>`
  }
  function finale(refresh=false){
    if(rival){
      M.countRival(rival)
      M.keepRival(rival.store())
      save()
      return M.showRivalResult(ui(),rival,goals(),verdict())
    }
    const win=s.phase==='won',last=s.chapter===length()-1
    if(!win){
      const reasons={leader:tide()?T('澜汐倒下了。','Lansi has fallen.'):T('银辉领主倒下了。','Your lord has fallen.'),timeout:T('未能在期限内完成任务。','Time ran out.'),fort:T('敌军进入了我方主堡。','Your keep was overrun.')}
      reasons.fleet=T('乌铎的舰队已经下水，航道被封锁了。','Udor’s fleet launched first and cut off the channel.')
      if(book()){
        reasons.leader=L(book().name)+T('倒下了。',' has fallen.')
        if(map().fail)reasons.quest=L(map().fail)
      }
      reasons.drowned=T('错过了 '+s.tide?.missed+' 船平民，撤离失败。渡口升到一级防御就能撤走驻军。','You missed '+s.tide?.missed+' ferries. Build a palisade before moving a garrison away.')
      reasons.signals=T('已经错过两次烽哨，援军无法穿过长墙。','Two signals missed. Relief cannot pass the wall.')
      reasons.frozen=T('冰裂达到五道，引航船沉没。分兵下井、登天，或让携带火晶石的队伍留在水上。','Five cracks sank the pilot boat. Send crews below and aloft, or put a prism bearer on the water.')
      reasons.discord=T('敌军在低音座旁奏出第三声杂音，琴弦断了。先派剑客占住林间低音座，或赶走附近的敌人。','The third hostile beat snapped the strings. Hold the wooded bass or clear enemies around it.')
      reasons.blockade=T('敌方先达贸易目标，封锁了航道。','The enemy reached its trade goal and blockaded the sea lanes.')
      const retryTip=rematches.ready?'<p>'+T('重试本章后，重新开启「大地图指挥」可改用另一套经营方案。','Retry this chapter and re-enable Large map command to try a different economic plan.')+'</p>':''
      box('result',T('战役受挫','Defeat'),`<p>${reasons[s.reason]}</p>${retryTip}<p>${L(map().tip)}</p>${btn('report',T('查看战报','Field report'))}${!s.config&&!s.vintage?btn('difficulty',T('调整难度','Change difficulty')):''}${btn('retryNow',icon('turn')+T('重试本章','Retry chapter'),'gold')}`)
      return
    }
    const troops=s.units.filter(u=>!u.side&&u.type!=='leader').sort((a,b)=>(M.heroInfo(b)?.level??0)-(M.heroInfo(a)?.level??0)||b.branch-a.branch||b.xp-a.xp)
    if(!refresh){escort=troops.slice(0,2).map(u=>u.id);choice=undefined}
    box('result',last?(book()?L(book().title)+T(' · 终章',' · Finale'):tide()?T('逆潮十二夜 · 黑潮退去','The black tide recedes'):episode()?L(s.config.book.title)+T(' · 终章',' · Finale'):T('雾河重归安宁','Peace in Mistvale')):T('本章胜利','Victory'),`
      ${map().theme?'<div class="vista"></div>':vista()}<p>${L(book()?.outro?.(s)??map().outro)}</p>${verdict()}
      ${s.config?'<div class="goal-list">'+goals()+'</div>'+btn('report',T('查看战报','Field report')):''}
      ${episode()?M.storyResult(ui(),choice):''}
      ${last?(level?btn('lobby',T('返回小游戏','All mini games'),'gold'):slot!==mainSlot?
        (book()?btn('levels:'+s.campaign,icon('map')+T('重游十二章','Revisit the chapters'))+(!free()?btn('reset',T('重启本战役','Restart campaign')):''):'')+
        btn('chronicles',icon('book')+T('选择种族战役','Choose campaign'))+
        (tide()?btn('levels:tide',icon('map')+T('重游海族十二章','Revisit the Tidekin maps')):'')+
        (slot===tideKey?btn('reset',T('重启海族战役','Restart Tidekin')):'')+btn('campaign',T('返回雾河主线','River campaign'),'gold'):
        btn('chronicles',icon('book')+T('种族战役','Campaigns'),'gold')+btn('tide',wave+tideTitle())+btn('reset',T('重新开始战役','New campaign'))):
      `<h3>${T('随行老兵','Veterans')}　${escort.length} / 2</h3><p>${T('领主自动随队。另选至多两名英雄或老兵，保留品质、特质、等级、经验、晋升、天赋、组合和研习成果。装备收回背包。','Select up to two heroes or veterans to join your lord. They retain quality, traits, XP, promotions, levels, talents, bonds and learned skills. Gear returns to your pack.')}</p>`+
      troops.map(veteranCard).join('')+
      btn('advance',L(M.mapOf({chapter:s.chapter+1,campaign:s.campaign,config:s.config,generator:s.generator??1}).title)+icon('end'),'gold',!!episode()&&choice===undefined)}`)
    if(map().theme)M.styleChapter(dialog.querySelector('.vista'),map(),s.chapter)
  }

  // The station remounts the frame when the level changes. Transfer the selected
  // veterans only when advancing from this result, never on a chapter-picker jump.
  function advanceLevel(party,bag){
    const target=levelKey(level+1)
    const next=M.startClassic(level,M.difficultyOf(s),Date.now(),party,bag)
    const proceed=()=>{
      try{localStorage.setItem(target,encode(next,next,[]))}
      catch{return tell(T('无法保存随行队伍，请检查浏览器存储空间。','Cannot save your party. Check browser storage.'))}
      station.onNext()
    }
    try{
      if(localStorage.getItem(target))return confirmBox(L(chapters[level].title),
        T('带上随行老兵重新开始下一章？这会替换下一章的存档。','Start the next chapter with these veterans and replace its save?'),proceed)
    }catch{ /* Report unavailable storage when writing. */ }
    proceed()
  }

  function dispatch(value){
    const [action,arg,extra]=value.split(':')
    if(action==='skills'){
      const rail=$('#details .ability-rail')
      if(!rail)return
      const last=rail.scrollWidth-rail.clientWidth
      const left=arg==='prev'?(rail.scrollLeft<1?last:rail.scrollLeft-rail.clientWidth):
        (rail.scrollLeft>=last-1?0:rail.scrollLeft+rail.clientWidth)
      rail.scrollLeft=left
      return
    }
    if(action==='stop'&&pilot){
      pilot=''
      carryLargeMap(s)
      tell(s.side?T('本轮敌军行动完毕后交回控制。','Control returns after the opposing armies finish.'):T('已停止托管','Autoplay stopped'))
      commands()
      return
    }
    if(action==='sound'){
      if(station)return station.onSound()
      M.toggleSound(!M.soundOn);remember();resources()
      if(M.soundOn)M.sound('select')
      return
    }
    if(action==='fast'){
      // In a match the third step leaves the turns of the rivals out altogether.
      if(rival&&fast&&!swift)swift=true
      else{
        fast=!(rival?swift:fast)
        swift=false
      }
      remember();render();if(page==='menu')menu();return
    }
    if(action==='hurry'){rival?.hurry();return}
    if(action==='grid'){board.grid=!board.grid;remember();resources();return}
    if(action==='map'){$('#minibox').hidden=!$('#minibox').hidden;remember();resources();return}
    if(action==='in'||action==='out'){board.zoom(action==='in'?1.22:1/1.22);return}
    if(action==='home'){board.home();hover(null);return}
    if(action==='overview'){board.overviewMap();hover(null);return}
    if(action==='close'){close();return}
    // While a rival thinks, the player may read, save and leave. The board itself stays as it is.
    if(busy&&!rival?.waiting&&!resting){tell(T('请等待本次行动结束','Wait for the action to finish'));return}
    switch(action){
      case 'daylight':daylight();break
      case 'menu':menu();break
      case 'legion':if(!level)legionTrial();break
      case 'freePlay':station.onFreePlay();break
      case 'lobby':station.onNext();break
      case 'random':randomCampaign();break
      case 'rival':if(!level)showRivals();break
      case 'resumeRival':resumeRival();break
      case 'rivalAgain':if(rival)replaceRival(()=>newRival(M.rivalDraft(M.rivalNext(rival.setup))));break
      case 'resign':
        if(rival&&active())confirmBox(T('认输','Resign'),T('结束这一局并计为一负？','End this match as a loss?'),()=>{
          s=rival.resign()
          undo=null
          render()
          finale()
        })
        break
      case 'author':author();break
      case 'resumeBook':restoreSlot(bookSave,bookKey);break
      case 'post':{
        const point=map().sites[+arg]
        if(point&&known(point))browse(point.z,point)
        break
      }
      case 'carrier':case 'dispatch':{
        const carrier=get(+arg||s.tide?.carrier||s.dispatch?.carrier||s.mission?.carrier)
        if(carrier){close();select(carrier,true)}
        break
      }
      case 'legacy':choice=+arg;finale(true);break
      case 'journey':restoreSlot(voyageSave,voyageKey);break
      case 'economy':if(s.eco)M.showEconomy(ui());break
      case 'world':M.worldGuide(ui(),arg);break
      case 'survey':M.surveyPanel(ui(),board.z);break
      case 'lookEvent':{
        const e=map().terrainEvents[+arg]
        const p=+extra===-1?e.enter:e.changes[+extra]
        if(known(p))browse(p.z??0,p)
        break
      }
      case 'transport':M.transportClick(ui(),value);break
      case 'domain':M.domainClick(ui(),value);break
      case 'academy':M.showAcademy(ui(),arg||(ally(selected)&&!M.heroInfo(selected)?'study':'growth'));break
      case 'puzzles':if(s.puzzles)M.showPuzzle(ui());break
      case 'report':report();break
      case 'dial':if(active()&&s.echo&&M.duskMold.canDial(s,+arg))perform({kind:'dial',dir:+arg},report);break
      case 'pin':{
        const p=map().landmarks[+arg]
        browse(p.z,p)
        break
      }
      case 'track':{
        const a=s.units.filter(u=>u.side===+arg&&known(u))
        if(!a.length)break
        close();select(a.find(u=>u.type==='leader')||a[0],true);break
      }
      case 'orders':showOrders(+arg);break
      case 'command':if(active())perform({kind:'order',order:arg,id:+extra});break
      case 'autoplay':if(active()&&!rival)autoplay();break
      case 'largeMap':
        if(page==='autoplay'&&active()&&superPilot&&M.v7Supported?.(s)){
          if(largeMapEnabled()){
            carryLargeMap(s)
            M.qTrial=previousTrial??false
            previousTrial=undefined
          }else{
            previousTrial=M.qTrial??false
            M.qTrial=largeMapTrial
          }
          paintLargeMapSwitch()
        }
        break
      case 'largeModel':
        if(page==='autoplay'&&active()&&superPilot&&largeMapEnabled()&&M.v7Supported?.(s)
            &&largeMapModels.includes(+arg)){
          if(M.qTrial!==+arg)carryLargeMap(s)
          M.qTrial=+arg
          paintLargeMapSwitch()
        }
        break
      case 'normalPilot':if(active()&&superPilot){switchPilot();autoplay()}break
      case 'style':style=arg;autoplay();break
      case 'focusArmy':focus=+arg;autoplay();break
      case 'quiet':quiet=!!+arg;remember();autoplay();break
      case 'heroMode':heroMode=arg;remember();autoplay();break
      case 'suggestion':if(active())perform(M.ai(s,pilotOptions()));break
      case 'auto':if(active()){pilot=arg;recruit=null;undo=null;render();perform()}break
      case 'levels':chooseCampaign(arg);break
      case 'chronicles':M.showChronicles(ui(),id=>chronicles.get(bookSlot(id)));break
      case 'chronicle':M.showChronicle(ui(),M.books[arg],chronicles.get(bookSlot(arg)));break
      case 'beginChronicle':{
        const target=bookSlot(arg)
        const difficulty=Number(dialog.querySelector('[data-book-difficulty][aria-pressed=true]').dataset.bookDifficulty)
        const begin=()=>{
          const opening=M.startBook(arg,0,difficulty)
          slot=target
          start(opening,undefined,true)
        }
        if(hasSlot(target))confirmBox(L(M.books[arg].title),T('这会替换本战役的连战进度。','This will replace this campaign save.'),begin)
        else begin()
        break
      }
      case 'resumeChronicle':restoreSlot(chronicles.get(bookSlot(arg)),bookSlot(arg));break
      case 'bookTrial':
        if(extra===undefined)restoreSlot(chronicles.get(bookSlot(arg,true)),bookSlot(arg,true))
        else pickTrial(+extra,undefined,arg)
        break
      case 'tide':tideHall();break
      case 'newTide':{
        const d=Number(dialog.querySelector('[data-tide-difficulty][aria-pressed=true]').dataset.tideDifficulty)
        const begin=()=>{
          const opening=M.startTide(0,d)
          slot=tideKey
          start(opening,undefined,true)
        }
        if(hasSlot(tideKey))confirmBox(tideTitle(),T('已有未载入的海族存档。开启新战役会替换该进度。','An existing Tidekin save was not loaded. Replace it with a new campaign?'),begin)
        else begin()
        break
      }
      case 'resumeTide':restoreSlot(tideSave,tideKey);break
      case 'tideTrial':if(arg===undefined)restoreSlot(tideTrialSave,tideFreeKey);else pickTrial(+arg,undefined,'tide');break
      case 'trial':if(arg===undefined)restoreSlot(trialSave,freeKey);else pickTrial(+arg);break
      case 'oldFord':pickTrial(0,M.oldFord(Number(dialog.querySelector('[data-atlas-difficulty][aria-pressed=true]')?.dataset.atlasDifficulty??1)));break
      case 'campaign':restoreSlot(campaignSave,mainSlot);break
      case 'clan':atlas(+arg);break
      case 'profile':if(selected)M.showProfile(ui(),selected,cast);break
      case 'formation':if(active()&&ally(selected)&&!selected.acted)M.showFormation({...ui(),enterSite,combat,layerName},selected,+arg);break
      case 'prospect':M.showProfile({...ui(),returnTo:'filter:'+extra},M.twilightUnit(s,{type:arg,side:0,branch:0,perks:lord().perks}));break
      case 'compare':M.showProfile({...ui(),returnTo:'promote'},{...selected,id:undefined,branch:+arg});break
      case 'codex':M.showProfile(ui(),sample(arg,+extra[0],+extra[1]));break
      case 'wild':case 'wildAttack':M.showWild(ui(),+arg,+extra||0);break
      case 'findPact':{
        const pact=M.pactInfo(s)
        if(pact?.visible&&known(pact.unit))browse(pact.unit.z??0,pact.unit)
        break
      }
      case 'wildProfile':{
        const {unit}=M.wildInfo(s,+arg,selected?.id)
        if(!known(unit))break
        M.showProfile({...ui(),returnTo:'wild:'+arg},{type:unit.type,side:0,branch:+extra||0})
        break
      }
      case 'findWild':{
        const {unit}=M.wildInfo(s,+arg,selected?.id)
        if(known(unit))browse(unit.z,unit)
        break
      }
      case 'meet':if(active()&&ally(selected))perform({kind:'encounter',id:selected.id,den:+arg,attack:+extra});break
      case 'ability':
        if(!active()||!selected)return
        if(!M.skillTargets(s,selected.id,arg).length)return M.showProfile(ui(),selected,arg)
        cast=cast===arg&&!dialog.open?'':arg
        close();recruit=null;board.reveal(selected,true);render()
        break
      case 'castOn':M.confirmSkill(ui(),selected,arg,get(+extra));break
      case 'cast':if(active())perform({kind:'skill',id:selected.id,skill:arg,target:+extra});break
      case 'collection':collection();break
      case 'layer':browse(+arg);break
      case 'chart':chart();break
      case 'bag':bag();break
      case 'shard':{
        const p=map().loot[+arg]
        if(p?.item==='fragment'&&known(p))browse(p.z??0,p)
        break
      }
      case 'gate':{
        const p=map().portals[Number(arg.slice(0,-1))][arg.at(-1)]
        if(known(p))browse(p.z,p)
        break
      }
      case 'locate':if(M.fragments(s)===3)browse(map().treasure.z,map().treasure);break
      case 'story':story();break
      case 'help':help();break
      case 'lang':lang=T('en','zh');remember();render();menu();break
      case 'retry':confirmBox(T('重试本章','Retry chapter'),T('回到本章开始时的阵容和进度？','Restore the starting army for this chapter?'),()=>start(initial));break
      case 'retryNow':start(initial);break
      case 'reset':difficultyDialog(true);break
      case 'difficulty':difficultyDialog();break
      case 'newDifficulty':case 'changeDifficulty':{
        const fresh=action==='newDifficulty',d=+arg
        const label=M.difficultyNames(T)[d]
        const prompt=fresh?(book()?T('替换《'+L(book().title)+'》连战进度，从第一章开始？','Replace the '+L(book().title)+' campaign save and start over?'):
          tide()?T('替换海族战役进度，从第一章开始？','Replace the Tidekin campaign and start at chapter one?'):
          T('替换主线进度，从第一章开始？','Replace campaign progress and start at chapter one?')):
          T('按新难度从本章开局重来？本章内的进度会被替换。','Restart from the beginning of this chapter? Progress within it will be replaced.')
        confirmBox(label+' · '+L(fresh?campaignMaps()[0].title:map().title),prompt,()=>start(fresh?beginChapter(0,d):M.retryClassic(initial,d),undefined,true))
        break
      }
      case 'export':download();break
      case 'exportRivals':downloadRivals();break
      case 'import':$('#savefile').click();break
      case 'confirm':confirmed();break
      case 'result':finale();break
      case 'resume':perform();break
      case 'focus':board.reveal(selected,true);break
      case 'escort':
        if(escort.includes(+arg))escort=escort.filter(id=>id!==+arg)
        else {if(escort.length>=2)escort.shift();escort.push(+arg)}
        finale(true)
        break
      case 'advance':{
        const party=M.veterans(s,escort),bag=M.carryItems(s)
        if(level)return advanceLevel(party,bag)
        start(s.config?M.nextChapter(s,escort,choice):beginChapter(s.chapter+1,M.difficultyOf(s),Date.now(),party,bag),undefined,true)
        break
      }
      default:
        if(!active())return
        switch(action){
          case 'undo':
            if(undo){s=rival?rival.undo():undo.state;history=undo.history;const unit=get(undo.id);undo=null;save();tell('');select(unit,true)}
            break
          case 'travel':enterSite({kind:'travel',id:selected.id});break
          case 'recall':if(M.duskRecall(s,selected))perform({kind:'recall',id:selected.id});break
          case 'use':case 'equip':case 'unequip':perform({kind:action,id:selected.id,item:arg});break
          case 'filter':hire(+arg);break
          case 'cancel':select(selected);break
          case 'unit':
            if(cast&&board.skillTargets.includes(+arg))M.confirmSkill(ui(),selected,cast,get(+arg))
            else select(get(+arg),true)
            break
          case 'next':next();break
          case 'recruit':hire();break
          case 'hire':close();cast='';recruit=arg;selected=lord();board.reveal(selected,true);render();break
          case 'weapon':combat(get(attackChoice.target),+arg);break
          case 'fight':perform(attackChoice);break
          case 'promote':promote();break
          case 'branch':perform({kind:'promote',id:selected.id,branch:+arg});break
          case 'end':perform({kind:'end'});break
        }
    }
  }
  function switchPilot(){
    superPilot=!superPilot
    if(!superPilot)leaveLargeMap()
    remember()
    commands()
    if(!dialog.open)tell(superPilot?
      T('已切换为超级AI托管。点托管按钮开始。','Super Autoplay enabled. Tap Autoplay to start.'):
      T('已恢复普通AI托管。','Standard autoplay restored.'))
  }
  function resetTaps(){villageTaps=goldTaps=0}
  function tapResource(action){
    if(!active()||dialog.open||rival)return resetTaps()
    if(action==='villages'){
      villageTaps=goldTaps?1:villageTaps+1
      goldTaps=0
      return
    }
    goldTaps++
    if(villageTaps===12&&goldTaps===2){
      resetTaps()
      switchPilot()
      return
    }
    if(goldTaps<11)return
    resetTaps()
    const bonus=99999
    // Undoing a previous move must keep the bonus but undo the move's loot.
    for(const state of undo?[s,undo.state]:[s]){
      state.gold[0]+=bonus
      if(state.eco){
        const stock=M.ecoStock(state,0)
        for(const k of Object.keys(M.ecoResourceNames))stock[k]+=bonus
      }
    }
    save()
    render()
    M.sound('capture')
    tell((s.eco?T('金币与五种物资各','Gold and each material'):T('金币','Gold'))+' +'+bonus)
  }
  // A native button click covers mouse and touch without counting both
  // the touch event and its synthesized click.
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest('[data-do="gold"],[data-do="villages"]'))resetTaps()
    M.enableSound()
  })
  document.addEventListener('click',e=>{
    const action=e.target.closest('[data-do]')?.dataset.do
    if(action==='gold'||action==='villages')return tapResource(action)
    resetTaps()
    const lens=e.target.closest('[data-survey],[data-intel]')
    if(lens)return M.surveyClick(lens)
    if(action)dispatch(action)
    else if(e.target===dialog&&page!=='resume'){
      const b=dialog.getBoundingClientRect()
      if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close()
    }
  })
  dialog.addEventListener('cancel',e=>{e.preventDefault();if(page!=='resume')close()})
  document.addEventListener('keydown',e=>{
    M.enableSound()
    if(dialog.open||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return
    if(e.key!=='Enter')resetTaps()
    if(e.key==='Escape'&&pilot)return dispatch('stop')
    if(e.key==='Escape'&&station&&!recruit&&!cast){
      const exit=new KeyboardEvent('keydown',{key:e.key,bubbles:true,cancelable:true})
      if(!window.frameElement.dispatchEvent(exit))return
    }
    const action=({a:'autoplay',g:'overview',e:'economy',h:'academy',p:'puzzles',n:'next',u:'undo',r:'recruit',b:'bag',t:'chart',1:'layer:0',2:'layer:1',3:'layer:2',' ':'end','+':'in','-':'out','?':'help'})[e.key.toLowerCase()]
    if(e.key==='Escape'&&active())select(recruit||cast?selected:null)
    if(action?.startsWith('layer:')&&!$('#layers').querySelector(`[data-do="${action}"]`))return
    if(action){e.preventDefault();dispatch(action)}
  })
  M.board=board
  restore()
  if(station){
    station.setLocale=locale=>{
      if(lang===locale)return
      lang=locale
      render()
      if(page==='menu')menu()
      else if(page==='story')story()
      else if(page==='result')finale(true)
      else if(page==='autoplay')autoplay()
      else if(page==='help')help()
    }
    station.setMuted=muted=>{
      if(M.soundOn===!muted)return
      M.toggleSound(!muted)
      resources()
    }
    window.stationGame=station
  }
})()

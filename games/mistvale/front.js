// Standalone medium-map drill. Commands pass through the same engine as
// training. The recommendation is sampled once per blue turn, even in manual play.
;(() => {
  'use strict'
  const M=globalThis.MV
  const $=id=>document.getElementById(id)
  const board=M.createFrontView(pick,render)
  const modal=$('modal')
  const saveKey='mistvale-front-v1'
  // A local file frame may be opaque. Its browsing context name is
  // available even when inspecting the embedding page is disallowed.
  function embeddedLocale(){
    if(window.parent===window)return null
    if(window.name==='front-en'||window.name==='front-zh')return window.name.slice(6)
    try{
      const locale=window.frameElement?.dataset.locale
      return ['en','zh'].includes(locale)?locale:null
    }catch{return null}
  }
  // Two variants per mission, with all six player factions and biomes.
  const presets=[16,34,21,32,38,82,122,29]
  const themes={river:'marsh',forest:'autumn',pass:'ochre',delta:'tide',ridge:'zephyr',ruins:'dusk'}
  const maps={
    river:['交错河谷','Forked Vale'],forest:['林间双路','Twinwood'],delta:['桥群三角洲','Bridge Delta'],
    pass:['陆桥山口','Landbridge Pass'],ridge:['双脊高地','Twin Peaks'],ruins:['城垒废墟','Broken Walls']
  }
  const formations={line:['前线列阵','Line'],spread:['分兵','Spread'],pincer:['夹击','Pincer']}
  const tasks={
    commander:['斩首','Hunt'],beacons:['夺取烽火','Beacons'],villages:['争夺村庄','Villages'],hold:['守城','Siege']
  }
  const styles={
    line:['均衡推进','Steady advance'],spear:['集火斩首','Focus fire'],screen:['护主拦截','Intercept'],
    wings:['分路夺点','Split capture'],rally:['收拢疗伤','Regroup'],ordinary:['普通 AI','Standard AI']
  }
  const landNames={
    '.':['平原','Plains'],r:['道路','Road'],f:['森林','Forest'],h:['丘陵','Hills'],m:['山峰','Peak'],
    w:['水域','Water'],b:['桥梁','Bridge'],k:['主堡','Keep'],c:['城墙','Rampart'],v:['村庄','Village']
  }
  const icons={
    map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
    book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
    fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
    aim:'M12 2v5m0 10v5M2 12h5m10 0h5M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0',
    play:'M6 4l13 8-13 8z',pause:'M8 4v16M16 4v16',step:'M4 4l11 8-11 8zM19 4v16'
  }
  let s,map,meta,seed,enemy='line',language=embeddedLocale()??'zh',demo=false,running=false,timer
  let orders=[],plans=[],logs=[],trail=[],dest,skill,targetId,unitId,moves,targets,notice
  const T=(zh,en)=>language==='zh'?zh:en
  const L=obj=>Array.isArray(obj)?T(...obj):obj[language]
  const pct=n=>Math.round(n*100)+'%'
  const xy=p=>String.fromCharCode(65+p.x)+(p.y+1)
  const label=u=>L(M.stats(u).name)
  const clan=i=>L(M.clans[i].name)
  const land=p=>L(landNames[map.tiles[p.y][p.x]])
  const get=id=>s.units.find(u=>u.id===id)
  const team=()=>s.units.filter(u=>!u.side)
  const manual=()=>s.phase==='playing'&&!demo&&!s.side
  const automatic=()=>s.phase==='playing'&&(demo?running:s.side)
  const round=n=>T('第 '+n+' 回合','Turn '+n)
  const color=side=>side?'red':'blue'
  const sideName=side=>side?T('红方','Red'):T('蓝方','Blue')
  const pair=fn=>[fn(false),fn(true)]
  function button(id,text,icon){
    const b=$(id)
    b.title=text;b.setAttribute('aria-label',text)
    b.innerHTML=icon?`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[icon]}"/></svg><span>${text}</span>`:text
  }
  function translate(){
    document.documentElement.lang=T('zh-CN','en')
    $('brand').textContent=T('雾河战记','Mistvale')
    $('edition').textContent=T('军团试炼','Legion Trials')
    document.title=$('brand').textContent+' · '+$('edition').textContent
    button('language',T('EN','中文'))
    button('maps',T('更换战场','Battlefields'),'map')
    button('guide',T('玩法','Guide'),'book')
    button('fit',T('全图','Fit'),'fit')
    button('center',T('定位','Focus'),'aim')
    button('radar',T('小地图','Minimap'),'map')
    for(const id of ['in','out']){
      const title=id==='in'?T('放大','Zoom in'):T('缩小','Zoom out')
      $(id).title=title;$(id).setAttribute('aria-label',title)
    }
    button('log',T('战报','Log'))
    button('step',T('单步','Step'),'step')
    button('hand',T('接手','Take over'))
    button('nextUnit',T('下一队','Next unit'))
    $('pilot').className='secondary'
    const speed=$('speed').value||'1'
    $('speed').setAttribute('aria-label',T('演示速度','Playback speed'))
    $('speed').innerHTML=[1,2,4,8].map(n=>`<option value="${n}">${T('速度','Speed')} ${n}×</option>`).join('')
    $('speed').value=speed
    $('hint').textContent=T('金色虚线标记目标。拖动平移，滚轮或双指缩放，点击小地图跳转。','Gold dashes mark objectives. Drag to pan, scroll or pinch to zoom. Tap the minimap to jump.')
  }

  function goals(){
    const sites=M.frontSites(map)
    return meta.task==='commander'?s.units.filter(u=>u.type==='leader'&&u.side):
      meta.task==='hold'?[sites.keep]:sites.goals
  }
  function objective(){
    const {current,required}=M.progress(s)
    const enemy=goals()[0]
    const progress=meta.task==='commander'&&enemy?'HP '+enemy.hp+' / '+M.stats(enemy).hp:current+' / '+required
    const text={
      commander:T('在时限内击败红方领主，同时保护己方领主。','Defeat the red lord before time runs out. Keep yours alive.'),
      beacons:T('占领指定的三座烽火村，并守到红方回合结束。','Hold all three marked villages through the end of Red’s turn.'),
      villages:T('占领任意四座村庄，并守到红方回合结束。','Hold any four villages through the end of Red’s turn.'),
      hold:T('守住金框主堡，保护领主至最后一回合结束。','Protect the marked keep and your lord through the last turn.')
    }[meta.task]
    return `<div class="pair"><b>${L(tasks[meta.task])}　${progress}</b><span>›</span></div><small>${text}</small>`
  }
  function outcome(){
    if(s.phase==='won')return T('任务达成','Victory')
    return s.reason==='leader'?T('领主阵亡','Lord fallen'):s.reason==='fort'?T('主堡失守','Keep lost'):T('回合耗尽','Time expired')
  }
  function planTurn(){
    if(s.phase!=='playing'||s.side||plans.at(-1)?.round===s.round)return
    plans.push({round:s.round,...M.frontPlan(s)})
  }
  function renderControls(){
    const done=s.phase!=='playing',plan=plans.at(-1)
    $('mode').textContent=done?outcome():demo?(running?T('超级 AI 示范','Super AI demo'):T('示范已暂停','Demo paused')):
      s.side?T('对手行动中','Opponent playing'):T('手动指挥','Manual command')
    button('pilot',done?T('再战本图','Replay'):automatic()?T('暂停','Pause'):demo?T('继续','Resume'):T('超级 AI 示范','Super AI demo'),automatic()?'pause':'play')
    $('hand').hidden=done||!demo
    $('step').disabled=!!automatic()||done
    $('speed').disabled=done
    $('strategy').innerHTML=`<div class="pair"><b>${round(plan.round)} · ${L(styles[plan.style])}</b><span>›</span></div>
      <small>${L(plan.reason)}</small>`
    $('strategy').title=T('查看各回合策略评分','Inspect turn scores')
    $('nextUnit').hidden=!manual()
    $('end').hidden=!manual()&&!done
    button('end',done?T('查看结果','View result'):T('结束回合','End turn'))
  }
  function renderArmy(u){
    const own=team(),army=$('army')
    army.style.setProperty('--army',own.length)
    army.innerHTML=own.map(v=>`<button data-pick="${v.id}" class="${v===u?'on':v.acted&&!s.side?'spent':''}"
      aria-label="${label(v)}" title="${label(v)} · HP ${v.hp}"><canvas width="80" height="80"></canvas>
      <i style="--hp:${pct(v.hp/M.stats(v).hp)}"></i><b>${M.promotable(v)?'↑':v.acted&&!s.side?'✓':''}</b></button>`).join('')
    Array.from(army.querySelectorAll('canvas')).forEach((canvas,i)=>board.portrait(canvas,own[i]))
    $('stats').hidden=!u
    if(!u)return
    const r=M.stats(u),def=M.combatProfile(s,u)
    const state=M.skillEffects(s,u).list.map(e=>L(e.name)).join(' · ')
    let actions=''
    if(manual()&&!u.acted)actions=M.abilities(u).map(id=>
      `<button data-skill="${id}" class="${id===skill?'armed':''}">${L(M.skills[id].name)} · ${M.skillCost(id)} SP</button>`).join('')
    if(manual()&&M.promotable(u))actions+=[1,2].map(branch=>
      `<button data-promote="${branch}" class="up">↑ ${L(M.stats({...u,branch}).name)}</button>`).join('')
    $('stats').innerHTML=`<div class="pair"><h3 class="${color(u.side)}">${label(u)}</h3>
      <span>${xy(u)} · ${land(u)}</span></div>
      <div class="statline"><b>HP ${u.hp}/${r.hp}</b><span>${T('移动','MP')} ${u.mp}/${r.mp}</span><span>SP ${M.skillPoints(u)}/${M.skillCap(u)}</span></div>
      <div class="statline lite"><span>${T('物防','Armor')} ${def.physicalDefense}%</span><span>${T('魔防','Ward')} ${def.magicDefense}%</span>
      <span>${T('闪避','Dodge')} ${M.evasion(s,u)}%</span><span>${T('射程','Range')} ${r.reach}</span></div>
      <div class="statline">${r.attacks.map(w=>'<span>'+L(w.name)+' '+w.damage+'×'+w.strikes+'</span>').join('')}
      ${u.branch?'':'<small>XP '+u.xp+'/'+r.xp+'</small>'}</div>
      ${state?'<small class="gold">'+state+'</small>':''}${actions?'<div class="buttons">'+actions+'</div>':''}`
  }
  const weapon=a=>a.damage+'×'+a.strikes+' · '+a.chance+'%'
  const heading=title=>`<div class="pair"><h4>${title}</h4><button class="plain" data-cancel>${T('取消','Cancel')} ×</button></div>`
  function options(u,v){
    if(!manual())return ''
    if(skill){
      const info=M.skillInfo(u,skill,undefined,s)
      const chance=v&&M.skillPreview(s,u.id,skill,v.id)?.chance
      const prompt=targets.length?T('点选高亮目标。','Pick a highlighted unit.'):T('没有合适的目标，或技能点不足。','No valid target or insufficient SP.')
      return heading(label(u)+' · '+L(info.name))+'<small>'+L(info.description)+'</small>'+
        (v?`<button class="primary wide" data-cast>${T('施放于','Cast on')} ${label(v)} · ${M.skillCost(skill)} SP${chance?' · '+T('命中 ','Hit ')+chance+'%':''}</button>`:'<p>'+prompt+'</p>')
    }
    if(v){
      const list=M.stats(u).attacks.map((w,i)=>{
        const odds=M.preview(s,u.id,v.id,i)
        if(!odds)return ''
        const {attacker:a,defender:d}=odds,r=M.exchangeOdds(u,v,odds)
        const counter=d?(odds.first?T('敌先手','Enemy first'):T('反击','Counter'))+' '+weapon(d):T('无反击','No counter')
        return `<button class="option" data-attack="${i}">
          <div class="pair"><b class="gold">${L(w.name)} · ${T('攻击','Strike')}</b><b>${weapon(a)}</b></div>
          <small>${counter} · ${T('暴击','Crit')} ${a.crit}% · ${T('会心','Precision')} ${a.precision||0}%</small>
          <small>${T('预计造成','Deal')} ${r.dealt.toFixed(1)} · ${T('承受','Take')} ${r.taken.toFixed(1)} · ${T('击败','KO')} ${pct(r.kill)}</small></button>`
      }).join('')
      return heading(label(u)+' → <span class="red">'+label(v)+'</span>')+
        `<small>HP ${v.hp} · ${land(v)} · ${T('闪避','Dodge')} ${M.evasion(s,v)}% · ${T('射程','Range')} ${M.stats(v).reach}</small>`+
        (list||'<p>'+T('暂无攻击机会。检查射程、视线和行动状态。','No strike available. Check range, line of sight and action status.')+'</p>')
    }
    if(dest)return heading(label(u)+' → '+land(dest)+' '+xy(dest))+
      `<button class="primary wide" data-go>${T('确认移动','Move')} · ${dest.cost} MP · ${T('闪避','Dodge')} ${M.evasion(s,{...u,x:dest.x,y:dest.y})}%</button>`
    if(M.promotable(u))return T('选择晋升路线可恢复全部生命。','Choose a promotion to restore all HP.')
    return u.acted?T('已行动。切换到另一队或结束回合。','Already acted. Choose another unit or end turn.'):
      T('点亮点预览移动，点红方查看攻击和反击。','Tap a dot to preview movement or a foe to check strikes and counters.')
  }
  function render(){
    const u=get(unitId),v=get(targetId)
    moves=manual()&&u&&!u.acted&&!skill?M.moves(s,u.id):[]
    targets=manual()&&u?(skill?M.skillTargets(s,u.id,skill):M.targets(s,u.id)):[]
    $('meta').textContent=L(maps[meta.terrain])+' · '+L(formations[meta.formation])+' · #'+seed
    $('title').innerHTML=`<span class="blue">${clan(meta.race)}</span> <small>VS</small> <span class="red">${clan(meta.enemyRace)}</span>`
    $('clock').innerHTML=`<b>${round(s.round)} / ${map.limit}</b><span>${T(['黎明','白昼','黄昏','夜晚'],['Dawn','Day','Dusk','Night'])[M.time(s)]} · ${map.w}×${map.h}</span>`
    $('objective').innerHTML=objective()
    $('side').textContent=s.phase!=='playing'?outcome():sideName(s.side)+T('行动',' to act')+' · '+team().length+' vs '+(s.units.length-team().length)
    $('side').className=s.phase==='playing'?color(s.side):'gold'
    $('message').textContent=notice?L(notice):logs.length?L(logs.at(-1).text):T('你指挥蓝方。点击头像或地图上的单位开始。','Command Blue. Select a portrait or a unit on the map.')
    renderControls()
    renderArmy(u)
    $('choice').innerHTML=options(u,v)
    document.querySelector('aside').classList.toggle('manual',manual())
    $('commands').classList.toggle('preview',manual()&&!!(skill||dest||v))
    $('layout').dataset.state=s.phase
    $('layout').dataset.turn=s.round
    $('layout').dataset.side=s.side
    board.draw({s,moves,targets,goals:goals(),unit:u,target:v,dest,trail,
      cellTitle:(p,v,m)=>xy(p)+' · '+land(p)+(v?' · '+label(v)+' HP '+v.hp:m?' · '+m.cost+' MP':'')})
  }
  function dialog(title,body){
    clearTimeout(timer)
    modal.innerHTML=`<div class="dialog-row"><h2 id="heading">${title}</h2><button id="close" aria-label="${T('关闭','Close')}">×</button></div><div id="body">${body}</div>`
    if(!modal.open)modal.showModal()
    modal.scrollTop=0
    $('close').onclick=()=>modal.close()
  }
  function showPlans(){
    const rows=[...plans].reverse().map(plan=>{
      const values=Object.values(plan.scores),low=Math.min(0,...values),high=Math.max(0,...values)
      const bar=key=>{
        const score=plan.scores[key]
        const width=high===low?50:6+94*(score-low)/(high-low)
        return `<div class="intent ${key===plan.style?'gold':''}"><span>${L(styles[key])}</span>
          <i style="--value:${width}%"></i><em>${score>0?'+':''}${score.toFixed(1)}</em></div>`
      }
      return `<div class="box"><div class="pair"><b>${round(plan.round)}</b><b class="gold">${L(styles[plan.style])}</b></div>
        <p>${L(plan.reason)}</p>${M.frontStyles.map(bar).join('')}</div>`
    }).join('')
    dialog(T('蓝方策略记录','Blue strategy history'),`<p class="hint">${T('每回合开始时，模型比较五种部署。数值表示与当轮均分的差距，条形按当轮高低排列，不能当作胜率。金色为建议，手动指挥时由你决定如何行动。','The model compares five plans at the start of each turn. Scores show differences from that turn’s mean. Bars scale from lowest to highest within a turn. These scores do not predict win rates. Gold marks the recommendation. Manual orders remain yours.')}</p>${rows}`)
  }
  function mapPicker(){
    const cards=presets.map(id=>{
      const m=M.frontMap(id),t=m.frontMeta
      return `<button data-seed="${id}" class="${id===seed?'current':''}">
        <b><em>#${id}</em>${L(tasks[t.task])}</b>${L(maps[t.terrain])}
        <small>${clan(t.race)} · ${clan(t.enemyRace)}</small><small>${m.w}×${m.h} · ${m.limit} ${T('回合','turns')}</small></button>`
    }).join('')
    const opponents=[...M.frontStyles,'ordinary'].map(id=>`<option value="${id}" ${id===enemy?'selected':''}>${L(styles[id])}</option>`).join('')
    dialog(T('选择战场','Battlefields'),`<p class="hint">${T('选择下方战场或输入种子开局。新一局会替换当前进度。','Pick a battlefield or enter its seed. Starting a new match replaces the current one.')}</p>
      <p class="pair"><label for="enemy">${T('红方策略','Red strategy')}</label><select id="enemy">${opponents}</select></p>
      <form id="newGame"><label for="seed">${T('战场种子','Battlefield seed')}</label><div class="buttons">
        <input id="seed" type="number" min="0" max="4294967295" step="1" inputmode="numeric" required value="${seed}">
        <button type="button" id="random">${T('随机','Random')}</button><button class="primary">${T('开始','Start')}</button></div></form>
      <h3>${T('精选战场','Featured maps')}</h3><div class="cards">${cards}</div>`)
    $('random').onclick=()=>{$('seed').value=crypto.getRandomValues(new Uint32Array(1))[0]}
    $('newGame').onsubmit=e=>{e.preventDefault();start($('seed').valueAsNumber,$('enemy').value)}
    modal.querySelectorAll('[data-seed]').forEach(b=>b.onclick=()=>start(+b.dataset.seed,$('enemy').value))
  }
  function showGoals(){
    const markers=goals()
    const buttons=markers.map((p,i)=>{
      const side=s.villages[M.villageKey(p)]
      const owner=side===undefined?'':' · '+sideName(side)
      return `<button data-site="${i}">${xy(p)} · ${land(p)}${owner}</button>`
    }).join('')
    const arrivals=map.waves.filter(w=>w.round>s.round).map(w=>round(w.round)+' · '+w.spawns.map(xy).join(', ')).join(' / ')
    dialog(T('作战目标','Objectives'),`<div class="box">${objective()}</div><p>${T('蓝方领主阵亡立即失败。非斩首任务中，击败红方领主仍须完成地图目标。','Losing the blue lord ends the battle. Outside Hunt missions, defeating the red lord does not finish the objective.')}</p>
      <div class="buttons">${buttons}</div><h3>${T('战场情报','Intelligence')}</h3>
      <p>${L(maps[meta.terrain])} · ${L(formations[meta.formation])} · #${seed}</p>
      <p class="blue">${clan(meta.race)}</p><p>${L(M.clans[meta.race].trait)}</p>
      <p class="red">${clan(meta.enemyRace)} · ${L(styles[enemy])}</p><p>${L(M.clans[meta.enemyRace].trait)}</p>
      ${arrivals?'<p class="gold">'+T('预计红方增援','Expected red reserves')+' · '+arrivals+'</p>':''}`)
    modal.querySelectorAll('[data-site]').forEach(b=>b.onclick=()=>{
      modal.close()
      board.focus(markers[+b.dataset.site])
    })
  }
  function guide(){
    dialog(T('军团试炼','Legion Trials'),`<h3>${T('手动指挥','Manual command')}</h3>
      <p>${T('你是蓝方。点击顶部目标，查看需要保护或攻占的位置。金色王冠是领主。点击蓝方单位或头像切换队伍。','You command Blue. Open the objective to locate key hexes. Crowns mark lords. Tap a blue unit or its portrait to select it.')}</p>
      <p>${T('亮点表示可移动格，点选预览路线，再点同格或确认移动。可分段移动。红框是可攻击的敌军。点敌人预览，选择武器出手。数字依次为单击伤害、次数和初始命中率。','Tap a dot to preview the path and tap again to move. Movement can be split. Select a red-outlined enemy for a preview. Choose a weapon to strike. The numbers show damage per strike, strike count and initial accuracy.')}</p>
      <p>${T('点击技能查看消耗和目标，点亮框单位再确认。攻击或施法会结束该单位的行动。出现上箭头时可以晋升回血。','Tap a skill, select a highlighted target and confirm. Striking or casting spends your unit’s action. An up arrow means you can promote to heal.')}</p>
      <h3>${T('观察超级 AI','Watch Super AI')}</h3>
      <p>${T('示范从当前局面继续。蓝方每轮采用一套策略，点击建议查看历轮评分。暂停后可以逐条执行，或在蓝方回合接手。换战场时可指定红方的固定策略。','The demo continues this match. Blue chooses a style once per turn. Open the suggestion for the score history. Pause to step through orders or take over on Blue’s turn. Choose a fixed Red style in Battlefields.')}</p>
      <p class="hint">${$('hint').textContent} ${T('试炼进度与主战役、竞技场相互独立。','This exercise is independent of the campaign and arena.')}</p>`)
  }
  function showLog(){
    const rows=[...logs].reverse().map(e=>`<div class="logline"><small>${round(e.round)} · </small>
      <b class="${color(e.side)}">${sideName(e.side)}</b>　${L(e.text)}</div>`).join('')
    dialog(T('战报','Battle log'),rows||T('尚无行动。','No orders yet.'))
  }
  function result(){
    dialog(outcome(),`<div class="box">${objective()}</div>
      <p>${round(s.round)} · ${L(maps[meta.terrain])} · #${seed}</p>
      <p>${T('剩余兵力','Survivors')}　<span class="blue">${clan(meta.race)} ${team().length}</span> / <span class="red">${clan(meta.enemyRace)} ${s.units.length-team().length}</span></p>
      <div class="buttons"><button id="history">${T('策略记录','Plans')}</button><button id="restart">${T('再战','Replay')}</button>
        <button id="choose" class="primary">${T('换图','Maps')}</button></div>`)
    $('history').onclick=showPlans
    $('restart').onclick=()=>start(seed,enemy)
    $('choose').onclick=mapPicker
  }
  function cancel(){
    skill='';dest=null;targetId=null;notice=null;trail=[]
  }
  function selectNext(){
    const own=team(),index=own.findIndex(u=>u.id===unitId)
    const ring=own.slice(index+1).concat(own.slice(0,index+1))
    unitId=(ring.find(u=>M.promotable(u)||!u.acted)??ring[0])?.id
  }
  function updateSelection(){
    render()
    if(manual()&&matchMedia('(max-width:845px) and (min-height:580px)').matches){
      $(skill||dest||targetId?'choice':'board').scrollIntoView({block:'nearest'})
    }
  }
  function pick(p){
    const hit=s.units.find(u=>u.x===p.x&&u.y===p.y)
    if(manual()&&skill&&targets.includes(hit?.id)){
      targetId=hit.id
    }else if(!manual()||skill){
      if(hit&&!manual()&&!automatic())unitId=hit.id
      notice=pair(english=>xy(p)+' · '+landNames[map.tiles[p.y][p.x]][+english]+(hit?' · '+M.stats(hit).name[english?'en':'zh']+' HP '+hit.hp:''))
    }else if(hit){
      cancel()
      if(hit.side)targetId=hit.id
      else unitId=hit.id
    }else if(dest&&dest.x===p.x&&dest.y===p.y){
      return move()
    }else{
      cancel()
      dest=moves.find(m=>m.x===p.x&&m.y===p.y)
      if(!dest)notice=pair(english=>xy(p)+' · '+landNames[map.tiles[p.y][p.x]][+english]+(english?' · Out of reach':' · 无法抵达'))
    }
    updateSelection()
  }
  const move=()=>issue({kind:'move',id:unitId,x:dest.x,y:dest.y,z:0})
  $('commands').onclick=e=>{
    const b=e.target.closest('button')
    if(!b||b.disabled)return
    if(b.id==='end'&&s.phase!=='playing')return result()
    if(!manual()&&b.dataset.pick&&!automatic()){
      unitId=+b.dataset.pick;board.focus(get(unitId));render()
      return
    }
    if(!manual())return
    const d=b.dataset
    if('go' in d)return move()
    if('attack' in d)return issue({kind:'attack',id:unitId,target:targetId,attack:+d.attack})
    if('cast' in d)return issue({kind:'skill',id:unitId,target:targetId,skill})
    if('promote' in d)return issue({kind:'promote',id:unitId,branch:+d.promote})
    if(b.id==='end')return issue({kind:'end'})
    cancel()
    if(d.pick){unitId=+d.pick;board.focus(get(unitId))}
    if(b.id==='nextUnit'){selectNext();board.focus(get(unitId),true)}
    if(d.skill)skill=d.skill
    updateSelection()
  }

  function logOrder(action,events,before,u,v){
    const movement=events.find(e=>e.kind==='move')
    if(movement)trail=[movement.from,...movement.path]
    else if(u&&v)trail=[u,v]
    const damage=id=>events.filter(e=>e.kind==='strike'&&e.id===id).reduce((sum,e)=>sum+e.damage,0)
    const text=pair(english=>{
      const lang=english?'en':'zh',name=u=>M.stats(u).name[lang]
      if(action.kind==='end')return english?'End turn':'结束回合'
      if(action.kind==='promote')return (english?'Promote to ':'晋升为')+name(u)
      if(movement)return name(u)+' · '+xy(movement.from)+' → '+xy(u)+' · '+landNames[map.tiles[u.y][u.x]][+english]
      const effect=action.kind==='skill'?M.skills[action.skill].name[lang]+(events.some(e=>e.miss)?(english?' · Miss':' · 未命中'):''):
        (english?'Dealt ':'造成 ')+damage(u.id)+(english?' · Taken ':' · 承受 ')+damage(v.id)
      return name(u)+' → '+name(v)+' · '+effect+(events.some(e=>e.kind==='death')?(english?' · Unit lost':' · 单位阵亡'):'')
    })
    logs.push({...before,text})
  }
  // Rebuild only from accepted game orders. Never restore serialized state,
  // UI content, random results or tactical recommendations from storage.
  function apply(action){
    const u=get(action.id),v=get(action.target),before={side:s.side,round:s.round}
    const events=M.act(s,action)
    if(!events)return false
    orders.push(action)
    cancel()
    logOrder(action,events,before,u,v)
    if(action.kind==='end'||!get(u?.id))unitId=s.units.find(x=>x.side===s.side)?.id
    else unitId=u.id
    planTurn()
    return true
  }
  function save(){
    try{
      localStorage.setItem(saveKey,JSON.stringify({seed,enemy,language,orders,demo}))
      $('saved').textContent=T('进度已保存在本机','Saved locally')
    }catch{$('saved').textContent=T('此浏览器无法保存进度','Storage unavailable')}
  }
  function issue(action){
    clearTimeout(timer)
    if(!action||!apply(action)){
      demo=true;running=false;cancel()
      notice=['指令无效，已暂停。可接手或重新开局。','Invalid order. Paused. Take over or restart.']
      render();return
    }
    save()
    render()
    board.focus(get(action.target)??get(unitId),true)
    if(s.phase!=='playing')return result()
    schedule()
  }
  function step(){
    const action=s.side&&enemy==='ordinary'?M.ai(s):M.frontAction(s,s.side?enemy:plans.at(-1).style)
    issue(action)
  }
  function schedule(){
    clearTimeout(timer)
    if(automatic()&&!modal.open&&!document.hidden)timer=setTimeout(step,720/+$('speed').value)
  }
  function toggle(next,play){
    cancel()
    demo=next;running=play
    if(manual()&&get(unitId)?.side!==0)selectNext()
    save();render();schedule()
    if(matchMedia('(max-width:845px) and (min-height:580px)').matches){
      const top=$('board').getBoundingClientRect().top
      if(top<0)window.scrollBy(0,top-4)
    }
  }
  function start(id,opponent,previous){
    clearTimeout(timer)
    modal.close()
    seed=id;enemy=opponent
    ;({s,map,meta}=M.makeFront(seed))
    orders=[];plans=[];logs=[];demo=!!previous?.demo;running=false
    unitId=team()[0].id
    cancel()
    planTurn()
    if(previous){
      for(const action of previous.orders){
        if(!['attack','promote','move','skill','end'].includes(action.kind)||!apply(action))throw Error('Incompatible drill')
      }
    }
    board.mount({...map,theme:themes[meta.terrain]})
    render()
    save()
    schedule()
  }
  $('language').onclick=()=>{language=T('en','zh');translate();render();save()}
  $('guide').onclick=guide
  $('maps').onclick=mapPicker
  $('strategy').onclick=showPlans
  $('objective').onclick=showGoals
  $('log').onclick=showLog
  $('center').onclick=()=>board.focus(get(unitId))
  $('speed').onchange=schedule
  $('pilot').onclick=()=>s.phase!=='playing'?start(seed,enemy):toggle(true,!automatic())
  $('hand').onclick=()=>toggle(false,false)
  $('step').onclick=()=>{toggle(true,false);step()}
  modal.onclose=schedule
  document.addEventListener('visibilitychange',schedule)
  try{
    const previous=JSON.parse(localStorage.getItem(saveKey))
    if(previous&&Object.hasOwn(styles,previous.enemy)&&Array.isArray(previous.orders)&&previous.orders.length<=1200){
      language=embeddedLocale()??(previous.language==='en'?'en':'zh')
      translate()
      start(previous.seed,previous.enemy,previous)
      return
    }
  }catch{ /* Storage is optional, and old drills may have different rules. */ }
  translate()
  start(16,'line')
})()

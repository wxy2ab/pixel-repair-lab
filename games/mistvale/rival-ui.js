// Dialogs of 对手模式: the setup, who sits at the table, and the result.
// The match itself lives in rival-match.js.
;(() => {
  'use strict'
  const M=globalThis.MV
  const levels=T=>({
    plain:[T('常规','Standard'),T('不推演，边打边想。随时开局。','No planning ahead. Starts at once.')],
    archived:[T('推演','Foresight'),T('开局前把几种打法各试打多遍，挑胜算最高的。','Plays several openings through in its head and takes the most promising.')],
    wide:[T('深度推演','Deep foresight'),T('多试一倍打法。想得最久，也最难对付。','Tries twice as many openings. The slowest and the hardest to beat.')],
  })
  M.rivalLevel=(T,level)=>levels(T)[level][0]
  // The routes of a rival, as told after the match. Several names act together, the first one goes first.
  const routes={
    guild:['先建会馆招英雄','Heroes from an early hall'],line:['扩充远程部队','More ranged troops'],
    caravan:['市场和主城优先','Market and keep first'],foundry:['市场和矿场优先','Market and quarry first'],
    raid:['第 5 回合突袭','Raid from round 5'],needle:['小队直取领主','A small team at the lord'],
    late:['攒足兵力再出击','A late, larger strike'],relief:['先守住领主','Relief for the lord first'],
    rapid:['弓手急攻','Fast archers'],rider:['骑手急攻','Fast riders'],band:['小队急攻','A fast warband'],
    short:['弓手急攻，不成即收','Fast archers, brief'],covered:['隐蔽接近','A covered approach'],
    shelter:['护住领主再进攻','Shelter the lord, then strike'],detour:['绕路侧袭','A detour to the flank'],
    surprise:['备足号角后突袭','Horns, then a surprise'],wheel:['击败一方后转攻','Wheel after each victory'],
    chase:['击败一方后追击','Give chase after a victory'],rampart:['加固据点','Fortify the sites'],
    cache:['先收集物资','Supplies first'],stores:['备足号角再出击','Horns before the march'],
    early:['第 5 回合进军','March from round 5'],reserve:['第 7 回合进军','March from round 7'],
    selector:['随局势换打法','Change with the board'],prior:['稳步推进','A steady advance'],base:['见招拆招','Play as it comes'],
  }
  const strategies={reserve:['留预备队','Keep a reserve'],levy:['先扩军','Raise troops first'],guard:['先守领主','Guard the lord first'],
    battery:['集中远程火力','Mass the shooters'],finish:['尽快决胜','Force the decision']}
  function opening(T,arm){
    return arm.split('+').map(name=>{
      const [kind,x]=name.split('/')
      const words=kind==='plan'?strategies[x]:kind==='old'?['前期换用旧版指挥','An older commander at first']:routes[name]
      return words?T(...words):name
    }).join(T('，',', '))
  }
  const share=x=>Math.round(100*x)+'%'
  // A few playouts never make it certain.
  const odds=(T,x)=>x>.99?T('超过 99%','more than 99%'):x<.01?T('不到 1%','less than 1%'):T(' ','')+share(x)
  const seconds=(T,p)=>p.seconds===null||p.seconds<2?'':T(' · 约 '+p.seconds+' 秒',' · about '+p.seconds+' s')

  // One line in the panel of the player as long as a rival has not made up its mind.
  M.rivalMind=({T,icon,army},match)=>{
    const p=match.progress()
    if(!p)return ''
    const who=match.waiting?army(match.state.side):T('对手','Rivals')
    return `<div class="rival-mind" role="status" style="--part:${share(p.part)}">${icon('pilot')}<span>${who}${T('正在推演开局 ',' planning ahead ')}${share(p.part)}${seconds(T,p)}</span></div>`
  }

  function setup(ui,launch,draft,{resume=false,z=0,error=''}={}){
    const {box,bind,dialog,T,L,icon,btn,army}=ui,threads=M.rivalThreads()
    if(!threads)draft={...draft,level:'plain'}
    const texts=levels(T),city=draft.mode==='city',options=M.rivalOptions
    const project=city&&{either:['建成商路或灯塔','complete a trade route or a beacon'],trade:['建成万里商路','complete the trade route'],beacon:['建成星辉灯塔','complete the beacon']}[draft.project]
    const aims=[draft.victory==='eliminate'?['全歼所有对手','eliminate every rival']:['守住自己的领主，击败所有敌方领主','keep your lord alive and defeat every other lord'],
      city&&['控制 '+draft.buildings+' 座建筑','hold '+draft.buildings+' buildings'],project].filter(Boolean)
    let map=null
    try{map=M.rivalMap(draft)}catch(e){
      console.error(e)
      error||=T('这个种子排不出地图，请换一张。','No map for this seed. Please reroll.')
    }
    const labels={
      rivals:T(['1 个对手','2 个对手','3 个对手'],['1 rival','2 rivals','3 rivals']),
      order:T(['我先走','我最后走','随机'],['I go first','I go last','Random']),
      size:T(['巨型 33×25','超巨型 41×31'],['Huge 33×25','Giant 41×31']),
      mode:[M.modeLabel(T,'war'),M.modeLabel(T,'city')],
      victory:T(['击败领主','全歼部队'],['Defeat lords','Eliminate all']),
      fog:T(['无迷雾','局部迷雾','全图迷雾'],['Clear','Partial fog','Full fog']),
      richness:T(['稀缺','丰饶','富足'],['Scarce','Normal','Rich']),
      project:T(['不要求','商路或灯塔','万里商路','星辉灯塔'],['None','Choose in play','Trade route','Beacon']),
      pace:T(['不限次数','每回合 3 次','每回合 1 次'],['Unlimited','3 per turn','1 per turn']),
    }
    const choose=(key,name)=>`<label>${name}<select name="${key}">${options[key].map((v,i)=>
      `<option value="${i}" ${draft[key]===v?'selected':''}>${labels[key]?.[i]??v}</option>`).join('')}</select></label>`
    const people=side=>`<label style="--side:${M.colors[side]}"><span class="rival-name">${side?army(side):T('我方','You')}</span><select data-side="${side}">
      <option value="-1">${T('随机种族','Any people')}</option>${M.scenarioOptions.race.map(r=>
      `<option value="${r}" ${draft.peoples[side]===r?'selected':draft.peoples.slice(0,draft.rivals+1).includes(r)?'disabled':''}>${L(M.clans[r].name)}</option>`).join('')}</select></label>`
    const scores=M.rivalScores(),played=options.level.filter(k=>scores[k].some(Boolean))
    const planes=map?M.realms(map):[0]
    if(!planes.includes(z))z=planes[0]
    box('generator rival',T('对手模式','Rival match'),`
      <p class="rule-line">${T('和最强的 AI 下一局。它与你用同样的资源和规则，看不到迷雾后的部队，也不知道骰子。',
        'Play the strongest AI. It has your resources and your rules. It cannot see through the fog and does not know the dice.')}</p>
      <div class="kinds rival-levels">${options.level.map((k,i)=>`<button class="landscape realm${[0,1,2][i]}" data-level="${k}" aria-pressed="${k===draft.level}" ${k!=='plain'&&!threads?'disabled':''}>
        <span><b>${texts[k][0]}</b><small>${texts[k][1]}</small></span></button>`).join('')}</div>
      ${threads?'':`<p class="muted">${T('这个页面是从文件夹直接打开的，浏览器不让它开后台线程，所以对手无法推演。请改用单文件版或网站版。',
        'This page was opened from a folder, where the browser allows no background threads. Use the single-file or the web edition for rivals that plan ahead.')}</p>`}
      <div class="config-grid">
        <div class="settings">
          <div class="seedrow"><label>${T('地图种子','World seed')}<input name="seed" type="number" min="0" max="4294967295" step="1" value="${draft.seed}"></label>
          <button class="btn" data-rival="dice" title="${T('换个种子','Reroll seed')}">${icon('dice')}${T('换一张','Reroll')}</button></div>
          ${choose('rivals',T('对手','Rivals'))}${choose('order',T('行动次序','Turn order'))}
          ${choose('mode',T('玩法','Mode'))}${choose('victory',T('战斗目标','Combat goal'))}
          ${choose('fog',T('探索迷雾','Exploration'))}${choose('size',T('地图大小','Map size'))}
          ${choose('richness',T('资源丰度','Resources'))}${choose('pace',T('经营次数','Town actions'))}
          ${city?choose('buildings',T('建筑目标','Buildings'))+choose('project',T('三期工程','Town project')):''}
          <div class="rival-peoples">${Array.from({length:draft.rivals+1},(_,side)=>people(side)).join('')}</div>
        </div>
        <div class="map-preview">
          ${map?`<div class="preview-meta"><b>${L(map.title)}</b><small>${map.w} × ${map.h} · ${T('限 '+map.limit+' 回合',map.limit+' rounds')}</small></div>
          <canvas id="draftmap" width="576" height="${Math.ceil(576*(map.h+.5)*1.732/(map.w*1.5+.5))}"></canvas>
          ${planes.length>1?`<div class="layerpick">${planes.map(i=>`<button data-realm="${i}" aria-pressed="${z===i}">${T(['地表','地下','天空'],['Surface','Depths','Sky'])[i]}</button>`).join('')}</div>`:''}
          <small>${T('● 部队　▪ 产地','● Units　▪ Deposits')}</small>`:''}
          <p>${T('获胜条件：'+aims.map(a=>a[0]).join('，')+'。时间到则无人获胜。','To win, '+aims.map(a=>a[1]).join(', ')+'. Nobody wins when time runs out.')}</p>
          ${played.length?`<p class="muted">${T('战绩（胜-负-平） ','Won-lost-drawn ')}${played.map(k=>texts[k][0]+' '+scores[k].join('-')).join(' · ')}</p>`:''}
          <div class="kept-matches"></div>
        </div>
      </div>
      <div role="status" id="config-note">${error||(draft.level==='plain'?'':T('对手在后台推演，你可以同时走第一回合。','The rivals plan in the background while you play your first turn.'))}</div>
      <div class="row">${resume?btn('resumeRival',icon('play')+T('继续上一局','Resume')):btn('close',T('取消','Cancel'))}
      ${btn('embark',icon('blade')+T('开始对局','Begin'),'gold',!map)}</div>`)
    if(map)M.sketch(dialog.querySelector('#draftmap'),map,z)
    M.countKeptRivals().then(n=>{
      const room=dialog.querySelector('.kept-matches')
      if(n&&room)room.innerHTML=btn('exportRivals',icon('save')+T('导出留底的 '+n+' 局','Export '+n+(n>1?' kept matches':' kept match')))
    })
    const seed=dialog.querySelector('[name=seed]')
    const again=(change={},more={})=>setup(ui,launch,{...draft,...change},{resume,z,...more})
    function read(){
      if(seed.value&&seed.checkValidity())return {seed:seed.valueAsNumber}
      dialog.querySelector('#config-note').textContent=T('种子需为 0 到 4294967295 之间的整数。','Use a whole seed from 0 to 4294967295.')
      seed.focus()
      return null
    }
    seed.onchange=()=>{const s=read();if(s)again(s)}
    for(const el of dialog.querySelectorAll('select'))el.onchange=()=>{
      const s=read(),{side}=el.dataset
      if(!s)return
      if(side===undefined)again({...s,[el.name]:options[el.name][+el.value]})
      else again({...s,peoples:draft.peoples.map((r,i)=>i===+side?+el.value:r)})
    }
    bind(e=>{
      const el=e.target.closest('button')
      if(!el||['close','resumeRival','exportRivals'].includes(el.dataset.do))return
      e.stopPropagation()
      const {level,realm,rival,do:action}=el.dataset
      if(rival==='dice')return again({seed:crypto.getRandomValues(new Uint32Array(1))[0]})
      const s=read()
      if(!s)return
      if(level)again({...s,level})
      else if(realm!==undefined)again(s,{z:+realm})
      else if(action==='embark')launch({...draft,...s})
    })
  }

  function table(ui,match,reveal=false){
    const {T,L,army,icon}=ui,{outAt}=match.result(),thinking=match.progress()?.seats??[]
    return `<div class="rival-table">${match.setup.config.races.map((race,seat)=>{
      const side=match.sideOf(seat),out=outAt[seat],{arm,chance,playouts}=match.choice(seat)
      const state=out!==null?T('第 '+out+' 回合出局','Out in round '+out):thinking.includes(seat)?T('正在推演','Planning'):T('在场','In play')
      return `<div style="--side:${M.colors[side]}"><b>${seat+1} · ${side?army(side):T('我方','You')}</b><span>${L(M.clans[race].name)}</span><small>${state}</small>
        ${reveal&&side&&arm?`<p>${icon('pilot')}${opening(T,arm)}${chance===null?'':T(' · 开局时自估胜算'+odds(T,chance)+'（推演 '+playouts+' 盘）',' · Gave itself '+odds(T,chance)+' after '+playouts+' playouts')}</p>`:''}</div>`
    }).join('')}</div>`
  }
  // With `begin` a rival makes the first move, and the dialog stays until the player is ready.
  M.showRivalBrief=(ui,match,goals,begin=false)=>{
    const {box,T,L,btn,icon}=ui,map=M.mapOf(match.state)
    box(begin?'resume':'story',T('对手模式','Rival match')+' · '+M.rivalLevel(T,match.level),`
      <p>${T('按次序行动：','Turn order:')}</p>${table(ui,match)}
      <h3>${icon('flag')}${T('获胜条件','To win')}</h3><div class="goal-list">${goals}</div>
      <p>${T('最多 '+map.limit+' 回合。时间到仍未分出胜负，则无人获胜。','At most '+map.limit+' rounds. If nobody has won by then, nobody does.')}
        ${match.setup.config.victory==='eliminate'?T('领主阵亡后，其余部队继续作战，但不能再招募。','When a lord falls, the army fights on but recruits no more.'):
          T('领主一旦阵亡，该军余部立即溃散。','When a lord falls, the rest of the army scatters at once.')}</p>
      ${match.setup.config.supply?`<h3>${icon('move')}${T('行军与补给','Marches and supply')}</h3>${M.supplyText.map(t=>`<p>${L(t)}</p>`).join('')}`:''}
      <p class="muted">${T('对手与你用同样的资源和规则。它们看不到迷雾后的部队，也不知道骰子。没有揭开新地形的移动可以撤销。',
        'The rivals play with your resources and rules. They cannot see through the fog and do not know the dice. You may take back a move that has revealed nothing.')}</p>
      ${match.spare?`<p class="muted">${T('这一局的对手没有推演完开局，直接出战。','In this match the rivals went to war before their plans were complete.')}</p>`:''}
      <p class="muted">${T('地图种子 ','Seed ')}${match.setup.config.seed}</p>
      ${begin?btn('resume',icon('play')+T('开始，对手先走','Begin, a rival moves first'),'gold'):btn('close',T('进入战场','To the field')+icon('end'),'gold')}`,begin)
  }
  M.showRivalResult=(ui,match,goals,verdict)=>{
    const {box,T,btn,icon}=ui,{phase,reason,round}=match.state,win=phase==='won'
    const drawn=reason==='timeout'||reason==='draw'
    const words=win?T('你击败了所有对手。','You have defeated every rival.'):
      reason==='timeout'?T('时间到，无人获胜。','Time ran out. Nobody wins.'):
      reason==='draw'?T('最后的部队同时倒下，无人获胜。','The last armies fell together. Nobody wins.'):
      reason==='resigned'?T('你认输了。','You have resigned.'):T('你的军队已出局。','Your army is out.')
    box('result',win?T('胜利','Victory'):drawn?T('平局','Drawn'):T('战败','Defeat'),`
      <p>${words}${T('第 '+round+' 回合结束，对手等级「'+M.rivalLevel(T,match.level)+'」。',' Round '+round+', level: '+M.rivalLevel(T,match.level)+'.')}</p>
      ${verdict}<div class="goal-list">${goals}</div>
      <h3>${T('对手这一局的打法','How they played')}</h3>${table(ui,match,true)}
      <div class="choices">${btn('report',icon('flag')+T('查看战报','Field report'))}${btn('export',icon('save')+T('导出对局','Export match'))}
      ${btn('rivalAgain',icon('turn')+T('同图再战','Same map again'))}${btn('rival',icon('dice')+T('换一局','Another match'))}</div>
      <p class="muted">${T('同图再战会换一副骰子，对手也会重新推演。打完的对局会自动留底，点「换一局」可以一次导出。',
        'On the same map the dice are new and the rivals plan afresh. Finished matches are kept. Choose Another match to export them all.')}</p>
      ${btn('close',T('看看战场','Look at the field'),'gold')}`)
  }
  M.showRivalSetup=setup
})()

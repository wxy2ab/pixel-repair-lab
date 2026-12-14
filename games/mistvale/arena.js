// Human and paired controller run in separate matches. State stays private
// to this page. Only canonical, replayable human commands are persisted.
;(() => {
  'use strict'
  const M=globalThis.MV,A=M.arena
  const $=id=>document.getElementById(id)
  const root=A.version
  const data={finished:[],active:[]}
  let language='zh',canSave=true
  const T=(zh,en)=>language==='zh'?zh:en
  const L=name=>name[language]
  const byId=id=>s.units.find(u=>u.id===id)
  const xy=p=>p.x+','+p.y
  const pos=p=>M.center(p.x,p.y)
  const terrain=p=>map.tiles[p.y][p.x]
  const label=u=>L(M.stats(u).name)
  const terrainNames=()=>({
    '.':T('平原','Plains'),f:T('森林','Woods'),h:T('山丘','Hills'),m:T('山峰','Peak'),
    w:T('水域','Water'),b:T('桥梁','Bridge'),k:T('主堡','Keep'),c:T('城墙','Rampart'),v:T('村庄','Village'),
  })
  const land=p=>terrainNames()[terrain(p)]
  const selected=()=>byId(unitId)
  const playing=()=>!busy&&!complete&&!s.side&&s.phase==='playing'
  const stateOf=u=>u.acted?T('已行动','Spent'):T('可行动','Ready')
  const ally='#61f2ea',foe='#ff8267',gold='#ffdb7b'
  const icon=(cls,title)=>'<span><i class="'+cls+'"></i>'+title+'</span>'
  const pct=n=>Math.round(100*n)+'%'
  const wait=n=>new Promise(resolve=>setTimeout(resolve,n))
  let s,map,index,unitId,busy=false,complete=false
  let destination=null,targetId=0,skill='',moves=[],castable=[],rows=[],history=[]
  function storage(){
    $('storage').className=canSave?'':'error'
    $('storage').textContent=canSave?T('仅保存在此设备','Saved on this device only'):
      T('本机无法保存，请在离开前导出。','Local storage unavailable. Export before leaving.')
  }
  function load(){
    try{
      const record=JSON.parse(localStorage.getItem(root)||'null')
      if(!record)return
      language=record.language==='en'?'en':'zh'
      if(!Array.isArray(record.finished)||record.finished.length>A.maps.length)throw Error()
      // Reconstruct both scores. Saved scores, units and AI answers are
      // never trusted, displayed or used as a way to resume a game.
      for(const orders of record.finished){
        const pair=A.pair(rows.length,orders)
        rows.push(pair)
        data.finished.push(pair.orders)
      }
      if(rows.length<A.maps.length&&Array.isArray(record.active)){
        A.replay(rows.length,record.active)
        data.active=record.active
      }
    }catch{canSave=false}
  }
  function save(){
    try{localStorage.setItem(root,JSON.stringify({...data,language}));canSave=true}
    catch{canSave=false}
    storage()
  }
  function resetChoice(){
    skill=''
    targetId=0
    destination=null
  }
  function select(id){
    resetChoice()
    const u=byId(id)
    unitId=u&&!u.side?id:s.units.find(v=>!v.side&&!v.acted&&v.type!=='leader')?.id??
      s.units.find(v=>!v.side&&!v.acted)?.id??s.units.find(v=>!v.side)?.id
  }

  // Same world coordinates, terrain painter and atlas as the main board.
  M.center=(x,y)=>({x:64+72*x,y:72+84*y+42*(x&1)})
  const atlas=new Image()
  const frames=[[6,6,352,340],[378,4,332,344],[735,25,340,321],[1093,0,355,345],
    [0,350,360,354],[366,356,348,348]]
  const hex=new Path2D('M-48 0 L-24 -42 H24 L48 0 24 42 H-24Z')
  const crown=new Path2D('M-13 -6 L-6 -2 0 -11 6 -2 13 -6 10 7 H-10 Z')
  const scene=$('scene'),ctx=scene.getContext('2d')
  function sprite(c,u,size){
    if(!atlas.naturalWidth)return
    const frame=frames[['leader','infantry','archer','priest','rider','mage'].indexOf(u.type)]
    c.save()
    if(u.side)c.scale(-1,1)
    c.drawImage(atlas,...frame,-size/2,-size/2,size,size)
    c.restore()
  }
  function tint(p,fill,stroke,width=1.5){
    ctx.save()
    const {x,y}=pos(p)
    ctx.translate(x,y)
    if(fill){ctx.fillStyle=fill;ctx.fill(hex)}
    ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke(hex)
    ctx.restore()
  }
  function drawUnit(u){
    const {x,y}=pos(u),color=u.side?foe:ally
    ctx.save()
    ctx.translate(x,y)
    const chosen=!busy&&u.id===unitId
    ctx.beginPath()
    ctx.ellipse(0,20,32,14,0,0,2*Math.PI)
    ctx.fillStyle=u.side?'#641e24':'#083e57';ctx.fill()
    ctx.strokeStyle=color;ctx.lineWidth=4;ctx.stroke()
    ctx.shadowColor='#101b23';ctx.shadowBlur=7
    if(u.acted&&!u.side&&!s.side)ctx.filter='grayscale(.75) brightness(.75)'
    ctx.translate(0,-7)
    sprite(ctx,u,chosen?76:69)
    ctx.filter='none';ctx.shadowBlur=0
    ctx.translate(0,7)
    ctx.fillStyle='#0b1520'
    ctx.fillRect(-29,27,58,10)
    ctx.fillStyle=color
    ctx.fillRect(-27,29,54*u.hp/M.stats(u).hp,6)
    if(u.type==='leader'){
      ctx.translate(-22,-29)
      ctx.strokeStyle='#382411';ctx.lineWidth=5;ctx.stroke(crown)
      ctx.fillStyle=gold;ctx.fill(crown)
    }else if(u.acted&&!u.side){
      ctx.fillStyle='#f3fff5'
      ctx.font='bold 23px sans-serif';ctx.fillText('✓',9,-14)
    }
    ctx.restore()
  }
  function cellAt(p){return s.units.find(v=>v.x===p.x&&v.y===p.y)}
  function renderBoard(){
    const bg=M.terrain(map)
    const w=scene.width,h=scene.height
    ctx.drawImage(bg,0,0)
    ctx.fillStyle='#07181b1a'
    ctx.fillRect(0,0,w,h)
    const tiles=[],u=selected()
    for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++){
      const p={x,y},v=cellAt(p),loc=pos(p),move=moves.find(q=>q.x===x&&q.y===y)
      const canCast=v&&castable.includes(v.id)
      const canAttack=!skill&&u&&v?.side&&M.preview(s,u.id,v.id)
      let title=land(p)+' '+(x+1)+' · '+(y+1)
      if(v)title=(v.side?T('敌军','Enemy'):T('友军','Ally'))+' '+label(v)+' HP '+v.hp+', '+title
      tint(p,null,'#13293470')
      if(move&&!skill){
        tint(p,'#51fff725','#abfff567',2)
        ctx.fillStyle='#ddffdfbb'
        ctx.beginPath();ctx.arc(loc.x,loc.y,5,0,2*Math.PI);ctx.fill()
      }
      if(v&&playing()&&(canAttack||canCast))
        tint(p,v.side?'#f33c242e':'#4afffd40',v.side?foe:ally,5)
      if(playing()&&(u&&v===u||v?.id===targetId||destination&&xy(p)===xy(destination)))
        tint(p,'#ffdc643d',gold,5)
      tiles.push(`<button aria-label="${title}" title="${title}" data-x="${x}" data-y="${y}"
        ${v?'data-unit="'+v.id+'"':''} ${move?'data-move="'+move.cost+'"':''}
        ${canAttack?'data-attackable':''} ${canCast?'data-castable':''}
        ${playing()?'':'disabled'} style="left:${100*(loc.x-48)/w}%;top:${100*(loc.y-42)/h}%;width:${9600/w}%;height:${8400/h}%"></button>`)
    }
    if(destination&&u){
      ctx.beginPath()
      for(const p of [u,...destination.path])ctx.lineTo(pos(p).x,pos(p).y)
      ctx.setLineDash([10,6]);ctx.strokeStyle=gold;ctx.lineWidth=5;ctx.stroke();ctx.setLineDash([])
    }
    for(const v of s.units)drawUnit(v)
    $('cells').innerHTML=tiles.join('')
  }
  function renderTeam(){
    $('team').innerHTML=s.units.filter(u=>!u.side).map(u=>
      `<button class="${u.id===unitId?'focus':''} ${u.acted?'spent':''}" data-pick="${u.id}"
        aria-label="${label(u)} HP ${u.hp} ${stateOf(u)}" title="${label(u)}" ${playing()?'':'disabled'}>
        <canvas width="80" height="80"></canvas><b>${u.acted?'✓':u.hp}</b>
        <i style="--hp:${pct(u.hp/M.stats(u).hp)}"></i></button>`).join('')
    for(const el of $('team').querySelectorAll('button')){
      const c=el.querySelector('canvas').getContext('2d')
      c.translate(40,40);sprite(c,byId(+el.dataset.pick),78)
    }
  }
  function notice(text){
    $('notice').textContent=text
  }
  function shell(){
    document.documentElement.lang=language==='zh'?'zh-CN':'en'
    $('brand').textContent=T('雾河战记','Mistvale')
    $('label').textContent=T('指挥试炼','Command Trials')
    $('rules').textContent=T('规则','Rules')
    $('records').textContent=T('战绩','Results')
    $('language').textContent=T('EN','中文')
    document.title=$('brand').textContent+' · '+$('label').textContent
    $('name').textContent=L(map.title)
    $('sequence').textContent=T('配对试炼','Paired trial')+' 0'+(index+1)+' / 0'+A.maps.length+
      '　'+map.spawns.length/2+' v '+map.spawns.length/2
    $('key').innerHTML=icon('',T('我方','Ally'))+icon('red',T('敌军','Enemy'))+
      icon('step',T('可移动','Move'))+icon('gold',T('已选中','Selected'))
    $('objective').innerHTML=T('击败<span>敌方领主</span>，保护己方领主。','Defeat the <span>red lord</span>. Keep yours alive.')
    $('method').textContent=T('你和超级 AI 分别执蓝方先手，在相同局面挑战同一对手。','You and Super AI each play blue, moving first against the same opponent.')
    $('log').textContent=T('战报','Log')
    storage()
  }
  function summary(u){
    const rank=M.stats(u)
    const details=M.skillEffects(s,u).list.map(e=>L(e.name)).join(' · ')
    return `<div class="pair"><h2>${label(u)}</h2><small>${stateOf(u)}</small></div>
      <div class="fact"><b>HP ${u.hp}/${rank.hp}</b><b>${T('移动','Move')} ${u.mp}</b>
      <b>${T('技能','SP')} ${M.skillPoints(u)}/${M.skillCap(u)}</b></div>
      <div class="fact"><span>${land(u)} · ${T('闪避','Evasion')} ${M.evasion(s,u)}%</span>
      <span>${T('射程','Range')} ${rank.reach}</span></div>
      ${details?'<small>'+details+'</small>':''}`
  }
  function spells(u){
    if(!playing()||u.acted)return ''
    return '<div class="skills">'+M.abilities(u).map(id=>{
      const def=M.skills[id]
      return `<button data-skill="${id}" class="${id===skill?'active':''}">
        ${L(def.name)} · ${M.skillCost(id)} SP</button>`
    }).join('')+'</div>'
  }
  function choose(text){
    return '<div class="pair"><h3>'+text+'</h3><button class="subtle" data-cancel>'+
      T('取消','Cancel')+'</button></div>'
  }
  function weapon(a){
    return a.damage+' × '+a.strikes+' · '+a.chance+'%'
  }
  function inspect(u,v){
    const attackOptions=M.stats(u).attacks.map((w,i)=>{
      const odds=M.preview(s,u.id,v.id,i)
      if(!odds)return ''
      const {attacker:a,defender:d}=odds,r=M.exchangeOdds(u,v,odds)
      const counter=d?(odds.first?T('敌先手','Enemy first'):T('反击','Counter'))+' '+weapon(d):T('无反击','No counter')
      const crit=T('暴击','Crit')+' '+a.crit+'%'+(a.precision?' · '+T('会心','Precision')+' '+a.precision+'%':'')
      return `<button class="weapon" data-attack="${i}">
        <div class="pair"><strong>${L(w.name)} · ${T('攻击','Strike')}</strong><b>${weapon(a)}</b></div>
        <small>${counter} · ${crit}</small>
        <small>${T('预计造成','Expected dealt')} ${r.dealt.toFixed(1)} · ${T('承受','taken')} ${r.taken.toFixed(1)} · ${T('击败','KO')} ${pct(r.kill)}</small></button>`
    }).join('')
    const info=land(v)+' · '+T('射程','Range')+' '+M.stats(v).reach+' · '+T('闪避','Evasion')+' '+M.evasion(s,v)+'%'
    return choose('<span class="foe">'+label(v)+' · HP '+v.hp+'</span>')+'<small>'+info+'</small>'+
      (attackOptions?'<div class="hint">'+T('点选武器出手。单击伤害 × 次数 · 首击命中率','Choose a strike. Damage × strikes · initial accuracy')+'</div>'+attackOptions:
        '<p>'+T('当前无法攻击。移动到射程内，并避开遮挡视线的山峰。','Out of reach. Move closer and check line of sight past peaks.')+'</p>')
  }
  function displayOptions(u){
    if(complete)return '<h3>'+T('本场已结束','Trial complete')+'</h3>'
    if(!playing()||!u)return '<p>'+T('红方行动中…','Red is acting…')+'</p>'
    const v=byId(targetId)
    if(skill){
      const def=M.skillInfo(u,skill,undefined,s)
      const chance=v&&M.skillPreview(s,u.id,skill,v.id)?.chance
      const hint=castable.length?T('点选高亮单位施法。','Pick a highlighted target.'):T('当前没有可选目标或技能点不足。','No valid targets or not enough SP.')
      return choose(L(def.name))+'<p class="hint">'+L(def.description)+'</p>'+
        (v?`<button class="primary wide" data-cast>${T('施放于','Cast on')} ${label(v)} · ${M.skillCost(skill)} SP${chance?' · '+T('命中 ','Hit ')+chance+'%':''}</button>`:hint)
    }
    if(v)return inspect(u,v)
    if(destination){
      const {x,y,cost}=destination
      const text=land(destination)+' · '+T('消耗','Cost')+' '+cost
      return choose(text)+'<button class="primary wide" data-go>'+T('移至此处','Move here')+
        '　'+T('闪避','Evade')+' '+M.evasion(s,{...u,x,y})+'%</button>'
    }
    if(u.acted)return T('本回合已行动，请选择另一名友军或结束回合。','Already acted. Select another ally or end your turn.')
    return '<b>'+M.stats(u).attacks.map(w=>L(w.name)+' '+w.damage+'×'+w.strikes).join('　')+'</b>'+
      '<p class="hint">'+T('点击蓝方切换单位。选亮点移动，选红方查看攻击与反击。','Pick a blue unit. Select a dot to move or a red unit to preview attacks and counters.')+'</p>'
  }
  function render(){
    const u=selected()
    moves=playing()&&u&&!u.acted&&!skill?M.moves(s,u.id):[]
    castable=playing()&&u&&skill?M.skillTargets(s,u.id,skill):[]
    $('round').textContent=T('回合 ','Turn ')+s.round+' / '+map.limit
    const hour=M.time(s)
    $('phase').innerHTML='<span>'+['☼','☀','☼','☾'][hour]+'</span>'+T(['黎明','白昼','黄昏','夜晚'],['Dawn','Day','Dusk','Night'])[hour]
    $('end').disabled=busy
    $('end').textContent=complete?T('查看配对结果','See paired result'):busy?T('红方行动中…','Red is acting…'):T('结束回合','End turn')
    $('detail').hidden=!u||complete
    $('detail').innerHTML=u?summary(u)+spells(u):''
    $('pick').innerHTML=displayOptions(u)
    const preview=playing()&&!!(targetId||destination||skill)
    document.querySelector('aside').classList.toggle('preview',preview)
    renderTeam()
    renderBoard()
    if(matchMedia('(max-width:850px) and (min-height:580px)').matches){
      if(preview)$('pick').scrollIntoView({block:'nearest'})
      else if(playing())$('board').scrollIntoView({block:'nearest'})
    }
  }
  function show(title,html){
    const dialog=$('dialog')
    dialog.innerHTML='<div class="modal-head"><h2 id="heading">'+title+'</h2>'+
      '<button aria-label="'+T('关闭','Close')+'" data-close>×</button></div>'+html
    if(!dialog.open)dialog.showModal()
    dialog.scrollTop=0
  }
  const ranking=()=>T('先比胜负。都胜时，回合少的一方领先，回合相同再比剩余总生命。都败记平。','Wins outrank losses. If both win, fewer turns wins, then higher total HP. Two losses tie.')
  function rules(){
    show(T('配对试炼','Paired trials'),`
      <h3>${T('六道独立试题','Six independent trials')}</h3>
      <p>${T('你指挥蓝方。先击败佩戴王冠的红方领主即胜。己方领主阵亡或超时则败。每场重新布阵，不继承上场状态。','Play blue. Defeat the crowned red lord before the deadline. Losing your lord or running out of turns is a loss. Each trial starts fresh.')}</p>
      <p>${T('点击友军切换。点亮点预览移动，再次点击同格或确认移动。可以分段移动。选择敌军查看武器、命中率与反击，点击武器出手。攻击或施法会结束该单位的行动。','Select an ally. Tap a dot to preview, then tap again or confirm. You can move in stages. Select a foe for odds and counters, then a weapon to strike. Attacking or casting spends that unit’s action.')}</p>
      <p>${T('林地能遮蔽远射，山丘利于远程攻击。村庄和主堡分别在回合开始时提供 8 和 5 点治疗。连续挥击中落空后，下一击命中率增加 20 个百分点。','Woods provide cover from arrows. Hills favor ranged attacks. Villages heal 8 HP and keeps heal 5 at turn start. A miss gives the next strike in the exchange +20 accuracy points.')}</p>
      <h3>${T('同局面对照','Matched starting states')}</h3>
      <p>${T('本场结束后，超级 AI 才会独立指挥同一蓝方，对抗相同的普通 AI。双方起始兵力、资源、先手和随机种子相同。指令不同会改变后续随机结果。','After you finish, Super AI independently takes blue against the same standard AI. Both get identical units, resources, initiative and random seed. Different orders may lead to different rolls.')}</p>
      <p>${ranking()}</p><p class="hint">${T('只评测小队战术。没有建设、招募、托管或撤销。进度仅存本地，刷新可继续。每台设备的当前存储中每题仅计首次结果。','Squad tactics only. No building, recruitment, autoplay or undo. Progress stays locally and resumes on reload. Each trial counts once in this local record.')}</p>`)
  }
  function verdict(n){
    return n>0?T('你领先','You lead'):n<0?T('AI 领先','AI leads'):T('平局','Tie')
  }
  const outcome=row=>row.win?T('胜','Win'):T('败','Loss')
  const exportButton=()=>'<button data-export>'+T('导出 JSON','Export JSON')+'</button>'
  const privacy=()=>'<p class="hint">'+T('导出包含题号、公开种子、双方战斗指令和成绩，不含姓名、时间或设备信息。回放可核对成绩，无法证明操作者身份。','Exports include trials, public seeds, orders and scores. No names, dates or device details. Replays check scores, not player identity.')+'</p>'
  function result(){
    const r=rows[index]
    const cells=(side,score)=>`<tr><td>${side}</td><td>${outcome(score)}</td><td>${score.round}</td><td>${score.survivors}</td><td>${score.hp}</td></tr>`
    show(L(map.title),`<h3>${verdict(r.comparison)}</h3>
      <table><thead><tr><th>${T('蓝方指挥','Blue')}</th><th>${T('结果','Result')}</th><th>${T('回合','Turns')}</th><th>${T('存活','Alive')}</th><th>HP</th></tr></thead>
      <tbody>${cells(T('你','You'),r.player)}${cells(T('超级 AI','Super AI'),r.ai)}</tbody></table>
      <p class="hint">${ranking()}</p>
      <div class="finish">${exportButton()}<button class="primary" data-next>${index+1<A.maps.length?T('下一题','Next trial'):T('查看总成绩','All results')}</button></div>${privacy()}`)
  }
  function records(){
    const {tally}=A.report(rows)
    const body=rows.map((r,i)=>'<tr><td>'+L(A.maps[i].title)+'</td><td>'+outcome(r.player)+' '+r.player.round+'</td><td>'+outcome(r.ai)+' '+r.ai.round+'</td><td>'+verdict(r.comparison)+'</td></tr>').join('')
    show(T('配对成绩','Paired results'),`<h3>${T('你领先','You lead')} ${tally.player} · ${T('平局','Tie')} ${tally.tie} · AI ${tally.ai}</h3>
      ${!rows.length?'<p>'+T('完成一场试炼后，将在此显示双方成绩。','Finish a trial to see paired scores.')+'</p>':
        '<table><thead><tr><th>'+T('试题','Trial')+'</th><th>'+T('你','You')+'</th><th>AI</th><th>'+T('比较','Pair')+'</th></tr></thead><tbody>'+body+'</tbody></table>'}
      <p class="hint">${ranking()}</p>
      ${rows.length?exportButton():''}${privacy()}`)
  }
  function download(){
    if(!rows.length)return
    const blob=new Blob([JSON.stringify(A.report(rows),null,2)],{type:'application/json'})
    const a=document.createElement('a')
    a.download='Mistvale-Arena.json'
    a.href=URL.createObjectURL(blob)
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),2000)
  }
  function seeLog(){
    const lines=history.slice().reverse().map(line=>'<div class="entry">'+line+'</div>').join('')
    show(T('本场战报','Battle log'),lines||'<p>'+T('本次打开后还没有行动。','No orders since opening this page.')+'</p>')
  }
  function step(a){
    const u=byId(a.id),v=byId(a.target)
    const side=s.side,round=s.round
    const events=A.issue(s,a)
    const sum=id=>events.filter(e=>e.kind==='strike'&&e.id===id).reduce((n,e)=>n+e.damage,0)
    const verb=a.kind==='end'?T('结束回合','ended turn'):a.kind==='move'?T('移至','moved to')+' '+land(u):
      a.kind==='skill'?L(M.skills[a.skill].name)+' → '+label(v)+(events.some(e=>e.miss)?T(' · 未命中',' · Miss'):''):
      ' → '+label(v)+' −'+sum(u.id)+' HP'+(sum(v.id)?' · '+T('反击','counter')+' −'+sum(v.id)+' HP':'')
    const line=round+' · '+(side?T('红方','Red'):T('蓝方','Blue'))+' '+(u?label(u)+' ':'')+verb+
      (events.some(e=>e.kind==='death')?' · '+T('单位阵亡','Unit lost'):'')
    history.push(line)
    if(a.kind!=='end')notice(line)
  }
  function finish(){
    if(complete)return
    // No AI reference run or hints before the human outcome is final.
    const checked=A.pair(index,data.active)
    rows.push(checked)
    data.finished.push(checked.orders)
    data.active=[]
    complete=true
    busy=false
    save()
    render()
    result()
  }
  async function execute(a){
    if(!playing())return
    busy=true
    step(a)
    data.active.push(a)
    save()
    resetChoice()
    if(s.phase!=='playing')return finish()
    const reply=!!s.side
    if(reply){
      render()
      let n=0
      while(s.side&&s.phase==='playing'){
        if(++n>512)throw Error('Opponent stalled')
        await wait(260)
        const reply=A.pilot(s)
        step(reply)
        render()
      }
      if(s.phase!=='playing')return finish()
    }
    busy=false
    if(reply||!selected()||selected().acted)select()
    render()
  }
  function touch(p){
    if(!playing())return
    const v=cellAt(p),u=selected()
    if(skill){
      if(v&&castable.includes(v.id)){
        targetId=v.id
        render()
      }else if(v&&!v.side){select(v.id);render()}
      else notice(T('请点高亮目标，或取消技能。','Choose a highlighted target or cancel.'))
      return
    }
    if(v&&!v.side)select(v.id)
    else if(v){targetId=v.id;destination=null}
    else{
      const q=moves.find(q=>q.x===p.x&&q.y===p.y)
      if(!q){
        resetChoice()
        const info=M.terrainInfo(s,p.x,p.y,u)
        const reason=info.transit?T('只能经过','Transit only'):!Number.isFinite(info.cost)?
          T('无法通行','Impassable'):T('本次不可达','Out of reach')
        notice(land(p)+' · '+reason)
      }else if(destination===q||destination&&xy(q)===xy(destination)){
        return execute({kind:'move',id:unitId,x:q.x,y:q.y})
      }else{
        destination=q
        targetId=0
      }
    }
    render()
  }
  function begin(){
    complete=rows.length===A.maps.length
    index=complete?rows.length-1:rows.length
    map=A.maps[index]
    history=[]
    s=A.replay(index,complete?rows[index].orders:data.active)
    busy=false
    select()
    const bg=M.terrain(map)
    scene.width=bg.width
    scene.height=bg.height
    $('board').style.setProperty('--ratio',bg.width/bg.height)
    shell()
    notice('')
    if(!complete&&s.phase!=='playing')return finish()
    render()
    if(complete)records()
  }
  $('language').onclick=()=>{
    language=language==='zh'?'en':'zh'
    notice('')
    shell()
    save()
    render()
  }
  $('records').onclick=records
  $('log').onclick=seeLog
  $('rules').onclick=rules
  $('end').onclick=()=>complete?result():execute({kind:'end'})
  $('cells').onclick=e=>{
    const el=e.target.closest('[data-x]')
    if(el)touch({x:+el.dataset.x,y:+el.dataset.y})
  }
  $('team').onclick=e=>{
    const el=e.target.closest('[data-pick]')
    if(el&&playing()){select(+el.dataset.pick);render()}
  }
  $('detail').onclick=e=>{
    const el=e.target.closest('[data-skill]')
    if(!el||!playing())return
    const id=el.dataset.skill
    if(skill===id)resetChoice()
    else{resetChoice();skill=id}
    render()
  }
  $('pick').onclick=e=>{
    const el=e.target.closest('button')
    if(!el||!playing())return
    const id=unitId,target=targetId
    if(el.hasAttribute('data-cancel')){resetChoice();render()}
    if(el.hasAttribute('data-attack'))execute({kind:'attack',id,target,attack:+el.dataset.attack})
    if(el.hasAttribute('data-go'))execute({kind:'move',id,x:destination.x,y:destination.y})
    if(el.hasAttribute('data-cast'))execute({kind:'skill',id,skill,target})
  }
  $('dialog').onclick=e=>{
    const el=e.target.closest('button')
    if(!el)return
    if(el.hasAttribute('data-close'))$('dialog').close()
    if(el.hasAttribute('data-export'))download()
    if(el.hasAttribute('data-next')){
      $('dialog').close()
      if(index+1<A.maps.length){begin();window.scrollTo(0,0)}
      else records()
    }
  }
  atlas.onload=()=>{renderBoard();renderTeam()}
  atlas.src='art/sprites.png'
  load()
  begin()
})()

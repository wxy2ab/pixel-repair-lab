// Visualize a validation subset. The browser runs the student on its
// original feature vector. Neither saved score enters the inference call.
;(() => {
  'use strict'
  const M=globalThis.MV,lessons=M.labCases
  const $=id=>document.getElementById(id)
  let lang='zh',index=0,hidden=false,sort=0,choice,all,best,s,lesson,map
  const T=(zh,en)=>lang==='zh'?zh:en,L=text=>text[lang]
  const tasks=()=>({
    bridge:T('争夺桥头','Bridgehead'),focus:T('集火领主','Focus fire'),finish:T('末手决胜','Final strike'),
    duel:T('领主对决','Duel'),screen:T('前排掩护','Screening'),relief:T('危局解围','Relief'),heights:T('高地射界','High ground'),
  })
  const regions=()=>({woods:T('林地','Woods'),pass:T('山口','Pass'),river:T('河谷','River'),plain:T('平原','Plains'),ruins:T('废墟','Ruins'),ridge:T('山脊','Ridge')})
  const tiles=()=>({'.':T('平地','Plain'),w:T('水域','Water'),h:T('高地','Hill'),b:T('桥梁','Bridge'),r:T('道路','Road'),f:T('森林','Woods'),m:T('山峰','Peak'),c:T('城墙','Rampart')})
  const models=()=>[T('搜索教师 B','Teacher B'),T('学生模型','Student'),T('简单评分','Heuristic')]
  const unit=id=>s.units.find(u=>u.id===id)
  const name=u=>L(M.stats(u).name)
  const weapon=r=>L(M.stats(r.u).attacks[r.i].name)
  const coord=p=>String.fromCharCode(65+p.x)+(p.y+1)
  const land=p=>tiles()[map.tiles[p.y][p.x]]
  const pos=p=>M.center(p.x,p.y)
  const same=(p,q)=>p.x===q.x&&p.y===q.y
  const val=n=>n.toFixed(2)
  const pct=n=>(n*100).toFixed(1)+'%'
  const exact=()=>lesson.method==='exact-finish'
  const gold='#ffda7c',blue='#76f0df',red='#ff907c'
  M.center=(x,y)=>({x:64+72*x,y:72+84*y+42*(x&1)})
  M.scenarioMap=state=>state.map
  function load(i){
    index=i
    lesson=lessons[i]
    const {tiles,units,round,limit}=lesson.board
    const theme={river:'tide',woods:'marsh',pass:'ochre',plain:'autumn',ruins:'dusk',ridge:'zephyr'}[lesson.meta.terrain]
    map={theme,tiles,w:tiles[0].length,h:tiles.length,limit}
    s={map,units,round,phase:'playing',side:0,villages:{}}
    all=lesson.rows.map(([[id,x,y,target,i],teacher,simple,xs],n)=>({
      u:unit(id),v:unit(target),x,y,i,n,scores:[teacher,M.searchValue(xs),simple],
    }))
    best=[0,1,2].map(j=>all.reduce((a,b)=>a.scores[j]>=b.scores[j]?a:b))
    choice=hidden?all[0]:best[0]
    render()
  }

  const canvas=$('scene'),c=canvas.getContext('2d')
  const hex=new Path2D('M-48 0 L-24 -42 H24 L48 0 24 42 H-24Z')
  const crown=new Path2D('M-13 -6 L-6 -2 0 -11 6 -2 13 -6 10 7 H-10Z')
  function line(p,q,color,style=''){
    const a=pos(p),b=pos(q)
    c.save()
    c.translate(a.x,a.y)
    c.rotate(Math.atan2(b.y-a.y,b.x-a.x))
    const from=style==='attack'?16:0,to=Math.hypot(b.x-a.x,b.y-a.y)-(style==='attack'?40:0)
    c.beginPath();c.moveTo(from,0);c.lineTo(to,0)
    if(style!=='attack')c.setLineDash([9,5])
    c.lineWidth=10;c.strokeStyle='#13222dda';c.stroke()
    c.lineWidth=5;c.strokeStyle=color;c.stroke()
    if(style==='attack'){
      c.setLineDash([])
      c.beginPath();c.moveTo(to+8,0);c.lineTo(to-10,-10);c.lineTo(to-10,10);c.closePath()
      c.strokeStyle='#35191f';c.lineWidth=3;c.stroke()
      c.fillStyle=color;c.fill()
    }
    c.restore()
  }
  function token(u){
    const {x,y}=pos(u),tone=u.side?red:blue
    c.save()
    c.translate(x,y)
    const active=u===choice.u||u===choice.v
    c.beginPath();c.arc(0,-4,24,0,2*Math.PI)
    c.fillStyle=u.side?'#52242c':'#11364a';c.fill()
    c.lineWidth=active?5:3;c.strokeStyle=tone;c.stroke()
    c.fillStyle=u.acted?'#a3b6bc':'#fff6de'
    c.font='bold 27px system-ui';c.fillText(u.id,0,-3)
    c.fillStyle='#0b151c';c.fillRect(-28,18,56,21)
    c.fillStyle=tone;c.fillRect(-27,18,54*u.hp/M.stats(u).hp,4)
    c.fillStyle='#fff';c.font='bold 17px sans-serif';c.fillText(u.hp,0,32)
    if(u.type==='leader'){
      c.translate(0,-29);c.lineWidth=4;c.strokeStyle='#51380f';c.stroke(crown)
      c.fillStyle=gold;c.fill(crown)
    }
    c.restore()
  }
  function board(){
    const bg=M.terrain(map)
    canvas.width=bg.width;canvas.height=bg.height
    $('field').style.setProperty('--ratio',bg.width/bg.height)
    c.drawImage(bg,0,0)
    c.fillStyle='#0b1c2630';c.fillRect(0,0,bg.width,bg.height)
    c.textAlign='center';c.textBaseline='middle'
    const controls=[]
    for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++){
      const p={x,y},a=pos(p),u=s.units.find(u=>same(u,p))
      const selected=same(choice,p),source=u===choice.u,target=u===choice.v
      const allowed=all.some(r=>r.u===choice.u&&same(r,p))
      c.save();c.translate(a.x,a.y)
      c.lineWidth=source||target||selected?5:1.5
      c.strokeStyle=selected?gold:source?blue:target?red:'#11263285';c.stroke(hex)
      if(selected||allowed){
        c.fillStyle=selected?'#ffda7940':'#92fbea1c';c.fill(hex)
      }
      if(!u){
        c.font='bold 17px sans-serif'
        c.fillStyle=selected?'#463716e6':allowed?'#0b332ec2':'#19212e85'
        c.fillRect(-16,-11,32,22)
        c.fillStyle=selected?gold:allowed?'#a4ffe9':'#e4e5dc';c.fillText(coord(p),0,1)
      }
      c.restore()
      const title=coord(p)+' · '+land(p)+(u?' · '+name(u)+' · HP '+u.hp:'')
      controls.push(`<button aria-label="${title}" title="${title}" data-x="${x}" data-y="${y}"
        style="left:${100*(a.x-48)/bg.width}%;top:${100*(a.y-42)/bg.height}%;width:${9600/bg.width}%;height:${8400/bg.height}%"></button>`)
    }
    const route=M.moves(s,choice.u.id).find(q=>same(choice,q))?.path??[]
    let from=choice.u
    for(const p of route){line(from,p,gold);from=p}
    line(choice,choice.v,red,'attack')
    for(const u of s.units)token(u)
    $('hexes').innerHTML=controls.join('')
    $('sides').innerHTML=[0,1].map(side=>{
      const faction=M.clans[side?lesson.meta.enemyRace:lesson.meta.race]
      return `<div class="army ${side?'red':''}"><strong>${side?T('敌方','Red'):T('我方','Blue')} · ${L(faction.name)}</strong>
      ${s.units.filter(u=>u.side===side).map(u=>`<button data-id="${u.id}" class="${u===choice.u||u===choice.v?'active':''}"
         ${u.acted?'disabled':''}><b>${u.id}</b><span>${name(u)} ${u.acted?'✓':''}</span>
         <em>${coord(u)}　${u.hp}/${M.stats(u).hp}</em></button>`).join('')}</div>`
    }).join('')
  }
  function path(r){
    return r.u.id+' → '+coord(r)+' → '+r.v.id
  }
  function recommendation(){
    $('top').innerHTML=hidden?
      '<small>'+T('先选你想用的走位和攻击，再点「看答案」对照。','Choose a move and strike, then reveal the scores.')+'</small>':
      best.map((r,j)=>`<button data-row="${r.n}" class="${choice===r?'active':''}">
      <span>${models()[j]}</span><b>${val(r.scores[j])}</b><small>${path(r)}<br>${weapon(r)}</small></button>`).join('')
    const {u,v,x,y,i,scores}=choice
    const a={...u,x,y},odds=M.forecast(s,a,v,M.stats(u).attacks[i])
    const risk=M.exchangeOdds(a,v,odds)
    const move=same(choice,u)?T('原地','Stay'):T('移至','Move to')
    const diff=best[0].scores[0]-scores[0]
    const conclusion=diff===0?T('教师最高分','Top teacher score'):T('比教师首选低 ','Teacher gap ')+val(diff)
    const text=exact()?T('末手分 = 200 × 本次击败敌方领主的概率 − 100。','Final score = 200 × probability of defeating the lord now − 100.'):
      T('搜索分不是胜率。只展开部分后续集火和敌方回应，可能漏掉更好的路线。','Approximate scores are not win rates. Limited follow-ups and replies may miss better lines.')
    const rank=j=>1+all.filter(r=>r.scores[j]>scores[j]).length
    $('picked').innerHTML=`<div class="lead"><span class="ally">${u.id} ${name(u)}</span>
      <span class="gold">${move} ${coord(choice)} · ${land(choice)}</span>
      <span class="enemy">→ ${v.id} ${name(v)}</span></div>
      <p>${weapon(choice)} · ${odds.attacker.damage} × ${odds.attacker.strikes} · ${T('首击命中','Hit')} ${odds.attacker.chance}% · ${T('闪避','Evade')} ${M.evasion(s,a)}%</p>
      <p>${T('预计伤害','Expected damage')} ${risk.dealt.toFixed(1)} · ${T('承伤','taken')} ${risk.taken.toFixed(1)} · ${T('击败目标','KO')} ${pct(risk.kill)}</p>
      ${hidden?'':`<p class="gold">B ${val(scores[0])} · ${conclusion}</p>`}
      ${hidden?'':'<small>'+T('当前方案排名','Current ranks')+' · B '+rank(0)+' · '+T('学生','Student')+' '+rank(1)+' · '+T('简单','Simple')+' '+rank(2)+'</small>'}
      <small>${text}</small>`
  }
  function candidates(){
    $('titles').innerHTML=[T('人 → 格 → 敌','ID → Hex → ID'),'B',T('学生','Student'),T('简单','Simple')].map(t=>'<span>'+t+'</span>').join('')
    $('count').textContent=all.length+T(' 个候选',' actions')
    $('sort').hidden=hidden
    $('sort').innerHTML=models().map((m,j)=>`<option value="${j}">${T('按','By ')}${m}${T('排序','')}</option>`).join('')
    $('sort').value=String(sort)
    const list=hidden?all:[...all].sort((a,b)=>b.scores[sort]-a.scores[sort])
    $('list').innerHTML=list.map(r=>`<button data-row="${r.n}" class="columns ${r===choice?'selected':''}">
      <span>${path(r)}<small>${weapon(r)}</small></span>
      ${r.scores.map((n,j)=>`<span class="${!hidden&&n===best[j].scores[j]?'max':''}">${hidden?'—':val(n)}</span>`).join('')}</button>`).join('')
    const listEl=$('list'),line=listEl.querySelector('.selected')
    listEl.scrollTop=line.offsetTop-listEl.firstChild.offsetTop-(listEl.clientHeight-line.clientHeight)/2
  }
  function render(){
    document.documentElement.lang=lang==='zh'?'zh-CN':'en'
    $('brand').textContent=T('雾河战记 · 搜索演练室','Mistvale · Search Lab')
    document.title=$('brand').textContent
    $('help').textContent=T('原理','Guide')
    $('language').textContent=T('EN','中文')
    $('kicker').textContent=(exact()?T('末手精确计算','Exact final strike'):T('有限搜索 · 近似','Limited search · Approx.'))+'　'+lesson.nodes+T(' 次交战评估',' evaluations')
    $('name').textContent=regions()[lesson.meta.terrain]+' · '+tasks()[lesson.meta.task]
    $('sample').innerHTML=lessons.map((l,i)=>`<option value="${i}">${String(i+1).padStart(2,'0')} / ${lessons.length}　${tasks()[l.meta.task]}</option>`).join('')
    $('sample').value=String(index)
    $('prev').ariaLabel=T('上一题','Previous')
    $('next').ariaLabel=T('下一题','Next')
    $('sample').ariaLabel=T('切换局面','Choose example')
    $('sort').ariaLabel=T('候选排序','Sort options')
    $('turn').textContent=T('回合 ','Turn ')+s.round+' / '+map.limit+' · '+lesson.meta.ready+T(' 名友军可行动',' ready')
    $('seed').textContent=T('验证样本 ','Validation ')+lesson.seed
    $('legend').innerHTML=T('<span class="ally">蓝色 · 我方</span><span class="gold">虚线 · 移动</span><span class="enemy">箭头 · 攻击</span><span>王冠 · 领主</span>',
      '<span class="ally">Blue · Ally</span><span class="gold">Dashed · Move</span><span class="enemy">Arrow · Strike</span><span>Crown · Lord</span>')
    $('compare').textContent=T('三种首选','Top choices')
    $('practice').textContent=hidden?T('看答案','Reveal'):T('隐藏分数练习','Hide scores')
    $('practice').className=hidden?'on':''
    $('caption').textContent=T('点地图或列表选走位。金色数字为该列最高分，并列时上方展示其中一项。三列量纲不同，分数只用于各自排序。','Choose a hex or row. Gold marks column leaders. One of any tied leaders is shown above. Compare ranks within each column only.')
    $('locate').textContent=T('回看所选站位','See position')
    $('foot').textContent=T('仅展示验证集中的 24 个局面。候选限于普通攻击及移动后攻击。搜索分不代表胜率，本页不参与训练或正式评测。','24 validation examples of basic strikes with or without movement. Search scores are not win rates. No training or formal evaluation runs here.')
    board()
    recommendation()
    candidates()
  }
  function focus(p){
    const u=s.units.find(u=>same(u,p))
    const options=all.filter(r=>u?r.u===u||r.v===u:same(r,p))
    const cost=r=>Number(r.u!==choice.u)*4+Number(r.v!==choice.v)*2+Number(!same(r,choice))
    const r=options.sort((a,b)=>cost(a)-cost(b))[0]
    if(r){choice=r;render()}
    else $('legend').textContent=coord(p)+' · '+land(p)+' · '+T('没有对应的合法攻击。','No matching legal strike.')
  }
  $('hexes').onclick=e=>{
    const b=e.target.closest('button')
    if(b)focus({x:+b.dataset.x,y:+b.dataset.y})
  }
  $('sides').onclick=e=>{
    const b=e.target.closest('button')
    if(b)focus(unit(+b.dataset.id))
  }
  for(const id of ['top','list'])$(id).onclick=e=>{
    const b=e.target.closest('[data-row]')
    if(b){choice=all[+b.dataset.row];render()}
  }
  $('sort').onchange=()=>{sort=+$('sort').value;candidates();$('list').scrollTop=0}
  $('locate').onclick=()=>$('field').scrollIntoView({block:'start'})
  $('language').onclick=()=>{lang=T('en','zh');render()}
  $('practice').onclick=()=>{hidden=!hidden;if(hidden)choice=all[0];render()}
  $('next').onclick=()=>load((index+1)%lessons.length)
  $('prev').onclick=()=>load((index+lessons.length-1)%lessons.length)
  $('sample').onchange=()=>load(+$('sample').value)
  const modal=document.querySelector('dialog')
  $('close').onclick=()=>modal.close()
  $('help').onclick=()=>{
    $('notes').innerHTML=T(
      `<h2>搜索怎样教会模型</h2>
      <h3>先看一手棋</h3><p>地图上的大数字是编号，下方是生命值。阵容列出坐标和当前／最大生命。选我方单位，再点目标或进攻位置。虚线是移动路线，箭头是攻击方向。列表可切换同一位置的不同武器。</p>
      <h3>搜索教师 B</h3><p>枚举原地或移动后的所有合法普攻。末手题只剩一人可行动，精确分为 200 × 本次击败敌方领主的概率 − 100，攻击其他单位计 −100。未计之后诱敌反击。</p>
      <p>其他题仅保留部分后续攻击路线，再考虑敌方一次回应或停手。伤势和局面价值经过估算，可能漏掉好走法。高分表示教师更看好该方案。</p>
      <h3>学生与简单评分</h3><p>训练时，模型从教师对同一局面中候选的偏好学习排序。演示时只把交战预期、地形、站位等 56 个输入交给已训练模型。简单评分只考虑本次伤害、击杀、反击风险和掩护，不展开后续交战。</p>
      <p>三种分值尺度各异。先比较它们推荐的走法，再切换方案观察教师分的差距。看到差距只说明意见不同，不能由此判定实战输赢。</p>`,
      `<h2>Learning from search</h2>
      <h3>Read a move</h3><p>Each token shows its ID above current HP. The roster shows hexes and HP limits. Pick an ally, destination or foe. Dashes trace movement. The arrow marks the attack. Use the list for alternate weapons.</p>
      <h3>Teacher B</h3><p>Every legal basic strike with or without movement is considered. In final-strike cases one action remains. The exact score is 200 × the probability of killing the opposing lord now − 100. Other targets score −100. Later counters are outside this objective.</p>
      <p>Other examples keep limited follow-ups and one enemy response or pass. Wounds and position values are approximated. Strong lines can be missed.</p>
      <h3>Student and heuristic</h3><p>Training uses the teacher's preferences between actions. The trained model now ranks actions using 56 combat and position features alone. The simple score uses immediate damage, kill odds, counter risk and cover. Scores have different scales. Disagreement does not imply a battle result.</p>`)
    modal.showModal()
  }
  load(0)
})()

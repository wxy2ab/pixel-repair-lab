// The complete viewer is embedded verbatim. It never needs an engine,
// network, saved game, model or any information after the displayed move.
function viewer(data){
  for(const scene of data.cases)for(const t of scene.more??[]){
    if(!t.diff)continue
    const base=scene.moves[scene.original].matrix
    const board=t.matrix={...base}
    for(const [k,items] of Object.entries(t.diff)){
      board[k]=base[k].slice()
      for(const [j,item] of items)board[k][j]=item
    }
    delete t.diff
  }
  const $=id=>document.getElementById(id)
  const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replaceAll("'",'&#39;')
  const label=x=>esc(x?.zh??x)
  const num=(n,d=1)=>Number.isFinite(n)?n.toFixed(d):'—'
  const signed=(n,d=1)=>Number.isFinite(n)?(n>0?'+':'')+num(n,d):'—'
  const pct=p=>!Number.isFinite(p)?'—':p>0&&p<.0005?'&lt;0.1%':
    p>.9995&&p<1?'&gt;99.9%':num(p*100,1)+'%'
  const tone=n=>n>.00001?'plus':n<-.00001?'minus':'neutral'
  const tag=(n,d=1)=>`<span class="diff ${tone(n)}">${signed(n,d)}</span>`
  const tile=u=>u?`(${u.x}, ${u.y}${u.z?', '+u.z:''})`:'—'
  const key=(a,b)=>a+'/'+b
  const name=u=>label(u?.name??u?.type??'未知角色')
  const role=u=>label(u.roleName??({lord:'领主',line:'前排',armor:'重甲',blade:'近战',rider:'骑兵',
    wing:'飞行',bow:'远射',spell:'法术',mend:'治疗'}[u.role]??u.role))
  const side=u=>u.wild?'野外守护者':u.guard?'驻军':u.side?'敌方 '+u.side:'我方'
  const why={ready:'可立即攻击',acted:'已行动',guard:'守卫限制','enemy-turn':'敌方回合',
    layer:'不同地图层',range:'超出射程',blocked:'射线受阻',unknown:'无法预演',
    waiting:'守护者未激怒',unmarked:'未标记该单位',occupied:'位置重合',ended:'已结束'}
  const modeName={net:'交锋净值',change:'相对原步',potential:'忽略行动顺序'}
  const cases=data.cases
  let scene,move,base,indices,basePairs,own,foes,pairs,mode='net',scope='all'
  let pick=null,pinned=false,row=0,col=0,scale=1
  const pair=(a,b)=>pairs.get(key(a,b))
  const baseline=(a,b)=>basePairs.get(key(a,b))
  const unit=(id,list)=>list.find(u=>u.id===id)
  const actor=m=>unit(scene.actor,m.matrix.own)
  const actorCell=m=>tile(actor(m)??m.action)
  const potential=p=>p?.forward?.potential||p?.reverse?.potential
  function value(a,b){
    const p=pair(a,b),o=baseline(a,b)
    if(mode==='change')return Number.isFinite(p?.net)&&Number.isFinite(o?.net)?p.net-o.net:null
    return mode==='potential'?p?.potentialNet:p?.net
  }
  function color(n){
    if(!Number.isFinite(n)||Math.abs(n)<.005)return ''
    const t=Math.min(1,Math.abs(n)/scale)**.66
    const hue=n>0?'168':'12',light=96-61*t
    return `background:hsl(${hue} ${n>0?58:72}% ${light}%);color:${light<52?'#fff':n>0?'#053b35':'#641e15'}`
  }
  function selectCase(i){
    const featured=cases[i].moves,more=cases[i].more??[]
    scene={...cases[i],moves:[...featured,...more]}
    base=scene.moves[scene.original]
    indices=scene.moves.map(m=>new Map(m.matrix.pairs.map(p=>[key(p.a,p.b),p])))
    basePairs=indices[scene.original]
    // Fixed scale within a position, including the alternative moves.
    let max=0
    for(const map of indices)for(const p of map.values()){
      const o=basePairs.get(key(p.a,p.b))
      for(const n of [p.net,p.potentialNet,o?p.net-o.net:0])if(Number.isFinite(n))max=Math.max(max,Math.abs(n))
    }
    scale=Math.max(5,Math.ceil(max/5)*5)
    $('case').value=i
    $('prev').disabled=i===0
    $('next').disabled=i===cases.length-1
    $('count').textContent=`${i+1} / ${cases.length}`
    $('caption').textContent=scene.caption??''
    $('source').textContent=scene.source??scene.id
    $('round').textContent=`第 ${base.matrix.round} 回合`
    $('title').textContent=scene.title
    $('total').textContent=`已估算 ${scene.total??scene.moves.length} 个落点 · 精选 ${featured.length} 个`
    const options=(items,start)=>items.map((m,j)=>`<option value="${j+start}">${start?'仅估分':label(m.label)} · ${actorCell(m)} · 移力 ${m.cost} · Δ ${signed(m.delta)}</option>`).join('')
    $('options').innerHTML=more.length?`<optgroup label="精选落点">${options(featured,0)}</optgroup><optgroup label="其他落点 · 未重打终局">${options(more,featured.length)}</optgroup>`:options(featured,0)
    $('moves').innerHTML=featured.map((m,j)=>`<button class="move" data-move="${j}" aria-pressed="false">
      <span>${j===scene.original?'原 AI 落点':label(m.label)} <small>${actorCell(m)}</small></span>
      <strong>${num(m.score)}</strong> ${tag(m.delta)}<small>移力 ${m.cost}${m.special?' · 特殊格':''}${m.outcome?' · '+(m.outcome.win?'胜':m.outcome.timeout?'超时':'负'):''}</small>
      </button>`).join('')
    $('best').onclick=()=>selectMove(scene.moves.reduce((best,m,j)=>m.score>scene.moves[best].score?j:best,scene.original))
    pinned=false
    scope='all'
    mode='net'
    pick=null
    selectMove(scene.original)
  }
  function metrics(){
    const f=move.features,b=base.features,u=actor(move),old=actor(base)
    $('actor').innerHTML=`<strong>${name(u)}</strong> <span class="faint">#${scene.actor} · ${role(u)}</span>`
    $('position').innerHTML=`${label(old.terrainName??old.terrain)} ${tile(old)} <span>→</span> ${label(u.terrainName??u.terrain)} ${tile(u)}`
    const end=move.outcome
    $('special').hidden=!move.special
    $('end').hidden=!end
    if(end)$('end').innerHTML=`<b class="${end.win?'plus':'minus'}">重排后${end.win?'胜':end.timeout?'超时':'负'}</b>　${end.rounds} 回合 · 损失 ${end.losses} 支部队<span>强制移动一步后重新规划，后续队列可能与历史 AI 不同。</span>${move.followup?'<div class="followup">'+esc(move.followup)+'</div>':''}`
    else $('end').textContent=''
    const metric=(text,prior,now,decimals=0,unit='',invert=false)=>{
      const diff=now-prior
      return `<div><small>${text}</small><div class="reading"><span>${num(prior,decimals)}</span> → <b class="${tone(invert?-diff:diff)}">${num(now,decimals)}${unit}</b></div></div>`
    }
    $('score').innerHTML=`<small>静态攻防差 · 原步 → 当前</small>
      <div><span>${num(base.score)} → </span><strong>${num(move.score)}</strong> ${tag(move.delta)}</div>`
    $('metrics').innerHTML=[metric('我方净输出',b.offense,f.offense,1),metric('敌方净输出',b.danger,f.danger,1,'',true),
      metric('我方有利配对',b.ready,f.ready),metric('敌方有利配对',b.threats,f.threats,0,'',true),
      metric('受威胁单位',b.exposed,f.exposed,0,'',true),metric('无反击配对',b.free,f.free),
      metric('相邻友军',b.support,f.support),metric('地形攻击修正',b.terrain,f.terrain,0,' 点'),
      metric('剩余移动力',b.mobility,f.mobility)].join('')
  }
  function selectMove(i){
    move=scene.moves[i]
    pairs=indices[i]
    $('options').value=i
    for(const b of $('moves').children)b.setAttribute('aria-pressed',String(+b.dataset.move===i))
    const strip=$('moves'),active=strip.children[i]
    if(active){
      const step=active.offsetWidth+8,visible=Math.round((strip.clientWidth+8)/step)
      strip.scrollLeft=strip.children[Math.max(0,i-Math.floor((visible-1)/2))].offsetLeft
    }
    metrics()
    if(!pinned||!pick||!pair(pick.ally,pick.enemy)){
      pinned=false
      pick=move.focus
    }
    table()
  }
  const health=u=>`<span class="health" aria-hidden="true"><i style="width:${Math.max(0,Math.min(100,100*u.hp/Math.max(1,u.maxHp)))}%"></i></span>`
  const head=(u,mine)=>`<div class="unit ${mine&&u.id===scene.actor?'actor':''}" title="${name(u)} · ${role(u)} · ${tile(u)}">
    <strong>${name(u)}</strong><small>${mine?'#'+u.id:side(u)+' · #'+u.id}</small>
    ${health(u)}<small>${u.hp} / ${u.maxHp}</small></div>`
  function matrixCell(a,b,i,j){
    const t=pair(a.id,b.id),v=value(a.id,b.id)
    const blank=!Number.isFinite(v)||Math.abs(v)<.005&&!potential(t)&&
      (mode!=='change'||!potential(baseline(a.id,b.id)))
    const s=blank?'·':Math.abs(v)<.005?'0':signed(v,Math.abs(v)<.1?2:1)
    const text=`${name(a)} #${a.id} 对 ${name(b)} #${b.id}，${modeName[mode]} ${blank?'无可预演交锋':s}`
    const f=move.allocation?.forward?.some(e=>e.actor===a.id&&e.target===b.id)
    const r=move.allocation?.reverse?.some(e=>e.actor===b.id&&e.target===a.id)
    const mark=(f?' 我方已计分':'')+(r?' 敌方已计分':'')
    return `<td><button data-r="${i}" data-c="${j}" aria-label="${text+mark}" title="${text+mark}" tabindex="-1"
       aria-pressed="false" class="cell${blank?' blank':''}${f?' us':''}${r?' them':''}" style="${color(v)}">${s}</button></td>`
  }
  function table(){
    const m=move.matrix
    own=scope==='actor'?m.own.filter(a=>a.id===scene.actor):m.own
    foes=m.foes
    $('scope').value=scope
    $('legend').innerHTML=`<span>−${scale}</span><span>0</span><span>+${scale}</span>`
    for(const btn of $('modes').children)btn.setAttribute('aria-pressed',String(btn.dataset.mode===mode))
    $('guide').textContent=mode==='change'?'当前净值减原步净值。绿色表示相对原步改善。':
      mode==='potential'?'假设双方都能行动，站位不变。绿色偏向我方。':
      '我方正净伤减敌方反向正净伤。绿色偏向我方，红色偏向敌方。'
    $('size').textContent=`${own.length} × ${foes.length}`
    const grid=$('matrix')
    if(!own.length||!foes.length){
      grid.innerHTML=''
      $('noGrid').hidden=false
      $('details').hidden=true
      $('status').textContent='暂无可选配对'
      $('auto').disabled=true
      return
    }
    $('details').hidden=false
    $('noGrid').hidden=true
    grid.innerHTML=`<thead><tr><th class="corner"><span>敌方 →</span><span>↓ 我方</span></th>${foes.map(u=>'<th scope="col">'+head(u,false)+'</th>').join('')}</tr></thead><tbody>`+
      own.map((a,i)=>`<tr><th scope="row">${head(a,true)}</th>${foes.map((b,j)=>matrixCell(a,b,i,j)).join('')}</tr>`).join('')+'</tbody>'
    let i=own.findIndex(a=>a.id===pick?.ally),j=foes.findIndex(b=>b.id===pick?.enemy)
    if(i<0)i=Math.max(0,own.findIndex(a=>a.id===scene.actor))
    if(j<0)j=foes.reduce((k,b,l)=>Math.abs(pair(own[i].id,b.id)?.net??0)>Math.abs(pair(own[i].id,foes[k].id)?.net??0)?l:k,0)
    selectPair(i,j,false)
  }
  function selectPair(i,j,manual,keyboard=false){
    const grid=$('matrix'),body=grid.tBodies[0],headers=grid.tHead.rows[0].cells
    const previous=body.rows[row]?.cells[col+1]?.firstElementChild
    if(previous){
      previous.tabIndex=-1
      previous.setAttribute('aria-pressed','false')
      body.rows[row].cells[0].classList.remove('hot')
      headers[col+1].classList.remove('hot')
    }
    row=i;col=j
    const cell=body.rows[i].cells[j+1].firstElementChild
    cell.tabIndex=0
    cell.setAttribute('aria-pressed','true')
    body.rows[i].cells[0].classList.add('hot')
    headers[j+1].classList.add('hot')
    if(keyboard)cell.focus({preventScroll:true})
    const box=$('board'),bounds=box.getBoundingClientRect(),pos=cell.getBoundingClientRect()
    const left=headers[0].getBoundingClientRect().right,top=headers[0].getBoundingClientRect().bottom
    if(pos.left<left||pos.right>bounds.right-10)box.scrollLeft+=pos.left-left-(box.clientWidth-(left-bounds.left)-pos.width)/2
    if(pos.top<top||pos.bottom>bounds.bottom-10)box.scrollTop+=pos.top-top-(box.clientHeight-(top-bounds.top)-pos.height)/2
    const a=own[i],b=foes[j]
    pick={ally:a.id,enemy:b.id}
    if(manual)pinned=true
    $('auto').disabled=!pinned
    $('status').textContent=(pinned?'固定配对':'当前配对')+' · #'+a.id+' 对 #'+b.id
    describe(a,b,pair(a.id,b.id),baseline(a.id,b.id))
  }
  function profile(u,mine){
    const peers=mine?move.matrix.own:move.matrix.foes
    const help=(u.healers??[]).map(id=>unit(id,peers)).filter(Boolean)
    const skills=(u.skills??[]).map(label).join('、')
    const gear=label(u.gearName??u.gear??'无')
    const effects=(u.effects??[]).map(e=>label(e.name)).join('、')
    return `<section class="profile ${mine?'ours':'theirs'}">
      <small>${side(u)} · #${u.id} · ${role(u)}</small>
      <h3>${name(u)}</h3>${health(u)}
      <div class="hp">生命 ${u.hp} / ${u.maxHp}</div>
      <div>${label(u.terrainName??u.terrain)} ${tile(u)}</div>
      <div>射程 ${u.reach} · 移力 ${u.mp}</div><div>装备 · ${gear||'无'}</div>
      ${help.length?'<div>治疗支援 · '+help.map(name).join('、')+'</div>':''}
      <details><summary>属性与技能</summary>
        <div>物防 ${u.physicalDefense??'—'} · 魔防 ${u.magicDefense??'—'}</div>
        <div>闪避 ${u.evade??'—'}% · 地形 ${signed(u.ground,0)} 点</div>
        <div>技能点 ${u.sp??'—'} · ${skills||'无技能'}</div>
        ${effects?'<div>状态 · '+effects+'</div>':''}
      </details>
      </section>`
  }
  function screening(a){
    return (a?.screens??[]).map(id=>{
      const u=unit(id,move.matrix.own)??unit(id,move.matrix.foes)
      return u?name(u)+' '+tile(u):'#'+esc(id)
    }).join('、')
  }
  function attack(a){
    if(!a)return '—'
    const kind=a.range==='skill'?'技能':a.magic?'法术':a.range==='melee'?'近战':'远射'
    const stats=Number.isFinite(a.damage)&&Number.isFinite(a.strikes)?' · '+a.damage+' × '+a.strikes:''
    const extra=(a.tactics??[]).map(t=>label(t.name)+(Number.isFinite(t.percent)?' '+signed(t.percent,0)+'%':'')).join('、')
    return `<b>${label(a.name)}</b> · ${kind}${stats}${a.spCost?' · 消耗 '+a.spCost+' 技能点':''}
      <small>命中 ${a.chance??'—'}% · 暴击 ${a.crit??'—'}%${extra?' · '+extra:''}</small>`
  }
  function duel(t,reverse){
    if(!t)return '<section class="duel">无可见资料</section>'
    const ready=reverse?t.potential:t.legal
    const state=ready?(reverse?'原地可威胁':'当前可出手'):(why[t.reason]??'无法出手')
    const title=reverse?'敌方先攻':'我方先攻'
    const status=`<span class="badge ${ready?(reverse?'red':'teal'):''}">${state}</span>`
    const contribution=move.allocation?.[reverse?'reverse':'forward']?.find(e=>
      e.actor===(reverse?pick.enemy:pick.ally)&&e.target===(reverse?pick.ally:pick.enemy))
    const focus=mode==='potential'?t.potentialFocus:t.focus
    const heading=`<div class="duelTitle"><b>${title}</b>${status}<small>${mode==='potential'?'潜在集火':'可集火'} ${focus??0} 人</small></div>`
    if(!Number.isFinite(t.net))return `<section class="duel">${heading}</section>`
    const sideNet=reverse?-t.net:t.net,screen=screening(t.attack),cover=screening(t.counter)
    const stats=[['造成',num(t.dealt)],['承受',num(t.taken)],
      ['先攻方净伤',signed(t.net)],['击倒',pct(t.kill)],['阵亡',pct(t.loss)]]
    return `<section class="duel">${heading}
      <div class="duelStats">${stats.map(([k,v],i)=>`<div><small>${k}</small><b class="${i===2?tone(sideNet):''}">${v}</b></div>`).join('')}</div>
      ${!ready?'<small>仅为忽略行动时序后的估算。</small>':''}
      ${contribution?'<small>本次分配计入全局攻防差 '+signed(reverse?-contribution.value:contribution.value)+'</small>':''}
      ${screen?'<small>进攻受掩护影响 · '+screen+'</small>':''}
      ${cover?'<small>反击受掩护影响 · '+cover+'</small>':''}
      <details><summary>${label(t.attack?.name??'攻击')} 命中 ${t.attack?.chance??'—'}% · ${t.counter?'反击命中 '+t.counter.chance+'%':'无反击'}</summary>
        <div class="weapon"><span>进攻</span><div>${attack(t.attack)}</div></div>
        <div class="weapon"><span>反击</span><div>${attack(t.counter)}</div></div>
        ${t.first?'<small>反击抢先 · '+label(t.first)+'</small>':''}
      </details></section>`
  }
  function describe(a,b,p,o){
    const sight=p?.sight==null?'':p.sight?'视线可达':'视线受阻'
    const distance=Number.isFinite(p?.distance)?p.distance+' 格':'跨层'
    const field=mode==='potential'?'potentialNet':'net',prior=o?.[field],current=p?.[field]
    const change=Number.isFinite(prior)&&Number.isFinite(current)?tag(current-prior):''
    $('details').innerHTML=`<div class="pairTitle"><h2>配对明细</h2><span>${distance} ${sight}</span></div>
      <div class="profiles">${profile(a,true)}${profile(b,false)}</div>
      <div class="pairScore"><span>${mode==='potential'?'潜在净值':'交锋净值'}</span><span>${num(prior)} → <b>${num(current)}</b></span> ${change}</div>
      ${duel(p?.forward,false)}${duel(p?.reverse,true)}
      <small class="note">伤害为期望生命值，含反击。击倒与阵亡从这一行先攻方的角度计算。</small>`
  }
  $('case').innerHTML=cases.map((s,i)=>`<option value="${i}">${i+1} · ${label(s.title)}</option>`).join('')
  $('case').onchange=()=>selectCase(+$('case').value)
  $('prev').onclick=()=>selectCase(+$('case').value-1)
  $('next').onclick=()=>selectCase(+$('case').value+1)
  $('options').onchange=()=>selectMove(+$('options').value)
  $('reset').onclick=()=>selectMove(scene.original)
  $('moves').onclick=e=>{
    const button=e.target.closest('[data-move]')
    if(button)selectMove(+button.dataset.move)
  }
  $('scope').onchange=()=>{scope=$('scope').value;pinned=false;pick=move.focus;table()}
  $('modes').onclick=e=>{
    const button=e.target.closest('[data-mode]')
    if(button){mode=button.dataset.mode;table()}
  }
  $('auto').onclick=()=>{pinned=false;pick=move.focus;table()}
  $('matrix').onclick=e=>{
    const button=e.target.closest('.cell')
    if(button)selectPair(+button.dataset.r,+button.dataset.c,true)
  }
  $('matrix').onkeydown=e=>{
    if(!e.target.closest('.cell'))return
    const target={ArrowDown:[row+1,col],ArrowUp:[row-1,col],ArrowLeft:[row,col-1],
      ArrowRight:[row,col+1],Home:[e.ctrlKey?0:row,0],End:[e.ctrlKey?own.length-1:row,foes.length-1]}[e.key]
    if(!target)return
    e.preventDefault()
    if(own[target[0]]&&foes[target[1]])selectPair(...target,true,true)
  }
  const skills=cases.some(c=>[...c.moves,...(c.more??[])].some(m=>m.matrix.pairs.some(p=>
    p.forward?.attack?.range==='skill'||p.reverse?.attack?.range==='skill')))
  $('limits').textContent='只比较当前可见站位，不推演敌军移动、隐藏格和后续指令。'+
    (skills?'包含可预演的伤害技能，只计算当前目标。':'未计入额外施法。')
  if(cases.length)selectCase(0)
  else $('app').innerHTML='<div class="pane">没有可展示的局面。</div>'
}

export function render(data){
  const raw=JSON.stringify(data).replaceAll('<','\\u003c')
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';script-src 'unsafe-inline';base-uri 'none'">
<title>雾河战记 · 角色对阵矩阵</title>
<style>
*{box-sizing:border-box}html{color-scheme:light;--ink:#162c35;--muted:#5e7178;--mint:#007461;--red:#ac3d2b;--line:#dbe4e4;--head:#102f3c}
body{margin:0;background:#edf2f2;color:var(--ink);font:14px/1.55 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
h1,h2,h3,p{margin:0}h1{font-size:23px;letter-spacing:.05em}h2{font-size:18px}h3{font-size:16px}
small,.faint,.note{font-size:12px;color:var(--muted)}small{display:block}b,strong{font-weight:680}
button,select{font:inherit;font-weight:550;color:inherit;cursor:pointer;background:white;border:1px solid #cbd8db;
 border-radius:8px;min-height:35px;padding:6px 11px;max-width:100%}button:disabled{opacity:.42;cursor:default}
button:hover:not(:disabled),select:hover{border-color:#00947b}button:focus-visible,select:focus-visible,summary:focus-visible{outline:3px solid #d08811;outline-offset:2px}
select{min-width:0}summary{cursor:pointer}button{touch-action:manipulation}button[aria-pressed=true]{color:white;background:#125658;border-color:#125658}
.wrap{width:min(1570px,96%);margin:auto}.row,.brand,.hub,.pairTitle,.duelTitle,.pairScore,.toolbar,.focusbar{display:flex;align-items:center;gap:10px}
.row,.hub,.pairTitle,.focusbar{justify-content:space-between;flex-wrap:wrap}.tools,.modes{display:flex;gap:6px;align-items:center;min-width:0}
header{background:linear-gradient(110deg,#102b38,#154755);color:white;padding:15px 0;border-bottom:3px solid #d9af60}
.brand svg{width:44px;flex:none}.brand small{color:#e1bf7d;letter-spacing:.21em;font-weight:bold}
header select,header button{background:#ffffff0c;border-color:#70909b;color:#fff;min-height:40px}
header select{width:min(37vw,480px);text-overflow:ellipsis}header option{color:var(--ink)}header button{width:40px;padding:0;font-size:19px}
#count{color:#b6d9d9;font-size:13px;white-space:nowrap}
.hub{gap:7px 12px;margin:18px 0 12px}.hub h2{display:inline;font-size:20px}#round{display:inline-block;color:#0c665b;
 font-size:13px;font-weight:bold;margin-right:10px}#source{overflow-wrap:anywhere}.hub p{color:#4a626a;margin-top:3px}
.pane{background:#fff;border:1px solid var(--line);border-radius:14px;min-width:0;padding:16px;box-shadow:0 3px 7px #16354306}
.position{display:grid;grid-template-columns:minmax(0,1fr) minmax(390px,42%);gap:18px}.position>.left{min-width:0}
.left>.row{gap:6px}.left>.row strong{font-size:17px}#position{font-size:13px}#position span{color:#78949c}
.tools button,#scope{font-size:13px}.tools button{white-space:nowrap}
#moves{display:flex;overflow-x:auto;position:relative;gap:8px;margin:12px 0 6px;padding-bottom:5px;scrollbar-width:thin;scroll-snap-type:x mandatory}
.move{flex:1 0 132px;scroll-snap-align:start;text-align:left;padding:9px 10px;border:1px solid #d7e2e0;background:#f9fbfa;line-height:1.45}
.move>span:first-child{display:block;white-space:nowrap;font-size:13px}.move>span small{display:inline;font-size:11px}
.move strong{font-size:22px}.move[aria-pressed=true] small{color:#c0ebe2}.move[aria-pressed=true] .diff{background:#fff;color:#184840}
#options{max-width:310px;flex:1;font-size:13px}.controls{gap:5px}#special,.hint{color:#82520b;background:#fcf4dc;border-radius:6px;padding:6px 8px;margin-top:8px;font-size:12px}
#end{margin-top:9px;font-size:13px}#end span{color:var(--muted);display:block;font-size:12px}
.followup{margin-top:6px;border-left:3px solid #99bfb7;padding-left:8px;color:#214f53;overflow-wrap:anywhere}
.numbers{border-left:1px solid var(--line);padding-left:18px}.plus{color:var(--mint)}.minus{color:var(--red)}
.diff{font-size:12px;padding:3px 6px;background:#edf2f1;color:#40535a;border-radius:5px;white-space:nowrap;vertical-align:3px}
.diff.plus,.badge.teal{color:var(--mint);background:#e0f4ec}.diff.minus,.badge.red{color:var(--red);background:#fdebe6}
#score{display:flex;align-items:baseline;justify-content:space-between;gap:4px;flex-wrap:wrap;border-bottom:1px solid var(--line);padding-bottom:6px;margin-bottom:9px}
#score strong{font-size:27px;line-height:1.1}#score div>span:first-child{color:var(--muted);font-size:17px}
#metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}.reading{font-size:13px;white-space:nowrap}
.reading span{color:var(--muted)}.reading b{font-size:14px}
.main{display:grid;grid-template-columns:minmax(0,1fr) minmax(335px,28%);gap:14px;margin-top:14px;align-items:start}
.toolbar{flex-wrap:wrap;justify-content:space-between}.toolbar .row{gap:6px}.toolbar h2{font-size:17px}
.modes{gap:2px;background:#edf2f1;border-radius:9px;padding:3px}.modes button{font-size:13px;border:0;background:transparent;min-height:32px;padding:5px 9px}
.modes button[aria-pressed=true]{color:#fff;background:#1e525a}
.legend{display:flex;align-items:center;gap:12px;justify-content:space-between;margin:8px 0;color:var(--muted);font-size:12px;flex-wrap:wrap}
#legend{display:flex;justify-content:space-between;min-width:160px;font-size:11px;text-align:center;border-radius:4px;padding-top:7px;line-height:1.2;background:linear-gradient(90deg,#a73d2b,#f5c2b6,#f2f6f6,#9bdbcd,#136555) top/100% 6px no-repeat}
#board{position:relative;max-height:clamp(356px,60vh,780px);overflow:auto;isolation:isolate;scrollbar-color:#88abae #f5f8f8;
 border:1px solid #d3e0e0;border-radius:10px;background:#fbfdfd;overscroll-behavior:contain}
table{border-spacing:0;width:100%;min-width:max-content;font-size:13px}th,td{padding:1.5px}
th{position:sticky;background:#f1f6f6;color:#27444e}thead th{top:0;z-index:2;border-bottom:1px solid #ccdada}
tbody th,.corner{left:0;z-index:1;border-right:1px solid #ccdada}.corner{top:0;z-index:3;text-align:left;background:#e6efef;color:#4b666f;padding:0 10px}
.corner span{display:block}.corner span:first-child{text-align:right}th.hot{background:#d3e9e8;color:#093c43}
.unit{font-weight:500;line-height:1.33;padding:5px;text-align:center}.unit strong{display:block;white-space:nowrap;max-width:104px;overflow:hidden;text-overflow:ellipsis;margin:auto}
.unit small{font-size:11px;white-space:nowrap}.unit.actor{border-left:3px solid #c6801c;background:#fff0c980}
tbody .unit{display:grid;grid-template-columns:auto auto;gap:1px 6px;align-items:center;min-width:111px;text-align:left}
tbody .unit strong{margin:0}tbody .unit small:nth-child(2){text-align:right}tbody .unit .health{margin:0}
.health{display:block;overflow:hidden;border-radius:10px;background:#d7e2e2;height:4px;margin:3px 0}
.health i{display:block;background:#299281;height:100%;border-radius:10px}thead .health i,.theirs .health i{background:#ce6653}
button.cell{position:relative;display:block;border:0;border-radius:5px;color:#38525b;min-width:68px;width:100%;height:43px;
 font-size:14px;line-height:1;padding:0 4px;background:#eff3f4}
.cell.blank{font-size:19px;color:#a5b8bc;background:#f3f6f7}.cell:hover:not(:disabled){box-shadow:inset 0 0 0 2px #16424e}
.cell[aria-pressed=true],.cell[aria-pressed=true]:hover:not(:disabled){box-shadow:inset 0 0 0 2px #0f2f38,inset 0 0 0 4px #f9d272}
.cell.us:before,.cell.them:after{content:"";display:block;position:absolute;width:6px;height:6px;box-shadow:0 0 0 1px white;border-radius:50%}
.cell.us:before{background:#076b61;top:5px;left:5px}.cell.them:after{background:#b33720;bottom:5px;right:5px}
.focusbar{margin-top:10px;font-size:13px}#auto{font-size:12px;min-height:32px}#noGrid{padding:36px;text-align:center}
.mark{display:inline-block;width:7px;height:7px;border-radius:50%;background:#076b61}.mark.foe{background:#b33720}
.explainer{margin-top:10px;line-height:1.75;font-size:13px;color:#526973}.explainer summary{color:#1d535d}.explainer p{margin:5px 0}
.pairTitle span{font-size:13px;color:var(--muted)}.profiles{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:11px 0}
.profile{font-size:12px;line-height:1.65;border-radius:8px;padding:9px;background:#ebf6f3;overflow-wrap:anywhere}
.profile.theirs{background:#fff1eb}.profile h3{line-height:1.4;margin:2px 0 6px}.profile .hp{font-weight:700}
.profile .health{height:5px}.profile details{margin-top:4px}.pairScore{background:var(--head);padding:8px 10px;color:white;border-radius:8px}
.pairScore span:first-child{margin-right:auto;font-size:12px}.pairScore b{font-size:18px}
.duel{padding:12px 0;border-bottom:1px solid var(--line)}.duelTitle{gap:7px;flex-wrap:wrap}.duelTitle small{margin-left:auto}
.badge{font-weight:600;font-size:12px;background:#edf2f1;color:#536b73;border-radius:6px;padding:2px 6px}
.duelStats{display:grid;grid-template-columns:repeat(5,auto);gap:4px;margin:7px 0;text-align:center}.duelStats small{font-size:11px}.duelStats b{font-size:15px}
.duel details{font-size:13px;color:#375a61;margin-top:5px}.weapon{display:grid;grid-template-columns:34px 1fr;margin-top:5px}
#details .note{display:block;margin-top:10px}footer{padding:15px 0 22px;color:var(--muted);font-size:13px}.jump{display:none}
@media(max-width:1100px){.position{grid-template-columns:minmax(0,1fr) 355px;gap:12px}.numbers{padding-left:12px}.pane{padding:12px}.main{gap:10px}.reading{font-size:12px}}
@media(max-width:865px){.main,.position{grid-template-columns:minmax(0,1fr)}.numbers{border:0;border-top:1px solid var(--line);padding:12px 0 0}
 #board{max-height:53vh}.jump{display:inline;color:#0d685f}.hub{margin:12px 0}.hub h2{font-size:18px}.profiles{gap:12px}.profile{font-size:14px}
 .duelStats b{font-size:17px}.brand svg{width:35px}.brand h1{font-size:20px}.caseTools{width:100%}header select{flex:1}header{padding:10px 0}
 .legend{gap:6px}#legend{margin-left:auto}.reading b{font-size:14px}#score strong{font-size:24px}}
@media(max-width:1380px){.move{flex-basis:calc((100% - 24px)/4)}}
@media(min-width:866px) and (max-width:1139px),(max-width:650px){.move{flex-basis:calc((100% - 16px)/3)}}
@media(max-width:490px){.wrap{width:95%}.pane{padding:11px}.hub p{font-size:13px}#source{font-size:11px}
 .controls{flex-wrap:wrap}#options{min-width:100%;max-width:100%}.controls button{flex:1}.tools button{padding:5px 8px}
 .profile{font-size:12px}.profiles{gap:5px}.profile h3{font-size:15px}.duelStats small{font-size:10px}.duelStats b{font-size:14px}
 #metrics{gap:6px 3px}.reading,.reading b,#metrics small{font-size:11px}.modes{width:100%}.modes button{flex:1;font-size:12px;padding:5px 2px}
 .focusbar{gap:5px;font-size:12px}#auto{padding:4px 6px}.toolbar{gap:7px}tbody .unit{min-width:80px;display:block;padding:3px}
 .unit strong{font-size:12px;max-width:72px}tbody .unit small:nth-child(2){float:right;margin-top:2px}tbody .unit .health{margin:4px 0}
 .unit small{font-size:10px}button.cell{min-width:61px;height:51px;font-size:13px}.position{gap:8px}.reading{letter-spacing:-.25px}
 .move{flex-basis:calc((100% - 8px)/2)}#status{width:100%}#position{font-size:12px}.legend{font-size:11px}}
@media(max-width:365px){.move{padding:7px}.move strong{font-size:19px}.move>span:first-child{font-size:12px}.modes button{font-size:11px}}
</style></head><body>
<header><div class="wrap row">
<div class="brand"><svg viewBox="0 0 48 50" fill="none" aria-hidden="true">
<path d="M24 2 44 13V36L24 48 4 36V13Z" stroke="#f1c77a" stroke-width="2"/>
<path d="M24 8 39 16V33L24 42 9 33V16Z" fill="#224f59" stroke="#7faca8"/>
<path d="m13 29 11-16 11 16-11-5Z" fill="#ffda89"/><path d="m13 32 11-4 11 4-11 6Z" fill="#7ed6bc"/>
</svg><div><small>雾河战记　/　战术分析</small><h1>角色对阵矩阵</h1></div></div>
<div class="tools caseTools"><span id="count"></span><button id="prev" aria-label="上一个局面">‹</button><select id="case" aria-label="选择局面"></select><button id="next" aria-label="下一个局面">›</button></div></div></header>
<main class="wrap" id="app">
<div class="hub"><div><span id="round"></span><h2 id="title"></h2><p id="caption"></p></div>
<div><small id="total"></small><small id="source"></small></div></div>
<div class="pane position"><section class="left"><div class="row"><div id="actor"></div><div id="position"></div></div>
<div id="moves" role="group" aria-label="候选落点"></div>
<div class="tools controls"><select id="options" aria-label="切换全部落点"></select><button id="reset">回到原步</button><button id="best">静态最高分</button></div>
<p id="special" hidden>此格可能触发额外事件，静态估分只比较站位。</p><div id="end" hidden></div></section>
<section class="numbers" aria-live="polite"><div id="score"></div><div id="metrics"></div></section></div>
<div class="main"><section class="pane">
<div class="toolbar"><div class="row"><h2>交锋矩阵</h2><small id="size"></small></div>
<select id="scope" aria-label="显示行"><option value="all">全部我方</option><option value="actor">仅移动角色</option></select>
<div id="modes" class="modes" role="group" aria-label="显示指标"><button data-mode="net">交锋净值</button><button data-mode="change">相对原步</button><button data-mode="potential">忽略时序</button></div></div>
<div class="legend"><span id="guide"></span><span id="legend"></span></div>
<div id="board"><table id="matrix" aria-label="我方为行，敌方为列，可用方向键切换配对"></table><p id="noGrid" hidden>当前没有可见的交锋对象。</p></div>
<div class="focusbar"><span id="status"></span><span><i class="mark"></i> 我方计分　<i class="mark foe"></i> 敌方计分</span>
<button id="auto">跟随落点</button><a class="jump" href="#details">查看明细 ↓</a></div>
<details class="explainer"><summary>怎样阅读矩阵和评分</summary>
<p>每行是一名我方角色，每列是一名对手。点选格子可固定这对角色，再切换落点比较。「·」表示没有可预演的交锋。按方向键可逐格移动。</p>
<p>原步指原 AI 实际移动的落点。单格净伤为造成伤害减承受的反击伤害。交锋净值只比较双方各自正的净伤。相对原步显示同一配对的净值差。</p>
<p>全局攻防差为我方净输出减敌方净输出。每方各自为每名角色分配至多一次进攻，优先选择高净伤，按目标剩余生命扣除过量伤害。圆点标出被计入的配对。</p>
<p>地形修正单位为百分点。相邻友军只数一格以内的友军。无反击配对只计我方有利且预期承伤为零的配对。</p></details>
</section><aside class="pane" id="details" aria-live="polite"></aside></div>
<footer id="limits"></footer></main>
<script type="application/json" id="payload">${raw}</script>
<script>(${viewer.toString()})(JSON.parse(document.getElementById("payload").textContent))</script>
</body></html>`
}

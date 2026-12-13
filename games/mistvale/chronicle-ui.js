;(() => {
  'use strict'
  const M=globalThis.MV
  const bookIcon=b=>({grove:'bow',forge:'shield',sky:'sky',dusk:'moon'})[b.id]
  const bookCarriers=s=>M.bookOf(s)?.carriers?.(s)??(s.quest?.carrier?[s.quest.carrier]:[])
  function bookTrack({s,btn,T,L,icon}){
    return bookCarriers(s).map(id=>{
      const u=s.units.find(v=>v.id===id&&!v.side)
      return u?btn('dispatch:'+id,icon('target')+T('定位 · ','Locate · ')+L(M.stats(u).name)):''
    }).join('')
  }
  function bookTurnHint({s,T,L}){
    if(s.campaign==='sky')return s.round%2?T('东向顺风 →  云翼向右普攻 +20%','Eastbound →  Skywings gain +20% to the right'):
      T('西向顺风 ←  云翼向左普攻 +20%','Westbound ←  Skywings gain +20% to the left')
    return T('第 '+s.round+' 回合','Round '+s.round)+' · '+M.bookOf(s).summary(s,T,L)
  }
  function bookGround({s,selected:u,T,L},p,tile){
    const b=M.bookOf(s)
    if(!u||M.clanOf(u)!==b.race)return ''
    if(b.id==='dusk'){
      const home=M.duskAnchor(s,u)
      if(!home||s.echo.spent||!M.distance(home,p))return ''
      return T(' · 归影起点 ',' · Recall to ')+(home.x+1)+', '+(home.y+1)
    }
    if(b.id==='sky')return s.round%2?T(' · 顺风 →',' · Tailwind →'):T(' · 顺风 ←',' · Tailwind ←')
    if(b.id==='grove'&&tile!=='f'||b.id==='forge'&&!'hck'.includes(tile))return ''
    const next=s.units.some(v=>v.side===u.side&&v.id!==u.id&&M.distance(p,v)===1&&(b.id!=='forge'||M.clanOf(v)===3))
    return ' · '+L(b.feature)+(next?(b.id==='forge'?' −15%':' +15%'):T('未激活',' inactive'))
  }
  function bookGuide({L,icon},b){
    return `<div class="book-rule" data-race="${b.id}"><b>${icon(bookIcon(b))} ${L(b.feature)}</b>${L(b.rule)}</div>`
  }
  const label=(ui,b)=>ui.L(M.clans[b.race].name)
  const portraits=({portrait},b)=>(b.id==='dusk'?['infantry','archer','priest','rider','mage']:
    M.clanUnits.filter(type=>M.clanOf({type})===b.race))
    .map(type=>portrait(M.twilightUnit({campaign:b.id},{type,side:0}))).join('')
  function saveLabel({T,L},saved){
    if(!saved)return T('从第一章开始','Begin chapter 1')
    const s=JSON.parse(saved).state
    const status=s.phase==='lost'?T('战败','Defeat'):s.phase==='won'?T('胜利','Victory'):T('回合 ','Round ')+s.round
    return (s.chapter+1)+'/12 · '+L(M.mapOf(s).title)+' · '+status
  }
  function showChronicles(ui,save){
    const {T,L,btn,box,icon,dialog}=ui
    const list=Object.values(M.books)
    const cards=list.map(b=>{
      const saved=save(b.id)
      return `<article class="book-card" data-race="${b.id}">
        <button class="book-painting" data-do="chronicle:${b.id}"><span>${icon(bookIcon(b))} ${label(ui,b)}</span>
          <strong>${L(b.title)}</strong><span class="book-portraits">${portraits(ui,b)}</span></button>
        <div class="book-copy"><small>${T('领主 ','Lord ')}${L(b.name)}　·　${L(b.feature)}</small>
          <p>${L(b.intro)}</p><div class="book-slot">${saveLabel(ui,saved)}</div>
          ${btn('chronicle:'+b.id,icon('book')+(saved?T('战役进度','Campaign progress'):T('十二章连战','12-chapter campaign')),'gold')}
          ${btn('levels:'+b.id,icon('map')+T('自由选关','Free play'))}
        </div></article>`
    }).join('')
    box('chronicles',T('种族战役','Campaigns'),`<div class="book-shelf">${cards}</div>
      <div class="book-more">${btn('campaign',icon('crown')+T('雾河主线','The River War'))}
      ${btn('tide',icon('moon')+T('逆潮十二夜','Twelve Nights Against the Tide'))}</div>
      <small class="book-note">${T('每条战役的连战与自由局分别保存。连战可带走领主、两名随从和背包。','Each campaign and free game saves separately. Your lord, two companions and pack travel between chapters.')}</small>`)
    dialog.querySelectorAll('.book-painting').forEach((el,i)=>M.styleChapter(el,list[i],i))
  }
  function showChronicle(ui,b,saved){
    const {s,T,L,btn,box,dialog,icon}=ui
    const d=saved?M.difficultyOf(JSON.parse(saved).state):M.difficultyOf(s)
    const select=saved?
      `<div class="tide-save"><span>${saveLabel(ui,saved)}</span><b>${M.difficultyNames(T)[d]}</b></div>
        ${btn('resumeChronicle:'+b.id,icon('play')+T('继续连战','Resume campaign'),'gold')}`:
      `<h3>${T('选择难度','Difficulty')}</h3>
        <div class="tabs tide-difficulty">${M.difficultyNames(T).map((title,i)=>`<button class="btn" data-book-difficulty="${i}">${title}</button>`).join('')}</div>
        <small class="tide-stakes"></small>
        ${btn('beginChronicle:'+b.id,icon('play')+T('开启十二章连战','Begin campaign'),'gold')}`
    box('tide-hall book-hall',L(b.title),`<div class="tide-vista" data-race="${b.id}">
      <span>${icon(bookIcon(b))}${label(ui,b)}</span><b>${L(b.name)} · ${L(b.role)}</b><div>${portraits(ui,b)}</div></div>
      <p>${L(b.intro)}</p>${bookGuide(ui,b)}${select}
      <div class="book-more">${btn('levels:'+b.id,icon('map')+T('自由选关','Free play'))}${btn('chronicles',icon('book')+T('其他战役','Campaigns'))}</div>
      <small class="book-note">${T('领主、两名随从与背包跨章继承。自由局使用独立存档。','Carry over your lord, two companions and pack. Free play has its own save.')}</small>`)
    M.styleChapter(dialog.querySelector('.tide-vista'),b,0)
    if(saved)return
    function choose(difficulty){
      for(const el of dialog.querySelectorAll('[data-book-difficulty]')){
        const on=difficulty===Number(el.dataset.bookDifficulty)
        el.setAttribute('aria-pressed',String(on))
        el.classList.toggle('chosen',on)
      }
      const m=M.mapOf({campaign:b.id,chapter:0,difficulty})
      dialog.querySelector('.tide-stakes').textContent=L(m.title)+' · '+M.difficultySummary(ui,m,difficulty)
    }
    choose(d)
    dialog.onclick=e=>{
      const el=e.target.closest('[data-book-difficulty]')
      if(el)choose(Number(el.dataset.bookDifficulty))
    }
  }
  function mintPanel({s,T,btn,icon}){
    if(!s.echo||M.mapOf(s).duskIndex!==4)return ''
    const {plate,target,canDial}=M.duskMold
    const {pair,steam}=s.quest
    const cells=plate.join('').split('').map((v,i)=>{
      const hole=target.indexOf(i)
      const stamp=(k,key)=>pair[k]===i?`<i class="${key}">${icon(key)}</i>`:''
      const slot=hole===0?'sun':hole===1?'moon':''
      const label=(v==='#'?'wall':slot?'socket '+slot:'')+(hole>=0&&pair[hole]===i?' locked':'')
      return `<span class="${label}">${stamp(0,'sun')}${stamp(1,'moon')}</span>`
    }).join('')
    const arrows=['↑','→','↓','←'].map((arrow,i)=>btn('dial:'+i,arrow,'',!canDial(s,i))).join('')
    return `<section class="coin-press">
      <div><b>${T('双面压印','Coin press')}</b><strong>${T('蒸汽','Steam')}　${steam}</strong></div>
      <div class="dies"><div class="die-board">${cells}</div><div class="die-arrows">${arrows}
        ${btn('dial:4',T('复位','Reset'),'',!canDial(s,4))}</div></div>
      <div class="die-goals">${icon('sun')} ${T('日模到金框','Sun to gold')}　${icon('moon')} ${T('月模到紫框','Moon to violet')}</div>
      <small>${T('箭头推日模，月模反向移动。撞墙或碰到边界时，只有受阻的字模停下。','Arrows move the sun. The moon goes the opposite way. Walls and edges stop only the blocked die.')}</small>
      ${steam?'':`<small>${T('让友军在炉台上守过敌方回合，获取蒸汽。','Hold a furnace through the enemy turn to gain steam.')}</small>`}
    </section>`
  }
  Object.assign(M,{bookIcon,bookCarriers,bookTrack,bookTurnHint,bookGround,bookGuide,showChronicles,showChronicle,mintPanel})
})()

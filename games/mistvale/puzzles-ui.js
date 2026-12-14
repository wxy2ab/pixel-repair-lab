// Browser-only puzzle journal. Only the first stone of a pending swap lives
// here. The actual boards, hints and unlocks are expedition save data.
;(() => {
  'use strict'
  const M=globalThis.MV
  const {clueHolds,flowing,around}=M.puzzleFrame
  const symbols=[
    'M12 2L15 8 22 9 17 14 18 21 12 18 6 21 7 14 2 9 9 8Z',
    'M18 18A10 10 0 0 1 7 2A10 10 0 1 0 22 16Z',
    'M2 12Q10 2 17 10L22 6V18L17 14Q10 22 2 12ZM7 11h1',
    'M12 2L5 10H8L3 18H21L16 10H19ZM12 18V23',
    'M12 22Q1 20 6 9L9 12Q13 7 11 2Q22 11 19 17Q17 22 12 22Z',
    'M2 22L16 8M6 18Q3 5 21 3Q21 10 16 14H12L14 16Q10 19 6 18Z',
  ]
  const glyphs={
    runes:'M3 6L9 2 15 6 21 2V18L15 22 9 18 3 22ZM9 2V18M15 6V22',
    lights:'M6 7L12 2 18 7 16 17H8ZM12 2V17M6 7H18M9 21H15',
    pipes:'M4 2V9H12V16H20V22M20 3V9H12V16H4V22M9 12H15',
    orbits:'M2 12A10 10 0 1 0 22 12A10 10 0 1 0 2 12M6 12A6 6 0 1 0 18 12A6 6 0 1 0 6 12M12 12L19 5',
  }
  const emblem=d=>'<svg class="pz-symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>'
  const btn=(id,label,cls='',disabled=false,extra='')=>'<button type="button" data-puzzle="'+id+
    '" class="'+cls+'" '+(disabled?'disabled ':'')+extra+'>'+label+'</button>'
  const range=n=>Array.from({length:n},(_,i)=>i)
  const cellName=(T,i,n)=>T('第 '+(Math.floor(i/n)+1)+' 行第 '+(i%n+1)+' 列',
    'row '+(Math.floor(i/n)+1)+', column '+(i%n+1))
  const worlds=T=>T(['地表','地下','天空'],['Surface','Depths','Sky'])
  const runeNames=T=>T(['星','月','鱼','杉','火','羽'],['Star','Moon','Fish','Pine','Fire','Feather'])
  const directions=(T,kind)=>({
    runes:T('点两块石符交换位置。从左到右排列，使每条碑文都成立。',
      'Tap two stones to swap them. Arrange them left to right to satisfy every clue.'),
    lights:T('点一盏灯，它和上、下、左、右的邻灯都会切换明暗。让所有灯同时亮起。',
      'Tap a lantern to toggle it and the neighbours above, below, left and right. Light every lantern.'),
    pipes:T('点击水渠使它顺时针转动。把左上角的泉水引到每一格，不能留下断口。',
      'Tap a channel to rotate it clockwise. Carry water from the top left to every tile without broken ends.'),
    orbits:T('点一个刻盘，它和右边的刻盘都前进一格。天空带动地表，越过最大读数回到 0。让三盘符合下方的记录。',
      'Tap a dial to advance it and the next dial. Sky drives Surface. After the largest number comes 0. Match the three readings below.'),
  })[kind]
  // The journal can guide a search without pinpointing a shrine in the mist.
  function direction({s,T},p){
    return M.surveyDirection(M.mapOf(s),p,T)
  }
  function shrines(ui) {
    const {s,T,L}=ui, map=M.mapOf(s)
    const solved=map.puzzles.slice(0,3).filter(p=>M.puzzleSolved(s,p.id)).length
    const goal=map.rules.puzzles
    const progress='<div class="pz-trail">'+map.puzzles.map(p=>'<span class="pz-'+p.kind+
      (M.puzzleSolved(s,p.id)?' solved':'')+'">'+emblem(glyphs[p.kind])+'</span>').join('')+'</div>'
    return progress+'<p>'+T('先解开任意 '+goal+' 处石印，再解开三界星盘。派部队停在发光的格子上，之后可随时从这里继续。每解开一处获得 8 金币。',
      'Solve any '+goal+' of the three seals, then the astral lock. Stop a troop at a shrine to study it here at any time. Each solution earns 8 gold.')+'</p>'+
      '<div class="pz-list">'+map.puzzles.map(p=>{
        const done=M.puzzleSolved(s,p.id), a=s.puzzles[p.id]
        const hint=done?T('已解开','Solved'):!a.active?T('待探索','Unvisited'):
          M.puzzleUnlocked(s,p.id)?T('可解谜','Ready'):T('石印','Seals')+' '+solved+'/'+goal
        const read=done&&p.id<3?' · '+worlds(T)[p.id]+T('刻盘读数 ',' dial ')+map.puzzles[3].target[p.id]:''
        const hidden=M.explored?.(s,p)===false
        const name=worlds(T)[p.z]+(hidden?' · '+direction(ui,p):'')+' · '+hint+read
        return '<div class="pz-row pz-'+p.kind+(done?' solved':'')+'">'+
          btn('open:'+p.id,emblem(glyphs[p.kind])+'<span><b>'+L(p.title)+'</b><small>'+name+'</small></span>','pz-entry')+
          (hidden?'':btn('locate:'+p.id,ui.icon('target')+T('定位','Locate'),'btn pz-locate'))+'</div>'
      }).join('')+'</div>'
  }
  function runes(T,def,board,pick,solved) {
    const names=runeNames(T)
    const tiles=board.map((id,i)=>btn('tile:'+i,emblem(symbols[id])+'<span>'+names[id]+'</span>',
      'pz-rune pz-r'+id,solved,'aria-pressed="'+(i===pick)+'"')).join('')
    const clues=def.clues.map(c=>{
      const [type,x,y]=c, a=names[x],b=names[y]
      const text={
        left:T(a+' 在 '+b+' 的左边。',a+' is left of '+b+'.'),
        next:T(a+' 紧挨着 '+b+'，并在它左边。',a+' is immediately left of '+b+'.'),
        pair:T(a+' 和 '+b+' 相邻。',a+' and '+b+' are neighbours.'),
        gap:T(a+' 和 '+b+' 之间隔一块石符。',a+' and '+b+' have one stone between them.'),
      }[type]
      const ok=clueHolds(board,c)
      return '<li class="'+(ok?'met':'')+'"><span>'+(ok?'✓':'○')+'</span>'+text+'</li>'
    }).join('')
    return '<div class="pz-stones">'+tiles+'</div><ul class="pz-clues">'+clues+'</ul>'
  }
  function mosaic(T,def,board,solved) {
    const water=def.kind==='pipes'
    const wet=water&&flowing(def.n,board)
    const cells=board.map((v,i)=>{
      const lit=water?wet.has(i):!!v
      let inside='', state=''
      if(!water) {
        inside=emblem(glyphs.lights)
        state=lit?T('亮','lit'):T('暗','dark')
      }else{
        const ends=['12 0','24 12','12 24','0 12']
        const sides=T(['上','右','下','左'],['north','east','south','west'])
        const dirs=range(4).filter(d=>v>>d&1)
        const d=dirs.map(j=>'M12 12L'+ends[j]).join('')
        state=dirs.map(j=>sides[j]).join(' ')+(lit?T(' 通水',' wet'):'')
        inside='<svg viewBox="0 0 24 24" aria-hidden="true"><path class="rim" d="'+d+'"/><path d="'+d+'"/>'+
          '<circle cx="12" cy="12" r="'+(i?3.3:5)+'"/>'+
          (!i?'<path class="drop" d="M12 8Q7 15 12 15.5Q17 15 12 8Z"/>':'')+'</svg>'
      }
      return btn('tile:'+i,inside,'pz-cell'+(lit?' lit':''),solved||v===15,
        'aria-label="'+cellName(T,i,def.n)+' '+state+'"'+(!water?' aria-pressed="'+lit+'"':''))
    }).join('')
    const total=water?wet.size:board.filter(Boolean).length
    return '<div class="pz-grid pz-'+def.kind+'" style="--n:'+def.n+'">'+cells+'</div>'+
      '<div class="pz-caption">'+(water?T('通水','Watered'):T('点亮','Lit'))+'　'+total+' / '+board.length+'</div>'
  }
  function dials({s,T},def,board,solved) {
    const labels=worlds(T)
    const known=i=>M.puzzleSolved(s,i)
    const wheels=board.map((v,i)=>{
      const marks=range(def.n).map(k=>'<path class="'+(v===k?'needle':'')+'" transform="rotate('+
        (k*360/def.n)+' 50 50)" d="M50 7V'+(v===k?29:15)+'"/>').join('')
      return btn('tile:'+i,'<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45"/>'+
        marks+'<text x="50" y="63">'+v+'</text></svg><span>'+labels[i]+'</span>',
      'pz-dial pz-r'+(i+1),solved,'aria-label="'+labels[i]+' '+v+'"')
    }).join('')
    const target=def.target
    const readings=labels.map((name,i)=>'<span>'+name+' <b>'+(known(i)?target[i]:'?')+'</b></span>').join('')
    const equations=[0,1].map(i=>'<li class="'+(board[i]+board[i+1]===target[i]+target[i+1]?'met':'')+'">'+
      labels[i]+' + '+labels[i+1]+' = '+(target[i]+target[i+1])+'</li>').join('')
    return '<div class="pz-row pz-wheels">'+wheels+'</div><div class="pz-caption">'+
      T('刻度','Range')+'　0 – '+(def.n-1)+'</div><div class="pz-readings">'+readings+
      '</div><ul class="pz-clues pz-sums">'+equations+'</ul>'
  }
  function hint(T,def,a) {
    if(!a.hints)return ''
    const {kind,n}=def, {cell,other}=M.puzzleNext(def,a.board)
    let lines
    if(kind==='runes'){
      const names=runeNames(T), rune=names[a.board[other]]
      lines=[T('把紧邻的符号看作一组。再根据左右顺序，排除不能放在最左侧的石符。','Group adjacent stones. Use left and right clues to rule stones out of the first position.'),
        T(rune+' 应放在第 '+(cell+1)+' 位。',rune+' belongs in position '+(cell+1)+'.'),
        T('交换第 '+(cell+1)+' 和第 '+(other+1)+' 块。','Swap stones '+(cell+1)+' and '+(other+1)+'.')]
    }else if(kind==='lights'){
      const count=around(cell,n).filter(i=>i>=0).length+1
      lines=[T('同一盏灯点两次会抵消。选好第一排后，从上往下，按暗灯正下方的灯补亮。','Two taps cancel. Choose the first row, then work down the board, tapping just below each dark lantern.'),
        T('下一步在第 '+(Math.floor(cell/n)+1)+' 行，能同时切换 '+count+' 盏灯。','The next tap is in row '+(Math.floor(cell/n)+1)+' and flips '+count+' lanterns.'),
        T('点'+cellName(T,cell,n)+'。','Tap '+cellName(T,cell,n)+'.')]
    }else if(kind==='pipes'){
      lines=[T('从四角开始。每个接口都要对上相邻一格，水不能流出边界。','Start at the corners. Each opening needs a matching neighbour. No channel may face the outer wall.'),
        T('第 '+(Math.floor(cell/n)+1)+' 行还有接口朝向需要调整。','A channel in row '+(Math.floor(cell/n)+1)+' still needs turning.'),
        T('顺时针转动'+cellName(T,cell,n)+'一次。','Rotate '+cellName(T,cell,n)+' once.')]
    }else{
      const label=worlds(T)[cell]
      lines=[T('先用石印上的已知读数和两条等式，算出缺失的读数。','Use the known readings and the two sums to fill in the missing values.'),
        T('目标读数从左到右为 ','From left to right the targets are ')+def.target.join(' · '),
        T('把'+label+'刻盘前进一格。','Advance the '+label+' dial once.')]
    }
    return '<div class="pz-hint" role="status">'+lines[a.hints-1]+'</div>'
  }
  function body(ui,p,pick) {
    const {s,T,icon}=ui
    const a=s.puzzles[p.id], done=M.puzzleSolved(s,p.id), ready=M.puzzleUnlocked(s,p.id)
    const hidden=M.explored?.(s,p)===false
    const location=worlds(T)[p.z]+' · '+(hidden?direction(ui,p):(p.x+1)+', '+(p.y+1))
    const heading='<div class="pz-meta">'+btn('journal','‹ '+T('解谜手册','Journal'))+
      '<span>'+location+'</span>'+(hidden?'':btn('locate:'+p.id,icon('target')+T('定位','Locate')))+'</div>'
    if(hidden)return heading+'<p>'+T('向这个方向探索，发现机关后即可定位。','Scout this area to reveal the shrine’s exact location.')+'</p>'
    if(!a.active||!ready){
      return heading+'<div class="pz-closed pz-'+p.kind+'">'+emblem(glyphs[p.kind])+'</div><p>'+
        (!a.active?T('派一支部队停在这座机关上，就能记录它的布局。','Stop a troop on this shrine to record its layout.'):'')+
        (!ready?T('还需解开 '+(M.mapOf(s).rules.puzzles-M.puzzleCount(s))+' 处石印，才能转动三界星盘。',
          ' Solve '+(M.mapOf(s).rules.puzzles-M.puzzleCount(s))+' more seal(s) to turn the dials.'):'')+'</p>'+
        btn(a.active?'journal':'locate:'+p.id,a.active?T('查看石印','View seals'):T('在地图上查看','Show on map'),'btn gold')
    }
    let content=heading
    if(!done)content+='<p class="pz-rule">'+directions(T,p.kind)+'</p>'
    if(p.kind==='runes')content+=runes(T,p,a.board,pick,done)
    else if(p.kind==='orbits')content+=dials(ui,p,a.board,done)
    else content+=mosaic(T,p,a.board,done)
    if(done){
      return content+'<div class="pz-prize">'+icon('check')+T('机关已解开','Solved')+' · '+icon('gold')+' +8'+
        (p.id<3?' · '+worlds(T)[p.id]+T('刻盘读数 ',' dial ')+M.mapOf(s).puzzles[3].target[p.id]:'')+
        '</div>'+btn('journal',T('返回解谜手册','Return to journal'),'btn gold')
    }
    return content+hint(T,p,a)+'<div class="pz-controls">'+
      '<strong>'+T('步数 ','Moves ')+a.steps+'</strong>'+
      btn('undo',T('退一步','Undo'),'btn',!a.undo)+btn('reset',T('重试','Reset'),'btn',!a.steps)+
      btn('hint',T('提示 ','Hint ')+a.hints+'/3','btn gold',a.hints===3)+'</div>'
  }

  M.showPuzzle=function show(ui,i,pick=-1,focus='') {
    const {s,T,L}=ui, def=M.mapOf(s).puzzles[i]
    const title=def?L(def.title):T('解谜手册','Puzzle journal')
    ui.box('puzzle',title,def?body(ui,def,pick):shrines(ui))
    if(focus)ui.dialog.querySelector('[data-puzzle="'+focus+'"]')?.focus({preventScroll:true})
    ui.bind(e=>{
      const control=e.target.closest('[data-puzzle]')
      if(!control||control.disabled)return
      e.stopPropagation()
      const value=control.dataset.puzzle
      const [op,arg]=value.split(':'), cell=Number(arg)
      if(op==='locate'){
        const p=M.mapOf(s).puzzles[cell]
        if(p&&M.explored?.(s,p)!==false)ui.locate(p)
        return
      }
      if(op==='journal')return show(ui)
      if(op==='open')return show(ui,cell)
      if(op==='tile' && def.kind==='runes' && (pick<0||cell===pick)){
        return show(ui,i,cell===pick?-1:cell,value)
      }
      const command={kind:'puzzle',puzzle:i,op:op==='tile'?'change':op}
      if(op==='tile'){
        command.cell=cell
        if(def.kind==='runes')command.other=pick
      }
      ui.act(command,next=>show(next,i,-1,value))
    })
  }
})()

// Expedition shrines. The board, legal moves and solvers are shared by the
// player, the hint system and the travelling party. No hidden answer command.
;(() => {
  'use strict'
  const M = globalThis.MV ||= {}
  const names = {
    runes:{zh:'风语石碑',en:'Whispering stones'},
    lights:{zh:'回声灯阵',en:'Echo lanterns'},
    pipes:{zh:'月泉水脉',en:'Moonwell channels'},
    orbits:{zh:'三界星盘',en:'The astral lock'},
  }
  const range = n => Array.from({length:n},(_,i)=>i)
  const same = (a,b) => a.x===b.x && a.y===b.y && (a.z??0)===(b.z??0)
  const equal = (a,b) => a.length===b.length && a.every((v,i)=>v===b[i])
  const key = p => (p.z??0)+':'+p.x+','+p.y
  const mapOf = s => M.mapOf ? M.mapOf(s) : M.chapters[s.chapter]
  const integer = (n,limit) => Number.isInteger(n) && n>=0 && n<limit
  const random = seed => n => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return Math.floor(seed/4294967296*n)
  }
  function shuffle(rand,array) {
    for(let i=array.length-1;i>0;i--) {
      const j=rand(i+1)
      ;[array[i],array[j]]=[array[j],array[i]]
    }
    return array
  }

  // Build just enough clues to determine one order. Each clue describes
  // positions, so changing a rune immediately updates every affected clue.
  function clueHolds(order,[kind,a,b]) {
    const gap=order.indexOf(b)-order.indexOf(a)
    return kind==='left' ? gap>0 : kind==='next' ? gap===1 :
      kind==='gap' ? Math.abs(gap)===2 : Math.abs(gap)===1
  }
  const orders = new Map()
  function permutations(n) {
    if(orders.has(n))return orders.get(n)
    const out=[]
    function visit(row,rest) {
      if(!rest.length)out.push(row)
      else for(const value of rest) visit([...row,value],rest.filter(i=>i!==value))
    }
    visit([],range(n))
    orders.set(n,out)
    return out
  }
  function runes(rand,level) {
    const n=4+level, answer=shuffle(rand,range(n)), choices=[]
    for(let i=0;i<n;i++) for(let j=i+1;j<n;j++) {
      choices.push(['left',answer[i],answer[j]])
      if(j===i+1) choices.push(['next',answer[i],answer[j]],['pair',answer[i],answer[j]])
      if(j===i+2) choices.push(['gap',answer[i],answer[j]])
    }
    const clues=[]
    let candidates=permutations(n)
    for(const clue of shuffle(rand,choices)){
      const remaining=candidates.filter(row=>clueHolds(row,clue))
      if(remaining.length<candidates.length){clues.push(clue);candidates=remaining}
      if(candidates.length===1)break
    }
    for(let i=clues.length-1;i>=0;i--){
      const needed=permutations(n).some(row=>!equal(row,answer) &&
        clues.every((c,j)=>i===j||clueHolds(row,c)))
      if(!needed)clues.splice(i,1)
    }
    const start=answer.slice()
    do shuffle(rand,start)
    while(start.filter((v,i)=>v!==answer[i]).length<3+level)
    return {n,start,clues}
  }

  const around = (cell,n) => [
    cell<n ? -1 : cell-n,
    cell%n===n-1 ? -1 : cell+1,
    cell>=n*(n-1) ? -1 : cell+n,
    cell%n===0 ? -1 : cell-1,
  ]
  function toggle(board,n,i) {
    for(const j of [i,...around(i,n)]) if(j!==-1)board[j]^=1
  }
  // For each first-row choice, every row below it is forced by the last.
  function lightSolution(n,board) {
    let best
    for(let mask=0;mask<1<<n;mask++){
      const lit=board.slice(), steps=[]
      for(let i=0;i<lit.length;i++){
        if(i<n ? (mask>>i)&1 : !lit[i-n]){
          toggle(lit,n,i)
          steps.push(i)
        }
      }
      if(lit.every(Boolean)&&(!best||steps.length<best.length))best=steps
    }
    return best
  }
  function lights(rand,level) {
    const n=3+level
    let start,sol
    do {
      start=Array(n*n).fill(1)
      for(const i of shuffle(rand,range(n*n)).slice(0,4+level*2))toggle(start,n,i)
      sol=lightSolution(n,start)
    }while(sol.length<3+level)
    return {n,start}
  }

  // N E S W are bits 0..3. Every tile must have matching ends. Requiring
  // reachability as well prevents isolated but perfectly sealed loops.
  const spin = mask => ((mask<<1)&15)|(mask>>3)
  function flowing(n,board) {
    const queue=[0], connected=new Set(queue)
    for(const i of queue) {
      around(i,n).forEach((j,d)=>{
        if(j!==-1 && (board[i]>>d&1) && (board[j]>>((d+2)%4)&1) && !connected.has(j)){
          connected.add(j)
          queue.push(j)
        }
      })
    }
    return connected
  }
  function pipes(rand,level) {
    const n=3+level, start=Array(n*n).fill(0), seen=new Set()
    function link(i) {
      seen.add(i)
      for(const d of shuffle(rand,range(4))){
        const j=around(i,n)[d]
        if(j<0||seen.has(j))continue
        start[i]|=1<<d
        start[j]|=1<<((d+2)%4)
        link(j)
      }
    }
    link(0)
    for(const i of range(n*n)){
      const turns=rand(4)
      for(let r=0;r<turns;r++)start[i]=spin(start[i])
    }
    if(flowing(n,start).size===start.length)start[0]=spin(start[0])
    return {n,start}
  }
  function pipeSolution(n,board) {
    const row=[]
    function choose(i){
      if(i===board.length)return flowing(n,row).size===row.length
      const near=around(i,n)
      let tile=board[i]
      do {
        if(near.every((j,d)=>j>=i || (tile>>d&1)===(j<0?0:row[j]>>((d+2)%4)&1))) {
          row[i]=tile
          if(choose(i+1))return true
        }
        tile=spin(tile)
      } while(tile!==board[i])
      return false
    }
    if(choose(0))return row
  }

  // A dial also drives its clockwise neighbour. Odd moduli make this
  // coupling invertible. A missing realm's reading can be inferred from
  // the totals engraved on the central plate.
  function orbitSolution(def,board) {
    const {n,target}=def
    for(let i=0;i<n;i++){
      const j=(target[1]-board[1]-i+2*n)%n
      const k=(target[2]-board[2]-j+2*n)%n
      if((board[0]+i+k)%n===target[0])return [i,j,k]
    }
  }
  function orbits(rand,level) {
    const n=5+2*level
    const def={n,target:range(3).map(()=>rand(n))}
    do def.start=range(3).map(()=>rand(n))
    while(orbitSolution(def,def.start).reduce((a,b)=>a+b,0)<4+level)
    return def
  }

  // Place shrines only on reachable empty cells. Expand over all portal
  // pairs, including maps that have several independent caverns.
  function setupPuzzles(map,config,index,generator=2) {
    map.puzzles=[]
    if(!map.rules?.puzzle)return
    const rand=random(config.seed^Math.imul(index+1,0x91d4375b))
    const blocked=new Set([
      ...map.spawns,...(map.sites||[]),...(map.veterans||[]),...(map.waves||[]).flatMap(w=>w.spawns),
      ...map.portals.flatMap(g=>[g.a,g.b]),...(map.loot||[]),map.treasure,
    ].filter(Boolean).map(key))
    const reached=[], seen=new Set()
    const enqueue=(p,cost)=>{
      const {x,y,z=0}=p, tile=map.layers[z]?.tiles[y]?.[x]
      if(!tile || tile==='m' || (generator>=2 && tile==='w') || seen.has(key(p)))return
      seen.add(key(p))
      reached.push({x,y,z,cost,tile})
    }
    for(const p of map.spawns)if(!p.side)enqueue(p,0)
    for(const p of reached) {
      for(const n of M.neighbors(p.x,p.y,p.z))enqueue(n,p.cost+1)
      for(const g of map.portals){
        if(same(g.a,p))enqueue(g.b,p.cost+1)
        else if(same(g.b,p))enqueue(g.a,p.cost+1)
      }
    }
    const kinds=shuffle(rand,['runes','lights','pipes'])
    kinds.push('orbits')
    // A seal's ID determines its dial. The physical shrine can share a realm
    // with another seal. Place the final lock away from home when possible.
    const realms=map.realms??[0,1,2]
    const layers=[0,realms[1]??0,realms[2]??0,realms[1+rand(Math.max(1,realms.length-1))]??0]
    const level=config.difficulty
    for(const [id,kind] of kinds.entries()){
      const z=layers[id]
      const spots=reached.filter(p=>p.z===z && '.rfh'.includes(p.tile) && !blocked.has(key(p)))
      if(!spots.length)throw Error('No reachable shrine in realm '+z)
      // Ascending difficulty changes the expedition as well as the boards.
      // Walk dry routes from the starting party. On hard maps the far seals
      // are a full march beyond the first open hex in their realm.
      const pace=generator>=2 ? [0,2,4+Math.floor(map.w/10)][level] : 0
      const want=(id===3 ? Math.max(4,Math.round(map.w/2)) : spots[0].cost+Math.min(3,1+level))+pace
      const rank=p=>Math.abs(p.cost-want)+(p.tile==='.'||p.tile==='r'?0:2)
        + (map.puzzles.some(q=>q.z===z&&M.distance(p,q)<3)?6:0)
      const p=shuffle(rand,spots).sort((a,b)=>rank(a)-rank(b))[0]
      blocked.add(key(p))
      const model={runes,lights,pipes,orbits}[kind](rand,level)
      map.puzzles.push({id,kind,x:p.x,y:p.y,z,title:names[kind],...model})
    }
  }
  function initPuzzles(s) {
    const map=mapOf(s)
    if(!map.rules?.puzzle)return
    s.puzzles=map.puzzles.map(p=>({active:false,board:p.start.slice(),steps:0,hints:0,resets:0,undo:null}))
  }
  function puzzleArrive(s,u,events) {
    if(u.side || !s.puzzles)return
    const p=mapOf(s).puzzles.find(p=>same(u,p))
    if(!p || s.puzzles[p.id].active)return
    s.puzzles[p.id].active=true
    events.push({kind:'discover',id:u.id,puzzle:p.id,x:p.x,y:p.y,z:p.z})
  }

  function complete(def,board) {
    switch(def.kind) {
      case 'runes':return def.clues.every(c=>clueHolds(board,c))
      case 'lights':return board.every(v=>v===1)
      // A rotated tree still has exactly 2(n²−1) ends. If water reaches every
      // cell, all these ends are paired and no separate loop can remain.
      case 'pipes':return flowing(def.n,board).size===board.length
      case 'orbits':return equal(def.target,board)
    }
    return false
  }
  function puzzleSolved(s,i) {
    const state=s.puzzles?.[i]
    return !!state?.active && complete(mapOf(s).puzzles[i],state.board)
  }
  const puzzleCount = s => [0,1,2,3].filter(i=>puzzleSolved(s,i)).length
  const puzzleUnlocked = (s,i) => i!==3 || [0,1,2].filter(id=>puzzleSolved(s,id)).length>=mapOf(s).rules.puzzles
  function puzzleNext(def,board) {
    if(complete(def,board))return null
    switch(def.kind) {
      case 'runes':{
        const order=permutations(def.n).find(row=>def.clues.every(c=>clueHolds(row,c)))
        const cell=order.findIndex((v,i)=>v!==board[i])
        return {cell,other:board.indexOf(order[cell])}
      }
      case 'lights':return {cell:lightSolution(def.n,board)[0]}
      case 'pipes':{
        const result=pipeSolution(def.n,board)
        return {cell:result.findIndex((v,i)=>v!==board[i])}
      }
      case 'orbits':return {cell:orbitSolution(def,board).findIndex(v=>v>0)}
    }
  }
  function change(def,board,cell,other) {
    if(!integer(cell,board.length))return false
    switch(def.kind) {
      case 'runes':
        if(!integer(other,board.length)||other===cell)return false
        ;[board[cell],board[other]]=[board[other],board[cell]]
        break
      case 'lights':
        toggle(board,def.n,cell)
        break
      case 'pipes':
        if(spin(board[cell])===board[cell])return false
        board[cell]=spin(board[cell])
        break
      case 'orbits':
        for(const i of [cell,(cell+1)%3])board[i]=(board[i]+1)%def.n
        break
    }
    return true
  }
  function puzzleAct(s,action,events) {
    const i=action?.puzzle
    if(action?.kind!=='puzzle'||s.phase!=='playing'||s.side!==0||!integer(i,4)||
      !s.puzzles?.[i]?.active||!puzzleUnlocked(s,i)||puzzleSolved(s,i))return false
    const def=mapOf(s).puzzles[i], state=s.puzzles[i]
    switch(action.op){
      case 'hint':
        if(state.hints===3)return false
        state.hints++
        break
      case 'reset':
        if(!state.steps)return false
        state.board=def.start.slice()
        state.steps=0
        state.undo=null
        state.resets++
        break
      case 'undo':
        if(!state.undo)return false
        state.board=state.undo
        state.steps--
        state.undo=null
        break
      case 'change':{
        const next=state.board.slice()
        if(!change(def,next,action.cell,action.other))return false
        state.undo=state.board
        state.board=next
        state.steps++
        if(complete(def,next)){
          state.undo=null
          s.gold[0]+=8
          events.push({kind:'solved',puzzle:i,x:def.x,y:def.y,z:def.z,gold:8})
        }
        break
      }
      default:return false
    }
    return true
  }
  function puzzleAI(s) {
    if(!s.puzzles||s.side!==0||s.phase!=='playing'||puzzleSolved(s,3))return null
    const map=mapOf(s)
    const todo=map.puzzles.filter(p=>!puzzleSolved(s,p.id)&&(p.id===3)===puzzleUnlocked(s,3))
    for(const p of todo) {
      const state=s.puzzles[p.id]
      if(state.active)return {kind:'puzzle',puzzle:p.id,op:'change',...puzzleNext(p,state.board)}
    }
    // Reserve a stable pair of scouts in contested realms. Choosing again
    // from the units that still have moves would eventually send every ally.
    const allies=s.units.filter(u=>!u.side&&!M.missionReserved?.(s,u))
    const contested=s.units.some(u=>u.side)
    const explorers=contested&&allies.length>1
      ? allies.filter(u=>u.type!=='leader').sort((a,b)=>M.stats(b).mp-M.stats(a).mp||a.id-b.id).slice(0,2)
      : allies
    const plans=[]
    for(const p of todo)for(const u of explorers){
      if(u.acted)continue
      if(contested) {
        const enemies=s.units.filter(v=>v.side&&M.distance(u,v)===1)
        const hostile=enemies.find(v=>same(v,p)) || enemies.find(v=>map.portals.some(g=>same(g.a,v)||same(g.b,v)))
        if(hostile)return {kind:'attack',id:u.id,target:hostile.id,attack:0}
      }
      if(!u.mp)continue
      const sameRealm=M.distance(u,p)
      const estimate=Number.isFinite(sameRealm)?sameRealm:map.w+map.h
      plans.push({u,p,estimate})
    }
    for(const {u,p} of plans.sort((a,b)=>a.estimate-b.estimate)){
      const action=M.pursue(s,u,p)
      if(action)return action
    }
    return null
  }
  function validBoard(def,board) {
    if(!Array.isArray(board)||board.length!==def.start.length||
      Object.keys(board).length!==board.length)return false
    switch(def.kind) {
      case 'runes':return board.every(v=>integer(v,def.n)) && new Set(board).size===def.n
      case 'lights':return board.every(v=>integer(v,2)) && !!lightSolution(def.n,board)
      case 'pipes':return board.every((v,i)=>{
        const a=def.start[i], b=spin(a), c=spin(b)
        return v===a||v===b||v===c||v===spin(c)
      })
      case 'orbits':return board.every(v=>integer(v,def.n))
    }
    return false
  }
  function validPuzzles(s) {
    const map=mapOf(s)
    if(!map.rules?.puzzle)return s.puzzles===undefined
    if(!Array.isArray(s.puzzles)||s.puzzles.length!==4)return false
    for(const def of map.puzzles) {
      const a=s.puzzles[def.id]
      if(!a||typeof a.active!=='boolean'||!validBoard(def,a.board)||
        !integer(a.hints,4)||!integer(a.steps,Number.MAX_SAFE_INTEGER)||
        !integer(a.resets,Number.MAX_SAFE_INTEGER))return false
      if(!a.steps&&!equal(a.board,def.start))return false
      if((!a.active||!puzzleUnlocked(s,def.id))&&(a.steps||a.hints||a.resets))return false
      if(a.undo!==null){
        if(!a.steps||!validBoard(def,a.undo)||complete(def,a.undo)||complete(def,a.board))return false
        const possible=a.undo.some((_,cell)=> {
          const board=a.undo.slice()
          const other=def.kind==='runes'?board.indexOf(a.board[cell]):undefined
          return change(def,board,cell,other)&&equal(board,a.board)
        })
        if(!possible)return false
      }
    }
    return true
  }
  Object.assign(M,{setupPuzzles,initPuzzles,puzzleArrive,puzzleAct,puzzleAI,puzzleCount,
    puzzleSolved,puzzleUnlocked,puzzleNext,validPuzzles,puzzleFrame:{clueHolds,flowing,around}})
})()

// Standalone, deterministic commander trials. Only the battlefield adapter
// is specific to the arena. Moves, skill points, combat, day/night, deaths,
// captures, timeouts and controllers come from the regular game modules.
;(() => {
  'use strict'
  const M=globalThis.MV
  const text=(zh,en)=>({zh,en})
  const cases=[
    ['brook',text('青石浅滩','Slate Ford'),28109,6,'ochre',
      ['ff...ff','.h.w.h.','..fbf..','...w...','..h.h..','ff...ff'],
      [['leader',0,3],['archer',2,2]]],
    ['bough',text('林间伏线','Canopy Run'),16771,7,'moonwood',
      ['..fmf..','f.f.f.f','.h...h.','..fvf..','f.h.h.f','..f.f..'],
      [['leader',0,2],['infantry',1,3],['mage',1,1]]],
    ['rampart',text('赤岩隘口','Redstone Pass'),56141,7,'dusk',
      ['.h..m..h.','..h.m.h..','....b....','..f.m.f..','.f.....f.','h...h...h'],
      [['leader',0,3],['rider',1,0],['infantry',2,3,2]]],
    ['twin',text('双桥夜渡','Twin Bridges'),32981,8,'moonwood',
      ['ff..w..ff','..h.b.h..','.f..w..f.','....w....','.h..b..h.','..f.w.f..'],
      [['leader',0,2],['archer',1,0,2],['infantry',2,4],['priest',1,3]]],
    ['spire',text('风啸山脊','Howling Ridge'),81361,8,'zephyr',
      ['.h.....h.','..h.m.h..','ff..m..ff','..h.v.h..','.hf...fh.','..h.m.h..'],
      [['leader',0,3],['rider',1,1],['archer',2,3],['mage',1,4,2]]],
    ['gate',text('王冠之门','Crown Gate'),97441,8,'dusk',
      ['....v....','.fh.m.hf.','...ccc...','....c....','..h.m.h..','.f.....f.'],
      [['leader',0,2,2],['infantry',2,2],['rider',1,4,2],['mage',1,1]]],
  ]
  const maps=cases.map(([id,title,seed,limit,theme,tiles,army])=>{
    const w=tiles[0].length
    const spawns=[0,1].flatMap(side=>army.map(([type,x,y,branch=1])=>({
      side,type,x:side?w-1-x:x,y,z:0,branch,
    })))
    tiles=tiles.map((row,y)=>y===army[0][2]?'k'+row.slice(1,-1)+'k':row)
    return {id,title,seed,limit,theme,tiles,w,h:tiles.length,spawns,mission:'commander',recruits:[]}
  })
  // This page has no campaign loader, recruitment, treasury, bag, or growth
  // system. Already promoted companies have the same actions on both runs.
  M.scenarioMap=s=>maps[s.chapter]
  const settings=Object.freeze({super:true,style:'balanced',focus:0,heroMode:'manual'})
  const version='mistvale-arena-1'
  function start(index){
    const map=maps[index]
    if(!map)throw Error('Unknown trial')
    const s={chapter:index,round:1,side:0,nextId:1,seed:map.seed,rng:map.seed,
      gold:[0,0],units:[],villages:{},bag:{},phase:'playing',reason:''}
    for(const u of map.spawns){
      // The engine uses this flag to deploy the human roster on side 1.
      const unit=M.spawn(s,u)
      if(u.side){
        unit.twilight=true
        const r=M.stats(unit)
        unit.hp=r.hp
        unit.mp=r.mp
      }
    }
    return s
  }
  function command(a){
    switch(a?.kind){
      case 'end':return {kind:'end'}
      case 'move':return {kind:'move',id:a.id,x:a.x,y:a.y}
      case 'attack':return {kind:'attack',id:a.id,target:a.target,attack:a.attack}
      case 'skill':return {kind:'skill',id:a.id,target:a.target,skill:a.skill}
      default:throw Error('Order not in the arena rules')
    }
  }
  function issue(s,order){
    const a=command(order)
    const events=M.act(s,a)
    if(!events)throw Error('Illegal arena action')
    return events
  }
  function pilot(s){
    if(!s.side&&!M.superPlan)throw Error('Super pilot unavailable')
    return command(M.ai(s,s.side?undefined:settings))
  }
  const ceiling=512
  function replay(index,orders){
    const s=start(index)
    if(!Array.isArray(orders)||orders.length>ceiling)throw Error('Bad order count')
    for(const a of orders){
      if(s.phase!=='playing'||s.side)throw Error('Extra turn')
      issue(s,a)
      for(let step=0;s.side&&s.phase==='playing';step++){
        if(step>=ceiling)throw Error('Opponent stalled')
        issue(s,pilot(s))
      }
    }
    return s
  }
  function benchmark(index){
    const s=start(index),orders=[]
    for(let step=0;s.phase==='playing';step++){
      if(step>=ceiling)throw Error('Controller stalled')
      const a=pilot(s)
      if(!s.side)orders.push(a)
      issue(s,a)
    }
    return {s,orders}
  }
  function score(s){
    if(s.phase==='playing')throw Error('Unfinished trial')
    const own=s.units.filter(u=>!u.side)
    return {win:s.phase==='won',round:s.round,survivors:own.length,hp:own.reduce((n,u)=>n+u.hp,0)}
  }
  function compare(a,b){
    if(a.win!==b.win)return a.win?1:-1
    if(!a.win)return 0
    return Math.sign(b.round-a.round||a.hp-b.hp)
  }
  function pair(index,orders){
    const s=replay(index,orders)
    const player=score(s)
    const bot=benchmark(index),ai=score(bot.s)
    return {trial:maps[index].id,seed:s.seed,player,ai,comparison:compare(player,ai),
      orders:orders.map(command),aiOrders:bot.orders}
  }
  function report(rows){
    return {version,protocol:'paired-first-attempt',pairs:rows,
      tally:{player:rows.filter(r=>r.comparison>0).length,ai:rows.filter(r=>r.comparison<0).length,
        tie:rows.filter(r=>!r.comparison).length}}
  }
  function verify(data){
    if(!Array.isArray(data?.pairs)||!data.pairs.length||data.pairs.length>maps.length)return false
    try{
      const checked=report(data.pairs.map((r,i)=>pair(i,r.orders)))
      return JSON.stringify(checked)===JSON.stringify(data)
    }catch{return false}
  }
  M.arena={version,maps,start,issue,pilot,replay,benchmark,pair,compare,report,verify}
})()

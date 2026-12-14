// Single-layer strategic drills. The map and the combat RNG are separate.
// frontMap is safe for previews. makeFront leases one scratch chapter until
// the next launch in this engine instance (one engine per training worker).
;(() => {
  'use strict'
  const M=globalThis.MV??={}
  const slots=new WeakMap()
  const books=[null,'dusk','grove','forge',null,'sky']
  const palettes={river:'....fhrr',pass:'..hhr.f',forest:'...ffffhr',delta:'.....fhr',
    ridge:'....fhhhr',ruins:'....ccfhrr'}
  function generator(seed){
    if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw Error('Expected a uint32 front seed')
    return n=>{
      seed=(seed+0x9e3779b9)>>>0
      let x=Math.imul(seed^(seed>>>16),0x7feb352d)
      x=Math.imul(x^(x>>>15),0x846ca68b)
      return Math.floor(((x^(x>>>16))>>>0)*n/4294967296)
    }
  }
  function identity(type,side,race){
    const state={}
    if(race<=1&&M.twilightType(type)&&race!==side)state.twilight=true
    if(type==='leader'){
      if(race===4)state.tideLord=true
      if(books[race])state.bookLord=books[race]
    }
    return state
  }
  function frontMap(seed){
    const draw=generator(seed),pick=a=>a[draw(a.length)]
    const race=draw(6),enemyRace=(race+1+draw(5))%6
    const task=pick(['commander','beacons','villages','hold'])
    const terrain=pick(Object.keys(palettes)),formation=pick(['spread','line','pincer'])
    const min=task==='commander'?16:task==='hold'?11:14
    const w=min+draw(18-min),h=8+draw(5)
    const mid=w>>1,cy=h>>1,top=2,bottom=h-3
    const rows=Array.from({length:h},()=>Array.from({length:w},()=>pick(palettes[terrain])))
    const lanes=[top,bottom],branches=[mid-2,mid+2]
    // Keep two independent ground routes through every barrier. The central
    // road never cuts straight through the river, the ridge or the woods.
    for(let y=0;y<h;y++){
      const lane=lanes.includes(y)
      if(lane)for(let x=1;x<w-1;x++)rows[y][x]='r'
      for(const x of [2,w-3])if(y>=top&&y<=bottom)rows[y][x]='.'
      if(terrain==='river'){
        const bank=mid+(y<cy?-1:0)
        rows[y][bank]=rows[y][bank+1]=lane?'b':'w'
      }else if(terrain==='delta'){
        for(const x of branches)rows[y][x]=lane||y===cy?'b':'w'
        if(y===cy)for(let x=mid-1;x<=mid+1;x++)rows[y][x]='r'
      }else if(terrain==='pass'){
        for(const x of [mid-1,mid,mid+1])rows[y][x]=lane?'r':x===mid||draw(2)?'m':'h'
      }else if(terrain==='forest'){
        for(let x=3;x<w-3;x++)if(!lane&&y>=top&&y<=bottom)rows[y][x]='f'
        if(y===cy)rows[y][mid]='h'
      }else if(terrain==='ridge'){
        for(const x of branches)rows[y][x]=lane?'h':y===cy?'m':'h'
      }else{
        for(const x of branches)if(!lane)rows[y][x]=y===cy?'r':y%2?'c':'m'
        if(y===cy)rows[y][mid]='c'
      }
    }
    const pos=(x,y)=>({x,y,z:0})
    const villages=[pos(2,top),pos(mid-1,bottom),pos(mid+1,top),pos(w-2,bottom),pos(w-2,top)]
    for(const p of villages)rows[p.y][p.x]='v'
    rows[cy][1]=rows[cy][w-2]='k'
    const spawns=[],waves=[]
    function put(type,side,branch,p){
      const flags=identity(type,side,side?enemyRace:race)
      // Even if another fighter removes the screen, the back villages
      // must be out of marching range. Keep the commander out of range
      // of a move + shot, including promoted mounted and flying archers.
      if(!side&&task!=='hold'){
        const rank=M.stats({type,side,branch,...flags})
        const distance=rank.mp+(task==='commander'?rank.reach:0)
        const x=Math.min(p.x,w-3-distance)
        if(x!==p.x)p=pos(x,p.y)
      }
      if('mw'.includes(rows[p.y][p.x]))rows[p.y][p.x]='.'
      spawns.push({...p,type,side,branch,...flags})
    }
    const count=4+draw(3)
    for(const side of [0,1]){
      const faction=side?enemyRace:race
      const roster=M.rosterFor(faction)
      // Select a melee screen, a ranged threat and sustain before flex picks.
      const army=side?Math.min(6,count+draw(2)):count
      put('leader',side,task==='commander'&&side?1:draw(3),pos(side?w-2:1,cy))
      const advance=formation==='spread'?2:Math.max(3,mid-3)
      const wing=formation==='pincer'?Math.max(3,mid-2):advance
      const posts=side?[villages[3],villages[4],pos(w-4,cy),pos(w-3,cy-1),pos(w-3,1)]:
        [villages[0],pos(wing,bottom),pos(formation==='line'?advance:1,cy-1),pos(2,h-2),pos(wing,1)]
      for(let i=0;i<army-1;i++){
        const matches=roster.filter(type=>{
          const r=M.stats({type,side,...identity(type,side,faction)})
          return i===0?r.reach===1:i===1?r.reach>=3:i===2?r.heal:true
        })
        const type=pick(matches.length?matches:roster)
        roster.splice(roster.indexOf(type),1)
        put(type,side,draw(5)?0:1+draw(2),posts[i])
      }
    }
    const limit=task==='hold'?5+draw(3):7+draw(3)+(w>=15?1:0)
    // Wave spawns pass through engine.spawn, which does not inherit twilight.
    // Only use ranks native to this side without an identity override.
    if(task==='hold'||draw(3)===0){
      const pool=M.rosterFor(enemyRace).filter(type=>M.clanOf({type,side:1})===enemyRace)
      const wing=pick([1,h-2])
      const x=task==='hold'?mid+1:w-2
      const group=[{...pos(x,wing),type:pick(pool),side:1,branch:0}]
      if(task==='hold')group.push({...pos(x,h-1-wing),type:pick(pool),side:1,branch:0})
      for(const p of group)rows[p.y][p.x]='.'
      waves.push({round:3+draw(2),spawns:group})
    }
    const tiles=rows.map(row=>row.join(''))
    const map={w,h,tiles,layers:[{z:0,w,h,tiles}],spawns,waves,veterans:[],portals:[],loot:[],
      gold:[0,0],recruits:[],enemies:[],mission:task,limit,frontDrill:true,
      frontMeta:{race,enemyRace,terrain,task,formation}}
    if(task==='villages')map.required=4
    if(task==='beacons')map.beacons=[villages[1],villages[2],villages[3+draw(2)]]
    return map
  }
  function makeFront(seed){
    const map=frontMap(seed),maps=M.chapters
    let slot=slots.get(maps)
    if(!slot||maps[slot.index]!==slot.map){
      slot={index:maps.length}
      slots.set(maps,slot)
    }
    maps[slot.index]=slot.map=map
    const s=M.newGame(slot.index,seed)
    for(const u of s.units){
      Object.assign(u,identity(u.type,u.side,u.side?map.frontMeta.enemyRace:map.frontMeta.race))
      const rank=M.stats(u)
      u.hp=rank.hp
      u.mp=rank.mp
    }
    return {s,map,meta:map.frontMeta}
  }
  Object.assign(M,{frontMap,makeFront})
})()

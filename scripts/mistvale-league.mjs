// Node-only seat adapter for Mistvale's player policies. No custom combat,
// income or victory simulation. Each command is adjudicated by the live game.
import {M} from './mistvale-v10-runtime.mjs'
export {M}

// Strategy forks are structured clones. Keep the terrain cache out of the
// clones, while allowing them to resolve the same immutable, seat-relative map.
const arenas=new Map(), scenarioMap=M.scenarioMap, legal=new WeakMap(), moves=M.moves
const reserves=new WeakMap(), dropGear=M.dropGear, relicBonus=M.relicBonus
let serial=0
M.scenarioMap=s=>arenas.get(s.leagueId)?.[s.seat]??scenarioMap(s)
M.moves=(s,...args)=>moves(legal.get(s.config)??s,...args)
M.dropGear=(s,u)=>{
  // Only live combat may send gear back to a player's private inventory.
  // Search forks must never write to either real treasury.
  if(s.leagueId&&u.side){
    const bag=reserves.get(s)?.[1-s.seat].bag??{}
    return dropGear({bag},u)
  }
  return dropGear(s,u)
}
M.relicBonus=(s,u)=>s.leagueId&&u.side
  ?2*Number(s.units.some(v=>v.gear==='crown'&&v.side===u.side)):relicBonus(s,u)

function flipUnit(u) {
  u.side^=1
  if(M.twilightType(u.type)){
    if(u.twilight)delete u.twilight
    else u.twilight=true
  }
  return u
}
// In a campaign only side zero has playable heroes. An opposing player
// keeps their own bonuses and earns the normal counterattack XP as well.
for(const key of ['heroStats','heroPassive','heroPower','gainHeroXP']){
  const fn=M[key]
  M[key]=(u,...args)=>{
    if(!u?.duelist||!u.side)return fn(u,...args)
    const own=flipUnit({...u}),value=fn(own,...args)
    if(key==='gainHeroXP'&&own.hero)u.hero=own.hero
    return value
  }
}
function board(s) {
  // Detach past observations. Otherwise a retained reference to a visible
  // enemy would keep tracking it after it moved back under fog.
  const v=structuredClone(M.v4Visible(s))
  v.gold[1]=0
  v.eco.stocks[1]={wood:0,stone:0,metal:0,gem:0,crystal:0}
  v.commands[1]={points:0,used:false}
  if(s.fog){
    const m=M.mapOf(s),{sources,plots,villages}=m.economy
    const known=p=>M.explored(s,p)
    for(const p of villages)if(!known(p))delete v.villages[M.villageKey(p)]
    for(const p of [...villages,...sources,...plots])if(!known(p))delete v.eco.forts[M.villageKey(p)]
    v.eco.caches=v.eco.caches.filter(known)
    v.eco.owners=v.eco.owners.map((owner,i)=>owner===1&&!known(sources[i])?-1:owner)
    v.eco.sites=v.eco.sites.map((b,i)=>b?.side&&!known(plots[i])?null:b)
    if(!known(m.spawns.find(u=>u.side&&u.type==='leader'))){
      for(const key of ['capitals','projects','heritage'])if(v.eco[key])v.eco[key][1]=null
    }
  }
  // The game's range overlay respects blockers in unexplored cells. Budget
  // views share this config, while speculative strategy forks clone it.
  legal.set(v.config,s)
  return v
}

export function createLeague({seed=1,size=3,race=0,opponent=race,fog='off',
  townLimits,richness=2,limit}={}){
  const cfg=M.scenario({seed:seed>>>0,size,race,fog,richness,length:1,
    mode:'war',difficulty:2,sides:2,victory:'leaders',neutral:'off',frontier:'off',
    ...(townLimits?{townLimits}:{})})
  const configs=[cfg,M.scenario({...cfg,race:opponent})]
  const s=M.createExpedition(cfg),base=M.mapOf(s)
  limit??=base.limit
  if(!Number.isSafeInteger(limit)||limit<1)throw Error('Invalid round limit')
  const armies=[M.rosterFor(race),M.rosterFor(opponent)]
  const spawns=armies.flatMap((army,side)=>{
    const keep=base.spawns.find(p=>p.side===side&&p.type==='leader')
    // Discard the forward enemy picket used to challenge a solo player.
    // Both armies deploy at the keep, two outer guards, then three castle cells.
    const home=base.spawns.filter(p=>p.side===side&&M.distance(keep,p)<=2)
    const cells=[...home,...M.recruitCells({...s,side})]
    return ['leader',...army.slice(0,5)].map((type,i)=>{
      const {x,y,z=0}=cells[i]
      return {x,y,z,side,type}
    })
  })
  const gold=[s.gold[0],s.gold[0]]
  const layouts=[0,1].map(seat=>{
    const starts=spawns.map(p=>({...p,side:p.side^seat}))
    const plots=base.economy.plots.map(p=>({...p,home:p.home^seat}))
    // townRace(side=1) resolves the clan from the first recruit. The
    // Dawn/Dusk armies share their five basic IDs, so use a Dawn specialist.
    const enemy=armies[1-seat].slice()
    if(configs[1-seat].race===0)enemy.unshift(enemy.pop())
    return {...base,gold,limit,spawns:starts,waves:[],
      armies:[armies[seat],enemy],recruits:armies[seat],enemies:enemy,
      layers:base.layers.map(l=>({...l,spawns:starts})),economy:{...base.economy,plots}}
  })
  Object.assign(s,{gold:[...gold],units:[],nextId:1,villages:{},leagueId:++serial,seat:0})
  arenas.set(s.leagueId,layouts)
  for(const p of spawns){
    const u=M.spawn(s,p)
    u.duelist=true
    if(M.twilightType(u.type)){
      if((configs[p.side].race===1)!==!!p.side)u.twilight=true
      else delete u.twilight
    }
    const r=M.stats(u)
    u.hp=r.hp
    u.mp=r.mp
  }
  // Every army starts with its own wood and stone sources. Rotate the
  // ownership labels, never the terrain, fog coordinates or resource IDs.
  for(const [i,p] of base.economy.sources.entries()){
    if(i<4)s.eco.owners[i]=i%2
  }
  const vaults=[{bag:{}},{bag:{}}]
  reserves.set(s,vaults)
  function swap(){
    const from=s.seat,to=1-from
    for(const u of s.units){
      if(u.side===from)for(const e of u.effects??[])e.until+=from?1:-1
      flipUnit(u)
    }
    for(const list of [s.gold,s.commands,s.eco.stocks,s.eco.capitals,s.eco.projects,s.eco.heritage])list?.reverse()
    for(const k in s.villages)if(s.villages[k]>=0)s.villages[k]^=1
    for(const x of [...s.eco.sites,...Object.values(s.eco.forts)])if(x)x.side^=1
    s.eco.owners=s.eco.owners.map(v=>v<0?v:1-v)
    for(const k of ['bag','hired','fog']){
      vaults[from][k]=s[k]
      if(vaults[to][k]===undefined)delete s[k]
      else s[k]=vaults[to][k]
    }
    s.seat=to
    s.config=configs[to]
    s.side^=1
  }
  delete s.fog
  M.initFog(s)
  swap()
  M.initFog(s)
  swap()
  const losses=[0,0],commands=[0,0]
  let winner=null
  function act(a){
    const seat=s.seat,ending=a?.kind==='end'
    if(s.phase!=='playing')return null
    const opening=ending&&!seat&&s.round===1?
      structuredClone([s.gold[1],s.eco.stocks[1],s.commands[1]]):null
    const units=s.units.slice(),firstID=s.nextId
    const contact=vaults[1-seat].fog&&['attack','skill'].includes(a?.kind)&&
      units.some(u=>u.id===a.target&&u.side===1)&&units.find(u=>u.id===a.id)
    // End turns in physical order. Red ending advances the global clock,
    // blue ending refreshes red without advancing the round.
    if(ending&&seat)swap()
    const events=M.act(s,a)
    if(!events)throw Error('Illegal league command at '+s.round+'/'+seat+': '+JSON.stringify(a))
    commands[seat]++
    if(contact){
      const view={...s,fog:vaults[1-seat].fog}
      M.revealFog(view,null,[{kind:'strike'}],contact)
      vaults[1-seat].fog=view.fog
    }
    for(const u of s.units)if(u.id>=firstID)u.duelist=true
    for(const u of units)if(!u.hp)losses[u.side^s.seat]++
    if(s.phase!=='playing'){
      if(s.reason!=='timeout')winner=s.phase==='won'?s.seat:1-s.seat
    }else if(ending){
      if(!seat)swap()
      // Both open with identical budgets. From round two onward, the
      // engine's turn-start production and all purchases apply normally.
      if(opening)[s.gold[0],s.eco.stocks[0],s.commands[0]]=opening
      M.revealFog(s)
    }
    return events
  }
  function result(){
    const teams=[0,1].map(i=>s.units.filter(u=>u.hp>0&&(u.side^s.seat)===i))
    return {winner,rounds:s.round,reason:s.reason??'playing',losses:[...losses],
      hp:teams.map(us=>us.reduce((sum,u)=>sum+u.hp,0)),
      survivors:teams.map(us=>us.length),lordHP:teams.map(us=>us.find(u=>u.type==='leader')?.hp??0),
      commands:[...commands]}
  }
  return {s,get side(){return s.seat},get winner(){return winner},act,result,
    dispose:()=>arenas.delete(s.leagueId)}
}

export function playLeague(config,players,onTurn,onAction){
  const game=createLeague(config),{s}=game
  try{
    while(s.phase==='playing'){
      const seat=game.side,initial=board(s),driver=players[seat](initial)
      if(!driver?.next)throw Error('No driver for seat '+seat)
      onTurn?.(initial,seat,driver)
      for(let i=0;;i++){
        if(i>=512)throw Error('League command loop')
        const v=i?board(s):initial,a=driver.next(v)
        onAction?.(v,seat,a)
        game.act(a)
        if(s.phase!=='playing'||a.kind==='end')break
      }
    }
    return game.result()
  }finally{game.dispose()}
}


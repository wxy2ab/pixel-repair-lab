// Direct matches between hot-seat player policies. The shared game resolves
// all commands, including end of turn, combat, income and production.
import {M} from './mistvale-v12x-runtime.mjs'
export {M}

const maps=new Map(), boards=new WeakMap(), inventories=new WeakMap(),guardians=new WeakMap()
const {scenarioMap,moves,dropGear,relicBonus}=M
let serial=0
M.scenarioMap=s=>maps.get(s.ffaId)?.[s.seat]??scenarioMap(s)
// The legal movement overlay includes blockers in unexplored cells. A search
// clone has its own config, and never consults the live match or its inventories.
M.moves=(s,...args)=>moves(boards.get(s.config)??s,...args)
M.dropGear=(s,u)=>s.ffaId&&u.side
  ?dropGear({bag:inventories.get(s)?.[(s.seat+u.side)%s.gold.length].bag??{}},u)
  :dropGear(s,u)
M.relicBonus=(s,u)=>s.ffaId&&u.side
  ?2*Number(s.units.some(v=>v.side===u.side&&v.gear==='crown')):relicBonus(s,u)

function relabel(u,side){
  // Shared Dawn and Dusk IDs use a bit relative to player zero.
  if(!!side!==!!u.side&&M.twilightType(u.type)){
    if(u.twilight)delete u.twilight
    else u.twilight=true
  }
  u.side=side
  return u
}
for(const key of ['heroStats','heroPassive','heroPower','gainHeroXP']){
  const fn=M[key]
  M[key]=(u,...args)=>{
    if(!u?.ffa||!u.side)return fn(u,...args)
    const own=relabel({...u},0),value=fn(own,...args)
    if(key==='gainHeroXP'&&own.hero)u.hero=own.hero
    return value
  }
}

function board(s){
  const v=structuredClone(M.v4Visible(s)),m=M.mapOf(s)
  const known=p=>!s.fog||M.explored(s,p)
  for(let i=1;i<s.gold.length;i++){
    v.gold[i]=0
    v.eco.stocks[i]={wood:0,stone:0,metal:0,gem:0,crystal:0}
    v.commands[i]={points:0,used:false}
    if(!known(m.spawns.find(p=>p.side===i&&p.type==='leader'))){
      for(const k of ['capitals','projects','heritage'])if(v.eco[k])v.eco[k][i]=null
    }
  }
  if(s.fog){
    // Keep the public map, not the record of enemy purchases, looting and
    // encounters beyond vision. Search clones can allocate fresh local IDs.
    v.nextId=1+v.units.reduce((n,u)=>Math.max(n,u.id),0)
    v.taken=v.taken.filter(i=>known(m.loot[i]))
    if(!known(m.treasure))v.opened=false
    for(const {site,initial} of guardians.get(s)){
      if(!known(site))v.wild[site.wild]={...initial}
      else if(v.wild[site.wild].aggressors){
        const g=v.wild[site.wild]
        g.aggressors=g.aggressors.filter(id=>v.units.some(u=>u.id===id))
      }
    }
    const {plots,villages,sources}=m.economy
    for(const p of villages)if(!known(p))delete v.villages[M.villageKey(p)]
    for(const p of [...villages,...plots,...sources])if(!known(p))delete v.eco.forts[M.villageKey(p)]
    v.eco.caches=v.eco.caches.filter(known)
    v.eco.owners=v.eco.owners.map((side,i)=>side>0&&!known(sources[i])?-1:side)
    v.eco.sites=v.eco.sites.map((b,i)=>b?.side&&!known(plots[i])?null:b)
  }
  boards.set(v.config,s)
  return v
}

export function createFFA({seed=1,race=0,races,sides=races?.length??3,size=3,fog='off',
  richness=2,townLimits,mode='war',victory='leaders',buildings=3,project='off',limit}={}){
  if(![2,3,4].includes(sides)||races&&races.length!==sides||!['war','city'].includes(mode))
    throw Error('Invalid FFA setup')
  const seats=Array.from({length:sides},(_,i)=>i)
  const configs=seats.map(i=>M.scenario({seed:seed>>>0,size,race:races?.[i]??race,fog,richness,
    mode,victory,buildings,project,length:1,difficulty:2,sides,neutral:'off',frontier:'off',
    ...(townLimits?{townLimits}:{})}))
  const s=M.createExpedition(configs[0]),base=M.mapOf(s),rules=base.rules
  limit??=base.limit
  if(!Number.isSafeInteger(limit)||limit<1)throw Error('Invalid round limit')
  const armies=configs.map(c=>M.rosterFor(c.race))
  const spawns=armies.flatMap((army,side)=>{
    const keep=base.spawns.find(p=>p.side===side&&p.type==='leader')
    const home=base.spawns.filter(p=>p.side===side&&M.distance(keep,p)<=2)
    const cells=[...home,...M.recruitCells({...s,side})]
    return ['leader',...army.slice(0,5)].map((type,i)=>{
      const {x,y,z=0}=cells[i]
      return {x,y,z,side,type}
    })
  })
  const gold=seats.map(()=>s.gold[0])
  const layouts=seats.map(seat=>{
    const starts=spawns.map(p=>({...p,side:(p.side-seat+sides)%sides}))
    const plots=base.economy.plots.map(p=>({...p,home:(p.home-seat+sides)%sides}))
    const rosters=seats.map(i=>{
      const owner=(i+seat)%sides,army=armies[owner].slice()
      // townRace infers the opponent from the first recruit. Use a unique Dawn ID.
      if(i&&configs[owner].race===0)army.unshift(army.pop())
      return army
    })
    return {...base,spawns:starts,armies:rosters,gold,limit,waves:[],
      recruits:rosters[0],enemies:rosters[1],layers:base.layers.map(l=>({...l,spawns:starts})),
      economy:{...base.economy,plots}}
  })
  Object.assign(s,{gold:[...gold],units:[],nextId:1,villages:{},ffaId:++serial,seat:0})
  maps.set(s.ffaId,layouts)
  for(const p of spawns){
    const u=M.spawn(s,p)
    u.ffa=true
    if(M.twilightType(u.type)){
      if((configs[p.side].race===1)!==!!p.side)u.twilight=true
      else delete u.twilight
    }
    const r=M.stats(u)
    u.hp=r.hp
    u.mp=r.mp
  }
  // The map generator places one timber and one stone source at each keep.
  for(let i=0;i<2*sides;i++)s.eco.owners[i]=i%sides

  const vaults=seats.map(()=>({bag:{}}))
  inventories.set(s,vaults)
  guardians.set(s,M.wildUnits(s).map(site=>({site,initial:{...s.wild[site.wild]}})))
  const physical=side=>(s.seat+side)%sides
  const relative=seat=>(seat-s.seat+sides)%sides
  function rotate(to){
    const from=s.seat,delta=relative(to),shift=i=>i<0?i:(i-delta+sides)%sides
    if(!delta)return
    for(const u of s.units){
      // Durations refer to the target's next turn in the current side order.
      for(const e of u.effects??[])e.until+=Number(to<from)-Number(u.side<delta)
      relabel(u,shift(u.side))
    }
    for(const list of [s.gold,s.commands,s.eco.stocks,s.eco.capitals,s.eco.projects,s.eco.heritage])
      if(list)list.push(...list.splice(0,delta))
    for(const k in s.villages)s.villages[k]=shift(s.villages[k])
    for(const b of [...s.eco.sites,...Object.values(s.eco.forts)])if(b)b.side=shift(b.side)
    s.eco.owners=s.eco.owners.map(shift)
    for(const k of ['bag','hired','fog']){
      vaults[from][k]=s[k]
      if(vaults[to][k]===undefined)delete s[k]
      else s[k]=vaults[to][k]
    }
    s.seat=to
    s.config=configs[to]
  }
  delete s.fog
  for(const seat of seats){
    rotate(seat)
    M.initFog(s)
  }
  rotate(0)
  const losses=seats.map(()=>0),commands=seats.map(()=>0),remnantTurns=seats.map(()=>0)
  const outAt=seats.map(()=>null)
  let winner=null
  function city(seat){
    const side=relative(seat),buildings=M.ecoCount(s,side),project=M.projectLevel(s,side)
    const complete=!rules.city||buildings>=rules.buildings&&(rules.project==='off'||project>=3)
    return {buildings,project,complete}
  }
  function settle(){
    // The campaign engine treats the human lord's death as terminal even in
    // elimination mode. Apply the same objective to every physical seat here.
    for(const seat of seats){
      const side=relative(seat)
      if(outAt[seat]!==null||s.units.some(u=>u.side===side&&u.hp>0&&
        (victory==='eliminate'||u.type==='leader')))continue
      outAt[seat]=s.round
      s.units=s.units.filter(u=>u.side!==side)
      for(const k in s.villages)if(s.villages[k]===side)delete s.villages[k]
      for(const k in s.eco.forts)if(s.eco.forts[k].side===side)delete s.eco.forts[k]
    }
    const left=seats.filter(i=>outAt[i]===null)
    if(!left.length){s.phase='lost';s.reason='draw'}
    else if(left.length===1&&city(left[0]).complete){
      winner=left[0]
      s.phase='won'
      s.reason='expedition'
    }else if(s.reason!=='timeout'){
      s.phase='playing'
      s.reason=''
    }
  }
  function advance(){
    const from=s.seat
    let to=(from+1)%sides
    while(outAt[to]!==null)to=(to+1)%sides
    const events=[]
    // Neutral camps are disabled. Treasure guards still retaliate once per
    // round if provoked, and may kill the last soldier of any player.
    if(to<=from&&s.wild.some(g=>g.phase==='angry')){
      const before=s.units.slice()
      M.wildTurn(s,events)
      for(const u of before)if(!u.hp)losses[physical(u.side)]++
      settle()
      if(s.phase!=='playing')return events
      while(outAt[to]!==null)to=(to+1)%sides
    }
    rotate(to)
    const opening=s.round===1&&to>from?structuredClone([s.gold[0],s.eco.stocks[0],s.commands[0]]):null
    // Refresh side zero with the native turn-start rules, including player-only
    // passives. Only crossing the physical round boundary ticks the world clock.
    s.side=to<=from?sides-1:-1
    events.push(...M.act(s,{kind:'end'}))
    s.side=0
    if(opening)[s.gold[0],s.eco.stocks[0],s.commands[0]]=opening
    settle()
    return events
  }
  function act(a){
    if(s.phase!=='playing')return null
    const seat=s.seat
    if(a?.kind==='end'){
      commands[seat]++
      return advance()
    }
    const units=s.units.slice(),first=s.nextId
    const contact=s.fog&&['attack','skill'].includes(a?.kind)&&units.find(u=>u.id===a.id)
    const events=M.act(s,a)
    if(!events)throw Error('Illegal FFA command at '+s.round+'/'+seat+': '+JSON.stringify(a))
    commands[seat]++
    // An area skill may make contact with two distinct hidden armies.
    if(contact)for(const hit of events){
      if(hit.id!==contact.id||!['strike','skill'].includes(hit.kind))continue
      const target=units.find(u=>u.id===hit.target)
      if(!target?.side)continue
      const vault=vaults[physical(target.side)]
      if(vault.fog){
        const view={...s,fog:vault.fog}
        M.revealFog(view,null,[{kind:'strike'}],contact)
        vault.fog=view.fog
      }
    }
    for(const u of s.units)if(u.id>=first)u.ffa=true
    for(const u of units)if(!u.hp)losses[physical(u.side)]++
    settle()
    if(s.phase==='playing'&&outAt[seat]!==null)events.push(...advance())
    return events
  }
  function result(){
    const teams=seats.map(i=>s.units.filter(u=>u.hp>0&&physical(u.side)===i))
    return {winner,rounds:s.round,reason:s.reason||'playing',losses:[...losses],
      hp:teams.map(us=>us.reduce((sum,u)=>sum+u.hp,0)),
      survivors:teams.map(us=>us.length),lordHP:teams.map(us=>us.find(u=>u.type==='leader')?.hp??0),
      commands:[...commands],outAt:[...outAt],city:seats.map(city),remnantTurns:[...remnantTurns]}
  }
  return {s,get side(){return s.seat},get winner(){return winner},act,result,remnantTurns,
    view:()=>board(s),dispose:()=>maps.delete(s.ffaId)}
}

// The learned commanders require a lord. In elimination games the remaining
// troops use the same local rules on every seat until the last unit falls.
function remnant(){
  const moved=new Set()
  return {index:-1,plan:{name:'remnant'},commands:0,samples:0,next(s){
    const line=s.units.filter(u=>!u.side),foes=s.units.filter(u=>u.side)
    const p=line.find(M.promotable)
    if(p)return {kind:'promote',id:p.id,branch:1}
    const range=new Map(line.map(u=>[u,M.stats(u)]))
    for(const lord of foes.sort((a,b)=>a.hp-b.hp)){
      const a=M.v12Orders.volley({s,line,range,ranked:[{lord}]},s)
      if(a)return a
    }
    if(M.mapOf(s).rules.city){
      const a=M.ecoAI(s)
      if(a)return a
    }
    const goals=foes.length?foes:s.fog?M.scoutGoals(s):[]
    if(goals.length)for(const u of line){
      if(u.guard||u.acted||!u.mp||moved.has(u.id))continue
      moved.add(u.id)
      const goal=goals.reduce((a,b)=>M.distance(u,a)<M.distance(u,b)?a:b)
      const [dest]=M.moves(s,u.id,true).sort((a,b)=>M.distance(a,goal)-M.distance(b,goal))
      if(dest)return {kind:'move',id:u.id,x:dest.x,y:dest.y,z:dest.z??0}
    }
    return {kind:'end'}
  }}
}

export function playFFA(config,players,onTurn,onAction){
  const game=createFFA({...config,sides:config.sides??players.length}),{s}=game
  try{
    if(players.length!==s.gold.length)throw Error('Missing FFA players')
    while(s.phase==='playing'){
      const seat=game.side,initial=board(s)
      let orphan=!initial.units.some(u=>!u.side&&u.type==='leader')
      let driver=orphan?remnant():players[seat](initial)
      if(orphan)game.remnantTurns[seat]++
      if(!driver?.next)throw Error('No driver for seat '+seat)
      onTurn?.(initial,seat,driver)
      for(let i=0;;i++){
        if(i>=512)throw Error('FFA command loop')
        const v=i?board(s):initial,a=driver.next(v)
        onAction?.(v,seat,a)
        game.act(a)
        if(s.phase!=='playing'||seat!==game.side||a.kind==='end')break
        if(!orphan&&!s.units.some(u=>!u.side&&u.type==='leader')){
          // A mid-turn counterattack can remove the lord. Finish the existing
          // turn without a second onTurn callback or resetting any budgets.
          orphan=true
          game.remnantTurns[seat]++
          driver=remnant()
        }
      }
    }
    return game.result()
  }finally{game.dispose()}
}

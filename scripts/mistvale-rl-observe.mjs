// Single-layer FFA. Call inside runtime().mask.wrap, on the acting seat's
// view. No map generation, moves, attacks, hidden state or history lookup.
// Arrays are independent snapshots. The teacher owns any recurrent memory.
const roles=['lord','line','armor','blade','rider','wing','bow','spell','mend']
const types=[
  'leader','infantry','archer','priest','rider','mage','groveblade','thornbow','dryad','stag',
  'ironwall','runist','miner','smith','tidelance','coral','siren','turtle','falcon','tempest',
  'sunwing','gryphon','outrider','lamplancer','wispwing','gravepike','briarbow','rootcaller',
  'boltguard','cinderseer','reefbow','foamrider','skybow','windward','briarhart','mossbuck',
  'mistlynx','shadefox','tidewyrm','shellback','slagboar','emberlizard','glowmoth','lanternbee',
  'stormrook','galeowl','prismguard','shardling','capwarden','sporeling','duneserpent','sunscarab'
]
const terrain=['.','r','f','h','w','b','k','c','v','m']
const defense=[30,25,50,45,10,25,55,45,50,0]
const deposits=['wood','stone','metal','gem','crystal']
const plots=['mill','quarry','market','forge','academy','sanctum','hall','armory']
const supplies=['potion','elixir','tailwind','hourglass','skyhorn','aurora','daybreak']
const orders=['charge','ward','march','heal']
const budgets=['build','train','trade','craft','project']
const category=(names,k)=>(names.indexOf(k)+1)/names.length
const scale=(n,d=1)=>Math.max(-1,Math.min(1,(n??0)/d))
const flag=x=>Number(Boolean(x))
// FFA rotates every seat to side 0. Signed owner codes distinguish neutral,
// own, and each of the other three public sides.
const owner=s=>s===0?1:s>0?-s/3:0

export const globalFields=Object.freeze([
  'round','remaining','limit','dawn','day','dusk','night','players','seat','race','city','leaders','fog',
  'richness','width','height','explored','friends','foes','friendlyHp','enemyHp','ready','villages','sources',
  'gold',...deposits,'capital','project','heritage','commandPoints','commandUsed','built','actionsUsed',
  'actionLimit',...budgets.map(k=>k+'Used'),...budgets.map(k=>k+'Limit'),...supplies
])
export const tileFields=Object.freeze([
  'unknown','plain','road','forest','hill','water','bridge','keep','castle','village','mountain',
  'friend','foe','foeSide','wild','villageOwner','fortLevel','fortOwner','sourceType','sourceOwner',
  'plotType','buildingLevel','buildingOwner','cacheAmount','cacheType','loot','healing','mobility',
  'equipment','treasure','leaderSpawn','defense'
])
export const unitFields=Object.freeze([
  'x','y','z','self','side1','side2','side3','hp','maxHp','hpFraction','mp','maxMp','mpFraction',
  'acted','guard','transport','hero','heroLevel','gear','training','branch','xp','skillPoints','maxSkillPoints',
  'reach','heal','melee','ranged','magic','strikes','crit','magicCrit','physicalDefense','magicDefense',
  'physicalDamage','magicDamage','allDamage','guardBonus','accuracy','evade','positive','negative','aura',
  'tonic','groundPower','fly','wade','aquatic','woodsCost','hillsCost','fordCost',
  ...orders.map(k=>'order_'+k),...roles.map(k=>'role_'+k),...types.map(k=>'type_'+k)
])
export const G=globalFields.length,T=tileFields.length,U=unitFields.length
const idx=Object.fromEntries(tileFields.map((k,i)=>[k,i]))
const typeIndex=new Map(types.map((k,i)=>[k,U-types.length+i]))
const roleIndex=new Map(roles.map((k,i)=>[k,U-types.length-roles.length+i]))
const baseTiles=Object.fromEntries(terrain.map((code,i)=>{
  const row=new Array(T).fill(0)
  row[i+1]=1
  row[idx.defense]=defense[i]/60
  return [code,row]
}))
const unknown=new Array(T).fill(0)
unknown[idx.unknown]=1

function unitRow(M,s,u,ground){
  const rank=M.stats(u),mob=rank.mobility??{},effects=M.skillEffects(s,u)
  const profile=M.combatProfile(s,u,effects)
  let melee=0,ranged=0,magic=0,strikes=0,positive=0,negative=0
  for(const a of rank.attacks){
    const power=a.damage*a.strikes
    if(a.magic)magic=Math.max(magic,power)
    else if(a.reach>1)ranged=Math.max(ranged,power)
    else melee=Math.max(melee,power)
    strikes=Math.max(strikes,a.strikes)
  }
  for(const e of effects.list){
    if(e.power>0)positive+=e.power
    if(e.power<0)negative+=e.power
  }
  const row=[
    u.x,u.y,scale(u.z,3),+!u.side,+(u.side===1),+(u.side===2),+(u.side===3),
    scale(u.hp,100),scale(rank.hp,100),scale(u.hp,rank.hp),
    scale(u.mp,12),scale(rank.mp,12),scale(u.mp,Math.max(1,rank.mp)),
    flag(u.acted),flag(u.guard),flag(u.transport),flag(u.hero),scale(u.hero?.level,8),
    flag(u.gear),flag(u.training),scale(u.branch,2),scale(u.xp,rank.xp||50),
    scale(M.skillPoints(u),8),scale(M.skillCap(u),8),scale(rank.reach,6),scale(rank.heal,20),
    scale(melee,80),scale(ranged,80),scale(magic,80),scale(strikes,8),
    scale(profile.crit,100),scale(profile.magicCrit,100),scale(profile.physicalDefense,60),
    scale(profile.magicDefense,60),scale(profile.physicalDamage,60),scale(profile.magicDamage,60),
    scale(profile.allDamage,60),scale(profile.guard,60),scale(effects.accuracy,50),scale(effects.evade,50),
    scale(positive,100),scale(negative,100),scale(M.auraOf(u)?.power,50),
    scale(u.tonic&&u.tonic.until>=s.round?u.tonic.until-s.round+1:0,6),
    ground?scale(M.groundPower(u,ground),15):0,flag(mob.fly),+(mob.water==='wade'),+(mob.water==='aquatic'),
    scale(mob.woods,4),scale(mob.hills,4),scale(mob.ford,4)
  ]
  for(const k of orders)row.push(+(k===u.order))
  while(row.length<U)row.push(0)
  const type=typeIndex.get(u.type),role=roleIndex.get(M.formation(u))
  if(type!==undefined)row[type]=1
  if(role!==undefined)row[role]=1
  return row
}

export function observe(M,v){
  const map=M.mapOf(v),layer=map.layers?.[0]??map,{w:width,h:height}=layer
  const tiles=new Array(width*height),eco=v.eco??{},layout=map.economy??{}
  const forts=eco.forts&&Object.keys(eco.forts).length>0
  const visible=v.units.filter(u=>u.hp>0&&(!u.side||!v.fog||M.explored(v,u)))
  let explored=0,villages=0,sources=0,friends=0,friendlyHp=0,enemyHp=0,ready=0
  const p={x:0,y:0,z:0}
  for(let y=0;y<height;y++){
    p.y=y
    for(let x=0;x<width;x++){
      p.x=x
      const index=y*width+x
      if(v.fog&&!M.explored(v,p)){tiles[index]=unknown.slice();continue}
      explored++
      const code=layer.tiles[y][x],row=tiles[index]=(baseTiles[code]??unknown).slice()
      if(code==='v'||forts){
        const key=M.villageKey(p),fort=eco.forts?.[key]
        if(code==='v'){
          const side=v.villages?.[key]
          row[idx.villageOwner]=owner(side)
          if(side===0)villages++
        }
        if(fort){
          row[idx.fortLevel]=scale(fort.level,4)
          row[idx.fortOwner]=owner(fort.side)
        }
      }
    }
  }
  // Masked slots keep the source indexes of the engine's parallel arrays.
  // Check coordinates before indexing, so (-1,-1) never aliases a real tile.
  function cell(q){
    if(!q||q.z||q.x<0||q.x>=width||q.y<0||q.y>=height)return
    const row=tiles[q.y*width+q.x]
    if(row&&!row[idx.unknown])return row
  }
  for(const [i,q] of (layout.sources??[]).entries()){
    const row=cell(q)
    if(!row)continue
    const side=eco.owners?.[i]
    row[idx.sourceType]=category(deposits,q.type)
    row[idx.sourceOwner]=owner(side)
    if(side===0)sources++
  }
  for(const [i,q] of (layout.plots??[]).entries()){
    const row=cell(q)
    if(!row)continue
    const b=eco.sites?.[i]
    row[idx.plotType]=category(plots,q.type)
    row[idx.buildingLevel]=scale(b?.level,5)
    row[idx.buildingOwner]=owner(b?.side)
  }
  for(const q of eco.caches??[]){
    const row=cell(q)
    if(row){row[idx.cacheAmount]=scale(q.amount,10);row[idx.cacheType]=category(deposits,q.type)}
  }
  for(const [i,q] of (map.loot??[]).entries()){
    const row=cell(q)
    if(!row||v.taken?.includes(i))continue
    row[idx.loot]=1
    row[idx.healing]=+['potion','aurora','daybreak'].includes(q.item)
    row[idx.mobility]=+['elixir','tailwind','hourglass','skyhorn'].includes(q.item)
    row[idx.equipment]=+(M.items?.[q.item]?.kind==='equip')
  }
  const chest=cell(map.treasure)
  if(chest&&!v.opened)chest[idx.treasure]=1
  for(const wild of M.wildUnits?.(v)??[]){
    const row=cell(wild)
    if(row)row[idx.wild]=1
  }
  // Restrict aura calculations to visible units. City bonuses for a foe
  // can only come from a publicly explored home.
  const capitals=[eco.capitals?.[0]],heritage=[eco.heritage?.[0]]
  for(const q of map.spawns??[]){
    const row=cell(q)
    if(!row||q.type!=='leader')continue
    row[idx.leaderSpawn]=owner(q.side)
    if(q.side>0){
      capitals[q.side]=eco.capitals?.[q.side]
      heritage[q.side]=eco.heritage?.[q.side]
    }
  }
  const s=Object.create(v,{units:{value:visible},eco:{value:{capitals,heritage}}})
  const units=visible.map(u=>{
    const row=cell(u)
    if(u.side){
      enemyHp+=u.hp
      if(row){row[idx.foe]=1;row[idx.foeSide]=scale(u.side,3)}
    }else{
      friends++;friendlyHp+=u.hp
      if(!u.acted&&!u.guard&&!u.transport)ready++
      if(row)row[idx.friend]=1
    }
    return unitRow(M,s,u,row?layer.tiles[u.y][u.x]:null)
  })
  const cfg=v.config,limit=Math.max(1,map.limit??1),phase=(v.round-1)%4,cmd=v.commands?.[0]
  const global=[
    scale(v.round,limit),scale(limit-v.round,limit),scale(limit,100),
    +(phase===0),+(phase===1),+(phase===2),+(phase===3),
    scale(cfg.sides,4),scale(v.seat,3),scale(cfg.race,8),+(cfg.mode==='city'),+(cfg.victory==='leaders'),
    flag(v.fog),scale(cfg.richness,3),scale(width,64),scale(height,64),explored/tiles.length,
    scale(friends,40),scale(visible.length-friends,80),scale(friendlyHp,1500),scale(enemyHp,3000),
    scale(ready,40),scale(villages,20),scale(sources,20),scale(v.gold?.[0],200)
  ]
  for(const key of deposits)global.push(scale(eco.stocks?.[0]?.[key],40))
  global.push(scale(eco.capitals?.[0]?.level??(v.eco?1:0),5),scale(eco.projects?.[0]?.level,4),
    scale(eco.heritage?.[0]?.level,4),scale(cmd?.points,10),flag(cmd?.used),
    flag(eco.built),scale(eco.used,10),scale(cfg.townLimits?.actions,10))
  for(const key of budgets)global.push(scale(eco.counts?.[key],10))
  for(const key of budgets)global.push(scale(cfg.townLimits?.[key],10))
  for(const key of supplies)global.push(scale(v.bag?.[key],5))
  return {global,tiles,units,width,height}
}

// Self-contained for offline use. One public observation at the start of
// our turn. No seat numbers, unit identities, hidden stocks or random rolls.
// Counts, HP, hexes, action points and resources use game units. Fractions
// are in [0,1], ground/cover in percentage points, advantages signed.
// lordDamage is static volley HP, lordLethal compares that sum with HP.
// lordReachRisk and lordAttack are damage-to-current-HP ratios, unbounded.
// The former uses distance only, the latter uses stationary firing rays.
// landContact = 1/(1 + dry-land distance), or zero when disconnected.
// actionsLeft = -1 means unlimited. Zero visible lords gives zero for
// weakestLordHealth as well. Only treat that as HP when visibleLords > 0.
// score is an untrained, dimensionless preference in (-1,1), not win odds.
export function measure(M,live){
  const s=M.v4Visible(live),map=M.mapOf(s),rules=map.rules??{}
  const d=M.distance,ratio=(n,k)=>k?n/k:0,limit=t=>Math.min(1,t)
  const balance=(a,b,prior)=>(a-b)/(a+b+prior)
  const active=s.side===0&&s.phase==='playing'
  const players=s.gold.length,city=+!!rules.city,eliminate=+(rules.victory==='eliminate')
  const round=s.round??0,remaining=Math.max(0,(map.limit??round)-round)
  const x={players,round,remaining,city,eliminate,fog:+!!s.fog,
    own:0,foes:0,visibleSides:0,hp:0,foeHp:0,heroes:0,wounded:0,
    lordHp:0,lordHealth:0,lordCover:0,lordGuards:0,lordHealers:0,lordExits:0,
    lordShots:0,lordDamage:0,lordLethal:0,lordReachRisk:0,
    visibleLords:0,weakestLordHealth:0,lordAttack:0,lordKill:0,
    power:0,foePower:0,strongestPower:0,powerLead:0,
    front:0,bow:0,magic:0,healers:0,trios:0,shielded:0,closeSupport:0,isolated:0,
    ownCover:0,foeCover:0,ownGround:0,foeGround:0,highFire:0,
    exploredShare:0,landContact:0,passLead:0,bridgeLead:0,ridgeLead:0,passGuards:0,
    mobile:0,freeEdges:0,shots:0,shooters:0,freeShots:0,readyDamage:0,hostileDamage:0,
    exposed:0,screenLines:0,killTargets:0,atRisk:0}
  const own=[],foes=[],groups=new Map(),boards=new Map()
  // Only construct layers containing visible troops. Never sample an
  // unknown tile. Unknowns block the known land graph and firing rays,
  // but count as possible exits, so fog alone cannot form a choke.
  let explored=0,area=0
  function layer(z){
    if(boards.has(z))return boards.get(z)
    const {w,h,tiles}=map.layers?.[z]??map,n=w+2,size=n*(h+2)
    const mask=s.fog?.[z],code=mask?[]:tiles
    const ground=new Uint8Array(size),occupied=new Uint8Array(size)
    area+=w*h
    for(let y=0;y<h;y++){
      if(mask)code[y]=Array(w).fill('m')
      for(let j=0;j<w;j++){
        const i=(y+1)*n+j+1
        if(mask&&mask[y*w+j]!=='0'){ground[i]=2;continue}
        const t=tiles[y][j]
        explored++
        if(mask)code[y][j]=t
        ground[i]=+(t!=='m'&&t!=='w')
      }
    }
    const edges=[[-n,n,-1,1,-n-1,-n+1],[-n,n,-1,1,n-1,n+1]]
    const board={n,size,code,ground,occupied,edges,us:[],them:[]}
    boards.set(z,board)
    return board
  }
  let lord=null
  for(const u of s.units){
    if(s.fog&&!M.explored(s,u)||u.hp<=0)continue
    const b=layer(u.z??0),at=(u.y+1)*b.n+u.x+1
    b.occupied[at]=1
    if(u.guard)continue
    const r=M.stats(u),chief=u.type==='leader',tile=b.code[u.y][u.x]
    const cover=M.groundEvasion(tile),ground=u.transport?0:M.groundPower(u,tile)
    const guard=['line','armor'].includes(M.formation(u))
    let peak=0,ranged=0,magic=false
    for(const a of r.attacks){
      const damage=a.damage*a.strikes
      peak=Math.max(peak,damage)
      if(a.reach>=2&&damage>ranged){ranged=damage;magic=!!a.magic}
    }
    const health=limit(u.hp/r.hp)
    // HP-equivalent index. A wounded unit still has an attack. The
    // strongest visible opponent is measured separately in FFA.
    const power=.5*u.hp+(.5+.5*health)*(peak+.7*(r.heal??0)+2*(r.reach-1))
    const t={u,r,chief,tile,at,b,cover,ground,guard,peak,ranged,shields:[],support:0,
      healers:0,damage:0,fire:0,shots:0,exits:0}
    if(u.side){
      foes.push(t);b.them.push(at)
      groups.set(u.side,(groups.get(u.side)??0)+power)
      x.foeHp+=u.hp;x.foePower+=power
      x.foeCover+=cover;x.foeGround+=ground
      if(chief){
        if(!x.visibleLords||health<x.weakestLordHealth)x.weakestLordHealth=health
        x.visibleLords++
      }
    }else{
      own.push(t);b.us.push(at)
      x.hp+=u.hp;x.power+=power
      x.ownCover+=cover;x.ownGround+=ground
      x.wounded+=health<.5
      if(chief){
        lord=t
        x.lordHp=u.hp;x.lordHealth=health;x.lordCover=cover
      }else{
        x.heroes+=!!u.hero
        if(!ranged)x.front++
        else if(magic)x.magic++
        else x.bow++
      }
      x.healers+=!!r.heal
      x.highFire+=!!ranged&&tile==='h'
      x.passGuards+=guard&&(tile==='b'||tile==='c')
    }
  }
  x.own=own.length;x.foes=foes.length;x.visibleSides=groups.size
  x.exploredShare=ratio(explored,area)
  x.ownCover=ratio(x.ownCover,x.own);x.foeCover=ratio(x.foeCover,x.foes)
  x.ownGround=ratio(x.ownGround,x.own);x.foeGround=ratio(x.foeGround,x.foes)
  x.trios=Math.min(x.front,x.bow,x.magic)
  for(const p of groups.values())x.strongestPower=Math.max(x.strongestPower,p)
  // Absence of contact in fog is not a victory. Shrink the apparent
  // advantage when only a small part of the opposition has been seen.
  const visible=s.fog?limit(ratio(x.foes,Math.max(1,players-1)*5)):1
  x.powerLead=visible*balance(x.power,x.strongestPower,60)
  // Multi-source, unit-cost distances on explored dry land, without
  // portals, mobility bonuses, occupation or claims about enemy plans.
  let pass=0,bridges=0,ridges=0
  for(const b of boards.values()){
    if(!b.us.length||!b.them.length)continue
    const {ground,edges,code,n,size}=b,queue=new Uint32Array(size)
    function flood(starts){
      const dist=new Uint16Array(size)
      let end=0
      for(const i of starts)if(ground[i]===1){dist[i]=1;queue[end++]=i}
      for(let head=0;head<end;head++){
        const i=queue[head],adj=edges[(i%n-1)&1]
        for(let k=0;k<6;k++){
          const j=i+adj[k]
          if(ground[j]===1&&!dist[j]){dist[j]=dist[i]+1;queue[end++]=j}
        }
      }
      return dist
    }
    const us=flood(b.us),them=flood(b.them)
    for(const i of b.them)if(us[i])x.landContact=Math.max(x.landContact,1/us[i])
    for(let i=n+1;i<size-n-1;i++){
      if(!us[i]||!them[i])continue
      const col=i%n-1,adj=edges[col&1]
      let exits=0,through=false
      for(let k=0;k<6;k++){
        const j=i+adj[k]
        if(ground[j])exits++
        if(us[j]&&them[j]&&(us[j]-us[i])*(them[j]-them[i])<0)through=true
      }
      if(!through)continue
      const tile=code[Math.floor(i/n)-1][col]
      const weight=1/Math.max(us[i],them[i])**2
      const lead=weight*(them[i]-us[i])/(them[i]+us[i]-2)
      if(exits>=2&&exits<=4){x.passLead+=lead;pass+=weight}
      if(tile==='b'){x.bridgeLead+=lead;bridges+=weight}
      if(tile==='h'){x.ridgeLead+=lead;ridges+=weight}
    }
  }
  x.passLead=ratio(x.passLead,pass);x.bridgeLead=ratio(x.bridgeLead,bridges)
  x.ridgeLead=ratio(x.ridgeLead,ridges)
  // Adjacent dry openings are a mobility proxy, not a legal move list.
  for(const t of own){
    for(const a of own)if(t!==a){
      const gap=d(t.u,a.u)
      if(gap<=3)t.support++
      if(gap<=2&&a.r.heal)t.healers++
      if(gap===1&&a.guard)t.shields.push(a.u)
    }
    for(const step of t.b.edges[t.u.x&1]){
      const i=t.at+step
      if(t.b.ground[i]===1&&!t.b.occupied[i])t.exits++
    }
    if(!t.u.acted&&t.u.mp>0){x.mobile++;x.freeEdges+=t.exits}
    x.closeSupport+=t.support
    x.isolated+=!t.support
    x.shielded+=!!t.ranged&&!!t.shields.length
  }
  x.closeSupport=ratio(x.closeSupport,x.own)
  if(lord){
    x.lordGuards=lord.shields.length;x.lordHealers=lord.healers;x.lordExits=lord.exits
  }
  // Nominal volley HP after basic ground modifiers, range falloff and
  // cover. No forecasts, random draws, talents, spells, counters or
  // multi-step movement. Several attackers can focus the same target.
  function volley(a,b,gap,screen){
    let best=0
    for(const w of a.r.attacks){
      if(w.reach<gap)continue
      let bonus=a.ground+M.matchup(w,b.u)-12*(gap-1)
      if(b.tile==='k')bonus-=20
      if(gap>=2&&a.tile==='h'&&b.tile!=='h')bonus+=12
      if(gap>=2&&b.tile==='f'&&!w.magic)bonus-=15
      if(screen&&!w.magic)bonus-=25
      if(gap===1&&b.guard&&(b.tile==='b'||b.tile==='c'))bonus-=20
      const p=limit(1-(b.cover-(w.magic?8:0))/100)
      best=Math.max(best,p*w.strikes*Math.max(1,Math.round(w.damage*Math.max(.35,1+bonus/100))))
    }
    return best
  }
  for(const a of own)for(const b of foes){
    if(a.b!==b.b)continue
    const gap=d(a.u,b.u)
    if(a.chief&&gap<=b.r.mp+b.r.reach)x.lordReachRisk+=b.peak
    if(gap>Math.max(a.r.reach,b.r.reach)||!M.sight(s,a.u,b.u,a.b.code))continue
    const hit=!a.u.acted&&gap<=a.r.reach?volley(a,b,gap,false):0
    const screen=gap<=b.r.reach&&a.shields.some(v=>M.canScreen(b.u,a.u,v))
    const reply=gap<=b.r.reach?volley(b,a,gap,screen):0
    if(hit){
      x.shots++
      if(!reply)x.freeShots++
      a.fire=Math.max(a.fire,Math.min(hit,b.u.hp))
      b.damage+=hit
    }
    if(reply){
      if(screen&&b.r.attacks.some(w=>w.reach>=gap&&!w.magic))x.screenLines++
      b.fire=Math.max(b.fire,Math.min(reply,a.u.hp))
      a.damage+=reply;a.shots++
    }
  }
  for(const a of own){
    x.readyDamage+=a.fire;x.shooters+=a.fire>0
    x.exposed+=a.damage>0;x.atRisk+=a.damage>=a.u.hp
  }
  for(const b of foes){
    x.hostileDamage+=b.fire;x.killTargets+=b.damage>=b.u.hp
    if(b.chief){
      x.lordAttack=Math.max(x.lordAttack,b.damage/b.u.hp)
      x.lordKill+=b.damage>=b.u.hp
    }
  }
  if(lord){
    x.lordShots=lord.shots;x.lordDamage=lord.damage
    x.lordLethal=+(lord.damage>=lord.u.hp)
    x.lordReachRisk/=lord.u.hp
  }

  // Current funds, static income at unchanged ownership, actual shop
  // quotes for supplies and upgrades. No rolled hero-shop previews.
  const E=M.economy,eco=s.eco
  x.gold=s.gold[0];x.income=s.villages?M.income(s,0):0
  const stock=eco?M.ecoStock(s,0):{},output=eco?E.production(s,0):{}
  for(const k of ['wood','stone','metal','gem','crystal']){
    x[k]=stock[k]??0;x[k+'Income']=output[k]??0
  }
  x.buildings=eco?M.ecoCount(s,0):0
  x.project=eco?M.projectLevel(s,0):0
  x.buildingGap=city?Math.max(0,(rules.buildings??0)-x.buildings):0
  x.projectGap=city&&rules.project&&rules.project!=='off'?Math.max(0,3-x.project):0
  const limits=eco?M.townLimits(s):{},counts=eco?M.townCounts(s):{}
  x.actionsLeft=!active||!eco?0:limits.actions?Math.max(0,limits.actions-counts.actions):-1
  for(const k of ['potion','elixir','tailwind']){
    x[k]=s.bag?.[k]??0
    x[k+'Ready']=+(x.actionsLeft!==0&&!!E.quote(s,{kind:'economy',op:'craft',type:k}))
  }
  const known=p=>p&&(!s.fog||M.explored(s,p))
  x.recruitCells=0;x.troopOptions=0;x.recruitGap=0
  if(active&&lord&&lord.tile==='k'&&(!map.fieldCap||x.own<map.fieldCap)){
    for(const p of M.neighbors(lord.u.x,lord.u.y,lord.u.z??0)){
      if(!known(p)||lord.b.code[p.y]?.[p.x]!=='c')continue
      const i=(p.y+1)*lord.b.n+p.x+1
      if(!lord.b.occupied[i]&&!M.wildAt?.(s,p))x.recruitCells++
    }
    let minimum=Infinity
    if(x.recruitCells)for(const type of M.recruitTypes(s)){
      const cost=M.stats(M.twilightUnit(s,{side:0,type})).cost
      minimum=Math.min(minimum,cost)
      if(cost<=x.gold)x.troopOptions++
    }
    if(minimum<Infinity)x.recruitGap=Math.max(0,minimum-x.gold)
  }
  x.upgrades=0;x.upgradeGoldGain=0;x.marketReady=0
  if(x.actionsLeft!==0&&!M.townBlocked(s,'build')){
    for(const [index,site] of eco.sites.entries()){
      if(!site||site.side!==0||!known(map.economy.plots[index]))continue
      for(const branch of site.branch?[site.branch]:[1,2]){
        const q=E.quote(s,{kind:'economy',op:'upgrade',type:site.type,index,branch})
        if(!q)continue
        x.upgrades++
        if(site.type==='market')x.marketReady=1
        const gain=(E.rankOf(q.site).output.gold??0)-(E.rankOf(site).output.gold??0)
        x.upgradeGoldGain=Math.max(x.upgradeGoldGain,gain)
      }
    }
  }
  // Smoothed comparative strength, immediate exchanges, control, and
  // deployable resources. The opponent's hidden treasury is never imputed.
  const safety=x.lordHealth-(x.visibleLords?x.weakestLordHealth:1)
  const risk=lord?limit(x.lordDamage/lord.u.hp)+.35*limit(x.lordReachRisk/3):1
  const leadership=(eliminate?.35:1)*(safety+.8*(limit(x.lordAttack)-risk))
  const combat=.6*balance(x.readyDamage,x.hostileDamage,32)+.3*balance(x.killTargets,x.atRisk,2)
  const formation=.12*ratio(x.shielded+x.trios-x.isolated,x.own)+.04*Math.min(x.closeSupport,4)
  const ground=.008*(x.ownCover-16)+.004*x.ownGround+.09*x.passLead+.06*(x.bridgeLead+x.ridgeLead)
  const economy=.12*limit(x.gold/45)+.22*limit(x.income/26)+.06*limit(x.potion)+.04*limit(x.troopOptions)
  const objective=city?-.6*limit((x.buildingGap+x.projectGap)/Math.max(2,remaining)):0
  const value=1.4*x.powerLead+.45*balance(x.power,200,100)+leadership+combat+formation+ground+economy+objective
  x.score=value/(1+Math.abs(value))
  return x
}

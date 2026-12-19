// This function is also embedded verbatim in the offline player. Distances
// across the map describe the known land network, not a movement oracle.
export function space(M,live){
  const s=M.v4Visible(live),map=M.mapOf(s)
  const ratio=(a,b)=>b?a/b:0
  let cells=0,known=0,land=0,rough=0
  const boards=[],layers=map.layers??[map]
  for(const z of map.realms??layers.keys()){
    const layer=layers[z]
    if(!layer)continue
    const {w,h,tiles}=layer,mask=s.fog?.[z],stride=w+2,size=stride*(h+2)
    const code=mask?[]:tiles
    // 0 = known obstacle, 1 = land, 2 = unknown. Unknown cells are
    // opaque to fire and routing, but count as possible exits of a pass.
    const grid=new Uint8Array(size).fill(2)
    cells+=w*h
    for(let y=0;y<h;y++){
      if(mask)code.push(Array(w).fill('m'))
      for(let x=0;x<w;x++){
        if(mask&&mask[y*w+x]!=='0')continue
        const tile=tiles[y][x]
        if(mask)code[y][x]=tile
        known++
        const open=tile!=='w'&&tile!=='m'
        grid[(y+1)*stride+x+1]=+open
        if(open)land++
        if(tile==='f'||tile==='h')rough++
      }
    }
    boards[z]={w,h,stride,size,grid,code,both:[[],[]]}
  }
  const own=[],enemies=[]
  for(const u of s.units){
    const board=boards[u.z??0]
    if(!board||s.fog&&!M.explored(s,u)||u.hp<=0||u.guard)continue
    const {x,y}=u,r=M.stats(u),tile=board.code[y][x],front=['line','armor'].includes(M.formation(u))
    const power=Math.max(0,...r.attacks.map(w=>w.strikes*w.damage))
    // Ground power is the attack modifier of this troop, separate from
    // generic cover. The latter deliberately avoids terrainInfo(water),
    // which can inspect unexplored neighbors to establish ford depth.
    const ground=u.transport?0:M.groundPower(u,tile)
    const a={u,r,tile,front,power,ground,cover:M.groundEvasion(tile),
      at:(y+1)*board.stride+x+1,board,guards:[],support:0,healers:0,
      shots:0,free:0,focus:0,pressure:0,screen:0,fire:0,threat:0,gap:Infinity}
    board.both[+!!u.side].push(a)
    ;(u.side?enemies:own).push(a)
  }

  // Two multi-source floods per layer. The padded border makes
  // odd-column hex neighbors constant offsets even at the map boundary.
  let gap=Infinity,passes=0,passLead=0,passWeight=0,ridgeLead=0,ridgeWeight=0,bridgeLead=0,bridgeWeight=0
  let passAccess=0,ridgeAccess=0,bridgeAccess=0
  for(const b of boards){
    if(!b)continue
    const {w,h,stride:n,size,grid,code}=b,queue=new Uint32Array(size)
    const adj=[[-n,n,-1,1,-n-1,-n+1],[-n,n,-1,1,n-1,n+1]]
    function flood(units){
      const field=new Uint16Array(size)
      let end=0
      for(const {at} of units)if(grid[at]===1){
        field[at]=1
        queue[end++]=at
      }
      for(let head=0;head<end;head++){
        const i=queue[head],edges=adj[(i%n-1)&1]
        for(let k=0;k<6;k++){
          const j=i+edges[k]
          if(grid[j]!==1||field[j])continue
          field[j]=field[i]+1
          queue[end++]=j
        }
      }
      return field
    }
    const a=flood(b.both[0]),e=flood(b.both[1])
    for(const {at} of b.both[1])if(a[at])gap=Math.min(gap,a[at]-1)
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=(y+1)*n+x+1
      if(grid[i]!==1)continue
      const edges=adj[x&1]
      let exits=0,through=false
      for(let k=0;k<6;k++){
        const j=i+edges[k]
        if(grid[j])exits++
        // Do not count a dead end off the main road. Moving from this
        // hex toward one army must be able to take us away from the other.
        if(a[j]&&e[j]&&(a[j]-a[i])*(e[j]-e[i])<0)through=true
      }
      // Access to explored terrain is useful even before first contact.
      // Only score control when the terrain lies between visible fronts.
      const tile=code[y][x],choke=exits>=2&&exits<=4?(6-exits)/4:0
      passes+=choke
      if(a[i]){
        if(tile==='h')ridgeAccess=Math.max(ridgeAccess,1/a[i])
        if(tile==='b')bridgeAccess=Math.max(bridgeAccess,1/a[i])
        passAccess=Math.max(passAccess,choke/a[i])
      }
      if(!through||!a[i]||!e[i])continue
      const lead=(e[i]-a[i])/(e[i]+a[i]-2)
      const weight=1/Math.max(a[i],e[i])**2
      if(tile==='h'){ridgeLead+=weight*lead;ridgeWeight+=weight}
      if(tile==='b'){bridgeLead+=weight*lead;bridgeWeight+=weight}
      passLead+=lead*weight*choke
      passWeight+=weight*choke
    }
  }

  // Firing estimates use the current line of sight, range and terrain.
  // Never extrapolate an unseen path, damage roll or hidden enemy order.
  const d=M.distance
  for(const a of own)for(const b of own)if(a!==b){
    const dist=d(a.u,b.u)
    if(dist<=3)a.support++
    if(dist<=2&&b.r.heal)a.healers++
    if(dist===1&&b.front)a.guards.push(b.u)
  }
  function fire(a,b,dist){
    let best=0
    for(const w of a.r.attacks)if(w.reach>=dist){
      let bonus=a.ground
      if(dist>=2&&a.tile==='h'&&b.tile!=='h')bonus+=12
      if(dist>=2&&b.tile==='f'&&!w.magic)bonus-=15
      if(w.range==='melee'&&a.tile==='f'&&w.school==='blade')bonus+=20
      const power=w.strikes*w.damage*(1+bonus/100)
      best=Math.max(best,power)
    }
    return best
  }
  let direct=Infinity,lordGap=Infinity,lordRisk=0,lordGuards=0
  for(const a of own){
    const lord=a.u.type==='leader'
    for(const b of enemies){
      const dist=d(a.u,b.u)
      if(!Number.isFinite(dist))continue
      direct=Math.min(direct,dist)
      a.gap=Math.min(a.gap,dist)
      if(dist<=b.r.reach+b.r.mp)a.threat+=b.power
      if(dist>Math.max(a.r.reach,b.r.reach)||!M.sight(s,a.u,b.u,a.board.code))continue
      const hit=a.u.acted?0:fire(a,b,dist),reply=fire(b,a,dist)
      if(hit){
        a.shots++
        if(!reply)a.free++
        a.fire=Math.max(a.fire,hit)
        b.focus+=hit
      }
      if(reply){
        a.pressure+=reply
        if(a.guards.some(g=>M.canScreen(b.u,a.u,g))&&
           b.r.attacks.some(w=>w.reach>=dist&&!w.magic))a.screen++
        b.fire=Math.max(b.fire,reply)
      }
    }
    if(lord){
      lordGap=a.gap
      lordRisk=a.threat/a.u.hp
      lordGuards=a.guards.length
    }
  }
  const sum=(units,f)=>units.reduce((n,t)=>n+f(t),0)
  const avg=(units,f)=>ratio(sum(units,f),units.length)
  const peak=(units,f)=>units.reduce((n,t)=>Math.max(n,f(t)),0)
  const near=x=>Number.isFinite(x)?1/(1+x):0
  const hold=a=>+(a.front&&(a.tile==='b'||a.tile==='c'))
  const hill=a=>+(a.tile==='h'&&a.r.reach>=2)
  return {
    exploredShare:ratio(known,cells),roughShare:ratio(rough,land),
    passAccess,ridgeAccess,bridgeAccess,
    landContact:near(gap),directContact:near(direct),
    passDensity:ratio(passes,land),passLead:ratio(passLead,passWeight),
    ridgeLead:ratio(ridgeLead,ridgeWeight),bridgeLead:ratio(bridgeLead,bridgeWeight),
    ownGround:avg(own,a=>a.ground),enemyGround:avg(enemies,a=>a.ground),
    ownBadGround:avg(own,a=>+(a.ground<0)),enemyBadGround:avg(enemies,a=>+(a.ground<0)),
    ownCover:avg(own,a=>a.cover),enemyCover:avg(enemies,a=>a.cover),
    ownPassGuard:sum(own,hold),enemyPassGuard:sum(enemies,hold),
    ownHighFire:sum(own,hill),enemyHighFire:sum(enemies,hill),
    ownReach:avg(own,a=>a.r.reach),enemyReach:avg(enemies,a=>a.r.reach),
    closeSupport:avg(own,a=>a.support),isolatedShare:avg(own,a=>+!a.support),
    healerSupport:avg(own,a=>+(a.healers>0)),screenLines:sum(own,a=>a.screen),
    frontContact:avg(own,a=>near(a.gap)),lordContact:near(lordGap),lordGuards,lordRisk,
    readyFire:sum(own,a=>a.fire),hostileFire:sum(enemies,a=>a.fire),
    freeShots:sum(own,a=>a.free),shotOptions:sum(own,a=>a.shots),
    firingGround:avg(own,a=>a.shots?a.ground:0),
    peakFocus:peak(enemies,a=>a.focus/a.u.hp),peakDanger:peak(own,a=>a.pressure/a.u.hp),
    exposedShare:avg(own,a=>+(a.pressure>0)),approachRisk:avg(own,a=>a.threat/a.u.hp)
  }
}

// Public FFA view at our decision point. No movement, orders, random draws or
// path search. Counts describe stationary opportunities, not simultaneous hits.
// A "shot" is a distinct attacker/target pair, even with several weapons.
export function detail(M,live){
  const s=M.v4Visible(live),map=M.mapOf(s),d=M.distance
  const x={mixedTargets:0,trioTargets:0,frontBow:0,frontMagic:0,bowMagic:0,
    pincerTargets:0,screenShots:0,blockedShots:0,auraShots:0,crossfireShots:0,
    volleyTargets:0,unanswered:0,highGround:0,favoredShots:0,badShots:0,
    maxFocus:0,groundEdge:0,canopyShots:0,passDefense:0,
    checked:0,bestNet:0,counterRisk:0,safeDamage:0,bestKill:0,allyGain:0}
  if(s.phase!=='playing'||s.side!==0)return x
  const troops=[],enemies=[],allies=[],known=[]
  for(const u of s.units){
    if(u.hp<=0||u.guard||s.fog&&!M.explored(s,u))continue
    const z=u.z??0,land=(map.layers?.[z]??map).tiles[u.y][u.x]
    const tile=u.transport?.airborne?'.':land,r=M.stats(u)
    const t={u,tile,r,ground:u.transport?0:M.groundPower(u,tile),
      preview:!s.fog||(!u.transport&&land!=='w')}
    if(u.side)enemies.push(t)
    else{troops.push(t);allies.push(u)}
  }
  // Mask just the rectangle of each short ray. M.sight tests both sides of
  // ambiguous hex lines. A cell in uncharted terrain cannot clear a ray.
  function clear(a,b,gap){
    if(gap===1)return true
    const z=a.z??0,{tiles,w,h}=map.layers?.[z]??map,mask=s.fog?.[z]
    if(!mask)return M.sight(s,a,b,tiles)
    const rows=known[z]??=[]
    for(let y=Math.max(0,Math.min(a.y,b.y)-1);y<=Math.min(h-1,Math.max(a.y,b.y)+1);y++){
      const row=rows[y]??=[]
      for(let j=Math.min(a.x,b.x);j<=Math.max(a.x,b.x);j++)
        row[j]??=mask[y*w+j]==='0'?tiles[y][j]:'m'
    }
    return M.sight(s,a,b,rows)
  }
  const pool=s.commands?.[0],charge=pool&&!pool.used&&pool.points>=3
  const offers=[]
  let contacts=0
  for(const foe of enemies){
    const v=foe.u,shots=[]
    let focus=0,roles=0,pincer=false,volley=false
    for(const t of troops){
      const a=t.u,gap=d(a,v)
      if(!gap||gap>Math.max(t.r.reach,foe.r.reach)||!clear(a,v,gap))continue
      // Incoming threats assume the opponent gets a fresh turn. Keep a
      // physical screen separate from magical rays that ignore it.
      const physical=gap>=2&&foe.r.attacks.some(w=>!w.magic&&w.reach>=gap)
      const screen=physical&&allies.find(u=>M.canScreen(v,a,u))
      if(screen)x.screenShots++
      if(gap===1&&(t.tile==='b'||t.tile==='c')&&['line','armor'].includes(M.formation(a))&&
          foe.r.attacks.some(w=>w.range==='melee')&&!M.pincerPartner(v,a,s.units))x.passDefense++
      if(a.acted||gap>t.r.reach||!t.r.attacks.some(w=>w.reach>=gap))continue
      let role=1,ranged=0,blocked=false,free=false,canopy=false
      const pinch=gap===1&&M.pincerPartner(a,v,allies)
      const cross=gap>=2&&a.type==='outrider'&&allies.find(u=>d(u,v)===1)
      const aura=allies.find(u=>u!==a&&d(a,u)<=M.auraOf(u)?.reach)
      for(const w of t.r.attacks){
        if(w.reach<gap)continue
        const base=w.damage*w.strikes
        if(w.reach>=2&&base>ranged){role=w.magic?4:2;ranged=base}
        const melee=w.range==='melee',flank=melee&&pinch
        if(flank)pincer=true
        const cover=gap>=2&&!w.magic&&s.units.some(u=>M.canScreen(a,v,u))
        if(cover)blocked=true
        if(gap>=2&&!w.magic&&foe.tile==='f')canopy=true
        const counters=foe.r.attacks.filter(k=>k.range===w.range&&k.reach>=gap)
        const safe=!counters.length
        if(safe)free=true
        // Avoid even indirect water/transport terrain queries under fog.
        if(!t.preview||!foe.preview)continue
        const helper=flank||cross||(screen&&counters.some(k=>!k.magic)&&screen)||aura
        const priority=base*(1+(M.matchup(w,v)+t.ground-12*(gap-1))/100)+
          8*safe+8*!!flank+5*!!cross-6*cover+4*(v.type==='leader')
        offers.push({a,v,w,helper,safe,priority})
      }
      // One non-leader, one role by strongest in-range ranged weapon.
      // A single hybrid never forms a pair with itself.
      if(a.type!=='leader')roles|=role
      if(charge&&ranged){
        if(shots.some(u=>d(u,a)===1))volley=true
        shots.push(a)
      }
      focus++
      x.blockedShots+=+blocked;x.unanswered+=+free;x.canopyShots+=+canopy
      x.auraShots+=+!!aura;x.crossfireShots+=+!!cross
      x.highGround+=+(gap>=2&&t.tile==='h'&&foe.tile!=='h')
      x.favoredShots+=+(t.ground>0);x.badShots+=+(t.ground<0)
      x.groundEdge+=t.ground-foe.ground
      contacts++
    }
    x.maxFocus=Math.max(x.maxFocus,focus)
    x.mixedTargets+=+!!(roles&(roles-1));x.trioTargets+=+(roles===7)
    x.frontBow+=+((roles&3)===3);x.frontMagic+=+((roles&5)===5);x.bowMagic+=+((roles&6)===6)
    x.pincerTargets+=+pincer;x.volleyTargets+=+volley
  }
  // Mean native terrain bonus difference per available pair, percentage points.
  if(contacts)x.groundEdge/=contacts
  // At most three engine exchanges plus one matched ablation. Include the
  // strongest available cooperative and unanswered attacks even when these
  // would miss a simple damage shortlist. All net values are expected HP.
  offers.sort((a,b)=>b.priority-a.priority)
  const team=offers.find(o=>o.helper),safe=offers.find(o=>o.safe)
  const picks=new Set([team,safe].filter(Boolean))
  for(const o of offers){if(picks.size>=3)break;picks.add(o)}
  for(const o of picks){
    const {a,v,w,helper}=o
    const f=M.forecast(s,a,v,w),odds=M.exchangeOdds(a,v,f)
    const net=odds.dealt-odds.taken
    if(!x.checked||net>x.bestNet){x.bestNet=net;x.counterRisk=odds.taken}
    x.checked++
    x.bestKill=Math.max(x.bestKill,Math.min(1,odds.kill))
    if(!f.defender)x.safeDamage=Math.max(x.safeDamage,odds.dealt)
    if(o===team){
      const solo={...s,units:s.units.filter(u=>u!==helper)}
      const other=M.exchangeOdds(a,v,M.forecast(solo,a,v,w))
      x.allyGain=net-(other.dealt-other.taken)
    }
  }
  return x
}

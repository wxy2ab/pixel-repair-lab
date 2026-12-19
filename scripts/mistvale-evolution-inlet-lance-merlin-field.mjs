// Public state at the instant the incumbent proposes a move. The same
// encoder is used for archived commands and for legal alternatives.
const visible=(M,v,u)=>!u.z&&u.hp>0&&!u.guard&&!u.transport&&(!v.fog||M.explored(v,u))
const clamp=x=>Math.round(Math.min(4,Math.max(-4,x))*1000)/1000
export const same=(a,b)=>a.x===b.x&&a.y===b.y&&(a.z??0)===(b.z??0)
export function prior(M,v){
  return new Map(v.units.filter(u=>u.side>0&&visible(M,v,u))
    .map(({id,side,x,y})=>[id,{side,x,y,z:0}]))
}
function rate(M,s,u){
  const rank=M.stats(u),role=M.formation(u),mods=M.skillEffects(s,u)
  const t=M.combatProfile(s,u,mods),attacks=rank.attacks
  const wall=role==='armor'||role==='line',fast=role==='wing'||role==='rider'||!!rank.mobility?.fly
  const damage=Math.max(0,...attacks.map(a=>a.damage*a.strikes))
  const shot=attacks.some(t=>!t.magic&&t.reach>1)
  let plus=0,minus=0
  for(const {power} of mods.list)if(power>0)plus+=power;else if(power<0)minus-=power
  const power=damage*(.6+.4*u.hp/rank.hp)*(1+Math.max(-.4,Math.min(.6,(plus-minus)/100)))
  return {u,rank,wall,fast,damage,power,plus,minus,shot,reach:rank.reach,heal:rank.heal??0,
    armor:t.physicalDefense,magic:t.magicDefense,chief:u.type==='leader'}
}
export function frame(M,v,old=new Map()){
  const units=v.units.filter(u=>visible(M,v,u)),s=Object.create(v,{units:{value:units}})
  const rows=units.map(u=>rate(M,s,u)),us=rows.filter(t=>!t.u.side),them=rows.filter(t=>t.u.side>0)
  const lord=us.find(t=>t.chief)
  if(!lord)return
  const d=M.distance,map=M.mapOf(v),{tiles,w,h}=map.layers?.[0]??map
  const ground=p=>!p.z&&p.x>=0&&p.y>=0&&p.x<w&&p.y<h&&(!v.fog||M.explored(v,p))?tiles[p.y][p.x]:'?'
  const aims=map.spawns.filter(t=>t.side>0&&t.type==='leader'&&!t.z)
  const nearest=p=>Math.min(48,...(them.length?them.map(t=>d(t.u,p)):aims.map(q=>d(q,p))))
  for(const t of them){
    const a=old.get(t.u.id)
    t.last=a?.side===t.u.side?a:null
  }
  return {M,v,d,us,them,lord,nearest,ground,map}
}
export function measure(board,unit,dest){
  const {M,v,d,us,them,lord,nearest,ground}=board
  const {u,rank,wall,fast,reach,heal,armor,magic,chief}=unit,p={...u,x:dest.x,y:dest.y,z:0}
  const tile=ground(p)
  if(tile==='?')return
  const allies=us.filter(t=>t!==unit)
  const gap=nearest(p),advance=nearest(u)-gap,groundScore=M.groundPower(u,tile)
  let frontage=0,healNear=0,flank=0,cover=0,support=0,allied=0,close=0,guard=0
  for(const t of allies){
    const k=d(t.u,p)
    if(k<=1){close++;healNear+=t.heal;guard+=+t.wall}
    if(k<=2){
      cover+=+t.wall
      allied++
      if(t.wall&&nearest(t.u)<=gap)frontage++
    }
    if(k<=t.reach+2)support+=t.power
    if(k<=t.rank.mp&&t.fast)flank++
  }
  let immediate=0,one=0,two=0,three=0,five=0,shot=0,against=0,screen=0
  let nearestEta=6,closing=0,ranged=0,enemyHp=0,pressure=0,chase=0,relative=0
  let teamFire=0,chiefShot=0,frontShot=0,visibleLeader=0
  const factions=new Set(),ready=new Set()
  for(const t of them){
    const k=d(p,t.u),speed=Math.max(1,t.rank.mp),eta=(k-t.reach)/speed
    nearestEta=Math.min(nearestEta,eta)
    if(t.chief)visibleLeader++
    if(eta<=5)five++
    if(eta<=3){
      three++
      factions.add(t.u.side)
      if(t.last){
        const gain=d(t.last,p)-k
        closing+=Math.max(0,gain)/speed
        chase+=+(gain>0&&d(t.last,lord.u)>d(t.u,lord.u))
      }
    }
    if(eta<=2){two++;relative+=t.power}
    if(eta<=1){
      one++
      ready.add(t.u.side)
      pressure+=t.power;enemyHp+=t.u.hp
      ranged+=+(t.reach>1)
      if(eta<=0&&M.inReach(v,t.u,p,t.reach))immediate++
      if(t.shot&&allies.some(a=>a.wall&&d(a.u,p)===1&&M.canScreen(t.u,p,a.u)))screen++
    }
    if(k<=reach&&M.inReach(v,p,t.u,reach)){
      shot++;chiefShot+=+t.chief;frontShot+=+t.wall
      const join=allies.filter(a=>d(a.u,t.u)<=a.reach+(a.u.acted?0:a.u.mp)).length
      teamFire=Math.max(teamFire,join)
      against+=t.power
    }
  }
  const x=[1,v.config.sides-3,+(v.config.victory==='leaders'),+!!v.fog,v.round/12,
    +(v.round<=5),+(v.round>=13),us.length/12,them.length/12,+!!them.length,visibleLeader,
    +chief,+wall,+fast,+(reach>=2),+(heal>0),+!!u.hero,+!!u.gear,u.hp/rank.hp,u.hp/60,
    rank.mp/6,u.mp/6,reach/3,unit.damage/30,armor/25,magic/25,unit.plus/25,unit.minus/25,
    d(u,p)/5,advance/5,d(p,lord.u)/8,groundScore/15,+('fchkv'.includes(tile)),+(tile==='b'),
    close/3,guard/2,allied/4,cover/2,frontage/2,healNear/12,support/100,flank/4,
    gap/12,nearestEta/4,immediate/3,one/5,two/8,three/10,five/12,
    ranged/4,pressure/90,relative/160,enemyHp/180,screen/3,factions.size/2,ready.size/2,
    closing/3,chase/3,shot/3,chiefShot,frontShot/3,teamFire/4,against/90,
    +(allied===0),+(one>0&&!shot),+(two>0&&!frontage),+(one>1&&!guard),
    pressure/Math.max(12,u.hp)/3,(pressure-support)/80,(relative-support)/100,
    +(reach>=2&&!frontage),+(!close&&advance>0),+(!them.length&&v.fog!=null)]
  if(!x.every(Number.isFinite))throw Error('Non-finite move vector')
  return {x:x.map(clamp),one,two,three,shot,chiefShot,screen,allied,frontage,cover,
    ground:groundScore,pressure,support,healNear,gap,advance,immediate,teamFire,nearestEta}
}

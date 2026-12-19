// Same physical features before a recorded move and before a proposed one.
// The action does not have to be played to evaluate a cell.
const roles=['lord','line','armor','blade','rider','wing','bow','spell','mend']
const wall=r=>r==='line'||r==='armor'
const alive=t=>!t.z&&!t.guard&&!t.transport&&t.hp>0
const power=rank=>Math.max(0,...rank.attacks.map(w=>w.strikes*w.damage))
const positive=(x,m=10)=>Math.min(m,x)
export const fields=['hp','ratio','reach','speed','strength','hero','gear','heal','guard','evade','physical','magic',
  'boon','bane','ward','charge','points','city','fog','leaders','players','round','own','visible',...roles,
  'length','terrain','village','lordGap','adjacent','screens','ready','support','medic','inside','close','minRange',
  'incoming','hostile','axes','advance','outranged','inPower','wavePower','shot','commander','cheap','alone',
  'lordInRange','forward','front','blocked','cover','counter','dangerRatio','maybeRatio','gap','weak','unknown']
export function formation(M,v,id){
  const known=t=>!v.fog||M.explored(v,t)
  const me=v.units.find(t=>t.id===id)
  if(!me||me.side||!alive(me)||me.acted||me.gear==='phoenix')return null
  const units=v.units.filter(t=>alive(t)&&(!t.side||known(t)))
  const rank=M.stats(me),role=M.formation(me),d=M.distance,map=M.mapOf(v),layer=map.layers?.[0]??map
  const allies=[],enemies=[]
  for(const t of units){
    if(t===me)continue
    const r=M.stats(t)
    if(t.side>0)enemies.push({u:t,reach:r.reach,move:r.mp,hit:power(r),gap:d(me,t)})
    else if(!t.side)allies.push({u:t,reach:r.reach,heal:r.heal||0,wall:wall(M.formation(t))})
  }
  const lord=allies.find(t=>t.u.type==='leader')?.u
  const effects=M.skillEffects(v,me),profile=M.combatProfile(v,me,effects)
  const total=pos=>effects.list.reduce((s,t)=>s+(pos?Math.max(0,t.power||0):Math.max(0,-t.power||0)),0)
  const base=[me.hp,me.hp/rank.hp,rank.reach,rank.mp,power(rank),+!!me.hero,+!!me.gear,rank.heal||0,
    profile.guard||0,effects.evade||0,profile.physicalDefense||0,profile.magicDefense||0,total(true),total(false),
    +(me.order==='ward'),+(me.order==='charge'),me.mp,+(v.config.mode==='city'),+!!v.fog,
    +(v.config.victory==='leaders'),v.config.sides,v.round,allies.length,enemies.length,...roles.map(t=>+(t===role))]
  const limit=p=>p.x>=0&&p.y>=0&&p.x<layer.w&&p.y<layer.h
  return p=>{
    if(p.z||!limit(p))return null
    const open=known(p)
    const tile=open?layer.tiles[p.y][p.x]:null
    // Water identity can depend on still unseen neighbours.
    const defend=tile&&tile!=='w'?M.terrainInfo(v,p.x,p.y,me,0,rank).defense:tile?10:0
    let adjacent=0,screens=0,ready=0,support=0,medic=0
    let close=0,minRange=12,incoming=0,hostile=0,advance=0,outranged=0,inPower=0,wavePower=0
    let shot=0,commander=0,cheap=0,lordInRange=0,front=0,blocked=0,cover=0,counter=0,gap=12,weak=0
    const nearby=[],axes=new Set()
    const post={...me,x:p.x,y:p.y,z:0}
    for(const f of allies){
      const a=d(p,f.u)
      if(a<=1){nearby.push(f);adjacent++;screens+=+f.wall;medic=Math.max(medic,f.heal)}
      if(a<=2){support++;ready+=+!f.u.acted}
    }
    let past=12
    for(const foe of enemies){
      const {u,reach,move,hit}=foe,a=d(p,u)
      past=Math.min(past,foe.gap)
      minRange=Math.min(minRange,a)
      gap=Math.min(gap,a-reach-move)
      if(a<=3)close++
      if(a<=rank.reach){
        shot++;commander+=+(u.type==='leader')
        cheap+=+(u.hp<=power(rank));weak=Math.max(weak,1/Math.max(1,u.hp))
        counter+=+(a<=reach)
      }
      if(a<=reach+move){
        hostile++;wavePower+=hit;axes.add(u.side)
        if(a>rank.reach)outranged++
        if(foe.gap>reach+move)advance++
        if(lord&&d(lord,u)<=reach+move)lordInRange++
        if(!allies.some(f=>d(f.u,u)<a))front++
        if(a<=reach){
          incoming++;inPower+=hit
          if(a>1&&nearby.some(f=>f.wall&&M.canScreen(u,post,f.u)))blocked++
        }
        if(wall(role))for(const f of nearby)if(d(u,f.u)<=reach&&M.canScreen(u,f.u,post))cover++
      }
    }
    const x=[...base,d(me,p),defend,+(tile==='v'),lord?positive(d(lord,p)):0,adjacent,screens,ready,support,medic,
      +(minRange<=1),close,minRange,incoming,hostile,axes.size,advance,outranged,inPower,wavePower,shot,commander,cheap,
      +!support,lordInRange,past-minRange,front,blocked,cover,counter,positive(inPower/me.hp),positive(wavePower/me.hp),gap,weak,+!open]
    if(fields.length!==x.length||!x.every(Number.isFinite))throw Error('Invalid public movement features '+fields.filter((_,i)=>!Number.isFinite(x[i])))
    return x.map(n=>Math.round(n*1e4)/1e4)
  }
}

// The forecast is made before spending. Verify the opportunity again after
// the normal plan finishes. No turn, unit, target or square stays locked.
import {signals,predict} from './mistvale-evolution-truce-radar.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {replies} from './mistvale-evolution-crossfire-policy.mjs'
import {exposure} from './mistvale-evolution-concert-shelter.mjs'

export function risk(model,p){
  const x=signals(p)
  return {danger:predict(model.attack,x),victory:predict(model.win,x)}
}
export function alert({danger,victory},open,direct){
  // Price a lost castle more heavily on a favourable board.
  return open?danger>=.14+.18*victory:direct&&danger>=.16+.32*victory
}
const point=p=>({x:p.x,y:p.y,z:0})
const alive=t=>t.hp>0&&!t.guard&&!t.transport&&!t.z
const frontline=(P,t)=>['line','armor'].includes(P.formation(t))
export function situation(P,v){
  const s=P.v4Visible(v),lord=s.units.find(t=>!t.side&&t.type==='leader'&&alive(t))
  if(!lord||s.phase!=='playing')return
  const units=s.units.filter(t=>alive(t)&&t!==lord&&(!s.fog||P.explored(s,t)))
  const foes=units.filter(t=>t.side).map(u=>({u,r:P.stats(u)}))
  const direct=foes.some(({u,r})=>P.distance(u,lord)<=r.mp+r.reach)
  return {s,lord,foes,direct,open:!P.townLimits(s).actions,friends:units.filter(t=>!t.side)}
}

// Under repeated refills, becoming hard to surround matters even when
// there is currently no legal incoming shot. Score free firing lanes
// over a region, without assuming that a particular enemy will take one.
export function angles(P,s,field,t,guards,occupied){
  let free=0,unknown=0,covered=0
  for(let y=t.y-3;y<=t.y+3;y++)for(let x=t.x-3;x<=t.x+3;x++){
    if(y<0||y>=field.tiles.length||x<0||x>=field.tiles[y].length)continue
    const q={x,y,z:0},gap=P.distance(t,q)
    if(!gap||gap>3||occupied.has(x+'/'+y))continue
    const cost=gap===1?1:gap===2?.52:.24
    if(!field.safe(q)){unknown+=cost;continue}
    if(field.tiles[y][x]==='m'||!P.sight(s,q,t,field.tiles))continue
    if(gap>=2&&guards.some(u=>P.canScreen(q,t,u)))covered+=cost
    else free+=cost
  }
  return {free,unknown,covered,area:free+unknown+.60*covered}
}
export function escape(P,b,forecast,field){
  const {s,lord,foes,open,friends}=b,d=P.distance
  if(!lord.mp||lord.acted||!field.safe(lord))return
  const occupied=new Set(friends.map(t=>t.x+'/'+t.y))
  const keep=field.tiles[lord.y][lord.x]==='k'
  const options=[]
  for(const p of landings(P,s,lord.id,{root:true})){
    if(p.special||!field.safe(p))continue
    const t={...lord,...point(p)},adj=friends.filter(u=>d(u,t)===1)
    const guards=adj.filter(u=>frontline(P,u))
    const heal=adj.some(u=>P.stats(u).heal>0)
    const gap=Math.min(42,...foes.map(({u,r})=>d(t,u)-r.reach))
    const close=foes.filter(({u,r})=>d(t,u)<=r.reach+r.mp).length
    const evade=P.evasion(s,t)
    const shelter=angles(P,s,field,t,guards,occupied)
    const value=.42*evade+1.8*guards.length+4*heal+(open?1.12:.42)*gap-
      (open?1.65:.65)*shelter.area-.22*p.cost
    options.push({p,evade,heal,guards:guards.length,close,gap,area:shelter.area,value})
  }
  const here=options.find(o=>o.p.hold)
  if(!here)return
  const estimate=(q)=>exposure(replies(P,q,[lord.id],field),lord.hp)
  const before=estimate(s)
  if(!open&&before.damage<.24*lord.hp&&before.fatal<.12)return
  const loss=keep?4+forecast.victory*7+Math.min(4,s.gold[0]/6):0
  const rank=o=>o.value-8*o.close
  let best
  for(const cell of options.filter(o=>!o.p.hold).sort((a,b)=>rank(b)-rank(a)).slice(0,4)){
    const after=estimate(place(s,lord.id,cell.p))
    if(after.fatal>before.fatal+.01||after.risk>before.risk+.01)continue
    const benefit=before.risk-after.risk+cell.value-here.value-loss
    if(benefit<3||best&&best.benefit>=benefit)continue
    best={benefit,loss,before,after,here,cell,action:{kind:'move',id:lord.id,...point(cell.p)}}
  }
  return best
}

// Never move into a firing zone for a bonus shot. If two choices survive
// the risk check, prefer silencing a threat to providing chip damage.
export function shot(P,{s,lord,foes},field){
  if(lord.acted||!field.safe(lord))return
  const r=P.stats(lord)
  let best
  for(const {u} of foes){
    if(P.distance(lord,u)>r.reach||!field.safe(u)||!P.sight(s,lord,u,field.tiles))continue
    for(const i of r.attacks.keys()){
      const a=P.preview(s,lord.id,u.id,i)
      if(!a)continue
      const {kill,loss,dealt,taken}=P.exchangeOdds(lord,u,a)
      const leader=u.type==='leader',value=dealt+(leader?55:12)*kill-2*taken-70*loss
      if(loss>.015||taken>.12*lord.hp||value<6||best&&best.value>=value)continue
      best={value,kill,loss,dealt,taken,action:{kind:'attack',id:lord.id,target:u.id,attack:i}}
    }
  }
  return best
}

export function response(P,v,forecast,used,mode='toll'){
  const b=situation(P,v)
  if(!b)return
  const {s,lord,direct,open}=b
  const defend=mode==='flight'||alert(forecast,open,direct)
  if(!defend&&!direct)return
  const pool=s.commands?.[0]
  if(defend&&!used.has('ward')&&pool&&!pool.used&&pool.points>=P.commandTypes.ward.cost&&
      P.recipients(v,lord.id,'ward').length)
    return {reason:'ward',action:{kind:'order',order:'ward',id:lord.id}}
  if(defend&&!used.has('heal')&&lord.hp+9<=P.stats(lord).hp&&P.usable(s,lord,'potion'))
    return {reason:'heal',action:{kind:'use',id:lord.id,item:'potion'}}
  if(lord.acted)return
  const field=publicField(P,s)
  if(defend&&!used.has('move')){
    const q=escape(P,b,forecast,field)
    if(q)return {reason:'move',...q}
  }
  if(mode!=='flight'&&direct&&!used.has('shot')){
    const q=shot(P,b,field)
    if(q)return {reason:'shot',...q}
  }
}

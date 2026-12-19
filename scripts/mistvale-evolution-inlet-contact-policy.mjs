// One opportunity, observed at the start of an actual turn. Before any
// route has an action they all call exactly the normal incumbent once.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {battery,firstRound} from './mistvale-evolution-inlet-salvo-policy.mjs'
import {tactic} from './mistvale-evolution-inlet-closure-policy.mjs'
import {salvo} from './mistvale-evolution-inlet-salvo-policy.mjs'

export const arms=['focus','paired','early']
const liveUnit=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport
const yes=b=>Number(!!b)
const noop=()=>{}
const inert=()=>({next:noop})

function ordinary(M,ctx,base,record,arm){
  const next=arm==='paired'?tactic(M,ctx,base,'rotate'):base
  return tactic(M,ctx,salvo(M,ctx,next,record,arm==='paired'?'order':'focus'),'rush')
}
// Like focus, with one extra chance to coordinate before round 14.
// Once either focus itself or this opening intervenes the exception ends.
function earlyTurn(P,ctx,base,record,live){
  let aim,ordered=false,fired=0,rest
  return {next(v=live){
    if(!rest&&fired<3){
      const p=battery(P,P.v4Visible(v),aim)[0]
      if(p){
        const h=p.shots[0],boost=!ordered&&p.anchor!=null
        const action=boost?{kind:'order',id:p.anchor,order:'charge'}:
          {kind:'attack',id:h.u.id,target:p.target,attack:h.weapon}
        aim=p.target
        if(boost)ordered=true
        else fired++
        record({stage:'early',round:v.round,target:aim,damage:p.damage,hp:h.t.hp})
        ctx.notify({stage:'early',round:v.round,why:boost?'boost':'focus',action})
        return action
      }
    }
    rest??=base(v)
    return rest.next(v)
  }}
}
export function controller(arm){
  if(!arms.includes(arm))throw Error('Unknown intervention')
  return (M,ctx,base,record)=>{
    const normal=ordinary(M,ctx,base,record,arm)
    if(arm!=='early')return normal
    const P=masked(visible(M))
    const probe=ordinary(M,{notify:noop},inert,noop,'focus')
    let open=true
    return v=>{
      if(!open||v.round>=firstRound)return normal(v)
      if(probe(v).next(v)){open=false;return normal(v)}
      if(!battery(P,P.v4Visible(v))[0])return base(v)
      open=false
      return earlyTurn(P,ctx,base,record,v)
    }
  }
}
export function features(P,v,proposals){
  const s=P.v4Visible(v)
  const own=s.units.filter(t=>liveUnit(t)&&!t.side)
  const foes=s.units.filter(t=>liveUnit(t)&&t.side&&(!s.fog||P.explored(s,t)))
  const chief=own.find(t=>t.type==='leader')
  if(!chief)throw Error('No friendly leader')
  const hp=u=>u.hp/Math.max(1,P.stats(u).hp)
  const cover=own.filter(u=>u!==chief&&P.distance(u,chief)===1)
  const incoming=foes.filter(u=>P.distance(u,chief)<=P.stats(u).mp+P.stats(u).reach)
  const p=battery(P,s)[0],shots=p?.shots??[],target=shots[0]?.t
  const f=shots.slice(0,2).reduce((x,h)=>x+h.f.taken,0)
  const reach=foes.filter(t=>t.type==='leader').map(t=>
    own.filter(u=>!u.acted&&P.distance(u,t)<=u.mp+P.stats(u).reach).length)
  const flags=arms.map(a=>yes(proposals[a])).join('')
  const out={players:v.config.sides,round:v.round,fog:v.config.fog,flags,
    actions:P.townLimits(v).actions,early:yes(v.round<firstRound),
    own:own.length,visible:foes.length,fronts:new Set(foes.map(u=>u.side)).size,
    leader:hp(chief),exposure:incoming.length,
    screen:cover.filter(u=>['armor','line'].includes(P.formation(u))).length,
    healer:cover.filter(u=>P.stats(u).heal>0).length,
    ranged:own.filter(u=>P.stats(u).reach>=2).length,
    ready:Math.max(0,...reach),volley:shots.length,
    againstLord:yes(p?.leader),threat:yes(p?.urgent),boost:yes(p?.anchor!=null),
    ratio:target?p.damage/Math.max(1,target.hp):0,counter:f,
    order:s.commands[0].used?0:s.commands[0].points,
    distance:target?P.distance(target,chief):-1}
  for(const [k,x] of Object.entries(out))if(!['flags','fog'].includes(k)&&!Number.isFinite(x))throw Error('Invalid feature '+k)
  return out
}
// The dry calls have a no-op fallback and cannot consume the real AI's
// memory or spend anything. Do not supply any cached replay action.
export function observer(M){
  const P=masked(visible(M)),drivers=Object.fromEntries(arms.map(k=>[k,controller(k)(M,{notify:noop},inert,noop)]))
  return v=>{
    const proposals={}
    for(const k of arms){
      const action=drivers[k](v).next(v)
      if(action)proposals[k]=action
    }
    if(Object.keys(proposals).length)return {proposals,x:features(P,v,proposals)}
  }
}
export function player(choose){
  return (M,ctx,base,record)=>{
    const see=observer(M)
    let active
    return v=>{
      if(!active){
        const contact=see(v)
        if(!contact)return base(v)
        const arm=choose(contact.x)
        record({stage:'contact',x:contact.x,arm})
        active=arm==='base'?base:controller(arm)(M,ctx,base,record)
      }
      return active(v)
    }
  }
}

// The opponent may refill repeatedly. Score firing lanes from the public
// map and current contacts. No assumptions about an enemy's real stock.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation,angles} from './mistvale-evolution-toll-position.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {escort} from './mistvale-evolution-harbor-shield.mjs'
import {fill} from './mistvale-evolution-cairn-formation.mjs'
import {restrict} from './mistvale-evolution-harbor-retain.mjs'
import {shot} from './mistvale-evolution-outrider-wing.mjs'

export const modes=['defile','evade','escort','recruit','armor','counter']
const wall=(P,u)=>['line','armor'].includes(P.formation(u))
const dkey=u=>u.x+'/'+u.y
export function pressure(P,b){
  const {s,foes,lord}=b
  const runners=foes.map(({u,r})=>{
    const power=Math.max(...r.attacks.map(w=>(w.strikes+1)*(w.damage+3)))
    const steps=Math.max(0,(P.distance(lord,u)-r.reach)/Math.max(1,r.mp))
    const cost=Math.max(0,Math.ceil(steps)-1)
    return {u,r,steps,cost,weight:(power+5*r.reach)/(1+.25*steps)}
  }).filter(o=>o.cost<=8).sort((a,b)=>b.weight-a.weight)
  const axes=runners.slice(0,5).map(t=>t.u)
  if(!axes.length)for(const t of P.v7Context(s).ranked)if(t.goal)axes.push(t.goal)
  return {axes,runners,field:publicField(P,s)}
}
export function retreat(P,b,prediction,deep){
  const {s,lord,friends}=b,{axes,field,runners}=prediction,d=P.distance
  if(lord.acted||!lord.mp||!field.safe(lord))return
  const occupied=new Set(friends.map(dkey))
  const home=P.mapOf(s).spawns.find(u=>u.type==='leader'&&!u.side)
  const score=p=>{
    const u={...lord,x:p.x,y:p.y},near=friends.filter(t=>d(p,t)===1)
    const guards=near.filter(t=>wall(P,t))
    const rays=angles(P,s,field,u,guards,occupied)
    const terrain=P.evasion(s,u)
    const protection=near.some(t=>P.stats(t).heal>0)?6:0
    const range=runners.slice(0,5).reduce((value,t)=>{
      const legs=Math.max(0,(d(t.u,p)-t.r.reach)/Math.max(1,t.r.mp))
      const blocked=guards.some(g=>P.canScreen(t.u,p,g))
      return value+t.weight*(Math.min(7,legs)-Math.min(7,t.steps)+.40*blocked)
    },0)
    const space=Math.min(36,...axes.map(a=>d(a,p)))
    const detour=home?Math.min(15,...axes.map(a=>d(a,p)+d(home,p)-d(home,a))):0
    return (.35*terrain+protection+6*guards.length-2*rays.area+2*rays.covered)*(deep?.35:1)+
      (.48*range+1.3*space+1.6*detour)*(deep?1.15:.32)
  }
  let best=score(lord)+1.5,cell
  for(const p of P.moves(s,lord.id,false)){
    if(!p.cost||p.z||p.cost>lord.mp||!p.path.every(field.safe)||!field.safe(p))continue
    if(P.wildAt?.(s,p)||P.defensePreview?.(s,lord,p))continue
    const value=score(p)
    if(value>best){cell=p;best=value}
  }
  return cell&&P.v11Orders.move(lord,cell)
}
function cover(P,b,mode,round){
  const {s,lord,friends}=b,{lesson,craft,item}=P.v11Orders
  const keep=mode==='armor'?6:22
  const buy=(k,equip=false)=>P.usable(s,lord,k)?item(lord,k,equip?'equip':'use'):!s.bag[k]&&craft(s,k,keep)
  if(lord.hp+9<P.stats(lord).hp){
    const a=buy('potion')
    if(a)return a
  }
  for(const u of friends){
    if(u.acted||P.distance(u,lord)>2)continue
    for(const skill of ['ward','veil']){
      if(P.skillPreview(s,u.id,skill,lord.id))return {kind:'skill',id:u.id,skill,target:lord.id}
    }
  }
  if(mode==='armor'||mode==='defile'||mode==='evade'){
    const a=!lord.gear&&buy('cloak',true)||lesson(s,lord,'vigor',keep)||
      lord.gear==='cloak'&&lesson(s,lord,'temper',keep)
    if(a)return a
    if(mode==='armor'){
      const extra=lesson(s,lord,'ironhide',keep)||lesson(s,lord,'footwork',keep)||
        !lord.tonic&&buy('veilmist')
      if(extra)return extra
    }
  }
  const pool=s.commands?.[0]
  if(pool&&!pool.used&&pool.points>=P.commandTypes.ward.cost&&P.recipients(s,lord.id,'ward').length)
    return {kind:'order',id:lord.id,order:'ward'}
}
// The previous policy runs unmodified until a visible attack or the
// selected turn. At that point discard the stale turn cursor.
export function block(M,ctx,original,q){
  const P=masked(visible(M))
  let attacks=0,started=null
  return live=>{
    const {round}=live
    let turn,n=0,moved=false,doses=0,newTroops=0,intercepts=0
    const held=new Set(),sent=new Set()
    function decide(v){
      const b=situation(P,v)
      if(!b)return
      const {lord,s,friends}=b,mode=q.mode
      const view=pressure(P,b)
      if(mode==='counter'&&intercepts<2&&view.runners.length){
        const c=P.v7Context(s)
        const threats=new Set(view.runners.map(t=>t.u.id))
        const line=c.line.filter(u=>u.id!==lord.id)
        const foes=c.foes.filter(u=>threats.has(u.id))
        const attack=shot(P,v,{...c,line,foes},null,true)
        if(attack){
          if(attack.act.kind==='attack')intercepts++
          return attack.act
        }
      }
      if((mode==='defile'||mode==='evade')&&!moved){
        const action=retreat(P,b,view,mode==='evade')
        if(action){moved=true;held.add(lord.id);return action}
      }
      if(mode==='evade'&&moved&&doses<1&&!lord.acted&&lord.mp<=1&&view.runners.some(t=>t.cost<=4)){
        const {craft,item}=P.v11Orders
        const action=P.usable(s,lord,'elixir')?item(lord,'elixir'):!s.bag.elixir&&craft(s,'elixir',36)
        if(action?.kind==='use'){doses++;moved=false}
        if(action)return action
      }
      if(mode==='recruit'||mode==='escort'||mode==='defile'){
        for(const u of friends)if(P.distance(lord,u)===1&&(wall(P,u)||P.stats(u).heal>0))held.add(u.id)
        held.add(lord.id)
        if(sent.size<2){
          const action=escort(P,b,view,sent)
          if(action){held.add(action.id);sent.add(action.id);return action}
        }
        if(mode==='recruit'&&held.size<5&&newTroops<2){
          const a=fill(P,v,b,18)
          if(a?.kind==='recruit')newTroops++
          if(a)return a
        }
      }
      return cover(P,b,mode,round)
    }
    return {next(v=live){
      const armed=q.shots?attacks>=q.shots:round>=q.at
      if(armed&&started===null){started=round;turn=null}
      if(started!==null&&round<started+3&&!turn&&n++<32){
        const action=decide(v)
        if(action){
          ctx.notify({stage:'block',why:q.mode,round,action})
          return action
        }
      }
      const view=restrict(v,[...held])
      turn??=original(view)
      const a=turn.next(view)
      if(started===null&&a.kind==='attack'&&P.v4Visible(v).units.some(t=>t.id===a.target&&t.side&&t.type==='leader'))attacks++
      return a
    }}
  }
}

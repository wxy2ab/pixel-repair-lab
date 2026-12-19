// Wind can refill a whole column more than once. Model this as a broad
// approach band. No estimate of the other player's bag or destination.
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {intentions} from './mistvale-evolution-maneuver-intent.mjs'
import {group,plans,maneuver} from './mistvale-evolution-maneuver-policy.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {local} from './mistvale-evolution-maneuver-stage.mjs'
import {reserve,accepts} from './mistvale-evolution-pressure-hold.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'

export const modes=['intercept','ring','evade']
export function warning(d,frame,teams,prior=[]){
  const lord=frame.units.find(t=>!t.side&&t.type==='leader')
  if(!lord)return []
  const out=[]
  for(const {side,press,axis} of teams){
    const army=frame.units.filter(t=>t.side===side&&t.type!=='leader')
    const close=army.filter(t=>d(t,lord)<=t.reach+3*t.mp+3).length
    const incoming=press>=.31||(press>=.2&&close>=2)
    const last=prior.find(t=>t.side===side)
    // One missed sighting should not disband a reserve.
    if(incoming)out.push({side,axis,press,close,age:0})
    else if(last&&!last.age)out.push({...last,age:1})
  }
  return out.sort((a,b)=>b.press-a.press).slice(0,2)
}
function protect(M,v,axes,locked,mode){
  const team=group(M,v,plans.press)
  if(!team)return
  const {chief,roles,s}=team,d=M.distance
  const sight=roles.filter(t=>t.u!==chief&&d(t.u,chief)<=2)
  const heading=p=>axes.reduce((n,t)=>n+t.press*(d(chief,t.axis)-d(p,t.axis)),0)
  const terrain=p=>((M.mapOf(s).layers?.[0]??M.mapOf(s)).tiles[p.y][p.x])
  const options=[]
  for(const {u,role,r} of roles){
    if(locked.has(u.id)||u.acted||!u.mp||u.hp<.4*r.hp)continue
    const lord=u===chief
    if(lord&&mode!=='evade'||!lord&&d(u,chief)>u.mp+2)continue
    if(!lord&&mode==='evade'&&!locked.has(chief.id))continue
    for(const p of landings(M,s,u.id,{root:true})){
      if(p.z||p.special||terrain(p)==='w')continue
      const at={...u,x:p.x,y:p.y},dist=d(p,chief)
      const depth=role==='archer'||role==='striker'?2:1
      if(!lord&&(dist>depth||dist===0))continue
      const line=role==='screen',heal=role==='medic'
      const shield=line?axes.filter(t=>M.canScreen(t.axis,chief,at)).length:0
      const hard=.04*M.groundPower(at,terrain(p))+.04*M.evasion(s,at)
      const headingGain=heading(p)
      // Delay retreat until the main enemy group is actually approaching.
      // An isolated scout never supplies a precise retreat destination.
      const score=lord?-4*headingGain+.45*sight.filter(t=>d(t.u,p)<=2).length+hard+2*p.hold:
        4*line+2*shield+2*heal+1.5*headingGain+hard-.15*p.cost-.4*Math.abs(depth-dist)
      options.push({score,role,id:u.id,move:p.hold?null:{kind:'move',id:u.id,x:p.x,y:p.y,z:0}})
    }
  }
  return options.sort((a,b)=>b.score-a.score)[0]
}
export function refill(M,v){
  const s=M.v4Visible(v)
  if(!s.bag?.tailwind)return
  const moves=s.units.filter(t=>!t.side&&!t.z&&t.hp>0&&!t.acted&&!t.guard&&!t.transport&&t.type!=='leader'&&
    M.stats(t).mp-t.mp>=3)
  if(moves.length<3)return
  const holder=moves.find(t=>M.usable(v,t,'tailwind'))
  if(holder)return {kind:'use',item:'tailwind',id:holder.id}
}
export function watch(M,ctx,model,mode,log){
  if(!modes.includes(mode))throw Error('Unknown response')
  const history=[]
  let axes=[]
  return live=>{
    const frame=sighting(M,live),round=live.round
    history.push(frame)
    if(history.length>3)history.shift()
    if(live.side||round<4)return ctx.fallback(live)
    const teams=intentions(model,history)
    axes=warning(M.distance,frame,teams,axes)
    const P=masked(M,live)
    const contact=!!local(P,live)
    if(contact)return maneuver(P,live,ctx,'press')
    if(!axes.length||round>32)return ctx.fallback(live)
    const info={round,axes,held:[],wind:0,contact:false}
    log.push(info)
    const locked=new Set()
    const limit=mode==='intercept'?0:mode==='ring'?3:2
    let driver,finished=false,reset=false
    const issue=(action,stage,role)=>{ctx.notify({action,stage,role,round});return action}
    return {next(v=live){
      if(reset)return driver.next(v)
      while(!finished&&locked.size<limit){
        const t=protect(M,v,axes,locked,mode)
        if(!t){finished=true;break}
        locked.add(t.id)
        info.held.push({id:t.id,role:t.role})
        if(t.move)return issue(t.move,'post',t.role)
      }
      let view=v
      for(const id of locked)view=reserve(view,{id,round})
      driver??=ctx.fallback(view)
      const action=driver.next(view)
      for(const id of locked)if(!accepts(M,v,action,id)){
        reset=true
        driver=ctx.fallback(v)
        return driver.next(v)
      }
      if(mode==='intercept'&&action?.kind==='end'&&info.wind<2){
        const wind=refill(M,v)
        if(wind){info.wind++;driver=null;return issue(wind,'wind','column')}
      }
      return action
    }}
  }
}

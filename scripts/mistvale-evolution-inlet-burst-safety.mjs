// Public turn-end protection for duels. The opponent's bag is unknown.
// Consider a possible burst without assuming it will happen.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {alertFor} from './mistvale-evolution-inlet-early-threat-alert.mjs'
import {warning,retreat} from './mistvale-evolution-inlet-stranded-watch-policy.mjs'

const ground=u=>!u.guard&&!u.z&&!u.transport&&u.hp>0
const lord=s=>s.units.find(t=>!t.side&&t.type==='leader'&&ground(t))
const shield=(P,u)=>['armor','line'].includes(P.formation(u))
export const methods=['watch','cover','reserve']
export function burst(here,hp){
  // Two attackers sharing a finite movement supply, rather than giving
  // the whole army three refills each. The remaining force still matters.
  let damage=0
  for(const [j,a] of here.wave.entries())for(const b of here.wave.slice(j+1)){
    if(a.need+b.need<=here.refills)damage=Math.max(damage,a.raw+b.raw)
  }
  return damage>=.65*hp&&here.guards<2
}
function ward(P,s,u){
  const pool=s.commands[0]
  if(!pool.used&&pool.points>=P.commandTypes.ward.cost&&P.recipients(s,u.id,'ward').some(t=>t.id===u.id))
    return {kind:'order',id:u.id,order:'ward'}
}
function protect(P,v,s,u){
  const field=publicField(P,s),foes=s.units.filter(t=>t.side&&ground(t)&&(!s.fog||P.explored(s,t)))
  let best
  for(const a of s.units){
    if(a.side||a.id===u.id||!ground(a)||a.acted||!a.mp||P.distance(a,u)<=1||P.distance(a,u)>a.mp+1)continue
    const front=shield(P,a),heal=P.stats(a).heal>0
    if(!front&&!heal)continue
    for(const p of landings(P,v,a.id,{root:true})){
      if(p.hold||p.special||p.z||P.distance(p,u)!==1||!field.safe(p)||!p.path.every(field.safe))continue
      const at={...a,x:p.x,y:p.y}
      const screens=front?foes.filter(t=>P.canScreen(t,u,at)).length:0
      const value=8*Number(front)+3*Number(heal)+2*screens+Math.min(a.hp,45)/10+
        .08*P.evasion(s,at)-.2*p.cost
      if(!best||best.value<value)best={value,action:P.v11Orders.move(a,p)}
    }
  }
  return best?.action
}
export function safety(method,models){
  if(!methods.includes(method))throw Error('Unknown defense')
  return (M,ctx,base,record)=>{
    const P=masked(visible(M))
    return live=>{
      const main=base(live)
      if(live.config.sides!==2||live.config.victory!=='leaders'||!live.config.townLimits?.actions||
         live.round>models.duel.finalRound)return main
      let finish,stopped=false,moved=false,guarded=false,ordered=false,used=0
      return {next(v=live){
        if(!finish){
          const a=main.next(v)
          const refill=a.kind==='use'&&a.item==='tailwind'&&a.id===lord(v)?.id
          // Stop a repeated lord sprint before it consumes the last
          // dose. No attempt is made to force a stale continuation.
          const stop=method==='reserve'&&refill&&used>=2&&v.bag?.tailwind===1
          if(refill)used++
          if(a.kind!=='end'&&!stop)return a
          const s=P.v4Visible(v),u=lord(s)
          if(!u)return a
          const risk=alertFor(P,v,models,'end').lost,here=warning(P,s,u)
          const distant=v.round>=6&&burst(here,u.hp)
          if(!risk.alert&&!(method!=='watch'&&distant)&&!stop)return a
          stopped=stop
          finish=stop?{kind:'end'}:a
          record({stage:'warning',round:v.round,method,risk,distant,stop,hp:u.hp,guards:here.guards,
            nearest:here.nearest,remaining:s.bag?.tailwind??0,used:used-Number(stop)})
        }
        const s=P.v4Visible(v),u=lord(s)
        if(!u)return finish
        function issue(why,action){
          ctx.notify({stage:'protection',why,action,round:v.round})
          return action
        }
        if(!moved&&method!=='cover'){
          moved=true
          const move=retreat(P,v,s,u,warning(P,s,u))
          if(move)return issue('withdraw',move.action)
        }
        if(!guarded){
          guarded=true
          const defend=protect(P,v,s,u)
          if(defend)return issue('shield',defend)
        }
        if(!ordered){
          ordered=true
          const a=ward(P,s,u)
          if(a)return issue('ward',a)
        }
        return stopped?issue('save-last-dose',finish):finish
      }}
    }
  }
}

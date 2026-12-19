// The local defence can spend one incense to reset movement or fire.
import {layoutFor,outlook,withhold} from './mistvale-evolution-bay-timing-policy.mjs'
import {revisit} from './mistvale-evolution-harbor-revisit-policy.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {duty} from './mistvale-evolution-harbor-retain.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {lanes,publicField} from './mistvale-evolution-detach-lanes.mjs'

export const names=['refuge']
export function layout(town,players){
  return {...layoutFor(town,players,'counter'),policy:'refuge',mode:'grove',
    standoff:10,wall:8,wind:8}
}
export function gate(q,x){
  if(x.finish)return 'volley'
  if(x.round>=q.latest)return 'deadline'
  if(x.round<4)return null
  if(x.hit&&x.waves||x.hit>=2)return 'counter'
  if(x.waves>=2&&x.reach>=2&&x.nearby)return 'pressure'
  if(x.waves>=3&&x.reach>=3)return 'bank'
  if(x.round>=q.launch&&x.reach>=2)return 'contact'
  return null
}
export function risk(P,b,p){
  let score=0
  for(const {u,r} of b.foes){
    const d=P.distance(u,p)-r.reach
    const wave=d<=r.mp?15:d<=2*r.mp?6:d<=3*r.mp?2:0
    if(wave)score+=wave+Math.min(8,Math.max(0,3*r.mp-d)*.35)
  }
  return score
}
export function escape(P,b,field){
  const {s,lord,friends}=b
  if(lord.acted||!lord.mp||!field.safe(lord))return
  const before=risk(P,b,lord)
  if(before<6)return
  const score=(p,r)=>{
    const adj=friends.filter(t=>P.distance(t,p)===1)
    const cover=adj.filter(t=>['line','armor'].includes(P.formation(t))).length
    return -r+.28*P.evasion(s,{...lord,x:p.x,y:p.y})+cover*2+3*adj.some(t=>P.stats(t).heal>0)
  }
  const here=score(lord,before)
  let best
  for(const p of landings(P,s,lord.id,{root:true})){
    if(p.hold||p.z||!field.safe(p)||p.special&&field.tiles[p.y][p.x]!=='k'||
       P.wildAt?.(s,p)||P.defensePreview?.(s,lord,p))continue
    const after=risk(P,b,p)
    if(after>=before)continue
    const value=score(p,after)-here
    if(value>(best?.value??3))best={value,action:P.v11Orders.move(lord,p)}
  }
  return best?.action
}
function hit(P,b,field){
  const d=P.distance
  const targets=b.foes.map(({u,r})=>({u,cost:d(u,b.lord)-r.mp-r.reach,mp:r.mp}))
    .filter(t=>t.cost<=t.mp).sort((a,b)=>a.cost-b.cost).slice(0,3)
  let best
  for(const {u,cost} of targets)for(const e of lanes(P,b.s,u,field,true)){
    if(e.loss>.26||d(e.p,b.lord)>10)continue
    const value=e.value+18*e.kill-2*cost+.75*e.dealt
    if(value>(best?.value??4))best={e,value,target:u.id}
  }
  if(!best)return
  const {e,target}=best
  const a={kind:'attack',attack:e.attack,id:e.id,target}
  return e.p.hold?[a]:[{kind:'move',id:e.id,x:e.p.x,y:e.p.y,z:0},a]
}
export function refuge(M,ctx,intent,q,record,note){
  const P=masked(visible(M)),spec={...q},base=revisit(M,ctx,intent,spec,record)
  let launched=null
  return v=>{
    const round=v.round
    if(round<q.start||round>=q.start+q.span)return base(v)
    const opening=situation(P,v)
    if(!opening)return base(v)
    const x=outlook(P,v,opening,q)
    const reason=launched?null:gate(q,x)
    if(reason)launched=round
    const alarm=!x.finish&&!!(x.threats||x.nearby&&round>=5)
    const ids=alarm?duty(P,opening,true):[]
    spec.launch=launched??Math.max(round+2,q.launch)
    spec.hold=spec.launch-q.start
    spec.keep=launched?0:1
    spec.quorum=x.hit?1:2
    note({x,reason,launched,ids,alarm,quorum:spec.quorum})
    let driver,pending,guarded=false,shift=0,spent=false,attacks=0,steps=0
    function send(action,reason){
      const event={round,stage:'harbor-hard',reason,action}
      record(event);ctx.notify(event)
      return action
    }
    return {next(live=v){
      if(alarm&&!driver&&steps++<16){
        const b=situation(P,live)
        if(b){
          const {s,lord}=b
          if(pending){
            const a=pending;pending=null
            if(P.preview(s,a.id,a.target,a.attack))return send(a,'retaliate')
          }
          const field=publicField(P,s)
          if(attacks<(spent?3:2)){
            const line=hit(P,b,field)
            if(line){attacks++;pending=line[1];return send(line[0],'retaliate')}
          }
          const danger=risk(P,b,lord)
          const pool=s.commands?.[0]
          if(!guarded&&danger>=6&&pool&&!pool.used&&pool.points>=P.commandTypes.ward.cost&&
              P.recipients(s,lord.id,'ward').some(t=>t.id===lord.id)){
            guarded=true
            return send({kind:'order',order:'ward',id:lord.id},'brace')
          }
          if(shift<(spent?2:1)){
            const move=escape(P,b,field)
            if(move){shift++;return send(move,'displace')}
          }
          if(!spent&&(attacks||shift)&&danger>=10&&P.usable(s,lord,'tailwind')){
            spent=true
            return send(P.v11Orders.item(lord,'tailwind'),'defend-wind')
          }
        }
      }
      const held=shift?[...ids,opening.lord.id]:ids
      const view=withhold(live,held,0)
      driver??=base(view)
      return driver.next(view)
    }}
  }
}

// Only the current public board is passed to the risk model. Caller owns
// an independent copy of the controller's history for every seat.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {assign,publicField} from './mistvale-evolution-detach-lanes.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {observe} from './mistvale-evolution-cairn-position.mjs'
import {probability} from './mistvale-evolution-cairn-probability.mjs'
import {warning} from './mistvale-evolution-cairn-warning.mjs'
import {fill} from './mistvale-evolution-cairn-formation.mjs'

export const responses={
  gather:{hit:.28,dead:.24,units:4,cost:0},
  brace:{hit:.28,dead:.24,units:6,cost:34},
  keep:{hit:.28,dead:.24,units:6,cost:34,anchor:true}
}
const ready=u=>u.hp>0&&!u.z&&!u.guard&&!u.acted&&!u.transport
const front=(P,u)=>['line','armor'].includes(P.formation(u))
export function urgent(q,t){
  return t.hit>=q.hit||t.dead>=q.dead||t.risk>=.62&&t.hit>=.10
}
export function order(P,b,m){
  const x=observe(P,b)
  const hit=probability(m.hit,x),dead=probability(m.dead,x)
  const {risk,threats}=x.near<=2&&x.bows&&hit>=.10?warning(P,b.s):{risk:0,threats:[]}
  return {x,hit,dead,risk,threats}
}
export function reinforce(P,b,prediction){
  const {s,lord,friends,foes}=b,d=P.distance
  const around=friends.filter(u=>d(lord,u)===1)
  const field=publicField(P,s),edges=[]
  const incoming=prediction.threats
  const axes=incoming.length?incoming:foes.length?foes.map(t=>t.u):P.v7Context(s).ranked.map(t=>t.goal).filter(Boolean)
  const beside=around.filter(u=>front(P,u))
  const gaps=axes.filter(p=>!beside.some(u=>P.canScreen(p,lord,u)))
  for(const u of friends){
    if(!ready(u)||!u.mp||d(u,lord)>1+u.mp||d(u,lord)===1)continue
    const r=P.stats(u),wall=front(P,u),ward=P.abilities(u).includes('ward'),aura=P.auraOf(u)
    if(r.reach>=2&&foes.some(({u:t})=>t.type==='leader'&&d(t,u)<=r.reach+u.mp))continue
    for(const p of landings(P,s,u.id,{root:true})){
      if(p.z||p.hold||d(p,lord)!==1||!field.safe(p)||P.wildAt?.(s,p)||P.defensePreview?.(s,u,p))continue
      if(p.special&&!['k','c'].includes(field.tiles[p.y][p.x]))continue
      const v={...u,x:p.x,y:p.y}
      const guard=wall?gaps.reduce((n,a)=>n+(P.canScreen(a,lord,v)?(1+(a.kill??0)*4):0),0):0
      const closes=incoming.reduce((n,a)=>n+Number(!d(a,p))*(1+a.kill),0)
      const value=5+3*wall+10*ward+8*(aura?.stat==='guard')+.35*r.heal+
        8*guard+16*closes+.05*P.evasion(s,v)-.25*p.cost
      edges.push({id:u.id,cell:p.x+'/'+p.y,p,value})
    }
  }
  const match=assign(edges).sort((a,b)=>b.value-a.value)[0]
  if(match)return {kind:'move',id:match.id,x:match.p.x,y:match.p.y,z:0}
}
function cast(P,b){
  const {s,lord,friends}=b
  for(const u of friends){
    if(!ready(u)||P.distance(lord,u)>2)continue
    for(const skill of ['ward','veil',...P.abilities(u).filter(k=>P.skills[k]?.kind==='heal')]){
      if(P.skillPreview(s,u.id,skill,lord.id))return {kind:'skill',id:u.id,target:lord.id,skill}
    }
  }
}
function supplies(P,v,b,limit,prediction){
  const {s,lord,friends}=b,{funds,item,lesson,craft}=P.v11Orders
  const reserve=Math.max(0,prediction.x.cash-limit)
  if(funds(s)<=reserve)return
  const extra=k=>P.usable(s,lord,k)?item(lord,k):!s.bag[k]&&craft(s,k,reserve)
  if(P.stats(lord).hp-lord.hp>=9){
    const a=extra('potion')
    if(a)return a
  }
  const a=lesson(s,lord,'vigor',reserve)||lesson(s,lord,'ironhide',reserve)
  if(a)return a
  if(friends.filter(t=>P.distance(t,lord)===1).length<6)return fill(P,v,b,reserve)
}
// Inspire a launching shooter. Spending the lord's action also holds the
// keep for recruitment. Never cancel an already queued attack or purchase.
export function inspire(P,b){
  const {s,lord,friends}=b
  if(!ready(lord)||!P.abilities(lord).includes('rally'))return
  const field=publicField(P,s)
  if(!field.safe(lord)||field.tiles[lord.y][lord.x]!=='k')return
  const goal=P.v7Context(s).ranked.find(t=>t.goal)?.goal
  if(!goal)return
  let best
  for(const u of friends){
    if(!ready(u)||!P.skillPreview(s,lord.id,'rally',u.id))continue
    const r=P.stats(u),a=r.attacks[0]
    const value=3*r.reach+(a.damage+2)*(a.strikes+1)-2*P.distance(u,goal)/r.mp+18*Number(u.gear==='boots')
    if(!best||value>best.value)best={value,id:u.id}
  }
  if(best)return {kind:'skill',id:lord.id,skill:'rally',target:best.id}
}
export function shelter(M,ctx,base,model,q,record=()=>{}){
  const P=masked(visible(M))
  return live=>{
    const round=live.round
    if(round<4||round>24||live.config.victory!=='leaders'||P.townLimits(live).actions)return base(live)
    let started=false,driver,end,plan,done=false,steps=0
    const emit=(action,why)=>{
      const event={action,round,stage:'shelter',why}
      ctx.notify(event)
      return action
    }
    return {next(v=live){
      if(!started){
        started=true
        if(q.anchor){
          const b=situation(P,v),a=b&&inspire(P,b)
          if(a)return emit(a,'rally')
        }
      }
      if(!end){
        driver??=base(v)
        const proposed=driver.next(v)
        if(proposed.kind!=='end')return proposed
        end=proposed
      }
      if(done||steps++>=24)return end
      const b=situation(P,v)
      if(!b)return end
      if(!plan){
        plan=order(P,b,model)
        record({stage:'shelter',round,...plan})
        if(!urgent(q,plan))return end
      }
      const {lord,s,friends}=b
      if(friends.filter(t=>P.distance(t,lord)===1).length<q.units){
        const move=reinforce(P,b,plan)
        if(move)return emit(move,'screen')
      }
      const skill=cast(P,b)
      if(skill)return emit(skill,'blessing')
      const action=q.cost&&supplies(P,v,b,q.cost,plan)
      if(action)return emit(action,'reserve')
      const pool=s.commands?.[0]
      if(pool&&!pool.used&&pool.points>=2&&P.recipients(v,lord.id,'ward').length)
        return emit({kind:'order',order:'ward',id:lord.id},'ward')
      done=true
      return end
    }}
  }
}

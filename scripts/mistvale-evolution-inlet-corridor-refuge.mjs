// A visible commander can be several normal moves outside the threat
// envelope when an enemy uses repeated refills. Give the formation time
// to turn away from the main axis while the other troops keep playing.
import {situation,angles} from './mistvale-evolution-toll-position.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {station} from './mistvale-evolution-inlet-advance-screen.mjs'
import {intercept,ward} from './mistvale-evolution-inlet-corridor-close.mjs'
import {step,plans} from './mistvale-evolution-inlet-corridor-march.mjs'

const front=(P,u)=>['line','armor'].includes(P.formation(u))
const key=u=>u.x+'/'+u.y
export function arrivals(n){
  // Cumulative tail of the observed 1..5 refill histogram in the
  // discovery duels, with one normal move and a smoothed last bucket.
  return [2,3,4,5,6].reduce((a,t,j)=>a+[2,5,19,5,2][j]*Math.max(0,Math.min(1,t+1-n)),0)/33
}
export function rank(P,b,sign,near){
  const {lord,s,foes,friends}=b,d=P.distance
  if(!lord.mp||lord.acted)return
  const spawns=P.mapOf(s).spawns.filter(t=>t.type==='leader')
  const target=spawns.find(t=>t.side),home=spawns.find(t=>!t.side)??lord
  if(!target)return
  const dx=target.x-home.x,dy=target.y-home.y,n=Math.max(1,Math.hypot(dx,dy))
  const side=p=>sign*((p.x-home.x)*dy-(p.y-home.y)*dx)/n
  const field=publicField(P,s),occupied=new Set(friends.map(key))
  const moves=[]
  for(const p of landings(P,s,lord.id,{root:true})){
    if(p.z||p.special||!field.safe(p)||p.path.some(t=>!field.safe(t)))continue
    const t={...lord,x:p.x,y:p.y},adj=friends.filter(u=>d(u,t)===1)
    const guards=adj.filter(u=>front(P,u)),heal=adj.some(u=>P.stats(u).heal>0)
    const area=angles(P,s,field,t,guards,occupied).area
    const reach=foes.reduce((v,{u,r})=>{
      const eta=(d(u,t)-r.reach)/Math.max(1,r.mp)
      const damage=Math.max(0,...r.attacks.map(w=>w.damage*w.strikes))
      return v+damage*arrivals(eta)*(guards.some(g=>P.canScreen(u,t,g))?.8:1)
    },0)
    const evade=P.evasion(s,t)
    const fire=reach*(1-evade/100)
    const flank=side(t)-side(lord)
    const safety=(d(t,target)-d(lord,target))+(near?1:3)*flank
    const value=safety+.13*evade-(near?1.45:.72)*area-.44*fire+
      (near?4:1)*(guards.length+Number(heal))-.08*p.cost
    moves.push({p,fire,value,area})
  }
  const here=moves.find(t=>t.p.hold),best=moves.sort((a,b)=>b.value-a.value)[0]
  if(!here||!best||best.value-here.value<1)return
  return {action:P.v11Orders.move(lord,best.p),step:'flank',area:[here.area,best.area],fire:[here.fire,best.fire]}
}
export function refuge(q){
  return (M,ctx,base,record)=>intercept(M,ctx,base,record,(P,v,state)=>{
    const offset=v.round-q.start
    if(offset<0)return q.scouts?step(P,v,state,plans.scouts):undefined
    if(offset>3)return
    const b=situation(P,v)
    if(!b)return
    if(!state.held.has(b.lord.id)){
      state.held.add(b.lord.id)
      const t=rank(P,b,q.sign,offset>=2)
      if(t)return t
    }
    while(state.held.size<(offset<2?3:6)){
      const e=station(P,b,state.held)
      if(!e)break
      state.held.add(e.id)
      if(e.action)return {action:e.action,step:'escort'}
    }
    if(offset>=1){
      const {s,lord}=b
      if(P.usable(s,lord,'oakbalm')&&!state.tonic){
        state.tonic=true
        return {action:P.v11Orders.item(lord,'oakbalm'),step:'tonic'}
      }
      const a=ward(P,v,lord)
      if(a)return {action:a,step:'ward'}
    }
  })
}

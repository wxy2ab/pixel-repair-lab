// Browser-safe. Only pre-decision public state and two isolated proposals.
import {look} from './mistvale-evolution-inlet-grid-view.mjs'
import {inspect} from './mistvale-evolution-inlet-pivot-view.mjs'
import {draft,dot} from './mistvale-evolution-inlet-pivot-policy.mjs'
import {routes,preview} from './mistvale-evolution-inlet-supply-view.mjs'

const yes=Number
const clamp=x=>Math.max(-2,Math.min(2,x))
function purchase(q,s,x){
  const m=q.metrics
  const needGuard=yes(!s.walls||s.shelteredBack<x.ranged/3)
  const needHeal=yes(s.walls&&!s.restoredWall)
  const scarce=yes(x.actions===1)
  return [m.failed,m.bodies,m.clear,m.traded,m.left/3,m.used/2,m.free/3,m.cost/24,
    m.paid/20,(m.cash-10)/12,(m.liquid-70)/50,m.guards,m.medics,m.shots,m.hp/60,
    m.screened/3,m.sustained/2,m.speed/10,m.healing/8,m.power/40,
    yes(m.bodies===0),yes(m.cash<9),yes(m.left===0),yes(m.free===0),
    yes(m.bodies===0&&m.used>0),m.bodies*scarce,m.guards*needGuard,m.medics*needHeal,
    m.shots*yes(!s.far),m.bodies*yes(x.visible>0),m.cost*yes(m.cash<9)/20]
}
export function vector(t,mode){
  const {rule,race,invest,enlist,offers}=t,{x,stats:s}=enlist
  const single=yes(x.actions===1),leaders=yes(rule==='leaders')
  const fields=[1,leaders,single,leaders*single,x.players-3,leaders*(x.players-3),x.city,x.full,
    (x.size-43)/10,x.rich-2,x.actions/4,x.first,x.capital-2,x.team/10,(x.team-invest.team)/5,
    (x.cash-invest.cash)/35,(x.gold-20)/12,x.income/10,x.visible/4,x.ranged/5,x.heal/8,
    s.walls/3,s.medics/2,s.powerNow/180,s.market,s.academy,s.far/5,s.quick/5,x.free/3,
    ...Array.from({length:6},(_,i)=>yes(race===i))]
  const context=mode==='full'?draft(rule,race,invest,enlist):fields
  if(mode==='context')return context.map(clamp)
  const [a,b]=routes.map(k=>purchase(offers[k],s,x))
  const contrasts=[0,1,7,9,11,12,13,14,15,16,17,18,19,20,21,22,24].flatMap(j=>
    [(a[j]-b[j])*(leaders-.5),(a[j]-b[j])*(x.players-3)*.5])
  const v=[...context,...a,...b,...contrasts]
  if(!v.every(Number.isFinite))throw Error('Invalid public supply features')
  return v.map(clamp)
}
export function choose(model,t){
  if(!model||!t.invest||!t.enlist||!t.offers)return 'base'
  const x=vector(t,model.mode)
  let best='base',score=model.margin
  for(const [j,k] of routes.entries()){
    if(t.offers[k].metrics.failed)continue
    const y=dot(model.head[j],x)
    if(y>score){best=k;score=y}
  }
  return best
}
export function launch(M,ctx,base,record,make,model){
  let invest,settled=false,driver=base
  return v=>{
    if(v.round===1&&!invest)invest=look(M,v,'invest')
    if(v.round>=5&&!settled){
      settled=true
      if(v.round===5&&invest&&model){
        const enlist=inspect(M,v),offers=enlist?preview(M,v):null
        const {victory:rule,race}=v.config
        const arm=choose(model,{rule,race,invest,enlist,offers})
        record({stage:'supply',round:5,arm,offers})
        if(arm!=='base')driver=make(arm)(M,ctx,base,record)
      }
    }
    return driver(v)
  }
}

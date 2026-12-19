// Browser-safe. No map identifiers, replay, future attack labels or logs.
import {look} from './mistvale-evolution-inlet-grid-view.mjs'
import {inspect} from './mistvale-evolution-inlet-pivot-view.mjs'
import {dot} from './mistvale-evolution-inlet-pivot-policy.mjs'
import {preview,routes} from './mistvale-evolution-inlet-supply-view.mjs'
import {vector} from './mistvale-evolution-inlet-supply-policy.mjs'
import {corridor} from './mistvale-evolution-inlet-avenue-view.mjs'
import {disposition} from './mistvale-evolution-inlet-avenue-intent.mjs'

const cap=x=>Math.max(-2,Math.min(2,x))
const bounded=v=>{
  if(!v.every(Number.isFinite))throw Error('Invalid approach inputs')
  return v.map(cap)
}
export function timing(t){
  const {avenue:a,intent:d,enlist:{x}}=t
  return bounded([1,x.full,x.fog,x.players-3,+(t.rule==='leaders'),x.size/30,
    d.out/4,d.behind/5,d.farthest/8,d.enemyOut/6,d.closing/8,d.raiders/4,
    d.remote/12,d.front/10,d.danger/2,+(d.danger<=1),+(d.danger<=2),
    +(d.danger<=3),+(d.danger<=4),+(d.front<7),+(d.front<12),+(d.front<17),
    a.found,a.known,a.eta/3,a.lead,a.confirmed,a.guessed,a.pressure,
    a.hostile/4,a.visible/10,a.lord/5,a.ours/100,a.theirs/100,a.choke/2,
    a.found*+(a.eta<2),a.found*+(a.eta<3),x.approach/4,x.gap/20])
}
export function risk(model,t){
  return Math.max(0,Math.min(1,dot(model,timing(t))))
}
export function spatial(t){
  const a=t.avenue
  return bounded([...timing(t).slice(1),a.screen/5,a.heal/5,a.shot/5,a.fast/5,
    a.walls/3,a.supports/3,a.exposed,a.unhealed,a.backed,a.vulnerable,
    a.advantage,a.cover/50,a.enemyCover/50,(a.ours-a.theirs)/60,
    (a.screen-a.shot)/3,(a.screen-a.lord)/3,(a.heal-a.screen)/3])
}
export function features(t,mode,p){
  const q=vector(t,'quote')
  if(mode==='quote')return q
  const a=t.avenue
  if(mode==='terrain')return [...q,...spatial(t)]
  if(mode!=='intent')throw Error('Unknown procurement model')
  const urgency=Math.min(1,p*3)
  const need=[a.exposed+a.vulnerable,a.unhealed,a.backed,a.pressure-1,
    a.advantage,(a.ours-a.theirs)/100,a.known,a.eta/5]
  const terms=routes.flatMap(k=>{
    const m=t.offers[k].metrics
    return [m.bodies,m.guards,m.shots,m.medics,m.power/40,m.cost/20,
      +(m.cash<10),+(m.left===0),m.guards*(a.exposed+a.vulnerable),
      m.medics*a.unhealed,m.shots*a.backed]
  })
  return bounded([...q,urgency,...need.map(v=>v*urgency),...terms.map(v=>v*urgency)])
}
export function choose(heads,t,key){
  if(key==='base'||!t.enlist||!t.offers||!t.invest)return 'base'
  const h=heads[key]
  const v=features(t,h.mode,risk(heads.timing,t))
  let arm='base',score=h.margin
  for(const [j,k] of routes.entries()){
    if(t.offers[k].metrics.failed)continue
    const y=dot(h.head[j],v)
    if(y>score){arm=k;score=y}
  }
  return arm
}
export function launch(M,ctx,base,record,make,model){
  let invest,settled=false,driver=base
  return v=>{
    if(v.round===1&&!invest)invest=look(M,v,'invest')
    if(v.round>=5&&!settled){
      settled=true
      if(v.round===5&&invest&&model&&model.key!=='base'){
        const enlist=inspect(M,v)
        if(enlist){
          const offers=preview(M,v),{victory:rule,race}=v.config
          const {summary:avenue}=corridor(M,v),intent=disposition(M,v)
          const state={rule,race,invest,enlist,offers,avenue,intent}
          const arm=choose(model.heads,state,model.key)
          record({stage:'avenue',round:5,arm,chance:risk(model.heads.timing,state),avenue,intent})
          if(arm!=='base')driver=make(arm)(M,ctx,base,record)
        }
      }
    }
    return driver(v)
  }
}

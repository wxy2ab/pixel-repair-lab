import {arms,response} from './mistvale-evolution-inlet-outlook-rush.mjs'
import {scan} from './mistvale-evolution-inlet-outlook-view.mjs'
import {advice} from './mistvale-evolution-inlet-outlook-signal.mjs'
import {dot} from './mistvale-evolution-inlet-pivot-policy.mjs'

export function frame(x){
  const values=[1,x.war,+(x.limited===1),x.full,x.secondSeat,
    x.large,x.wind/2,x.points/4,x.gem/4,x.close/4,x.own/8,x.unattended,
    x.shelter/3,x.holes/5,x.unseen,x.enemyLeader,x.us1/3,x.us3/5,x.usStep/3,
    x.them1/3,x.them3/5,x.themStep/3,(x.usAdvance-x.themAdvance)/5,
    +(x.us3>=3&&x.wind>=2),+(x.them3>=3&&x.close<=2)]
  if(!values.every(Number.isFinite))throw Error('Invalid public intervention inputs')
  return values.map(t=>Math.max(-2,Math.min(2,t)))
}
export function decide(head,x){
  if(!x||head.pause)return 'base'
  const v=frame(x)
  let best='base',gain=head.margin
  for(const [j,k] of arms.entries()){
    if(head.evidence[j]<2)continue
    const y=dot(head.weights[j],v)
    if(y>gain){best=k;gain=y}
  }
  return best
}
// Only the first alert decides the policy. The selected response rechecks
// risk on every later turn. The baseline prefix has no extra interventions.
export function launch(models){
  return (M,ctx,base,record)=>{
    let held
    return v=>{
      if(held)return held(v)
      const x=scan(M,v)
      if(!x||!advice(models.hazard,x).alert)return base(v)
      const arm=decide(models.player,x)
      record({stage:'choice',round:v.round,arm})
      held=arm==='base'?base:response(models.hazard,arm)(M,ctx,base,record)
      return held(v)
    }
  }
}

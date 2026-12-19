import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {hold} from './mistvale-evolution-inlet-ground-hold.mjs'
import {prepare,intercept} from './mistvale-evolution-inlet-ground-intercept-policy.mjs'

// At least two potential hitters, even when their positions prevent a
// shared order. A neighbouring unit outside striking range does not count.
export function ready(P,v){
  const proposal=prepare(P,v,'focus')
  return Boolean(proposal&&proposal.rows.length>=2)
}
export function team(q){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M)),defend=hold(q)(M,ctx,base,record)
    let strike
    return v=>{
      if(!strike&&v.round>q.until&&ready(P,v)){
        strike=intercept({q,at:v.round,mode:'focus'})(M,ctx,base,record)
      }
      return strike?strike(v):defend(v)
    }
  }
}

// Single change to the original handoff: the first available promotion
// has priority. Do not also level a hero, bond, move or change the budget.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {harbor,confirmed,eligible} from './mistvale-evolution-inlet-harbor-policy.mjs'

export function firstPromotion(P,s){
  const u=s.units.find(t=>!t.side&&t.hp>0&&t.type!=='leader'&&P.promotable(t))
  return u&&{kind:'promote',id:u.id,branch:1}
}
export function promotion(M,ctx,base,record,player){
  const P=masked(visible(M)),original=harbor(M,ctx,base,record,player)
  let watch,taken=false
  return live=>{
    const turn=original(live)
    return {next(v=live){
      if(watch){
        const s=P.v4Visible(v),target=watch
        watch=null
        if(confirmed(P,s,target)){
          taken=true
          record({stage:'promotion-start',round:v.round,side:target.side})
          const action=firstPromotion(P,s)
          if(action){
            ctx.notify({stage:'harbor-priority',action,round:v.round,why:'promote'})
            return action
          }
        }
      }
      const a=turn.next(v)
      if(!taken&&a.kind==='attack'&&eligible(P,v)){
        const t=P.v4Visible(v).units.find(t=>t.id===a.target&&t.side&&t.type==='leader'&&t.hp>0)
        if(t)watch={id:t.id,side:t.side,x:t.x,y:t.y,z:t.z}
      }
      return a
    }}
  }
}

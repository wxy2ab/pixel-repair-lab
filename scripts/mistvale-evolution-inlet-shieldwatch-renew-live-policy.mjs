// Maintain a previously occupied screen without freezing the formation.
// Recheck every own turn. A fresh matching approach can extend an assignment.
import {station as strict,possible,alarm} from './mistvale-evolution-inlet-shieldwatch-strict-policy.mjs'
import {assigned} from './mistvale-evolution-inlet-shieldwatch-station-policy.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {order} from './mistvale-evolution-cairn-shelter.mjs'

export const methods=['renew']
export function renew(P,b,post,foreseen){
  const {s,lord,friends}=b
  if(!post||s.round<=post.round||s.round>13)return
  const u=friends.find(t=>t.id===post.id&&t.hp>0&&!t.acted&&t.mp)
  if(!u||P.distance(u,lord)!==1||P.distance(u,post.action)!==0)return
  const valid=p=>P.canScreen({...p,z:0},lord,u)&&(!s.fog||P.explored(s,p))
  const current=foreseen.filter(valid)
  const retained=post.protected.filter(valid)
  if(current.length||s.round<=post.round+2&&retained.length)return {id:u.id,current:current.length,retained:retained.length}
}
export function station(M,ctx,base,record,player){
  const P=masked(visible(M))
  let post,closed=false
  const defend=strict(M,ctx,base,t=>{
    if(t.stage==='candidate-screen')post=t
    if(t.stage==='decision'){closed=true;post=null}
    record(t)
  },player)
  return live=>{
    const b=post&&!closed&&situation(P,live)
    let duty
    if(b){
      const forecast=order(P,b,player.risk)
      const reason=alarm(forecast)
      // Retain the prior likely line for one quiet turn; release it
      // immediately if the pair separates or a hostile path is no longer known.
      if(reason||live.round===post.round+1)duty=renew(P,b,post,possible(P,b,forecast))
      if(duty)record({stage:'renew',round:live.round,...duty,assigned:post.round,reason})
    }
    const turn=defend(assigned(live,duty?.id))
    return {next(v=live){
      const a=turn.next(assigned(v,duty?.id))
      if(duty){
        if(!closed&&a.kind==='move'&&a.id===duty.id)throw Error('Renewal ignored')
        const refill=a.kind==='use'&&(a.item==='tailwind'||a.id===duty.id&&['elixir','hourglass'].includes(a.item))
        if(closed||refill||a.kind==='end'){
          record({stage:'renew-end',id:duty.id,round:v.round,why:closed?'first-kill':refill?'refill':'end'})
          duty=null
        }
      }
      return a
    }}
  }
}

import {push,allowed} from './mistvale-evolution-fork-push.mjs'
import {hero} from './mistvale-evolution-fork-hero.mjs'
import {formation} from './mistvale-evolution-fork-formation.mjs'
import {state} from './mistvale-evolution-fork-points.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'

// One observation of each eligible family per game, at most one edit.
// Persist only the gates across turns. An unfinished order group expires
// with its turn, just like the queue owned by the underlying controller.
export function actionTurn(M,previous,v,model,choose){
  const {round,chapter,seat}=v,{memory}=model
  let seen=memory.observeLive
  if(!seen||seen.chapter!==chapter||seen.round>round){
    seen=memory.observeLive={chapter,advance:false,purchase:false,accepted:false}
  }
  const start=live=>adaptiveDriver(M,previous,live,model,()=>0)
  let current=start(v),orders,cursor=0
  function inspect(live,original,first){
    if(round<5||seen.accepted||seen.advance&&seen.purchase)return
    if(!live.units.some(u=>!u.side&&u.type==='leader'))return
    function offer(kind,options,features){
      seen[kind]=true
      const point={kind,round,original,context:state(M,live),features,options}
      const arm=choose(point,live)
      if(arm==null)return
      if(typeof arm!=='string'||!Object.hasOwn(options,arm))throw Error('Unavailable action arm')
      seen.accepted=true
      orders=options[arm]
      current=null
    }
    if(first&&!seen.advance){
      const plan=push(M,live)
      if(plan){
        const trio=plan.orders.map(t=>t.action)
        offer('advance',{duo:trio.slice(0,2),trio},plan)
      }
    }
    if(!seen.accepted&&!seen.purchase&&original.kind==='recruit'){
      const hire=hero(M,M.v4Visible(live),original)
      if(!hire)return
      const other=formation(M,live,original)
      const options={hero:[hire.action]},features={hero:hire.features}
      if(other){
        options.formation=[other.action]
        features.formation=other.features
      }
      offer('purchase',options,features)
    }
  }
  return {next(live=v){
    if(live.phase!=='playing'||live.side||live.round!==round||live.chapter!==chapter||live.seat!==seat)return null
    if(!seen.accepted){
      // Consume the original command exactly once, even when replacing it.
      const original=current.next(live)
      if(!original)return original
      const first=seen.round!==round
      seen.round=round
      inspect(live,original,first)
      if(!orders)return original
    }
    if(orders&&cursor<orders.length){
      const a=orders[cursor]
      if(a.kind!=='move'||allowed(M,live,a)){cursor++;return a}
      orders=null
    }
    // Never ask a stale plan to spend a balance or a movement allowance
    // that changed during the edit. Restart once, on the next live view.
    current??=start(live)
    return current.next(live)
  }}
}

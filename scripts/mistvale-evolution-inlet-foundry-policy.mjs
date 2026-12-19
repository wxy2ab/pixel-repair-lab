// Only live, own-side observations. A player completing the hall one turn
// later gets the same option one turn later. Never spend to enable a swap.
import {grow,routes} from './mistvale-evolution-tideline-growth.mjs'

export const routesAfterHall=['hall','quarry']
export function investment(prior,round,built,upgraded,arm,caravanOrder){
  if(prior?.kind!=='economy')return
  if(caravanOrder&&round===built+1&&prior.op==='capital'&&prior.type==='citadel')return 'hall'
  if(arm==='quarry'&&round===upgraded+1&&['capital','build','upgrade'].includes(prior.op))return 'quarry'
}
export function snapshot(M,s){
  const {gold}=s
  return {gold:gold[0],funds:M.v11Orders.funds(s),stock:{...M.ecoStock(s,0)},
    production:{...M.economy.production(s,0)},income:M.income(s,0)}
}
export function offer(M,s,prior,target){
  const E=M.economy
  const action=target==='hall'?{kind:'economy',op:'upgrade',type:'hall',index:E.plotIndex(s,'hall'),branch:1}
    :{kind:'economy',op:'build',type:'quarry'}
  const cost=E.quote(s,prior)?.cost??null,alternative=E.quote(s,action)?.cost??null
  return {prior,target,cost,alternative,action,changed:!!cost&&!!alternative&&prior.type!==target}
}
export function foundry(M,ctx,base,record,arm){
  if(!routesAfterHall.includes(arm))throw new Error('Unsupported plan')
  let notice,built=-10,upgraded=-10,first=false,second=false
  const start=grow(M,{...ctx,notify:e=>{notice=e}},base,record,routes.caravan)
  return live=>{
    const turn=start(live),round=live.round
    if(round>=5&&round<=12)record({stage:'opening',round,...snapshot(M,M.v4Visible(live))})
    return {next(v=live){
      notice=null
      const prior=turn.next(v)
      if(prior?.kind==='economy'&&prior.op==='build'&&prior.type==='hall')built=round
      const target=investment(prior,round,built,upgraded,arm,notice?.stage==='growth')
      let action=prior
      if(target&&!(target==='hall'?first:second)){
        if(target==='hall')first=true
        else second=true
        const s=M.v4Visible(v),bid=offer(M,s,prior,target)
        record({stage:'offer',round,...bid,...snapshot(M,s)})
        if(bid.changed){
          action=bid.action
          if(target==='hall')upgraded=round
          notice={stage:'investment',round,action,why:target}
        }
      }
      if(notice)ctx.notify(notice)
      if(round>=5&&round<=12&&['economy','hireHero','recruit','bond'].includes(action?.kind)){
        const s=M.v4Visible(v)
        record({stage:'ledger',round,action,...snapshot(M,s)})
      }
      return action
    }}
  }
}

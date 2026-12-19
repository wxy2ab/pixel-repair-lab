import {grow,routes} from './mistvale-evolution-tideline-growth.mjs'
import {snapshot,offer} from './mistvale-evolution-inlet-foundry-policy.mjs'

export const sequence={hallFirst:['hall','quarry'],quarryFirst:['quarry','hall']}
export function slot(prior,round,built,route,attempts,activated){
  const age=round-built
  if(age!==1&&age!==2||attempts.has(round)||age===2&&!activated)return
  if(prior?.kind!=='economy'||!['capital','upgrade','build','buy'].includes(prior.op))return
  return route[age-1]
}
export function mason(M,ctx,base,record,arm){
  if(!Object.hasOwn(sequence,arm))throw new Error('Unknown building order')
  let built=-10,activated=false,notice
  const attempts=new Set()
  const begin=grow(M,{...ctx,notify:e=>{notice=e}},base,record,routes.caravan)
  return live=>{
    const {round}=live,turn=begin(live)
    if(round>=5&&round<=12)record({stage:'opening',round,...snapshot(M,M.v4Visible(live))})
    return {next(v=live){
      notice=null
      const prior=turn.next(v)
      if(prior?.kind==='economy'&&prior.op==='build'&&prior.type==='hall')built=round
      const target=slot(prior,round,built,sequence[arm],attempts,activated)
      let action=prior
      if(target){
        attempts.add(round)
        const s=M.v4Visible(v),bid=offer(M,s,prior,target)
        const already=prior.type===target&&prior.op===(target==='hall'?'upgrade':'build')
        const changed=bid.changed&&!already
        if(round===built+1)activated=changed||already
        record({stage:'offer',round,built,...bid,changed,already,...snapshot(M,s)})
        if(changed){
          action=bid.action
          notice={stage:'investment',round,action,why:target}
        }
      }
      if(notice)ctx.notify(notice)
      if(round>=5&&round<=12&&['economy','hireHero','recruit','bond'].includes(action?.kind))
        record({stage:'ledger',round,action,...snapshot(M,M.v4Visible(v))})
      return action
    }}
  }
}

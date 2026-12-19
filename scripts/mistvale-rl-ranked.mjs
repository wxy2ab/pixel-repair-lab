// Replace only candidate selection. Keep the public input, per-seat
// history, class counts, grouping rule and policy parameters unchanged.
import {menu,newTurn,record,random,sample,encode} from './mistvale-rl-menu.mjs'
import {groupedInfer} from './mistvale-rl-group.mjs'
import {observe} from './mistvale-rl-observe.mjs'
import {shortlist} from './mistvale-rl-rank.mjs'

export function rankedPlayer(M,net,{seed=1,cap=48,onDecision,onLimit,selector}){
  const history={},draw=random(seed^0xbde1a5)
  let hidden
  return initial=>{
    const turn=newTurn(initial)
    return {next(v=initial){
      const raw=menu(M,v,turn)
      if(raw.length===1){
        if(turn.n>=turn.limit)onLimit?.(v.round)
        return raw[0]
      }
      const base=sample(raw,draw,cap)
      const o=observe(M,v)
      const options=raw.length<=cap?base:shortlist(raw,encode(M,v,o,turn,raw,{}).features,base,selector)
      const input=encode(M,v,o,turn,options,history)
      const y=groupedInfer(net,input,hidden,options)
      const a=options[y.chosen]
      onDecision?.({input,options,raw:raw.length,round:v.round,seat:v.seat,previous:hidden,...y})
      hidden=y.h
      record(turn,a)
      return a
    }}
  }
}

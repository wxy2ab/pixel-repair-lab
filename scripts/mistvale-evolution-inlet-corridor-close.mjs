// End-of-turn defence. Never displace a proposed attack, purchase or
// order. Refresh the formation after each move and only use unspent MP.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {station,relocate} from './mistvale-evolution-inlet-advance-screen.mjs'

export const modes=['ward','ring','escort','roam']
export function ward(M,v,lord){
  const pool=v.commands?.[v.side]
  if(!pool||pool.used||pool.points<M.commandTypes.ward.cost)return
  if(M.recipients(v,lord.id,'ward').some(u=>u.id===lord.id))
    return {kind:'order',order:'ward',id:lord.id}
}
export function finish(M,v,mode,state){
  const b=situation(M,v)
  if(!b)return
  const {lord}=b
  if(!state.held.size){
    state.held.add(lord.id)
    if(mode==='roam'){
      const choice=relocate(M,b)
      if(choice)return {action:choice.action,step:'evade'}
    }
  }
  if(mode!=='ward')while(state.held.size<7){
    const e=station(M,b,state.held)
    if(!e)break
    state.held.add(e.id)
    if(e.action)return {action:e.action,step:'cover'}
  }
  if(mode!=='ring'){
    const action=ward(M,v,lord)
    if(action)return {action,step:'ward'}
  }
}
export function intercept(M,ctx,base,record,decide){
  const P=masked(visible(M))
  return view=>{
    const turn=base(view),state={held:new Set()}
    let end,done=false
    return {next(v=view){
      if(!end){
        const a=turn.next(v)
        if(a.kind!=='end')return a
        end=a
      }
      if(!done){
        const t=decide(P,v,state,record)
        if(t){
          ctx.notify({stage:'closing',round:v.round,...t})
          return t.action
        }
        done=true
      }
      return end
    }}
  }
}
export function shield(mode){
  if(!modes.includes(mode))throw Error('Unknown formation')
  return (M,ctx,base,record)=>intercept(M,ctx,base,record,(P,v,state)=>{
    if(v.round>=7&&v.round<=11)return finish(P,v,mode,state)
  })
}

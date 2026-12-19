// Decide whether to stop at the current real proposal. A rejected action
// leaves the parent turn object intact, including all its queued moves.
import {value,live} from './mistvale-evolution-inlet-selfplay-policy.mjs'
import {opportunity,choose,width} from './mistvale-evolution-inlet-rung-policy.mjs'
import {decide} from './mistvale-evolution-inlet-watchtower-policy.mjs'
export const size=width+7
export function vector(v,level){
  if(v.length!==width||![0,1,2].includes(level))throw Error('Invalid decision point')
  return v.concat([+(level===0),+(level===1),+(level===2),
    level*v[18]/2,level*v[19]/2,level*v[31]/2,level*v[32]/2])
}
export function accept(stop,x){
  return value(stop.weights,x)>stop.threshold
}
export function guarded(build,model){
  return (M,ctx,base,record)=>{
    const pending=[],start=build(M,{...ctx,notify:x=>pending.push(x)},base,record)
    let prev=null,level=1,stopped=false
    return initial=>{
      let turn=start(initial)
      return {next(v=initial){
        turn??=base(v)
        const a=turn.next(v)
        if(!stopped&&a?.kind==='attack'&&level<=2){
          const stage=!prev&&v.round<=21?0:level
          let pick
          if(stage===0){
            const e=decide(M,v,a),k=e&&live(model,v.config,e)
            if(k)pick=opportunity(M,v,a,null,0).options.find(t=>t.k===k)
          }else{
            const e=opportunity(M,v,a,prev,stage)
            if(e)pick=choose(model,e.options)
          }
          if(pick){
            const x=vector(pick.v,stage)
            if(accept(model.stop,x)){
              pending.length=0
              prev={k:pick.k,action:pick.action,round:v.round}
              ctx.notify({...prev,prior:a,stage:'rung',level:stage})
              if(stage)level++
              turn=null
              return prev.action
            }
            stopped=true
          }
        }
        for(const log of pending)ctx.notify(log)
        pending.length=0
        return a
      }}
    }
  }
}

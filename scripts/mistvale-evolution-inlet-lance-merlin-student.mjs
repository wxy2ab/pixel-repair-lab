// Browser policy. Commit to a maximum number of interventions at the
// first real proposal, without knowing how many more will be available.
import {prior} from './mistvale-evolution-inlet-lance-merlin-field.mjs'
import {offer} from './mistvale-evolution-inlet-lance-merlin-moves.mjs'
import {contexts} from './mistvale-evolution-inlet-lance-merlin-route.mjs'

export const caps=[1,2,3,4]
export function bins(c){
  return contexts(c).concat(['regime/'+c.n+'/'+c.goal,'end/'+(c.round>16),
    'handoff/'+(c.foes||c.guards?'cover':'push')+'/'+(c.n===2?'duel':'ffa'),
    'change/'+(c.cover>.15)+'/'+(c.push>.06),'reach/'+(c.far>4)+'/'+c.isolation])
}
export function choose(player,c){
  if(!c)return 0
  const keys=bins(c)
  let best=.006,pick=0
  for(const k of caps){
    const score=keys.reduce((n,key)=>{
      const t=player[key]?.[k]
      return t?n+(t.v-.36*Math.sqrt(t.flips))/(t.mass+6):n
    },0)/keys.length
    if(score>best){pick=k;best=score}
  }
  return pick
}

export function driver(build,policy){
  const {net,player}=policy
  return (M,ctx,base,record=()=>{})=>{
    let pending,last=0,previous=new Map(),chosen,used=0
    const send=(fn,e)=>pending?pending.push([fn,e]):fn(e)
    const notify=e=>ctx.notify(e)
    const original=build(M,{...ctx,notify:e=>send(notify,e)},base,e=>send(record,e))
    return initial=>{
      const old=initial.round===last+1?previous:new Map()
      previous=prior(M,initial);last=initial.round
      if(last<3||last>20||(chosen!==undefined&&used>=chosen))return original(initial)
      pending=[]
      const turn=original(initial)
      let changed=false,next
      return {next(v=initial){
        if(changed){
          next??=base(v)
          return next.next(v)
        }
        pending??=[]
        const a=turn.next(v),calls=pending
        pending=null
        const release=()=>{
          for(const [f,e] of calls)f(e)
          return a
        }
        if(chosen===0||a?.kind!=='move')return release()
        const p=offer(M,v,a,net,old)
        if(!p)return release()
        chosen??=choose(player,p.ctx)
        if(!chosen)return release()
        const branch=p.ctx.foes||p.ctx.guards>0?'cover':'push'
        const {action,y,q}=p[branch]
        changed=true;used++
        const e={stage:'merlin-student',round:v.round,arm:chosen,branch,ctx:p.ctx,
          proposed:a,original:p.original,predicted:y,difference:q}
        record(e)
        notify({...e,action})
        return action
      }}
    }
  }
}

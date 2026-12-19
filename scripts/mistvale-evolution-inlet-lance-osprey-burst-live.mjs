import {frame,sketch,measure} from './mistvale-evolution-inlet-lance-osprey-field.mjs'
import {alert} from './mistvale-evolution-inlet-lance-osprey-burst.mjs'
import {supply} from './mistvale-evolution-inlet-lance-osprey-supply.mjs'
export const modes=['vigor','mist']
export function risk(M,v,net){
  if(v.round<2)return null
  const f=frame(M,v)
  if(!f)return null
  const a=sketch(f)
  if(a.rivals.length)return null
  const {x}=measure(f,f.s,a)
  return alert(net,{r:v.round,k:v.seat,x,free:+(!f.lord.acted&&f.lord.mp>0)})
}
export function offer(M,v,net,mode){
  const probability=risk(M,v,net)
  if(probability===null)return null
  const p=supply(M,v,mode)
  return p?{...p,probability}:null
}
// Once per game. Defer the original end notification together with its
// order, so observers see a 1:1 correspondence with actual command offsets.
export function driver(build,{mode,net},ask=offer){
  if(!modes.includes(mode))throw Error('Invalid preparation')
  return (M,ctx,base,record=()=>{})=>{
    let used=false,buffer
    const send=(fn,e)=>buffer&&e.stage!=='routing'?buffer.push([fn,e]):fn(e)
    const original=build(M,{...ctx,notify:e=>send(a=>ctx.notify(a),e)},base,e=>send(record,e))
    return initial=>{
      if(used||initial.round<2)return original(initial)
      buffer=[]
      const turn=original(initial)
      let plan,end,index=0
      function release(a){
        const calls=buffer
        buffer=null
        for(const [fn,e] of calls)fn(e)
        return a
      }
      return {next(v=initial){
        if(!plan){
          buffer??=[]
          const a=turn.next(v)
          if(a.kind!=='end')return release(a)
          plan=ask(M,v,net,mode)
          if(!plan)return release(a)
          used=true
          end=a
        }
        if(index===plan.actions.length)return release(end)
        const action=plan.actions[index]
        const e={stage:'osprey-supply',round:v.round,mode,type:plan.type,price:plan.price,
          probability:plan.probability,index:index++}
        record(e)
        ctx.notify({...e,action})
        return action
      }}
    }
  }
}

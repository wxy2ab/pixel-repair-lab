// Reassess after the inherited queue. An early warning is not a
// commitment to occupy a specific post for the remainder of the turn.
import {field} from './mistvale-evolution-vigil-field.mjs'
import {vigil} from './mistvale-evolution-vigil-policy.mjs'
import {remain} from './mistvale-evolution-vigil-hold.mjs'
import {cover} from './mistvale-evolution-vigil-directions.mjs'

export function angle(M,ctx){
  let opening=true,pending,post
  const base=vigil(M,{
    notify:event=>{pending=event},
    fallback:v=>post?remain(M,v,post,ctx.fallback):ctx.fallback(v)
  })
  return live=>{
    const {round,seat}=live
    post=null
    pending=null
    const driver=base(live)
    let end
    function emit(t){
      ctx.notify?.({...t,round,opening})
      opening=false
      return t.action
    }
    return {next(v=live){
      if(v.round!==round||v.seat!==seat||v.phase!=='playing'||v.side)return null
      if(end)return end
      const action=driver.next(v)
      if(pending){
        const e=pending
        pending=null
        if(e.stage==='escort'){
          const f=field(M,v),directed=f&&cover(M,v,f,'deployment')
          if(directed){
            // Reserve a post during immediate contact only. Let a
            // long-range screen continue its ordinary movement.
            if(f.x.near&&directed.protection.saved>=2)post={round,seat,id:directed.action.id}
            return emit({...e,...directed})
          }
        }
        return emit(e)
      }
      if(action?.kind!=='end')return action
      end=action
      const f=field(M,v)
      if(!f)return end
      const shift=cover(M,v,f,'final')
      if(!shift)return end
      return emit({stage:'escort',x:f.x,...shift})
    }}
  }
}

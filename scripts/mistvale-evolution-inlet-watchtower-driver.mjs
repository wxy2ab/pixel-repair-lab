// Policy wrapper for a single intervention. If an original order was
// announced, do not report it as executed when we replace it.
import {action,decide,styles} from './mistvale-evolution-inlet-watchtower-policy.mjs'
export function intervene(parent,choose,inspect=decide){
  return (M,ctx,base,record)=>{
    let used=false
    const pending=[],ordinary=parent(M,{...ctx,notify:e=>pending.push(e)},base,record)
    return live=>{
      let driver=ordinary(live)
      return {next(v=live){
        driver??=base(v)
        const a=driver.next(v)
        if(!used&&a?.kind==='attack'){
          const event=inspect(M,v,a)
          if(event){
            used=true
            const style=choose(event),replacement=styles.includes(style)?action(event,style):null
            if(replacement){
              pending.length=0
              ctx.notify({stage:'watchtower',why:style,round:v.round,action:replacement,event})
              // Invalidate only the remainder of the current turn's cached
              // moves. Replan against the real, already resolved strike.
              driver=null
              return replacement
            }
          }
        }
        for(const e of pending)ctx.notify(e)
        pending.length=0
        return a
      }}
    }
  }
}

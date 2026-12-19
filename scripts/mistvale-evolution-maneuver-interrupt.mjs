// Reconsider after movement reveals a local engagement. Keep existing
// orders and controller memory until there is a real tactical alternative.
import {staged,local} from './mistvale-evolution-maneuver-stage.mjs'
import {group,choose,plans} from './mistvale-evolution-maneuver-policy.mjs'
import {accepts,reserve} from './mistvale-evolution-pressure-hold.mjs'

export function interrupt(M,ctx,model,log=[]){
  const normal=staged(M,ctx,model,'both',log)
  let started=false
  return live=>{
    const {round}=live,opening=normal(live)
    if(started||round<4||round>30||live.side)return opening
    const initial=log.at(-1)?.round===round?log.at(-1):null
    if(initial?.contact){started=true;return opening}
    let last,driver=opening,switched=false,held=[]
    return {next(v=live){
      if(!switched&&last?.kind==='move'){
        const contact=local(M,v)
        if(contact){
          held=(initial?.commands??[]).filter(t=>t.stage==='deploy').map(t=>({round,id:t.action.id}))
          const planning=held.reduce((s,t)=>reserve(s,t),v)
          const team=group(M,planning,plans.volley)
          if(team&&choose(M,planning,team,plans.volley,undefined,new Set())&&local(M,planning)){
            const first=log.length
            driver=staged(M,ctx,model,'local',log)(planning)
            log[first].trigger={after:last,contact}
            switched=started=true
          }
        }
      }
      const view=switched?held.reduce((s,t)=>reserve(s,t),v):v
      last=driver.next(view)
      if(switched&&held.length&&!held.every(t=>accepts(M,v,last,t.id))){
        if(log.at(-1).commands.at(-1)?.action===last)throw Error('Unsafe interrupt')
        held=[]
        driver=ctx.fallback(v)
        last=driver.next(v)
      }
      return last
    }}
  }
}

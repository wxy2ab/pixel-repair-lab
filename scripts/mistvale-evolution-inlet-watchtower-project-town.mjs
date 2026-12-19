// Keep a second available town action for construction when a purchase
// just supplied the missing input. Requote against the actual updated view.
import {projectOrder,closeProject} from './mistvale-evolution-inlet-watchtower-project.mjs'

export function closeTown(build){
  return (M,ctx,base,record)=>{
    const run=closeProject(build,'finish')(M,ctx,base,record)
    return live=>{
      const driver=run(live)
      if(M.townLimits(live).actions===1||projectOrder(M,live)?.op!=='buy')return driver
      let purchased=false,first=true
      return {next(v=live){
        if(purchased){
          purchased=false
          const action=projectOrder(M,v)
          if(action?.op==='project'){
            ctx.notify({stage:'watchtower-project',round:v.round,action,mode:'finish',
              before:M.projectLevel(v,0),buildings:M.ecoCount(v,0)})
            return action
          }
        }
        const a=driver.next(v)
        purchased=first&&a?.kind==='economy'&&a.op==='buy'
        first=false
        return a
      }}
    }
  }
}

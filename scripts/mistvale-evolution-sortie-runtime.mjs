import {readFileSync} from 'node:fs'

// This function is also embedded verbatim in the standalone browser policy.
// The policy sees the live view and its own parameters only. The three-turn
// order is chosen once per game and does not require a search hook.
export function installSortie(M,choose,sortie){
  const previous=M.v1313Turn,carry=M.v1313Carry
  const local=new WeakMap(),frames=new WeakMap()
  M.v1313Carry=(before,after)=>{
    if(before!==after){
      if(after&&local.has(before))local.set(after,local.get(before))
      local.delete(before)
    }
    return carry?.(before,after)
  }
  M.v1313Turn=(s,model=M.v1313Model,search=true,running)=>{
    const params=model?.weights?.sortie
    if(!params)return previous(s,model,search,running)
    const wrap=driver=>running?Promise.resolve(driver):driver
    if(running&&!running()||s.side||s.phase!=='playing')return wrap(null)
    const {seat,chapter,round}=s
    const memory=model.memory??local.get(s)??{}
    if(!model.memory)local.set(s,memory)
    let scope=memory.sortieOnce
    if(!scope||scope.seat!==seat||scope.chapter!==chapter||round<scope.round)
      scope=memory.sortieOnce={seat,chapter}
    if(scope.round!==round){
      if(!scope.state){
        const mode=choose(s,params)
        if(mode!=null){
          if(mode!=='rally'&&mode!=='rush')throw Error('Invalid sortie choice')
          scope.start=round
          scope.state={mode,left:3}
        }
      }
      scope.round=round
    }
    const parent={...model,memory}
    if(!scope.state||round>=scope.start+3)return previous(s,parent,search,running)

    // Keep cursors and drivers outside cloneable policy memory. A browser
    // pause or a new view of this turn must not restart the order.
    let frame=frames.get(scope)
    if(frame?.round!==round){
      scope.state.left=scope.start+2-round
      frame={round,step:scope.finished===round?null:sortie(scope.state)}
      frames.set(scope,frame)
    }
    return wrap({next(live=s){
      if(running&&!running()||live.phase!=='playing'||live.side||live.seat!==seat||
        live.chapter!==chapter||live.round!==round||scope.round!==round||memory.sortieOnce!==scope)return null
      if(frame.step){
        const action=frame.step(live)
        if(action)return action
        frame.step=null
        scope.finished=round
      }
      // Like withOrders, create the original synchronous driver only after
      // the last sortie action. Browser cancellation is checked above.
      frame.driver??=previous(live,parent,search)
      return frame.driver?.next(live)??null
    }})
  }
}

// chooseSource is trusted application code, never text from a model file.
// Keep the original sortie and all of its private helpers in their own scope.
export function portableSortie(chooseSource){
  const source=readFileSync(new URL('./mistvale-evolution-sortie.mjs',import.meta.url),'utf8')
  const start=source.indexOf('const {distance:d}=M')
  const declaration='export function sortie(state)'
  if(start<0||!source.includes(declaration)||typeof chooseSource!=='string'||!chooseSource.trim())
    throw Error('Invalid sortie source')
  const body=source.slice(start).replace(declaration,'function sortie(state)')
  const code=`;(function(M){
    const sortie=(()=>{${body}
      return sortie
    })()
    const choose=(${chooseSource.trim().replace(/;$/,'')}
    )
    ;(${installSortie.toString()})(M,(live,params)=>choose(M,live,params),sortie)
  })(globalThis.MV);`
  if(/<\/script/i.test(code))throw Error('Invalid sortie script')
  return code
}

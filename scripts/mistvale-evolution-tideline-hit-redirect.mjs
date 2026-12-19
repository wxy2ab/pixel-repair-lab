// Immediate retargeting after a visible lord disappears in response to our
// own shot. A loss of contact is only a hint. Renewed sight overrides it.
import {strategy} from './mistvale-evolution-tideline-hit-policy.mjs'

export function track(M,initial,restart){
  const retired=new Set()
  let last,active=initial
  return live=>{
    let driver
    return {next(v=live){
      if(last){
        const view=M.v4Visible(v)
        if(!view.units.some(u=>u.id===last.id&&u.hp>0)){
          retired.add(last.side)
          active=restart(retired,v.round)
          driver=null
        }
        last=null
      }
      driver??=active(v)
      const action=driver.next(v)
      if(action.kind==='attack'){
        const enemy=M.v4Visible(v).units.find(u=>u.type==='leader'&&u.side&&u.id===action.target)
        if(enemy)last={id:enemy.id,side:enemy.side}
      }
      return action
    }}
  }
}

export function redirect(M,ctx,base,record,risk,q){
  const initial=strategy(M,ctx,base,record,risk,q)
  return track(M,initial,(retired,round)=>{
    record({stage:'redirect',round,retired:[...retired]})
    const proxy=Object.create(M,{v7Context:{value:s=>{
      const c=M.v7Context(s)
      return {...c,ranked:c.ranked.filter(t=>t.lord||!retired.has(t.side))}
    }}})
    // The surviving formation can spend any unused moves or supplies now.
    return strategy(proxy,ctx,base,record,risk,{...q,start:round,go:round,group:3,guard:'keep'})
  })
}

// Place defenders as before. On selected turns, let the ordinary attack
// controller spend the one command slot. If it leaves the slot unused,
// reconsider the original ward at the end on the actual public frame.
import {actor} from './mistvale-evolution-inlet-advance-cover.mjs'
import {scan} from './mistvale-evolution-inlet-outlook-view.mjs'

export function window(x){
  if(!x)return false
  const steps=1+x.wind
  return x.us1>=2||x.usStep<=steps+.5&&x.us3>=2||x.wind>=3&&x.us4>=2
}
export function delay(M,ctx,base,record,start,trigger){
  let pending
  const child={...ctx,notify:e=>{
    if(e.stage==='screen'&&e.step==='ward')pending=e
    else ctx.notify(e)
  }}
  const driver=start(M,child,base,record)
  return view=>{
    const turn=driver(view)
    let held,finished
    return {next(v=view){
      if(finished)return finished
      pending=null
      let a=turn.next(v)
      if(pending){
        const proposal=pending
        pending=null
        if(a!==proposal.action)throw Error('Ward event does not match proposal')
        if(!trigger(M,v)){ctx.notify(proposal);return a}
        held=proposal
        record({stage:'reserve',round:v.round,id:a.id})
        a=turn.next(v)
        if(pending)throw Error('Repeated reservation')
      }
      if(!held)return a
      if(a.kind==='order'){
        record({stage:'spend',round:v.round,order:a.order,id:a.id})
        held=null
      }else if(a.kind==='end'){
        const pool=v.commands?.[v.side],id=held.action.id
        if(pool&&!pool.used&&pool.points>=M.commandTypes.ward.cost&&
          v.units.some(u=>u.id===id&&!u.side&&u.hp>0)&&M.recipients(v,id,'ward').length){
          finished=a
          ctx.notify({...held,step:'last-ward'})
          return held.action
        }
      }
      return a
    }}
  }
}
export function reserve(arm,mode){
  const trigger=mode==='always'?()=>true:mode==='attack'?(M,v)=>window(scan(M,v)):
    mode==='tenth'?(_M,v)=>v.round===10:null
  if(!trigger)throw Error('Missing ward release rule')
  return (M,ctx,base,record)=>delay(M,ctx,base,record,actor(null,arm),trigger)
}

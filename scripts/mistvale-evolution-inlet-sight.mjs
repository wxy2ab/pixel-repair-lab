// Only the decision-side view is affected. The native engine, game.act,
// movement overlay, RNG and replay do not pass through this wrapper.
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'

export function coverSight(M,mask,onBlock){
  const {inReach,preview,targets}=M
  let frame=null
  function known(u,v,source){
    if(!frame||!u||!v||M.distance(u,v)<=1)return true
    const {live}=frame
    const rows=frame.rows??=publicField(M,live).tiles
    if(M.sight(live,u,v,rows))return true
    if(onBlock)onBlock({source,seat:live.seat,round:live.round,unit:u.id,target:v.id})
    return false
  }
  function within(view,call){
    if(!view.fog)return call()
    if(frame)throw Error('Nested sight boundary')
    frame={live:view}
    try{return call()}finally{frame=null}
  }
  function filter(s,id,other,source){
    return known(s.units.find(u=>u.id===id),s.units.find(u=>u.id===other),source)
  }
  M.inReach=function(s,u,v,...args){
    return inReach.call(this,s,u,v,...args)&&known(u,v,'inReach')
  }
  M.preview=function(s,id,target,...args){
    const forecast=preview.call(this,s,id,target,...args)
    return !frame||!forecast||filter(s,id,target,'preview')?forecast:null
  }
  M.targets=function(s,id,...args){
    const choices=targets.call(this,s,id,...args)
    return frame?choices.filter(target=>filter(s,id,target,'targets')):choices
  }
  return {wrap(start){
    return mask.wrap(live=>{
      const turn=within(live,()=>start(live))
      return {next(v=live){return within(v,()=>turn.next(v))}}
    })
  },close(){
    if(frame)throw Error('Active sight boundary')
    Object.assign(M,{inReach,preview,targets})
    mask.close()
  }}
}
export function protectedView(M,onBlock){
  return coverSight(M,observer(M),onBlock)
}

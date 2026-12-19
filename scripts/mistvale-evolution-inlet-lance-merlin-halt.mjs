// Ask at the next real turn boundary whether to keep changing moves.
// Only the most recent intervention and the previously fitted table are
// available. If stopped, the original Shoal closure retains its history.
import {driver} from './mistvale-evolution-inlet-lance-merlin-live.mjs'
export function position(e,k){
  const c=e.ctx,arm=e.branch
  return ['all','count/'+k,'size/'+c.n,'wave/'+c.n+'/'+k,'plan/'+arm+'/'+c.goal,
    'role/'+c.back+'/'+c.wall,'threat/'+Number(!!c.foes)+'/'+Number(c.fall>.18),
    'time/'+Number(c.round<=9),'touch/'+Number(c.fire3>.45)+'/'+Number(c.lost3>.45)]
}
export function advantage(table,keys){
  let total=0
  for(const [i,k] of keys.entries()){
    const t=table[k]
    if(t)total+=(i===0?.36:.64/(keys.length-1))*t.value/(t.n+6)
  }
  return total
}
export function active(s,n,goal){
  return advantage(s.gate,['all','n/'+n,goal,n+'/'+goal])>.003
}
export function more(s,e,k){
  return k<4&&advantage(s.stop,position(e,k))>=-.004
}
export function depth(s,events){
  let i=0
  for(const e of events)if(!more(s,e,++i))break
  return i
}
export function limitDriver(build,policy){
  const {net,cap,state}=policy
  if(![1,2,3,4,'dynamic','auto'].includes(cap))throw Error('Invalid stopping policy')
  return (M,ctx,base,record=()=>{})=>{
    let original,used=0,halted=false
    const once=(...args)=>{original=build(...args);return original}
    const trial=driver(once,{net,arm:'follow'})(M,ctx,base,event=>{
      record(event)
      if(event.stage!=='merlin')return
      used++
      halted=typeof cap==='number'?used>=cap:!more(state,event,used)
    })
    return v=>{
      if(!used&&cap==='auto'&&!active(state,v.config.sides,v.config.victory))halted=true
      return halted?original(v):trial(v)
    }
  }
}

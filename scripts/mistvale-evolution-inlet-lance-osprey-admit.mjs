// Permit a first try while an action family has no example of flipping a
// result either way. After the first win or loss, preserve the learned score.
import {driver as timed,active,arms} from './mistvale-evolution-inlet-lance-osprey-timing.mjs'
import {risk,modes} from './mistvale-evolution-inlet-lance-osprey-burst-live.mjs'
import {supply} from './mistvale-evolution-inlet-lance-osprey-supply.mjs'
import {pick,preparation} from './mistvale-evolution-inlet-lance-osprey-match.mjs'
export const families=['focus','escort','evade','cloak','vigor','veilmist','oakbalm']
export function explore(table,names=families){
  const t={...table}
  for(const k of names){
    const u=table[k]??{n:0,delta:0,flips:0}
    if(!u.flips&&!u.delta)t[k]={...u,delta:(u.n+4)*1e-8}
  }
  return t
}
export function driver(build,{net,table}){
  return (M,ctx,base,record)=>{
    let changed=false
    const seen=new Set()
    function first(phase){
      return (M,v)=>{
        if(changed||!active(v.round))return null
        const probability=risk(M,v,net)
        if(probability===null)return null
        const list=[]
        for(const mode of modes){
          const k=phase+'-'+mode
          if(seen.has(k))continue
          const q=supply(M,v,mode)
          if(!q)continue
          seen.add(k)
          const p={...q,probability}
          list.push({k,p,f:{...preparation(v.config.sides,v.config.victory,v.round,p),kind:k,phase}})
        }
        const t=pick(table,list)
        if(!t)return null
        changed=true
        return t.p
      }
    }
    const late=timed(build,{net,arm:arms[2]},first('late'))
    const early=timed(late,{net,arm:arms[0]},first('early'))
    const mark=e=>e.stage==='osprey-supply'?{...e,mode:['vigor','cloak'].includes(e.type)?'vigor':'mist'}:e
    return early(M,{...ctx,notify:e=>ctx.notify(mark(e))},base,e=>record?.(mark(e)))
  }
}

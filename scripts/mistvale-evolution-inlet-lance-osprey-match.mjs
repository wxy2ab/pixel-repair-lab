// A single decision-time gate for both sources. At most one accepted
// change per game. Only the first offer for each action family is eligible.
import {driver as direct} from './mistvale-evolution-inlet-lance-osprey-live.mjs'
import {propose} from './mistvale-evolution-inlet-lance-osprey-moves.mjs'
import {driver as guard,modes,risk} from './mistvale-evolution-inlet-lance-osprey-burst-live.mjs'
import {supply} from './mistvale-evolution-inlet-lance-osprey-supply.mjs'
export function detail(c,p){
  return {kind:p.kind,probability:c.risk,keep:c.keep,round:c.round,phase:c.phase,price:0,n:c.n,goal:c.goal}
}
export function preparation(n,goal,r,p){
  return {kind:p.type,probability:p.probability,keep:0,round:r,phase:'end',price:p.price,n,goal}
}
// Deliberately small table. Keep support local to an action family.
// In particular a retreat leaving a keep cannot penalize coordinated fire.
export function keys(f){
  return [f.kind,f.kind+'/size/'+f.n,f.kind+'/goal/'+f.goal,f.kind+'/stage/'+f.phase,
    f.kind+'/keep/'+f.keep,f.kind+'/hazard/'+Math.floor(4*f.probability),
    f.kind+'/time/'+Math.floor(f.round/6),f.kind+'/price/'+Math.floor(f.price/10)]
}
export function value(table,f){
  const group=keys(f)
  return group.reduce((s,k)=>{
    const row=table[k]
    return row?s+(row.delta-.25*Math.sqrt(row.flips))/(4+row.n):s
  },0)/group.length
}
export function pick(table,list){
  let best=0,result=null
  for(const t of list){
    const z=value(table,t.f)
    if(z>best){best=z;result=t}
  }
  return result
}
export function driver(build,{net,burst,table}){
  return (M,ctx,base,record)=>{
    let changed=false
    const seen=new Set()
    function offer(M,v,a){
      if(changed||seen.has('once'))return null
      const p=propose(M,v,a,net)
      if(!p?.initiative)return null
      seen.add('once')
      if(value(table,detail(p.ctx,p.initiative))<=0)return null
      changed=true
      return p
    }
    function protect(M,v){
      if(changed)return null
      const probability=risk(M,v,burst)
      if(probability===null)return null
      const list=[]
      for(const mode of modes){
        if(seen.has(mode))continue
        const p=supply(M,v,mode)
        if(!p)continue
        seen.add(mode)
        const q={...p,probability}
        list.push({f:preparation(v.config.sides,v.config.victory,v.round,q),q})
      }
      const chosen=pick(table,list)
      if(!chosen)return null
      changed=true
      return chosen.q
    }
    // Label the outer adapter by the actual treatment, including fallback items.
    const inner=direct(build,{arm:'once',net},offer)
    const run=guard(inner,{mode:'mist',net:burst},protect)
    const mark=e=>e.stage==='osprey-supply'?{...e,mode:['vigor','cloak'].includes(e.type)?'vigor':'mist'}:e
    return run(M,{...ctx,notify:e=>ctx.notify(mark(e))},base,e=>record?.(mark(e)))
  }
}

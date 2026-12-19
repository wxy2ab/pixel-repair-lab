// Train the search order only. Prior terminal labels and route novelty
// are allowed here, and never passed into the on-board command driver.
import {plans} from './mistvale-evolution-tideline-draft.mjs'
import {release} from './mistvale-evolution-tideline-gate.mjs'
import {grow,routes} from './mistvale-evolution-tideline-growth.mjs'

export const recruit=['guild','line']
export const dates=[5,6]
export const openings=dates.flatMap(start=>recruit.map(kind=>kind+'-'+start))
export const recovery=['caravan','foundry'].flatMap(build=>recruit.map(kind=>build+'-'+kind))
export function recipe(name){
  if(openings.includes(name)){
    const [kind,s]=name.split('-')
    return {kind,start:Number(s),end:Number(s)+3}
  }
  if(!recovery.includes(name))throw Error('Invalid rescue plan')
  const [build,kind]=name.split('-')
  return {kind,build,start:5,end:8}
}
export function driver(name){
  const {kind,build,start,end}=recipe(name)
  return (M,c,base,record)=>{
    const early=build?grow(M,c,base,record,{...routes[build],until:4}):base
    const late=release(M,c,base,record,{...plans[kind],until:end})
    return v=>{
      if(v.config.sides!==2||v.config.victory!=='leaders'||!v.config.townLimits?.actions)return base(v)
      if(v.round<start)return early(v)
      if(v.round>end)return base(v)
      return late(v)
    }
  }
}
export function context(y){
  if(y.losses<=2&&y.rounds<=11)return 'raid'
  return y.rounds<=15?'contact':'attrition'
}
export function order(credit,group,stage){
  const names=stage===1?openings:recovery
  function score(k){
    const a=credit[group+'/'+k],g=credit['all/'+k]
    const sum=field=>.7*(a?.[field]??0)+.3*(g?.[field]??0)
    const n=sum('n')
    return (sum('wins')+.12*sum('unique')+1)/(n+3)+.35/Math.sqrt(1+n)
  }
  return [...names].sort((a,b)=>score(b)-score(a))
}
export function learn(credit,group,results){
  // Repeated traces still label each arm. Share credit for identical
  // novel trajectories so execution order cannot favor an alias.
  const counts=Map.groupBy(results,t=>t.y.hash)
  for(const t of results){
    const w=t.novel?1/counts.get(t.y.hash).length:0
    for(const slot of [group,'all']){
      const b=credit[slot+'/'+t.arm]??={n:0,wins:0,unique:0}
      b.n++;b.wins+=w*Number(t.y.win);b.unique+=w
    }
  }
}
export function quality(results,menu){
  const hit=k=>results.find(t=>t.arm===k).y.win
  return {first:+hit(menu[0]),two:+menu.slice(0,2).some(hit),all:+menu.some(hit)}
}

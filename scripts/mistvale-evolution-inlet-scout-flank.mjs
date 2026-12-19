// Choose an opposing army before allocating the column. No player IDs or
// map identifiers are part of the plan. The baseline retains its full view.
import {factory} from './mistvale-evolution-inlet-scout-live.mjs'
import {player as defend} from './mistvale-evolution-inlet-refuge-policy.mjs'
export const variants=[
  ['pair',1],['marksman',1],['v3',1],['v5',1],['v1',1],['v4',1],
  ['pair',2],['marksman',2],['v3',2],['v5',2],
  ['pair',0,'escort'],['marksman',0,'travel'],['v5',0,'escort'],['v4',0,'travel'],
  ['pair',1,'travel'],['v5',1,'escort']
].map(([arm,rank,guard],i)=>({name:'wing'+i,arm,rank,guard:guard??null}))
export function opponents(c){
  const active=c.ranked.filter(t=>t.goal)
  return [...active.filter(t=>t.lord),...active.filter(t=>!t.lord)]
}
export function wing(spec){
  if(!spec||!Number.isInteger(spec.rank)||spec.rank<0||spec.rank>2)throw Error('Invalid opponent rank')
  return (M,ctx,base,record)=>{
    let selected=0
    const scoped=Object.create(M,{v7Context:{value:s=>{
      const c=M.v7Context(s),units=opponents(c)
      if(!selected){
        const t=units[spec.rank]
        if(!t)return {...c,ranked:[]}
        selected=t.side
      }
      return {...c,ranked:c.ranked.filter(t=>t.side===selected)}
    }}})
    const mark={...ctx,notify:e=>ctx.notify({...e,opponent:selected,variant:spec.name})}
    const fallback=spec.guard?defend(spec.guard)(M,ctx,base,record):base
    return factory(spec.arm)(scoped,mark,fallback,record)
  }
}

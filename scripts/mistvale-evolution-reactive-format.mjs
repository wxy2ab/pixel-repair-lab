// Split only conflicting menu families, using public rules known to every
// player before the opening. No seed, map identity or seat is available.
import {synthesize,dispatch} from './mistvale-evolution-reactive-union.mjs'
function context(kind,plans,fields){
  if(!fields?.length)return kind
  return kind+'/'+fields.map(k=>plans[0].x[k]).join('/')
}
export function shared(policy){
  const choose=dispatch(policy.classifier)
  return (kind,plans)=>choose(context(kind,plans,policy.split[kind]),plans)
}
export function resolve(paths){
  const split={}
  const attempt=()=>synthesize(paths.map(menus=>menus.map(m=>({
    ...m,kind:context(m.kind,m.plans,split[m.kind])
  }))))
  let classifier=attempt()
  if(classifier)return {classifier,split}
  const options=['sides','fog','city','limited']
  for(const menus of paths)for(const m of menus)if(m.choice)split[m.kind]=options
  classifier=attempt()
  if(!classifier)return null
  for(const kind of Object.keys(split).sort()){
    delete split[kind]
    const simple=attempt()
    if(simple){classifier=simple;continue}
    split[kind]=options
    for(const f of options.toReversed()){
      const before=split[kind]
      split[kind]=before.filter(k=>k!==f)
      const next=attempt()
      if(next)classifier=next
      else split[kind]=before
    }
  }
  return {classifier,split}
}

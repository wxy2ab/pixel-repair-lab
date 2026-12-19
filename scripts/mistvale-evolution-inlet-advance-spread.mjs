// Two retries should cover a second time window when there is too
// little evidence of distinct wins within the same window.
import {pairs,inputs} from './mistvale-evolution-inlet-advance-learn.mjs'
import {estimate} from './mistvale-evolution-inlet-advance-value.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
const late=k=>k.startsWith('later-')
export function schedule(model,t,history){
  const [a,b]=t.picks.order
  if(late(a)!==late(b))return [a,b]
  const alternatives=pairs.filter(([k,l])=>k===a&&late(l)!==late(a))
  const vector=inputs(t)
  const score=p=>estimate(model.weights[pairs.indexOf(p)],vector)
  const [,c]=alternatives.sort((p,q)=>score(q)-score(p))[0]
  const saved=new Set()
  for(const r of history){
    if(r.trigger?.kind!=='wave'||r.control.y.win!==t.control.y.win)continue
    const hit=k=>improves(r.control.y,r[k].y)
    if(!hit(a)&&!hit(c)&&hit(b))saved.add(r.i)
  }
  return [a,saved.size>=2?b:c]
}

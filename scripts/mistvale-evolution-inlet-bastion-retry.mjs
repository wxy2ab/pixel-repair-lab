// Offline only. The first call knows the original terminal metrics.
// The next call additionally sees exactly one attempted continuation.
// Outcomes of other branches of this seat must never enter either call.
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
export function profile(y){
  return [Number(y.win),Number(y.timeout),Math.min(3,y.rounds/15),Math.min(3,Math.log2(1+y.losses)/2),
    Math.min(3,y.actions/500)]
}
const dist=(a,b)=>a.reduce((s,z,j)=>s+Math.min(1,(z-b[j])**2),0)
function failure(base,y){
  return [...profile(y),Number(y.hash===base.hash),Number(y.rounds>base.rounds),Number(y.losses<base.losses)]
}
export function sample(arms,v,base,read){
  const labels=arms.map(k=>read(k))
  return {v,parent:profile(base),arms:labels.map(y=>({hit:improves(base,y),outcome:failure(base,y),
    cost:Math.min(3,y.actions/500),same:labels.map(a=>a.hash===y.hash)}))}
}
function weights(model,v,base){
  const parent=profile(base)
  if(!v.every(Number.isFinite)||!parent.every(Number.isFinite))throw Error('Missing retry observation')
  return model.map(row=>{
    if(row.v.length!==v.length)throw Error('Retry feature dimension changed')
    const d=dist(parent,row.parent),x=dist(v,row.v)
    return {row,w:(parent[0]===row.parent[0]?1:.04)*(.12+1/(1+.35*x+2*d))}
  })
}
// Keep the same coverage target for a precommitted ablation and the
// actual retry. Only historical examples where the opener failed count.
function next(history,arms,first,observation){
  let chosen,score=-Infinity
  for(const [j,k] of arms.entries()){
    if(first===j)continue
    let n=0,gain=0
    for(const {row,w} of history){
      const p=row.arms[first],a=row.arms[j]
      if(p.hit)continue
      const mass=w*(observation?(.1+4/(1+2*dist(p.outcome,observation))**2):1)
      gain+=mass*(Number(a.hit)-.06*Number(p.same[j]||a.outcome[5])-.02*a.cost)
      n+=mass
    }
    const z=gain/(n+.25)
    if(z>score){score=z;chosen=k}
  }
  return chosen
}
export function initial(model,arms,v,base){
  if(!model.length)return arms.slice(0,2)
  const history=weights(model,v,base)
  let best,high=-Infinity
  for(const [j,k] of arms.entries()){
    const other=next(history,arms,j),b=arms.indexOf(other)
    let n=0
    for(const {row,w} of history){
      const t=row.arms[j],u=row.arms[b]
      const value=+(t.hit||u.hit)+.16*t.hit-.04*t.outcome[5]-.02*(t.cost+(t.hit?0:u.cost))
      n+=value*w
    }
    if(n>high){high=n;best=[k,other]}
  }
  return best
}
export function retry(model,arms,v,base,first,y){
  const j=arms.indexOf(first)
  if(j<0)throw Error('Unknown first retry')
  if(improves(base,y))return null
  return next(weights(model,v,base),arms,j,failure(base,y))
}
export function execute(base,plan,read){
  const [first,later]=plan
  const y=read(first)
  const hit=improves(base,y)
  const next=hit?null:typeof later==='function'?later(first,y):later
  if(!hit&&(!next||first===next))throw Error('Missing distinct second retry')
  const z=next?read(next):null
  return {first,next,immediate:+hit,hit:+(hit||!!z&&improves(base,z)),cost:y.actions+(z?.actions??0),
    repeat:+(y.hash===base.hash||!!z&&(z.hash===base.hash||z.hash===y.hash))}
}
export function compare(model,arms,v,base,read,fixed,prior){
  const plan=initial(model,arms,v,base)
  const run=q=>execute(base,q,read)
  const adaptive=run([plan[0],(first,y)=>retry(model,arms,v,base,first,y)])
  return {adaptive,blind:run(plan),prior:run(prior),fixed:run(fixed)}
}
export function counts(rows){
  const n=rows.length
  const result={n,changed:0,gained:0,lost:0,ceiling:0}
  for(const name of ['adaptive','blind','prior','fixed']){
    const t={hits:0,first:0,second:0,tries:0,cost:0,repeats:0}
    for(const row of rows){
      const a=row[name]
      t.hits+=a.hit;t.first+=a.immediate;t.second+=a.hit-a.immediate
      t.tries+=1+Number(a.next!==null);t.cost+=a.cost;t.repeats+=a.repeat
    }
    result[name]=t
  }
  for(const {adaptive:a,blind:b,possible} of rows){
    result.changed+=+(a.next!==b.next)
    result.gained+=+(a.hit>b.hit);result.lost+=+(a.hit<b.hit);result.ceiling+=+possible
  }
  return result
}

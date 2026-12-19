// Pair maps, not individual seats or correlated branches, for uncertainty.
export const sum=(xs,f)=>xs.reduce((s,t)=>s+f(t),0)
const entries=(xs,fn)=>Object.fromEntries(xs.map(k=>[k,fn(k)]))
const hit=r=>+(r.best.length>0)
const round=n=>Math.round(n*1e5)/1e5
export function contrast(pairs){
  if(!pairs.length)return null
  let seed=891
  function draw(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return pairs[Math.floor(pairs.length*(seed/2**32))]
  }
  const d=Array.from({length:4000},()=>sum(pairs,draw)).sort((a,b)=>a-b)
  return {net:sum(pairs,x=>x),lo:d[99],hi:d[3900],better:pairs.filter(t=>t>0).length,worse:pairs.filter(t=>t<0).length}
}
export function summary(rows){
  if(!rows.length)return null
  const pair=f=>contrast([...Map.groupBy(rows,t=>t.i).values()].map(xs=>sum(xs,f)))
  const score=entries(['prior','4','6'],k=>{
    const err=t=>t.p[k]- +t.b.win
    return {brier:round(sum(rows,t=>err(t)**2)/rows.length),right:sum(rows,t=>+((t.p[k]>=.5)===t.b.win))}
  })
  const play=entries(Object.keys(rows[0].results),k=>{
    const y=t=>t.results[k]
    return {wins:sum(rows,t=>+y(t).win),gain:sum(rows,t=>+(!t.b.win&&y(t).win)),
      lost:sum(rows,t=>+(t.b.win&&!y(t).win)),timeouts:sum(rows,t=>+y(t).timeout),
      change:sum(rows,t=>+(t.b.hash!==y(t).hash)),delta:pair(t=>+y(t).win- +t.b.win)}
  })
  const metrics=entries(Object.keys(rows[0].runs),k=>{
    const run=t=>t.runs[k],gain=t=>hit(run(t)),diff=t=>gain(t)-hit(t.runs.split)
    return {hits:sum(rows,gain),rescued:sum(rows,t=>+!t.b.win*gain(t)),polished:sum(rows,t=>+t.b.win*gain(t)),
      again:sum(rows,t=>Math.max(0,run(t).best.length-1)),spent:sum(rows,t=>run(t).spent),
      prefix:sum(rows,t=>sum(run(t).log,a=>a.prefix)),attempts:sum(rows,t=>run(t).log.length),
      completed:sum(rows,t=>sum(run(t).log,a=>+(a.status!=='cap'))),
      vsSplit:pair(diff),rescueVsSplit:pair(t=>+!t.b.win*diff(t))}
  })
  return {n:rows.length,cap:2*sum(rows,t=>t.b.actions),score,play,search:metrics}
}

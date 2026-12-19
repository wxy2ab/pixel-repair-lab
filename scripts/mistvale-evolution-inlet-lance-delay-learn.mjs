// Paired action differences on an identical public prefix. The shared
// covariance receives one update per seat, not one per possible action.
import {menu,eligible,observe,vector,score,choose} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {better} from './mistvale-evolution-inlet-lance-market-learn.mjs'
const entries=(keys,f)=>Object.fromEntries(keys.map(k=>[k,f(k)]))
const dot=(w,x)=>w.reduce((s,t,i)=>s+t*x[i],0)
export const variants=['rules','open','late','change','roles','joint']
const columns={
  rules:[],open:['open'],late:['late'],change:['change'],roles:['role','change'],joint:['role','late','change']
}
const sum=(a,f)=>a.reduce((s,v)=>s+f(v),0)
export function scale(rows,name){
  const keys=[],mean=[],scale=[]
  for(const k of Object.keys(rows[0])){
    if(k.includes('/')&&!columns[name].includes(k.split('/')[0]))continue
    const m=sum(rows,v=>v[k])/rows.length
    const sigma=Math.sqrt(sum(rows,v=>(v[k]-m)**2)/rows.length)
    if(!Number.isFinite(sigma))throw Error('Bad training view')
    if(sigma<1e-7)continue
    keys.push(k);mean.push(m);scale.push(1/sigma)
  }
  return {keys,mean,scale}
}
function create(stats){
  const n=stats.keys.length+1,zeros=()=>Array(n).fill(0)
  const C=zeros().map((_,i)=>zeros().map((_,j)=>i===j?1/(i?12*n:100):0))
  return {stats,C,w:entries(menu,zeros),count:0}
}
export function init(views){
  const rows=views.filter(v=>v.now&&v.x).map(observe)
  if(!rows.length)throw Error('No common prefix')
  return {heads:entries(variants,k=>create(scale(rows,k))),pages:0,
    credit:entries(variants,()=>({wins:0,losses:0,timeouts:0,changes:0}))}
}
export const exportPolicy=({stats,w},margin=.025)=>({...stats,w:structuredClone(w),margin})
// Include the unchanged player as a fall-back when the observed utility
// fails to pay for reversals and newly timed-out seats.
export function select(credit,fallback='keep'){
  let best=0,name=fallback
  for(const [k,c] of Object.entries(credit)){
    const g=c.wins-c.losses-.22*c.timeouts-.25*Math.sqrt(c.wins+c.losses)
    if(g>best){best=g;name=k}
  }
  return name
}
export function credit(row,ref,y){
  row.changes++
  row.wins+=+(!ref.win&&y.win)
  row.losses+=+(ref.win&&!y.win)
  row.timeouts+=+y.timeout- +ref.timeout
}
export function advance(head,raw,labels,weight){
  const {C,w,stats}=head,x=vector(stats,raw)
  const d=C.map(row=>dot(row,x)),rate=weight/(1+weight*dot(x,d))
  for(const a of menu){
    const error=rate*(labels[a]-dot(w[a],x))
    for(let i=0;i<x.length;i++)w[a][i]+=error*d[i]
  }
  for(let i=0;i<x.length;i++)for(let j=0;j<x.length;j++)C[i][j]-=rate*d[i]*d[j]
  head.count+=weight
}
const advantage=(a,b)=>+a.win- +b.win-.18*(+a.timeout- +b.timeout)
  +.025*(a.win&&b.win?+better(b,a)- +better(a,b):0)
export function train(state,view,results,choices){
  if(!view.now||!view.x)return
  const raw=observe(view)
  // Even when Shoal chose an early building, all three *training* forks
  // share the R5 base prefix. Never use that view to change a built town.
  const labels=entries(menu,a=>sum(menu,b=>advantage(results[a],results[b]))/menu.length)
  for(const name of variants){
    if(choices&&eligible(view)&&choices[name]!==view.incumbent)
      credit(state.credit[name],results[view.incumbent],results[choices[name]])
    advance(state.heads[name],raw,labels,3/view.c.n)
  }
}
export function predict(state,view,leader=select(state.credit)){
  const {incumbent}=view,out={keep:incumbent}
  const raw=eligible(view)?observe(view):null
  for(const k of variants){
    const h=state.heads[k]
    out[k]=raw?choose(score({...h.stats,w:h.w},raw),incumbent,.025):incumbent
  }
  return {...out,auto:out[leader]}
}

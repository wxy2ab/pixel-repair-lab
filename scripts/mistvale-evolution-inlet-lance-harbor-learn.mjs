// Multi-output recursive ridge. The two conditional regressions for each
// parent learn different events: win after a loss, and loss after a win.
import {entries,dot,first,opening,deferred,estimate,prefer,timing} from './mistvale-evolution-inlet-lance-harbor-policy.mjs'
import {scale} from './mistvale-evolution-inlet-lance-delay-learn.mjs'
import {observe,vector,menu} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {better} from './mistvale-evolution-inlet-lance-market-learn.mjs'

export const modes=['direct','net','mix','guard']
export const options={keep:['keep','keep'],delay:['keep','direct'],rescue:['keep','net'],
  balance:['keep','mix'],protect:['keep','guard'],early:['direct','keep'],
  defer:['direct','direct'],swing:['net','net'],both:['mix','mix'],safe:['guard','guard']}
function block(stats,arms,prior){
  const size=stats.keys.length+1
  const w=()=>Array(size).fill(0)
  const head=p=>entries(arms,()=>{const v=w();v[0]=p;return v})
  const covariance=()=>w().map((_,i)=>w().map((_,j)=>i===j?1/(i?prior*size:100):0))
  return {stats,all:{win:head(.33),utility:head(0),timeout:head(.06)},C:covariance(),
    win:entries(arms,()=>head(.41)),lose:entries(arms,()=>head(.19)),
    cond:entries(arms,()=>[covariance(),covariance()]),count:0}
}
function update(C,x,weight){
  const d=C.map(r=>dot(r,x)),ratio=weight/(1+weight*dot(x,d))
  for(let i=0;i<x.length;i++)for(let j=0;j<x.length;j++)C[i][j]-=ratio*d[i]*d[j]
  return (w,y)=>{
    const v=(y-dot(w,x))*ratio
    for(let i=0;i<w.length;i++)w[i]+=v*d[i]
  }
}
const difference=(a,b)=>+a.win- +b.win-.18*(+a.timeout- +b.timeout)
  +.025*(a.win&&b.win?+better(b,a)- +better(a,b):0)
export function teach(head,arms,raw,ys,weight){
  if(!(Number.isFinite(weight)&&weight>0))throw Error('Invalid weight')
  for(const a of arms)if(typeof ys[a]?.win!=='boolean'||typeof ys[a].timeout!=='boolean'||(ys[a].win&&ys[a].timeout))
    throw Error('A full outcome panel is required')
  const z=vector(head.stats,raw),all=update(head.C,z,weight)
  for(const b of arms){
    const win=ys[b].win
    const adjust=update(head.cond[b][+win],z,weight)
    for(const a of arms)if(a!==b)adjust((win?head.win:head.lose)[b][a],+(ys[a].win!==win))
    all(head.all.win[b],+win)
    all(head.all.timeout[b],+ys[b].timeout)
    all(head.all.utility[b],arms.reduce((s,a)=>s+difference(ys[b],ys[a]),0)/arms.length)
  }
  head.count++
}
export const pack=({stats,win,lose,all})=>structuredClone({stats,win,lose,all})
export function init(vs){
  const open=scale(vs.map(opening),'open')
  const late=scale(vs.filter(t=>t.now).map(v=>observe(v)),'joint')
  return {early:block(open,first,12),late:block(late,menu,12),pages:0,
    credit:entries(Object.keys(options),()=>({flips:0,lost:0,late:0,changes:0}))}
}
export function leader(credit){
  let best='keep',score=0
  for(const [k,r] of Object.entries(credit)){
    const q=r.flips-r.lost-.22*r.late-.35*Math.sqrt(r.flips+r.lost)
    if(q>score){score=q;best=k}
  }
  return best
}
export function exportModel(s,k=leader(s.credit)){
  const [start,end]=options[k]
  return {start,end,early:pack(s.early),late:pack(s.late)}
}
export function propose(s,v,selected){
  const {incumbent}=v,base=deferred(incumbent),anchor=timing(incumbent)
  const p=estimate(s.early,opening(v),first,anchor)
  const early={keep:anchor,...entries(modes,k=>prefer(p,anchor,k))}
  // This is the outcome of a hypothetical wait. No access to this
  // observation until after the early decision has been computed.
  const t=v.now?estimate(s.late,observe(v),menu,base):null
  const end={keep:base,...entries(modes,k=>t?prefer(t,base,k):base)}
  const routes=entries(Object.keys(options),k=>{
    const [x,y]=options[k]
    return early[x]==='wait'?end[y]:early[x]
  })
  routes.auto=routes[selected]
  // The target for wait is the continuation actually selected before
  // learning this batch. Never use the best of three terminal results.
  return {early,end,routes,wait:end.direct,openWin:p.p,lateWin:t?.p??null}
}
export function learn(s,v,q,ys,calibrate=false,weight=3/v.c.n){
  const {wait,routes}=q
  if(!menu.includes(wait)||![...menu,...first.slice(1)].every(k=>ys[k]))throw Error('Incomplete panel')
  if(calibrate){
    const b=ys[v.incumbent]
    for(const [k,r] of Object.entries(s.credit)){
      const y=ys[routes[k]]
      r.flips+=+(!b.win&&y.win);r.lost+=+(b.win&&!y.win)
      r.late+=+y.timeout- +b.timeout;r.changes+=+(v.incumbent!==routes[k])
    }
  }
  teach(s.early,first,opening(v),{wait:ys[wait],caravan:ys.caravan,foundry:ys.foundry},weight)
  if(v.now)teach(s.late,menu,observe(v),ys,weight)
}

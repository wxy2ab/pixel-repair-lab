// Two regularized multinomial models, fitted on earlier whole SEARCH
// pages only. No features derived from the original game's final outcome.
import assert from 'node:assert/strict'
import {alternatives,features} from './mistvale-evolution-inlet-watchtower-choice.mjs'

export const rule={limit:21,margin:.04,quality:.12,ratio:1.25,agreement:.75,penalty:4,steps:160}
const dot=(x,y)=>{
  let v=0
  for(let j=0;j<x.length;j++)v+=x[j]*y[j]
  return v
}
function softmax(x){
  const high=Math.max(...x),ex=x.map(v=>Math.exp(v-high))
  const sum=ex.reduce((a,b)=>a+b,0)
  return ex.map(t=>t/sum)
}
function centered(x,mean){
  assert.ok(x.length===33&&x[0]===1&&x.every(Number.isFinite))
  return x.map((z,j)=>j?z-mean[j]:1)
}
// Minimize the weighted softmax loss with a quadratic penalty. Smoothed
// class frequencies inform the intercept. Use a deterministic step from
// the Hessian bound and accelerate with extrapolation between steps.
function train(data,n,label){
  const mean=Array(33).fill(0),mass=Array(n).fill(1)
  let weight=0
  for(const t of data){
    assert.ok(t.w>0&&Number.isFinite(t.w))
    weight+=t.w
    mass[label(t)]+=t.w
    for(let j=1;j<33;j++)mean[j]+=t.v[j]*t.w
  }
  for(let j=1;j<33;j++)mean[j]/=weight||1
  const prior=mass.map(Math.log)
  let bound=rule.penalty
  const rows=data.map(t=>{
    const v=centered(t.v,mean)
    bound+=.5*t.w*dot(v,v)
    return {v,w:t.w,k:label(t)}
  })
  let model=prior.map(a=>[a,...Array(32).fill(0)]),point=model
  for(let step=0;step<rule.steps&&rows.length;step++){
    const grad=point.map((a,k)=>a.map((x,j)=>j?rule.penalty*x:x-prior[k]))
    for(const {v,w,k} of rows){
      const p=softmax(point.map(a=>dot(v,a)))
      for(let a=0;a<n;a++){
        const d=w*(p[a]-Number(a===k))
        for(let j=0;j<33;j++)grad[a][j]+=v[j]*d
      }
    }
    const next=point.map((a,k)=>a.map((x,j)=>x-grad[k][j]/bound))
    const momentum=step/(step+3)
    point=next.map((a,k)=>a.map((x,j)=>x+momentum*(x-model[k][j])))
    model=next
  }
  return {count:data.length,mean,model}
}
function probabilities(head,v){
  const x=centered(v,head.mean)
  return softmax(head.model.map(a=>dot(x,a)))
}
const outcome=t=>t.delta>0?0:t.delta<0?1:t.won?2:3
const quality=t=>t.preference>0?0:t.preference<0?1:2
export function fit(history){
  const rows=history.flat()
  // Symmetric smoothing gives zero net edge if there is no training
  // history or no double win. Abstain until there are two prior pages
  // for the leave-one-page-out stability check.
  return {pages:history.length,outcome:train(rows,4,outcome),
    quality:train(rows.filter(t=>outcome(t)===2),3,quality),
    omitted:history.length<2?[]:history.map((_,b)=>train(history.flatMap((r,j)=>b===j?[]:r),4,outcome))}
}
export function predict(model,v){
  const [gain,loss,bothWon,bothLost]=probabilities(model.outcome,v)
  const [better,worse,tied]=probabilities(model.quality,v)
  const edge=gain-loss,score=edge+rule.quality*bothWon*(better-worse)
  const votes=model.omitted.filter(head=>{
    const [g,l]=probabilities(head,v)
    return g>l
  }).length
  const folds=model.omitted.length
  return {gain,loss,bothWon,bothLost,better,worse,tied,edge,score,votes,folds}
}
export function allow(p){
  return p.folds>=2&&p.gain>p.loss&&p.gain>=rule.ratio*p.loss&&p.votes>=rule.agreement*p.folds
}
export function select(model,c,first){
  const estimates={},routes={flip:'shoal',split:'shoal',risk:'shoal'}
  if(!first||first.round>rule.limit)return {estimates,routes}
  const best={flip:rule.margin,split:rule.margin,risk:rule.margin}
  for(const k of alternatives(first)){
    const p=estimates[k]=predict(model,features(c,first,k))
    for(const method of Object.keys(routes)){
      const score=method==='flip'?p.edge:p.score
      if(score>best[method]&&(method!=='risk'||allow(p))){
        routes[method]=k;best[method]=score
      }
    }
  }
  return {estimates,routes}
}

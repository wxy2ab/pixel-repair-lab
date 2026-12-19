// Separate the shared benefit of intervening from the advantage of one
// execution over the other available executions at that same contact.
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {arms} from './mistvale-evolution-inlet-contact-policy.mjs'
import {candidates,inputs,normalize} from './mistvale-evolution-inlet-ford-policy.mjs'

const sum=(xs,f)=>xs.reduce((s,x)=>s+f(x),0)
const mean=(xs,f)=>sum(xs,f)/xs.length
const dot=(a,b)=>a.reduce((v,x,j)=>v+x*b[j],0)
export function labels(t){
  const choices=candidates(t.x),b=t.results.base
  if(!choices.length)return null
  const score=a=>{
    const y=t.results[a]
    return +y.win-Number(b.win)-.2*(+y.timeout-Number(b.timeout))-.06*Number(b.win&&!y.win)
  }
  const value=mean(choices,score)
  return {value,relative:Object.fromEntries(choices.map(k=>[k,score(k)-value]))}
}
// Fit a shared term and partially pool the specific advantages toward zero.
// All weights and normalizers are estimated on training maps alone.
export function train(rows,keys){
  const rs=rows.filter(t=>t.x).map(t=>({v:inputs(t.x,t.z,keys),w:3/t.players,...labels(t)}))
  const center=rs[0].v.map((_,j)=>mean(rs,t=>t.v[j]))
  const scale=center.map((m,j)=>1/Math.max(.01,Math.sqrt(mean(rs,t=>(t.v[j]-m)**2))))
  for(const t of rs)t.v=normalize(t.v,center,scale)
  const solve=(pool,f,lambda)=>ridge(pool,lambda*center.length,t=>[f(t)])[0]
  const value=solve(rs,t=>t.value,8)
  const relative=Object.fromEntries(arms.map(k=>[k,solve(rs.filter(t=>k in t.relative),t=>t.relative[k],12)]))
  return {keys,center,scale,value,relative}
}
export function decide(model,x,z){
  const q=candidates(x)
  if(!q.length)return {chosen:'base',forced:'base'}
  const v=normalize(inputs(x,z,model.keys),model.center,model.scale)
  const value=dot(model.value,v)
  const scores=q.map(a=>({a,s:dot(model.relative[a],v)}))
  const {a,s}=scores.reduce((u,t)=>t.s>u.s?t:u)
  const net=value+s-mean(scores,t=>t.s)
  return {value,net,chosen:net>.01?a:'base',forced:a}
}
// Post-hoc diagnosis only. Never called in decide() or in a budgeted run.
export function opportunities(t){
  const b=t.results.base,q=candidates(t.x)
  const improve=q.filter(a=>strict(b,t.results[a]))
  return {improve,affordable:improve.filter(a=>t.results[a].actions<=2*b.actions),
    preserve:q.filter(a=>t.results[a].win)}
}
export function analyze(rows,route){
  const out={n:rows.length,previous:0,active:0,wins:0,saved:0,lost:0,refined:0,
    possible:0,affordable:0,possibleRefine:0,affordableRefine:0,
    abstained:0,wrong:0,anotherWin:0,onlyBase:0,rescues:{},refinements:{}}
  for(const t of rows){
    const b=t.results.base,key=t.routes[route],y=t.results[key]
    const {improve,affordable,preserve}=opportunities(t)
    out.previous+=+b.win;out.active+=+(key!=='base');out.wins+=+y.win
    out.saved+=+(!b.win&&y.win);out.lost+=+(b.win&&!y.win);out.refined+=+(b.win&&strict(b,y))
    if(b.win&&!y.win)out[preserve.length?'anotherWin':'onlyBase']++
    if(!improve.length)continue
    const bin=b.win?out.refinements:out.rescues,k=improve.join('+')
    bin[k]=(bin[k]??0)+1
    out[b.win?'possibleRefine':'possible']++
    if(affordable.length)out[b.win?'affordableRefine':'affordable']++
    if(!b.win&&!y.win)out[key==='base'?'abstained':'wrong']++
  }
  return out
}

// Portable inference. The player sees only public inputs. The two heads
// are both evaluated, then marginalized over the estimated incumbent odds.
// The completed reference is available exclusively for the replay planner.
import {family,opening} from './mistvale-evolution-inlet-shoal-policy.mjs'

const clip=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
export function estimate(model,x){
  if(x.length!==model.nx||!x.every(Number.isFinite))throw Error('Invalid observation')
  const y=model.bias.slice(),k=y.length
  for(const {splits,values} of model.trees){
    let leaf=0
    for(const [j,cut] of splits)leaf=2*leaf+Number(x[j]>cut)
    for(let i=0;i<k;i++)y[i]+=values[leaf*k+i]
  }
  return y.map(v=>clip(v))
}
export function inputs(names,c,x,m){
  const v=opening(c,'local')
  for(const key of names.board)v.push(x[key])
  for(const key of names.matrix)v.push(m[key])
  return v
}
export function chance(model,c,x,m){
  const {names,baseline,groups}=model
  const v=inputs(names,c,x,m),g=groups[family(c)]
  const [base,timeout]=estimate(baseline,v)
  const [failure,success]=g.live.map(t=>estimate(t,v))
  const result=[{arm:'base',win:base,save:0,lose:0,timeout}]
  for(const [j,arm] of g.arms.entries()){
    const save=(1-base)*failure[2*j],lose=base*success[2*j]
    const late=(1-base)*failure[2*j+1]+base*success[2*j+1]
    result.push({arm,win:clip(base+save-lose),save,lose,timeout:late})
  }
  return result
}
export function select(pred,incumbent,rule){
  if(!pred?.length||rule.mode==='keep')return incumbent
  const existing=pred.find(t=>t.arm===incumbent)
  if(!existing)throw Error('Missing incumbent')
  const score=t=>t.win-rule.cost*t.timeout-rule.risk*t.lose
  let top=incumbent,max=score(existing)+rule.margin
  for(const r of pred){
    if(rule.mode==='veto'&&r.arm!=='base')continue
    const s=score(r)
    if(s>max){top=r.arm;max=s}
  }
  return top
}
export function reference(y){
  return [+y.timeout,y.rounds,Math.log1p(y.actions),y.losses,y.actions/Math.max(1,y.rounds)]
}
export function priorities(model,c,x,m,b){
  const v=inputs(model.names,c,x,m),entry=model.groups[family(c)]
  const rates=estimate(entry.search[+b.win],v.concat(reference(b)))
  return entry.arms.map((k,j)=>({k,p:clip(rates[2*j],.005,1),cost:clip(3*rates[2*j+1],.15,3)}))
}
export function combine(prior,proposed,weight){
  if(weight===0||!proposed?.length)return prior
  const mix=(a,b)=>(1-weight)*a+weight*b
  const blended=prior.map(t=>{
    const u=proposed.find(a=>a.k===t.k)
    if(!u)throw Error('Unknown strategy')
    return {k:t.k,p:mix(t.p,u.p),cost:mix(t.cost,u.cost)}
  })
  const index=t=>t.p/Math.pow(.25+t.cost,.55)-.12*Math.max(0,t.cost-1.75)
  return blended.sort((a,b)=>index(b)-index(a))
}

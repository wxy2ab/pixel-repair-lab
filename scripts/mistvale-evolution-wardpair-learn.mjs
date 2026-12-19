// A live controller only sees this turn's proposed formation. The offline
// retry head is trained exclusively on completed baseline losses.
import {observe} from './mistvale-evolution-pivot-learn.mjs'
import {bastion} from './mistvale-evolution-wardpair-policy.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'

const clamp=x=>Math.max(-1,Math.min(1,x))
export function features({round,pair,lanes,plan},players){
  const [start,...later]=plan.path
  if(later.length!==2||!lanes.length)throw Error('Need the three-turn proposal')
  const peak=lanes[0].press
  const total=lanes.reduce((v,t)=>v+t.press,0)
  const x=[1,players-3,(round-7)/5,pair.role==='medic'?1:-1,(pair.score-4)/4,
    (peak-.22)*5,(total-.32)*3,lanes.length-1,start.cover,2*(later[1].cover-start.cover),
    (start.gain-4)/6,(later[1].gain-start.gain)/8,start.commands.length-1,
    later.some(s=>s.commands.length)?1:-1,start.commands[0]?.id===pair.back?1:0].map(clamp)
  if(!x.every(Number.isFinite))throw Error('Nonfinite formation')
  return x
}
function value(model,k,x){
  const w=model[k]?.w
  if(!w)return 0
  if(w.length!==x.length)throw Error('Mismatched features')
  return w.reduce((s,v,i)=>s+v*x[i],0)
}
export function choose(model,x){
  // The three-turn reserve remains the candidate unless the estimated
  // advantage of releasing both units exceeds four percentage points.
  return value(model,'switch',x)>.04?'release':'pair'
}
export function predict(model,x){
  const play=choose(model,x)
  const gain=k=>value(model,'gain/'+k,x)
  const cost=k=>Math.exp(clamp(value(model,'cost/'+k,x)))
  const rating=k=>(.2+gain(k))/Math.sqrt(cost(k))
  const order=['pair','release','short'].sort((a,b)=>rating(b)-rating(a))
  return {play,order}
}
export function learn(model,samples){
  const next=structuredClone(model)
  for(const {x,results:r} of samples){
    if(!x)continue
    for(const k of ['base','pair','release','short'])
      if(typeof r[k]?.win!=='boolean'||!Number.isSafeInteger(r[k].actions)||r[k].actions<1)
        throw Error('Missing paired trial')
    observe(next,'switch',x,Number(r.release.win)-Number(r.pair.win))
    if(r.base.win)continue
    for(const k of ['pair','release','short']){
      observe(next,'gain/'+k,x,Number(r[k].win)-.2)
      observe(next,'cost/'+k,x,Math.log(r[k].actions/1500))
    }
  }
  return next
}
export function player(model){
  const head=model.switch
  return head?{switch:{w:head.w.slice()}}:{}
}
export function deploy(M,ctx,intent,model,observeChoice=()=>{},repair=()=>{}){
  let choice,plan
  const log={push(e){plan=e}}
  const original=bastion(M,ctx,intent,'pair',log)
  const release=finish(M,ctx,v=>ctx.fallback(v),()=>{})
  return checked(M,ctx,v=>{
    plan=null
    const driver=original(v)
    if(!plan)return driver
    if(!choice){
      const x=features(plan,v.gold.length)
      choice=choose(model,x)
      observeChoice({x,choice})
    }
    // A release changes just those same preparation turns. The staged
    // contact and leader-finish paths keep their original clocks.
    if(choice!=='release')return driver
    return M.mapOf(v).rules.victory==='leaders'?release(v):ctx.fallback(v)
  },repair)
}

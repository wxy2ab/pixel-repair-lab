// Compare "act now" to waiting for a useful block later in the same
// battle. Never feed the existence, timing or score of that future block
// to the field controller. An unfilled wait reproduces the original.
import {observe} from './mistvale-evolution-pivot-learn.mjs'
import {vector} from './mistvale-evolution-crossfire-learn.mjs'
import {decision} from './mistvale-evolution-crossfire-policy.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
import {reserve,accepts} from './mistvale-evolution-pressure-hold.mjs'

const arms=['hunt','wait']
function score(model,k,x){
  const w=model[k]?.w
  if(!w)return 0
  if(w.length!==x.length||!w.every(Number.isFinite))throw Error('Bad timing weights')
  return w.reduce((v,t,j)=>v+t*x[j],0)
}
export function choose(model,p,players){
  if(!p)return 'base'
  const x=vector(p,players)
  const delta=score(model,'play',x)
  return !p.hunt||delta>.025?'wait':'hunt'
}
export function predict(model,p,players){
  const choice=choose(model,p,players)
  if(!p)return {choice,order:[]}
  const x=vector(p,players)
  const priority=k=>{
    const chance=Math.max(.01,Math.min(.99,.2+score(model,'gain/'+k,x)))
    const cost=Math.exp(Math.max(-1,Math.min(1,score(model,'cost/'+k,x))))
    return chance/Math.sqrt(cost)
  }
  return {choice,order:arms.filter(k=>k!=='hunt'||p.hunt).sort((a,b)=>priority(b)-priority(a))}
}
export function learn(model,rows){
  const next=structuredClone(model)
  for(const {point,players,results:r,available} of rows){
    if(!point)continue
    const x=vector(point.proposal,players)
    if(available.hunt)observe(next,'play',x,Number(r.wait.win)-Number(r.hunt.win))
    if(r.base.win)continue
    for(const k of arms){
      if(!available[k])continue
      observe(next,'gain/'+k,x,Number(r[k].win)-.2)
      observe(next,'cost/'+k,x,Math.log(r[k].actions/1500))
    }
  }
  return next
}
export function player(model){
  return model.play?{play:{w:model.play.w.slice()}}:{}
}
export function timed(M,ctx,intent,model,record=()=>{}){
  const P=masked(M),start=finish(M,ctx,staged(P,ctx,intent,'both'),()=>{})
  let choice=null,done=false
  return v=>{
    let driver=start(v),previous,hold=null,pending=null
    if(done||v.round>35)return driver
    const deliver=(action,stage)=>{
      ctx.notify({round:v.round,action,stage})
      return action
    }
    return {next(live=v){
      if(!done&&previous?.kind==='attack'){
        const p=decision(P,live,previous.id)
        if(p&&!choice){
          choice=choose(model,p,live.gold.length)
          record({choice,proposal:p})
        }
        const plan=choice==='hunt'?p?.hunt:p?.cover
        if(plan){
          done=true
          driver=null
          pending=plan.attack
          if(choice==='wait')hold={id:plan.id,round:v.round}
          if(plan.move)return deliver(plan.move,hold?'late-cover':'response-hunt')
        }
      }
      if(pending){
        const a=pending
        pending=null
        if(M.preview(P.v4Visible(live),a.id,a.target,a.attack))return deliver(a,'response-hit')
      }
      const view=hold?reserve(live,hold):live
      driver??=ctx.fallback(view)
      previous=driver.next(view)
      if(hold&&!accepts(P,live,previous,hold.id)){
        hold=null
        driver=ctx.fallback(live)
        previous=driver.next(live)
      }
      return previous
    }}
  }
}

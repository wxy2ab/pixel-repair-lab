// Each decision only consumes the acting side's current public features.
// 'wait' means execute the common opening, not to end the turn.
import {observe,vector,eligible,menu} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
export const first=['wait','caravan','foundry']
export const entries=(keys,f)=>Object.fromEntries(keys.map(k=>[k,f(k)]))
export const dot=(a,b)=>a.reduce((s,v,j)=>s+v*b[j],0)
export const opening=({c,x})=>observe({c,x,now:x})
const prob=v=>Math.max(.005,Math.min(.995,v))
export function estimate(model,raw,arms,b){
  if(!arms.includes(b))throw Error('Invalid anchor')
  const z=vector(model.stats,raw)
  const predict=w=>{
    if(w.length!==z.length)throw Error('Bad model dimension')
    const s=dot(w,z)
    if(!Number.isFinite(s))throw Error('Invalid score')
    return s
  }
  const p=prob(predict(model.all.win[b]))
  const scores=entries(arms,a=>{
    if(a===b)return {gain:0,loss:0,late:0,net:0,direct:0,guard:0,mix:0}
    const gain=(1-p)*prob(predict(model.lose[b][a]))
    const loss=p*prob(predict(model.win[b][a]))
    const late=predict(model.all.timeout[a])-predict(model.all.timeout[b])
    const net=gain-loss-.18*late
    const direct=predict(model.all.utility[a])-predict(model.all.utility[b])
    const mix=.5*(net+direct)
    return {gain,loss,late,net,direct,mix,guard:mix-.12*loss-.12*Math.max(0,late)}
  })
  return {p,scores}
}
export function prefer({scores},b,mode,margin=.025){
  let pick=b,value=margin
  for(const [k,t] of Object.entries(scores)){
    if(!Number.isFinite(t[mode]))throw Error('Unknown policy')
    if(t[mode]>value){pick=k;value=t[mode]}
  }
  return pick
}
export const available=v=>!!v.c.slots&&!!v.x
export const timing=b=>menu.includes(b)?'wait':b
export const deferred=b=>menu.includes(b)?b:'base'
export function begin(model,{c,x,incumbent}){
  if(!c.slots||!x||model.start==='keep')return incumbent
  const b=timing(incumbent)
  const action=prefer(estimate(model.early,opening({c,x}),first,b),b,model.start)
  return action==='wait'?deferred(incumbent):action
}
export function continuePlan(model,v,extra={}){
  if(!eligible(v)||model.end==='keep')return v.incumbent
  return prefer(estimate(model.late,{...observe(v),...extra},menu,v.incumbent),v.incumbent,model.end)
}
export function decide(model,v){
  const incumbent=begin(model,v)
  if(!menu.includes(incumbent))return incumbent
  return continuePlan(model,{...v,incumbent})
}

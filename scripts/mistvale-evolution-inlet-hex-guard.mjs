// End of activation, after the original spending and firing decisions.
// Rebuild the public threat map after each actual change of position.
import {situation} from './mistvale-evolution-toll-position.mjs'
import {place} from './mistvale-evolution-contact-field.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {intercept,ward} from './mistvale-evolution-inlet-corridor-close.mjs'
import {choose,prepare} from './mistvale-evolution-inlet-corridor-guard.mjs'
import {observe} from './mistvale-evolution-inlet-corridor-view.mjs'
import {risk} from './mistvale-evolution-inlet-hex-vector.mjs'

export const defenses=['ward','formation']
export function judge(model,x){
  const killed=risk(model.killed,x),hurt=risk(model.hurt,x)
  const p=x.path,b=x.base
  const fire=(.6*p.damage1+.25*p.damage2+.15*p.damage3)/Math.max(1,b.hp)
  const score=1.6*killed+.45*hurt+.13*Math.min(3,fire)+.003*p.cover-.0007*b.evade
  return {score,killed,hurt,fire,alert:killed>=model.threshold||hurt>=model.damage}
}
export function respond(M,v,state,h,mode){
  if(v.round<15||v.round>22||state.closed)return
  const b=situation(M,v)
  if(!b)return
  const x=observe(M,v)
  if(!x)return
  const before=judge(h,x)
  if(!before.alert)return
  const a=ward(M,v,b.lord)
  if(mode==='ward'){
    if(a){state.closed=true;return {action:a,step:'ward',before}}
    return
  }
  const choices=[]
  if(state.held.size<2)for(const e of prepare(M,b,state.held)){
    const z=observe(M,place(b.s,e.action.id,e.p))
    if(z)choices.push({action:e.action,step:e.step,after:judge(h,z),cost:e.cost})
  }
  if(a){
    const ids=new Set(M.recipients(v,a.id,'ward').map(t=>t.id))
    const s=place(b.s,a.id,{hold:true,cost:0})
    s.units=s.units.map(u=>ids.has(u.id)?{...u,order:'ward'}:u)
    const z=observe(M,s)
    if(z)choices.push({action:a,step:'ward',after:judge(h,z),cost:v.commands[0].points>=4?.003:.009})
  }
  const e=choose(before,choices)
  if(!e)return
  state.held.add(e.action.id)
  state.closed=e.step==='ward'
  return {...e,before}
}
export function live(h,mode){
  if(!defenses.includes(mode))throw Error('Unknown reaction')
  return (M,ctx,base,record)=>intercept(M,ctx,base,record,(P,v,state)=>respond(P,v,state,h,mode))
}
export function preview(M,v,h){
  const P=masked(visible(M))
  return Object.fromEntries(defenses.map(k=>[k,respond(P,v,{held:new Set()},h,k)?.action??null]))
}

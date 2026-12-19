import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {design,id,experiment,parent,reinforce} from './mistvale-evolution-detach-hard-salvo.mjs'
import {coordinate} from './mistvale-evolution-detach-hard-planner.mjs'
const revision=version([import.meta.url,...['detach-hard-salvo','detach-hard-planner','contact-field',
  'expedition-end-policy'].map(t=>'mistvale-evolution-'+t+'.mjs')])

export function matching(M,ctx,model,{controller,spec},log){
  const prior=reinforce(M,ctx,model,controller.base,log)
  const record=(action,reason,v,extra={})=>{
    const e={stage:'sentry',round:v.round,action,reason,...extra}
    log.push(e);ctx.notify(e)
    return action
  }
  return coordinate(M,prior,record,spec.shortFirst)
}
export function run(opts={}){
  // The experiment harness checks a fixed training seat and the prefix
  // inherited from its saved parent. Neither value gates tactical actions.
  const plans=['output','reach'].map(arm=>({id,arm,start:37,spec:{shortFirst:arm==='reach'}}))
  return experiment(design(parent(),plans,revision),matching,opts)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)

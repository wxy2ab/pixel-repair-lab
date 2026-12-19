import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {run as phase,branch,aid} from './mistvale-evolution-tempo-hard-phase.mjs'
import {design} from './mistvale-evolution-tempo-hard-games.mjs'
import {instruct} from './mistvale-evolution-tempo-hard-pivot.mjs'
import {deploy} from './mistvale-evolution-tempo-hard-policy.mjs'
import {experiment} from './mistvale-evolution-sentry-hard-games.mjs'
import {sell} from './mistvale-evolution-beacon-hard-arsenal.mjs'
export const revision=version([import.meta.url,...['tempo-hard-games','tempo-hard-policy','tempo-hard-pivot','tempo-hard-phase',
  'sentry-hard-games','beacon-hard-arsenal'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function finish(M,ctx,model,task,log){
  const {spec,start}=task
  if(!spec.extend)return instruct(M,ctx,model,task,log)
  const prior=instruct(M,ctx,model,task.controller.phase,log)
  return v=>{
    if(v.round<start||v.round>=start+spec.span)return prior(v)
    let driver,n=0,trades=0
    const send=(action,reason,detail)=>{
      const event={stage:'sentry',round:v.round,reason,action,...detail}
      log.push(event);ctx.notify(event)
      return action
    }
    return {next(live=v){
      if(!driver){
        const s=M.v4Visible(live)
        if(trades<spec.sales){
          const q=sell(M,s)
          if(q){trades++;return send(q.action,'cash',{price:q.price})}
          trades=spec.sales
        }
        if(n<spec.count){
          const q=deploy(M,live,s,spec.style)
          if(q){n++;return send(q.action,'extra',{cost:q.cost,need:q.need})}
        }
        driver=prior(live)
      }
      return driver.next(live)
    }}
  }
}
export function run(opts={}){
  const parent=phase({verify:true}),id='2-80'
  const roots={[id]:branch(parent,id,'strong','phase')}
  const choices=[
    {id,arm:'extend',start:37,spec:{extend:true,sales:2,span:14,count:3,style:'balance'}},
    {id,arm:'cash',start:37,spec:{sales:2,span:14}},
    {id,arm:'aid',start:37,spec:{...aid,span:14}},
    {id,arm:'both',start:37,spec:{...aid,sales:2,span:14}}
  ]
  return experiment(design(roots,choices,revision),finish,opts)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)

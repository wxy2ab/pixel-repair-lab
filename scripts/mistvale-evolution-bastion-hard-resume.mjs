// Follow the two additional wins. Reuse a candidate class across training
// seats, selecting a site only when a direct construction quote was seen.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {design,experiment} from './mistvale-evolution-sentry-hard-games.mjs'
import {home,parents} from './mistvale-evolution-bastion-hard-source.mjs'
import {build} from './mistvale-evolution-bastion-hard-build.mjs'
import {groups,previous} from './mistvale-evolution-bastion-hard-next.mjs'
export function retry(M,ctx,model,task,log){
  const start=build(M,ctx,model,task,log)
  const plan=task.controller.task.controller
  if(plan.kind!=='shift')return start
  return v=>{
    let driver=start(v),recovered=false
    if(v.round!==plan.start)return driver
    return {next(live=v){
      try{return driver.next(live)}
      catch(error){
        if(recovered||error.message!=='Lost public opportunity')throw error
        recovered=true
        driver=ctx.fallback(live)
        const action=driver.next(live)
        ctx.notify({round:live.round,stage:'shift-unavailable',action})
        return action
      }
    }}
  }
}
export {previous}
export {home}
const revision=version([import.meta.url,...['bastion-hard-next','bastion-hard-source','bastion-hard-build','bastion-hard-archive',
 'sentry-hard-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const recovered={
  open:{key:'5e41907025b67f96839a5fe16340b84e4c89f452f17117cbfdc2ceb999e2f902',n:4},
  delayed:{key:'c2323676af4e226da80e813c986caf90570294191c82f872937dfbc42275382d',n:3}
}
export function run({group='open',verify=false,repeat=false}={}){
  const prior=load(previous),roots=parents()
  const plans=groups[group].map(([id,start,site='sanctum'])=>({id,start,arm:group,spec:{site}}))
  assert.deepEqual(plans.map(t=>t.id).sort(),prior.remaining.toSorted())
  const db=design(roots,plans.slice(recovered[group]?.n??0),{revision,previous,group,first:recovered[group]??null})
  db.dir=join(home,db.key)
  for(const t of db.all)t.file=join(db.dir,t.task.arm,t.job.id+'.json.gz')
  return experiment(db,retry,{verify,repeat})
}
if(import.meta.main)run(parseArgs({options:{group:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)

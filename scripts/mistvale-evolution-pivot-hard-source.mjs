import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {drive} from './mistvale-evolution-compass-hard-drive.mjs'
import {compass} from './mistvale-evolution-compass-hard-policy.mjs'
import {schedule} from './mistvale-evolution-beacon-hard-arsenal.mjs'
import {resume} from './mistvale-evolution-circuit-relief-origin.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {experiment,design} from './mistvale-evolution-detach-hard-salvo.mjs'
import {setup} from './mistvale-evolution-detach-hard-transfer.mjs'
import {previous} from './mistvale-evolution-detach-hard-survey.mjs'
export {previous}
export const home=join(root,'training/mistvale/evolution/pivot-hard')
const revision=version([import.meta.url,...['detach-hard-salvo','detach-hard-transfer','detach-hard-survey','compass-hard-drive',
 'compass-hard-policy','beacon-hard-arsenal','circuit-relief-origin','sentry-hard-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function previousDriver(M,ctx,model,{kind,task}){
  const prior=resume(M,ctx,model,task.controller)
  if(kind==='transfer')return schedule(M,ctx,prior,task.blocks,[])
  if(kind==='drive')return drive(M,ctx,prior,task,[])
  if(kind==='flank')return compass(M,ctx,prior,task,[])
  return prior
}
export function choices(){
  return parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values
}
export function trials(driver,plans,source,opts={},roots=setup().roots){
  const prior=load(previous)
  for(const t of plans)assert.ok(prior.remaining.includes(t.id))
  const db=design(roots,plans,{revision,source,previous})
  db.dir=join(home,db.key)
  for(const t of db.all)t.file=join(db.dir,t.task.arm,t.job.id+'.json.gz')
  return experiment(db,driver,opts)
}
export function child(group,arm,id){
  const n=group.rows.findIndex(r=>r.arm===arm&&r.id===id)
  assert.ok(n>=0)
  return [group.rows[n],group.all[n]]
}

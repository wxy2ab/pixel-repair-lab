import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {survey} from './mistvale-evolution-detach-hard-survey.mjs'
import {experiment,design} from './mistvale-evolution-sentry-hard-games.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {previousDriver,choices} from './mistvale-evolution-pivot-hard-source.mjs'
export {previousDriver,choices}
export const home=join(root,'training/mistvale/evolution/bastion-hard')
export const previous='de8dd967a7767334eecdb67a3688aca4ca79d66151a29ee8092fd2b93b7cf7a4'
const revision=version([import.meta.url,...['pivot-hard-source','detach-hard-survey','sentry-hard-games',
  'bastion-garrison','circuit-relief-origin','rendezvous-play'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function parents(){
  const {pool}=survey({verify:true})
  const roots={},prior=load(previous)
  for(const p of pool)if(p.controller.kind==='prior'&&prior.remaining.includes(p.job.id))roots[p.job.id]=p
  assert.deepEqual(Object.keys(roots).sort(),prior.remaining.toSorted())
  return roots
}
export function trials(driver,plans,source,opts={},roots=parents()){
  const prior=load(previous)
  for(const t of plans)assert.ok(prior.remaining.includes(t.id))
  const db=design(roots,plans,{revision,source,previous})
  db.dir=join(home,db.key)
  for(const t of db.all)t.file=join(db.dir,t.task.arm,t.job.id+'.json.gz')
  return experiment(db,driver,opts)
}

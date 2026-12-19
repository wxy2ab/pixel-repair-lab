// Four turn-11 candidates matched the original order byte for byte.
// Move just the offer one turn earlier. Each uses its own parent policy.
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {design,experiment} from './mistvale-evolution-sentry-hard-games.mjs'
import {home,parents,choices} from './mistvale-evolution-bastion-hard-source.mjs'
import {retry,previous} from './mistvale-evolution-bastion-hard-resume.mjs'
const revision=version([import.meta.url,...['bastion-hard-next','bastion-hard-source','bastion-hard-build','bastion-hard-resume',
  'sentry-hard-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function run(opts={}){
  const plans=['1-20','1-119','2-103','6-39'].map(id=>({id,start:10,arm:'earlier',spec:{site:'sanctum'}}))
  const db=design(parents(),plans,{revision,previous})
  db.dir=join(home,db.key)
  for(const t of db.all)t.file=join(db.dir,t.task.arm,t.job.id+'.json.gz')
  return experiment(db,retry,opts)
}
if(import.meta.main)run(choices())

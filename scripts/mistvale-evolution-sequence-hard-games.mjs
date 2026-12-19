import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {previous} from './mistvale-evolution-crossfire-hard-source.mjs'
import {sources,key,options} from './mistvale-evolution-crossfire-hard-games.mjs'
import {design,experiment} from './mistvale-evolution-sentry-hard-games.mjs'
import {replace} from './mistvale-evolution-sequence-hard-policy.mjs'
export {previous,sources,options,key}
export const home=join(root,'training/mistvale/evolution/sequence-hard')
const revision=version([import.meta.url,...['sequence-hard-policy','crossfire-hard-source','crossfire-hard-policy',
 'crossfire-hard-gate','crossfire-hard-games','contact-field','sentry-hard-games','rendezvous-play'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function trials(play,proposals,source,opts){
  const {roots,first}=sources()
  const plans=proposals.map(({id,arm,spec,offset=0})=>({id,arm,spec,start:first[id]+offset}))
  const db=design(roots,plans,{revision,previous,key,source})
  db.dir=join(home,db.key)
  for(const t of db.all)t.file=join(db.dir,t.task.arm,t.job.id+'.json.gz')
  return experiment(db,play,opts)
}
export const contact=['1-20','4-65','1-119','6-39','5-50','1-53']
export function run({group='equal',...opts}={}){
  assert.ok(['equal','first','loose'].includes(group))
  const spec=group==='equal'?{radius:5,span:2,count:24,turn:.23}:
    group==='first'?{radius:5,span:1,count:1,turn:.3}:{radius:7,span:3,count:8,turn:.8}
  const jobs=contact.map(id=>({id,arm:group,spec}))
  return trials(replace,jobs,revision,opts)
}
if(import.meta.main)run(options())

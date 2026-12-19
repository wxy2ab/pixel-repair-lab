// Search only the remaining fixed training seats. Reconstruct the controller
// from its configuration and require an exact command prefix from turn one.
import assert from 'node:assert/strict'
import {join,dirname} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {design,experiment} from './mistvale-evolution-sentry-hard-games.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {previous,home,history,sample} from './mistvale-evolution-truce-next-audit.mjs'
import {options} from './mistvale-evolution-sequence-hard-games.mjs'
export {previous,home,options}
export const source='07a45d3d795477c08079787e6ba939956312532227041fa62a874c30ce27891f'
const revision=version([import.meta.url,...['truce-next-audit','sequence-hard-wave','sequence-hard-menu',
  'sentry-hard-games','crossfire-hard-policy','rendezvous-play'].map(s=>'mistvale-evolution-'+s+'.mjs')])
export function sources(){
  const {all,jobs}=history()
  const a=all.find(t=>t.id==='5-50'&&t.mode==='sequence-07a45d3d7954-curtain-7')
  const {id,seat}=a,job=jobs.find(t=>t.id===id)
  const plan=read(join(root,dirname(dirname(a.file)),'plan.json'))
  assert.equal(digest(plan),source)
  const controller=plan.targets.find(t=>t.id===id&&t.arm===a.arm)
  assert.ok(controller)
  const {data,link,log}=sample(a)
  assert.equal(link,digest([digest([source,controller]),data,log]))
  return {roots:{[id]:{job,data,link,controller,actual:outcome(data,seat)}}}
}
export function campaign(play,proposals,code,opts){
  const {roots}=sources()
  const tasks=proposals.map(t=>({id:'5-50',...t}))
  const db=design(roots,tasks,{previous,source,revision,code})
  db.dir=join(home,db.key)
  for(const t of db.all)t.file=join(db.dir,t.task.arm,t.job.id+'.json.gz')
  return experiment(db,play,opts)
}

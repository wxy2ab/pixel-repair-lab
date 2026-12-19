import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {previous,design as base} from './mistvale-evolution-tempo-hard-games.mjs'
import {run as phase,branch} from './mistvale-evolution-tempo-hard-phase.mjs'
import {experiment} from './mistvale-evolution-sentry-hard-games.mjs'
import {command} from './mistvale-evolution-relief-hard-hire.mjs'
const revision=version([import.meta.url,...['relief-hard-hire','tempo-hard-games','tempo-hard-phase',
  'tempo-hard-pivot','sentry-hard-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const home=join(root,'training/mistvale/evolution/relief-hard')
export {previous,experiment,branch}
export const id='2-80'
export function design(roots,choices,version){
  const db=base(roots,choices,{revision,version})
  db.dir=join(home,db.key)
  for(const t of db.all)t.file=join(db.dir,t.task.arm,t.job.id+'.json.gz')
  return db
}
export function parents(){
  const s=phase({verify:true})
  return {[id]:branch(s,id,'strong','phase')}
}
export function run(opts={}){
  const choices=[['hire',23,3,0],['blend',27,1,14],['guard',30,3,0],['veteran',35,3,0]]
    .map(([arm,start,n,keep])=>({id,arm,start,spec:{n,keep,span:15,escort:arm==='guard'}}))
  return experiment(design(parents(),choices,revision),command,opts)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)

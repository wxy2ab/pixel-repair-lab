import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {design,id,experiment,branch,parents,run as hire} from './mistvale-evolution-relief-hard-games.mjs'
import {coordinate} from './mistvale-evolution-relief-hard-wall.mjs'
import {command} from './mistvale-evolution-relief-hard-hire.mjs'
import {instruct} from './mistvale-evolution-tempo-hard-pivot.mjs'
const revision=version([import.meta.url,...['relief-hard-games','relief-hard-wall','relief-hard-hire',
  'tempo-hard-pivot','contact-field','circuit-relief-initiative','pressure-hold'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function tactics(M,ctx,model,task,log){
  const c=task.controller
  const prior=c.hire?command(M,ctx,model,c.hire,log):instruct(M,ctx,model,c.phase,log)
  return coordinate(M,ctx,prior,task,log)
}
export function run(opts={}){
  const plans=[['volley',35,4,0,true],['wall',35,4,3,true],['strike',36,6,0,false],['relief',31,4,3,true]]
  const choices=plans.map(([arm,start,volley,cover,bows])=>({id,start,arm,spec:{volley,cover,bows,span:14}}))
  return experiment(design(parents(),choices,revision),tactics,opts)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)

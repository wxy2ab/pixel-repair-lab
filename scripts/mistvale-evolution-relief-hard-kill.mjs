import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {design,id,experiment,branch} from './mistvale-evolution-relief-hard-games.mjs'
import {run as rush} from './mistvale-evolution-relief-hard-force.mjs'
import {finish} from './mistvale-evolution-relief-hard-aim.mjs'
const revision=version([import.meta.url,...['relief-hard-games','relief-hard-rush','relief-hard-force',
  'relief-hard-aim','expedition-end-policy','rally-field-policy'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function run(opts={}){
  const roots={[id]:branch(rush({verify:true}),id,'direct','raid')}
  const plans=[['angle',false,true],['surge',true,false],['burst',true,true]]
  const choices=plans.map(([arm,save,max])=>({id,arm,start:35,spec:{save,max,delay:1}}))
  return experiment(design(roots,choices,revision),finish,opts)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)

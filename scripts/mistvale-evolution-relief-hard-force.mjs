import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {design,id,experiment,branch,run as hire} from './mistvale-evolution-relief-hard-games.mjs'
import {raid} from './mistvale-evolution-relief-hard-rush.mjs'
const revision=version([import.meta.url,...['relief-hard-games','relief-hard-rush','relief-hard-hire',
  'tempo-hard-pivot','outrider-wing','expedition-end-policy'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function retained(){
  const root=hire({verify:true})
  return {[id]:branch(root,id,'guard','guard')}
}
export function run(opts={}){
  const plans=[['rush',32,'large',11,1,false],['flank',33,'small',9,-1,false],
    ['direct',35,'large',12,-1,false],['free',31,'large',7,1,true]]
  const choices=plans.map(([arm,start,prefer,width,axis,free])=>({id,start,arm,
    spec:{prefer,width,axis,keep:2,refill:3,free,span:13}}))
  return experiment(design(retained(),choices,revision),raid,opts)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)

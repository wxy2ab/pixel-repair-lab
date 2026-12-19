import {version} from './mistvale-evolution-jobs.mjs'
import {build} from './mistvale-evolution-bastion-hard-build.mjs'
import {trials,choices} from './mistvale-evolution-bastion-hard-source.mjs'
const revision=version([import.meta.url,'mistvale-evolution-bastion-hard-build.mjs',
  'mistvale-evolution-bastion-hard-source.mjs'])
export function run(opts={}){
  const jobs=[['same',2],['prior',1],['later',3],['defer',5],['final',6],
    ['mill',2,'mill'],['forge',2,'forge'],['hall',2,'hall']]
  return trials(build,jobs.map(([arm,start,site='sanctum'])=>({id:'7-26',arm,start,spec:{site}})),revision,opts)
}
if(import.meta.main)run(choices())

// Retest only seats where the fixed first-three-round window improved.
// The engagement plans have no access to those training labels.
import {version} from './mistvale-evolution-jobs.mjs'
import {limit} from './mistvale-evolution-crossfire-hard-gate.mjs'
import {options,trials} from './mistvale-evolution-crossfire-hard-games.mjs'
const revision=version([import.meta.url,...['crossfire-hard-gate','crossfire-hard-games',
  'crossfire-hard-policy'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function run(opts={}){
  const jobs=[['4-65',5,2,4],['1-20',5,2,4],['4-65',4,4,0],['1-20',4,4,0],['1-119',5,2,3]]
  return trials(limit,jobs.map(([id,radius,hold,max])=>({id,arm:max?'chain':'deep',
    spec:{radius,hold,max,span:4,lord:20,cost:.5}})),revision,opts)
}
if(import.meta.main)run(options())

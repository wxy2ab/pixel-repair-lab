// Preserve a strong opening and shorten the point of the next exchange.
// Deltas are selected from old archived relative rounds. No future data
// enters the actual choice of a firing line, attacker or opponent.
import {version} from './mistvale-evolution-jobs.mjs'
import {limit} from './mistvale-evolution-crossfire-hard-gate.mjs'
import {trials,options} from './mistvale-evolution-crossfire-hard-games.mjs'
const revision=version([import.meta.url,...['crossfire-hard-gate','crossfire-hard-policy',
 'crossfire-hard-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function run(opts={}){
  const jobs=[['6-39',4,5,4],['2-103',6,6,3],['1-125',4,4,5],['6-39',3,7,5],
    ['1-53',1,6,3],['6-39',5,4,4],['1-125',6,6,4]]
  return trials(limit,jobs.map(([id,offset,radius,hold])=>({id,offset,arm:'stop-'+offset,
    spec:{radius,hold,max:0}})),revision,opts)
}
if(import.meta.main)run(options())

import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {isMainThread} from 'node:worker_threads'
import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {supply} from './mistvale-evolution-duty-supply.mjs'

const modes=['supply','supply-first','supply-flank']
export const trials=experiment(new URL(import.meta.url),['duty-supply','duty-first','duty-flank'],modes,supply)
if(import.meta.main&&isMainThread){
  const {values:o}=parseArgs({options:{mode:{type:'string',default:modes.join(',')},
    threads:{type:'string',default:'3'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  const jobs=trials.setup('hard','supply').jobs
  for(const {proof} of jobs)assert.deepEqual(proof.pool.champion,{schema:1,stage:0,heads:{}})
  for(const mode of o.mode.split(','))await trials.run({...o,group:'hard',mode,threads:Number(o.threads)})
}

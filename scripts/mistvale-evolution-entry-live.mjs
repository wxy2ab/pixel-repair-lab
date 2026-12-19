import assert from 'node:assert/strict'
import {isMainThread} from 'node:worker_threads'
import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'
import {trained as predictor} from './mistvale-evolution-march-fit.mjs'
import {frozen} from './mistvale-evolution-entry-fit.mjs'
import {entry,entryChoice} from './mistvale-evolution-entry-policy.mjs'

const {brain,plan:student}=trained(),{model:march}=predictor()
const {gate,key,plan}=frozen()
assert.equal(key,'3d12891a41a79a760e1956cb25a77494e0c96eeba0b7bebecf0a8a545b08a734')
export function player(M,ctx,model){
  return entry(M,ctx,{...model,march},brain,input=>entryChoice(input,gate))
}
export const trials=experiment(new URL(import.meta.url),['entry-policy','entry-fit','entry-data',
  'joint-brain','joint-policy','joint-orders','joint-search','march-field','rendezvous-sight'],['entry'],player)
export function fresh(group){
  assert.match(group,/^dev-\d+$/)
  const {jobs}=trials.setup(group,'entry'),used=new Set([...plan.maps,...student.terrains])
  for(const job of jobs)assert.ok(!used.has(job.base.terrain))
}
if(import.meta.main&&isMainThread){
  const i=process.argv.indexOf('--group')
  assert.ok(i>=0,'Select a development batch')
  for(const group of process.argv[i+1].split(','))fresh(group)
  await trials.cli()
}

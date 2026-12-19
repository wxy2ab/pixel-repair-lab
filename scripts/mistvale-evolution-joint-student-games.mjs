import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {isMainThread} from 'node:worker_threads'
import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'
import {trained as predictor} from './mistvale-evolution-march-fit.mjs'
import {student} from './mistvale-evolution-joint-brain.mjs'

const frozen=trained(),march=predictor()
assert.equal(digest(frozen.brain),'774ae7faf8fc76e741c3e10e8ec3d4041f0493fffe13ad98f8618537e26437e0')
assert.equal(digest(frozen.plan),'e703f1237c6161722828de9b2318abe12052d2dac34949aa5f44772aa7d21b42')
assert.deepEqual(frozen.plan.model[1],march.seal)
export function player(M,ctx,model){
  return student(M,ctx,{...model,march:march.model},frozen.brain)
}
export const trials=experiment(new URL(import.meta.url),['joint-brain','joint-search','joint-policy',
  'joint-orders','joint-fit','march-field','duty-line','duty-support','duty-roster','duty-stay',
  'duty-flank','duty-lord','rendezvous-front','rendezvous-sight'],['student'],player)
export function unseen(group){
  assert.match(group,/^dev-[0-9]+$/)
  const {jobs}=trials.setup(group,'student')
  for(const job of jobs)assert.ok(!frozen.plan.terrains.includes(job.base.terrain))
}
if(isMainThread&&import.meta.main){
  const k=process.argv.indexOf('--group')
  assert.ok(k>=0,'Specify a development batch')
  for(const group of process.argv[k+1].split(','))unseen(group)
  await trials.cli()
}

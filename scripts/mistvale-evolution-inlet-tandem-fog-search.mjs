import {isMainThread} from 'node:worker_threads'
import {benchmark} from './mistvale-evolution-inlet-tandem-fog-bench.mjs'
import {pursuit} from './mistvale-evolution-inlet-tandem-fog-policy.mjs'
const choices=[-1,1].flatMap(arc=>[-1,1].flatMap(axis=>[1,4,6].map(radius=>({
  name:(arc>0?'south':'north')+(axis>0?'east':'west')+radius,arc,axis,radius,escape:true,guard:radius===6
}))))
const run=benchmark(new URL(import.meta.url),choices,pursuit)
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))

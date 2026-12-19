import {isMainThread} from 'node:worker_threads'
import {benchmark} from './mistvale-evolution-inlet-tandem-bench.mjs'
import {tandem} from './mistvale-evolution-inlet-tandem-policy.mjs'

const choices=[
  {name:'trot',count:0,gate:16,standoff:16,save:true},
  {name:'fleet',count:0,gate:10,standoff:16,save:true},
  {name:'near',count:1,gate:0,standoff:15,save:true},
  {name:'rally',count:1,gate:16,standoff:15,save:true},
  {name:'charge',count:1,gate:12,standoff:18,duo:true},
  {name:'escort',count:2,gate:12,standoff:18,duo:true,shared:true},
  {name:'guard',count:1,gate:12,standoff:15,save:true,vigor:true},
  {name:'relay',count:2,gate:12,standoff:17,save:true},
  {name:'first',count:2,gate:12,standoff:15,save:true,duo:true,reverse:true},
  {name:'rush',count:2,gate:0,standoff:16,save:true,duo:true},
  {name:'twin',count:2,gate:14,standoff:17,save:true,duo:true,archer:true},
  {name:'eager',count:2,gate:14,standoff:12,duo:true,archer:true,shared:true}
]
const run=benchmark(new URL(import.meta.url),choices,tandem)
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))

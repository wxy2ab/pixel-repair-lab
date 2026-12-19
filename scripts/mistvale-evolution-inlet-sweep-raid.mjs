// Matched extension. Keep the two-turn needle opening and release the
// full army, production and siege decision back to V13.12 from turn seven.
import {isMainThread} from 'node:worker_threads'
import {comparison,training} from './mistvale-evolution-tideline-bench.mjs'
import {sweep,options} from './mistvale-evolution-inlet-sweep-policy.mjs'
import {boards} from './mistvale-evolution-inlet-sweep.mjs'
const run=comparison(new URL(import.meta.url),sweep)
export const raid={...options.needle,stop:6}
if(import.meta.main&&isMainThread){
  const verify=process.argv.includes('--verify'),again=process.argv.includes('--rerun')
  await run({ref:training,maps:boards(),options:{raid},threads:3,verify,again})
}

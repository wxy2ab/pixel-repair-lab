import {isMainThread} from 'node:worker_threads'
import {plans,duel} from './mistvale-evolution-inlet-duel.mjs'
import {ref,sample} from './mistvale-evolution-inlet-panel.mjs'
import {incumbent} from './mistvale-evolution-tideline-race.mjs'
import {comparison} from './mistvale-evolution-tideline-bench.mjs'

const run=comparison(new URL(import.meta.url),duel)
if(import.meta.main&&isMainThread){
  const {plan}=sample(+process.argv[2],+process.argv[3])
  const maps=plan.maps.filter(m=>m.players===2)
  await run({ref,maps,parameters:incumbent(),options:plans,verify:process.argv.includes('--verify'),again:process.argv.includes('--rerun')})
}

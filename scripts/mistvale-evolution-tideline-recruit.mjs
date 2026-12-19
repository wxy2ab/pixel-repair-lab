import {isMainThread} from 'node:worker_threads'
import {blocks,comparison,training} from './mistvale-evolution-tideline-bench.mjs'
import {plans,enlist} from './mistvale-evolution-tideline-draft.mjs'

const run=comparison(new URL(import.meta.url),enlist)
if(isMainThread&&import.meta.main){
  const [first,last]=process.argv.slice(2,4).map(Number)
  const maps=blocks(training,['leaders-limited','eliminate-limited'],first,last)
  await run({ref:training,maps,options:plans,verify:process.argv.includes('--verify'),again:process.argv.includes('--rerun')})
}

import {isMainThread} from 'node:worker_threads'
import {blocks,comparison,training} from './mistvale-evolution-tideline-bench.mjs'
import {routes,grow} from './mistvale-evolution-tideline-growth.mjs'

const run=comparison(new URL(import.meta.url),grow)
if(isMainThread&&import.meta.main){
  const [first,last]=process.argv.slice(2,4).map(Number)
  const maps=blocks(training,['leaders-limited','eliminate-limited'],first,last)
  await run({ref:training,maps,options:routes,verify:process.argv.includes('--verify'),again:process.argv.includes('--rerun')})
}

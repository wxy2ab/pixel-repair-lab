import {isMainThread} from 'node:worker_threads'
import assert from 'node:assert/strict'
import {series} from './mistvale-evolution-cairn-series.mjs'
import {sealed} from './mistvale-evolution-cairn-maps.mjs'
import {shelter,responses} from './mistvale-evolution-cairn-shelter.mjs'
import {model} from './mistvale-evolution-cairn-fit.mjs'

// Operational question: full guard vs unchanged controller. Additional
// executions isolate the effects of reserves and early rally orders.
const run=series(new URL(import.meta.url),(P,ctx,spec,record,base,m,q)=>shelter(P,ctx,base,m,q,record))
if(isMainThread&&import.meta.main){
  const risk=model(63),bank=sealed()
  const maps=bank.maps.filter(m=>m.index<=14812&&m.config.victory==='leaders'&&!m.config.townLimits?.actions)
  assert.equal(maps.length,72)
  await run({maps,source:{key:risk.key,bank:bank.key,primary:'braceVsBase'},model:risk.m,options:responses,split:'dev',
    verify:process.argv.includes('--verify'),rerun:process.argv.includes('--rerun')})
}

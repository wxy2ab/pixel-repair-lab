// Confirm on a disjoint ordinal in each (batch, objective, player count)
// stratum. The only activation test reads the start of our own fifth turn.
import {isMainThread} from 'node:worker_threads'
import {blocks,comparison,training} from './mistvale-evolution-tideline-bench.mjs'
import {plans} from './mistvale-evolution-tideline-draft.mjs'
import {release} from './mistvale-evolution-tideline-gate.mjs'

export function conditional(M,ctx,base,record,q){
  let activate=false
  const unlocked=release(M,ctx,base,record,q)
  return v=>{
    if(v.round===5){
      activate=M.recruitCells(v).length===0
      record({round:v.round,activate})
    }
    return activate?unlocked(v):base(v)
  }
}
const run=comparison(new URL(import.meta.url),conditional)
if(import.meta.main&&isMainThread){
  const first=Number(process.argv[2])
  if(![1,2,3].includes(first))throw Error('Choose a new stratum ordinal between 1 and 3')
  const maps=blocks(training,['leaders-limited','eliminate-limited'],first,first+1)
  await run({ref:training,maps,options:plans,verify:process.argv.includes('--verify'),again:process.argv.includes('--rerun')})
}

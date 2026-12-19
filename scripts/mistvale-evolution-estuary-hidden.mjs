import {isMainThread} from 'node:worker_threads'
import {series} from './mistvale-evolution-estuary-series.mjs'
import {field} from './mistvale-evolution-estuary-force.mjs'
import {sample} from './mistvale-evolution-cairn-arena.mjs'
import {model} from './mistvale-evolution-cairn-fit.mjs'

import {styles} from './mistvale-evolution-estuary-contact.mjs'
import {responses} from './mistvale-evolution-cairn-shelter.mjs'
const strike=styles.contact.strike
export const hidden={
  flank:{march:{shift:6,radius:6},strike,guard:responses.brace},
  reach:{march:{runner:'bow',until:8,reveal:5},strike}
}
const run=series(new URL(import.meta.url),field)
export async function trial(first,last,verify=false,rerun=false){
  const {key,m}=model(63)
  return run({maps:(await sample(first,last)).filter(t=>t.config.fog==='all'),source:key,model:m,options:hidden,split:'search',verify,rerun})
}
if(isMainThread&&import.meta.main)await trial(+process.argv[2],+process.argv[3],process.argv.includes('--verify'),process.argv.includes('--rerun'))

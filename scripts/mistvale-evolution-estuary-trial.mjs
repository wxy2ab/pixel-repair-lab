import {isMainThread} from 'node:worker_threads'
import {series} from './mistvale-evolution-estuary-series.mjs'
import {styles,playStyle} from './mistvale-evolution-estuary-contact.mjs'
import {sample} from './mistvale-evolution-cairn-arena.mjs'
import {model} from './mistvale-evolution-cairn-fit.mjs'

const run=series(new URL(import.meta.url),playStyle)
export async function trial(first,last,verify=false,rerun=false){
  const {key,m}=model(63)
  return run({maps:await sample(first,last),source:key,model:m,options:styles,split:'search',verify,rerun})
}
if(isMainThread&&import.meta.main)await trial(+process.argv[2],+process.argv[3],process.argv.includes('--verify'),process.argv.includes('--rerun'))

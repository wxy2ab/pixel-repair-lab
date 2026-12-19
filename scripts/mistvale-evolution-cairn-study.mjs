import {isMainThread} from 'node:worker_threads'
import assert from 'node:assert/strict'
import {series} from './mistvale-evolution-cairn-series.mjs'
import {sample} from './mistvale-evolution-cairn-arena.mjs'
import {shelter,responses} from './mistvale-evolution-cairn-shelter.mjs'
import {model} from './mistvale-evolution-cairn-fit.mjs'
const run=series(new URL(import.meta.url),(P,ctx,spec,record,base,m,q)=>shelter(P,ctx,base,m,q,record))
if(isMainThread&&import.meta.main){
  const first=Number(process.argv[2]??52),last=Number(process.argv[3]??54)
  const {key,m}=model(51)
  assert.ok(first>51)
  await run({maps:await sample(first,last),source:key,model:m,options:responses,split:'search',
    verify:process.argv.includes('--verify'),rerun:process.argv.includes('--rerun')})
}

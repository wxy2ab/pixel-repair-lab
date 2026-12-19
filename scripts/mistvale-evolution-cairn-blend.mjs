import {isMainThread} from 'node:worker_threads'
import assert from 'node:assert/strict'
import {series} from './mistvale-evolution-cairn-series.mjs'
import {sample} from './mistvale-evolution-cairn-arena.mjs'
import {shelter,responses} from './mistvale-evolution-cairn-shelter.mjs'
import {command,modes} from './mistvale-evolution-sally-chance.mjs'
import {model} from './mistvale-evolution-cairn-fit.mjs'

export const recipes={
  raider:{attack:modes.raider},
  watch:{attack:{...modes.raider,blind:0}},
  brace:{guard:responses.brace},keep:{guard:responses.keep},
  mix:{attack:modes.raider,guard:responses.brace},
  hold:{attack:modes.raider,guard:responses.keep}
}
export function blend(M,ctx,spec,record,base,m,q){
  const attack=q.attack?command(M,ctx,spec,record,q.attack):base
  return q.guard?shelter(M,ctx,attack,m,q.guard,record):attack
}
const run=series(new URL(import.meta.url),blend)
export async function block(first,last,verify=false,rerun=false){
  assert.ok(first>=64&&last>=first)
  const {key,m}=model(63)
  return run({maps:await sample(first,last),source:key,model:m,options:recipes,split:'search',verify,rerun})
}
if(isMainThread&&import.meta.main){
  await block(Number(process.argv[2]),Number(process.argv[3]),process.argv.includes('--verify'),process.argv.includes('--rerun'))
}

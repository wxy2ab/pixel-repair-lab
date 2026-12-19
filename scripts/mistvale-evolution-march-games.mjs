import assert from 'node:assert/strict'
import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {trained} from './mistvale-evolution-march-fit.mjs'
import {march} from './mistvale-evolution-march-policy.mjs'

const frozen=trained()
assert.equal(frozen.seal.model,'d402e0d95980cb190cb3e53594eadf506b1c2f891112480c6615ee6209da6089')
export function player(M,ctx,model){
  return march(M,ctx,{...model,march:frozen.model},'first')
}
export const trials=experiment(new URL(import.meta.url),
  ['duty-first','march-fit','march-field','march-policy'],['march'],player)
if(import.meta.main)await trials.cli()

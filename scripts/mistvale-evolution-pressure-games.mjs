import assert from 'node:assert/strict'
import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {frozen} from './mistvale-evolution-pressure-fit.mjs'
import {pilot} from './mistvale-evolution-pressure-policy.mjs'

const {model,key}=frozen()
assert.equal(key,'43a1efc261eb3cbbd3faa32eaf3f2ccdf46eb332d9bb80a34c6276765af66463')
export const trials=experiment(new URL(import.meta.url),['pressure-policy','pressure','pressure-fit',
  'pressure-data','contact-field','vigil-intent-signal','adaptive-driver','reactive-format'],
  ['divert'],(M,ctx)=>pilot(M,ctx,model))
if(import.meta.main)await trials.cli()

import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {paired} from './mistvale-evolution-duty-supply-tandem.mjs'
export const trials=experiment(new URL(import.meta.url),['duty-supply','duty-supply-tandem','duty-first',
  'duty-tandem','duty-line','duty-roster','duty-support','contact-field','role-matrix','role-moves'],
  ['supply-tandem'],paired)
if(import.meta.main)await trials.cli()

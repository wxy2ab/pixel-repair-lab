import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {tandem} from './mistvale-evolution-duty-tandem.mjs'

export const trials=experiment(new URL(import.meta.url),['duty-first','duty-tandem','duty-line','duty-roster',
  'duty-support','contact-field','role-matrix','role-moves'],['tandem'],tandem)
if(import.meta.main)await trials.cli()

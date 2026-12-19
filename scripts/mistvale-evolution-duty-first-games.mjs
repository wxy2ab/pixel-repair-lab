import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {firstDuty} from './mistvale-evolution-duty-first.mjs'
export const trials=experiment(new URL(import.meta.url),['duty-first'],['first','close'],firstDuty)
if(import.meta.main)await trials.cli()

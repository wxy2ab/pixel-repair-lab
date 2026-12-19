import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {start} from './mistvale-evolution-duty-lord.mjs'
export const trials=experiment(new URL(import.meta.url),['duty-lord'],['shelter'],start)
if(import.meta.main)await trials.cli()

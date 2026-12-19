import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {flank} from './mistvale-evolution-duty-flank.mjs'
export const trials=experiment(new URL(import.meta.url),['duty-flank'],['flank'],flank)
if(import.meta.main)await trials.cli()

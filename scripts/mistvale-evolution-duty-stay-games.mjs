import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {stay} from './mistvale-evolution-duty-stay.mjs'
export const trials=experiment(new URL(import.meta.url),['duty-first','duty-stay'],['stay'],stay)
if(import.meta.main)await trials.cli()

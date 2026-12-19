import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {volley} from './mistvale-evolution-duty-volley.mjs'
export const trials=experiment(new URL(import.meta.url),['duty-volley','duty-engage'],['volley'],volley)
if(import.meta.main)await trials.cli()

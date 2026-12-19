import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {muster} from './mistvale-evolution-muster-policy.mjs'

export const trials=experiment(new URL(import.meta.url),['muster-field','muster-policy','joint-boost','joint-reach'],['muster'],muster)
if(import.meta.main)await trials.cli()

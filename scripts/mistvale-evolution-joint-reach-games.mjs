import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {reach} from './mistvale-evolution-joint-reach.mjs'

export const trials=experiment(new URL(import.meta.url),['joint-reach'],['reach'],reach)
if(import.meta.main)await trials.cli()

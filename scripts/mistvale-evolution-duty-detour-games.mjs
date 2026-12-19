import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {detour} from './mistvale-evolution-duty-detour.mjs'

export const trials=experiment(new URL(import.meta.url),['duty-first','duty-detour'],['second','third'],detour)
if(import.meta.main)await trials.cli()

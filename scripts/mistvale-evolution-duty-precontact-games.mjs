import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {precontact} from './mistvale-evolution-duty-precontact.mjs'
export const trials=experiment(new URL(import.meta.url),['duty-precontact','duty-first','duty-stay',
  'rendezvous-screen'],['precontact'],precontact)
if(import.meta.main)await trials.cli()

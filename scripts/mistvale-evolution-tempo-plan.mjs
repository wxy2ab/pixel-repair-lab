// Lock objectives independently of the optimizer and before reading later outcomes.
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {folder,checkpoint} from './mistvale-evolution-sentry-cycle.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,sequence} from './mistvale-evolution-tempo-data.mjs'

export const plan={
  prefix:sequence.slice(0,5), prefixEnd:checkpoint(2).key,
  source:folder.split(/[\\/]/).at(-1), test:sequence.slice(5),
  opponents:['v1312','shared','shared','shared'], unit:'full commands including common prefix',
  budgets:[10000,25000,50000], primary:25000,
  rescue:'first cover more maps with zero staged victories, then more distinct rescued seats',
  refine:'separate budget for shorter wins, ties broken by fewer deaths, retain parent on regression',
  controls:['classic','short','rate','learned','combined','prior'],
  treatments:['tempo','noMap','noSignal','fixed','full'],
  method:'smooth empirical success and price per arm with coarse pressure, role, contact, parent duration, map coverage and paid retries',
  update:'tempo, noMap and noSignal each learn only from their own two primary allocations after the prefix. fixed keeps the prefix. full, prior and old controls can learn from all preceding trials.',
  live:'each decision family evaluated in isolation using public features only, keep on nonpositive gain. Never chain independent counterfactuals.',
  claim:'training forward replay only. Report every block. Prior schedule and learned are primary references. No automatic promotion.'
}
export const key=digest(plan)
export const dir=join(home,'plans',key)
if(import.meta.main){write(dir,'plan',plan,process.argv.includes('--verify'));console.log(dir)}

import {isMainThread} from 'node:worker_threads'
import {benchmark} from './mistvale-evolution-inlet-tandem-trio-bench.mjs'
import {trio} from './mistvale-evolution-inlet-tandem-trio-policy.mjs'

const choices=[
  {
    "count": 2,
    "gate": 0,
    "standoff": 14,
    "start": 1,
    "save": true,
    "pass": true,
    "name": "early"
  },
  {
    "count": 2,
    "gate": 0,
    "standoff": 14,
    "start": 3,
    "save": true,
    "pass": true,
    "name": "late"
  },
  {
    "count": 2,
    "gate": 0,
    "standoff": 14,
    "start": 2,
    "save": true,
    "pass": true,
    "name": "dual",
    "helper": true
  },
  {
    "count": 2,
    "gate": 0,
    "standoff": 14,
    "start": 2,
    "save": true,
    "pass": true,
    "name": "both",
    "duo": true,
    "reverse": true
  },
  {
    "count": 2,
    "gate": 0,
    "standoff": 14,
    "start": 2,
    "save": true,
    "pass": true,
    "name": "trained",
    "school": 5
  },
  {
    "count": 2,
    "gate": 0,
    "standoff": 14,
    "start": 2,
    "save": true,
    "pass": true,
    "name": "attack",
    "school": 4,
    "duo": true
  },
  {
    "count": 2,
    "gate": 0,
    "standoff": 14,
    "start": 3,
    "save": true,
    "pass": true,
    "name": "support",
    "school": 5,
    "helper": true
  },
  {
    "count": 2,
    "gate": 0,
    "standoff": 14,
    "start": 1,
    "save": true,
    "pass": true,
    "name": "single",
    "school": 5,
    "one": true
  },
  {
    "count": 1,
    "gate": 0,
    "standoff": 14,
    "start": 2,
    "save": true,
    "pass": true,
    "name": "flurry",
    "school": 4
  },
  {
    "count": 2,
    "gate": 14,
    "standoff": 14,
    "start": 2,
    "save": true,
    "pass": true,
    "name": "safe",
    "school": 5,
    "helper": true
  }
]
const run=benchmark(new URL(import.meta.url),choices,trio)
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))

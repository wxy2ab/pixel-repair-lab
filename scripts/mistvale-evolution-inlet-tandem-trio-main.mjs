import {isMainThread} from 'node:worker_threads'
import {benchmark} from './mistvale-evolution-inlet-tandem-trio-bench.mjs'
import {trio} from './mistvale-evolution-inlet-tandem-trio-launch.mjs'

const choices=[
  {
    "count": 1,
    "gate": 0,
    "standoff": 14,
    "start": 2,
    "school": 4,
    "save": true,
    "pass": true,
    "name": "spurs",
    "branch": 1
  },
  {
    "count": 1,
    "gate": 0,
    "standoff": 14,
    "start": 2,
    "school": 4,
    "save": true,
    "pass": true,
    "name": "fast",
    "cheap": true
  },
  {
    "count": 1,
    "gate": 0,
    "standoff": 14,
    "start": 2,
    "school": 4,
    "save": false,
    "pass": true,
    "name": "force",
    "cheap": true
  },
  {
    "count": 1,
    "gate": 0,
    "standoff": 14,
    "start": 2,
    "school": 4,
    "save": false,
    "pass": true,
    "name": "thrust",
    "cheap": true,
    "branch": 1
  },
  {
    "count": 1,
    "gate": 0,
    "standoff": 14,
    "start": 2,
    "school": 4,
    "save": false,
    "pass": true,
    "name": "combined",
    "duo": true,
    "cheap": true
  },
  {
    "count": 1,
    "gate": 0,
    "standoff": 14,
    "start": 2,
    "school": 4,
    "save": true,
    "pass": true,
    "name": "duet",
    "duo": true,
    "cheap": true
  },
  {
    "count": 1,
    "gate": 0,
    "standoff": 14,
    "start": 2,
    "school": 4,
    "save": true,
    "pass": true,
    "name": "supply",
    "pause": 1,
    "evade": true
  },
  {
    "count": 1,
    "gate": 0,
    "standoff": 14,
    "start": 2,
    "school": 4,
    "save": false,
    "pass": true,
    "name": "march",
    "pause": 1,
    "evade": true
  },
  {
    "count": 1,
    "gate": 0,
    "standoff": 14,
    "start": 2,
    "school": 4,
    "save": false,
    "pass": true,
    "name": "assault",
    "pause": 1,
    "branch": 1,
    "duo": true,
    "evade": true
  },
  {
    "count": 1,
    "gate": 0,
    "standoff": 14,
    "start": 2,
    "school": 4,
    "save": true,
    "pass": true,
    "name": "power",
    "pause": 1,
    "branch": 1,
    "duo": true,
    "reverse": true,
    "evade": true
  }
]
const run=benchmark(new URL(import.meta.url),choices,trio)
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))

import {isMainThread} from 'node:worker_threads'
import {benchmark} from './mistvale-evolution-inlet-tandem-bench.mjs'
import {handoff} from './mistvale-evolution-inlet-tandem-handoff.mjs'

const choices=[
  {
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "start": 3,
    "save": true,
    "drain": true,
    "name": "frugal",
    "defer": true
  },
  {
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "start": 3,
    "save": true,
    "drain": true,
    "name": "pass",
    "pass": true
  },
  {
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "start": 3,
    "save": true,
    "drain": true,
    "name": "runner",
    "defer": true,
    "pass": true
  },
  {
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "start": 3,
    "save": true,
    "drain": true,
    "name": "forward",
    "push": 14
  },
  {
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "start": 3,
    "save": true,
    "drain": true,
    "name": "screen",
    "push": 15,
    "pass": true
  },
  {
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "start": 3,
    "save": true,
    "drain": true,
    "name": "join",
    "push": 13,
    "defer": true,
    "pass": true
  },
  {
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "start": 4,
    "save": true,
    "drain": true,
    "name": "flank",
    "defer": true,
    "pass": true
  },
  {
    "count": 2,
    "gate": 0,
    "standoff": 14,
    "start": 3,
    "save": true,
    "drain": true,
    "name": "stagger",
    "defer": true,
    "pass": true
  },
  {
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "start": 3,
    "save": false,
    "drain": true,
    "name": "attack",
    "defer": true,
    "pass": true
  },
  {
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "start": 3,
    "save": true,
    "drain": true,
    "name": "hold",
    "defer": true,
    "pass": true,
    "shared": true
  }
]
const run=benchmark(new URL(import.meta.url),choices,handoff)
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))

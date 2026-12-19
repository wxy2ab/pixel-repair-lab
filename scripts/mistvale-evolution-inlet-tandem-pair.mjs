import {isMainThread} from 'node:worker_threads'
import {benchmark} from './mistvale-evolution-inlet-tandem-bench.mjs'
import {reserve} from './mistvale-evolution-inlet-tandem-reserve.mjs'

const choices=[
  {
    "name": "lone",
    "reserve": true,
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "save": true
  },
  {
    "name": "wing",
    "reserve": true,
    "keep": true,
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "save": true
  },
  {
    "name": "wind",
    "reserve": true,
    "vigor": true,
    "keep": true,
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "save": true
  },
  {
    "name": "pace",
    "drain": true,
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "save": true
  },
  {
    "name": "gather",
    "drain": true,
    "keep": true,
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "save": true
  },
  {
    "name": "open",
    "drain": true,
    "branch": 1,
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "save": true
  },
  {
    "name": "both",
    "drain": true,
    "shared": true,
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "save": true
  },
  {
    "name": "split",
    "duo": true,
    "reverse": true,
    "keep": true,
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "save": true
  },
  {
    "name": "later",
    "drain": true,
    "start": 3,
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "save": true
  },
  {
    "name": "second",
    "drain": true,
    "start": 4,
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "save": true
  },
  {
    "name": "rear",
    "drain": true,
    "start": 5,
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "save": true
  },
  {
    "name": "hold",
    "drain": true,
    "start": 3,
    "keep": true,
    "count": 2,
    "gate": 0,
    "standoff": 16,
    "save": true
  }
]
const run=benchmark(new URL(import.meta.url),choices,reserve)
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))

import {isMainThread} from 'node:worker_threads'
import {benchmark} from './mistvale-evolution-inlet-tandem-stock-bench.mjs'
import {provision} from './mistvale-evolution-inlet-tandem-stock-policy.mjs'
import {choices as original} from './mistvale-evolution-inlet-bridge-surge-v2-transfer.mjs'
const choices=[{"name":"stock"},{"name":"stock-mount","mount":true},{"name":"stock-command","saveOrder":true},{"name":"stock-both","mount":true,"saveOrder":true},{"name":"cache-escort","shift":true,"team":2},{"name":"cache-flex","team":2,"cache":false,"invest":"light"},{"name":"fast","immediate":true},{"name":"fast-mount","immediate":true,"mount":true},{"name":"fast-command","immediate":true,"saveOrder":true},{"name":"fast-both","immediate":true,"mount":true,"saveOrder":true}].map(q=>({...original[0],...q,label:q.name}))
const run=benchmark(new URL(import.meta.url),choices,provision)
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))

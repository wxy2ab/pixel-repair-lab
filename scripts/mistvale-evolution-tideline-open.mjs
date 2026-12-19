import {isMainThread} from 'node:worker_threads'
import {sample,mode,baseline} from './mistvale-evolution-tideline-base.mjs'
if(import.meta.main&&isMainThread){
  const maps=await sample(+process.argv[2],+process.argv[3])
  await baseline(maps.filter(m=>mode(m)==='leaders-open'),'search',process.argv.includes('--verify'),process.argv.includes('--rerun'))
}

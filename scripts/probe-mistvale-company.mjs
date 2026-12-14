import {isMainThread,workerData,parentPort} from 'node:worker_threads'
import {qMap,game,parallel,save} from './mistvale-company-runtime.mjs'
const jobs=Array.from({length:48},(_,i)=>({index:10000+i}))
if(isMainThread)await parallel(new URL(import.meta.url),jobs,Number(process.argv[2]??10))
else for(const {index} of workerData){
  const s=qMap(index)
  const trials=[0,1,2,3,4].map(k=>game(s,()=>k,false,false))
  save('probe-'+index+'.json.gz',{index,trials})
  parentPort.postMessage({size:1})
}

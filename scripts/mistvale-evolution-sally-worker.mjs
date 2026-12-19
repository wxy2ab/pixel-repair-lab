// Preload for the original match script: Node workers inherit the parent's
// environment, but by default receive neither positional CLI argument.
import {isMainThread,workerData} from 'node:worker_threads'
if(isMainThread){
  const mode=process.argv[4]
  if(!['strike','chance','confirmed'].includes(mode))throw Error('Unknown Sally mode')
  process.env.MISTVALE_SALLY_RUN=mode
}else if(typeof workerData==='string'&&workerData.startsWith('sally/')){
  process.argv[4]=process.env.MISTVALE_SALLY_RUN
}

// Counterfactual continuation values. From the same board, play each
// possible first turn to a real terminal result against the same rival.
// Keep training data separate from validation and final game benchmarks.
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {createHash} from 'node:crypto'
import {existsSync,writeFileSync,readFileSync,mkdirSync,renameSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {setTimeout as delay} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {shards,dir,unpack} from './mistvale-front-data.mjs'
const M=globalThis.MV
const path=new URL('returns/',dir)
const jobs=shards.filter(j=>j.split==='train')
const mix=n=>{
  n=Math.imul(n^n>>>16,0x7feb352d)
  n=Math.imul(n^n>>>15,0x846ca68b)
  return (n^n>>>16)>>>0
}
export function playReturns(row){
  const {s,seed}=row
  const {map}=M.makeFront(seed)
  if(map.tiles.join('')!==row.map.tiles.join(''))throw Error('Stale board '+seed)
  const common=mix(seed^0x78c1b35f)
  const rival=M.frontStyles[mix(seed^0x4e1c733e)%5]
  // The continuation is the same for all five branches of this trial.
  const follow=['line','screen',map.mission==='commander'?'spear':map.mission==='hold'?'screen':'wings'][mix(seed^0x36858d)%3]
  const games=M.frontStyles.map(style=>{
    const view=structuredClone(s)
    view.seed=view.rng=common
    let count=0
    while(view.phase==='playing'){
      const policy=view.side?rival:view.round===s.round?style:follow
      if(++count>768||!M.act(view,M.frontAction(view,policy)))throw Error('Stalled rollout '+seed)
    }
    return [Number(view.phase==='won'),view.reason,view.round,count]
  })
  return {seed,common,rival,follow,games}
}
export function readReturns(job,bytes){
  const result=JSON.parse(gunzipSync(readFileSync(new URL(job.file,path))))
  if(result.sha256!==createHash('sha256').update(bytes).digest('hex'))throw Error('Regenerate returns for '+job.file)
  return result.records
}
async function run(){
  const n=Number(process.argv[2]??4)
  if(!Number.isInteger(n)||n<1||n>16)throw Error('Expected 1–16 workers')
  mkdirSync(path,{recursive:true})
  let count=0
  await Promise.all(Array.from({length:n},(_,i)=>new Promise((ok,fail)=>{
    const part=jobs.filter((j,id)=>id%n===i)
    const w=new Worker(new URL(import.meta.url),{workerData:{returns:true,part,wait:process.argv.includes('--wait'),
      resume:process.argv.includes('--resume')}})
    w.on('message',k=>{if((count+=k)%500===0)console.log(count,'boards',count*5,'terminal outcomes')})
    w.on('error',fail)
    w.on('exit',code=>code?fail(Error('Worker failed')):ok())
  })))
}
if(!isMainThread&&workerData?.returns){
  for(const job of workerData.part){
    if(workerData.wait){
      for(let i=0;i<600&&!existsSync(new URL(job.file,dir));i++)await delay(1000)
    }
    const {bytes,rows}=unpack(job)
    if(workerData.resume&&existsSync(new URL(job.file,path)))readReturns(job,bytes)
    else{
      const result={sha256:createHash('sha256').update(bytes).digest('hex'),records:rows.map(playReturns)}
      const temp=new URL(job.file+'.tmp',path)
      writeFileSync(temp,gzipSync(JSON.stringify(result)))
      renameSync(temp,new URL(job.file,path))
    }
    parentPort.postMessage(job.size)
  }
}else if(isMainThread&&process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await run()

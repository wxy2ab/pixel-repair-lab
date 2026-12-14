import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {readFileSync,mkdirSync,writeFileSync,renameSync,existsSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {searchFront} from './mistvale-front-search.mjs'
for(const file of ['campaign','units','creatures','abilities','heroes','studies','tactics','engine','duel-weights','super-duel','front-maps','front-tactics']){
  await import('../games/mistvale/'+file+'.js')
}
const M=globalThis.MV
await import('../games/mistvale/front-model.js')

export const dir=new URL('../training/mistvale/front-v1/',import.meta.url)
export const shards=[]
for(const [split,base,count] of [['train',112000000,8000],['validation',124000000,1000],['test',136000000,1000]]){
  for(let i=0;i<count;i+=125)shards.push({split,start:base+i,size:125,file:split+'-'+String(i/125).padStart(2,'0')+'.jsonl.gz'})
}
function warmup(s,n){
  const path=[]
  for(let i=0;i<n;i++){
    const trial=structuredClone(s),actions=[]
    while(trial.phase==='playing'&&trial.round===s.round){
      const style=M.frontStyles[(s.seed%5+3*i+2*trial.side)%5]
      const a=M.frontAction(trial,style)
      if(actions.length>120||!M.act(trial,a))throw Error('Invalid warmup')
      actions.push(a)
    }
    // Keep the last playable decision even if this continuation loses.
    if(trial.phase!=='playing')break
    path.push(actions)
    s=trial
  }
  return {s,path}
}
export function frontRow(seed){
  const lesson=M.makeFront(seed)
  const n=[0,1,0,2,0,1,0,3,0,2,1][seed%11]
  const {s,path}=warmup(lesson.s,n)
  const initial=JSON.stringify(s)
  const result=searchFront(M,s)
  const candidates=M.frontOptions(s)
  if(initial!==JSON.stringify(s))throw Error('State changed '+seed)
  const alternatives=candidates.map(({style,x})=>{
    const choice=result.ranked.find(r=>r.style===style)
    if(!x.every(Number.isFinite)||!Number.isFinite(choice?.score)||!Number.isFinite(choice.min)||!Number.isFinite(choice.max))
      throw Error('Non-finite row '+seed+' '+JSON.stringify(choice))
    return {x,...choice}
  })
  const {tiles,beacons,waves,limit,required}=lesson.map
  const {nodes,commands,method}=result
  return {seed,meta:lesson.meta,map:{tiles,beacons,waves,limit,required},path,s,method,nodes,commands,alternatives}
}
export function unpack(job){
  const bytes=gunzipSync(readFileSync(new URL(job.file,dir)))
  const lines=bytes.toString().trimEnd().split('\n')
  if(lines.length!==job.size)throw Error('Missing data '+job.file)
  const rows=lines.map((text,i)=>{
    const row=JSON.parse(text)
    if(row.seed!==job.start+i||row.alternatives.length!==M.frontStyles.length)throw Error('Bad row '+row.seed)
    return row
  })
  return {rows,bytes}
}
export async function generateFront(workers,resume=false){
  if(!Number.isInteger(workers)||workers<1||workers>16)throw Error('Use 1–16 workers')
  mkdirSync(dir,{recursive:true})
  const pending=shards.filter(j=>!resume||!existsSync(new URL(j.file,dir)))
  let done=0
  await Promise.all(Array.from({length:workers},(_,i)=>new Promise((resolve,reject)=>{
    const batch=pending.filter((_,index)=>index%workers===i)
    const worker=new Worker(new URL(import.meta.url),{workerData:{front:true,batch}})
    worker.on('message',count=>{done+=count;if(done%500===0)console.log(done,'boards')})
    worker.on('error',reject)
    worker.on('exit',code=>code?reject(Error('Front generation '+code)):resolve())
  })))
}
if(!isMainThread&&workerData?.front){
  for(const j of workerData.batch){
    const data=Array.from({length:j.size},(_,i)=>JSON.stringify(frontRow(j.start+i))).join('\n')+'\n'
    const temp=new URL(j.file+'.tmp',dir)
    writeFileSync(temp,gzipSync(data,{level:5}))
    renameSync(temp,new URL(j.file,dir))
    parentPort.postMessage(j.size)
  }
}

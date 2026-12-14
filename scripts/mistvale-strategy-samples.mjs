import {M,mix,lesson,dir} from './mistvale-strategy-runtime.mjs'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {gzipSync,gunzipSync} from 'node:zlib'
import {readFileSync,writeFileSync,existsSync,mkdirSync,renameSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'

export const jobs=[]
for(const [split,start,count] of [['calibration',0,1500],['train',10000,1800],['validation',20000,300],['test',30000,500]]){
  for(let n=0;n<count;n+=25)jobs.push({split,start:start+n,size:25,file:split+'-'+String(n/25).padStart(3,'0')+'.jsonl.gz'})
}
const n4=x=>Math.round(x*10000)/10000
function parts(s){return s.phase==='playing'?M.strategyParts(s).map(n4):s.phase==='won'?1:-1}
export function playOut(s,plan,index){
  const stream=mix(index^0x76a9561b)
  const copy=M.strategyFork(s,stream)
  let n=M.strategyTurn(copy,plan)
  let t=0
  function step(){
    const i=mix(stream+Math.imul(++t,0x61c88647))
    const reply=M.strategyReplies(copy)[i%3]
    n+=M.strategyTurn(copy,reply)
  }
  if(copy.phase==='playing')step()
  const after=parts(copy)
  while(copy.phase==='playing'){
    if(t>100)throw Error('Runaway continuation')
    step()
  }
  return {after,won:Number(copy.phase==='won'),reason:copy.reason,end:copy.round,commands:n}
}
export function row(index,split){
  const {s,path}=lesson(index)
  const plans=M.strategyShortlist(s,6)
  const before=parts(s)
  if(!plans.length)throw Error('No plans '+index)
  const example={index,s,path,before}
  if(split==='calibration'){
    example.trials=plans.slice(0,4).map(plan=>({plan,...playOut(s,plan,index)}))
  }else{
    // Extend a predetermined sixth of positions to a second complete
    // round, without selecting on the score or any real combat roll.
    example.depth=index%6?2:4
    const search=M.strategySearch(s,{plans,depth:example.depth,samples:2})
    example.stats=search.stats
    example.trials=search.ranked.sort((a,b)=>a.index-b.index).map(({plan,score,values,line,opening})=>{
      const x=M.strategyInputs(s,plan,before)
      return {plan,x,score,values,line,opening,...(split==='train'?{}:playOut(s,plan,index))}
    })
  }
  return example
}
export function readJob(job){
  const data=gunzipSync(readFileSync(new URL(job.file,dir))).toString().trimEnd().split('\n').map(line=>JSON.parse(line))
  if(data.length!==job.size||data.some((r,i)=>r.index!==job.start+i))throw Error('Incomplete '+job.file)
  return data
}
async function generate(){
  const count=Number(process.argv[3]??8)
  if(!Number.isInteger(count)||count<1||count>16)throw Error('Expected 1 to 16 workers')
  const selected=jobs.filter(j=>process.argv[2]?.split(',').includes(j.split))
  if(!selected.length)throw Error('Select calibration, train, validation or test')
  mkdirSync(dir,{recursive:true})
  const todo=selected.filter(j=>!process.argv.includes('--resume')||!existsSync(new URL(j.file,dir)))
  let rows=0
  await Promise.all(Array.from({length:count},(_,i)=>new Promise((ok,fail)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:{strategy:true,batch:todo.filter((_,k)=>k%count===i)}})
    w.on('message',n=>{rows+=n;if(!(rows%100))console.log(rows,'positions')})
    w.on('error',fail)
    w.on('exit',code=>code?fail(Error('Worker '+code)):ok())
  })))
}
if(!isMainThread&&workerData?.strategy){
  if(workerData.batch.some(j=>j.split!=='calibration'))await import('../games/mistvale/strategy-calibration.js')
  for(const j of workerData.batch){
    const body=Array.from({length:j.size},(_,i)=>JSON.stringify(row(j.start+i,j.split))).join('\n')+'\n'
    const tmp=new URL(j.file+'.tmp',dir)
    writeFileSync(tmp,gzipSync(body))
    renameSync(tmp,new URL(j.file,dir))
    parentPort.postMessage(j.size)
  }
}else if(isMainThread&&process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await generate()

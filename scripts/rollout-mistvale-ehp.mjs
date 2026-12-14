// Fresh seeds. The observer sees the board just before red's or blue's
// activation. Its two health targets are read after that side finishes.
import {M,dir,mix,lesson} from './mistvale-ehp-runtime.mjs'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {once} from 'node:events'
import {gzipSync} from 'node:zlib'
import {mkdirSync,writeFileSync} from 'node:fs'
const splits={train:[100000,2000],select:[110000,400],holdout:[150000,700]}
function row(index){
  const {s}=lesson(index)
  const trials=[]
  const options=M.strategyShortlist(s,6)
  const chosen=[0,1+(mix(index)%2),3+mix(index+439)%3]
  for(const id of chosen){
    const plan=options[id]
    if(!plan)continue
    const stream=mix(index^0x98a17a64)
    const v=M.strategyFork(s,stream)
    M.strategyTurn(v,plan)
    let ply=0
    const trace=[]
    while(v.phase==='playing'){
      if(++ply>110)throw Error('No terminal state')
      const observe=ply<=2
      const input=observe?M.ehpSnapshot(v):null
      const previous=observe?M.strategyParts(v):null
      const raw=observe?v.units.reduce((n,u)=>n+(u.side?-u.hp:u.hp),0):0
      const next=M.strategyReplies(v)[mix(stream+Math.imul(ply,0x16602871))%3]
      M.strategyTurn(v,next)
      if(observe)trace.push({input,previous,raw,next:M.ehpHealth(v),reply:next.name})
    }
    trials.push({id,plan,trace,won:Number(v.phase==='won'),end:v.round,reason:v.reason})
  }
  return {index,trials}
}
if(isMainThread){
  const n=Number(process.argv[2]??8)
  if(!Number.isInteger(n)||n<1||n>16)throw Error('Expected 1 to 16 workers')
  mkdirSync(dir,{recursive:true})
  const batch=[]
  for(const [split,[start,count]] of Object.entries(splits))for(let i=0;i<count;i+=50)
    batch.push({split,start:start+i,file:split+'-'+String(i/50).padStart(2,'0')+'.jsonl.gz'})
  let done=0
  await Promise.all(Array.from({length:n},async(_,i)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:{list:batch.filter((j,k)=>k%n===i&&(!process.argv.includes('--holdout')||j.split==='holdout'))}})
    w.on('message',()=>{done+=50;if(!(done%500))console.log(done)})
    const [code]=await once(w,'exit')
    if(code)throw Error('Worker failed')
  }))
  writeFileSync(new URL('splits.json',dir),JSON.stringify(batch,null,2)+'\n')
}else for(const {start,file} of workerData.list){
  const text=Array.from({length:50},(_,j)=>JSON.stringify(row(start+j),(k,v)=>typeof v==='number'?Math.round(v*1e5)/1e5:v)).join('\n')+'\n'
  writeFileSync(new URL(file,dir),gzipSync(text))
  parentPort.postMessage(file)
}

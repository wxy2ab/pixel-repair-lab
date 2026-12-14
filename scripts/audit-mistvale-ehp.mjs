// Replay the training labels using only six public combat quantities.
// Group by board and ply so two different plans share the same opponent.
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {once} from 'node:events'
import {gzipSync,gunzipSync} from 'node:zlib'
import {writeFileSync,readFileSync} from 'node:fs'
import {M,mix,lesson,runs,dir} from './mistvale-ehp-runtime.mjs'
const six=s=>M.ehpBoard(s,false).teams.flatMap(t=>[t.hp,t.actual,t.potential]).map(x=>Math.round(x*10000)/10000)
function inspect(row){
  const {index,trials}=row
  const {s}=lesson(index)
  const before=six(s)
  return {index,before,trials:trials.map(({id,plan,won,trace})=>{
    const stream=mix(index^0x98a17a64)
    const v=M.strategyFork(s,stream),prefix=M.strategyFork(s,stream)
    if(!M.act(prefix,plan.action))throw Error('Illegal action '+index)
    const immediate=six(prefix)
    M.strategyTurn(v,plan)
    const states=trace.map(({input,reply},i)=>{
      const x=six(v)
      for(const [side,t] of input.teams.entries())if(Math.abs(x[side*3]-t.hp)>.001||Math.abs(x[side*3+1]-t.threat)>.001)
        throw Error('Divergent position '+index+'/'+id+'/'+i)
      M.strategyTurn(v,M.strategyReplies(v).find(r=>r.name===reply))
      return x
    })
    return {id,action:plan.action,won,immediate,states}
  })}
}
if(isMainThread){
  const n=Number(process.argv[2]??6)
  if(!Number.isInteger(n)||n<1||n>16)throw Error('Expected 1 to 16 workers')
  const rows=['train','select','holdout'].flatMap(split=>runs(split).map(r=>({split,...r})))
  const shards=await Promise.all(Array.from({length:n},async(_,i)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:rows.filter((_,j)=>j%n===i)})
    return (await once(w,'message'))[0]
  }))
  const data=shards.flat().sort((a,b)=>a.index-b.index)
  const file=new URL('six.jsonl.gz',dir)
  const text=data.map(row=>JSON.stringify(row)).join('\n')+'\n'
  if(process.argv.includes('--verify')){
    if(gunzipSync(readFileSync(file)).toString()!==text)throw Error('Trace mismatch')
  }else if(process.argv.includes('--write'))writeFileSync(file,gzipSync(text))
  console.log(data.length,'maps',data.flatMap(r=>r.trials).length,'actions')
}else parentPort.postMessage(workerData.map(row=>({split:row.split,...inspect(row)})))

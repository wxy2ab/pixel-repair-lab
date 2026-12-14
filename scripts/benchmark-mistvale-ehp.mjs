// Paired opening decision experiment. One side uses search exactly once.
// Both policies then face the same rollout policy and common random numbers.
import {Worker,isMainThread,workerData} from 'node:worker_threads'
import {once} from 'node:events'
import {writeFileSync,readFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {M,mix,lesson,dir,save} from './mistvale-ehp-runtime.mjs'
for(const name of ['ehp-model','ehp-weights','ehp-network','ehp-six'])await import('../games/mistvale/'+name+'.js')
const depth=2,samples=2,replies=2,start=140000,n=500
function test(i){
  const {s}=lesson(i)
  const plans=M.strategyShortlist(s,6)
  const params={plans,depth,samples,replies}
  function predict(fn){
    const {ranked,stats}=fn(s,params)
    return {pick:ranked[0].index,values:ranked.map(r=>[r.index,+r.score.toFixed(5)]),leaves:stats.leaves}
  }
  const old=predict(M.strategySearch),ehp=predict(M.ehpSearch),six=predict(M.ehpSixSearch)
  const stream=mix(i^0x243f6a88)
  for(const option of [old,ehp,six]){
    const v=M.strategyFork(s,stream)
    M.strategyTurn(v,plans[option.pick])
    let ply=0
    while(v.phase==='playing'){
      if(++ply>110)throw Error('Incomplete game')
      M.strategyTurn(v,M.strategyReplies(v)[mix(stream+Math.imul(ply,0x16602871))%3])
    }
    Object.assign(option,{won:Number(v.phase==='won'),round:v.round,reason:v.reason})
  }
  return {i,mode:s.config.mode,plans,old,ehp,six}
}
if(isMainThread){
  const file=new URL('search.jsonl.gz',dir)
  const workers=Number(process.argv[2]??8)
  if(!Number.isInteger(workers)||workers<1||workers>16)throw Error('Expected 1 to 16 workers')
  const rows=(await Promise.all(Array.from({length:workers},async(_,id)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:{id,workers}})
    return (await once(w,'message'))[0]
  }))).flat().sort((a,b)=>a.i-b.i)
  const summary={start,n,depth,samples,replies,old:0,ehp:0,changed:0,gained:0,lost:0,six:{wins:0,changed:0,gained:0,lost:0}}
  for(const {old,ehp,six} of rows){
    summary.six.wins+=six.won
    summary.six.changed+=Number(old.pick!==six.pick)
    summary.six.gained+=Number(six.won>old.won)
    summary.six.lost+=Number(six.won<old.won)
    summary.old+=old.won
    summary.ehp+=ehp.won
    summary.changed+=Number(old.pick!==ehp.pick)
    summary.gained+=Number(ehp.won>old.won)
    summary.lost+=Number(ehp.won<old.won)
  }
  const text=rows.map(v=>JSON.stringify(v)).join('\n')+'\n'
  if(process.argv.includes('--verify')){
    if(gunzipSync(readFileSync(file)).toString()!==text)throw Error('Search mismatch')
  }else if(process.argv.includes('--write'))writeFileSync(file,gzipSync(text))
  save(new URL('search.json',dir),JSON.stringify(summary,null,2)+'\n')
  console.log(summary)
}else{
  const rows=[]
  for(let i=workerData.id;i<n;i+=workerData.workers)rows.push(test(start+i))
  const {parentPort}=await import('node:worker_threads')
  parentPort.postMessage(rows)
}

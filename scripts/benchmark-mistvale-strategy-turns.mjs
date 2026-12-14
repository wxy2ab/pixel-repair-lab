// Test repeated whole-turn decisions, as trained, independently of the
// intervention benchmark against the previous full release controller.
import {Worker,parentPort,isMainThread,workerData} from 'node:worker_threads'
import {once} from 'node:events'
import {readFileSync,writeFileSync} from 'node:fs'
import {M,dir,mix} from './mistvale-strategy-runtime.mjs'
import assert from 'node:assert/strict'
const file=new URL('turns.json',dir)
if(isMainThread){
  const n=Number(process.argv[2]??8)
  if(!Number.isInteger(n)||n<1||n>16)throw Error('Expected 1 to 16 workers')
  const entries=await Promise.all(Array.from({length:n},async(_,offset)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:{offset,n}})
    return (await once(w,'message'))[0]
  }))
  const rows=entries.flat().sort((a,b)=>a.seed-b.seed)
  const summary=list=>({n:list.length,base:list.filter(r=>r.base.won).length,model:list.filter(r=>r.model.won).length,
    gain:list.filter(r=>!r.base.won&&r.model.won).length,loss:list.filter(r=>r.base.won&&!r.model.won).length})
  const report={overall:summary(rows),war:summary(rows.filter(r=>r.mode==='war')),city:summary(rows.filter(r=>r.mode==='city')),rows}
  console.log(report.overall,report.war,report.city)
  if(process.argv.includes('--verify'))assert.deepEqual(report,JSON.parse(readFileSync(file)))
  else writeFileSync(file,JSON.stringify(report)+'\n')
}else{
  await import('../games/mistvale/strategy-calibration.js')
  await import('../games/mistvale/strategy-weights.js')
  function play(initial,model){
    const s=structuredClone(initial),steps=[]
    let commands=0
    while(s.phase==='playing'){
      const plan=s.side?M.strategyReplies(s)[mix(s.config.seed+Math.imul(1343,s.round))%3]:
        model?M.strategyDecision(s):M.strategyShortlist(s,6)[0]
      if(!s.side)steps.push(plan?.name??'line')
      commands+=M.strategyTurn(s,plan??{style:'line'})
      if(commands>1800)throw Error('Runaway plan')
    }
    return {won:s.phase==='won',reason:s.reason,round:s.round,commands,steps}
  }
  const rows=[]
  for(let i=workerData.offset;i<600;i+=workerData.n){
    const seed=339970000+i,mode=i%2?'war':'city'
    const draw=k=>mix(seed+971*k)
    const config={seed,mode,sides:2,race:draw(1)%6,difficulty:draw(2)%4?2:1,size:draw(3)%4?0:1,
      richness:draw(4)%3+1,buildings:2+draw(5)%4,victory:draw(6)%4?'leaders':'eliminate',length:1}
    const s=M.createExpedition(config)
    assert.ok(M.canSearchStrategy(s))
    rows.push({...config,base:play(s,false),model:play(s,true)})
  }
  parentPort.postMessage(rows)
}

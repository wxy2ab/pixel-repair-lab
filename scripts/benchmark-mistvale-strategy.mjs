// Real paired release games. Use the regular pilot after each intervention.
// Map generation, red orders, turn limits and random streams are unchanged.
import {Worker,parentPort,isMainThread,workerData} from 'node:worker_threads'
import {once} from 'node:events'
import {readFileSync,writeFileSync} from 'node:fs'
import {M,dir,mix,orders} from './mistvale-strategy-runtime.mjs'
import assert from 'node:assert/strict'
const data=new URL('games.json',dir)
if(isMainThread){
  const n=Number(process.argv[2]??8)
  if(!Number.isInteger(n)||n<1||n>16)throw Error('Expected 1 to 16 workers')
  const entries=await Promise.all(Array.from({length:n},async(_,offset)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:{offset,n}})
    return (await once(w,'message'))[0]
  }))
  const rows=entries.flat().sort((a,b)=>a.seed-b.seed)
  const summarize=list=>({n:list.length,old:list.filter(r=>r.old.won).length,current:list.filter(r=>r.current.won).length,
    gain:list.filter(r=>!r.old.won&&r.current.won).length,loss:list.filter(r=>r.old.won&&!r.current.won).length,
    changes:list.reduce((v,r)=>v+r.current.changes,0)})
  const report={overall:summarize(rows),war:summarize(rows.filter(r=>r.mode==='war')),city:summarize(rows.filter(r=>r.mode==='city')),rows}
  console.log(report.overall,report.war,report.city)
  if(process.argv.includes('--verify'))assert.deepEqual(report,JSON.parse(readFileSync(data)))
  else writeFileSync(data,JSON.stringify(report)+'\n')
}else{
  const old=M.superPlan
  await import('../games/mistvale/strategy-calibration.js')
  await import('../games/mistvale/strategy-weights.js')
  await import('../games/mistvale/strategy-pilot.js')
  const same=(a,b)=>Object.entries(a).every(([k,v])=>b[k]===v)&&Object.entries(b).every(([k,v])=>a[k]===v)
  function play(init,candidate){
    const s=structuredClone(init)
    let n=0,changes=0
    while(s.phase==='playing'){
      let a
      if(s.side)a=M.ai(s)
      else{
        const base=old(s,orders)
        a=candidate?M.strategyPilot(s,orders,base).action:base.action
        changes+=Number(!same(a,base.action))
      }
      if(++n>1400||!M.act(s,a))throw Error('Invalid command '+JSON.stringify([s.config,a]))
    }
    return {won:s.phase==='won',reason:s.reason,round:s.round,n,changes}
  }
  const rows=[]
  for(let i=workerData.offset;i<240;i+=workerData.n){
    const seed=339640000+i,mode=i%2?'war':'city'
    const draw=k=>mix(seed+971*k)
    const config={seed,mode,sides:2,race:draw(1)%6,difficulty:draw(2)%4?2:1,size:draw(3)%4?0:1,
      richness:draw(4)%3+1,buildings:2+draw(5)%4,victory:draw(6)%4?'leaders':'eliminate',length:1}
    const s=M.createExpedition(config)
    assert.ok(M.canSearchStrategy(s))
    rows.push({...config,old:play(s,false),current:play(s,true)})
    if(!workerData.offset&&rows.length%5===0)console.log('Worker 1 finished',rows.length)
  }
  parentPort.postMessage(rows)
}

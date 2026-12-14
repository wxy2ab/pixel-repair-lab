// Development-only selector. Never launch a real campaign here.
import {M,dir} from './mistvale-v4-runtime.mjs'
import {drill} from './mistvale-v4-drills.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {once} from 'node:events'
await import('../games/mistvale/v4-weights.js')
const {outcome}=await import('./mistvale-company-runtime.mjs')
const workers=Number(process.argv[2]??10)
if(!Number.isInteger(workers)||workers<1||workers>14)throw Error('Use 1–14 workers')
const fog=process.argv.includes('--fog')
if(fog)await import('../games/mistvale/v4-fog-weights.js')
const variants=fog?['base','search','adapted']:['base','model','search']
function game(initial,policy){
  const s=structuredClone(initial)
  const alive=new Set(s.units.filter(u=>!u.side).map(u=>u.id))
  let casualties=0,commands=0,samples=0,probes=0
  const modes=[]
  while(s.phase==='playing'){
    const driver=policy==='base'?null:M.v4Turn(s,policy==='adapted'?M.v4Fog:M.v4Model,policy!=='model')
    const turn=s.round
    samples+=driver?.samples??0
    probes+=driver?.commands??0
    if(driver)modes.push([driver.index,driver.variant])
    do{
      const a=s.side?M.ai(s):driver?driver.next(s):M.ai(s,{style:'balanced',heroMode:'assist',focus:0})
      const events=++commands<1800&&a&&M.act(s,a)
      if(!events)throw Error('Illegal action '+JSON.stringify([s.seed,a]))
      for(const e of events)if(e.kind==='death'&&alive.delete(e.id))casualties++
      for(const u of s.units)if(!u.side)alive.add(u.id)
    }while(s.phase==='playing'&&s.round===turn)
    if(!M.valid(s))throw Error('Invalid state '+s.seed)
  }
  return {won:s.phase==='won',reason:s.reason,turns:s.round,commands,samples,probes,...outcome(s,casualties),modes}
}
if(isMainThread){
  const rows=[]
  await Promise.all(Array.from({length:workers},async(_,i)=>{
    const w=new Worker(new URL(import.meta.url),{argv:process.argv.slice(2),workerData:Array.from({length:fog?32:48},(_,k)=>(fog?9000:4000)+k).filter((_,k)=>k%workers===i)})
    w.on('message',row=>rows.push(row))
    const [code]=await once(w,'exit')
    if(code)throw Error('Worker failed')
  }))
  rows.sort((a,b)=>a.index-b.index)
  const scores={}
  for(const name of variants){
    const games=rows.map(r=>r[name])
    const sum=k=>games.reduce((n,t)=>n+t[k],0)
    scores[name]={wins:sum('won'),decisive:sum('decisive'),casualties:sum('casualties'),samples:sum('samples'),probes:sum('probes')}
  }
  console.log(scores)
  const file=new URL(fog?'fog-selection.json':'selection.json',dir),text=JSON.stringify({scores,rows},null,2)+'\n'
  if(process.argv.includes('--verify')){
    if(readFileSync(file,'utf8').replaceAll('\r\n','\n')!==text)throw Error('Selection mismatch')
  }else if(process.argv.includes('--write'))writeFileSync(file,text)
}else{
  for(const index of workerData){
    const {s,meta}=drill(index),row={index,meta}
    for(const name of variants)row[name]=game(s,name)
    parentPort.postMessage(row)
  }
}

// Development-only selector. Never launch a real campaign here.
import {M,dir} from './mistvale-v5-runtime.mjs'
import {challenge} from './mistvale-v5-drills.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {once} from 'node:events'

const {outcome}=await import('./mistvale-company-runtime.mjs')
const workers=Number(process.argv[2]??10)
if(!Number.isInteger(workers)||workers<1||workers>14)throw Error('Use 1–14 workers')
const v6=process.argv.includes('--v6')
if(v6)await import('./mistvale-v6-runtime.mjs')
const variants=v6?['search','shield']:['base','model','search']
function game(initial,policy){
  const s=structuredClone(initial)
  const alive=new Set(s.units.filter(u=>!u.side).map(u=>u.id))
  let casualties=0,commands=0,samples=0,probes=0
  const modes=[]
  while(s.phase==='playing'){
    const driver=policy==='base'?M.v4Turn(s):policy==='shield'?M.v6Turn(s):M.v5Turn(s,M.v5Model,policy!=='model')
    const turn=s.round
    if(!driver)throw Error('Missing driver')
    do{
      const a=s.side?M.ai(s):driver.next(s)
      const events=++commands<1800&&a&&M.act(s,a)
      if(!events)throw Error('Illegal action '+JSON.stringify([s.seed,a]))
      for(const e of events)if(e.kind==='death'&&alive.delete(e.id))casualties++
      for(const u of s.units)if(!u.side)alive.add(u.id)
    }while(s.phase==='playing'&&s.round===turn)
    samples+=driver.samples
    probes+=driver.commands
    modes.push([driver.index,driver.variant])
    if(!M.valid(s))throw Error('Invalid state '+s.seed)
  }
  return {won:s.phase==='won',reason:s.reason,turns:s.round,commands,samples,probes,...outcome(s,casualties),modes}
}
if(isMainThread){
  const rows=[]
  await Promise.all(Array.from({length:workers},async(_,i)=>{
    const w=new Worker(new URL(import.meta.url),{argv:process.argv.slice(2),workerData:Array.from({length:32},(_,k)=>2000+k).filter((_,k)=>k%workers===i)})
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
  const file=new URL(v6?'v6-selection.json':'selection.json',dir),text=JSON.stringify({scores,rows},null,2)+'\n'
  if(process.argv.includes('--verify')){
    if(readFileSync(file,'utf8').replaceAll('\r\n','\n')!==text)throw Error('Selection mismatch')
  }else if(process.argv.includes('--write'))writeFileSync(file,text)
}else{
  for(const index of workerData){
    const {s,meta}=challenge(index),row={index,meta}
    for(const name of variants)row[name]=game(s,name)
    parentPort.postMessage(row)
  }
}

import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {createHash} from 'node:crypto'
import './mistvale-front-data.mjs'
await import('../games/mistvale/front-ai.js')
const M=globalThis.MV
const mixes=[0,.5,1],start=187321040,count=400
const digest=model=>createHash('sha256').update(JSON.stringify(model)).digest('hex')
export function selectMix(report,model){
  if(report.sha256!==digest(model)||report.rows.length!==count)throw Error('Calibration does not match fit')
  const totals=mixes.map((mix,i)=>report.rows.reduce((n,row)=>n+row.wins[i],0))
  return {totals,mixes,mix:mixes[totals.indexOf(Math.max(...totals))]}
}
function score(index,model){
  const seed=start+index
  const {s,map}=M.makeFront(seed)
  M.frontPolicy=model
  const rival=M.frontStyles[index%M.frontStyles.length]
  // Share the expensive previews while two mixes follow the same line.
  const cache=new Map()
  const wins=mixes.map(mix=>{
    const board=structuredClone(s)
    let path='',style
    for(let t=0;board.phase==='playing';t++){
      if(t>768)throw Error('Calibration stalled')
      if(!board.side&&!style){
        if(!cache.has(path))cache.set(path,M.frontOptions(board).map(r=>M.frontValues(r.x)))
        const values=cache.get(path).map(([a,b])=>(1-mix)*a+mix*b)
        const chosen=values.indexOf(Math.max(...values))
        path+=chosen
        style=M.frontStyles[chosen]
      }
      const action=M.frontAction(board,board.side?rival:style)
      if(!M.act(board,action))throw Error('Invalid calibration command')
      if(board.side)style=null
    }
    return Number(board.phase==='won')
  })
  return {seed,rival,task:map.mission,wins}
}
export async function calibrate(model,jobs){
  if(!Number.isInteger(jobs)||jobs<1||jobs>16)throw Error('Use 1–16 workers')
  const batches=await Promise.all(Array.from({length:jobs},(_,offset)=>new Promise((ok,fail)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{calibrate:true,jobs,offset,model}})
    worker.on('message',ok)
    worker.on('error',fail)
    worker.on('exit',code=>{if(code)fail(Error('Calibration failed'))})
  })))
  const rows=batches.flat().sort((a,b)=>a.seed-b.seed)
  const report={sha256:digest(model),start,count,rows}
  return {...report,...selectMix(report,model)}
}
if(!isMainThread&&workerData?.calibrate){
  const rows=[]
  for(let i=workerData.offset;i<count;i+=workerData.jobs)rows.push(score(i,workerData.model))
  parentPort.postMessage(rows)
}

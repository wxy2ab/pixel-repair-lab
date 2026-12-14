// On-policy retries on generated boards. One map slot per worker. Keep
// every attempt, including failed improvements on an already won board.
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {once} from 'node:events'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {M,dir} from './mistvale-v4-runtime.mjs'
import {drill} from './mistvale-v4-drills.mjs'
import {mix} from './mistvale-budget-drills.mjs'
const {outcome}=await import('./mistvale-company-runtime.mjs')
const workers=Number(process.argv[2]??12),verify=process.argv.includes('--verify')
if(!Number.isInteger(workers)||workers<1||workers>14)throw Error('Use 1–14 workers')
if(verify===process.argv.includes('--write'))throw Error('Choose --write or --verify')
const jobs=process.argv.includes('--fog')?
  [...Array.from({length:192},(_,i)=>6000+i),...Array.from({length:32},(_,i)=>8000+i)]:
  [...Array.from({length:300},(_,i)=>i),...Array.from({length:48},(_,i)=>2000+i)]
function collect(index){
  const {s:initial,meta}=drill(index)
  const trials=[]
  if(!M.valid(initial))throw Error('Invalid drill '+index)
  let best=0
  function trial(pick){
    const s=structuredClone(initial),path=[],moves=[]
    const alive=new Set(s.units.filter(u=>!u.side).map(u=>u.id))
    let commands=0,casualties=0
    while(s.phase==='playing'){
      const t=s.round,a=pick(t-1),x=M.v4State(s)
      if(!x.every(Number.isFinite))throw Error('Invalid features '+index)
      path.push({x,a})
      moves.push(a)
      let n=0
      do{
        const cmd=s.side?M.ai(s):M.v4Command(s,a)
        const events=++n<500&&cmd&&M.act(s,cmd)
        if(!events)throw Error('Invalid '+JSON.stringify({index,t,moves,cmd}))
        for(const e of events)if(e.kind==='death'&&alive.delete(e.id))casualties++
        for(const u of s.units)if(!u.side)alive.add(u.id)
        commands++
      }while(s.phase==='playing'&&s.round===t)
    }
    if(!M.valid(s))throw Error('Invalid result '+JSON.stringify({index,moves,phase:s.phase,reason:s.reason}))
    const result={moves,path,commands,won:s.phase==='won',reason:s.reason,...outcome(s,casualties)}
    trials.push(result)
    if(result.score>trials[best].score)best=trials.length-1
  }
  for(let mode=0;mode<M.v4Names.length;mode++)trial(()=>mode)
  const retries=trials[best].decisive?1:trials[best].won?3:5
  for(let k=0;k<retries;k++){
    const ref=trials[best].moves
    if(ref.length<2)break
    // Change a suffix of the incumbent. Insist on a real divergence,
    // so the trainer has two results from the same observed position.
    for(let j=0;j<80;j++){
      const seed=mix(Math.imul(index+1,1709)^Math.imul(k+1,4157)^Math.imul(j+1,8719))
      const pivot=1+seed%(ref.length-1),alt=(ref[pivot]+1+(seed>>>8)%5)%6
      if(trials.some(t=>t.moves[pivot]===alt&&ref.slice(0,pivot).every((a,i)=>t.moves[i]===a)))continue
      trial(i=>i<pivot?ref[i]:alt)
      break
    }
  }
  return {index,meta,limit:M.mapOf(initial).limit,trials,best}
}
if(isMainThread){
  let done=0
  const start=Date.now()
  mkdirSync(dir,{recursive:true})
  await Promise.all(Array.from({length:workers},async(_,i)=>{
    const w=new Worker(new URL(import.meta.url),{argv:process.argv.slice(2),workerData:jobs.filter((_,j)=>j%workers===i)})
    w.on('message',()=>{if(++done%20===0)console.log('Maps',done,Math.round((Date.now()-start)/1000),'s')})
    const [code]=await once(w,'exit')
    if(code)throw Error('Worker failed')
  }))
  if(done!==jobs.length)throw Error('Missing data')
  console.log('Completed',done,Math.round((Date.now()-start)/1000),'s')
}else{
  for(const index of workerData){
    const url=new URL('lesson-'+index+'.json.gz',dir)
    const text=JSON.stringify(collect(index))+'\n'
    if(verify){
      if(gunzipSync(readFileSync(url)).toString()!==text)throw Error('Mismatch '+index)
    }else writeFileSync(url,gzipSync(text))
    parentPort.postMessage(index)
  }
}

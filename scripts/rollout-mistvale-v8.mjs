// On-policy retries on generated boards. One map slot per worker. Keep
// every attempt, including failed improvements on an already won board.
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {once} from 'node:events'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {M,dir} from './mistvale-v8-lessons.mjs'
import {wide} from './mistvale-v7-drills.mjs'
import {mix} from './mistvale-budget-drills.mjs'
const {outcome}=await import('./mistvale-company-runtime.mjs')
const workers=Number(process.argv[2]??12),verify=process.argv.includes('--verify')
if(!Number.isInteger(workers)||workers<1||workers>14)throw Error('Use 1–14 workers')
if(verify===process.argv.includes('--write'))throw Error('Choose --write or --verify')
const all=[...Array.from({length:120},(_,i)=>4000+i),...Array.from({length:24},(_,i)=>5000+i)]
const jobs=all.sort((a,b)=>mix(a^0x85213)-mix(b^0x85213))
function collect(index){
  const {s:initial,meta}=wide(index)
  const trials=[]
  if(!M.v7Supported(initial))throw Error('Unsupported drill '+index)
  if(!M.valid(initial))throw Error('Invalid drill '+index)
  let best=0
  function trial(pick){
    const s=structuredClone(initial),path=[],moves=[]
    const alive=new Set(s.units.filter(u=>!u.side).map(u=>u.id))
    let commands=0,casualties=0
    while(s.phase==='playing'){
      const t=s.round,a=pick(t-1),x=M.v8State(s),next=M.v8Commands(s,a)
      if(!x.every(Number.isFinite))throw Error('Invalid features '+index)
      path.push({x,a})
      moves.push(a)
      let n=0
      do{
        const cmd=s.side?M.ai(s):next(s)
        const events=++n<=6*s.units.length+150&&cmd&&M.act(s,cmd)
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
  const offset=mix(index^0x47f39)%6
  for(let i=0;i<4;i++)trial(()=>(offset+i*5)%6)
  const retries=trials[best].decisive?1:trials[best].won?2:4
  for(let k=0;k<retries;k++){
    const ref=trials[best].moves
    if(ref.length<2)break
    // Change a suffix of the incumbent. Insist on a real divergence,
    // so the trainer has two results from the same observed position.
    for(let j=0;j<80;j++){
      const seed=mix(Math.imul(index+1,1709)^Math.imul(k+1,4157)^Math.imul(j+1,8719))
      const pivot=1+seed%Math.min(ref.length-1,k%2?ref.length:7),alt=(ref[pivot]+1+(seed>>>8)%5)%6
      if(trials.some(t=>t.moves[pivot]===alt&&ref.slice(0,pivot).every((a,i)=>t.moves[i]===a)))continue
      trial(i=>i<pivot?ref[i]:alt)
      break
    }
  }
  return {index,meta,limit:M.mapOf(initial).limit,trials,best}
}
if(isMainThread){
  let done=0
  const todo=jobs.slice()
  const start=Date.now()
  mkdirSync(dir,{recursive:true})
  await Promise.all(Array.from({length:workers},async(_,i)=>{
    const w=new Worker(new URL(import.meta.url),{argv:process.argv.slice(2),workerData:i})
    const send=()=>w.postMessage(todo.shift()??null)
    w.on('message',()=>{if(++done%4===0)console.log('Maps',done,Math.round((Date.now()-start)/1000),'s');send()})
    send()
    const [code]=await once(w,'exit')
    if(code)throw Error('Worker failed')
  }))
  if(done!==jobs.length)throw Error('Missing data')
  console.log('Completed',done,Math.round((Date.now()-start)/1000),'s')
}else{
  parentPort.on('message',index=>{
    if(index===null){parentPort.close();return}
    const url=new URL('lesson-'+index+'.json.gz',dir)
    const text=JSON.stringify(collect(index))+'\n'
    if(verify){
      if(gunzipSync(readFileSync(url)).toString()!==text)throw Error('Mismatch '+index)
    }else writeFileSync(url,gzipSync(text))
    parentPort.postMessage(index)
  })
}

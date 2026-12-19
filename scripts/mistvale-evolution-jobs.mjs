// Jobs are content-addressed by the complete playing environment, both armies
// and the assignment. The trainer can resume at a single finished simulation.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {gzipSync,gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {parentPort,workerData,Worker} from 'node:worker_threads'
import {M,score,empty} from './mistvale-v13-auto-search.mjs'
import {digest,save,fingerprint} from './mistvale-v13-auto-jobs.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import './mistvale-evolution-limit.mjs'

export const root=fileURLToPath(new URL('../',import.meta.url))
export const version=names=>digest(names.map(n=>readFileSync(new URL(n,import.meta.url),'utf8').replaceAll('\r\n','\n')))
export const archived=name=>'../training/mistvale/evolution/v1/'+name+'.txt'
export const environment=(legacy=false)=>digest([fingerprint(),version([
  'mistvale-evolution-policy.mjs','mistvale-evolution-initiative.mjs',
  ...(legacy?[archived('mistvale-evolution-jobs')]:['mistvale-evolution-jobs.mjs','mistvale-evolution-limit.mjs'])])])
export const packed=file=>JSON.parse(gunzipSync(readFileSync(file)))
export const compress=(path,data)=>save(path,gzipSync(JSON.stringify(data)))
export function match(job,pool,weights){
  const {config,seat,rival}=job
  const game=open(config)
  try{
    const s=game.view(),map=M.mapOf(s),terrain=digest(JSON.stringify(map.tiles))
    const context=M.evolutionContext(s)
    const trace=[],hash=createHash('sha256')
    const stats={turns:0,attacks:0}
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k===seat)return v=>M.v1313Turn(v,{memory,weights})
      if(rival==='champion'||rival==='previous')return v=>M.v1313Turn(v,{memory,weights:pool[rival]})
      assert.ok(['v1312','v1311','v1310'].includes(rival))
      return v=>M[rival+'Turn'](v,{...M[rival+'Model'],memory})
    })
    const result=play(game,players,(_,k)=>{if(k===seat)stats.turns++},(v,k,a)=>{
      const entry=[k,v.round,a]
      trace.push(entry)
      hash.update(JSON.stringify(entry)+'\n')
      if(k===seat&&M.v1311Strike(a))stats.attacks++
    })
    const outcome={win:result.winner===seat,timeout:result.reason==='timeout',
      score:score(result,seat,map.limit),...stats,rounds:result.rounds,winner:result.winner,
      reason:result.reason,hp:result.hp,losses:result.losses,hash:hash.digest('hex')}
    return {...job,seed:config.seed,terrain,context,outcome,trace,result}
  }finally{game.dispose()}
}
export function unpack({key,file,job}){
  const data=packed(file)
  assert.equal(data.key,key,'Different experiment at '+file)
  assert.equal(data.hash,digest(data.row),'Damaged record at '+file)
  for(const name of ['i','config','seat','rival'])assert.deepEqual(data.row[name],job[name])
  return data.row
}
export async function batch({tasks,pool,source,threads,paused=()=>false,progress=()=>{},verify=false}){
  const queue=[],rows=[],workers=[]
  const id=digest({source,pool})
  let next=0,done=0
  for(const [index,t] of tasks.entries()){
    const key=digest([id,t.type,t.job,t.weights,t.budget])
    const task={...t,key,index}
    if(verify||existsSync(t.file)){
      rows[index]=unpack(task)
      done++
    }else queue.push(task)
  }
  progress(done,tasks.length)
  const run=()=>new Promise((resolve,reject)=>{
    const execArgv=process.execArgv.includes('--import')?
      ['--import',new URL('./mistvale-v13-fast.mjs',import.meta.url).href]:[]
    const w=new Worker(new URL(import.meta.url),{workerData:'evolution-worker',execArgv})
    w.postMessage({pool})
    workers.push(w)
    let current
    function send(){
      if(paused()||next===queue.length){w.postMessage(null);return}
      current=queue[next++]
      w.postMessage(current)
    }
    w.on('error',reject)
    w.on('exit',code=>code||current?reject(Error('Unexpected worker exit '+code)):resolve())
    w.on('message',m=>{
      try{
        if(m.error)throw Error(current.file+'\n'+m.error)
        assert.equal(m.key,current.key)
        rows[current.index]=unpack(current)
        current=null
        progress(++done,tasks.length)
        send()
      }catch(e){reject(e)}
    })
    send()
  })
  try{await Promise.all(Array.from({length:Math.min(threads,queue.length)},run))}
  catch(e){await Promise.all(workers.map(w=>w.terminate()));throw e}
  return done===tasks.length?rows:null
}
if(workerData==='evolution-worker'){
  let pool
  parentPort.on('message',async t=>{
    if(!t)return parentPort.close()
    if(t.pool){pool=t.pool;return}
    try{
      const {job,file,key,type,weights,budget}=t
      let row
      if(type==='search'){
        const {search}=await import('./mistvale-evolution-search.mjs')
        row=search(job,pool,budget)
      }else{
        assert.equal(type,'play')
        row=match(job,pool,weights??empty())
      }
      compress(file,{key,hash:digest(row),row})
      parentPort.postMessage({key})
    }catch(e){parentPort.postMessage({error:e.stack})}
  })
}

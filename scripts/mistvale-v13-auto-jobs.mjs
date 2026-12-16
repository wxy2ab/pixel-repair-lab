import assert from 'node:assert/strict'
import {readFileSync,existsSync,mkdirSync,renameSync,writeFileSync,readdirSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {createHash} from 'node:crypto'
import {gzipSync,gunzipSync} from 'node:zlib'
import {Worker,workerData,parentPort,threadId} from 'node:worker_threads'
import {search,arena,schedule} from './mistvale-v13-auto-search.mjs'

export const digest=v=>createHash('sha256').update(typeof v==='string'?v:JSON.stringify(v)).digest('hex')
export const stagePath=(dir,k)=>join(dir,'stage-'+String(k).padStart(6,'0'))
export const read=file=>JSON.parse(readFileSync(file,'utf8'))
export function save(path,v){
  mkdirSync(dirname(path),{recursive:true})
  const tmp=path+'.'+process.pid+'.'+threadId+'.tmp'
  writeFileSync(tmp,typeof v==='string'||Buffer.isBuffer(v)?v:JSON.stringify(v)+'\n')
  renameSync(tmp,path)
}
export function fingerprint(bootstrap){
  const files=[]
  const add=url=>files.push(digest(readFileSync(url,'utf8').replaceAll('\r\n','\n')))
  const game=new URL('../games/mistvale/',import.meta.url)
  for(const n of readdirSync(game).sort())if(n.endsWith('.js')&&!['game.js','v13-auto-weights.js'].includes(n))
    add(new URL(n,game))
  for(const name of ['v13-auto-search','v13-fast','v13-paths','v138-ffa','v136-forks','free-for-all','v138-maps','league'])
    add(bootstrap&&name==='v13-auto-search'?bootstrap:new URL('mistvale-'+name+'.mjs',import.meta.url))
  return digest(files)
}
function tasks(dir,config,stage,split,pool){
  const root=join(stagePath(dir,stage),split)
  // The initial fixed-search stage can predate the learned planner.
  const source=stage===1&&config.initialSource?config.initialSource:config.source
  const id=digest({source,stage,split,budget:config.budget,pool})
  return schedule(config,stage,split).map(job=>({job,key:digest([id,job]),
    file:join(root,String(job.i).padStart(5,'0')+'.json.gz')}))
}
function unpack(t){
  const {key,hash,row}=JSON.parse(gunzipSync(readFileSync(t.file)).toString())
  assert.equal(key,t.key,'Wrong job or policy in '+t.file)
  assert.equal(hash,digest(row),'Changed record '+t.file)
  assert.deepEqual(row.config,t.job.config)
  assert.equal(row.seat,t.job.seat)
  assert.equal(row.i,t.job.i)
  return row
}
export function archive(...args){return tasks(...args).map(unpack)}
export async function collect(dir,config,stage,split,pool,threads,progress=()=>{},paused=()=>false){
  const queue=tasks(dir,config,stage,split,pool)
  const waiting=[],rows=[]
  let done=0,next=0
  for(const t of queue){
    if(existsSync(t.file)){rows[t.job.i]=unpack(t);done++}
    else waiting.push(t)
  }
  progress(done,queue.length)
  const workers=[]
  const run=()=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:'auto13',execArgv:process.execArgv.includes('--import')?
      ['--import',new URL('./mistvale-v13-fast.mjs',import.meta.url).href]:[]})
    workers.push(worker)
    let current
    function send(){
      if(next===waiting.length||paused()){worker.postMessage(null);return}
      current=waiting[next++]
      worker.postMessage({task:current})
    }
    worker.on('error',reject)
    worker.on('exit',code=>code?reject(Error('Worker exit '+code)):resolve())
    worker.on('message',m=>{
      try{
        if(m.ready){send();return}
        if(m.error)throw Error(split+' map '+current.job.i+' seed '+current.job.config.seed+'\n'+m.error)
        assert.equal(m.key,current.key)
        rows[current.job.i]=unpack(current)
        progress(++done,queue.length)
        send()
      }catch(e){reject(e)}
    })
    worker.postMessage({pool,budget:config.budget,split})
  })
  try{await Promise.all(Array.from({length:Math.min(threads,waiting.length)},run))}
  catch(e){await Promise.all(workers.map(w=>w.terminate()));throw e}
  if(done!==queue.length)return null
  return rows
}
if(workerData==='auto13'){
  let cfg
  parentPort.on('message',m=>{
    if(!m)return parentPort.close()
    if(!m.task){cfg=m;parentPort.postMessage({ready:true});return}
    const {job,file,key}=m.task
    try{
      const row=cfg.split==='search'?search(job,cfg.pool,cfg.budget):arena(job,cfg.pool)
      save(file,gzipSync(JSON.stringify({key,hash:digest(row),row})))
      parentPort.postMessage({key})
    }catch(e){parentPort.postMessage({error:e.stack})}
  })
}

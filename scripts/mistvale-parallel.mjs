// Training/league jobs each own a deterministic engine and independent maps.
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {once} from 'node:events'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
export const sha=x=>createHash('sha256').update(x).digest('hex')
export const src=url=>readFileSync(url,'utf8').replaceAll('\r\n','\n')
export const rows=url=>src(url).trim().split('\n').map(JSON.parse)
export function output(path,text,mode=process.argv.at(-1)){
  assert.ok(['--write','--verify'].includes(mode))
  if(mode==='--write'){
    mkdirSync(new URL('.',path),{recursive:true})
    writeFileSync(path,text)
  }else assert.ok(src(path)===text,'File changed: '+path.pathname)
}
export async function batch(module,identity,jobs,execute,count){
  if(!isMainThread){
    assert.equal(identity,workerData,'Engine or model changed while sampling')
    parentPort.on('message',task=>{
      if(!task)return parentPort.close()
      try{parentPort.postMessage([task.id,execute(task.job)])}
      catch(e){throw Error('Failed trial '+JSON.stringify(task),{cause:e})}
    })
    return
  }
  const n=+count
  assert.ok(Number.isInteger(n)&&n>=1&&n<=16)
  const rows=[],workers=[]
  let i=0,done=0
  const launch=async()=>{
    const w=new Worker(module,{workerData:identity})
    workers.push(w)
    function send(){
      if(i>=jobs.length)w.postMessage(null)
      else w.postMessage({id:i,job:jobs[i++]})
    }
    w.on('message',([id,row])=>{
      rows[id]=row
      ++done
      if(done%5===0||done===jobs.length)console.log(done+'/'+jobs.length)
      send()
    })
    send()
    assert.equal((await once(w,'exit'))[0],0)
  }
  try{await Promise.all(Array.from({length:Math.min(n,jobs.length)},launch))}
  catch(e){await Promise.all(workers.map(w=>w.terminate()));throw e}
  assert.equal(done,jobs.length)
  return rows
}

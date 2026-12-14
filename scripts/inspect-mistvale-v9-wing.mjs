// Focused development panel. Neither first-encounter set is used here.
// Each worker loads exactly one version of the controller for a whole game.
import {readFileSync,writeFileSync} from 'node:fs'
import {isMainThread,parentPort,Worker,workerData} from 'node:worker_threads'
import {once} from 'node:events'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {M,dir} from './mistvale-v9-runtime.mjs'
import {wide9} from './mistvale-v9-drills.mjs'

const trade=process.argv.includes('--trade')
const ids=trade?Array.from({length:22},(_,i)=>8340+i):[8005,8027,9509,...Array.from({length:12},(_,k)=>8300+k)]
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
function replay(index){
  const {w,h,limit,...cfg}=wide9(index).meta
  if(index>=8300){
    cfg.race=5
    cfg.sides=4
    cfg.townLimits=trade?{actions:2,trade:2}:{actions:2+Math.floor(index/4)%2,trade:1}
    cfg.fog=index%4?'all':'off'
  }
  const s=M.createExpedition(cfg),opening=hash(s),m=M.mapOf(s)
  assert.ok(cfg.race===5&&cfg.sides===4&&cfg.townLimits&&cfg.difficulty===2)
  let casualties=0
  const log=[]
  while(s.phase==='playing'){
    const round=s.round,next=M.v9Turn(s).next
    let count=0
    do{
      const a=s.side?M.ai(s):next(s)
      const ids=new Set(s.units.filter(u=>!u.side).map(u=>u.id))
      assert.ok(a&&++count<=6*s.units.length+150)
      if(!s.side&&(a.kind==='recruit'||a.kind==='economy'))
        log.push([round,a.op??a.kind,a.type,a.amount??1])
      const events=M.act(s,a)
      assert.ok(events)
      for(const e of events)if(e.kind==='death'&&ids.has(e.id))casualties++
    }while(s.round===round&&s.phase==='playing')
    assert.ok(M.valid(s))
  }
  return {index,cfg,opening,limit:m.limit,game:{won:s.phase==='won',reason:s.reason,rounds:s.round,casualties,log}}
}
if(!isMainThread){
  if(workerData==='initial'){
    if(!trade)await import(new URL('initial/v9-command.js',dir))
    await import(new URL(trade?'second/v9-policy.js':'initial/v9-policy.js',dir))
  }
  for(const i of ids)parentPort.postMessage(replay(i))
}else{
  const mode=process.argv.slice(2).filter(a=>a!=='--trade')[0]
  assert.ok(['--verify','--write'].includes(mode))
  const results={}
  const keys=['initial','final']
  await Promise.all(keys.map(async key=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:key,argv:process.argv.slice(2)})
    const rows=results[key]=[]
    worker.on('message',row=>{rows.push(row);console.log(key,row.index,row.game.reason,row.game.casualties)})
    const [status]=await once(worker,'exit')
    assert.equal(status,0)
    assert.equal(rows.length,ids.length)
  }))
  const rows=results.initial.map(({game:initial,...board},i)=>{
    const {game:final,...other}=results.final[i]
    assert.deepEqual(board,other)
    return {...board,initial,final}
  })
  const summary={}
  for(const key of keys)summary[key]={wins:rows.filter(x=>x[key].won).length,
    casualties:rows.reduce((n,x)=>n+x[key].casualties,0)}
  const report={modelSHA256:hash(M.v9Model),maps:rows.length,summary,rows}
  const file=new URL(trade?'trades.json':'wing.json',dir),body=JSON.stringify(report,null,2)+'\n'
  if(mode==='--write')writeFileSync(file,body)
  else assert.ok(readFileSync(file,'utf8').replaceAll('\r\n','\n')===body)
  console.log(summary)
}

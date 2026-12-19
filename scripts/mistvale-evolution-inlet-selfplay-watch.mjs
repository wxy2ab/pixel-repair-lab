// One fixed producer. The supervisor never kills a process, removes a
// trainer lock, changes a checkpoint, or takes command text from a log.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {createHash,randomUUID} from 'node:crypto'
import {appendFileSync,closeSync,existsSync,mkdirSync,openSync,readFileSync,readdirSync,
  realpathSync,statSync,statfsSync,unlinkSync,writeFileSync} from 'node:fs'
import {basename,dirname,join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'

const project=dirname(dirname(fileURLToPath(import.meta.url)))
const parent=join(project,'training','mistvale','evolution','inlet','selfplay-loop')
export const args=Object.freeze(['--import','./scripts/mistvale-evolution-input-cache.mjs',
  'scripts/mistvale-evolution-inlet-selfplay-loop.mjs','--follow'])
const low=constants.priority.PRIORITY_LOW
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const text=file=>readFileSync(file,'utf8')
const read=file=>JSON.parse(text(file))
const hex=/^[a-f0-9]{64}$/
const delay=[120000,600000,1800000]
const day=86400000
const exists=(dir,name)=>existsSync(join(dir,name))
const held=dir=>['STOP','pause','stop'].some(k=>exists(dir,k))
const stopped=dir=>held(dir)||held(dirname(dir))||held(dirname(dirname(dir)))
const space=dir=>{const fs=statfsSync(dir);return fs.bavail*fs.bsize>=5*1024**3}
export function mode(argv){
  assert.ok(argv.length<=1&&['--status','--run'].includes(argv[0]??'--status'),
    'Usage: selfplay-watch.mjs [--status | --run]')
  return argv[0]??'--status'
}

// Only committed rows are inspected. An incomplete current map is for the
// producer to resume from its own receipts, never a source of labels here.
export function checkpoint(dir){
  const files=existsSync(dir)?readdirSync(dir):[]
  const ids=files.filter(f=>f.startsWith('closed-')&&f.endsWith('.json')).map(f=>{
    assert.match(f,/^closed-(0|[1-9]\d*)\.json$/)
    return Number(f.slice(7,-5))
  }).sort((a,b)=>a-b)
  assert.ok(ids.every((v,i)=>v===i),'Non-contiguous closed maps')
  const complete=files.includes('summary.json')
  if(!files.includes('plan.json')){
    assert.ok(!ids.length&&!complete&&!files.some(f=>/^map-\d+$/.test(f)),'Missing plan')
    return {closed:0,chain:null,complete:false}
  }
  const plan=read(join(dir,'plan.json'))
  assert.equal(plan.split,'search')
  assert.equal(plan.revision,basename(dir))
  assert.ok(Number.isSafeInteger(plan.limit)&&plan.limit>0&&ids.length<=plan.limit,'Invalid training limit')
  let chain=hash(plan)
  for(const j of ids){
    const seal=read(join(dir,'closed-'+j+'.json'))
    assert.equal(seal.j,j,'Wrong map index')
    assert.equal(seal.chain,chain,'Broken self-play chain')
    const data={}
    for(const name of ['ticket','rows','labels','model']){
      data[name]=read(join(dir,'map-'+j,name+'.json'))
      assert.equal(hash(data[name]),seal[name],'Damaged self-play '+name)
    }
    const {ticket,rows,labels}=data
    assert.ok(Array.isArray(rows)&&rows.length&&Array.isArray(labels),'Invalid committed rows')
    assert.deepEqual([ticket.j,ticket.chain,labels.length],[j,chain,seal.learned])
    const {m}=ticket
    assert.deepEqual(rows.map(t=>[t.i,t.terrain,t.seat]),m.seats.map(k=>[m.i,m.terrain,k]))
    chain=hash(seal)
  }
  if(complete){
    assert.equal(ids.length,plan.limit,'Early summary')
    assert.equal(read(join(dir,'summary.json')).chain,chain,'Invalid summary')
  }
  return {closed:ids.length,chain,complete}
}
export function status(dir,own=null){
  const running=exists(dir,'trainer.pid')?text(join(dir,'trainer.pid')).trim():null
  if(running!==null)assert.match(running,/^[1-9]\d{0,9}$/)
  const file=join(dir,'watch.lock'),watch=existsSync(file)?text(file):null
  if(own!==null)assert.equal(watch,own,'Lost watch lock')
  const owner=watch===null?null:JSON.parse(watch).pid
  if(watch!==null)assert.ok(Number.isSafeInteger(owner)&&owner>0,'Invalid watch lock')
  const p=checkpoint(dir)
  const state=stopped(dir)?'stopped':running!==null?'trainer-lock':
    watch!==null&&own===null?'watch-lock':p.complete?'complete':'ready'
  return {state,...p,trainer:running===null?null:Number(running),watch:owner}
}
export function transient({code,signal,err='',spawnError}){
  if(signal)return null
  if(spawnError)return ['EAGAIN','EMFILE','ENFILE','EBUSY'].includes(spawnError)?spawnError:null
  if(code!==1||err.length>131072||/assertion|SIGINT|SIGTERM|SIGBREAK|interrupt|cancelled|aborted|ENOSPC|corrupt|syntaxerror/i.test(err))return null
  const type=/^Error: (EBUSY|EMFILE|ENFILE|EAGAIN|ETIMEDOUT):/m.exec(err)?.[1]
  return type&&err.includes("code: '"+type+"'")&&/at .*mistvale-.*\.mjs:\d+/.test(err)?type:null
}
export function backoff(prior,chain,now){
  for(const t of prior){
    assert.ok(Number.isSafeInteger(t.at)&&t.at>0&&t.at<=now,'Invalid attempt clock')
    assert.ok(t.chain===null||hex.test(t.chain),'Invalid attempt chain')
  }
  const recent=prior.filter(t=>now-t.at<day)
  if(recent.length>=delay.length||prior.filter(t=>t.chain===chain).length>=2)return null
  return delay[recent.length]
}
function attempts(dir){
  return readdirSync(dir).filter(k=>k.startsWith('retry-')&&k.endsWith('.json')).map(k=>{
    const t=read(join(dir,k))
    assert.equal('retry-'+hash(t)+'.json',k,'Damaged recovery receipt')
    return t
  })
}
function spawnOne(dir,id,record){
  const paths=['out','err'].map(k=>join(dir,id+'.'+k))
  const env={...process.env}
  for(const k of Object.keys(env))if(/^(NODE_OPTIONS|NODE_PATH)$/i.test(k))delete env[k]
  const fds=[]
  let child
  try{
    for(const file of paths)fds.push(openSync(file,'wx'))
    child=spawn(process.execPath,args,{cwd:project,env,shell:false,windowsHide:true,
      detached:false,stdio:['ignore',...fds]})
    if(child.pid){
      // Windows also inherits the supervisor's Idle priority on creation.
      // The producer sets its own priority at entry as a third safeguard.
      try{setPriority(child.pid,low)}
      catch(e){if(e.code!=='ESRCH')record('priority-error',{message:e.message})}
      record('spawn',{child:child.pid,id,args})
    }
  }finally{for(const fd of fds)closeSync(fd)}
  return new Promise(resolve=>{
    let spawnError
    child.once('error',e=>{spawnError=e.code??'unknown'})
    child.once('close',(code,signal)=>resolve({code,signal,spawnError}))
  }).then(result=>{
    const err=statSync(paths[1]).size<=131072?text(paths[1]):''
    const cause=transient({...result,err})
    record('exit',{...result,id,child:child.pid,cause})
    return {...result,cause}
  })
}
function sources(){
  return hash([text(join(project,args[1])),text(join(project,args[2]))])
}
async function supervise(dir,signature,revision){
  mkdirSync(dir,{recursive:true})
  assert.equal(realpathSync.native(dir),dir)
  const first=status(dir)
  if(first.state!=='ready')return first
  const lock=join(dir,'watch.lock'),owner=JSON.stringify({pid:process.pid,id:randomUUID(),at:Date.now()})
  writeFileSync(lock,owner,{flag:'wx'})
  const folder=join(dir,'watch'),run=join(folder,JSON.parse(owner).id)
  const record=(event,info)=>appendFileSync(join(run,'events.jsonl'),JSON.stringify({at:Date.now(),event,...info})+'\n')
  let leaving=false
  const stop=()=>{leaving=true}
  process.on('SIGINT',stop)
  process.on('SIGTERM',stop)
  try{
    mkdirSync(run,{recursive:true})
    assert.equal(realpathSync.native(run),run)
    record('open',{supervisor:process.pid,signature,root:dir,args})
    let retry=null
    for(;;){
      const state=status(dir,owner)
      if(leaving||state.state!=='ready')return leaving?{...state,state:'interrupted'}:state
      if(!space(dir))return {...state,state:'low-disk'}
      assert.equal(sources(),signature,'Trainer or preload changed')
      assert.equal(revision(),basename(dir),'Self-play dependencies changed')
      const id=randomUUID()
      const prior=attempts(folder)
      if(retry){
        assert.deepEqual(state,retry.state,'Changed during backoff')
        if(backoff(prior,state.chain,Date.now())===null)return {...state,state:'retry-limit'}
        const t={at:Date.now(),chain:state.chain,cause:retry.cause,id}
        writeFileSync(join(folder,'retry-'+hash(t)+'.json'),JSON.stringify(t)+'\n',{flag:'wx'})
      }
      record('intent',{id,chain:state.chain,closed:state.closed,cause:retry?.cause})
      if(stopped(dir)||exists(dir,'trainer.pid'))return status(dir,owner)
      assert.equal(text(lock),owner)
      const result=await spawnOne(run,id,record)
      const after=status(dir,owner)
      record('checkpoint',{id,...after})
      if(leaving||after.state!=='ready')return leaving?{...after,state:'interrupted'}:after
      if(!result.cause)return {...after,state:result.code===0?'returned':'failed',...result}
      const ms=backoff(attempts(folder),after.chain,Date.now())
      if(ms===null)return {...after,state:'retry-limit'}
      retry={state:after,cause:result.cause}
      record('backoff',{id,ms,chain:after.chain,cause:result.cause})
      const until=Date.now()+ms
      while(Date.now()<until&&!leaving&&!stopped(dir)&&!exists(dir,'trainer.pid')){
        await wait(Math.min(1000,Math.max(1,until-Date.now())))
      }
    }
  }catch(e){
    if(existsSync(run))record('error',{message:e.stack})
    throw e
  }finally{
    process.off('SIGINT',stop)
    process.off('SIGTERM',stop)
    if(existsSync(lock)&&text(lock)===owner)unlinkSync(lock)
  }
}

if(import.meta.main){
  const action=mode(process.argv.slice(2))
  if(action==='--run')setPriority(0,low)
  const signature=sources()
  const {root}=await import('./mistvale-evolution-inlet-selfplay-loop.mjs')
  const {sources:dependencies}=await import('./mistvale-evolution-toll-eval-control.mjs')
  const {version}=await import('./mistvale-evolution-jobs.mjs')
  const revision=()=>version([...dependencies(basename(args[2]))])
  assert.equal(dirname(root),parent)
  assert.match(basename(root),hex)
  assert.equal(signature,sources(),'Trainer or preload changed during startup')
  const state=action==='--status'?status(root):await supervise(root,signature,revision)
  console.log(JSON.stringify({root,...state}))
  if(action==='--run'&&!['complete','stopped'].includes(state.state))process.exitCode=1
}

// No signal, pause-file removal, historical rewrite, shell command or
// program supplied by a report. One manual recovery targets only River.
import assert from 'node:assert/strict'
import {readFileSync,existsSync,writeFileSync,mkdirSync,unlinkSync,readdirSync,statfsSync} from 'node:fs'
import {join} from 'node:path'
import {spawn,execFileSync} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import {read,digest} from './mistvale-evolution-watchdog-checkpoint.mjs'
import {root} from './mistvale-evolution-watchdog-process.mjs'

export function mayStart(sample,expected){
  const {river,flow,now,checkpoint:c}=sample
  assert.match(expected,/^[a-f0-9]{64}$/)
  assert.equal(c?.deep,true,'Require full checkpoint validation')
  assert.equal(c?.token,expected,'Checkpoint changed')
  assert.equal(c.stage,flow.stage)
  assert.ok(!sample.unresolved.length,'Unidentified Node process')
  assert.ok(['missing','producer-exited'].includes(river.status)&&!river.job&&!river.pids.length,'Producer present or ambiguous')
  assert.ok(!flow.pause&&flow.phase!=='paused'&&flow.phase!=='error'&&
    ['running','uncertain','more-timeouts','slower-attacks','accepted'].includes(flow.reason),'Paused, failed or intentionally stopped')
  assert.ok(flow.last>0&&now-Math.max(flow.last,flow.statusModified)>=5*60000,'Checkpoint still fresh')
  assert.ok(sample.free>=5*1024**3,'Insufficient free space')
}
export function checkRate(events,expected,now){
  const attempts=events.filter(e=>e.kind==='intent')
  for(const event of attempts){
    assert.ok(Number.isSafeInteger(event.time)&&event.time>0&&event.time<=now,'Invalid clock or ledger')
    assert.ok(event.token!==expected,'Already attempted this checkpoint')
    assert.ok(now-event.time>=3600000,'Recovery cooldown')
  }
  assert.ok(attempts.filter(e=>now-e.time<86400000).length<3,'Daily recovery limit')
}
const save=(dir,record)=>{
  const key=digest(record)
  writeFileSync(join(dir,key+'.json'),JSON.stringify(record)+'\n',{flag:'wx'})
  return key
}
export function receipt(dir,report){
  const path=join(dir,'reports')
  mkdirSync(path,{recursive:true})
  return save(path,report)
}
export async function onceOnly(dir,expected,{inspect,validate,launch,now=Date.now}){
  const journal=join(dir,'recovery')
  mkdirSync(journal,{recursive:true})
  const lock=join(journal,'watchdog.lock'),nonce=randomUUID()
  writeFileSync(lock,nonce,{flag:'wx'})
  try{
    const records=readdirSync(journal).filter(t=>t.endsWith('.json')).map(f=>{
      const e=read(join(journal,f))
      assert.equal(f,digest(e)+'.json','Damaged recovery journal')
      return e
    })
    checkRate(records,expected,now())
    const a=await inspect()
    mayStart(a,expected)
    // No repair attempt is made if the trainer cannot reproduce its
    // entire sealed history, including bootstrap and environment hashes.
    await validate()
    const b=await inspect()
    mayStart(b,expected)
    assert.deepEqual([b.river.status,b.river.owner],[a.river.status,a.river.owner])
    assert.equal(readFileSync(lock,'utf8'),nonce)
    const token=expected
    const intent=save(journal,{kind:'intent',token,time:now(),nonce,old:b.river.owner})
    try{
      const pid=await launch()
      assert.ok(Number.isSafeInteger(pid)&&pid>0,'Failed to confirm the exact new owner')
      save(journal,{kind:'started',token,intent,time:now(),pid})
      return {intent,pid}
    }catch(e){
      save(journal,{kind:'unconfirmed',token,intent,time:now()})
      throw e
    }
  }finally{
    if(existsSync(lock)&&readFileSync(lock,'utf8')===nonce)unlinkSync(lock)
  }
}
export function available(dir){
  const disk=statfsSync(dir)
  return disk.bavail*disk.bsize
}
export async function start(argv,confirm,{timeout=20000,cwd=root}={}){
  const env={...process.env}
  // Match only the pinned runtime. Do not inherit optional Node preloads.
  for(const k in env)if(/^NODE_OPTIONS$/i.test(k))delete env[k]
  const child=spawn(process.execPath,argv,{cwd,env,windowsHide:true,detached:true,stdio:'ignore',shell:false})
  await once(child,'spawn')
  child.unref()
  const start=Date.now()
  do{
    if(child.exitCode!==null||child.signalCode!==null)break
    if(await confirm(child.pid))return child.pid
    await wait(500)
  }while(Date.now()-start<timeout)
  throw Error('Recovery not confirmed. Inspect the producer before taking further action')
}
export function recover(dir,expected,inspect,confirm){
  const trainer='scripts/train-mistvale-evolution.mjs'
  const common=['--name','river','--threads','2','--no-export']
  // Existing upgrade records trigger continuation automatically. Deliberately
  // omit --resume because that switch deletes a concurrent manual pause.
  const args=['--import','./scripts/mistvale-v13-fast.mjs',trainer,...common]
  assert.ok(!process.env.NODE_OPTIONS,'Unexpected runtime overrides')
  const validate=()=>execFileSync(process.execPath,[trainer,...common,'--verify'],{
    cwd:root,windowsHide:true,stdio:'ignore',shell:false})
  return onceOnly(dir,expected,{inspect,validate,launch:()=>start(args,confirm)})
}

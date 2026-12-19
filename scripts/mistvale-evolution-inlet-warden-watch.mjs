// Default mode is strictly read-only. No script here can take a command,
// destination, split, training limit or PID from the command line.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {appendFileSync,closeSync,existsSync,mkdirSync,openSync,readdirSync,realpathSync,
  statfsSync,statSync,unlinkSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {exe,file,home,inlet,project,queues,roles,sha,verifySources} from './mistvale-evolution-inlet-warden-queue.mjs'
import {observe} from './mistvale-evolution-inlet-warden-handles.mjs'
import {decision,fault,identity} from './mistvale-evolution-inlet-warden-policy.mjs'

const lock=join(home,'watch.lock')
const stopped=()=>[home,inlet,...roles.map(r=>r.dir)].some(d=>['pause','stop','STOP'].some(k=>existsSync(join(d,k))))
const space=()=>{const disk=statfsSync(project);return disk.bsize*disk.bavail>=5*1024**3}
const logs=(dir,name)=>({out:join(dir,name+'.log'),err:join(dir,name+'.err')})
const birth=ticks=>Number(BigInt(ticks)/10000n-62135596800000n)
function enroll(r,p,paths){
  const err=statSync(paths.err),out=statSync(paths.out)
  assert.ok([err,out].every(s=>s.isFile()&&Math.abs(s.birthtimeMs-birth(p.born))<2000))
  assert.ok(Number.isSafeInteger(err.ino)&&err.ino>0)
  assert.equal(file(paths.err),'','Only attach to clean stderr')
  const first=file(paths.out).split(/\r?\n/,1)[0]
  if(r.name==='variety')assert.deepEqual(JSON.parse(first),{revision:r.revision,chain:r.plan,limit:r.limit,mode:'follow'})
  else assert.equal(first,r.dir)
  return {pid:p.pid,born:p.born,err:paths.err,ino:err.ino,since:Date.now()}
}
function stderr(who){
  const s=statSync(who.err)
  const err=s.size<=131072?file(who.err):null
  return {sameFile:err!==null&&s.ino===who.ino,err,modified:s.mtimeMs,since:who.since}
}
function attempts(r){
  const prefix='attempt-'+r.name+'-'
  return readdirSync(home).filter(k=>k.startsWith(prefix)&&k.endsWith('.json')).map(k=>{
    const a=JSON.parse(file(join(home,k)))
    assert.ok(a.name===r.name&&Number.isSafeInteger(a.at)&&/^[0-9a-f]{64}$/.test(a.chain))
    return a
  })
}

export function classify(states,snap,people,options){
  const result={}
  for(const r of roles){
    const k=r.name,who=people[k],queue=states[k]
    const id=identity(r,who,queue,snap)
    const native=snap.exits.find(p=>p.pid===who.pid&&p.born===who.born)
    if(id==='absent'&&native&&!who.exit&&!queue.complete){
      const proof={...options.stderr(who),ready:queue.ready}
      const cause=fault(k,native,proof,people.variety.exit)
      who.exit={...native,cause,chain:queue.chain,error:proof.err?.slice(-3000)}
    }
    const upstream={live:result.variety?.status==='active',complete:result.variety?.status==='complete',
      recovered:!!people.variety.recovered}
    const status=decision({...options,identity:id,queue,exit:who.exit,prior:options.prior[k],upstream})
    result[k]={status,pid:who.pid,born:who.born,closed:queue.closed,limit:r.limit,
      required:queue.required,chain:queue.chain,exit:who.exit??native}
  }
  return result
}

async function admit(observer){
  verifySources()
  const states=queues(true),snap=await observer.read(),people={}
  for(const r of roles){
    const q=states[r.name]
    const id=identity(r,r,q,snap)
    if(id==='absent'&&q.complete){people[r.name]={pid:r.pid,born:r.born};continue}
    assert.equal(id,'active',r.name+' identity unavailable, no admission')
    people[r.name]=enroll(r,r,logs(inlet,r.name+'-'+r.stamp))
  }
  const ready=!stopped()&&space()&&!existsSync(lock)
  const token=ready?sha([roles,peopleKey(people),project]):null
  const report=Object.fromEntries(roles.map(r=>{
    const q=states[r.name]
    return [r.name,{pid:r.pid,closed:q.closed,limit:r.limit,required:q.required,
      status:q.complete?'complete':q.ready?'active':'waiting'}]
  }))
  return {people,report,token}
}
function peopleKey(people){
  return roles.map(r=>{const p=people[r.name];return [p.pid,p.born,p.ino]})
}

// Commit a rate-limit receipt before spawning. A crash between the receipt
// and spawn consumes an attempt. Orphan watch.lock files are never reclaimed.
function launch(r,entry,run,record){
  const uid=randomUUID(),paths=logs(run,r.name+'-'+uid)
  const attempt={at:Date.now(),name:r.name,chain:entry.chain,previous:entry.pid,cause:entry.exit.cause}
  writeFileSync(join(home,'attempt-'+r.name+'-'+uid+'.json'),JSON.stringify(attempt),{flag:'wx'})
  const out=openSync(paths.out,'wx')
  try{
    const err=openSync(paths.err,'wx')
    try{
      assert.ok(!stopped()&&space()&&!existsSync(join(r.dir,'trainer.pid')))
      const env={...process.env}
      delete env.NODE_OPTIONS
      delete env.NODE_PATH
      const child=spawn(exe,r.args,{cwd:project,env,windowsHide:true,detached:true,stdio:['ignore',out,err]})
      child.on('error',e=>record('launch-error',{...attempt,message:e.message}))
      child.unref()
      assert.ok(Number.isInteger(child.pid))
      record('spawn',{...attempt,pid:child.pid,paths})
      return {pid:child.pid,paths,at:attempt.at}
    }finally{closeSync(err)}
  }finally{closeSync(out)}
}

async function watch(observer,{people,token}){
  mkdirSync(home,{recursive:true})
  assert.equal(realpathSync.native(home),home)
  const run=join(home,randomUUID())
  const owner=JSON.stringify({pid:process.pid,token,run})
  writeFileSync(lock,owner,{flag:'wx'})
  let quitting=false
  const stop=()=>{quitting=true}
  process.on('SIGINT',stop)
  process.on('SIGTERM',stop)
  const halt=()=>quitting||stopped()
  const blocked=report=>Object.values(report).some(t=>['conflict','unproven','starting','stopped'].includes(t.status))
  const record=(event,info)=>appendFileSync(join(run,'events.jsonl'),JSON.stringify({at:Date.now(),event,info})+'\n')
  async function inspect(deep){
    if(deep)verifySources()
    if(deep)queues(true)
    const prior=Object.fromEntries(roles.map(r=>[r.name,attempts(r)]))
    const snap=await observer.read()
    const states=queues()
    return classify(states,snap,people,{stopped:halt(),space:space(),now:Date.now(),stderr,prior})
  }
  try{
    mkdirSync(run)
    record('admitted',people)
    let previous
    while(!halt()){
      let report=await inspect(false)
      // A normal exit can remove trainer.pid while CIM is taking a snapshot.
      // Re-read both sources before reporting a conflict. Never reclaim a PID.
      if(!halt()&&Object.values(report).some(t=>['conflict','starting'].includes(t.status))){
        record('recheck',report)
        await wait(3000)
        report=await inspect(false)
      }
      if(previous!==sha(report)){record('status',report);previous=sha(report)}
      if(blocked(report)){
        record('refused',report)
        break
      }
      const candidates=roles.filter(r=>report[r.name].status==='eligible')
      if(candidates.length){
        const r=candidates[0],k=r.name,again=await inspect(true),confirmed=again[k]
        if(blocked(again)||confirmed.status!=='eligible'||halt())continue
        assert.equal(file(lock),owner)
        const pending=launch(r,confirmed,run,record)
        // No retries on a startup failure or an unverifiable handoff.
        while(!halt()){
          await wait(3000)
          const snap=await observer.read(),q=queues()[k]
          const p=snap.nodes.find(t=>t.pid===pending.pid)
          assert.ok(p&&birth(p.born)>=pending.at-100&&Date.now()-pending.at<120000)
          const id=identity(r,p,q,snap)
          assert.ok(id==='active'||id==='starting')
          if(id==='active'&&statSync(pending.paths.out).size){
            people[k]={...enroll(r,p,pending.paths),recovered:true}
            record('confirmed',{role:k,...people[k]})
            break
          }
        }
        continue
      }
      const statuses=Object.values(report).map(t=>t.status)
      if(statuses.every(s=>['complete','limit','disk','no-producer','no-recovery','stopped'].includes(s)))break
      await wait(15000)
    }
    record('end',{stopped:halt()})
  }catch(e){
    record('error',{message:e.stack})
    throw e
  }finally{
    process.off('SIGINT',stop)
    process.off('SIGTERM',stop)
    if(file(lock)===owner)unlinkSync(lock)
  }
}

if(import.meta.main){
  const args=process.argv.slice(2)
  const watching=args.length===3&&args[0]==='--watch'&&args[1]==='--expect'
  assert.ok(watching||!args.length||(args.length===1&&args[0]==='--inspect'))
  const observer=observe()
  try{
    const status=await admit(observer)
    console.log(JSON.stringify({mode:watching?'watch':'read-only',report:status.report,token:status.token}))
    if(watching){
      assert.ok(status.token&&status.token===args[2],'Admission changed or disabled')
      await watch(observer,status)
    }
  }finally{observer.close()}
}

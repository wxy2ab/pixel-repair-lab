// A one-shot handoff for the frozen search challenger. No new fitting,
// River writes, process management, fallback trials, or automatic promotion.
import assert from 'node:assert/strict'
import {appendFileSync,existsSync,mkdirSync,readFileSync,readdirSync,statfsSync,statSync,unlinkSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {parseArgs} from 'node:util'
import {setTimeout as sleep} from 'node:timers/promises'
import {digest,read,save,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {unpack,version} from './mistvale-evolution-jobs.mjs'
import {classify,processes} from './mistvale-evolution-watchdog-process.mjs'
import {assignments,forward,home,prepared} from './mistvale-evolution-quota-source.mjs'
import {frozen} from './mistvale-evolution-quota-fit.mjs'
import {design,trial} from './mistvale-evolution-quota-trial.mjs'

export const candidate='7b4aada1588765ea3a70b7c54d7c16ad1f186d761d1074cbb96ab3d53e4c3420'
assert.equal(forward,26)
const river=join(dirname(home),'river'),dir=join(home,candidate,'wait-26')
const revision=version([import.meta.url,'mistvale-evolution-watchdog-process.mjs'])
const ttl=24*60*60000,interval=120000
const request={candidate,mode:'run',threads:1}

export function options(args){
  const {values:v}=parseArgs({args,options:{arm:{type:'boolean'},status:{type:'boolean'},
    producer:{type:'string'},birth:{type:'string'}}})
  if(!v.arm){
    assert.ok(!v.producer&&!v.birth,'Producer binding requires --arm')
    return null
  }
  assert.ok(!v.status,'Choose --arm or --status')
  const id=x=>/^[1-9][0-9]*$/.test(x)&&Number.isSafeInteger(Number(x))
  assert.ok(id(v.producer)&&id(v.birth),'Supply --producer and --birth in Unix milliseconds')
  return {pid:Number(v.producer),birth:Number(v.birth)}
}
function producer(){
  const file=join(river,'trainer.pid'),table=processes()
  const lock=existsSync(file)?{pid:Number(readFileSync(file,'utf8')),time:statSync(file).mtimeMs}:null
  return {owner:classify(table,'river',lock),uncertain:table.uncertain.length}
}
export function decision(binding,{owner,uncertain,status,paused}){
  const stop=reason=>({action:'exit',reason})
  if(owner.status!=='live')return stop('river-'+owner.status)
  if(owner.owner!==binding.pid||owner.job.pid!==binding.pid||owner.job.birth!==binding.birth)
    return stop('producer-replaced')
  if(paused||status.phase==='paused')return stop('river-paused')
  if(status.name!=='river'||status.reason!=='running'||!Number.isInteger(status.stage)||
    status.history.length!==status.stage-1)return stop('invalid-river-state')
  if(status.stage===forward-1)return {action:'wait',reason:'previous-stage'}
  if(status.stage!==forward||status.phase!=='search')return stop('outside-opening-window')
  if(uncertain)return {action:'wait',reason:'ambiguous-inventory'}
  return {action:'check'}
}

// Ensure this really is the product of the live training pool. Do not
// inspect winners, scores or candidate performance before launching.
export function evidence(fit,opening,status,path){
  const {env}=fit,{pool,request}=opening
  const peer=read(join(path,'planner.json')),plan=read(join(path,'plan.json'))
  assert.equal(digest(plan),request.plan)
  assert.equal(digest(peer),request.peer)
  assert.deepEqual(plan.diagnosis,status.diagnosis)
  assert.equal(pool.champion.stage,status.champion)
  assert.equal(pool.planner.stage,status.history.at(-1).planner.active)
  assert.equal(status.total,env.config.maps)
  const task=assignments(env.config,forward).find(job=>existsSync(join(path,'search',job.i+'.json.gz')))
  if(!task)return null
  const id=digest({source:env.source,pool:{...pool,challenger:peer}})
  const key=digest([id,'search',task,undefined,env.config.budget])
  const row=unpack({file:join(path,'search',task.i+'.json.gz'),key,job:task})
  assert.equal(!!row.probe,task.probe)
  return {i:task.i,key}
}
export function snapshot(binding){
  const state=producer(),status=read(join(river,'status.json'))
  const stopped=existsSync(join(river,'pause'))
  const verdict=decision(binding,{...state,status,paused:stopped})
  const base={stage:status.stage,phase:status.phase,done:status.done,total:status.total}
  if(verdict.action!=='check')return {...base,...verdict}
  const fit=frozen(candidate),opening=prepared(fit.env)
  assert.ok(opening,'Missing official stage 26 files')
  const path=stagePath(river,forward)
  const proof=evidence(fit,opening,status,path)
  if(!proof)return {...base,action:'wait',reason:'first-search-job'}
  const db=design(fit,opening)
  const {bavail,bsize}=statfsSync(dir)
  // Preserve the producer's own disk-space floor plus a margin.
  if(bavail*bsize<6*1024**3)return {...base,action:'exit',reason:'disk-space'}
  return {...base,action:'ready',proof,source:db.source,pairs:db.tasks.length}
}

function readState(path){
  const file=join(path,'status.json')
  return existsSync(file)?read(file):{candidate,state:'not-armed'}
}
// Single testable state machine. The production command passes only the
// fixed live snapshot and the archived trial, never arbitrary executables.
export async function waitOnce(path,binding,inspect,run,{clock=Date.now,pause=sleep}={}){
  mkdirSync(path,{recursive:true})
  const pid=process.pid,start=clock(),deadline=start+ttl
  const lock=join(path,'wait.pid'),ticket=join(path,'start.json'),stop=join(path,'cancel')
  const trials=join(dirname(path),'search-26')
  const old=()=>existsSync(ticket)||existsSync(trials)&&readdirSync(trials).length>0
  const record=(state,details={})=>{
    const value={candidate,forward,revision,pid,binding,start,deadline,now:clock(),state,...details}
    appendFileSync(join(path,'events.jsonl'),JSON.stringify(value)+'\n')
    save(join(path,'status.json'),value)
    return value
  }
  writeFileSync(lock,String(pid),{flag:'wx'})
  try{
    const end=()=>{
      if(existsSync(stop))return 'cancelled'
      if(clock()>=deadline)return 'timeout'
      if(old())return 'already-started'
      return null
    }
    const exit=reason=>record('stopped',{reason})
    if(old())return {candidate,state:'stopped',reason:'already-started'}
    record('armed',{interval})
    while(true){
      const before=end()
      if(before)return exit(before)
      const sample=inspect(binding)
      if(sample.action==='exit')return record('stopped',{sample,reason:sample.reason})
      if(sample.action==='wait'){
        record('waiting',{sample})
        await pause(Math.min(interval,Math.max(0,deadline-clock())))
        continue
      }
      assert.equal(sample.action,'ready')
      const confirmed=inspect(binding)
      if(confirmed.action!=='ready'||confirmed.source!==sample.source)return exit('opening-changed')
      const last=end()
      if(last)return exit(last)
      const item={pid,revision,at:clock(),binding,request,confirmed}
      // A crash after this point requires manual review. No automatic retry.
      writeFileSync(ticket,JSON.stringify(item)+'\n',{flag:'wx'})
      record('running',{confirmed,request})
      const {summary,dir:result}=await run({...request})
      assert.equal(summary.source,confirmed.source)
      assert.equal(summary.parent,candidate)
      assert.equal(summary.stage,forward)
      assert.equal(summary.paired,confirmed.pairs)
      assert.equal(summary.published,false)
      return record('complete',{result,source:confirmed.source,pairs:summary.paired,hash:digest(summary)})
    }
  }catch(error){
    record('failed',{message:String(error.message).slice(0,400)})
    throw error
  }finally{
    if(readFileSync(lock,'utf8')===String(pid))unlinkSync(lock)
  }
}
if(import.meta.main){
  const binding=options(process.argv.slice(2))
  if(binding)frozen(candidate)
  const row=binding?await waitOnce(dir,binding,snapshot,trial):readState(dir)
  console.log(JSON.stringify({dir,...row}))
}

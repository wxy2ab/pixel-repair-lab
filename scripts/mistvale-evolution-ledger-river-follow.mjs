// Bounded, opt-in watcher. Observe only signed work from one existing
// producer. The learner holds its own write lock. It never changes River.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,statSync,statfsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {parseArgs} from 'node:util'
import {read,digest,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {classify,processes} from './mistvale-evolution-watchdog-process.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {river} from './mistvale-evolution-rank-repair-cohort.mjs'
import {home} from './mistvale-evolution-ledger-river-source.mjs'
import {context,run,sealed} from './mistvale-evolution-ledger-river-cycle.mjs'

const runtime=6*3600000,interval=90000
const log=record=>console.log(JSON.stringify({time:new Date().toISOString(),pid:process.pid,...record}))
const regular=x=>Number.isSafeInteger(x)&&x>0
export function bound(args){
  const {values:v}=parseArgs({args,options:{through:{type:'string'},threads:{type:'string'},arm:{type:'boolean'},
    producer:{type:'string'},birth:{type:'string'}}})
  const through=Number(v.through??38),threads=Number(v.threads??2)
  assert.ok(regular(through)&&through>=38&&through<=4999&&[1,2].includes(threads))
  if(!v.arm){
    assert.ok(!v.producer&&!v.birth)
    return {through,threads}
  }
  const binding={pid:Number(v.producer),birth:Number(v.birth)}
  assert.ok(regular(binding.pid)&&regular(binding.birth))
  return {through,threads,binding}
}
export function decision(binding,view){
  const {n,owner,paused,status,complete,disk,uncertain}=view
  const stop=reason=>({action:'stop',reason})
  if(paused||status.phase==='paused')return stop('paused')
  if(status.name!=='river'||status.reason!=='running'||status.history.length!==status.stage-1||
    status.champion!==0||!Number.isInteger(status.stage))return stop('changed-source')
  if(owner.status!=='live'||owner.owner!==binding.pid||owner.job.pid!==binding.pid||
    owner.job.birth!==binding.birth)return stop('producer-changed')
  if(disk<6*1024**3)return stop('disk')
  if(uncertain)return {action:'wait',reason:'uncertain-process'}
  if(!complete||status.stage<=n)return {action:'wait',reason:'not-sealed'}
  return {action:'ready'}
}
function snapshot(n,binding){
  const file=join(river,'trainer.pid'),table=processes()
  const owner=classify(table,'river',existsSync(file)?{
    pid:Number(readFileSync(file,'utf8')),time:statSync(file).mtimeMs}:null)
  const status=read(join(river,'status.json'))
  const paused=[home,river].some(d=>existsSync(join(d,'pause')))
  const {bsize,bavail}=statfsSync(home)
  const view={n,owner,status,paused,complete:sealed(n),disk:bavail*bsize,uncertain:table.uncertain.length}
  return {stage:status.stage,phase:status.phase,done:status.done,n,producer:owner.owner,birth:owner.job?.birth,
    owner:owner.status,uncertain:view.uncertain,...decision(binding??owner.job??{},view)}
}
export async function follow({through,threads,binding}){
  if(!binding)return log(snapshot(through))
  const release=lock(join(home,'follow'))
  try{
    const deadline=Date.now()+runtime
    const {key,folder,config}=context()
    log({key,binding,deadline,through,threads})
    for(let n=38;n<=through;n++){
      const here=stagePath(folder,n),prior=stagePath(folder,n-1)
      const last=read(join(prior,'summary.json'))
      assert.equal(last.next,digest(read(join(prior,'next.json'))))
      assert.equal(last.tip,digest(read(join(stagePath(river,n-1),'summary.json'))))
      if(existsSync(join(here,'summary.json'))){
        log({n,action:'already-completed'})
        continue
      }
      for(;;){
        if(Date.now()>=deadline)return log({n,action:'stop',reason:'deadline'})
        const view=snapshot(n,binding)
        log(view)
        if(view.action==='stop')return
        if(view.action==='ready')break
        await delay(interval)
      }
      const s=read(join(stagePath(river,n),'summary.json'))
      assert.equal(s.source,config.source)
      assert.equal(s.hashes.prev,last.tip)
      assert.equal(s.champion,0)
      const result=await run({through:n,threads,progress:(done,total)=>log({n,done,total})})
      assert.equal(result.key,key)
      assert.equal(result.summary.stage,n)
      assert.equal(result.summary.tip,digest(s))
      const checked=await run({through:n,threads:1,verify:true})
      assert.deepEqual(checked.summary,result.summary)
      log({n,action:'verified',summary:result.summary})
    }
    log({action:'complete',through})
  }finally{release()}
}
if(import.meta.main)await follow(bound(process.argv.slice(2)))

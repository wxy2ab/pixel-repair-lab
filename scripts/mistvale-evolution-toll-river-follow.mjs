// Bounded, read-only by default. No producer control, no automatic
// promotion, no repeated launches or lock reclamation.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,statSync,statfsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {read,digest,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {classify,processes} from './mistvale-evolution-watchdog-process.mjs'
import {river} from './mistvale-evolution-rank-repair-cohort.mjs'
import {sealed} from './mistvale-evolution-ledger-river-cycle.mjs'
import {home as archive} from './mistvale-evolution-ledger-river-source.mjs'
import {decision} from './mistvale-evolution-ledger-river-follow.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {conflict,legacyBusy,home,run} from './mistvale-evolution-toll-river-cycle.mjs'

const log=value=>console.log(JSON.stringify({time:new Date().toISOString(),pid:process.pid,...value}))
const interval=120000
export function options(args){
  const {values:v}=parseArgs({args,options:{arm:{type:'boolean'},through:{type:'string'},
    threads:{type:'string'},hours:{type:'string'},producer:{type:'string'},birth:{type:'string'}}})
  const through=Number(v.through??41),hours=Number(v.hours??12),threads=Number(v.threads??2)
  assert.ok(Number.isSafeInteger(through)&&through>=39&&through<5000)
  assert.ok(Number.isSafeInteger(hours)&&hours>0&&hours<=48)
  assert.ok([1,2].includes(threads))
  if(!v.arm){
    assert.ok(!v.producer&&!v.birth)
    return {through,threads,hours}
  }
  const binding={pid:Number(v.producer),birth:Number(v.birth)}
  assert.ok(Object.values(binding).every(t=>Number.isSafeInteger(t)&&t>1))
  return {through,threads,hours,binding}
}
export function verdict(view,binding){
  const stop=reason=>({action:'stop',reason})
  if(view.duplicate)return stop('older-experiment-found')
  if(view.busy)return stop('older-worker-active')
  if(view.status.phase==='ready'&&!view.paused&&view.status.champion===0&&
    view.owner.status==='live'&&view.owner.owner===binding.pid&&view.owner.job.birth===binding.birth)
    return {action:'wait',reason:'producer-committing'}
  return decision(binding,view)
}
function snapshot(n,binding){
  const file=join(river,'trainer.pid'),table=processes()
  const owner=classify(table,'river',existsSync(file)?{pid:Number(readFileSync(file,'utf8')),time:statSync(file).mtimeMs}:null)
  const status=read(join(river,'status.json'))
  const {bsize,bavail}=statfsSync(river)
  const view={n,owner,status,complete:sealed(n),disk:bsize*bavail,uncertain:table.uncertain.length,
    paused:[home,river,archive].some(p=>existsSync(join(p,'pause'))),duplicate:conflict(n),busy:legacyBusy()}
  return {n,stage:status.stage,phase:status.phase,done:status.done,total:status.total,owner:owner.status,
    producer:owner.owner,birth:owner.job?.birth,...verdict(view,binding??owner.job??{})}
}
function validateChain(n,prior){
  const commit=read(join(stagePath(river,n),'summary.json'))
  assert.equal(commit.hashes.prev,prior)
  assert.equal(commit.champion,0)
  assert.equal(commit.stage,n)
  return digest(commit)
}
export async function follow({through,threads,hours,binding}){
  if(!binding)return log(snapshot(through))
  const first=snapshot(39,binding)
  if(first.action==='stop')return log(first)
  const directory=join(home,'watch')
  assert.ok(!existsSync(join(directory,'trainer.pid')),'Active or stale observer. No automatic takeover')
  const release=lock(directory),deadline=Date.now()+hours*3600000
  try{
    const original=await run({through:38,threads:1,verify:true})
    let tip=original.summary.tip
    log({action:'verified-origin',through,threads,deadline,key:original.key,tip,binding})
    for(let n=39;n<=through;n++){
      for(;;){
        if(Date.now()>=deadline)return log({n,action:'stop',reason:'deadline'})
        const view=snapshot(n,binding)
        log(view)
        if(view.action==='stop')return
        if(view.action==='ready')break
        await delay(interval)
      }
      tip=validateChain(n,tip)
      const result=await run({through:n,threads,progress:(done,total)=>log({n,action:'collect',done,total})})
      assert.equal(result.key,original.key)
      assert.equal(result.summary.tip,tip)
      const check=await run({through:n,verify:true,latestOnly:true,threads:1})
      assert.deepEqual(result,check)
      const {all,...summary}=result.summary
      log({n,action:'verified',key:result.key,summary,gate:all.learned.gate})
    }
    log({through,action:'complete'})
  }finally{release()}
}
if(import.meta.main)await follow(options(process.argv.slice(2)))

// Read only by default. Example snapshots:
//   node scripts/mistvale-evolution-watchdog.mjs --deep --record
//   node scripts/mistvale-evolution-watchdog.mjs --samples 4 --seconds 30
// A single explicit --recover --expect <deep checkpoint token> can resume
// an absent River producer, never a live one or an intentionally paused run.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {setTimeout as wait} from 'node:timers/promises'
import {checkpoint,progress} from './mistvale-evolution-watchdog-checkpoint.mjs'
import {root,processes,inspect,activity} from './mistvale-evolution-watchdog-process.mjs'
import {available,receipt,recover} from './mistvale-evolution-watchdog-recover.mjs'

const home=join(root,'training/mistvale/evolution')
const riverDir=join(home,'river'),folder=join(home,'watchdog')
export function options(args){
  const {values:v}=parseArgs({args,options:{samples:{type:'string'},seconds:{type:'string'},
    record:{type:'boolean'},recover:{type:'boolean'},expect:{type:'string'},deep:{type:'boolean'}}})
  const samples=Number(v.samples??2),seconds=Number(v.seconds??2)
  assert.ok(Number.isInteger(samples)&&samples>=2&&samples<=240)
  assert.ok(Number.isInteger(seconds)&&seconds>=1&&seconds<=600)
  assert.equal(!!v.recover,v.expect!==undefined,'Use --expect with --recover only')
  if(v.recover)assert.match(v.expect,/^[0-9a-f]{64}$/)
  return {...v,samples,seconds,deep:!!(v.deep||v.recover)}
}
function sample(){
  const state=inspect(home,processes())
  return {...state,now:Date.now(),flow:progress(riverDir),free:available(riverDir)}
}
async function valid(deep){
  const c=await checkpoint(riverDir,deep)
  const state=sample()
  assert.equal(c.stage,state.flow.stage,'Concurrent stage boundary. Resample')
  return {...state,checkpoint:c}
}
async function observe(deep){
  try{return await valid(deep)}
  catch(e){
    const error=String(e.message).split('\n')[0].slice(0,300)
    return {error,now:Date.now()}
  }
}
export async function run(v){
  const readings=[]
  let first=null,last=null
  for(let i=0;i<v.samples;i++){
    if(i)await wait(v.seconds*1000)
    const state=i===v.samples-1?await observe(v.deep):sample()
    if(!first)first=state
    readings.push({time:state.now,cpu:state.river?.job?.cpu,phase:state.flow?.phase,
      done:state.flow?.done,state:state.error?'unverified':activity(first,state)})
    last=state
  }
  if(!last.error&&last.now>first.now){
    for(const item of [last.relay,...last.forwards]){
      const prev=[first.relay,...first.forwards].find(p=>p.role===item.role)
      if(item.status!=='live'||prev?.status!=='live'||prev.job.birth!==item.job.birth||
        prev.job.pid!==item.job.pid)continue
      item.coreUsage=(item.job.cpu-prev.job.cpu)/(last.now-first.now)
      if(item.input==='waiting'&&item.coreUsage>.02)item.input='producing-in-parallel'
    }
  }
  const status=readings.at(-1).state
  const report={schema:1,status,readings,...last}
  if(v.record)report.receipt=receipt(folder,report)
  console.log(JSON.stringify(report))
  if(last.error){process.exitCode=2;return report}
  if(v.recover){
    assert.ok(readings.every(t=>['producer-exited','missing'].includes(t.state)),'Do not take over a producer')
    const confirmed=pid=>{
      const {river}=inspect(home,processes())
      return river.status==='live'&&river.owner===pid&&river.job?.pid===pid
    }
    const result=await recover(folder,v.expect,()=>valid(true),confirmed)
    console.log(JSON.stringify({recovery:result}))
  }
  return report
}
if(import.meta.main)await run(options(process.argv.slice(2)))

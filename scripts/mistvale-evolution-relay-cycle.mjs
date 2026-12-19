// Resume one committed generation at a time. A cycle covers every unresolved
// map, including boards with no successful ancestor. A hard board stays in
// the queue after a loss, independently of its estimated chance of winning.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {parseArgs} from 'node:util'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,save,stagePath,digest} from './mistvale-v13-auto-jobs.mjs'
import {home} from './mistvale-evolution-relay-games.mjs'
import {search,seed} from './mistvale-evolution-relay-driver.mjs'
import {check} from './mistvale-evolution-relay-check.mjs'

const folder=join(home,'cycles')
function busy(dir){
  const file=join(dir,'trainer.pid')
  if(!existsSync(file))return false
  try{
    const pid=Number(read(file))
    assert.ok(Number.isSafeInteger(pid)&&pid>0)
    process.kill(pid,0)
    return true
  }catch(e){
    if(e.code==='ENOENT'||e.code==='ESRCH')return false
    throw e
  }
}
export function progress(group){
  const dir=join(home,'focus',group)
  let step=0
  while(existsSync(join(dir,'round-'+(step+1)+'.json')))step++
  const file=join(dir,'round-'+step+'.json')
  const summary=step?read(file):null
  const proof=join(home,'confirmed','focus',group,'round-'+step+'.json')
  if(summary)assert.ok(summary.group===group&&summary.step===step)
  const confirmed=!!summary&&existsSync(proof)&&read(proof).key===digest(summary)
  return {group,step,confirmed,active:busy(dir),remaining:summary?.remaining??null,
    improved:summary?.improved.length??0,won:summary?.solved.length??0}
}
export function next(status,until){
  // Verify completed discoveries before extending their search.
  const available=status.filter(t=>!t.active&&(t.step&&!t.confirmed||
    t.step<until&&t.remaining!==0))
  available.sort((a,b)=>Number(!!b.step&&!b.confirmed)-Number(!!a.step&&!a.confirmed)||
    a.step-b.step)
  const t=available[0]
  if(t)return {group:t.group,until:t.step&& !t.confirmed?t.step:t.step+1}
}
function roster(fixed,includeNew){
  const ids=[...fixed]
  if(includeNew)for(let i=9;;i++){
    const d=stagePath(join(home,'../river'),i)
    if(!existsSync(join(d,'summary.json')))break
    if(!ids.includes('river-'+i))ids.push('river-'+i)
  }
  return ids
}
export async function cycle({groups='45,6,7,8,123',until=9,threads=6,includeNew=false,follow=false,status=false}={}){
  assert.ok(Number.isSafeInteger(until)&&until>0&&Number.isSafeInteger(threads)&&threads>0&&threads<=16)
  const fixed=groups.split(',')
  assert.ok(fixed.every(g=>/^(?:45|6|7|8|123|river-(?:9|[1-9]\d+))$/.test(g)))
  assert.equal(fixed.length,new Set(fixed).size)
  const state=()=>roster(fixed,includeNew).map(progress)
  if(status)return state()
  const release=lock(folder)
  let closing=false
  const stop=()=>{closing=true}
  process.on('SIGINT',stop)
  process.on('SIGTERM',stop)
  try{
    const pilot=await seed()
    while(!closing){
      const rows=state(),job=next(rows,until)
      const note={pid:process.pid,until,threads,rows,job:job??null}
      save(join(folder,'status.json'),note)
      if(!job){
        if(!follow&&!rows.some(t=>t.active))break
        await delay(15000)
        continue
      }
      console.log(JSON.stringify({next:job}))
      // The runner accepts training cohorts only. The other process may be
      // finishing a manual generation between the inventory and this lock.
      try{
        const run=await search({...job,pilot,threads})
        await check(run,{threads})
      }catch(e){
        if(!/Trainer already active, PID/.test(e.message))throw e
        await delay(3000)
      }
    }
    return state()
  }finally{
    process.off('SIGINT',stop)
    process.off('SIGTERM',stop)
    release()
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{groups:{type:'string'},until:{type:'string'},
    threads:{type:'string'},includeNew:{type:'boolean'},follow:{type:'boolean'},status:{type:'boolean'}}})
  for(const k of ['until','threads'])if(v[k])v[k]=Number(v[k])
  console.log(JSON.stringify(await cycle(v)))
}

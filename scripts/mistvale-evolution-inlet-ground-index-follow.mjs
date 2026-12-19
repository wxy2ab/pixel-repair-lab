// One finite watcher for the two designated-seat SEARCH producers. Checking
// whether a page exists is cheap. Only a changed cut enters the replay path.
import assert from 'node:assert/strict'
import {appendFileSync,existsSync,mkdirSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {constants,setPriority} from 'node:os'
import {home,digest,get,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'

const eq=assert.deepEqual
export const initial='ccaf6d7bc0a8a6b70bc4a903ca98c02e941516d667fd68efeee9918c0693e3be'
const root=join(home,'../inlet-ground-index')
export const journal=join(root,'follow')
const has=(dir,k)=>existsSync(join(dir,k+'.json'))
const fields=['maps','closed','rescue','playFinal','rescueFinal']
export function validateCut(c){
  eq(Object.keys(c).sort(),fields.slice().sort())
  const {maps,closed,rescue,playFinal,rescueFinal}=c
  assert.ok([maps,closed,rescue].every(Number.isSafeInteger)&&maps<=24&&2*closed<=maps&&maps<=2*closed+2)
  assert.ok(rescue>=6&&rescue<=closed)
  assert.ok(typeof playFinal==='boolean'&&typeof rescueFinal==='boolean')
  assert.ok((!playFinal||closed===12)&&(!rescueFinal||rescue===12))
}
export function advanced(last,cut){
  validateCut(last);validateCut(cut)
  for(const k of fields)assert.ok(+cut[k]>=+last[k],'Sealed input regressed: '+k)
  return fields.some(k=>cut[k]!==last[k])
}
export function complete(cut){
  validateCut(cut)
  return cut.maps===24&&cut.closed===12&&cut.rescue===12&&cut.playFinal&&cut.rescueFinal
}

export function snapshot(key,base=root){
  assert.match(key,/^[a-f0-9]{64}$/)
  const dir=join(base,key),plan=get(dir,'plan'),summary=get(dir,'summary')
  const {cut,frames,key:id,...report}=summary
  validateCut(cut)
  eq([key,key,cut,plan.split,plan.scope,plan.usage],
    [digest(plan),id,plan.cut,'search','designated-seat-only','offline-only'])
  const records=get(dir,'records'),signals=get(dir,'signals')
  eq([digest(report),digest(records),digest(signals)],[plan.report,plan.records,plan.signals])
  eq([records.length,report.totals.designated,signals.length,plan.proof.pairs.length,plan.proof.rescue.length],
    [cut.maps,cut.maps,frames,cut.closed,cut.rescue])
  eq(new Set(records.map(t=>t.i)).size,cut.maps)
  for(const [j,r] of records.entries()){
    const pair=Math.floor(j/2)+1
    eq([r.n,r.i,r.seat,r.pair,r.closed,r.rescueClosed],
      [j+1,r.map.i,r.map.seat,pair,pair<=cut.closed,pair<=cut.rescue])
  }
  eq(records.slice(0,4).map(t=>t.traces.length),[13,13,34,3])
  eq(report.streams['ground-intercept'],{attempts:6,newTraces:4,newWins:2})
  return {plan,summary,records,signals}
}

export function continuity(prev,next){
  const a=prev.plan,b=next.plan
  assert.ok(advanced(a.cut,b.cut),'Duplicate checkpoint')
  eq(a.revision,b.revision)
  for(const k of ['bank','revisions','plans','summaries','intercept'])eq(a.proof[k],b.proof[k])
  for(const k of ['pairs','rescue'])eq(a.proof[k],b.proof[k].slice(0,a.proof[k].length))
  for(const [j,r] of prev.records.entries()){
    const n=next.records[j]
    eq([n.map,n.model],[r.map,r.model])
    eq(n.attempts.slice(0,r.attempts.length),r.attempts)
    eq(n.traces.slice(0,r.traces.length),r.traces)
    if(r.rescueClosed)eq(n,r)
  }
  const frames=new Map(next.signals.map(f=>[f.id,f]))
  for(const f of prev.signals)eq(frames.get(f.id),f)
}

function event(step,parent,s){
  const {key,cut,frames,totals,unresolved}=s.summary
  return {step,parent,key,cut,frames,totals,unresolved}
}
function end(state){
  const {step,chain,data}=state,{key,cut,totals,unresolved}=data.summary
  assert.ok(complete(cut))
  return {step,chain,key,cut,totals,unresolved}
}

// Incomplete writes are not checkpoints. A restart verifies the immutable
// snapshots and record links, without calling any match or replay function.
export function resume(dir=journal,base=root){
  const files=existsSync(dir)?readdirSync(dir):[]
  const count=files.filter(t=>t.startsWith('step-')&&t.endsWith('.json')).length
  let state={step:0,chain:initial,data:snapshot(initial,base)}
  for(let step=1;step<=count;step++){
    const row=get(dir,'step-'+step),data=snapshot(row.key,base)
    eq(row,event(step,state.chain,data))
    continuity(state.data,data)
    state={step,chain:digest(row),data}
  }
  const done=has(dir,'done')
  if(done)eq(get(dir,'done'),end(state))
  return {...state,done}
}
function checkpoint(state,cut,project){
  const result=project(cut)
  eq(result.plan.cut,cut)
  continuity(state.data,result)
  const {key}=result.summary
  eq(key,digest(result.plan))
  for(const [name,body] of Object.entries(result))save(join(root,key),name,body)
  const data=snapshot(key),step=state.step+1,row=event(step,state.chain,data)
  save(journal,'step-'+step,row)
  return {step,chain:digest(row),data,done:false}
}
function seal(state){
  const fresh=resume()
  eq([state.chain,state.data.summary.key],[fresh.chain,fresh.data.summary.key])
  save(journal,'done',end(fresh))
}
export async function follow(state,io){
  if(state.done)return 'complete'
  for(;;){
    if(complete(state.data.summary.cut)){io.seal(state);return 'complete'}
    if(io.stop())return 'paused'
    const cut=io.capture()
    if(advanced(state.data.summary.cut,cut)){
      state=io.append(state,cut)
      eq(state.data.summary.cut,cut)
      if(complete(cut))continue
    }
    if(io.once)return 'checked'
    await io.wait()
  }
}
function status(state){
  const {step,chain,done,data}=state
  const {key,cut,frames,totals,unresolved}=data.summary
  return {step,chain,done,key,cut,frames,totals,unresolved}
}
function log(kind,details){
  const line=JSON.stringify({time:new Date().toISOString(),pid:process.pid,kind,...details})
  appendFileSync(join(journal,'events.ndjson'),line+'\n')
  console.log(line)
}
export async function run(mode){
  if(mode==='--status'){
    const state=resume()
    console.log(JSON.stringify({...status(state),active:alive(journal),stop:existsSync(join(journal,'STOP'))}))
    return
  }
  assert.ok(['--once','--follow'].includes(mode))
  mkdirSync(journal,{recursive:true})
  let unlock,attempt,current
  try{
    if(process.platform==='win32')setPriority(process.pid,constants.priority.PRIORITY_BELOW_NORMAL)
    const {lock}=await import('./train-mistvale-v13-auto.mjs')
    unlock=lock(journal)
    current=resume()
    log('start',status(current))
    if(current.done)return 'complete'
    const {capture}=await import('./mistvale-evolution-inlet-ground-index-source.mjs')
    const {project}=await import('./mistvale-evolution-inlet-ground-index-intercept.mjs')
    const result=await follow(current,{
      capture:()=>attempt=capture(),once:mode==='--once',wait:()=>delay(30000),
      stop:()=>existsSync(join(journal,'STOP')),seal,
      append:(state,cut)=>{
        current=checkpoint(state,cut,project)
        log('sealed',status(current))
        return current
      }
    })
    log(result,status(resume()))
    return result
  }catch(e){
    log('error',{last:current?.data.summary.key,attempt,error:e.stack??String(e)})
    throw e
  }finally{unlock?.()}
}
if(import.meta.main){
  assert.equal(process.argv.length,3,'Expected --status, --once or --follow')
  await run(process.argv[2])
}

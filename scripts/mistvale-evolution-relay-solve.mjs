import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {label} from './mistvale-evolution-reactive-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {study,home} from './mistvale-evolution-relay-games.mjs'
import {panel} from './mistvale-evolution-relay-panel.mjs'
import {learn,propose,best} from './mistvale-evolution-relay-learn.mjs'

const path=g=>join(home,'search',g)
const campaign='aa757e4dda4db532dfa11f399401cc60d22560804997de758a61d00f395880f2'
function earlier(db,group){
  const saved=new Set(db.tasks.filter(t=>t.overBudget).map(label))
  if(group==='45'){
    const book=read(join(home,'../campaign/evolution/round-16.json'))
    assert.equal(digest(book),campaign)
    for(const t of db.tasks)if(book.solved.includes(label(t)))saved.add(label(t))
    assert.equal(saved.size,3)
  }
  return saved
}
export function sample(db,rows){
  return rows.map((row,i)=>({row,config:db.proofs[i].row.config}))
}
function compact(t){
  const {events,...rest}=t
  return {...rest,decisions:events.length,signature:digest(events)}
}
function report(db,rows,saved,group,step){
  const wins=[],empty=[],polished=[]
  let attempts=0,actions=0,duplicates=0,timeouts=0
  const games=rows.map((row,i)=>{
    const task=db.tasks[i],id=label(task),k=best(row),old=saved.has(id)
    const first=row.findIndex(g=>g.win)
    if(!old){
      if(first<0)empty.push(id)
      else{
        wins.push(id)
        if(k!==first)polished.push(id)
      }
    }
    for(const t of row){
      attempts++
      actions+=t.actions
      duplicates+=Number(!!t.duplicate)
      timeouts+=Number(t.timeout)
    }
    return {id,old,first,best:k,history:row.map(compact)}
  })
  const summary={group,step,maps:db.tasks.length,previous:[...saved],wins,remaining:empty.length,
    polished,attempts,duplicates,timeouts,actions}
  return {summary,empty,games}
}
export async function solve({group='45',until=3,threads=9,verify=false,origin}={}){
  assert.ok(['45','6','7','8'].includes(group))
  assert.ok(Number.isSafeInteger(until)&&until>=1)
  const pilot=origin??await panel({group:'45',verify:true})
  assert.ok(pilot.db.tasks.every(t=>t.stage===4||t.stage===5))
  const dir=path(group),same=group==='45'
  const db=await study(group,{threads,verify})
  const saved=earlier(db,group)
  if(same)assert.equal(db.key,pilot.db.key)
  const prior=same?[]:sample(pilot.db,pilot.rows)
  const rows=db.tasks.map((_,i)=>same?[...pilot.rows[i]]:[])
  const cfg={group,db:db.key,pilot:pilot.key,old:[...saved],tasks:db.tasks,
    version:version([import.meta.url,'mistvale-evolution-relay-learn.mjs'])}
  const unlock=verify?()=>{}:lock(dir)
  try{
    write(dir,'config',cfg,verify)
    let parent=digest(cfg),last
    for(let step=1;step<=until;step++){
      // One generation sees the last complete generation only. Replays
      // and retries use the exact same evidence, even after a crash.
      const model=learn([...prior,...sample(db,rows)])
      const moves=rows.map((r,i)=>{
        if(saved.has(label(db.tasks[i])))return null
        if(r.some(t=>t.win)&&step%3!==0)return null
        return propose(r,model,db.proofs[i].row.config,step,i)
      })
      const plan={step,parent,model,moves}
      write(dir,'plan-'+step,plan,verify)
      const indices=db.tasks.flatMap((_,i)=>moves[i]?.program?[i]:[])
      const jobs=indices.map(i=>db.job(i,moves[i].program))
      const locked=existsSync(join(dir,'round-'+step+'.json'))
      const trials=await db.run(jobs,locked)
      for(const [k,t] of trials.entries()){
        const i=indices[k],list=rows[i]
        assert.equal(t.stream,0)
        assert.deepEqual(t.program,moves[i].program)
        if(list.length)assert.equal(t.combat,list[0].combat)
        const duplicate=t.hash===db.proofs[i].hash||list.some(g=>g.hash===t.hash)
        list.push({...t,step,duplicate,source:moves[i].source})
      }
      const {summary,empty,games}=report(db,rows,saved,group,step)
      last={...summary,empty,plan:digest(plan),games}
      write(dir,'round-'+step,last,verify)
      parent=digest(last)
      if(!locked||step===until)console.log(JSON.stringify(summary))
    }
    return {db,rows,last,key:parent}
  }finally{unlock()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{group:{type:'string'},until:{type:'string'},
    threads:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['until','threads'])if(v[k])v[k]=Number(v[k])
  const origin=await panel({group:'45',verify:true})
  for(const group of (v.group??'45').split(','))await solve({...v,origin,group})
}

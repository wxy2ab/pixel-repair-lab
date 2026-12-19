import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,stagePath,read} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {label} from './mistvale-evolution-reactive-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {study,home} from './mistvale-evolution-relay-games.mjs'
import {solve,sample} from './mistvale-evolution-relay-solve.mjs'
import {best} from './mistvale-evolution-relay-learn.mjs'
import {select,train} from './mistvale-evolution-relay-focus.mjs'
import {search as frozenSearch} from './mistvale-evolution-relay-driver-v1.mjs'

export async function seed(){
  const pilot=await solve({group:'45',until:7,verify:true})
  return {key:pilot.key,rows:pilot.rows,samples:sample(pilot.db,pilot.rows),earlier:pilot.last.previous}
}

export function assignments({plans,experiment}){
  assert.ok(Array.isArray(plans))
  const ids=plans.map((_,i)=>String(i))
  if(experiment)ids.push('experiment')
  return ids
}
function priorWins(db,group,pilot){
  const won=new Map()
  const assigned=new Map()
  for(const [i,t] of db.tasks.entries()){
    const {row}=db.proofs[i]
    if(t.overBudget)won.set(label(t),'over-budget')
    if(pilot.earlier.includes(label(t)))won.set(label(t),'campaign')
    if(t.stage<4)continue
    const folder=stagePath(join(home,'../river'),t.stage)
    if(!assigned.has(t.stage))assigned.set(t.stage,assignments(read(join(folder,'plan.json'))))
    for(const arm of assigned.get(t.stage)){
      const {row:r,hash}=packed(join(folder,'program',t.i+'-'+arm+'.json.gz'))
      assert.equal(hash,digest(r))
      for(const k of ['config','rival','seat','terrain','i'])assert.deepEqual(r[k],row[k])
      assert.equal(traceHash(r.trace),r.outcome.hash)
      assert.equal(r.outcome.win,r.result.winner===row.seat)
      if(r.outcome.win)won.set(label(t),'program-'+arm)
    }
  }
  return [...won.keys()]
}
function book(db,rows,previous,group,step){
  let attempts=0,actions=0,novel=0
  const solved=[],unresolved=[],improved=[]
  const games=rows.map((row,i)=>{
    const id=label(db.tasks[i]),index=best(row),first=row.findIndex(g=>g.win)
    if(!previous.includes(id)){
      if(first<0)unresolved.push(id)
      else{
        solved.push(id)
        if(index!==first)improved.push(id)
      }
    }
    const history=row.map(({events,...g})=>{
      attempts++
      actions+=g.actions
      if(!g.duplicate)novel++
      return {...g,offers:events.length}
    })
    return {id,first,index,history}
  })
  const summary={group,step,maps:db.tasks.length,previous,solved,improved,remaining:unresolved.length,attempts,novel,actions}
  return {summary,games,unresolved}
}

export async function search({group,until=3,threads=9,verify=false,pilot}){
  // Keep the exact driver used to commit these three searches. A generation
  // reconstructed from it must still have its original source hash.
  if(['123','7','8'].includes(group))return frozenSearch({group,until,threads,verify,pilot})
  assert.ok(['123','45','6','7','8'].includes(group)||/^river-(?:9|[1-9]\d+)$/.test(group))
  assert.ok(Number.isSafeInteger(until)&&until>0)
  pilot??=await seed()
  const db=await study(group,{threads,verify})
  const previous=priorWins(db,group,pilot)
  let history,ancestor=null
  if(group==='45')history=pilot.rows
  if(group==='6'){
    const old=await solve({group,until:3,verify:true})
    assert.equal(db.key,old.db.key)
    history=old.rows
    ancestor=old.key
  }
  const rows=db.tasks.map((_,i)=>history?[...history[i]]:[])
  const prior=group==='45'?[]:pilot.samples
  const config={group,seed:pilot.key,db:db.key,ancestor,previous,tasks:db.tasks,
    source:version([import.meta.url,'mistvale-evolution-relay-focus.mjs','mistvale-evolution-relay-learn.mjs'])}
  const dir=join(home,'focus',group)
  const unlock=verify?()=>{}:lock(dir)
  try{
    write(dir,'config',config,verify)
    let parent=digest(config),last
    for(let step=1;step<=until;step++){
      const model=train([...prior,...sample(db,rows)])
      const moves=rows.map((r,i)=>{
        if(previous.includes(label(db.tasks[i])))return null
        if(r.some(t=>t.win)&&step%3!==0)return null
        return select(r,model,db.proofs[i].row.config,step,i)
      })
      const plan={parent,step,model,moves}
      write(dir,'plan-'+step,plan,verify)
      const work=db.tasks.flatMap((_,i)=>moves[i]?.program?[i]:[])
      const locked=existsSync(join(dir,'round-'+step+'.json'))
      const results=await db.run(work.map(i=>db.job(i,moves[i].program)),locked)
      for(const [k,t] of results.entries()){
        const i=work[k],r=rows[i]
        assert.equal(t.stream,0)
        if(r.length)assert.equal(t.combat,r[0].combat)
        const duplicate=t.hash===db.proofs[i].hash||r.some(x=>x.hash===t.hash)
        r.push({...t,duplicate,generation:step,source:moves[i].source})
      }
      const {summary,unresolved,games}=book(db,rows,previous,group,step)
      last={...summary,unresolved,games,plan:digest(plan)}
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
  const pilot=await seed()
  for(const group of (v.group??'7,8').split(','))await search({...v,pilot,group})
}

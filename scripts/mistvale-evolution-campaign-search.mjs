import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {label} from './mistvale-evolution-reactive-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {trials,home} from './mistvale-evolution-campaign-trials.mjs'
import {history} from './mistvale-evolution-campaign-start.mjs'
import {propose,mark,train} from './mistvale-evolution-campaign-evolve.mjs'

const dir=join(home,'evolution')
function snapshot(t){
  const {events,...record}=t
  return {...record,offers:events.length,signature:digest(events)}
}
export async function evolve({until=6,verify=false,threads=9}={}){
  assert.ok(Number.isSafeInteger(until)&&until>=1)
  const study=trials({verify,threads}),{tasks,proofs}=study
  const rows=history(study),source=version(['start','variants','evolve','search'].map(
    n=>'mistvale-evolution-campaign-'+n+'.mjs'))
  const prior=proofs.map(({row,history})=>new Set([row.root.hash,...history.map(t=>t.hash)]))
  for(const [i,row] of rows.entries()){
    const t=row[0]
    t.duplicate=prior[i].has(t.hash)
    t.reward=0
  }
  const config={key:study.key,source,tasks,origin:rows.map(row=>row[0].link)}
  const unlock=verify?()=>{}:lock(home)
  try{
    write(dir,'config',config,verify)
    let parent=digest(config),summary
    for(let step=1;step<=until;step++){
      const model=train(rows,step)
      const moves=rows.map((row,i)=>row.at(-1).win?null:propose(row,i,step,model))
      const indices=tasks.flatMap((_,i)=>moves[i]?.program?[i]:[])
      const jobs=indices.map(i=>({task:tasks[i],program:moves[i].program}))
      const plan={parent,step,model,moves}
      write(dir,'plan-'+step,plan,verify)
      const archive=existsSync(join(dir,'round-'+step+'.json'))
      const results=archive?jobs.map(j=>study.load(j)):await study.run(jobs)
      for(const [k,g] of results.entries()){
        const i=indices[k],row=rows[i],move=moves[i]
        assert.deepEqual(g.program,move.program)
        const record=mark(row,prior[i],g,move)
        assert.ok(record.credit.length&&Number.isFinite(record.reward))
        row.push(record)
      }
      const all=rows.flatMap(row=>row.slice(1))
      const solved=rows.flatMap((row,i)=>row.at(-1).win?[label(tasks[i])]:[])
      const sum=f=>moves.reduce((n,t)=>n+(t?.stats[f]??0),0)
      summary={step,solved,attempts:all.length,repeats:all.filter(t=>t.duplicate).length,
        timeouts:all.filter(t=>t.timeout).length,actions:all.reduce((s,t)=>s+t.actions,0),
        generated:sum('generated'),ruledOut:sum('ruledOut'),restart:model.restart,stale:model.stale}
      const book={...summary,plan:digest(plan),games:rows.map((row,i)=>({
        id:label(tasks[i]),history:row.map(snapshot)}))}
      write(dir,'round-'+step,book,verify)
      parent=digest(book)
      if(!archive||step===until)console.log(JSON.stringify(summary))
      if(!results.length||solved.length===tasks.length)break
    }
    return {rows,study,summary,hash:parent}
  }finally{unlock()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},until:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['threads','until'])if(v[k])v[k]=Number(v[k])
  await evolve(v)
}

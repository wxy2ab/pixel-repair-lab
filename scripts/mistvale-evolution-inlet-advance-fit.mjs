// Freeze a player and a separate optimizer training corpus. The second
// historical panel checks transfer of the new gate; both panels remain
// SEARCH data. No independent result is an input to any decision here.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,digest,get,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {root as pilot,collect,report} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {liveFit,assess,accept} from './mistvale-evolution-inlet-advance-learn.mjs'

const revision=version([...sources('mistvale-evolution-inlet-advance-fit.mjs')])
export const root=join(home,'advance-fit',revision)
const eq=assert.deepEqual
export function archive(){
  const {plan,jobs,heads}=collect(),key=digest(plan),rows=[]
  eq(get(pilot,'plan'),plan)
  let chain=key
  for(const [j,job] of jobs.entries()){
    const {m,seat,base,trigger}=job,folder=join(pilot,'case-'+(j+1))
    const page=get(folder,'done'),{row}=page
    eq([row.i,row.seat,row.trigger],[m.i,seat,trigger])
    const ref=verified(job.path,job.key,m,null,'base')
    eq(terminal(ref.one.data,seat),base)
    for(const arm of ['control','together','sprint']){
      const r=row[arm],name=arm==='control'?job.prior==='base'?'base':'previous':arm
      const item=name==='base'?ref:verified(folder,key,m,seat,name)
      const {data,observations}=item.one
      verifyTrace(data)
      eq([name,item.link,terminal(data,seat),data.combat],[r.arm,r.link,r.y,ref.one.data.combat])
      if(arm!=='control'){
        const marks=observations.filter(t=>t.value.stage==='advance')
        eq(marks.map(t=>[t.offset,t.value.arm,t.value.x]),[[trigger.offset,arm,trigger.x]])
        eq(data.trace.slice(0,trigger.offset),ref.one.data.trace.slice(0,trigger.offset))
      }
    }
    rows.push(row)
    eq(page,{chain,key,j,row,totals:report(rows)})
    chain=digest(page)
  }
  const seal=get(pilot,'summary')
  eq(seal,{chain,key,totals:report(rows)})
  const boundary=jobs.findIndex(t=>t.panel===1)
  const train=rows.slice(0,boundary),test=rows.slice(boundary)
  eq([train.length,test.length],[43,48])
  const seen=new Set(train.map(t=>t.i))
  assert.ok(test.every(t=>!seen.has(t.i)))
  const evaluation=assess(liveFit(train),test)
  const model=liveFit(rows)
  const result={revision,split:'search',parent:digest(seal),heads:digest(heads),records:digest(rows),
    candidate:digest(model),evaluation,passed:accept(evaluation),totals:seal.totals}
  return {result,model,rows,heads}
}
export function load(){
  const result=get(root,'result'),model=get(root,'model'),rows=get(root,'records'),heads=get(root,'heads')
  eq([digest(result),result.revision,result.split,result.parent,result.candidate,result.records,result.heads],
    [get(root,'seal').key,revision,'search',digest(get(pilot,'summary')),digest(model),digest(rows),digest(heads)])
  eq(liveFit(rows),model)
  return {result,model,rows,heads}
}
export async function run(mode){
  assert.ok(['--verify','--run','--follow'].includes(mode))
  while(!existsSync(join(pilot,'summary.json'))){
    assert.ok(mode==='--follow'&&alive(pilot),'Waiting for the SEARCH producer')
    await wait(12000)
  }
  const {result,rows,heads,model}=archive(),verify=mode==='--verify'
  for(const [k,t] of Object.entries({result,records:rows,heads,model,seal:{key:digest(result)}}))
    save(root,k,t,verify)
  eq(load().result,result)
  console.log(root,JSON.stringify(result))
}
if(import.meta.main)await run(process.argv[2])

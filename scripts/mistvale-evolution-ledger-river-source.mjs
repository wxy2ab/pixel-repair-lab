// Read the two certified control cohorts and attach full trajectory labels
// to the FIRST actual, legal intervention only. Earlier refusals cost no edit.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {simulation} from './mistvale-evolution-workers.mjs'
import {signature} from './mistvale-evolution-river-distinct.mjs'
import {census} from './mistvale-evolution-river-refresh-scan.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {keyTrial,resultReceipt} from './mistvale-evolution-concert-repair-next.mjs'
import {home as archive} from './mistvale-evolution-concert-repair-fit.mjs'
import {home as training,get,panel} from './mistvale-evolution-truce-fit-source.mjs'
import {blueprint,acquire} from './mistvale-evolution-truce-fit-active.mjs'
import {versions,menu,token} from './mistvale-evolution-ledger-river-policy.mjs'

export const home=join(root,'training/mistvale/evolution/ledger-river')
const revision=version([import.meta.url,...['ledger-river-policy','truce-fit-active','truce-fit-source',
 'truce-fit-close','concert-repair-next','concert-repair-trial','river-refresh-scan'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const activeKey='981c7c50c3f58396b2c357d35784d7214f9d74e7e205e6865e7d5eee05e24d80'
const completeKey='93c8b679dbf90a3f9692776f0b2913edf9d18cb4449f212b4d03b4df20ce1bde'
export function info(t,nodes){
  const {id,job,row,stage}=t
  assert.equal(job.rival,'champion')
  assert.ok(job.config.seed>0&&job.config.seed<0x80000000)
  return {id,stage,seed:job.config.seed,sides:job.config.sides,seat:job.seat,
    terrain:row.terrain,input:digest(row),base:row.root,nodes:digest(nodes),events:menu(nodes)}
}
export function attach(row,k,observed,outcome){
  const actual=row.events[k]
  if(!actual){assert.ok(!observed);assert.deepEqual(outcome,row.base);return}
  assert.deepEqual(actual,observed)
  const key=token(actual)
  if(row.labels[key])assert.deepEqual(row.labels[key],outcome)
  row.labels[key]=outcome
}
export function header(){
  const receipt=resultReceipt()
  const {design,samples,key}=blueprint()
  assert.equal(key,activeKey)
  const p=join(training,'complete',completeKey)
  const evidence=get(p,'plan'),summary=get(p,'summary')
  assert.equal(digest(evidence),completeKey)
  assert.equal(evidence.engine,simulation())
  assert.equal(summary.key,completeKey)
  assert.equal(summary.n,40)
  assert.equal(digest(get(p,'checked')),summary.checked)
  const old=join(archive,'trials',keyTrial)
  const games=get(old,'games'),db=get(old,'design')
  assert.equal(signature(db.models.original),signature(versions.draft))
  assert.equal(signature(db.models.replacement),signature(versions.muster))
  const plan={revision,receipt,activeKey,completeKey,labels:evidence.labels,engine:evidence.engine,trainingOnly:true}
  const keySource=digest(plan),folder=join(home,'source',keySource)
  return {key:keySource,folder,plan,games,design,samples}
}
export function restore(){
  const {folder,plan,key}=header()
  const rows=get(folder,'rows'),summary=get(folder,'summary')
  assert.deepEqual(plan,get(folder,'plan'))
  assert.equal(summary.key,key)
  assert.equal(summary.hash,digest(rows))
  assert.equal(rows.length,30)
  return {rows,summary}
}
export async function reconstruct(verify=false){
  const {folder,plan,key,design,samples,games}=header()
  const done=verify||existsSync(join(folder,'summary.json')),release=done?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,done)
    const {labels}=await acquire({threads:1,waves:10,verify:true})
    assert.equal(digest(labels),plan.labels)
    const rows=panel('fit',design.proposals).map((t,j)=>{
      const row={...info(t,census(t.row)),labels:{}}
      const old=games.find(r=>r.stage===t.stage&&r.i===t.job.i)
      assert.deepEqual(row.base,old.outcomes.base)
      assert.equal(row.nodes,samples[j].checksum)
      attach(row,'draft',old.receipt.original.trigger,old.outcomes.original)
      attach(row,'muster',old.receipt.replacement.trigger,old.outcomes.replacement)
      for(const arm of ['range','train']){
        const label=labels.find(r=>r.candidate===signature(versions[arm])&&r.id===t.id)
        attach(row,arm,label?.trigger,label?.outcome??row.base)
      }
      return row
    })
    const summary={key,hash:digest(rows),roots:rows.length,known:rows.reduce((n,t)=>n+Object.keys(t.labels).length,0)}
    write(folder,'rows',rows,done);write(folder,'summary',summary,done)
    return {rows,summary}
  }finally{release()}
}
if(import.meta.main){
  const {rows,summary}=await reconstruct(process.argv.includes('--verify'))
  console.log(summary)
  for(const k of Object.keys(versions)){
    const eligible=rows.filter(t=>t.events[k])
    console.log(k,eligible.length,eligible.filter(t=>!t.labels[token(t.events[k])]).length)
  }
}

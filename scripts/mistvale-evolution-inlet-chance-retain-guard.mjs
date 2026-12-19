// Diagnostic ablation only. Keep earlier selected improvements and rescue
// seats that had no successful alternative before the Ladder merge.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {digest,get,home,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {load as merged} from './mistvale-evolution-inlet-chance-merge.mjs'
import {root as teacher} from './mistvale-evolution-inlet-splice-teach.mjs'
import {choose,fit} from './mistvale-evolution-inlet-splice-learn.mjs'
import {select} from './mistvale-evolution-inlet-splice-timing-learn.mjs'
import {lookup,retain} from './mistvale-evolution-inlet-chance-retain-fit.mjs'

const revision=version([...sources('mistvale-evolution-inlet-chance-retain-guard.mjs')].sort())
export const root=join(home,'chance-retain-guard',revision)
function run(train,test){
  const ref=k=>fit(train.map(t=>({...t,samples:t[k]})))
  const old=ref('old'),legacy=ref('legacy')
  const masked=train.map(t=>{
    const previous=[old,legacy].map(m=>choose(m,t.c,t.r.events))
    const newSeat=!t.old.some(s=>s.delta>0)
    return {...t,samples:t.samples.filter(s=>s.target<=0||newSeat&&s.delta>0||
      previous.some(p=>p?.offset===s.offset&&p.k===s.k))}
  })
  const training=retain(masked,old,legacy)
  const outcomes=test.map(({c,r,samples})=>{
    const p=select(training.model,c,r.events)
    return {i:r.i,seat:r.seat,p,target:p?lookup(samples,p)?.target??'unknown':'stay'}
  })
  return {training,outcomes,old:digest(old),legacy:digest(legacy)}
}
function totals(values){
  return Object.fromEntries([...Map.groupBy(values,t=>t.target)].map(([k,v])=>[k,v.length]))
}
export function build(verify=false){
  const {key,dir,receipt,data}=merged()
  assert.equal(key,'3f4e32886105e89cb2bc57786c28900716ee00f4ebec385f650b003542a78ecc')
  const prior=get(dir,'oldData'),path=join(teacher,receipt.source.checkpoint)
  const labels=get(path,'labels'),proof=get(path,'receipt')
  assert.deepEqual([digest(prior),digest(proof),digest(labels)],
    [receipt.files.oldData,receipt.source.checkpoint,proof.labels])
  const rows=data.map((t,j)=>{
    const old=prior[j].samples,legacy=labels[j].samples
    assert.deepEqual([prior[j].r,labels[j].i,labels[j].seat],[t.r,t.r.i,t.r.seat])
    assert.deepEqual(t.samples.slice(0,old.length),old)
    assert.deepEqual(t.samples.slice(0,legacy.length),legacy)
    return {...t,old,legacy}
  })
  const maps=[...new Set(rows.map(t=>t.r.i))]
  assert.equal(maps.length,48)
  const history=[]
  for(let j=12;j<maps.length;j+=6){
    const sub=ids=>rows.filter(t=>ids.includes(t.r.i))
    history.push(run(sub(maps.slice(0,j)),sub(maps.slice(j,j+6))))
  }
  const full=run(rows,rows)
  assert.deepEqual([full.old,full.legacy],[receipt.files.old,receipt.files.legacy])
  const outputs={history,full,model:full.training.model}
  const files=Object.fromEntries(Object.entries(outputs).map(([k,v])=>[k,digest(v)]))
  const report={revision,source:key,split:'search',maps:48,promotion:false,files,
    training:totals(full.outcomes),history:totals(history.flatMap(t=>t.outcomes))}
  for(const [k,v] of Object.entries({...outputs,receipt:report}))save(root,k,v,verify)
  return report
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]
  assert.ok(['--run','--verify'].includes(mode))
  console.log(JSON.stringify(build(mode==='--verify')))
}

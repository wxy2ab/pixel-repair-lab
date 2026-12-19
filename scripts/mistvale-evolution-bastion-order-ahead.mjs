// Optional prospectively frozen list for a finished staged batch BEFORE
// its direction rollout. No current branch directory is needed for ranking.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {readdirSync,existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,schedule,observe,observations} from './mistvale-evolution-bastion-order-input.mjs'
import {predict,independent} from './mistvale-evolution-bastion-order.mjs'
import {update,priorBest} from './mistvale-evolution-bastion-order-policy.mjs'

const get=(d,k)=>read(join(d,k+'.json'))
const revision=version([import.meta.url,...['input','policy'].map(s=>'mistvale-evolution-bastion-order-'+s+'.mjs'),'mistvale-evolution-bastion-order.mjs'])
function prior(index){
  const history=[],sources=[]
  let model=[]
  for(let j=39;j<index;j++){
    const env=schedule(j)
    assert.ok(env,'Incomplete earlier direction batch '+j)
    const {rows,receipt}=observations(env)
    const dirs=join(home,'batches')
    const matches=readdirSync(dirs).filter(name=>{
      const d=join(dirs,name)
      if(!existsSync(join(d,'seal.json')))return false
      const plan=get(d,'plan')
      return plan.index===j&&plan.first.key===receipt.key&&plan.first.hash===receipt.hash
    })
    assert.equal(matches.length,1)
    const key=matches[0],d=join(dirs,key),seal=get(d,'seal'),labels=get(d,'labels'),plan=get(d,'plan')
    assert.equal(key,digest(plan))
    assert.equal(key,seal.key)
    assert.equal(seal.labels,digest(labels))
    assert.equal(plan.model,digest(model))
    independent(history,rows)
    const next=rows.map((t,k)=>{
      assert.deepEqual([t.i,t.seat],[labels[k].i,labels[k].seat])
      return {...t,results:labels[k].results}
    })
    model=update(model,next)
    assert.equal(digest(model),seal.next)
    sources.push(digest(seal))
    history.push(...next)
  }
  return {model,history,sources}
}
export function ahead(index=41,{verify=false,compare=false}={}){
  assert.ok(Number.isSafeInteger(index)&&index>=41)
  const {model,history,sources}=prior(index)
  const path=join(home,'../detach/cycle')
  const choices=readdirSync(path).filter(name=>existsSync(join(path,name,'summary.json'))&&get(join(path,name),'plan').index===index)
  assert.equal(choices.length,1)
  const ref=get(join(path,choices[0]),'plan')
  assert.equal(digest(ref),choices[0])
  assert.equal(ref.revision,'06e82f5501883c85aae3902756ceccfecfd73f34a5d2e9fb242371765deca867')
  const tasks=ref.boards.flat()
  assert.equal(tasks.length,54)
  assert.equal(new Set(tasks.map(t=>t.terrain)).size,18)
  assert.ok(tasks.every(t=>t.index===index))
  independent(history,tasks)
  const M=runtime(),undo=installKnownForts(M)
  try{
    const env={index,ref,tasks,cycle:join(path,choices[0]),block:{cycle:choices[0]},key:'before-direction'}
    const first=observe(M,env,verify||compare)
    const priors={1:priorBest(history,1),2:priorBest(history,2)}
    const plan={index,revision,sources,model:digest(model),priors,first:first.receipt}
    const key=digest(plan),dir=join(home,'ahead',key)
    const predictions=first.rows.map(t=>({i:t.i,seat:t.seat,link:t.link,...predict(model,priors,t)}))
    write(dir,'plan',plan,verify||compare)
    write(dir,'model',model,verify||compare)
    write(dir,'predictions',predictions,verify||compare)
    write(dir,'commit',{plan:key,predictions:digest(predictions)},verify||compare)
    if(compare){
      const ds=join(home,'batches')
      const joined=readdirSync(ds).filter(k=>get(join(ds,k),'plan').index===index)
      assert.equal(joined.length,1)
      assert.deepEqual(get(join(ds,joined[0]),'predictions'),predictions)
    }
    return {dir,key,hash:digest(predictions),earlierFailures:model.length,compared:compare}
  }finally{undo()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{index:{type:'string'},verify:{type:'boolean'},compare:{type:'boolean'}}})
  console.log(ahead(Number(v.index??41),v))
}

// Fit on completed paired SEARCH controls. The last twelve boards pick
// the training epoch. Score the preceding frozen models BEFORE any refit.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {has,limit} from './mistvale-evolution-inlet-lance-control.mjs'
import {run as collect,root as data,plan as input,load,sealed} from './mistvale-evolution-inlet-lance-merlin-data.mjs'
import {fit,reference,evaluate,summary} from './mistvale-evolution-inlet-lance-merlin-learn.mjs'
import {outputs} from './mistvale-evolution-inlet-lance-merlin-net.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-merlin-school.mjs')].sort())
export const root=join(home,'lance-merlin-school',revision)
export const plan={revision,source:digest(input),split:'search',begin:48,step:24,limit,hold:12,
  rule:'Nested rolling forecasts, choose epoch on previous 12 controls, freeze for next 24. All Shoal players across seats. Keep first forecast fixed as a control.'}
export const ready=n=>existsSync(join(root,'through-'+n+'.json'))
export function weights(n){
  const t=get(root,'through-'+n),model=get(root,'model-'+n)
  eq([get(root,'plan'),t.n,t.model],[plan,n,digest(model)])
  return model.net
}
export function split(sets){
  if(sets.length<plan.begin||(sets.length-plan.begin)%plan.step!==0)throw Error('Incomplete calendar group')
  return {training:sets.slice(0,-plan.hold).flat(),cal:sets.slice(-plan.hold).flat()}
}
export function group(n,sets,prior,first,seen){
  const reports=[]
  if(prior)for(const rows of sets.slice(-plan.step)){
    const v=evaluate(prior.net,prior.ref,rows),f=evaluate(first.net,first.ref,rows)
    reports.push({live:v,frozen:f})
  }
  seen.push(...reports)
  const score=list=>({live:summary(list.map(t=>t.live)),frozen:summary(list.map(t=>t.frozen))})
  const {training,cal}=split(sets),{net,curve}=fit(training,cal)
  const ref=reference(training),model={net,ref}
  return {model,t:{n,training:training.length,calibration:cal.length,epoch:net.epoch,curve,
    tests:reports,block:score(reports),all:score(seen),model:digest(model)}}
}
export async function run(mode,n){
  const verify=mode==='verify',follow=mode==='follow'
  assert.ok(['follow','run','verify'].includes(mode)&&Number.isSafeInteger(n)&&n>=48&&n<=limit&&(n-48)%24===0)
  const unlock=verify?()=>{}:lock(root)
  try{
    eq(input.heads,outputs)
    save(root,'plan',plan,verify);console.log(root)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(plan),up=digest(input),model,first
    const seen=[],sets=[],terrains=new Set()
    for(let count=48;count<=n;count+=24){
      if(stop())return
      while(!has(count-1)){
        if(!follow||ready(count))throw Error('Unsealed control group '+count)
        await wait(45000)
        if(stop())return
      }
      if(!sealed(count-1)){
        if(verify||ready(count)||existsSync(join(data,'STOP')))throw Error('Unsealed movement group '+count)
        await collect('run',count)
      }
      eq(get(data,'plan'),input)
      for(let j=sets.length;j<count;j++){
        const {t,rows,next}=load(j,up)
        assert.ok(!terrains.has(t.terrain))
        terrains.add(t.terrain);sets.push(rows);up=next
      }
      const key='through-'+count,name='model-'+count,previous=model?digest(model):null
      let result
      if(ready(count)&&!verify){
        result=get(root,key);model=get(root,name)
        eq([result.chain,result.up,result.n,result.model,result.previous],[chain,up,count,digest(model),previous])
        seen.push(...result.tests)
      }else{
        const out=group(count,sets,model,first,seen)
        model=out.model
        result={chain,up,previous,...out.t}
        save(root,name,model,verify);save(root,key,result,verify)
      }
      chain=digest(result)
      first??=model
      console.log('school',count,result.training,result.calibration,result.epoch,result.all.live.moves,chain)
    }
    if(n===limit)save(root,'summary',{chain,up},verify)
  }finally{unlock()}
}
if(import.meta.main)await run(process.argv[2]?.slice(2),Number(process.argv[3]??limit))

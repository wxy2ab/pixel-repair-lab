import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {folder as sentry,checkpoint} from './mistvale-evolution-sentry-cycle.mjs'
import {plan,dir,key} from './mistvale-evolution-tempo-plan.mjs'
import {ready,home,sequence,data} from './mistvale-evolution-tempo-data.mjs'
import {empty,update,start,search} from './mistvale-evolution-tempo-search.mjs'
import {audit,live,reach} from './mistvale-evolution-tempo-audit.mjs'

export const revision=version([import.meta.url,...['tempo-plan','tempo-data','tempo-search','tempo-audit',
  'tempo-signals','sentry-cycle','sentry-fit','beacon-adapt','beacon-search'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const root=join(home,'cycle',digest([key,revision]))
const controls=n=>{
  const {summary,plan:p}=checkpoint(n)
  const runs=read(join(sentry,String(n),'runs.json'))
  assert.equal(digest(runs),summary.runs)
  return plan.budgets.flatMap(b=>[false,true].flatMap(refine=>{
    const picked=p.choice[refine?'refine':'rescue'][0].name
    return plan.controls.map(mode=>{
      const used=mode==='prior'?picked:mode
      const r=runs.find(t=>t.mode===used&&t.refine===refine&&t.budget===b)
      assert.ok(r)
      return {...r,mode,used}
    })
  }))
}
export async function evaluate(n,models,rows){
  const labels=new Map(rows.map(t=>[t.request.id,t.results]))
  const execute=(id,arm,left)=>{
    const result=labels.get(id)[arm]
    return result.actions<=left?{actions:result.actions,result}:{actions:left,result:null}
  }
  const starts=start(rows),runs=controls(n-2)
  for(const mode of plan.treatments)for(const refine of [false,true])for(const budget of plan.budgets){
    runs.push(await search(starts,models[mode],mode,budget,refine,execute))
  }
  const scores=runs.map(r=>audit(rows,starts,r))
  const policy=Object.fromEntries(['tempo','full','fixed'].map(k=>[k,live(rows,models[k])]))
  const next=structuredClone(models)
  for(const mode of plan.treatments){
    if(mode==='fixed')continue
    const paid=runs.filter(r=>r.mode===mode&&r.budget===plan.primary)
    assert.equal(paid.length,2)
    update(next[mode],rows,mode==='full'?null:paid,mode)
    if(mode!=='full')assert.equal(next[mode].trials-models[mode].trials,
      paid.reduce((a,t)=>a+t.log.filter(e=>e.result).length,0))
  }
  return {runs,next,summary:{scores,policy,reach:reach(rows,starts)}}
}
export function snapshot(n){
  const get=k=>read(join(root,String(n),k+'.json'))
  const summary=get('summary'),next=get('models'),plan=get('plan'),{seal}=get('seal')
  assert.equal(seal,digest(summary))
  assert.equal(summary.models,digest(next))
  assert.equal(summary.plan,digest(plan))
  assert.equal(plan.revision,revision)
  assert.equal(plan.index,sequence[n])
  assert.equal(plan.key,key)
  return {summary,next,plan,seal}
}
export async function cycle({count=6,verify=false,follow=false}={}){
  const offset=plan.prefix.length
  assert.ok(Number.isSafeInteger(count)&&count>offset&&count<=sequence.length&&!(verify&&follow))
  write(dir,'plan',plan,true)
  const release=verify?()=>{}:lock(root)
  try{
    const history=new Set(),hashes=[]
    const admit=block=>{
      const maps=new Set(block.rows.map(t=>t.terrain))
      assert.equal(maps.size,36)
      for(const m of maps){assert.ok(!history.has(m));history.add(m)}
      hashes.push(block.hash)
    }
    let models=Object.fromEntries(plan.treatments.map(k=>[k,empty()]))
    for(let n=0;n<offset;n++){
      const block=data(n)
      admit(block)
      for(const k of plan.treatments)update(models[k],block.rows,null,k)
    }
    let parent=digest([key,revision,hashes,models])
    write(root,'initial',{key,revision,hashes:[...hashes],models,parent},verify)
    console.log(JSON.stringify({root,parent}))
    for(let n=offset;n<count;n++){
      const path=join(root,String(n)),sealed=verify||existsSync(join(path,'seal.json'))
      const index=sequence[n]
      const before={index,n,revision,key,parent,hashes:[...hashes],models:digest(models)}
      write(path,'plan',before,sealed)
      if(follow){
        const end=Date.now()+86400000
        while(!ready(n)){
          assert.ok(Date.now()<end,'Waiting for verified training data')
          await delay(20000)
        }
      }
      const block=data(n)
      admit(block)
      const {runs,next,summary:out}=await evaluate(n,models,block.rows)
      const summary={plan:digest(before),source:block.key,rows:block.hash,...out,
        runs:digest(runs),models:digest(next)}
      const seal=digest(summary)
      for(const [k,t] of Object.entries({runs,models:next,summary,seal:{seal}}))write(path,k,t,sealed)
      assert.equal(snapshot(n).seal,seal)
      models=next;parent=seal
      console.log(JSON.stringify({n,index,seal,reach:summary.reach,
        primary:summary.scores.filter(t=>t.budget===plan.primary).map(r=>[r.mode,r.refine,r.maps,r.improved])}))
    }
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'},follow:{type:'boolean'}}})
  await cycle({...v,count:Number(v.count??6)})
}

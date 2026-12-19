// Second optimizer, motivated by the tradeoff observed on index 13.
// Independent learner from the next index on. No unseen sibling outcomes.
import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {root,snapshot} from './mistvale-evolution-tempo-cycle.mjs'
import {plan} from './mistvale-evolution-tempo-plan.mjs'
import {home,data,sequence} from './mistvale-evolution-tempo-data.mjs'
import {audit,live} from './mistvale-evolution-tempo-audit.mjs'
import {start,update} from './mistvale-evolution-tempo-search.mjs'
import {balance} from './mistvale-evolution-tempo-balance.mjs'

const prior=snapshot(5)
const revision=version([import.meta.url,...['tempo-balance','tempo-search','tempo-cycle','tempo-signals',
  'tempo-audit','sentry-fit'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const spec={revision,initial:prior.seal,primary:plan.primary,budgets:plan.budgets,test:sequence.slice(6),
  reference:['prior','learned','rate','tempo'],metric:['maps','improved','saved'],
  settings:'coverage share min(50%, 1.5 * fraction of unsolved maps with an option), remainder by paid wins/price. Refine uses efficiency only.'}
export const folder=join(home,'balance',digest(spec))
export async function run({count=7,follow=false,verify=false}={}){
  assert.ok(Number.isSafeInteger(count)&&count>=7&&count<=sequence.length&&!(verify&&follow))
  let model=prior.next.tempo,parent=prior.seal
  const release=verify?()=>{}:lock(folder)
  try{
    write(folder,'plan',spec,verify)
    console.log(folder)
    for(let n=6;n<count;n++){
      const dir=join(folder,String(n)),sealed=verify||existsSync(join(dir,'seal.json'))
      const before={n,index:sequence[n],parent,model:digest(model),plan:digest(spec)}
      write(dir,'plan',before,sealed)
      if(follow){
        const end=Date.now()+86400000
        while(!existsSync(join(root,String(n),'seal.json'))){
          assert.ok(Date.now()<end,'Waiting for forward batch')
          await wait(20000)
        }
      }
      const base=snapshot(n),block=data(n)
      assert.equal(base.summary.rows,block.hash)
      const {rows}=block,labels=new Map(rows.map(t=>[t.request.id,t.results]))
      const starts=start(rows),runs=[]
      for(const budget of spec.budgets)for(const refine of [false,true]){
        runs.push(await balance(starts,model,budget,refine,(id,k,left)=>{
          const result=labels.get(id)[k]
          return result.actions>left?{actions:left,result:null}:{actions:result.actions,result}
        }))
      }
      const scores=runs.map(r=>audit(rows,starts,r)),policy=live(rows,model)
      const paid=runs.filter(t=>t.budget===spec.primary),trials=model.trials
      update(model,rows,paid)
      assert.equal(model.trials-trials,paid.flatMap(t=>t.log).filter(e=>e.result).length)
      const summary={plan:digest(before),source:base.seal,runs:digest(runs),policy,scores,model:digest(model)}
      parent=digest(summary)
      for(const [k,t] of Object.entries({runs,model,summary,seal:{key:parent}}))write(dir,k,t,sealed)
      assert.equal(read(join(dir,'seal.json')).key,parent)
      console.log(JSON.stringify({n,parent,main:scores.filter(r=>r.budget===spec.primary)}))
    }
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'},follow:{type:'boolean'}}})
  await run({...v,count:Number(v.count??7)})
}

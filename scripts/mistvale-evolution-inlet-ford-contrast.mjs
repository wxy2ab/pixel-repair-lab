import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {read} from './mistvale-evolution-inlet-ford-feed.mjs'
import {split,validate,root as cross} from './mistvale-evolution-inlet-ford-validation.mjs'
import {layout} from './mistvale-evolution-inlet-ford-learn.mjs'
import {train,decide,analyze} from './mistvale-evolution-inlet-ford-choice.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'

const revision=version([...sources('mistvale-evolution-inlet-ford-contrast.mjs')])
export const root=join(home,'ford-contrast',revision)
const eq=assert.deepEqual
const kinds=['old','hold','move']
export function run(verify){
  const past=get(cross,'summary'),records=get(cross,'rows')
  eq(digest(records),past.scores)
  const pages=Array.from({length:33},(_,j)=>read(j+1))
  validate(pages)
  const plan={revision,source:digest(past),split:'search',kinds,
    protocol:'Retrospective. Shared intervention value and within-contact contrast. Fixed 0.01 threshold. Forced intervention is diagnostic only.'}
  save(root,'plan',plan,verify)
  const select=idx=>idx.flatMap(n=>pages[n-1])
  const rows=[],receipts=[]
  for(let j=0;j<11;j++){
    const spec=split(j),training=select(spec.train),test=select(spec.test)
    const prior=get(join(cross,'fold-'+j),'seal')
    eq([digest(prior),spec,digest(training),digest(test)],[past.receipts[j],prior.spec,prior.train,prior.test])
    const models=Object.fromEntries(kinds.map(k=>[k,train(training,layout(training,k))]))
    const seal={spec,source:digest(prior),weights:digest(models)}
    save(root,'models-'+j,models,verify)
    save(root,'seal-'+j,seal,verify)
    receipts.push(digest(seal))
    for(const t of test){
      const ref=records[rows.length]
      eq([t.i,t.seat,t.results],[ref.i,ref.seat,ref.results])
      const routes={...ref.routes},scores={}
      for(const k of kinds){
        const v=scores[k]=decide(models[k],t.x,t.z)
        routes[k+'Value']=v.chosen
        routes[k+'Forced']=v.forced
      }
      rows.push({i:t.i,seat:t.seat,x:t.x,results:t.results,routes,scores})
    }
  }
  const metrics={}
  for(const k of ['moveTuned','move',...kinds.flatMap(k=>[k+'Value',k+'Forced'])]){
    const d=analyze(rows,k)
    eq([d.saved+d.abstained+d.wrong,d.lost,d.wins],[d.possible,d.anotherWin+d.onlyBase,d.previous+d.saved-d.lost])
    metrics[k]={...d,compare:compare(rows,k,'base')}
  }
  const summary={plan:digest(plan),receipts,rows:digest(rows),metrics,moveVsHold:compare(rows,'moveValue','holdValue')}
  save(root,'rows',rows,verify)
  save(root,'summary',summary,verify)
  console.log(root)
  for(const [k,d] of Object.entries(metrics))console.log(k,d.wins,d.saved,d.lost,d.abstained,d.wrong,d.compare.all.interval)
}
if(import.meta.main)run(process.argv.includes('--verify'))

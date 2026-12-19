// Fully re-create each out-of-fold order before consulting alternatives.
// A saved reference and each attempt have different accounting.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {strict,retry} from './mistvale-evolution-inlet-contact-model.mjs'
import {panel} from './mistvale-evolution-inlet-ford-fit.mjs'
import {root as cross,split} from './mistvale-evolution-inlet-ford-validation.mjs'
import {candidates,options} from './mistvale-evolution-inlet-ford-policy.mjs'
import {order} from './mistvale-evolution-inlet-ford-learn.mjs'
import {attempt,tape} from './mistvale-evolution-inlet-ford-cost.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
const revision=version([...sources('mistvale-evolution-inlet-ford-budget.mjs')])
export const root=join(home,'ford-budget',revision)
const eq=assert.deepEqual
export function schedule(models,x,z,b,num){
  const arms=candidates(x)
  if(!arms.length)return {table:[],guided:[],fixed:[]}
  const a=retry(models.history,x,b.win,num)
  assert.ok(arms.includes(a))
  const table=[a,...arms.filter(k=>k!==a)],context={x,z,results:{base:b}}
  const guided=order(models.ordering.move,context,options(models.heads.move,x,z))
  return {table,guided,fixed:arms}
}
export function evaluate(t,orders,prior){
  const {i,seat,players,terrain,offset,results,links}=t,b=results.base,runs={}
  for(const [name,q] of Object.entries(orders)){
    const plain=runs[name]=attempt(b,offset,q,tape(t),{reuse:false})
    eq([plain.hit,plain.spent],[prior.full[name].hit,prior.full[name].spent])
    const saved=runs[name+'Reuse']=attempt(b,offset,q,tape(t))
    const next=runs[name+'Again']=attempt(b,offset,q,tape(t),{refine:true})
    eq(next.hit,saved.hit)
    if(plain.hit)eq(plain.hit,saved.hit)
    assert.ok(saved.spent<=plain.spent)
  }
  const receipts={}
  for(const [k,r] of Object.entries(runs)){
    receipts[k]=r.best.map(a=>({a,link:links[a],y:results[a]}))
    let y=b
    for(const record of receipts[k]){
      assert.ok(strict(y,record.y));y=record.y
    }
  }
  return {i,seat,players,terrain,offset,b,base:links.base,orders,runs,receipts}
}
export function stats(rows){
  const arms={}
  for(const k of Object.keys(rows[0].runs)){
    let hit=0,rescue=0,polish=0,spent=0,attempts=0,second=0,rounds=0,losses=0
    for(const t of rows){
      const r=t.runs[k],ys=t.receipts[k]
      assert.ok(r.spent<=2*t.b.actions)
      eq(r.spent,r.log.reduce((s,a)=>s+a.prefix+a.paid,0))
      spent+=r.spent;attempts+=r.log.length
      if(r.hit){hit++;t.b.win?polish++:rescue++}
      if(ys.length>1){
        second+=ys.length-1
        rounds+=ys[0].y.rounds-ys.at(-1).y.rounds
        losses+=ys[0].y.losses-ys.at(-1).y.losses
      }
    }
    arms[k]={hit,rescue,polish,spent,attempts,second,rounds,losses}
  }
  const data=rows.map(t=>{
    const routes={},results={}
    for(const k of Object.keys(t.runs)){
      routes[k]=k;results[k]={win:!!t.runs[k].hit,timeout:false}
    }
    return {i:t.i,seat:t.seat,routes,results}
  })
  return {n:rows.length,cap:rows.reduce((s,t)=>s+2*t.b.actions,0),arms,
    table:compare(data,'tableReuse','table'),guided:compare(data,'guidedReuse','guided'),
    ordering:compare(data,'guidedReuse','tableReuse')}
}
export function run(verify){
  const ref=get(cross,'summary'),prior=get(cross,'rows')
  eq(digest(prior),ref.scores)
  const plan={revision,split:'search',source:digest(ref),cost:'twice the original, unchanged cap. Charge the first prefix even if restored from cache.'}
  save(root,'plan',plan,verify)
  const rows=[]
  for(let j=0;j<11;j++){
    const dir=join(cross,'fold-'+j),s=get(dir,'seal'),{models}=get(dir,'fit')
    const spec=split(j),test=panel(spec.test[0],spec.test.at(-1))
    eq([digest(s),s.spec,s.models,s.test],[ref.receipts[j],spec,digest(models),digest(test)])
    for(const t of test){
      const old=prior[rows.length]
      eq([old.i,old.seat,old.results],[t.i,t.seat,t.results])
      const q=schedule(models,t.x,t.z,t.results.base,rows.length)
      rows.push(evaluate(t,q,old))
    }
  }
  const summary={plan:digest(plan),rows:digest(rows),stats:stats(rows)}
  save(root,'rows',rows,verify);save(root,'summary',summary,verify)
  console.log(root,JSON.stringify(summary.stats))
}
if(import.meta.main)run(process.argv.includes('--verify'))

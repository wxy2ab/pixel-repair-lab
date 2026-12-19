import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,digest,get,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as ledger,read} from './mistvale-evolution-inlet-crown-ledger.mjs'
import {trainEffects,scores,expanded,choice,select} from './mistvale-evolution-inlet-crown-effect.mjs'
import {root as contrast} from './mistvale-evolution-inlet-ford-contrast.mjs'
import {split,validate} from './mistvale-evolution-inlet-ford-validation.mjs'
import {decide,analyze} from './mistvale-evolution-inlet-ford-choice.mjs'
import {trainRank,predictRank} from './mistvale-evolution-inlet-ford-priority.mjs'
import {root as trials} from './mistvale-evolution-inlet-ford-priority-trial.mjs'
import {attempt,tape} from './mistvale-evolution-inlet-ford-cost.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'

const revision=version([...sources('mistvale-evolution-inlet-crown-study.mjs')])
export const root=join(home,'crown-study',revision)
const eq=assert.deepEqual
const has=(d,k)=>existsSync(join(d,k+'.json'))
export function review(rs){
  const out={n:rs.length}
  for(const key of ['prior','resources','effects','auto']){
    const m=analyze(rs,key)
    out[key]={...m,compare:compare(rs,key,'base').all}
  }
  const labels=rs.filter(t=>t.labels),count=f=>labels.filter(f).length
  out.context={n:labels.length,baseKilled:count(t=>t.labels.base.killed),baseDown:count(t=>t.labels.base.down),
    differ:Object.fromEntries(['attacks','killed','down','loss','horn','mobility','shopping'].map(key=>[key,
      count(t=>Object.values(t.labels).some(a=>a[key]!==t.labels.base[key]))]))}
  const hit=rs.map(t=>{
    const results={},routes={}
    for(const [k,r] of Object.entries(t.runs)){
      routes[k]=k;results[k]={win:!!r.hit,timeout:false}
    }
    return {i:t.i,seat:t.seat,routes,results}
  })
  out.search=Object.fromEntries(Object.keys(rs[0].runs).map(k=>[k,{
    paired:compare(hit,k,'table').all,spent:rs.reduce((n,t)=>n+t.runs[k].spent,0),
    rescued:rs.filter(t=>t.runs[k].hit&&!t.results.base.win).length,
    again:rs.reduce((n,t)=>n+Math.max(0,t.runs[k].best.length-1),0)
  }]))
  out.resourceEffect=compare(rs,'resources','prior')
  out.rewardEffect=compare(rs,'effects','resources')
  return out
}
export async function run(mode){
  const verify=mode==='verify',follow=mode==='follow'
  assert.ok(verify||follow||mode==='run')
  const unlock=verify?()=>{}:lock(root)
  try{
    console.log(root)
    const old=get(contrast,'rows'),reference=get(trials,'rows'),stats=get(contrast,'summary'),base=get(trials,'summary')
    eq([digest(old),digest(reference)],[stats.rows,base.rows])
    const plan={revision,split:'search',source:digest(get(ledger,'plan')),prior:digest(stats),budget:digest(base),
      protocol:'Same 11 terrain folds. Prior vs extra public resources vs auxiliary paired rewards. Keep every seat and the original per-seat limit.'}
    save(root,'plan',plan,verify)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    while(!has(ledger,'summary')){
      if(stop()||mode==='run')return
      assert.ok(follow&&alive(ledger),'Check crown ledger process')
      await wait(10000)
    }
    const pages=Array.from({length:33},(_,j)=>read(j+1))
    validate(pages)
    let chain=digest(get(ledger,'plan'))
    for(let b=1;b<=33;b++){
      const stamp=get(ledger,'page-'+b)
      eq(stamp.chain,chain);chain=digest(stamp)
    }
    eq(chain,get(ledger,'summary').chain)
    const rows=[],receipts=[]
    for(let j=0;j<11;j++){
      if(stop())return
      const spec=split(j),pick=indices=>indices.flatMap(k=>pages[k-1])
      const train=pick(spec.train),cal=pick(spec.cal),test=pick(spec.test)
      const weights=trainEffects(train),order=select(weights,cal)
      const rank=trainRank(train.map(t=>({...t,z:expanded(t.z,t.reserve)})),weights.model.keys)
      const params={weights,order,rank},ticket={spec,model:digest(params),train:digest(train),cal:digest(cal),test:digest(test)}
      save(root,'model-'+j,params,verify)
      save(root,'ticket-'+j,ticket,verify)
      receipts.push(digest(ticket))
      for(const t of test){
        const ref=reference[rows.length],past=old[rows.length],{i,seat,x,results,offset,labels}=t
        eq([ref.i,ref.seat,ref.results,past.results,past.scores.move],[i,seat,results,results,ref.decision])
        const z=expanded(t.z,t.reserve),p=scores(weights,x,z)
        const routes={base:'base',prior:ref.routes.contrast,resources:choice(p,0),effects:choice(p),auto:choice(p,order[0].w)}
        eq(routes.resources,decide(weights.model,x,z).chosen)
        const runs={table:ref.runs.table,prior:ref.runs.joint}
        const input={x,z,offset,results:{base:results.base}}
        for(const [k,hint] of [['rank',null],['hint',routes.effects]]){
          const q=predictRank(rank,input,hint)
          runs[k]=attempt(results.base,offset,q,tape(t),{refine:true})
          eq(runs[k].spent,runs.table.spent)
        }
        rows.push({i,seat,x,results,labels,routes,runs,p})
      }
      console.log(JSON.stringify({fold:j,n:rows.length,weight:order[0].w}))
    }
    const result={plan:digest(plan),chain,receipts,rows:digest(rows),stats:review(rows)}
    save(root,'rows',rows,verify)
    save(root,'summary',result,verify)
    console.log(JSON.stringify(result.stats.context))
  }finally{unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,'')??'run')

import assert from 'node:assert/strict'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as source} from './mistvale-evolution-inlet-pivot-data.mjs'
import {models,validate,pick,test,decision,searchModel,retry} from './mistvale-evolution-inlet-pivot-train.mjs'

const revision=version([...sources('mistvale-evolution-inlet-pivot-fit.mjs')])
export const root=join(home,'pivot-fit',revision)
export function read(){
  const plan=get(source,'plan'),seal=get(source,'summary')
  assert.deepEqual([seal.plan,plan.split,plan.trainEnd,plan.selectEnd,seal.pages.length],
    [digest(plan),'search',200,204,27])
  const rows=seal.pages.flatMap((h,j)=>{
    const index=j+184,p=get(source,'batch-'+index)
    assert.deepEqual([digest(p),p.revision,p.index,digest(p.rows),p.rows.length],
      [h,plan.revision,index,p.hash,72])
    assert.ok(p.rows.every(t=>t.index===index))
    return p.rows
  })
  return {seal,rows:validate(rows)}
}
export function run(verify){
  const release=verify?()=>{}:lock(root)
  try{
    const {seal,rows}=read()
    const spec={revision,source:digest(seal),split:'search',trainEnd:200,selectEnd:204,
      merit:'sum of paired map gains less half the root sum of squares',penalty:.15}
    save(root,'plan',spec,verify)
    console.log(root)
    const train=rows.filter(t=>t.index<=200),cal=rows.filter(t=>t.index>200&&t.index<=204)
    const policies=models(train),search=searchModel(train),selection=test(cal,policies,search)
    const chosen=pick(selection),model=policies[chosen]
    save(root,'selection',{chosen,selection,models:digest(policies),search:digest(search)},verify)
    save(root,'player',model,verify)
    save(root,'search',search,verify)
    const hold=rows.filter(t=>t.index>204)
    const choices=hold.map(t=>({i:t.i,seat:t.seat,arm:decision(model,t),extra:retry(search,t)}))
    save(root,'choices',choices,verify)
    const holdout=test(hold,policies,search)
    const byPlayers=[2,3,4].map(n=>test(hold.filter(t=>t.invest.players===n),{selected:model},search))
    const result={plan:digest(spec),chosen,player:digest(model),search:digest(search),choices:digest(choices),
      train:train.length,calibration:cal.length,holdout,byPlayers}
    save(root,'summary',result,verify)
    console.log(JSON.stringify({chosen,hash:result.player,live:holdout.live[chosen],search:holdout.offline.learned}))
  }finally{release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))

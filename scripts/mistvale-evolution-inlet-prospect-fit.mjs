// Train only on complete baseline training replays. Independent random
// contests are never read, including when selecting regularization.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as data} from './mistvale-evolution-inlet-prospect-data.mjs'
import {boundaries,foldOf,dataset,sample,fit,evaluate} from './mistvale-evolution-inlet-prospect-train.mjs'

const revision=version([...sources('mistvale-evolution-inlet-prospect-fit.mjs')])
export const root=join(home,'prospect-fit',revision)
export function load(){
  const seal=get(data,'summary'),source=get(data,'plan')
  assert.deepEqual([seal.plan,source.split,source.trainEnd,source.calibrateEnd,source.stamps.length,seal.pages.length],
    [digest(source),'search',200,204,27,27])
  const maps=dataset(seal.pages.flatMap((hash,j)=>{
    const index=184+j,page=get(data,'batch-'+index)
    assert.deepEqual([digest(page),page.hash,page.source,page.index,page.revision],
      [hash,digest(page.rows),source.stamps[j].grid,index,source.revision])
    assert.ok(page.rows.every(t=>t.index===index))
    return page.rows
  }))
  assert.equal(maps.length,323)
  return {maps,seal}
}
export async function run(mode){
  const verify=mode==='verify'
  assert.ok(['follow','run','verify'].includes(mode))
  const done=verify?()=>{}:lock(root)
  try{
    while(mode==='follow'&&!existsSync(join(data,'summary.json'))&&alive(data))await wait(5000)
    const {maps,seal}=load()
    const plan={revision,source:digest(seal),split:'search',trainEnd:200,calibrateEnd:204,
      penalties:[1,4,16],criterion:'calibration log loss',boundaries,crossRidge:4}
    save(root,'plan',plan,verify)
    const rows=sample(maps),train=rows.filter(t=>t.index<=200)
    const calibrate=maps.filter(t=>t.index>200&&t.index<=204),test=maps.filter(t=>t.index>204)
    const candidates=plan.penalties.map(ridge=>{
      const model=fit(train,ridge)
      const result=evaluate(calibrate,()=>model)
      save(root,'candidate-'+ridge,{model,result},verify)
      return {model,result:result.all}
    })
    const {model}=candidates.sort((a,b)=>a.result.logModel-b.result.logModel)[0]
    const holdout=evaluate(test,()=>model)
    save(root,'holdout',{model,holdout},verify)
    console.log(JSON.stringify({ridge:model.ridge,holdout:holdout.all}))
    // Cross-fit with a fixed penalty, independent of the calibration choice.
    const models=boundaries.map((_,k)=>{
      const value=fit(rows.filter(t=>t.fold!==k),plan.crossRidge)
      const omit=maps.filter(m=>foldOf(m.index)===k).map(m=>m.terrain)
      save(root,'fold-'+k,{omit,value},verify)
      console.log(JSON.stringify({fold:k,omitted:omit.length}))
      return value
    })
    const cross=evaluate(maps,m=>models[foldOf(m.index)])
    // Separate all-map model for genuinely new terrain, never used for
    // measuring the stored panel or the held-out Brier score.
    const fresh=fit(rows,plan.crossRidge)
    save(root,'fresh',fresh,verify)
    const summary={plan:digest(plan),source:digest(seal),folds:models.map(digest),fresh:digest(fresh),
      maps:maps.length,seats:maps.flatMap(m=>m.rows).length,turns:rows.length,
      train:{maps:maps.length-test.length-calibrate.length,turns:train.length},
      ridge:model.ridge,holdout,cross}
    save(root,'summary',summary,verify)
    console.log(JSON.stringify({root,cross:cross.all}))
  }finally{done()}
}
if(import.meta.main)await run(process.argv[2]?.slice(2)??'run')

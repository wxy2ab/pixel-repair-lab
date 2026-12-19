// Sequential experiment on complete SEARCH maps. Only closed older
// batches may affect the two models. The prospective interval starts at 200.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,digest,stage,save,paired,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {fit,promote,label,performance} from './mistvale-evolution-inlet-purse-fit.mjs'
import {draftPlan} from './mistvale-evolution-inlet-purse-policy.mjs'
import {learn,search,coverage} from './mistvale-evolution-inlet-purse-retry.mjs'

const files=['','-policy','-fit','-retry','-data']
export const revision=digest(files.map(k=>readFileSync(new URL('./mistvale-evolution-inlet-purse'+k+'.mjs',import.meta.url),'utf8')))
export const root=join(home,'purse',revision)
const portion=ts=>({policy:performance(ts),search:coverage(ts)})
export function metrics(rows){
  const result={all:portion(rows)}
  for(const rule of ['leaders','eliminate'])for(const tight of [0,1])
    result[rule+tight]=portion(rows.filter(t=>t.rule===rule&&Number(t.invest.actions===1)===tight))
  for(const n of [2,3,4])result[n]=portion(rows.filter(t=>t.invest.players===n))
  result.full=portion(rows.filter(t=>t.invest.full))
  return result
}
export function trainingRows(data,heads){
  const {models,selection,retry}=heads
  return data.map(t=>{
    const a=label(t,models,selection)
    const y=Object.fromEntries(Object.entries(a).map(([k,arm])=>[k,t.results[arm]]))
    const continuation=draftPlan(models.joint,t.enlist,t.rule,t.race)
    return {...t,a,y,continuation,search:search(retry,t,a)}
  })
}
export async function run(through,mode){
  assert.ok(Number.isInteger(through)&&through>=184&&through<=210&&['verify','run','follow'].includes(mode))
  const verify=mode==='verify',done=verify?()=>{}:lock(root)
  try{
    const history=[],maps=new Set()
    let chain=revision
    console.log(JSON.stringify({revision,through,mode}))
    for(let index=184;index<=through+1;index++){
      const heads={models:fit(history,index),selection:promote(history,index),retry:learn(history,index)}
      const plan={revision,chain,index,split:'search',model:digest(heads),primary:'mixed',prospective:200}
      const key=digest(plan),dir=join(root,String(index),key),name='batch-'+index
      save(dir,'plan',plan,verify)
      save(dir,'heads',heads,verify)
      // A ready-to-use next model even if its games aren't available yet.
      save(root,'ready-'+index,{key,model:plan.model,chain},verify)
      if(index>through)break
      const file=join(paired,name+'.json')
      while(mode==='follow'&&!existsSync(file)&&alive(paired))await wait(30000)
      if(mode==='follow'&&!existsSync(file))break
      const source=stage(index)
      for(const m of source.maps.values()){
        assert.ok(!maps.has(m.terrain))
        maps.add(m.terrain)
      }
      const rows=trainingRows(source.data,heads)
      history.push(...rows)
      const closed=existsSync(join(root,name+'.json'))
      save(dir,'rows',rows,verify||closed)
      const report={index,key,seal:source.seal,stamp:source.stamp,hash:digest(rows),stats:portion(rows),
        total:metrics(history),forward:metrics(history.filter(t=>t.index>=200))}
      save(root,name,report,verify||closed)
      chain=digest(report)
      const {policy,search:attempts}=report.stats
      console.log(JSON.stringify({index,wins:Object.values(policy).map(v=>v.wins),
        searched:Object.values(attempts).map(v=>v.win),cumulative:report.total.all.policy.mixed.wins}))
    }
  }finally{done()}
}
if(import.meta.main)await run(Number(process.argv[2]??210),process.argv[3]?.replace(/^--/,'')??'run')

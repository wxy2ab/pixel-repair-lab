// Once per block, score the previous model before ingesting the new maps.
// The final sealed policy for a block may first act on the following map.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {plan as data,load,sealed} from './mistvale-evolution-inlet-lance-osprey-data.mjs'
import {fit,evaluate} from './mistvale-evolution-inlet-lance-osprey-risk.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-osprey-school.mjs')].sort())
export const root=join(home,'lance-osprey-school',revision)
export const plan={revision,source:digest(data),split:'search',from:48,step:24,limit:data.limit,
  rule:'All end-of-turn rows through n exclusive. Compare a geometry model and movement, weapon, position and assignment features. Past models only.'}
export const checkpoint=j=>Math.floor(j/plan.step)*plan.step
export const ready=n=>existsSync(join(root,'through-'+n+'.json'))
export function read(n){
  const t=get(root,'through-'+n),model=get(root,'net-'+n)
  eq([get(root,'plan'),t.n,t.net],[plan,n,digest(model)])
  return model
}
export function score(net,all){
  const report=rows=>({simple:evaluate(net.simple,rows),full:evaluate(net.full,rows)})
  return {all:report(all),danger:report(all.filter(t=>t.x[1])),mobile:report(all.filter(t=>t.x[1]&&t.free))}
}
export function run(mode,n){
  const verify=mode==='verify'
  assert.ok((mode==='run'||verify)&&Number.isInteger(n)&&n>=plan.from&&n<=plan.limit&&n%plan.step===0)
  assert.ok(sealed(n-1),'Training inputs not ready')
  const unlock=verify?()=>{}:lock(root)
  try{
    eq(data.split,plan.split)
    save(root,'plan',plan,verify)
    const rows=[],seen=new Set()
    let chain=digest(plan),up=plan.source,model
    for(let j=0;j<n;j++){
      const {t,rows:more,next}=load(j,up)
      assert.ok(!seen.has(t.terrain)&&more.every(e=>e.x.length===27))
      seen.add(t.terrain)
      up=next;rows.push(...more.map(e=>({...e,map:j})))
      const count=j+1
      if(count<plan.from||count%plan.step)continue
      const prior=model?digest(model):null,done=ready(count)
      const test=model?score(model,rows.filter(e=>e.map>=count-plan.step)):null
      if(done&&!verify)model=read(count)
      else model={simple:fit(rows.map(({x,y})=>({x:x.slice(0,7),y}))),full:fit(rows)}
      const item={n:count,chain,up,rows:rows.length,prior,test,net:digest(model)}
      save(root,'net-'+count,model,verify||done)
      save(root,'through-'+count,item,verify||done)
      chain=digest(item)
      if(!done||count===n)console.log('school',count,chain,rows.length,JSON.stringify(test?.danger))
    }
    return model
  }finally{unlock()}
}
if(import.meta.main)run(process.argv[2]?.slice(2),Number(process.argv[3]))

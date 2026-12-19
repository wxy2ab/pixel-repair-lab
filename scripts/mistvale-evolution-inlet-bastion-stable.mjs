// Keep the failed undamped fit reproducible. Use the same inputs,
// weights, penalty and split, accepting only descending Newton steps.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {variants,features,predict} from './mistvale-evolution-inlet-bastion-sense.mjs'
import {panel,measure,root as previous} from './mistvale-evolution-inlet-bastion-alert.mjs'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
const revision=digest(['bastion-stable','bastion-alert','bastion-sense','pivot-train'].map(k=>
  readFileSync(new URL('./mistvale-evolution-inlet-'+k+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n')))
export const root=join(home,'bastion-stable',revision)
const dot=(a,b)=>a.reduce((s,x,j)=>s+x*b[j],0)
export function solve(rows){
  let w=new Array(rows[0].v.length).fill(0)
  w[0]=-4
  function loss(beta){
    let sum=beta.reduce((s,x,j)=>s+.5*x*x*(j?12:1),0)
    for(const r of rows){
      const z=dot(r.v,beta)
      sum+=r.mass*(Math.max(0,z)-r.y*z+Math.log1p(Math.exp(-Math.abs(z))))
    }
    return sum
  }
  const path=[{loss:loss(w),scale:0}]
  for(let it=0;it<30;it++){
    for(const r of rows){
      const z=dot(r.v,w),p=1/(1+Math.exp(-z)),curv=Math.max(.001,p*(1-p))
      r.w=r.mass*curv;r.response=z+(r.y-p)/curv
    }
    const [next]=ridge(rows,12,r=>[r.response])
    const before=path.at(-1).loss
    for(let scale=1;scale>=1/1024;scale/=2){
      const candidate=next.map((x,j)=>w[j]+scale*(x-w[j]))
      const value=loss(candidate)
      if(value<before){
        path.push({loss:value,scale});w=candidate
        break
      }
    }
    if(before-path.at(-1).loss<1e-7)break
  }
  assert.ok(w.every(Number.isFinite))
  return {w,path}
}
export function fit(groups,kind){
  const data=groups.flatMap(g=>g.obs.map(t=>({v:features(kind,t.x),y:+(t.hits>0),mass:24/g.obs.length})))
  const {w,path}=solve(data)
  return {model:{kind,w},path}
}
export function run(verify=false){
  const {groups,source}=panel(),original=get(previous,'plan')
  assert.deepEqual([source,original.split,original.train,original.test],[original.source,'search',[184,204],[205,210]])
  const plan={...original,revision,baseline:digest(original),method:'damped'}
  save(root,'plan',plan,verify)
  const history=groups.filter(t=>t.index<=204),test=groups.filter(t=>t.index>204)
  const heads={},paths={}
  for(const k of variants){
    const {model,path}=fit(history,k)
    heads[k]=model;paths[k]=path
  }
  save(root,'models',heads,verify);save(root,'paths',paths,verify)
  const ticket={plan:digest(plan),models:digest(heads),paths:digest(paths),maps:history.length}
  save(root,'ticket',ticket,verify)
  const rows=test.flatMap(g=>g.obs.map(({x,...t})=>({...t,exchange:x.field.role.attack>0||x.field.role.danger>0,
    scores:Object.fromEntries(variants.map(k=>[k,predict(heads[k],x)]))})))
  const originalRows=get(previous,'rows')
  assert.equal(digest(originalRows),get(previous,'summary').rows)
  const labels=xs=>xs.map(({scores,...t})=>t)
  assert.deepEqual(labels(rows),labels(originalRows))
  const replay={maps:test.length,exchange:rows.filter(t=>t.exchange).length}
  for(const k of variants)replay[k]=measure(rows,k)
  const out={ticket:digest(ticket),rows:digest(rows),replay,trainingMaps:history.length,
    all:groups.reduce((s,g)=>s+g.obs.length,0)}
  save(root,'rows',rows,verify);save(root,'summary',out,verify)
  console.log(root,JSON.stringify(out))
  return out
}
if(import.meta.main)run(process.argv.includes('--verify'))

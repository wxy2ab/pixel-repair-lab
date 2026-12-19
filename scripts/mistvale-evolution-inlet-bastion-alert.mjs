import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {variants,features,predict} from './mistvale-evolution-inlet-bastion-sense.mjs'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
const input=join(home,'bastion-contact','ffc6dd25c8144383072420b48a8bf5584fe2063cfd9ea6237e02dbd1420dc3c0')
const revision=digest(['bastion-alert','bastion-sense','pivot-train'].map(k=>
  readFileSync(new URL('./mistvale-evolution-inlet-'+k+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n')))
export const root=join(home,'bastion-alert',revision)
export function panel(){
  const plan=get(input,'plan'),end=get(input,'summary')
  assert.deepEqual([end.plan,plan.split,plan.from,plan.to,end.pages.length],[digest(plan),'search',184,210,27])
  const groups=[],maps=new Set(),terrain=new Set()
  for(let index=184;index<=210;index++){
    const p=get(input,'batch-'+index)
    assert.deepEqual([digest(p),p.index,p.revision,p.hash],[end.pages[index-184],index,plan.revision,digest(p.rows)])
    for(const {i,terrain:h,players,points} of p.rows){
      assert.ok(!maps.has(i)&&!terrain.has(h)&&points.length)
      maps.add(i);terrain.add(h)
      const obs=points.map(({seat,round,x,hits})=>{
        assert.deepEqual([round,players],[x.base.round,x.base.players])
        return {i,seat,round,x,hits}
      })
      assert.equal(new Set(obs.map(t=>t.seat+'/'+t.round)).size,obs.length)
      groups.push({index,i,obs})
    }
  }
  return {groups,source:digest(end)}
}
// Penalized logistic regression, without oversampling rare attack orders.
export function train(groups,kind){
  const rows=groups.flatMap(g=>g.obs.map(t=>({v:features(kind,t.x),y:+(t.hits>0),mass:24/g.obs.length})))
  const model={kind,w:new Array(rows[0].v.length).fill(0)}
  model.w[0]=-4
  for(let it=0;it<8;it++){
    for(const r of rows){
      const z=r.v.reduce((s,x,j)=>s+x*model.w[j],0),p=1/(1+Math.exp(-z)),curv=Math.max(.001,p*(1-p))
      r.w=r.mass*curv;r.response=z+(r.y-p)/curv
    }
    const [w]=ridge(rows,12,r=>[r.response])
    const delta=Math.max(...w.map((x,j)=>Math.abs(x-model.w[j])))
    model.w=w
    if(delta<.00001)break
  }
  return model
}
export function measure(rows,key){
  const n=rows.length,ranked=rows.slice().sort((a,b)=>b.scores[key]-a.scores[key])
  const events=rows.filter(t=>t.hits>0).length
  const quota=Math.ceil(.1*n),at=ranked[quota-1].scores[key]
  const above=ranked.filter(t=>t.scores[key]>at),ties=ranked.filter(t=>t.scores[key]===at)
  const hits=a=>a.filter(t=>t.hits>0).length
  const top=hits(above)+(quota-above.length)*hits(ties)/ties.length
  let loss=0,brier=0,found=0,seen=0,ap=0
  for(const [score,group] of Map.groupBy(ranked,t=>t.scores[key])){
    const p=Math.max(1e-8,Math.min(1-1e-8,score)),k=hits(group),m=group.length
    loss-=Math.log(p)*k+Math.log(1-p)*(m-k)
    brier+=k*(1-p)**2+(m-k)*p**2
    found+=k;seen+=m;ap+=k*found/seen
  }
  const fix=v=>+v.toFixed(7)
  return {n,events,quota,top:fix(top),averagePrecision:events?fix(ap/events):null,
    logLoss:fix(loss/n),brier:fix(brier/n)}
}
function summary(rows){
  const result={maps:new Set(rows.map(t=>t.i)).size,exchange:rows.filter(t=>t.exchange).length}
  for(const k of variants)result[k]=measure(rows,k)
  return result
}
export function run(verify=false){
  const {groups,source}=panel()
  const plan={revision,split:'search',usage:'retrospective',source,variants,train:[184,204],test:[205,210],
    label:'opponent normal attack order targeting own leader before next activation'}
  save(root,'plan',plan,verify)
  const history=groups.filter(t=>t.index<=204),test=groups.filter(t=>t.index>204)
  const heads=Object.fromEntries(variants.map(k=>[k,train(history,k)]))
  save(root,'models',heads,verify)
  const ticket={plan:digest(plan),models:digest(heads),maps:history.length}
  save(root,'ticket',ticket,verify)
  const rows=test.flatMap(g=>g.obs.map(({x,...t})=>({...t,exchange:x.field.role.attack>0||x.field.role.danger>0,
    scores:Object.fromEntries(variants.map(k=>[k,predict(heads[k],x)]))})))
  const replay=summary(rows)
  const out={ticket:digest(ticket),rows:digest(rows),replay,trainingMaps:history.length,
    all:groups.reduce((s,g)=>s+g.obs.length,0)}
  save(root,'rows',rows,verify);save(root,'summary',out,verify)
  console.log(root,JSON.stringify(out))
  return out
}
if(import.meta.main)run(process.argv.includes('--verify'))

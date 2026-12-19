// Ordered boosting on the training archive. Test a whole later block at
// once, preserving the dependency between all seats on the same board.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {load} from './mistvale-evolution-cairn-trace.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,get} from './mistvale-evolution-cairn-arena.mjs'
import {probability} from './mistvale-evolution-cairn-probability.mjs'
export {probability}
const revision=version([import.meta.url,'mistvale-evolution-cairn-position.mjs','mistvale-evolution-cairn-probability.mjs'])
const sum=(a,f)=>a.reduce((n,x)=>n+Number(f(x)),0)
export function fit(rows,target='hit'){
  assert.ok(rows.length)
  const n=rows.length,y=rows.map(t=>+t[target]),xs=rows.map(t=>t.x)
  const count=sum(y,v=>v),bias=Math.log((count+1)/(n-count+1)),trees=[]
  const vars=Object.keys(xs[0])
  const features=vars.map(k=>{
    const values=xs.map(x=>x[k]).sort((a,b)=>a-b)
    assert.ok(values.every(Number.isFinite))
    const bins=[...new Set(Array.from({length:24},(_,i)=>values[Math.floor(n*i/24)]))]
    return {k,bins,bin:xs.map(x=>bins.findLastIndex(z=>z<=x[k]))}
  })
  const model={bias,trees},idx=Array.from(xs.keys())
  const lam=4
  const quality=(g,h)=>g*g/(h+lam)
  for(let round=0;round<48;round++){
    const p=xs.map(x=>probability(model,x)),r=p.map((v,i)=>y[i]-v),w=p.map(v=>v*(1-v))
    function grow(ids,depth){
      const G=sum(ids,i=>r[i]),H=sum(ids,i=>w[i])
      const leaf=.16*G/(H+lam)
      if(!depth||ids.length<42)return leaf
      let best=.12,choice
      for(const f of features){
        const a=f.bins.map(()=>[0,0,0])
        for(const i of ids){
          const t=a[f.bin[i]]
          t[0]+=r[i];t[1]+=w[i];t[2]++
        }
        let g=0,h=0,n=0
        for(let k=0;k<a.length-1;k++){
          const [u,v,m]=a[k]
          g+=u;h+=v;n+=m
          if(n<20||ids.length-n<20||!m)continue
          const gain=quality(g,h)+quality(G-g,H-h)-quality(G,H)
          if(gain>best){best=gain;choice=[f.k,f.bins[k+1]]}
        }
      }
      if(!choice)return leaf
      const [k,cut]=choice,left=ids.filter(i=>xs[i][k]<cut),right=ids.filter(i=>xs[i][k]>=cut)
      const bound=Math.max(...left.map(i=>xs[i][k]))
      return [k,bound,grow(left,depth-1),grow(right,depth-1)]
    }
    trees.push(grow(idx,3))
  }
  return model
}
function assess(rows,target){
  const n=rows.length,seen=sum(rows,t=>t[target]),high=rows.filter(t=>t.p>=.28)
  const alarm=rows.filter(t=>t.x.direct>0)
  const metric=fn=>sum(rows,t=>(fn(t)-Number(t[target]))**2)/n
  return {n,seen,brier:metric(t=>t.p),flat:metric(t=>t.prior),
    high:high.length,caught:sum(high,t=>t[target]),direct:alarm.length,obvious:sum(alarm,t=>t[target]),
    caughtDead:sum(high,t=>t.dead),dead:sum(rows,t=>t.dead)}
}
export function source(last){
  assert.ok([51,54,57,60,63].includes(last))
  const parts=Array.from({length:last-42},(_,i)=>load(43+i))
  const plan={revision,split:'search',parts:parts.map(t=>[t.index,t.revision,t.hash]),last}
  const key=digest(plan),dir=join(home,'fit',key)
  return {plan,key,dir,rows:parts.flatMap(t=>t.rows)}
}
export function model(last){
  const {key,dir}=source(last),m=get(dir,'model'),s=get(dir,'summary')
  assert.deepEqual([key,digest(m)],[s.key,s.model])
  return {key,m}
}
export function train(last,verify=false){
  const {plan,key,dir,rows}=source(last)
  const earlier=rows.filter(t=>t.index<=51),tests=rows.filter(t=>t.index>51)
  const outcome={}
  for(const target of ['hit','dead']){
    if(!tests.length)continue
    const f=fit(earlier,target),prior=sum(earlier,t=>t[target])/earlier.length
    const trial=tests.map(t=>({...t,prior,p:probability(f,t.x)}))
    outcome[target]=assess(trial,target)
  }
  const model={hit:fit(rows),dead:fit(rows,'dead')}
  const summary={key,n:rows.length,model:digest(model),outcome}
  for(const [k,v] of Object.entries({plan,model,summary}))write(dir,k,v,verify)
  console.log(JSON.stringify(summary))
}
if(import.meta.main)for(const last of [51,54,57,60,63])train(last,process.argv.includes('--verify'))

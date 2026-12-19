import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,save,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as old} from './mistvale-evolution-inlet-early-threat-report.mjs'
import {cut} from './mistvale-evolution-inlet-early-threat-fit.mjs'
import {features,methods,scores} from './mistvale-evolution-inlet-outlook-signal.mjs'
import {load} from './mistvale-evolution-inlet-outlook-data.mjs'

const revision=version([...sources('mistvale-evolution-inlet-outlook-fit.mjs')])
export const root=join(home,'outlook-fit',revision)
const sum=(ts,f)=>ts.reduce((s,t)=>s+Number(f(t)),0)
const n=(ts,f)=>ts.filter(f).length
const fixed=x=>Math.round(x*1e8)/1e8
export function rows(maps){
  return maps.flatMap(m=>m.points.map(q=>({...q,i:m.i,original:m.base[q.seat].win})))
}
// One shared observation with separate targets for own finish, enemy
// elimination and a multi-refill rush. Penalize all except the intercept.
export function logistic(ts,mode,label,lambda=3){
  const ys=ts.map(t=>Number(label(t))),vs=ts.map(t=>features(t.x,mode))
  const pos=sum(ys,t=>t),w=new Float64Array(vs[0].length)
  w[0]=Math.log((pos+.5)/(ts.length-pos+.5))
  const z=new Float64Array(ts.length).fill(w[0])
  for(let epoch=0;epoch<100;epoch++){
    let change=0
    for(let j=0;j<w.length;j++){
      let g=j?-lambda*w[j]:.5-1/(1+Math.exp(-w[j])),h=j?lambda:.25
      for(let i=0;i<ts.length;i++){
        const a=vs[i][j]
        if(a===0)continue
        const p=1/(1+Math.exp(-z[i]))
        g+=a*(ys[i]-p);h+=a*a*p*(1-p)
      }
      const step=Math.max(-.75,Math.min(.75,g/h))
      w[j]+=step;change=Math.max(change,Math.abs(step))
      for(let i=0;i<ts.length;i++)z[i]+=step*vs[i][j]
    }
    if(change<1e-6)break
  }
  assert.ok(w.every(Number.isFinite))
  return Array.from(w,fixed)
}
export function train(fit,cal,legacy){
  const model={old:legacy,schedule:logistic(fit,'schedule',q=>q.lost),
    lost:logistic(fit,'raid',q=>q.lost),win:logistic(fit,'raid',q=>q.win),
    wave:logistic(fit,'raid',q=>q.wind>=2)}
  const predictions=cal.map(q=>scores(model,q.x))
  model.cuts=Object.fromEntries(methods.map(k=>[k,
    k==='range'?1:k==='legacy'?legacy.threshold:cut(predictions.map(t=>t[k]),.02)]))
  return model
}
export function review(points,model){
  const scored=points.map(t=>({...t,s:scores(model,t.x)}))
  const stats={n:points.length,lost:sum(points,t=>t.lost),win:sum(points,t=>t.win),missing:n(points,t=>!t.ended)}
  for(const k of methods){
    const danger=scored.filter(t=>t.s[k]>=model.cuts[k])
    const first=Array.from(Map.groupBy(danger,t=>t.i+'/'+t.seat).values(),a=>a[0])
    const firstLoss=first.filter(t=>!t.original)
    stats[k]={alerts:danger.length,correct:sum(danger,t=>t.lost),immediateWins:sum(danger,t=>t.win),
      missedByRange:sum(danger,t=>t.lost&&!t.x.now),multi:n(danger,t=>t.wind>=2),
      seats:first.length,previousLoss:firstLoss.length,previousWin:first.length-firstLoss.length,
      trips:first.map(t=>[t.i,t.seat,t.round,t.offset])}
  }
  return stats
}
export function choose(stats){
  const value=m=>m.correct*2-m.immediateWins-.10*m.alerts-.25*m.previousWin
  return ['balanced','raid','schedule','legacy'].sort((a,b)=>value(stats[b])-value(stats[a]))[0]
}
export function compact(o){
  return JSON.stringify(o,(k,v)=>k==='trips'?undefined:v)
}
export function run(verify){
  const unlock=verify?()=>{}:lock(root)
  try{
    const src=load(),legacy=get(old,'model')
    assert.equal(digest(legacy),get(old,'summary').model)
    const plan={revision,split:'search',source:src.seal,legacy:digest(legacy),usage:'retrospective',
      fit:[184,200],cal:[201,204],check:[205,210]}
    console.log(root)
    save(root,'plan',plan,verify)
    const fit=rows(src.block(...plan.fit)),cal=rows(src.block(...plan.cal))
    const model=train(fit,cal,legacy.duel.start.lost),stats=review(cal,model)
    model.method=choose(stats)
    save(root,'model',model,verify)
    const ticket={plan:digest(plan),model:digest(model),cal:stats,method:model.method}
    save(root,'ticket',ticket,verify)
    const check=review(rows(src.block(...plan.check)),model)
    const summary={ticket:digest(ticket),check}
    save(root,'summary',summary,verify)
    console.log(model.method,model.cuts,compact(stats),compact(check),check[model.method].trips)
  }finally{unlock()}
}
if(import.meta.main)run(process.argv.includes('--verify'))

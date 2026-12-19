// Learn only on prior V13.12 SEARCH games. Score on the first 132
// previously sealed Shoal SEARCH boards, 22 of which are leaders duels.
// These are exploratory diagnostics, never independent arena scores.
import assert from 'node:assert/strict'
import {constants,setPriority} from 'node:os'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {collect} from './mistvale-evolution-inlet-lance-sentry-audit.mjs'
import {fit,factors,predict} from './mistvale-evolution-inlet-lance-sentry-alert.mjs'

export const revision=version([...sources('mistvale-evolution-inlet-lance-sentry-alarm.mjs')].sort())
export const root=join(home,'lance-sentry-alarm',revision)
const sum=(rows,f)=>rows.reduce((n,t)=>n+f(t),0)
const index=(r,k)=>2*(r-1)+k
export function rows({cohort,i,seats}){
  const first=Math.min(...seats.map((s,k)=>s.events.attack?index(s.events.attack.r,k):Infinity))
  const out=[]
  for(const [k,s] of seats.entries()){
    for(let r=1;r<s.entry.length&&index(r,k)<=first;r++){
      const t=s.entry[r]
      const x=factors(t,r,k,s.entry[r-1])
      const y=+(first===index(r,k)+1)
      assert.ok(x.every(Number.isFinite))
      out.push({cohort,i,k,r,x,y,direct:t.threat,burst:t.nearby,guard:t.escort})
    }
  }
  // On the turn of our own first shot there is no subsequent opportunity
  // for the opponent to shoot first. It is a real negative decision.
  if(first>0)assert.equal(sum(out,t=>t.y),Number(Number.isFinite(first)))
  return out
}
export function assess(rows,model){
  const scored=rows.map(t=>({...t,p:predict(model.w,t.x)}))
  const positives=sum(rows,t=>t.y)
  function test(f){
    const a=scored.filter(f),saved=sum(a,t=>t.y)
    return {alerts:a.length,found:saved,false:a.length-saved,missed:positives-saved,
      outside:sum(a,t=>t.y*+(t.direct===0))}
  }
  const ap=f=>{
    const a=scored.slice().sort((a,b)=>f(b)-f(a))
    let found=0,n=0
    for(let i=0;i<a.length;){
      const v=f(a[i]),old=found
      do{found+=a[i++].y}while(i<a.length&&f(a[i])===v)
      n+=(found-old)*found/i
    }
    return n/Math.max(1,positives)
  }
  return {n:rows.length,positives,direct:test(t=>t.direct>0),burst:test(t=>t.burst>0),
    crowded:test(t=>t.direct>=2),learned:test(t=>t.p>=model.cut),
    averagePrecision:{direct:ap(t=>t.direct),burst:ap(t=>t.burst),learned:ap(t=>t.p)}}
}
export function run(verify){
  const unlock=verify?()=>{}:lock(root)
  try{
    const write=(k,x)=>save(root,k,x,verify)
    console.log(root)
    const maps=collect(),a=maps.filter(t=>t.cohort==='Ferry'),b=maps.filter(t=>t.cohort==='Shoal')
    assert.deepEqual([a.length,b.length,new Set(maps.map(t=>t.i)).size],[84,22,106])
    const train=a.flatMap(rows)
    const plan={revision,split:'search',fit:84,probe:22,input:digest(a),probeIDs:b.map(t=>t.i),
      event:'First leader attack ordered by enemy on the turn immediately following this view.',
      threshold:'Match the training count of alerts for at least one unrefilled threat.'}
    write('plan',plan)
    const w=fit(train),n=train.filter(t=>t.direct>0).length
    const rates=train.map(t=>predict(w,t.x)).sort((a,b)=>b-a)
    const model={w,cut:(rates[n-1]+rates[n])/2}
    write('model',model)
    const test=b.flatMap(rows)
    write('observations',{train,test})
    const report={source:digest(maps),policy:digest(model),cut:model.cut,fit:assess(train,model),
      probe:assess(test,model),second:assess(test.filter(t=>t.k===1),model)}
    write('summary',report)
    console.log(JSON.stringify(report.probe))
  }finally{unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  run(process.argv[2]==='--verify')
}

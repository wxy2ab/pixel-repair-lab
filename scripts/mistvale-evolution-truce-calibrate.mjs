// Cross-fit the mixture using only earlier out-of-sample predictions.
// For squared error, the constrained one-parameter optimum is analytic.
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-truce-games.mjs'
import {survey} from './mistvale-evolution-truce-survey.mjs'
const revision=version([import.meta.url,'mistvale-evolution-truce-survey.mjs'])
const targets={risk:['attack','schedule','danger'],outcome:['win','outlook','victory']}
export function weights(rows){
  const out={}
  for(const [target,[label,age,full]] of Object.entries(targets)){
    let sum=0,n=0
    for(const t of rows){
      const d=t[full]-t[age]
      sum+=d*(Number(t[label])-t[age])
      n+=d*d
    }
    out[target]=Math.min(1,Math.max(0,(sum+.5)/(n+1)))
    if(!Number.isFinite(out[target]))throw Error('Bad prior observations')
  }
  return out
}
export function combine(t,w){
  return {risk:t.schedule+w.risk*(t.danger-t.schedule),outcome:t.outlook+w.outcome*(t.victory-t.outlook)}
}
export function rolling(rows){
  const layers=[],out=[]
  for(const [rule,seats] of Map.groupBy(rows,t=>t.town?'limited':'unlimited')){
    const history=[]
    for(const n of [...new Set(seats.map(t=>t.n))].sort((a,b)=>a-b)){
      const w=weights(history)
      layers.push({rule,n,before:history.length,w})
      const block=seats.filter(t=>t.n===n)
      for(const t of block)out.push({...t,...combine(t,w)})
      history.push(...block)
    }
    layers.push({rule,n:'next',before:history.length,w:weights(history)})
  }
  return {layers,out}
}
function evaluate(rows){
  const score={}
  for(const [target,[label,clock,full]] of Object.entries(targets)){
    const brier=k=>rows.reduce((s,t)=>s+(t[k]-Number(t[label]))**2,0)/rows.length
    score[target]={time:brier(clock),board:brier(full),mixed:brier(target)}
  }
  const a=rows.filter(t=>t.risk>=.25)
  return {...score,frames:rows.length,alerts:a.length,attacks:a.filter(t=>t.attack).length,
    burst:a.filter(t=>t.burst).length}
}
if(import.meta.main){
  const {key:source,summary:s,rows}=survey(),verify=process.argv.includes('--verify')
  const plan={revision,source,hash:s.hash},key=digest(plan),dir=join(home,'calibrate',key)
  const {layers,out}=rolling(rows)
  const summary={key,hash:digest(out),weights:digest(layers),all:evaluate(out),
    limited:evaluate(out.filter(t=>t.town)),unlimited:evaluate(out.filter(t=>!t.town))}
  for(const [name,value] of Object.entries({plan,layers,rows:out,summary}))write(dir,name,value,verify)
  console.log(JSON.stringify({summary,next:layers.filter(t=>t.n==='next')}))
}

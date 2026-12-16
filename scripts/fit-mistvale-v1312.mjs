// Buff specialist. Fit on actual same-turn outcomes, with separate estimates
// for pressure on the enemy and risk. Never tune on the prior 39 losses.
import assert from 'node:assert/strict'
import {M} from './mistvale-v1312-runtime.mjs'
import {expanded} from './features-mistvale-v1312.mjs'
import {ranked} from './ranks-mistvale-v1312.mjs'
import {panel,write,json} from './mistvale-v1312-data.mjs'
import {dataset,mean,round,sum} from './fit-mistvale-v1311.mjs'
import {output,sha} from './mistvale-parallel.mjs'
import {rng} from './mistvale-v138-maps.mjs'
const bound=(x,limit=40)=>Math.max(-limit,Math.min(x,limit))
export function label(r,credit=0){
  const trials=r.r.results.map((o,i)=>{
    const b=r.base.results[i]
    const total=o.score-b.score
    const offense=o.hit-b.hit+13*(o.kills-b.kills)
    const adjusted=total-.75*(o.noise-b.noise)
    return {total,adjusted,offense}
  })
  const gain=mean(trials,t=>bound(t.adjusted-r.x.net-credit*(r.x.rankEdge??0)))
  const pressure=mean(trials,t=>bound(t.offense-r.x.boostAttack))
  const risk=mean(trials,t=>Math.max(0,-bound(t.total)))
  const safe=mean(trials,t=>bound(t.adjusted))
  const push=mean(trials,t=>bound(t.offense))
  return {gain,pressure,risk,safe,push}
}
function grow(examples,fold){
  const gen=rng(['positive-support',fold])
  const maps=[...new Set(examples.map(r=>r.map))]
  const keys=Object.keys(examples[0].x)
  const common=['netAfterMove','altKill','bestAlt','altAttack','altLoss','altFree','idle',
    'altHeal','uniqueCost','helpers','counterShare','finish','lifeGain','mobileCost','boostAttack',
    'damage','taken','remain','aim','loss','backups','counter','killAfter','pressure']
  if(keys.includes('rankEdge'))common.push('missHeal','promote','rankEdge','afterPromotion','needXP')
  const min=10
  function tree(rows,level,parent){
    let a=0,b=0,c=0,m=0
    for(const r of rows){
      a+=r.mass*r.gain;b+=r.mass*r.pressure;c+=r.mass*r.risk;m+=r.mass
    }
    const estimates=[a,b,c].map((v,i)=>round((v+parent[i]*7)/(m+7)))
    if(rows.length<2*min||level===6)return estimates
    let best=0,cut
    for(let i=0;i<36;i++){
      const k=gen.pick(i<18?common:keys),x=gen.pick(rows).x[k]
      let n=0,w=0,l=0,h=0,d=0
      for(const r of rows)if(r.x[k]<=x){
        n++;w+=r.mass;l+=r.mass*r.gain;h+=r.mass*r.pressure;d+=r.mass*r.risk
      }
      if(n<min||rows.length-n<min)continue
      const value=((l-a*w/m)**2+.55*(h-b*w/m)**2+.6*(d-c*w/m)**2)*m/(w*(m-w))
      if(value>best){best=value;cut=[k,x]}
    }
    if(!cut)return estimates
    const [k,x]=cut,L=[],R=[]
    for(const r of rows)(r.x[k]<=x?L:R).push(r)
    return [k,x,tree(L,level+1,estimates),tree(R,level+1,estimates)]
  }
  return Array.from({length:80},()=>{
    const use=new Set(maps.filter(()=>gen.u()<.82))
    return tree(examples.filter(r=>use.has(r.map)),0,[0,0,0])
  })
}
function scores(groups,policy,stable=false){
  const selected=[],sums=new Map()
  for(const g of groups){
    let best=0,pick
    for(const r of g.rows){
      const v=policy?M.v1312Value(r.prediction,policy):r.prior
      if(v>best){best=v;pick=r}
    }
    if(pick)selected.push(pick)
    const utility=!pick?0:stable?
      .5*(pick.safe+bound(pick.raw))+.55*pick.push-.45*pick.risk-5*(pick.raw<0):
      pick.safe+.55*pick.push-.4*pick.risk
    sums.set(g.map,(sums.get(g.map)??0)+utility)
  }
  const totals=[...sums.values()],avg=mean(totals,n=>n)
  const se=Math.sqrt(mean(totals,n=>(n-avg)**2)/(totals.length-1))
  const metric=k=>round(mean(selected,r=>r[k]))
  return {...policy,count:selected.length,raw:metric('raw'),pressure:metric('push'),downside:metric('risk'),
    negative:selected.filter(r=>r.raw<0).length,net:round(sum(selected,r=>r.x.net)/groups.length),
    objective:round(avg-se)}
}
// Penalize a repeatable loss more than an unlucky individual roll. A caster
// whose normal attack would be suicidal can still be a strong buffer.
function targets(row,credit,stable){
  const y=label(row,credit)
  if(stable){
    const bad=mean(row.delta,d=>+(d<0))
    y.risk=.45*y.risk+.55*Math.max(0,-bound(row.raw))+4*bad+6*(row.raw<0)
  }
  return y
}
export function fit(data,credit=0,stable=false){
  assert.equal(new Set(data.map(t=>t.config.seed)).size,data.length)
  const groups=dataset(data).flatMap(t=>t.slots.map(slot=>({map:t.map,
    rows:slot.filter(r=>r.kind==='buff').map(r=>({...r,map:t.map,...targets(r,credit,stable),prior:M.v1311Q(r.x)}))
  }))).filter(g=>g.rows.length)
  const rows=groups.flatMap(g=>g.rows),counts=Object.groupBy(rows,r=>r.map)
  for(const r of rows)r.mass=Math.min(1,18/counts[r.map].length)
  const folds=5
  for(let f=0;f<folds;f++){
    const trees=grow(rows.filter(r=>r.map%folds!==f),f)
    for(const r of rows)if(r.map%folds===f){
      r.prediction=M.v1312Estimate(r.x,trees)
      r.prediction.score+=credit*(r.x.rankEdge??0)
    }
  }
  // Match or exceed the previous number of assists in cross-validation.
  // The only baseline information used for tuning is its cast count.
  const baseline=scores(groups,null,stable),curve=[]
  for(const offense of [0,.25,.5,.8,1.15])for(const risk of [0,.2,.45,.8]){
    const points=groups.map(g=>Math.max(...g.rows.map(r=>M.v1312Value(r.prediction,{offense,risk,margin:0}))))
      .sort((a,b)=>b-a)
    for(const ratio of stable?[1,1.04,1.08]:[1,1.06,1.12,1.2,1.3]){
      const count=Math.min(points.length,Math.ceil(baseline.count*ratio))
      const margin=round(points[count-1]-.001)
      const stats=scores(groups,{offense,risk,margin},stable)
      assert.ok(stats.count>=baseline.count)
      curve.push(stats)
    }
  }
  curve.sort((a,b)=>b.objective-a.objective||b.pressure-a.pressure)
  const best=curve[0],{offense,risk,margin}=best
  const weights={offense,risk,margin,credit,trees:grow(rows,'all')}
  return {maps:data.length,examples:rows.length,decisions:groups.length,folds,baseline,best,curve,weights}
}
export function select(pilot=false){
  const training=[...ranked('original'),...ranked('train')]
  if(!pilot)training.push(...panel('extra'))
  const basic=pilot?fit([...expanded('train'),...panel('train')]):null
  const candidates=[...[basic].filter(Boolean),...[0,.35,.7].map(c=>fit(training,c,!pilot))]
  const comparison=candidates.map(c=>({growth:c!==basic,credit:c.weights.credit,...c.best}))
  const top=candidates.reduce((a,b)=>b.best.objective>a.best.objective?b:a)
  return {...top,comparison,weights:{...top.weights,growth:top!==basic}}
}
if(import.meta.main){
  const pilot=process.argv.includes('--pilot')
  const {weights,...stats}=select(pilot)
  const text='// Generated by scripts/fit-mistvale-v1312.mjs\n;globalThis.MV.v1312Weights='+JSON.stringify(weights)+'\n'
  const inputs=['features/train','train','ranks/original','ranks/train']
  if(!pilot)inputs.push('extra')
  write(pilot?'pilot':'fit',{inputs:inputs.map(id=>json(id).sha),
    ...stats,weights,sha:sha(text),bytes:Buffer.byteLength(text)})
  if(!pilot)output(new URL('../games/mistvale/v1312-weights.js',import.meta.url),text)
  console.log(stats.examples,stats.decisions,stats.baseline,stats.best)
  console.table(stats.comparison)
}

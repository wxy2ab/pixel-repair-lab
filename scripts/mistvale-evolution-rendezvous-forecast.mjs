// Evaluate whole-map holdouts, not random frame slices. All frames are
// scored before selecting pre-contact examples or looking at future labels.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {frames} from './mistvale-evolution-rendezvous-observe.mjs'
import {outcomes,score} from './mistvale-evolution-rendezvous-outcomes.mjs'
import {frozen,errors,dir as fit} from './mistvale-evolution-rendezvous-learn.mjs'
import {zones,predict} from './mistvale-evolution-rendezvous-zones.mjs'

const revision=version([import.meta.url])
const path=group=>join(fit,'forecasts',revision,group)
export function estimates(rows,model){
  const all=[]
  for(const r of rows){
    const history=[]
    for(const {offset,observation:s} of r.frames){
      history.push(s)
      if(history.length>3)history.shift()
      const prediction=predict(model,zones(history))
      assert.ok(prediction?.zones.length)
      assert.ok([prediction.chance,...prediction.zones.flatMap(t=>[t.score,t.init])].every(n=>n>=0&&n<=1))
      all.push({id:r.id,seat:r.seat,i:r.i,offset,round:s.round,players:s.players,fog:s.fog,prediction})
    }
  }
  return all
}
const avg=a=>a.length?a.reduce((n,t)=>n+t,0)/a.length:null
const fraction=(a,f)=>avg(a.map(t=>Number(f(t))))
function percentile(values,k){
  return values.length?values.slice().sort((a,b)=>a-b)[Math.ceil(k*values.length)-1]:null
}
export function accuracy(rows){
  const examples=rows.filter(t=>t.actual).map(({prediction:p,actual:a,seat,players})=>{
    const errorsOf=t=>errors(t,a,seat,players)
    const [top,...others]=p.zones.map(errorsOf)
    const baseline=errorsOf(p.baseline)
    return {top,baseline,any:top.hit||others.some(v=>v.hit),score:p.zones[0].score,
      eta:Math.abs(p.zones[0].step-a.step),timeBase:Math.abs(p.baseline.step-a.step),
      initiative:(p.zones[0].init>=.5)===a.initiated}
  })
  const spatial=name=>({
    opponent:fraction(examples,t=>t[name].correct),
    exact:examples.filter(t=>t[name].correct&&t[name].max===0).length,
    near:examples.filter(t=>t[name].correct&&t[name].max<=1).length,
    hits:examples.filter(t=>t[name].hit).length,rate:fraction(examples,t=>t[name].hit),
    median:percentile(examples.map(t=>t[name].max),.5),p90:percentile(examples.map(t=>t[name].max),.9),
    mean:fraction(examples,t=>t[name].max)})
  const strong=examples.filter(t=>t.score>=.6)
  return {count:examples.length,top:spatial('top'),baseline:spatial('baseline'),
    any:examples.filter(t=>t.any).length,etaMAE:fraction(examples,t=>t.eta),
    baseMAE:fraction(examples,t=>t.timeBase),init:fraction(examples,t=>t.initiative),
    confident:strong.length,confidentHits:strong.filter(t=>t.top.hit).length}
}
export function stats(rows){
  const calls=rows.filter(r=>r.prediction.chance>=.5)
  const touch=r=>!!r.actual
  const perLead=Object.fromEntries([1,2,3,4,5].map(step=>[step,accuracy(rows.filter(t=>t.actual?.step===step))]))
  const early=rows.filter(t=>t.actual?.step>=3)
  const seen=new Set(),unique=early.filter(t=>!seen.has(t.id)&&seen.add(t.id))
  return {maps:new Set(rows.map(t=>t.i)).size,seats:new Set(rows.map(t=>t.id)).size,
    frames:rows.length,contacts:rows.filter(touch).length,called:calls.length,detected:calls.filter(touch).length,
    brier:fraction(rows,t=>(t.prediction.chance-Number(!!t.actual))**2),
    overall:accuracy(rows),perLead,early:accuracy(early),unique:accuracy(unique),
    fog:accuracy(early.filter(t=>t.fog)),clear:accuracy(early.filter(t=>!t.fog)),
    operational:{alerts:calls.length,
      areaHits:calls.filter(t=>t.actual&&errors(t.prediction.zones[0],t.actual,t.seat,t.players).hit).length,
      lead3to5:calls.filter(t=>t.actual?.step>=3).length}}
}
export function readForecast(group){
  const dir=path(group),plan=read(join(dir,'plan.json')),rows=packed(join(dir,'rows.json.gz'))
  const summary=read(join(dir,'summary.json'))
  assert.equal(plan.revision,revision)
  assert.equal(plan.group,group)
  assert.equal(plan.model,frozen().seal.model)
  assert.equal(summary.plan,digest(plan))
  assert.equal(summary.data,digest(rows))
  assert.deepEqual(summary.stats,stats(rows))
  return {dir,rows,summary}
}
export async function run({group='dev-10',threads=4,verify=false}={}){
  assert.match(group,/^dev-[1-9][0-9]*$/)
  const {plan:training,seal,model}=frozen(),data=frames(group),dir=path(group)
  assert.ok(data.rows.every(t=>!training.terrains.includes(t.terrain)))
  const release=verify?()=>{}:lock(dir)
  try{
    const locked=verify||existsSync(join(dir,'summary.json'))
    const source=digest(data.seal),plan={revision,group,model:seal.model,source,training:seal.plan,horizon:5,radius:3}
    write(dir,'plan',plan,locked)
    const rows=estimates(data.rows,model)
    const file=join(dir,'predictions.json.gz')
    if(!locked&&!existsSync(file))compress(file,rows)
    const raw=digest(rows)
    assert.equal(digest(packed(file)),raw)
    write(dir,'predictions',{source,data:raw},locked)
    console.log(JSON.stringify({dir,all:rows.length,raw}))
    await score(group,{threads,verify,prediction:{dir,rows,source}})
    const targets=outcomes(data)
    const lookup=new Map(rows.map(t=>[t.id+'@'+t.offset,t]))
    const out=targets.set.flatMap(t=>t.decisions.map(({offset,round,actual})=>{
      const r=lookup.get(t.id+'@'+offset)
      assert.equal(r.round,round)
      return {...r,actual}
    }))
    const dest=join(dir,'rows.json.gz')
    if(!locked&&!existsSync(dest))compress(dest,out)
    const summary={plan:digest(plan),predictions:raw,targets:digest(targets.seal),data:digest(out),stats:stats(out)}
    write(dir,'summary',summary,locked)
    const {early,overall,frames:count,contacts,called,detected}=readForecast(group).summary.stats
    console.log(JSON.stringify({count,contacts,called,detected,early,overall}))
  }finally{release()}
}
if(import.meta.main){
  const {values}=parseArgs({options:{group:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  if(values.threads)values.threads=Number(values.threads)
  await run(values)
}

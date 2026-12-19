// Predict only the additional ordinary exchange value while a status is
// live. Keep the opportunity cost and direct healing separate at ranking.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {book} from './mistvale-evolution-duel-book.mjs'
import {readFollow} from './mistvale-evolution-duel-follow.mjs'

export const revision=version([import.meta.url,'mistvale-evolution-duel-follow.mjs'])
const columns=['gainPerFourHP','targetHealth','support','remainingTurns','contact']
const penalty=4
const sum=(a,f)=>a.reduce((v,t)=>v+f(t),0)

// Standalone for browser export. A null model requests the exact training
// inputs. Never pass an outcome, map identifier or branch label to this code.
export function predict(model,f,board){
  if(f.attack||!(f.buff||f.debuff))return null
  const limit=x=>Math.min(1,Math.max(0,x))
  const x=[Math.max(0,f.gain)/4,limit(f.targetHp/f.targetMax),limit(f.support/3),
    limit(Math.min(f.duration,board.remaining+1)/2),
    limit((board.shooters+board.exposed)/(2*Math.max(1,board.own)))]
  if(!x.every(Number.isFinite))throw Error('Missing public cast features')
  if(model===null)return x
  if(model.version!==1||model.weights.length!==x.length)throw Error('Unexpected duration model')
  const value=x.reduce((v,t,i)=>v+t*model.weights[i],model.intercept)
  if(!Number.isFinite(value))throw Error('Nonfinite duration estimate')
  return Math.max(0,value)
}

// Nonnegative ridge slopes. The fixed prior is midway between the static
// response and an intercept-only model. Each map contributes one unit of
// weight even if it supplies two casts or observations from several seats.
export function fit(rows){
  assert.ok(rows.length,'No training casts')
  const counts=new Map()
  for(const r of rows)counts.set(r.i,(counts.get(r.i)??0)+1)
  const samples=rows.map(t=>{
    const x=predict(null,t.features,t.board)
    assert.ok(Number.isSafeInteger(t.i)&&x&&Number.isFinite(t.y))
    return {x,y:t.y,w:1/counts.get(t.i)}
  })
  const average=f=>sum(samples,r=>r.w*f(r))/counts.size
  const mean=average(r=>r.y),center=columns.map((_,j)=>average(r=>r.x[j]))
  const prior=columns.map((_,j)=>j===0?2:0),weights=[...prior]
  for(const r of samples){
    r.x=r.x.map((x,j)=>x-center[j])
    r.error=r.y-mean-r.x.reduce((v,x,j)=>v+x*weights[j],0)
  }
  for(let step=0;step<1000;step++){
    let maxChange=0
    for(let j=0;j<weights.length;j++){
      const old=weights[j],n=sum(samples,r=>r.w*r.x[j]**2)
      const residual=sum(samples,r=>r.w*r.x[j]*r.error)
      const next=Math.max(0,(n*old+residual+penalty*prior[j])/(n+penalty))
      for(const r of samples)r.error-=(next-old)*r.x[j]
      maxChange=Math.max(maxChange,Math.abs(next-old))
      weights[j]=next
    }
    if(maxChange<1e-10)break
    assert.ok(step<999,'Duration fit did not converge')
  }
  const intercept=mean-center.reduce((v,x,j)=>v+x*weights[j],0)
  return {version:1,weights,intercept,constant:sum(samples,r=>r.y)/rows.length}
}

function errors(rows,key){
  const n=rows.length,positive=t=>t.y>1e-8,called=t=>t[key]>1e-8
  const hits=rows.filter(t=>positive(t)&&called(t)).length
  const actual=rows.filter(positive).length,predicted=rows.filter(called).length
  const err=t=>t[key]-t.y
  return {mae:n?sum(rows,t=>Math.abs(err(t)))/n:null,rmse:n?Math.sqrt(sum(rows,t=>err(t)**2)/n):null,
    hits,predicted,falsePositives:predicted-hits,coverage:actual?hits/actual:null}
}
export function evaluate(model,observations){
  // Retain all casts, including those followed by no exchanges at all.
  const rows=observations.map(t=>{
    const learned=predict(model,t.features,t.board)
    assert.ok(Number.isFinite(learned)&&Number.isFinite(t.y))
    return {i:t.i,seat:t.seat,arm:t.arm,skill:t.skill,static:t.features.gain,
      constant:model.constant,learned,y:t.y}
  })
  const stats={casts:rows.length,maps:new Set(rows.map(t=>t.i)).size,positive:rows.filter(t=>t.y>1e-8).length}
  for(const key of ['static','constant','learned'])stats[key]=errors(rows,key)
  return {rows,stats}
}

function observations(group,labels){
  const {hash,rows}=book(group)
  assert.equal(labels.plan.offers,hash)
  const terrains=new Map(),used=new Set()
  for(const {i,terrain} of rows){
    if(terrains.has(i))assert.equal(terrains.get(i),terrain)
    terrains.set(i,terrain)
  }
  const start=group==='train'?0:72,end=group==='train'?72:108
  assert.deepEqual([...terrains.keys()].sort((a,b)=>a-b),Array.from({length:end-start},(_,k)=>start+k))
  assert.equal(new Set(terrains.values()).size,terrains.size)
  const data=labels.rows.map(t=>{
    const {j,i,seat,arm,skill}=t,r=rows[j],event=r.events[0]
    assert.ok(!used.has(j+'/'+arm)&&['matrix','reset'].includes(arm))
    used.add(j+'/'+arm)
    assert.deepEqual([t.group,i,seat,t.terrain,t.original],[group,r.i,r.seat,r.terrain,r.original.hash])
    const {point,board}=event,a=point.options[arm][0]
    assert.deepEqual([point.offset,point.round,a.id,a.target,a.skill],[t.offset,t.round,t.caster,t.target,skill])
    const features=arm==='matrix'?event.features:event.before
    assert.equal(features.gain,t.static.gain)
    return {i,seat,arm,skill,features,board,y:t.total.net}
  })
  return {data,terrains:[...terrains.values()]}
}
const folder=labels=>join(labels.dir,'value',revision)
const get=(dir,key)=>read(join(dir,key+'.json'))
function trainingPlan(labels){
  return {revision,source:digest(labels.summary),columns,penalty,split:36,label:'total.net',
    coverage:'fraction of observed positive gains predicted positive at 1e-8'}
}

export function frozen(){
  const labels=readFollow('train'),dir=folder(labels)
  const plan=get(dir,'plan'),model=get(dir,'model'),summary=get(dir,'summary')
  assert.deepEqual(plan,trainingPlan(labels))
  assert.equal(summary.plan,digest(plan))
  assert.equal(summary.model,digest(model))
  assert.equal(summary.early,digest(get(dir,'early')))
  assert.equal(summary.predictions,digest(get(dir,'predictions')))
  assert.equal(summary.casts,labels.rows.length)
  const {data,terrains}=observations('train',labels)
  assert.deepEqual(summary.terrains,terrains)
  assert.deepEqual(model,fit(data))
  return {dir,model,summary}
}

export function run({group='train',verify=false}={}){
  assert.ok(['train','test'].includes(group))
  // Opening even the test manifest requires an already sealed model.
  const prior=group==='test'?frozen():null
  const labels=readFollow(group),{data,terrains}=observations(group,labels)
  const dir=prior?join(prior.dir,'test'):folder(labels)
  const locked=verify||existsSync(join(dir,'summary.json'))
  const release=locked?()=>{}:lock(dir)
  try{
    const plan=prior?{revision,group,source:digest(labels.summary),frozen:digest(prior.summary)}:trainingPlan(labels)
    write(dir,'plan',plan,locked)
    let model,assessment,training,early
    if(prior){
      assert.ok(terrains.every(t=>!prior.summary.terrains.includes(t)))
      model=prior.model
      training=prior.summary.casts
      assessment=evaluate(model,data)
    }else{
      const train=data.filter(t=>t.i<plan.split)
      const first=fit(train)
      write(dir,'early',first,locked)
      early=digest(first)
      training=train.length
      assessment=evaluate(first,data.filter(t=>t.i>=plan.split))
      model=fit(data)
      write(dir,'model',model,locked)
    }
    write(dir,'predictions',assessment.rows,locked)
    const summary={group,plan:digest(plan),model:digest(model),terrains,casts:data.length,
      training,...(early?{early}:{}),stats:assessment.stats,predictions:digest(assessment.rows)}
    write(dir,'summary',summary,locked)
    return {dir,model,summary}
  }finally{release()}
}
if(import.meta.main){
  const {values}=parseArgs({options:{group:{type:'string'},verify:{type:'boolean'}}})
  const {dir,summary:{group,training,model,stats}}=run(values)
  console.log(JSON.stringify({dir,group,training,model,stats}))
}

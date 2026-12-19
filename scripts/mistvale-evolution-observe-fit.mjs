// Frozen candidate per prefix. A new training book is evaluated with the
// previous gate before being used for fitting. No development reader here.
import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,reference,code,archive,disjoint} from './mistvale-evolution-observe-data.mjs'
import {learn,predict} from './mistvale-evolution-observe-learn.mjs'

export const revision=digest([code,version([import.meta.url,'mistvale-evolution-observe-learn.mjs'])])
export const folder=i=>join(home,'models',revision,'through-'+i)
export function fitRows(rows){
  assert.ok(rows.every(r=>r.group==='7'||/^search-(0|[1-9][0-9]*)$/.test(r.group)),'Training partition only')
  const maps=disjoint(rows)
  const samples=rows.filter(t=>t.x).map(({id,seat,x,base,shared})=>({id,seat,x,
    target:shared.win-base.win-.1*(shared.timeout-base.timeout)}))
  const {gate,metrics}=learn(samples),simple=learn(samples,{originalOnly:true})
  return {gate,metrics,simple,maps}
}
export function forecast(gate,rows){
  const s={games:rows.length,selected:0,base:0,wins:0,gained:0,lost:0,timeouts:0}
  for(const r of rows){
    const select=!!r.x&&predict(gate,r.x)>gate.margin
    const t=select?r.shared:r.base
    s.selected+=select
    s.base+=r.base.win
    s.wins+=t.win
    s.gained+=t.win&&!r.base.win
    s.lost+=!t.win&&r.base.win
    s.timeouts+=t.timeout
  }
  return s
}
export function fit({through=1,verify=false}={}){
  assert.ok(Number.isInteger(through)&&through>=-1&&through<16384)
  const rows=[],lineage=[],frozen=[]
  const {shared}=reference()
  for(let i=-1;i<=through;i++){
    const {rows:batch,...signature}=i<0?archive('river',7,verify):archive('search',i,verify)
    const previous=frozen.at(-1)
    const forecasted=previous?{hash:digest(previous),...forecast(previous.gate,batch)}:null
    lineage.push(signature)
    rows.push(...batch)
    const {gate,metrics,simple,maps}=fitRows(rows)
    const model={shared,gate},dir=folder(i)
    const summary={revision,through:i,maps,seats:rows.length,lineage:[...lineage],forecasted,
      metrics,originalMetrics:simple.metrics,originalModel:digest(simple.gate),model:digest(model)}
    write(dir,'model',model,verify)
    write(dir,'original',simple.gate,verify)
    write(dir,'summary',summary,verify)
    frozen.push(model)
    console.log(JSON.stringify({dir,maps,seats:rows.length,decisions:metrics.rows,hash:summary.model,
      best:metrics.best,original:simple.metrics.best,forecasted}))
  }
  return frozen
}
export function frozen(through=1){
  const dir=folder(through),get=k=>read(join(dir,k+'.json'))
  const summary=get('summary'),model=get('model'),original=get('original')
  assert.equal(summary.revision,revision)
  assert.equal(summary.through,through)
  assert.equal(summary.model,digest(model))
  assert.equal(summary.originalModel,digest(original))
  assert.equal(digest(model.shared),digest(reference().shared))
  const training=[]
  for(const [i,item] of summary.lineage.entries()){
    assert.equal(item.split,i===0?'river':'search')
    assert.equal(item.index,i===0?7:i-1)
    const {rows,...meta}=read(join(home,'input',code,item.split+'-'+item.index+'.json'))
    assert.deepEqual(meta,item)
    assert.equal(meta.hash,digest(rows))
    training.push(...rows)
  }
  assert.equal(summary.lineage.length,through+2)
  assert.equal(summary.maps,disjoint(training))
  assert.equal(summary.seats,training.length)
  return {dir,summary,model,original,training}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},verify:{type:'boolean'}}})
  fit({...v,through:Number(v.through??1)})
}

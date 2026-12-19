import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,disjoint,reference} from './mistvale-evolution-observe-data.mjs'
import {dir as archive} from './mistvale-evolution-observe-search.mjs'
import {vector} from './mistvale-evolution-observe-order.mjs'
import {learn,predict} from './mistvale-evolution-observe-learn.mjs'

const revision=version([import.meta.url,...['observe-action','observe-order','observe-search','observe-data',
  'observe-space','observe-budget','observe-learn','fork-learn'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export const folder=n=>join(home,'actions',revision,'before-'+n)
export function actionFit(rows){
  const data={duo:[],trio:[],hero:[],formation:[]}
  for(const {id,seat,cases} of rows)for(const {point,results,x} of cases){
    for(const arm of Object.keys(point.options)){
      const {original:b}=results,a=results[arm]
      const target=a.win-b.win-.1*(a.timeout-b.timeout)
      data[arm].push({id,seat,x:vector(point,arm,x),target})
    }
  }
  const heads={},metrics={}
  for(const [name,samples] of Object.entries(data)){
    const trained=learn(samples)
    heads[name]=trained.gate
    metrics[name]=trained.metrics
  }
  return {gate:{version:3,heads,margin:.025},metrics}
}

export function apply(gate,cases){
  for(const {point,x} of cases){
    let pick=null,top=gate.margin
    for(const arm of Object.keys(point.options)){
      const score=predict(gate.heads[arm],vector(point,arm,x))
      if(score>top){top=score;pick=arm}
    }
    if(pick)return {arm:pick,offset:point.offset,score:top}
  }
  return null
}

export function fitAction(n=2,verify=false){
  assert.ok(Number.isInteger(n)&&n>=0&&n<=8)
  const input=read(join(archive,'before-'+n+'.json'))
  assert.equal(input.training.length,n+4)
  const rows=[],ids=[]
  for(const [i,item] of input.training.entries()){
    const group=i<4?'7':'search-'+Math.floor((i-4)/4),block=i%4
    assert.equal(item.group,group)
    assert.equal(item.block,block)
    const {rows:batch,...meta}=read(join(archive,'input',group+'-'+block+'.json'))
    assert.deepEqual({...meta,features:digest(batch)},item)
    rows.push(...batch)
    for(const t of batch)ids.push(t.terrain)
  }
  const maps=disjoint(rows)
  assert.equal(maps,input.maps)
  const {gate,metrics}=actionFit(rows)
  const model={shared:reference().shared,gate},dir=folder(n)
  const summary={revision,n,maps,seats:rows.length,source:digest(input.training),
    terrains:[...new Set(ids)],metrics,model:digest(model)}
  write(dir,'model',model,verify)
  write(dir,'summary',summary,verify)
  return {dir,model,summary}
}

export function frozenAction(n=2){
  const dir=folder(n),model=read(join(dir,'model.json')),summary=read(join(dir,'summary.json'))
  assert.equal(summary.n,n)
  assert.equal(summary.revision,revision)
  assert.equal(summary.model,digest(model))
  return {dir,model,summary}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{n:{type:'string'},verify:{type:'boolean'}}})
  const {dir,summary}=fitAction(Number(v.n??2),v.verify)
  console.log(JSON.stringify({dir,maps:summary.maps,seats:summary.seats,hash:summary.model,
    samples:Object.fromEntries(Object.entries(summary.metrics).map(([k,t])=>[k,t.rows]))}))
}

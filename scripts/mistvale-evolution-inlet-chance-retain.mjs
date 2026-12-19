// Frozen SEARCH demonstration only. Never run a game or inspect a later
// map. The exported policy is a 289-dimensional public timing classifier.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {digest,get,home,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {load as merged} from './mistvale-evolution-inlet-chance-merge.mjs'
import {root as teacher} from './mistvale-evolution-inlet-splice-teach.mjs'
import {fit,choose,sample} from './mistvale-evolution-inlet-splice-learn.mjs'
import {width} from './mistvale-evolution-inlet-splice-timing-policy.mjs'
import {select,train} from './mistvale-evolution-inlet-splice-timing-learn.mjs'
import {lookup,retain} from './mistvale-evolution-inlet-chance-retain-fit.mjs'

const revision=version([...sources('mistvale-evolution-inlet-chance-retain.mjs')].sort())
const source='3f4e32886105e89cb2bc57786c28900716ee00f4ebec385f650b003542a78ecc'
export const root=join(home,'chance-retain',revision)
const eq=assert.deepEqual
const names=['legacy','old','merged','timing','retained']
const same=(a,b)=>a?.offset===b?.offset&&a?.k===b?.k
function inputs(){
  const {key,dir,receipt,data}=merged()
  eq([key,receipt.split,receipt.source.maps],[source,'search',48])
  const old=get(dir,'oldData'),evidence=get(dir,'provenance')
  eq([digest(old),digest(evidence)],[receipt.files.oldData,receipt.files.provenance])
  const archive=join(teacher,receipt.source.checkpoint)
  const original=get(archive,'labels'),proof=get(archive,'receipt')
  eq([digest(proof),digest(original)],[receipt.source.checkpoint,proof.labels])
  const rows=data.map(({r,c,samples},j)=>{
    const {i,seat,log}=evidence[j]
    eq([i,seat,original[j].i,original[j].seat,old[j].r],[r.i,r.seat,r.i,r.seat,r])
    eq(samples.slice(0,old[j].samples.length),old[j].samples)
    eq(samples.slice(0,original[j].samples.length),original[j].samples)
    const items=log.filter(t=>!t.duplicate)
    eq(items.length,samples.length)
    for(const [k,t] of items.entries()){
      eq(t.y.win,t.y.winner===seat)
      // JSON serializes products such as a negative change times 0 as 0.
      const rebuilt=sample(c,r,t,t.y)
      rebuilt.v=rebuilt.v.map(n=>Object.is(n,-0)?0:n)
      eq(rebuilt,samples[k])
    }
    return {c,r,samples,legacy:original[j].samples,old:old[j].samples}
  })
  eq(new Set(rows.map(t=>t.r.terrain)).size,48)
  return {rows,hashes:receipt.files}
}
function fitStudents(rows){
  const ref=k=>fit(rows.map(t=>({c:t.c,r:t.r,samples:t[k]})))
  const legacy=ref('legacy'),old=ref('old'),merged=fit(rows)
  const timing=train(rows,merged)
  const {model:retained,log,targets,fallback=false}=retain(rows,old,legacy)
  return {models:{legacy,old,merged,timing,retained},training:{log,targets,fallback}}
}
function classify(x){
  return x.delta>0?'rescued':x.delta<0?'lost':x.target>0?'polished':x.target<0?'worse':'same'
}
function evaluate(rows,models){
  return rows.map(({c,r,samples})=>{
    const selected={}
    for(const k of names){
      const model=models[k]
      const p=(model.weights.length===width?select:choose)(model,c,r.events)
      const label=lookup(samples,p)
      selected[k]={p,status:!p?'stay':!label?'unknown':classify(label)}
    }
    return {i:r.i,seat:r.seat,win:r.b.win,selected}
  })
}
function stats(rows){
  const totals={seats:rows.length}
  for(const k of names){
    const t=totals[k]={rescued:0,lost:0,polished:0,worse:0,same:0,stay:0,unknown:0,unknownOnWin:0,kept:0}
    for(const {selected,win} of rows){
      t[selected[k].status]++
      t.unknownOnWin+=+(win&&selected[k].status==='unknown')
      if(['rescued','polished'].includes(selected.old.status)&&same(selected.old.p,selected[k].p))t.kept++
    }
  }
  return totals
}
function grouped(rows){
  const maps=[...new Set(rows.map(t=>t.r.i))]
  eq(maps.length,48)
  const predictions=[],splits=[]
  for(let first=12;first<maps.length;first+=6){
    const before=new Set(maps.slice(0,first)),next=new Set(maps.slice(first,first+6))
    const history=rows.filter(t=>before.has(t.r.i)),test=rows.filter(t=>next.has(t.r.i))
    const {models,training}=fitStudents(history)
    const result=evaluate(test,models)
    splits.push({first,maps:[...next],train:digest(history),models:digest(models),fallback:training.fallback,
      log:training.log,stats:stats(result)})
    predictions.push(...result)
  }
  return {predictions,splits,stats:stats(predictions)}
}
export function build(verify=false){
  const {rows,hashes}=inputs(),{models,training}=fitStudents(rows)
  eq([digest(models.legacy),digest(models.old),digest(models.merged)],[hashes.legacy,hashes.old,hashes.model])
  const inSample=evaluate(rows,models),history=grouped(rows)
  const onTrain=stats(inSample)
  eq(onTrain.retained.kept,onTrain.old.rescued+onTrain.old.polished)
  const artifacts={model:models.retained,timing:models.timing,inSample,history,training}
  const files=Object.fromEntries(Object.entries(artifacts).map(([k,v])=>[k,digest(v)]))
  const count={}
  for(const t of training.targets)if(t)count[t.kind]=(count[t.kind]??0)+1
  const receipt={revision,source,split:'search',maps:48,promotion:false,features:width,files,
    scope:'Single substitution. Refit only on preceding six-map blocks, beginning with 12 historical maps. Unknown is not a label.',
    fallback:training.fallback,count,training:onTrain,history:history.stats}
  for(const [k,v] of Object.entries(artifacts))save(root,k,v,verify)
  save(root,'receipt',receipt,verify)
  return load()
}
export function load(){
  const receipt=get(root,'receipt'),model=get(root,'model')
  eq([receipt.source,receipt.revision,receipt.split,receipt.maps,receipt.files.model],
    [source,revision,'search',48,digest(model)])
  eq(Object.keys(model).sort(),['margin','weights'])
  eq(model.weights.length,width)
  assert.ok(Number.isFinite(model.margin)&&model.weights.every(Number.isFinite))
  return {key:digest(receipt),dir:root,model,receipt}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]
  assert.ok(['--run','--verify'].includes(mode))
  const {key,dir,receipt}=build(mode==='--verify')
  console.log(JSON.stringify({key,dir,receipt}))
}
